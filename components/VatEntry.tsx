'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import LockBanner from '@/components/LockBanner';
import PartnerModal, { Partner } from '@/components/PartnerModal';
import ScanButton from '@/components/ScanButton';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { fromBase, fromTotal, nextPurchaseRef, nextSales, thDate, baht, thToIso, inTaxMonth } from '@/lib/vat';
import { matchPartner, validTaxId } from '@/lib/ocrUtil';
import { openAttachment, removeAttachment, uploadAttachment } from '@/lib/attach';

type Kind = 'purchase' | 'sales';
const today = () => new Date().toISOString().slice(0, 10);

export default function VatEntry({ kind }: { kind: Kind }) {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const table = kind === 'purchase' ? 'purchase_vat' : 'sales_vat';
  const ptype = kind === 'purchase' ? 'supplier' : 'customer';
  const [rows, setRows] = useState<any[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [dateTxt, setDateTxt] = useState(thDate(today()));
  const [f, setF] = useState({ inv: '', partnerId: '', mode: 'base' as 'base' | 'total', amount: '' });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [modal, setModal] = useState<Partial<Partner> | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase.from(table).select('*').eq('tax_month', tm).order('doc_date').order('ref_no'),
      supabase.from('partners').select('*').eq('type', ptype).order('name'),
    ]);
    setRows(r.data || []);
    setPartners((p.data || []) as Partner[]);
  }, [table, tm, ptype]);
  useEffect(() => { load(); }, [load]);

  const calc = useMemo(() => { const n = parseFloat(f.amount); if (!n || n <= 0) return null; return f.mode === 'base' ? fromBase(n) : fromTotal(n); }, [f.amount, f.mode]);
  const tot = useMemo(() => ({ b: rows.reduce((s, r) => s + +r.base_amount, 0), v: rows.reduce((s, r) => s + +r.vat_amount, 0) }), [rows]);
  const refs = rows.map((r) => r.ref_no);
  const preview = kind === 'purchase' ? { ref: nextPurchaseRef(tm, refs), inv: '' } : nextSales(tm, refs);
  const dupInv = f.inv.trim() && rows.some((r) => r.inv_no === f.inv.trim() && (kind === 'purchase' ? r.partner_id === f.partnerId : true));

  async function save() {
    setErr('');
    const p = partners.find((x) => x.id === f.partnerId);
    if (!p || !calc) return setErr('กรุณาเลือกคู่ค้าและกรอกจำนวนเงิน');
    const inv = kind === 'sales' && !f.inv ? preview.inv : f.inv.trim();
    if (!inv) return setErr('กรุณากรอกเลขที่ใบกำกับภาษี');
    if (dupInv) return setErr('มีเลขที่ใบกำกับภาษีนี้ของคู่ค้ารายนี้ในเดือนนี้แล้ว');
    const iso = thToIso(dateTxt);
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป (พ.ศ.) เช่น 15/10/2569');
    if (!inTaxMonth(iso, tm) && !confirm(`วันที่ ${thDate(iso)} ไม่อยู่ในเดือนภาษี ${tm} บันทึกต่อหรือไม่?`)) return;
    setBusy(true);
    try {
      let attachment_path: string | null = null;
      if (file) attachment_path = await uploadAttachment(table, file);
      const { error } = await supabase.from(table).insert({ tax_month: tm, ref_no: preview.ref, doc_date: iso, inv_no: inv, partner_id: p.id, partner_name: p.name, base_amount: calc.base, vat_amount: calc.vat, attachment_path });
      if (error) { if (attachment_path) await removeAttachment(attachment_path); throw new Error(error.message); }
      setF({ ...f, inv: '', amount: '' }); setFile(null); if (fileRef.current) fileRef.current.value = ''; setNote('');
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  async function del(r: any) {
    if (!confirm(`ลบรายการ ${r.inv_no}?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', r.id);
    if (error) return setErr(error.message);
    if (r.attachment_path) await removeAttachment(r.attachment_path);
    load();
  }
  async function attachLater(r: any, f2?: File | null) {
    if (!f2) return;
    try {
      const path = await uploadAttachment(table, f2);
      const { error } = await supabase.from(table).update({ attachment_path: path }).eq('id', r.id);
      if (error) { await removeAttachment(path); throw new Error(error.message); }
      load();
    } catch (e: any) { setErr(e.message); }
  }

  async function onInvoice(d: any, w: string[]) {
    const notes = [...w];
    const p = matchPartner(partners, d.seller_name, d.seller_tax_id);
    if (p) {
      if (!p.tax_id && validTaxId(d.seller_tax_id)) { await supabase.from('partners').update({ tax_id: d.seller_tax_id }).eq('id', p.id); notes.push(`บันทึกเลขผู้เสียภาษีให้ ${p.name} แล้ว`); load(); }
    } else {
      setModal({ name: d.seller_name || '', tax_id: d.seller_tax_id || '' });
      notes.push('ไม่พบผู้ขายนี้ในระบบ ตรวจข้อมูลแล้วกดบันทึกเพื่อเพิ่มผู้ขายใหม่');
    }
    if (d.doc_date) setDateTxt(thDate(d.doc_date));
    setF((x) => ({ ...x, inv: d.inv_no || x.inv, partnerId: p?.id || x.partnerId, mode: 'base', amount: d.base_amount != null ? String(d.base_amount) : x.amount }));
    setNote(notes.length ? notes.join(' · ') : 'อ่านเอกสารสำเร็จ ตรวจความถูกต้องก่อนกดบันทึก');
  }

  const title = kind === 'purchase' ? 'ภาษีซื้อ' : 'ภาษีขาย';
  return (
    <AppShell title={title} sub={`บันทึกรายการ${title} เดือนภาษี ${tm}`} actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      {locked && <LockBanner tm={tm} />}
      {!locked && (
        <section className="glass card-pad space-y-3">
          {kind === 'purchase' && (
            <div className="space-y-1">
              <ScanButton mode="invoice" label="สแกนใบกำกับภาษีซื้อ" onResult={onInvoice} />
              {note && <p className="text-sm warn">{note}</p>}
            </div>
          )}
          <div className="grid-form">
            <label className="lbl">วันที่ (วว/ดด/พ.ศ.)<input className="fld" inputMode="numeric" placeholder="15/10/2569" value={dateTxt} onChange={(e) => setDateTxt(e.target.value)} /></label>
            <label className="lbl">เลขที่ใบกำกับภาษี{kind === 'sales' && <span> (ว่าง = {preview.inv})</span>}
              <input className="fld" value={f.inv} onChange={(e) => setF({ ...f, inv: e.target.value })} />
              {dupInv && <span className="text-xs warn">เลขนี้มีแล้วในเดือนนี้</span>}
            </label>
            <label className="lbl" style={{ gridColumn: 'span 2' }}>{kind === 'purchase' ? 'ผู้ขาย' : 'ลูกค้า'}
              <div className="flex gap-2">
                <select className="fld flex-1" value={f.partnerId} onChange={(e) => setF({ ...f, partnerId: e.target.value })}>
                  <option value="">-- เลือก --</option>
                  {partners.map((p) => <option key={p.id} value={p.id}>{p.name}{p.branch !== 'สำนักงานใหญ่' ? ` (${p.branch})` : ''}</option>)}
                </select>
                <button type="button" onClick={() => setModal({})} className="btn"><Plus size={16} />ใหม่</button>
              </div>
            </label>
            <label className="lbl">กรอกเป็น
              <select className="fld" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as any })}><option value="base">ยอดก่อน VAT</option><option value="total">ยอดรวม VAT</option></select>
            </label>
            <label className="lbl">จำนวนเงิน<input type="number" step="0.01" className="fld" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
            <label className="lbl">ไฟล์แนบ (รูป/PDF)
              <input ref={fileRef} type="file" accept="image/*,application/pdf" className="fld" style={{ paddingTop: 8 }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <div className="text-sm muted">
            เลขที่อ้างอิงถัดไป: <b>{preview.ref}</b>
            {calc && <> · ก่อน VAT <b>{baht(calc.base)}</b> · VAT 7% <b>{baht(calc.vat)}</b> · รวม <b>{baht(calc.base + calc.vat)}</b></>}
          </div>
          {err && <p className="text-sm err">{err}</p>}
          <button onClick={save} disabled={busy} className="btn btn-pri">{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </section>
      )}
      {locked && err && <p className="text-sm err">{err}</p>}

      <section className="glass tbl-wrap">
        <div className="flex justify-between items-center p-3"><b>รายงาน{title} เดือน {tm} ({rows.length} รายการ)</b></div>
        <table className="tbl">
          <thead><tr>{['ลำดับ', 'วันที่', 'ใบกำกับภาษีเลขที่', 'เลขที่ออกใหม่', 'ชื่อ', 'มูลค่า', 'VAT', 'ไฟล์', ''].map((h) => <th key={h} className={h === 'มูลค่า' || h === 'VAT' ? 'num' : ''}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const linked = r.invoice_id || r.credit_note_id;
              return (
                <tr key={r.id}>
                  <td>{i + 1}</td><td>{thDate(r.doc_date)}</td>
                  <td>{r.inv_no}{r.credit_note_id && <span className="badge ml-2">ใบลด/เพิ่มหนี้</span>}</td>
                  <td>{r.ref_no}</td><td>{r.partner_name}</td>
                  <td className="num">{baht(+r.base_amount)}</td><td className="num">{baht(+r.vat_amount)}</td>
                  <td>
                    {r.attachment_path ? <button className="btn btn-sm btn-icon" title="เปิดไฟล์แนบ" onClick={() => openAttachment(r.attachment_path).catch((e) => setErr(e.message))}><Paperclip size={14} /></button>
                      : !locked && <label className="btn btn-sm btn-icon" title="แนบไฟล์"><Plus size={14} /><input type="file" hidden accept="image/*,application/pdf" onChange={(e) => attachLater(r, e.target.files?.[0])} /></label>}
                  </td>
                  <td>{!locked && !linked && <button onClick={() => del(r)} className="btn btn-sm btn-icon btn-danger" aria-label="ลบ"><Trash2 size={14} /></button>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 24 }}>ยังไม่มีรายการในเดือนนี้</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={5}>รวมทั้งสิ้น</td><td className="num">{baht(tot.b)}</td><td className="num">{baht(tot.v)}</td><td colSpan={2} /></tr></tfoot>
        </table>
      </section>
      {modal && <PartnerModal type={ptype} initial={modal} onClose={() => setModal(null)} onSaved={async (p) => { setModal(null); await load(); setF((x) => ({ ...x, partnerId: p.id })); }} />}
    </AppShell>
  );
}
