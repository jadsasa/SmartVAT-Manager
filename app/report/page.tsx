'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, FileDown } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { COMPANY } from '@/lib/vat';
import { r2, money, TH_MONTH } from '@/lib/format';
import { exportReportXlsx } from '@/lib/reportXlsx';

type Kind = 'purchase' | 'sales';
type Row = { id: string; ref_no: string; doc_date: string; inv_no: string; partner_name: string; branch: string; base: number; vat: number };

const MIN_ROWS: Record<Kind, number> = { purchase: 46, sales: 48 };
const ROW_MM: Record<Kind, number> = { purchase: 4.8, sales: 4.7 };
const FONT = '"Angsana New","AngsanaUPC","TH Sarabun New",Sarabun,"Noto Serif Thai",serif';
const thDate = (s: string) => {
  const [y, mo, d] = String(s).slice(0, 10).split('-').map(Number);
  if (!y || !mo || !d) return '';
  const by = y < 2400 ? y + 543 : y;
  return `${d}/${String(mo).padStart(2, '0')}/${by}`;
};
const cell = 'border border-black px-1 py-0 align-middle leading-none overflow-hidden';

export default function ReportPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const [kind, setKind] = useState<Kind>('purchase');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [xbusy, setXbusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { if (new URLSearchParams(window.location.search).get('kind') === 'sales') setKind('sales'); }, []);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    const table = kind === 'purchase' ? 'purchase_vat' : 'sales_vat';
    let res: any = await supabase.from(table).select('*, partners(branch)').eq('tax_month', tm).order('ref_no', { ascending: true });
    if (res.error) res = await supabase.from(table).select('*').eq('tax_month', tm).order('ref_no', { ascending: true });
    if (res.error) { setErr(res.error.message); setRows([]); }
    else setRows((res.data || []).map((r: any) => {
      const p = Array.isArray(r.partners) ? r.partners[0] : r.partners;
      return { id: r.id, ref_no: r.ref_no, doc_date: r.doc_date, inv_no: r.inv_no, partner_name: r.partner_name, branch: p?.branch || 'สำนักงานใหญ่', base: Number(r.base_amount) || 0, vat: Number(r.vat_amount) || 0 };
    }));
    setLoading(false);
  }, [kind, tm]);
  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => ({ base: r2(rows.reduce((s, r) => s + r.base, 0)), vat: r2(rows.reduce((s, r) => s + r.vat, 0)) }), [rows]);
  const blanks = Math.max(0, MIN_ROWS[kind] - rows.length);
  const isP = kind === 'purchase';
  const h = `${ROW_MM[kind]}mm`;

  return (
    <AppShell title="รายงานภาษี" sub={`พิมพ์รายงานภาษีซื้อ/ขาย เดือนภาษี ${tm}`} actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      <style>{`
        @page { size: A4 portrait; margin: 8mm; }
        @media print {
          body * { visibility: hidden !important; }
          #report-sheet, #report-sheet * { visibility: visible !important; }
          #report-sheet { position: absolute; left: 0; top: 0; width: 100% !important; box-shadow: none !important; padding: 0 !important; }
          html, body { background: #fff !important; }
        }
        #report-sheet thead { display: table-header-group; }
        #report-sheet tr { break-inside: avoid; }
      `}</style>
      <div className="print:hidden space-y-3">
        <div className="glass card-pad flex flex-wrap items-center gap-2">
          <div className="tabs">
            {(['purchase', 'sales'] as Kind[]).map((k) => (
              <button key={k} onClick={() => setKind(k)} className={kind === k ? 'on' : ''}>{k === 'purchase' ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย'}</button>
            ))}
          </div>
          <button onClick={() => window.print()} className="btn btn-pri"><Printer size={16} /> พิมพ์ / บันทึกเป็น PDF</button>
          <button disabled={xbusy} className="btn" onClick={async () => { setXbusy(true); setErr(''); try { await exportReportXlsx(tm, m, by); } catch (e: any) { setErr(e?.message || 'export ไม่สำเร็จ'); } setXbusy(false); }}>
            <FileDown size={16} /> {xbusy ? 'กำลังสร้างไฟล์…' : 'Export Excel'}
          </button>
          <span className="hidden xl:block ml-auto text-xs muted">ตอนพิมพ์: A4 แนวตั้ง, ปิด “ส่วนหัวและส่วนท้าย”, สเกล 100%</span>
        </div>
        {err && <div className="text-sm err">โหลดข้อมูลไม่สำเร็จ: {err}</div>}
        {loading && <div className="text-sm muted">กำลังโหลด…</div>}
      </div>

      <div className="glass card-pad overflow-x-auto print:p-0 print:border-0 print:shadow-none">
        <div
          id="report-sheet"
          className="mx-auto bg-white text-black shadow-lg"
          style={{ width: '194mm', minWidth: '194mm', padding: '6mm 4mm', fontFamily: FONT, fontSize: '14pt' }}
        >
          {/* เดือน/ปีภาษี */}
          <div className="flex items-center justify-center gap-3" style={{ fontSize: '18pt', height: '8mm' }}>
            <span>เดือน/ปีภาษี</span>
            <span>
              {TH_MONTH[m - 1]}-{String(by % 100).padStart(2, '0')}
            </span>
          </div>
          <div className="text-center" style={{ fontSize: '18pt', height: '7mm', lineHeight: '7mm' }}>
            {isP ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย'}
          </div>

          {/* ข้อมูลผู้ประกอบการ */}
          <table className="w-full" style={{ fontSize: '14pt', margin: '1.5mm 0 1.5mm' }}>
            <colgroup>
              <col style={{ width: '30mm' }} />
              <col style={{ width: '4mm' }} />
              <col />
              <col style={{ width: '66mm' }} />
            </colgroup>
            <tbody>
              <tr style={{ height: '5.5mm' }}>
                <td>ชื่อผู้ประกอบการ</td>
                <td>:</td>
                <td>{COMPANY.name}</td>
                <td>เลขประจำตัวผู้เสียภาษี : {COMPANY.taxId}</td>
              </tr>
              <tr style={{ height: '5.5mm' }}>
                <td>ชื่อสถานประกอบการ</td>
                <td>:</td>
                <td colSpan={2}>{COMPANY.name}</td>
              </tr>
              <tr style={{ height: '5.5mm' }}>
                <td>ที่อยู่สถานประกอบการ</td>
                <td>:</td>
                <td colSpan={2}>{COMPANY.address}</td>
              </tr>
            </tbody>
          </table>

          {/* ตาราง */}
          <table className="w-full border-collapse" style={{ tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '13pt', lineHeight: 1 }}>
            <colgroup>
              {isP ? (
                <>
                  <col style={{ width: '4.3%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '8.5%' }} />
                  <col style={{ width: '29.5%' }} />
                  <col style={{ width: '11.5%' }} />
                  <col style={{ width: '10.7%' }} />
                  <col style={{ width: '8.5%' }} />
                </>
              ) : (
                <>
                  <col style={{ width: '4.7%' }} />
                  <col style={{ width: '11.2%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '10.5%' }} />
                  <col style={{ width: '35%' }} />
                  <col style={{ width: '13.5%' }} />
                  <col style={{ width: '11.1%' }} />
                </>
              )}
            </colgroup>
            <thead>
              <tr style={{ height: '10mm' }}>
                <th className={`${cell} font-normal text-center`}>ลำดับ</th>
                <th className={`${cell} font-normal text-center`}>วัน เดือน ปี</th>
                <th className={`${cell} font-normal text-center`}>ใบกำกับภาษีเลขที่</th>
                <th className={`${cell} font-normal text-center`}>เลขที่ออกใหม่</th>
                <th className={`${cell} font-normal text-center`}>{isP ? 'ชื่อผู้ขายสินค้า / ผู้ให้บริการ' : 'ชื่อผู้ซื้อสินค้า / ผู้รับบริการ'}</th>
                {isP && <th className={`${cell} font-normal text-center`}>สถานประกอบการ</th>}
                <th className={`${cell} font-normal text-center`}>มูลค่าสินค้าหรือบริการ</th>
                <th className={`${cell} font-normal text-center`}>จำนวนเงินภาษีมูลค่าเพิ่ม</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} style={{ height: h }}>
                  <td className={`${cell} text-center`}>{i + 1}</td>
                  <td className={`${cell} text-center`}>{thDate(r.doc_date)}</td>
                  <td className={`${cell} text-center overflow-hidden whitespace-nowrap`} style={{ fontSize: r.inv_no.length > 16 ? '12pt' : undefined }}>
                    {r.inv_no}
                  </td>
                  <td className={`${cell} text-center`}>{r.ref_no}</td>
                  <td className={`${cell} text-left overflow-hidden whitespace-nowrap`}>{r.partner_name}</td>
                  {isP && <td className={`${cell} text-center overflow-hidden whitespace-nowrap`}>{r.branch}</td>}
                  <td className={`${cell} text-right`}>{money(r.base)}</td>
                  <td className={`${cell} text-right`}>{money(r.vat)}</td>
                </tr>
              ))}
              {Array.from({ length: blanks }).map((_, i) => (
                <tr key={`b${i}`} style={{ height: h }}>
                  {Array.from({ length: isP ? 8 : 7 }).map((__, j) => (
                    <td key={j} className={cell}>
                      &nbsp;
                    </td>
                  ))}
                </tr>
              ))}
              <tr style={{ height: '7mm' }}>
                <td colSpan={isP ? 6 : 5} className={`${cell} text-center font-bold`} style={{ fontSize: '15pt' }}>
                  รวมทั้งสิ้น
                </td>
                <td className={`${cell} text-right font-bold`} style={{ fontSize: '15pt' }}>
                  {money(totals.base)}
                </td>
                <td className={`${cell} text-right font-bold`} style={{ fontSize: '15pt' }}>
                  {money(totals.vat)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
