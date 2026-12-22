'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import LockBanner from '@/components/LockBanner';
import PartnerModal, { Partner } from '@/components/PartnerModal';
import PartnerSelect from '@/components/PartnerSelect';
import ScanButton from '@/components/ScanButton';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { useLatest } from '@/lib/useLatest';
import { fromBase, fromTotal, nextPurchaseRef, nextSales, invPrefix, today, thDate, baht, thToIso, inTaxMonth } from '@/lib/vat';
import { matchPartner, validTaxId } from '@/lib/ocrUtil';
import { r2 } from '@/lib/format';
import { openAttachment, removeAttachment, uploadAttachment } from '@/lib/attach';

type Kind = 'purchase' | 'sales';
const emptyForm = () => ({ inv: '', partnerId: '', mode: 'base' as 'base' | 'total', amount: '', vat: '' }); // vat ว่าง = คำนวณ 7% ให้

export default function VatEntry({ kind }: { kind: Kind }) {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const table = kind === 'purchase' ? 'purchase_vat' : 'sales_vat';
  const ptype = kind === 'purchase' ? 'supplier' : 'customer';
  const [data, setData] = useState<{ tm: string; rows: any[] }>({ tm: '', rows: [] });
  const ready = data.tm === tm; // ข้อมูลในมือเป็นของเดือนที่เลือกอยู่
  const rows = useMemo(() => (ready ? data.rows : []), [ready, data]);
  const begin = useLatest();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [dateTxt, setDateTxt] = useState('');
  const [f, setF] = useState(emptyForm);
  const [edit, setEdit] = useState<any>(null); // แถวที่กำลังแก้ไข (null = เพิ่มใหม่)
  const [invNos, setInvNos] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [modal, setModal] = useState<Partial<Partner> | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const live = begin();
    const [r, p, n] = await Promise.all([
      supabase.from(table).select('*').eq('tax_month', tm).order('doc_date').order('ref_no'),
      supabase.from('partners').select('*').eq('type', ptype).order('name'),
      kind === 'sales' ? supabase.from('invoices').select('inv_no').like('inv_no', `${invPrefix(tm)}%`) : null,
    ]);
    if (!live()) return;
    const bad = r.error || p.error || n?.error;
    if (bad) return setErr(`โหลดข้อมูลไม่สำเร็จ: ${bad.message}`);
    setInvNos((n?.data || []).map((x: any) => x.inv_no));
    setData({ tm, rows: r.data || [] });
    setPartners((p.data || []) as Partner[]);
  }, [table, tm, ptype, kind, begin]);
  useEffect(() => { load(); }, [load]);

  // ภาษีซื้อ: เว้นวันที่ว่างไว้จนกว่าจะอ่านไฟล์หรือกรอกเอง
  const reset = useCallback((keepOpen = false) => {
    setOpen(keepOpen); setEdit(null); setF(emptyForm()); setDateTxt(kind === 'purchase' ? '' : thDate(today()));
    setFile(null); if (fileRef.current) fileRef.current.value = ''; setNote(''); setErr('');
  }, [kind]);
  useEffect(() => { reset(); }, [reset, tm]);

  const calc = useMemo(() => { const n = parseFloat(f.amount); if (!n || n <= 0) return null;
    const auto = f.mode === 'base' ? fromBase(n) : fromTotal(n);
    const v = parseFloat(f.vat);
    if (f.vat.trim() === '' || !Number.isFinite(v)) return { ...auto, off: 0 };
    const base = f.mode === 'base' ? r2(n) : r2(n - v);
    return { base, vat: r2(v), off: r2(v - fromBase(base).vat) };
  }, [f.amount, f.mode, f.vat]);
  const tot = useMemo(() => ({ b: rows.reduce((s, r) => s + +r.base_amount, 0), v: rows.reduce((s, r) => s + +r.vat_amount, 0) }), [rows]);
  const refs = rows.map((r) => r.ref_no);
  const preview = kind === 'purchase' ? { ref: nextPurchaseRef(tm, refs), inv: '' } : nextSales(tm, refs, [...rows.map((r) => r.inv_no), ...invNos]);
  const dupInv = f.inv.trim() && rows.some((r) => r.id !== edit?.id && r.inv_no === f.inv.trim() && (kind === 'purchase' ? r.partner_id === f.partnerId : true));

  async function save() {
    setErr('');
    const p = partners.find((x) => x.id === f.partnerId);
    const keepName = edit && f.partnerId === (edit.partner_id || ''); // ไม่ได้เปลี่ยนคู่ค้า = คงชื่อเดิมตามเอกสาร
    if ((!p && !keepName) || !calc) return setErr('กรุณาเลือกคู่ค้าและกรอกจำนวนเงิน');
    if (calc.vat < 0 || calc.base <= 0) return setErr('ยอด VAT ไม่ถูกต้อง');
    const inv = kind === 'sales' && !edit && !f.inv.trim() ? preview.inv : f.inv.trim();
    if (!inv) return setErr('กรุณากรอกเลขที่ใบกำกับภาษี');
    if (dupInv) return setErr('มีเลขที่ใบกำกับภาษีนี้ของคู่ค้ารายนี้ในเดือนนี้แล้ว');
    const iso = thToIso(dateTxt);
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป (พ.ศ.) เช่น 15/10/2569');
    if (!inTaxMonth(iso, tm) && !confirm(`วันที่ ${thDate(iso)} ไม่อยู่ในเดือนภาษี ${tm} บันทึกต่อหรือไม่?`)) return;
    setBusy(true);
    try {
      if (kind === 'purchase' && f.partnerId) {
        // บิลเดียวกันอาจถูกลงไว้แล้วในเดือนอื่น
        const { data: same, error: e0 } = await supabase.from(table).select('id,tax_month,ref_no').eq('partner_id', f.partnerId).eq('inv_no', inv);
        if (e0) throw new Error(e0.message);
        const other = same.filter((r: any) => r.id !== edit?.id);
        if (other.length && !confirm(`บิลเลขที่ ${inv} ของผู้ขายรายนี้ลงไว้แล้วในเดือน ${other.map((r: any) => `${r.tax_month} (${r.ref_no})`).join(', ')} บันทึกซ้ำหรือไม่?`)) { setBusy(false); return; }
      }
      let attachment_path: string | null = null;
      if (file) attachment_path = await uploadAttachment(table, file);
      const row = { doc_date: iso, inv_no: inv, partner_id: f.partnerId || null, partner_name: keepName ? edit.partner_name : p!.name, base_amount: calc.base, vat_amount: calc.vat };
      const { error } = edit
        ? await supabase.from(table).update({ ...row, ...(attachment_path ? { attachment_path } : {}) }).eq('id', edit.id).select('id').single()
        : await supabase.from(table).insert({ ...row, tax_month: tm, ref_no: preview.ref, attachment_path });
      if (error) { if (attachment_path) await removeAttachment(attachment_path); throw new Error(error.message); }
      if (attachment_path && edit?.attachment_path) await removeAttachment(edit.attachment_path);
      reset(!edit);
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  function startEdit(r: any) {
    reset(true);
    setEdit(r); setDateTxt(thDate(r.doc_date));
    setF({ inv: r.inv_no, partnerId: r.partner_id || '', mode: 'base', amount: String(+r.base_amount), vat: String(+r.vat_amount) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function del(r: any) {
    if (!confirm(`ลบรายการ ${r.inv_no}?`)) return;
    const { error } = await supabase.from(table).delete().eq('id', r.id);
    if (error) return setErr(error.message);
    if (r.attachment_path) await removeAttachment(r.attachment_path);
    if (edit?.id === r.id) reset();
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

  async function onInvoice(d: any, w: string[], src: File) {
    setOpen(true); setFile(src); if (fileRef.current) fileRef.current.value = '';
    const notes = [...w];
    const p = matchPartner(partners, d.seller_name, d.seller_tax_id);
    if (p) {
      if (!p.tax_id && validTaxId(d.seller_tax_id)) { await supabase.from('partners').update({ tax_id: d.seller_tax_id }).eq('id', p.id); notes.push(`บันทึกเลขผู้เสียภาษีให้ ${p.name} แล้ว`); load(); }
    } else {
      setModal({ name: d.seller_name || '', tax_id: d.seller_tax_id || '' });
      notes.push('ไม่พบผู้ขายนี้ในระบบ ตรวจข้อมูลแล้วกดบันทึกเพื่อเพิ่มผู้ขายใหม่');
    }
    setDateTxt(d.doc_date ? thDate(d.doc_date) : '');
    if (!d.doc_date) notes.push('อ่านวันที่ไม่ได้ กรุณากรอกเอง');
    setF((x) => ({ ...x, inv: d.inv_no || x.inv, partnerId: p?.id || x.partnerId, mode: 'base', amount: d.base_amount != null ? String(d.base_amount) : x.amount, vat: d.base_amount != null && d.vat_amount != null ? String(d.vat_amount) : '' }));
    setNote(notes.length ? notes.join(' · ') : 'อ่านเอกสารสำเร็จ ตรวจความถูกต้องก่อนกดบันทึก');
  }

  const title = kind === 'purchase' ? 'ภาษีซื้อ' : 'ภาษีขาย';
  return (
    <AppShell title={title} sub={`บันทึกรายการ${title} เดือนภาษี ${tm}`} actions={<><MonthPicker m={m} by={by} setM={setM} setBy={setBy} />{!locked && !open && <button className="btn btn-pri" onClick={() => reset(true)}><Plus size={16} />เพิ่มรายการ</button>}</>}>
      {locked && <LockBanner tm={tm} />}
      {!locked && kind === 'purchase' && <ScanButton mode="invoice" label="สแกนใบกำกับภาษีซื้อ" onResult={onInvoice} />}
      {!locked && open && (
        <section className="glass card-pad space-y-3 form-card">
          {note && <p className="text-sm warn">{note}</p>}
          {edit && <b>แก้ไขรายการ {edit.ref_no} · {edit.inv_no}</b>}
          <div className="grid-form">
            <label className="lbl">วันที่ (วว/ดด/พ.ศ.)<input className="fld" inputMode="numeric" placeholder="15/10/2569" value={dateTxt} onChange={(e) => setDateTxt(e.target.value)} /></label>
            <label className="lbl">เลขที่ใบกำกับภาษี{kind === 'sales' && !edit && <span> (ว่าง = {preview.inv})</span>}
              <input className="fld" value={f.inv} onChange={(e) => setF({ ...f, inv: e.target.value })} />
              {dupInv && <span className="text-xs warn">เลขนี้มีแล้วในเดือนนี้</span>}
            </label>
            <label className="lbl" style={{ gridColumn: 'span 2' }}>{kind === 'purchase' ? 'ผู้ขาย' : 'ลูกค้า'}
              <div className="flex gap-2">
                <PartnerSelect name={kind === 'purchase' ? 'ผู้ขาย' : 'ลูกค้า'} partners={partners} value={f.partnerId} onChange={(id) => setF({ ...f, partnerId: id })} empty={edit && !edit.partner_id ? edit.partner_name : '-- เลือก --'} />
                <button type="button" onClick={() => setModal({})} className="btn"><Plus size={16} />ใหม่</button>
              </div>
            </label>
            <label className="lbl">กรอกเป็น
              <select className="fld" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as any, vat: '' })}><option value="base">ยอดก่อน VAT</option><option value="total">ยอดรวม VAT</option></select>
            </label>
            <label className="lbl">จำนวนเงิน<input type="number" step="0.01" className="fld" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value, vat: '' })} /></label>
            <label className="lbl">VAT ตามบิล (ว่าง = 7%)
              <input type="number" step="0.01" className="fld" placeholder={calc ? String(calc.vat) : ''} value={f.vat} onChange={(e) => setF({ ...f, vat: e.target.value })} />
              {!!calc && Math.abs(calc.off) > 0.05 && <span className="text-xs warn">ต่างจาก 7% อยู่ {baht(calc.off)} ตรวจกับบิล</span>}
            </label>
            <label className="lbl">ไฟล์แนบ (รูป/PDF)
              <input ref={fileRef} type="file" accept="image/*,application/pdf" className="fld" style={{ paddingTop: 8 }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
              {file ? <span className="text-xs flex items-center gap-1">จะแนบ: {file.name}<button type="button" aria-label="ไม่แนบไฟล์นี้" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }}><X size={14} /></button></span>
                : edit?.attachment_path && <span className="text-xs">มีไฟล์แนบอยู่แล้ว เลือกไฟล์ใหม่ถ้าต้องการแทนที่</span>}
            </label>
          </div>
          <div className="text-sm muted">
            {edit ? 'เลขที่อ้างอิง' : 'เลขที่อ้างอิงถัดไป'}: <b>{edit ? edit.ref_no : preview.ref}</b>
            {calc && <> · ก่อน VAT <b>{baht(calc.base)}</b> · VAT <b>{baht(calc.vat)}</b> · รวม <b>{baht(calc.base + calc.vat)}</b></>}
          </div>
          {err && <p className="text-sm err">{err}</p>}
          <button onClick={save} disabled={busy || !ready} className="btn btn-pri">{busy ? 'กำลังบันทึก…' : edit ? 'บันทึกการแก้ไข' : 'บันทึก'}</button>
          <button onClick={() => reset()} disabled={busy} className="btn ml-2">ปิด{edit && 'โดยไม่บันทึก'}</button>
        </section>
      )}
      {(locked || !open) && err && <p className="text-sm err">{err}</p>}

      <section className="glass tbl-wrap">
        <div className="flex justify-between items-center p-3"><b>รายงาน{title} เดือน {tm} ({rows.length} รายการ)</b></div>
        <table className="tbl cards">
          <thead><tr>{['ลำดับ', 'วันที่', 'ใบกำกับภาษีเลขที่', 'เลขที่ออกใหม่', 'ชื่อ', 'มูลค่า', 'VAT', 'ไฟล์', ''].map((h) => <th key={h} className={h === 'มูลค่า' || h === 'VAT' ? 'num' : ''}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const linked = r.invoice_id || r.credit_note_id;
              return (
                <tr key={r.id}>
                  <td data-l="ลำดับ">{i + 1}</td><td data-l="วันที่">{thDate(r.doc_date)}</td>
                  <td data-l="ใบกำกับ">{r.inv_no}{r.credit_note_id && <span className="badge ml-2">ใบลด/เพิ่มหนี้</span>}</td>
                  <td data-l="เลขที่ออกใหม่">{r.ref_no}</td><td data-t="">{r.partner_name}</td>
                  <td data-l="มูลค่า" className="num">{baht(+r.base_amount)}</td><td data-l="VAT" className="num">{baht(+r.vat_amount)}</td>
                  <td data-l="ไฟล์">
                    {r.attachment_path ? <button className="btn btn-sm btn-icon" title="เปิดไฟล์แนบ" onClick={() => openAttachment(r.attachment_path).catch((e) => setErr(e.message))}><Paperclip size={14} /></button>
                      : !locked && <label className="btn btn-sm btn-icon" title="แนบไฟล์"><Plus size={14} /><input type="file" hidden accept="image/*,application/pdf" onChange={(e) => attachLater(r, e.target.files?.[0])} /></label>}
                  </td>
                  <td data-a="" style={{ whiteSpace: 'nowrap' }}>{!locked && linked && <a className="btn btn-sm" href={r.invoice_id ? '/invoices' : '/credit-notes'} title="รายการนี้มาจากเอกสาร แก้ไขที่หน้าเอกสาร">{r.invoice_id ? 'แก้ที่ใบกำกับ' : 'ดูใบลด/เพิ่มหนี้'}</a>}
                    {!locked && !linked && <button onClick={() => startEdit(r)} disabled={busy} className="btn btn-sm btn-icon" aria-label="แก้ไข"><Pencil size={14} /></button>}{' '}
                    {!locked && !linked && <button onClick={() => del(r)} className="btn btn-sm btn-icon btn-danger" aria-label="ลบ"><Trash2 size={14} /></button>}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 24 }}>{ready ? 'ยังไม่มีรายการในเดือนนี้' : 'กำลังโหลด…'}</td></tr>}
          </tbody>
          <tfoot><tr><td data-t="" colSpan={5}>รวมทั้งสิ้น</td><td data-l="มูลค่า" className="num">{baht(tot.b)}</td><td data-l="VAT" className="num">{baht(tot.v)}</td><td colSpan={2} /></tr></tfoot>
        </table>
      </section>
      {modal && <PartnerModal type={ptype} initial={modal} onClose={() => setModal(null)} onSaved={async (p) => { setModal(null); await load(); setF((x) => ({ ...x, partnerId: p.id })); }} />}
    </AppShell>
  );
}
