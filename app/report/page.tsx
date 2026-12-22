'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Printer, Search, Paperclip, Lock, LockOpen } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { openAttachment } from '@/lib/attach';
import { COMPANY } from '@/lib/vat';
import { r2, money, TH_MONTH_FULL, thDateShort as thDate } from '@/lib/format';

type Kind = 'purchase' | 'sales';
type Row = { id: string; ref_no: string; doc_date: string; inv_no: string; partner_name: string; branch: string; tin: string; base: number; vat: number; att: string | null; cn: boolean };
type View = 'list' | 'print';
type Show = Kind | 'both';

const FONT = '"Angsana New","AngsanaUPC","TH Sarabun New",Sarabun,"Noto Serif Thai",serif';
const sum = (rs: Row[], k: 'base' | 'vat') => r2(rs.reduce((s, r) => s + r[k], 0));
const dayOf = (iso: string) => +iso.slice(8, 10);

const NAVY = '#1f3a5f';
/** คอลัมน์เดียวกับไฟล์ Excel: [หัวคอลัมน์, ความกว้าง %, ชนิด] */
function columns(kind: Kind, tin: boolean) {
  const P = kind === 'purchase';
  const cols: [string, number, string][] = [['ลำดับ', 3.5, 'no'], ['วัน เดือน ปี', 8, 'date'], ['ใบกำกับภาษีเลขที่', P ? 15 : 12.5, 'inv'], ['เลขที่ออกใหม่', 6, 'ref'], [P ? 'ชื่อผู้ขายสินค้า / ผู้ให้บริการ' : 'ชื่อผู้ซื้อสินค้า / ผู้รับบริการ', tin ? (P ? 21 : 23.5) : 30, 'name']];
  if (tin) cols.push(['เลขประจำตัวผู้เสียภาษี', 12, 'tin']);
  cols.push(['สถานประกอบการ', 8.5, 'branch'], ['มูลค่าสินค้าหรือบริการ', 9, 'base'], ['ภาษีมูลค่าเพิ่ม', 7.5, 'vat'], ['รวมทั้งสิ้น', 9.5, 'total']);
  return cols;
}

function Sheet({ kind, rows, m, by, tin }: { kind: Kind; rows: Row[]; m: number; by: number; tin: boolean }) {
  const P = kind === 'purchase';
  const cols = columns(kind, tin);
  const val = (r: Row, i: number, k: string) =>
    k === 'no' ? i + 1 : k === 'date' ? thDate(r.doc_date) : k === 'inv' ? r.inv_no : k === 'ref' ? r.ref_no : k === 'name' ? r.partner_name : k === 'tin' ? r.tin : k === 'branch' ? r.branch : k === 'base' ? money(r.base) : k === 'vat' ? money(r.vat) : money(r.base + r.vat);
  const line = '1px solid #b7c3d3';
  return (
    <div className="report-sheet mx-auto shadow-lg" style={{ width: '277mm', minWidth: '277mm', padding: '8mm 8mm', fontFamily: FONT, fontSize: '14pt' }}>
      <div className="text-center font-bold" style={{ fontSize: '24pt', color: NAVY, lineHeight: 1.2 }}>{P ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย'}</div>
      <div className="text-center" style={{ fontSize: '16pt', marginBottom: '4mm' }}>เดือนภาษี {TH_MONTH_FULL[m - 1]} {by}</div>
      <div className="flex justify-between" style={{ fontSize: '13pt' }}><span>ชื่อผู้ประกอบการ : {COMPANY.name}</span><span>เลขประจำตัวผู้เสียภาษี : {COMPANY.taxId}</span></div>
      <div style={{ fontSize: '13pt' }}>ที่อยู่สถานประกอบการ : {COMPANY.address}</div>
      <div style={{ fontSize: '11pt', color: '#6b7787', marginBottom: '2mm' }}>ใบกำกับภาษี{P ? 'ซื้อ' : 'ขาย'}ทั้งหมด {rows.length} รายการ{P ? '' : ' (ใบลดหนี้แสดงเป็นยอดติดลบ)'}</div>
      {tin && rows.some(r => !r.tin) && <div className="no-print" style={{ fontSize: '11pt', color: '#b45309', marginBottom: '2mm' }}>⚠ ไม่มีเลขประจำตัวผู้เสียภาษีในข้อมูลลูกค้า: {Array.from(new Set(rows.filter(r => !r.tin).map(r => r.partner_name))).join(', ')} (เพิ่มได้ที่เมนูลูกค้า/ผู้ขาย)</div>}
      <table className="w-full" style={{ tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '12.5pt' }}>
        <colgroup>{cols.map((c, i) => <col key={i} style={{ width: `${c[1]}%` }} />)}</colgroup>
        <thead><tr style={{ height: '11mm' }}>{cols.map((c, i) => <th key={i} className="font-normal text-center" style={{ background: NAVY, color: '#fff', border: line, lineHeight: 1.1, padding: '0 1mm' }}>{c[0]}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} style={{ height: '7mm', background: i % 2 ? '#f1f5fa' : '#fff' }}>
              {cols.map((c, j) => (
                <td key={j} className={`${c[2] === 'name' ? 'break-words' : 'whitespace-nowrap'} overflow-hidden ${c[2] === 'base' || c[2] === 'vat' || c[2] === 'total' ? 'text-right' : c[2] === 'name' ? 'text-left' : 'text-center'}`} style={{ border: line, fontSize: c[2] === 'tin' || c[2] === 'inv' ? '10.5pt' : c[2] === 'name' ? '11pt' : undefined, lineHeight: c[2] === 'name' ? 1.15 : undefined, padding: c[2] === 'name' ? '0.6mm 1.5mm' : '0 1.5mm', color: (c[2] === 'base' && r.base < 0) || (c[2] === 'vat' && r.vat < 0) ? '#c00000' : undefined }}>{val(r, i, c[2])}</td>
              ))}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={cols.length} className="text-center" style={{ border: line, height: '10mm' }}>ไม่มีรายการในเดือนนี้</td></tr>}
          <tr style={{ height: '9mm', background: '#dce6f2' }}>
            <td colSpan={cols.length - 3} className="text-center font-bold" style={{ border: line, borderTop: `2px solid ${NAVY}`, fontSize: '15pt' }}>รวมทั้งสิ้น</td>
            {[sum(rows, 'base'), sum(rows, 'vat'), r2(sum(rows, 'base') + sum(rows, 'vat'))].map((v, i) => <td key={i} className="text-right font-bold" style={{ border: line, borderTop: `2px solid ${NAVY}`, padding: '0 1.5mm', fontSize: '14pt' }}>{money(v)}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function ReportPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const [data, setData] = useState<Record<Kind, Row[]>>({ purchase: [], sales: [] });
  const [view, setView] = useState<View>('list');
  const [show, setShow] = useState<Show>('purchase');
  const [q, setQ] = useState('');
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const [tin, setTin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get('kind');
    if (k === 'sales' || k === 'purchase') setShow(k);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    const get = async (table: string): Promise<Row[]> => {
      let res: any = await supabase.from(table).select(table === 'sales_vat' ? '*, partners(branch,tax_id), invoices(customer_tax_id)' : '*, partners(branch,tax_id)').eq('tax_month', tm).order('ref_no');
      if (res.error) res = await supabase.from(table).select('*').eq('tax_month', tm).order('ref_no');
      if (res.error) throw new Error(res.error.message);
      return (res.data || []).map((r: any) => {
        const p = Array.isArray(r.partners) ? r.partners[0] : r.partners;
        // ใช้เลขที่พิมพ์บนใบกำกับก่อน ถ้าไม่มีจึงใช้จากทะเบียนคู่ค้า
        const inv = Array.isArray(r.invoices) ? r.invoices[0] : r.invoices;
        return { id: r.id, ref_no: r.ref_no, doc_date: r.doc_date, inv_no: r.inv_no, partner_name: r.partner_name, branch: p?.branch || 'สำนักงานใหญ่', tin: inv?.customer_tax_id || p?.tax_id || '', base: Number(r.base_amount) || 0, vat: Number(r.vat_amount) || 0, att: r.attachment_path || null, cn: !!r.credit_note_id };
      });
    };
    try { const [p, s] = await Promise.all([get('purchase_vat'), get('sales_vat')]); setData({ purchase: p, sales: s }); }
    catch (e: any) { setErr(e.message); setData({ purchase: [], sales: [] }); }
    setLoading(false);
  }, [tm]);
  useEffect(() => { load(); }, [load]);

  const filt = useCallback((rs: Row[]) => {
    const s = q.trim().toLowerCase();
    const a = parseInt(d1, 10), b = parseInt(d2, 10);
    return rs.filter((r) => (!s || `${r.inv_no} ${r.partner_name} ${r.ref_no} ${r.tin}`.toLowerCase().includes(s)) && (isNaN(a) || dayOf(r.doc_date) >= a) && (isNaN(b) || dayOf(r.doc_date) <= b));
  }, [q, d1, d2]);
  const f = useMemo(() => ({ purchase: filt(data.purchase), sales: filt(data.sales) }), [data, filt]);
  const filtered = !!(q.trim() || d1 || d2);

  const pv = sum(data.purchase, 'vat'), sv = sum(data.sales, 'vat');
  const net = r2(sv - pv);
  const cards = [
    { l: 'ภาษีขาย', sub: `${data.sales.length} รายการ · มูลค่า ${money(sum(data.sales, 'base'))}`, v: sv },
    { l: 'ภาษีซื้อ', sub: `${data.purchase.length} รายการ · มูลค่า ${money(sum(data.purchase, 'base'))}`, v: pv },
    { l: net >= 0 ? 'ภาษีที่ต้องชำระ (ก่อนยกมา)' : 'ภาษีชำระเกิน', sub: 'ภาษีขาย − ภาษีซื้อ', v: Math.abs(net) },
  ];

  const ListTable = ({ kind, compact }: { kind: Kind; compact?: boolean }) => {
    const rs = f[kind], P = kind === 'purchase';
    return (
      <section className="glass tbl-wrap">
        <div className="p-3 flex justify-between items-center"><b>{P ? 'ภาษีซื้อ' : 'ภาษีขาย'}</b><span className="text-xs muted">{filtered ? `${rs.length}/${data[kind].length}` : rs.length} รายการ</span></div>
        <table className="tbl">
          <thead><tr><th>#</th><th>วันที่</th><th>ใบกำกับ</th><th>{P ? 'ผู้ขาย' : 'ลูกค้า'}</th>{!compact && P && <th>สาขา</th>}<th className="num">มูลค่า</th><th className="num">VAT</th><th /></tr></thead>
          <tbody>
            {rs.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td><td style={{ whiteSpace: 'nowrap' }}>{thDate(r.doc_date)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.inv_no}{r.cn && <span className="badge ml-2">ลด/เพิ่มหนี้</span>}</td><td title={r.partner_name} style={{ maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.partner_name}</td>
                {!compact && P && <td className="muted" style={{ whiteSpace: 'nowrap' }}>{r.branch}</td>}
                <td className="num" style={r.base < 0 ? { color: '#ff7a7a' } : undefined}>{money(r.base)}</td><td className="num" style={r.vat < 0 ? { color: '#ff7a7a' } : undefined}>{money(r.vat)}</td>
                <td>{r.att && <button className="btn btn-sm btn-icon" aria-label="เปิดไฟล์แนบ" onClick={() => openAttachment(r.att!).catch((e) => setErr(e.message))}><Paperclip size={14} /></button>}</td>
              </tr>
            ))}
            {!rs.length && <tr><td colSpan={8} className="muted" style={{ textAlign: 'center', padding: 24 }}>{filtered ? 'ไม่พบรายการตามตัวกรอง' : 'ยังไม่มีรายการในเดือนนี้'}</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={compact || !P ? 4 : 5}>{filtered ? 'รวมตามตัวกรอง' : 'รวมทั้งสิ้น'}</td><td className="num">{money(sum(rs, 'base'))}</td><td className="num">{money(sum(rs, 'vat'))}</td><td /></tr></tfoot>
        </table>
      </section>
    );
  };

  const sheets: Kind[] = show === 'both' ? ['purchase', 'sales'] : [show];
  return (
    <AppShell title="รายงานภาษี" sub={`ภาษีซื้อ-ขาย เดือนภาษี ${tm}`} actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      <style>{`
        @page { size: A4 landscape; margin: 8mm; }
        @media print {
          .no-print { display: none !important; }
          body * { visibility: hidden !important; }
          #report-print, #report-print * { visibility: visible !important; }
          #report-print { position: absolute; left: 0; top: 0; width: 100% !important; }
          #report-print .report-sheet { box-shadow: none !important; padding: 0 !important; width: 100% !important; min-width: 0 !important; page-break-after: always; break-after: page; }
          #report-print .report-sheet:last-child { page-break-after: auto; break-after: auto; }
          html, body { background: #fff !important; }
          .report-sheet { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
        .report-sheet { background: #fff; color: #1b2430; }
        .report-sheet td { color: #1b2430; }
        .report-sheet th { color: #fff; }
        .report-sheet thead { display: table-header-group; }
        .report-sheet tr { break-inside: avoid; }
      `}</style>

      <div className="print:hidden space-y-3">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))' }}>
          {cards.map((c) => <div key={c.l} className="glass card-pad stat"><small>{c.l}</small><b>{money(c.v)}</b><small>{c.sub}</small></div>)}
        </div>

        <div className="glass card-pad space-y-3">
          <div className="flex flex-wrap items-center gap-2">
          <div className="tabs">{([['list', 'รายการ'], ['print', 'ตัวอย่างพิมพ์ A4']] as [View, string][]).map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
          <div className="tabs">{([['purchase', 'ภาษีซื้อ'], ['sales', 'ภาษีขาย'], ['both', view === 'list' ? 'ซื้อ+ขาย (ต่อกัน)' : 'ทั้งสองฉบับ']] as [Show, string][]).map(([k, l]) => <button key={k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>{l}</button>)}</div>
          <Link href="/vat30" className="btn btn-sm ml-auto" title="ไปหน้าสรุป ภ.พ.30 เพื่อล็อก/ปลดล็อกเดือน">{locked ? <><Lock size={14} />ล็อกแล้ว</> : <><LockOpen size={14} />ยังไม่ล็อก</>}</Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {view === 'list' ? (
            <>
              <div className="relative flex-1" style={{ minWidth: 200 }}><Search size={15} className="muted" style={{ position: 'absolute', left: 12, top: 13 }} /><input className="fld" style={{ paddingLeft: 34 }} placeholder="ค้นหาชื่อ / เลขใบกำกับ / เลขผู้เสียภาษี" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <label className="text-sm muted flex items-center gap-1">วันที่ <input className="fld" style={{ width: 64 }} inputMode="numeric" placeholder="1" value={d1} onChange={(e) => setD1(e.target.value)} /> ถึง <input className="fld" style={{ width: 64 }} inputMode="numeric" placeholder="31" value={d2} onChange={(e) => setD2(e.target.value)} /></label>
              {filtered && <button className="btn btn-sm" onClick={() => { setQ(''); setD1(''); setD2(''); }}>ล้างตัวกรอง</button>}
            </>
          ) : (
            <>
              <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={tin} onChange={(e) => setTin(e.target.checked)} />แสดงเลขประจำตัวผู้เสียภาษีของคู่ค้า</label>
              <button onClick={() => window.print()} className="btn btn-pri"><Printer size={16} /> พิมพ์ / บันทึกเป็น PDF</button>
              <span className="hidden xl:block ml-auto text-xs muted">A4 แนวนอน · ปิด “ส่วนหัวและส่วนท้าย” · สเกล 100% · พิมพ์ทุกรายการ ไม่ขึ้นกับตัวกรอง</span>
            </>
          )}
          </div>
        </div>
        {err && <div className="text-sm err">โหลดข้อมูลไม่สำเร็จ: {err}</div>}
        {loading && <div className="text-sm muted">กำลังโหลด…</div>}

        {view === 'list' && (
          <div className="grid gap-3" style={{ gridTemplateColumns: '1fr' }}>
            {sheets.map((k) => <div key={k}>{ListTable({ kind: k, compact: true })}</div>)}
          </div>
        )}
      </div>

      {view === 'print' && (
        <div className="glass card-pad overflow-x-auto print:p-0 print:border-0 print:shadow-none">
          <div id="report-print" className="space-y-6">
            {sheets.map((k) => <Sheet key={k} kind={k} rows={data[k]} m={m} by={by} tin={tin} />)}
          </div>
        </div>
      )}
    </AppShell>
  );
}
