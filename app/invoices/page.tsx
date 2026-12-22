'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Printer, Trash2, Ban, Pencil } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import LockBanner from '@/components/LockBanner';
import PartnerModal, { Partner } from '@/components/PartnerModal';
import PartnerSelect from '@/components/PartnerSelect';
import QuotationImport from '@/components/QuotationImport';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { useLatest } from '@/lib/useLatest';
import { fromBase, nextSales, invPrefix, today, thDate, baht, thToIso, inTaxMonth } from '@/lib/vat';
import { addressWithBranch, companyFullName, r2 } from '@/lib/format';
import { countLines, HARD_LINES, MAX_LINES } from '@/lib/invoiceSheet';

type Item = { description: string; qty: string; unit: string; price: string };
const emptyItem = (): Item => ({ description: '', qty: '1', unit: 'ชิ้น', price: '' });
const emptyForm = () => ({ partnerId: '', dateTxt: thDate(today()), kind: 'goods', credit: '30', po: '', contact: '', note: '', pay: '' });
const custOf = (p: Partner) => ({ name: companyFullName(p.name), tax: p.tax_id || '', addr: addressWithBranch(p.address, p.branch, p.name) });
const numOrNull = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) ? n : null; };

export default function InvoicesPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const [data, setData] = useState<{ tm: string; rows: any[] }>({ tm: '', rows: [] });
  const ready = data.tm === tm; // ข้อมูลในมือเป็นของเดือนที่เลือกอยู่
  const list = ready ? data.rows : [];
  const begin = useLatest();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [salesRefs, setSalesRefs] = useState<string[]>([]);
  const [invNos, setInvNos] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(false);
  const [imp, setImp] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(emptyForm);
  const [items, setItems] = useState<Item[]>([emptyItem()]);
  const [edit, setEdit] = useState<any>(null); // ใบที่กำลังแก้ไข (null = ออกใบใหม่)
  const [cust, setCust] = useState({ name: '', tax: '', addr: '' });

  const load = useCallback(async () => {
    const live = begin();
    const [i, p, s, n] = await Promise.all([
      supabase.from('invoices').select('*').eq('tax_month', tm).order('inv_no'),
      supabase.from('partners').select('*').eq('type', 'customer').order('name'),
      supabase.from('sales_vat').select('ref_no,inv_no').eq('tax_month', tm),
      supabase.from('invoices').select('inv_no').like('inv_no', `${invPrefix(tm)}%`),
    ]);
    if (!live()) return;
    const bad = i.error || p.error || s.error || n.error;
    if (bad) return setErr(`โหลดข้อมูลไม่สำเร็จ: ${bad.message}`);
    setData({ tm, rows: i.data || [] });
    setPartners((p.data || []) as Partner[]);
    setSalesRefs((s.data || []).map((x: any) => x.ref_no));
    setInvNos([...(s.data || []), ...(n.data || [])].map((x: any) => x.inv_no));
  }, [tm, begin]);
  useEffect(() => { load(); }, [load]);
  const closeForm = useCallback(() => { setOpen(false); setEdit(null); setF(emptyForm()); setItems([emptyItem()]); setErr(''); }, []);
  useEffect(() => { closeForm(); }, [tm, closeForm]);

  const base = useMemo(() => r2(items.reduce((s, it) => s + (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0), 0)), [items]);
  const calc = fromBase(base);
  const lines = countLines(items.filter((it) => it.description.trim()).map((it) => it.description.trimEnd().split('\n')));
  const tooLong = `รายการยาว ${lines} บรรทัด พิมพ์ได้สูงสุด ${HARD_LINES} บรรทัดต่อใบ กรุณาแยกเป็นหลายใบ`;
  const next = nextSales(tm, salesRefs, invNos);

  async function issue() {
    setErr('');
    const p = partners.find((x) => x.id === f.partnerId);
    if (!p) return setErr('กรุณาเลือกลูกค้า');
    const full = companyFullName(p.name);
    const valid = items.filter((it) => it.description.trim() && parseFloat(it.price) > 0);
    if (!valid.length) return setErr('กรุณากรอกรายการสินค้า/บริการอย่างน้อย 1 รายการ');
    if (lines > HARD_LINES) return setErr(tooLong);
    const iso = thToIso(f.dateTxt);
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป (พ.ศ.)');
    if (!inTaxMonth(iso, tm) && !confirm(`วันที่ ${thDate(iso)} ไม่อยู่ในเดือนภาษี ${tm} ออกต่อหรือไม่?`)) return;
    setBusy(true);
    const { data: inv, error } = await supabase.from('invoices').insert({
      inv_no: next.inv, doc_date: iso, tax_month: tm, partner_id: p.id, customer_name: full, customer_tax_id: p.tax_id, customer_address: addressWithBranch(p.address, p.branch, p.name),
      po_no: f.po || null, contact: f.contact || null, credit_days: f.credit || '0', bill_note: f.note || null, pay_method: f.pay || null,
      base_amount: calc.base, vat_amount: calc.vat, status: 'issued', invoice_kind: f.kind,
    }).select().single();
    if (error || !inv) { setBusy(false); return setErr(error?.message || 'ออกใบกำกับไม่สำเร็จ'); }
    const { error: e2 } = await supabase.from('invoice_items').insert(valid.map((it, i) => ({ invoice_id: inv.id, sort: i + 1, description: it.description.trim(), qty: parseFloat(it.qty) || 1, unit: it.unit || null, unit_price: parseFloat(it.price) })));
    const { error: e3 } = await supabase.from('sales_vat').insert({ tax_month: tm, ref_no: next.ref, doc_date: iso, inv_no: next.inv, partner_id: p.id, partner_name: full, base_amount: calc.base, vat_amount: calc.vat, invoice_id: inv.id });
    if (e2 || e3) {
      await supabase.from('invoice_items').delete().eq('invoice_id', inv.id);
      await supabase.from('invoices').delete().eq('id', inv.id);
      setBusy(false);
      return setErr((e2 || e3)!.message);
    }
    setBusy(false); closeForm(); load();
  }

  async function startEdit(r: any) {
    setErr('');
    const { data, error } = await supabase.from('invoice_items').select('*').eq('invoice_id', r.id).order('sort');
    if (error) return setErr(error.message);
    setEdit(r);
    setF({ partnerId: r.partner_id || '', dateTxt: thDate(r.doc_date), kind: r.invoice_kind || '', credit: r.credit_days ?? '', po: r.po_no || '', contact: r.contact || '', note: r.bill_note || '', pay: r.pay_method || '' });
    setCust({ name: companyFullName(r.customer_name || ''), tax: r.customer_tax_id || '', addr: r.customer_address ? addressWithBranch(r.customer_address, partners.find((p) => p.id === r.partner_id)?.branch, r.customer_name) : '' });
    setItems(data?.length ? data.map((x: any) => ({ description: x.description, qty: x.qty == null ? '' : String(+x.qty), unit: x.unit || '', price: x.unit_price == null ? '' : String(+x.unit_price) })) : [emptyItem()]);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function pickPartner(id: string) {
    setF({ ...f, partnerId: id });
    const p = partners.find((x) => x.id === id);
    if (edit && p) setCust(custOf(p));
  }

  /** บันทึกการแก้ไข: เลขที่ใบกำกับ เดือนภาษี และเลขอ้างอิงคงเดิม, อัปเดตรายงานภาษีขายไปพร้อมกัน, ถ้าขั้นใดล้มเหลวจะคืนค่าเดิม */
  async function saveEdit() {
    setErr('');
    const name = cust.name.trim();
    if (!name) return setErr('กรุณากรอกชื่อลูกค้า');
    if (cust.tax && !/^\d{13}$/.test(cust.tax)) return setErr('เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
    if (items.some((it) => !it.description.trim() && parseFloat(it.price) > 0)) return setErr('มีรายการที่ใส่ราคาแต่ไม่มีรายละเอียด');
    // เก็บบรรทัดที่ไม่มีราคาไว้ด้วย (ใช้เป็นบรรทัดคำอธิบาย)
    const valid = items.filter((it) => it.description.trim());
    if (!valid.length || calc.base <= 0) return setErr('กรุณากรอกรายการสินค้า/บริการที่มีราคาอย่างน้อย 1 รายการ');
    if (lines > HARD_LINES) return setErr(tooLong);
    const iso = thToIso(f.dateTxt);
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป (พ.ศ.)');
    if (!inTaxMonth(iso, edit.tax_month) && !confirm(`วันที่ ${thDate(iso)} ไม่อยู่ในเดือนภาษี ${edit.tax_month} บันทึกต่อหรือไม่?`)) return;
    setBusy(true);
    const undo: (() => PromiseLike<any>)[] = [];
    try {
      const [sv, old, cn] = await Promise.all([
        supabase.from('sales_vat').select('*').eq('invoice_id', edit.id).is('credit_note_id', null).maybeSingle(),
        supabase.from('invoice_items').select('id').eq('invoice_id', edit.id),
        supabase.from('credit_notes').select('cn_no').eq('invoice_id', edit.id),
      ]);
      const e0 = sv.error || old.error || cn.error;
      if (e0) throw e0;
      if (!sv.data) throw new Error('ไม่พบรายการภาษีขายของใบนี้ จึงยังไม่ได้แก้ไข');
      if (cn.data?.length && !confirm(`ใบนี้มีใบลด/เพิ่มหนี้อ้างอิงอยู่ (${cn.data.map((x: any) => x.cn_no).join(', ')}) แก้ไขต่อหรือไม่?`)) { setBusy(false); return; }
      const partner_id = f.partnerId || null;
      const pick = (o: any, keys: string[]) => Object.fromEntries(keys.map((k) => [k, o[k]]));

      const svNew: any = { doc_date: iso, partner_id, partner_name: name === edit.customer_name ? sv.data.partner_name : name, base_amount: calc.base, vat_amount: calc.vat };
      const a = await supabase.from('sales_vat').update(svNew).eq('id', sv.data.id).select('id').single();
      if (a.error) throw a.error;
      undo.push(() => supabase.from('sales_vat').update(pick(sv.data, Object.keys(svNew))).eq('id', sv.data.id));

      const invNew: any = {
        doc_date: iso, partner_id, customer_name: name, customer_tax_id: cust.tax || null, customer_address: cust.addr.trim() || null,
        po_no: f.po.trim() || null, contact: f.contact.trim() || null, credit_days: f.credit.trim() || '0', bill_note: f.note.trim() || null, pay_method: f.pay.trim() || null,
        base_amount: calc.base, vat_amount: calc.vat, invoice_kind: f.kind || null,
      };
      const b = await supabase.from('invoices').update(invNew).eq('id', edit.id).eq('status', 'issued').select('id').single();
      if (b.error) throw b.error;
      undo.push(() => supabase.from('invoices').update(pick(edit, Object.keys(invNew))).eq('id', edit.id));

      const c = await supabase.from('invoice_items').insert(valid.map((it, i) => ({ invoice_id: edit.id, sort: i + 1, description: it.description.trimEnd(), qty: numOrNull(it.qty), unit: it.unit.trim() || null, unit_price: numOrNull(it.price) }))).select('id');
      if (c.error) throw c.error;
      undo.push(() => supabase.from('invoice_items').delete().in('id', c.data.map((x: any) => x.id)));

      if (old.data?.length) {
        const d = await supabase.from('invoice_items').delete().in('id', old.data.map((x: any) => x.id));
        if (d.error) throw d.error;
      }
      closeForm();
    } catch (e: any) {
      let failed = false;
      for (const u of undo.reverse()) { const { error } = await u(); if (error) failed = true; }
      setErr(`บันทึกไม่สำเร็จ: ${e.message}${failed ? ' (คืนค่าเดิมไม่ครบ กรุณาตรวจใบนี้อีกครั้ง)' : undo.length ? ' (คืนข้อมูลเดิมแล้ว)' : ''}`);
    }
    setBusy(false);
    load();
  }

  async function voidInv(r: any) {
    if (!confirm(`ยกเลิกใบกำกับ ${r.inv_no}? รายการภาษีขายของใบนี้จะถูกนำออกจากรายงาน`)) return;
    const a = await supabase.from('sales_vat').delete().eq('invoice_id', r.id);
    if (a.error) return setErr(a.error.message);
    const b = await supabase.from('invoices').update({ status: 'void' }).eq('id', r.id);
    if (b.error) return setErr(b.error.message);
    load();
  }

  return (
    <AppShell title="ออกใบกำกับภาษี" sub={`เดือนภาษี ${tm}`} actions={<><MonthPicker m={m} by={by} setM={setM} setBy={setBy} />{!locked && <><button className="btn" onClick={() => setImp(true)}>นำเข้าใบเสนอราคา</button><button className="btn btn-pri" onClick={() => { const show = !open || !!edit; closeForm(); setOpen(show); }}><Plus size={16} />ออกใบกำกับใหม่</button></>}</>}>
      {locked && <LockBanner tm={tm} />}
      {err && <p className="text-sm err">{err}</p>}
      {open && !locked && (
        <section className="glass card-pad space-y-3 form-card">
          {edit && <b>แก้ไขใบกำกับ {edit.inv_no}</b>}
          <div className="grid-form">
            <label className="lbl" style={{ gridColumn: 'span 2' }}>ลูกค้า
              <div className="flex gap-2">
                <PartnerSelect name="ลูกค้า" partners={partners} value={f.partnerId} onChange={pickPartner} empty={edit ? '-- ไม่ผูกกับทะเบียนลูกค้า --' : '-- เลือก --'} />
                <button type="button" className="btn" onClick={() => setModal(true)}><Plus size={16} />ใหม่</button>
                {edit && f.partnerId && <button type="button" className="btn" onClick={() => pickPartner(f.partnerId)}>ดึงข้อมูลล่าสุด</button>}
              </div>
            </label>
            {edit && <>
              <label className="lbl" style={{ gridColumn: 'span 2' }}>ชื่อลูกค้าบนใบกำกับ<input className="fld" value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} /></label>
              <label className="lbl">เลขประจำตัวผู้เสียภาษี<input className="fld" inputMode="numeric" maxLength={13} value={cust.tax} onChange={(e) => setCust({ ...cust, tax: e.target.value.replace(/\D/g, '') })} /></label>
              <label className="lbl" style={{ gridColumn: '1 / -1' }}>ที่อยู่ลูกค้า<input className="fld" value={cust.addr} onChange={(e) => setCust({ ...cust, addr: e.target.value })} /></label>
            </>}
            <label className="lbl">วันที่ (พ.ศ.)<input className="fld" value={f.dateTxt} onChange={(e) => setF({ ...f, dateTxt: e.target.value })} /></label>
            <label className="lbl">ประเภท<select className="fld" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{edit && !edit.invoice_kind && <option value="">ไม่ระบุ</option>}<option value="goods">ขายสินค้า</option><option value="service">บริการ</option></select></label>
            <label className="lbl">เครดิต (วัน หรือ “สด”)<input className="fld" value={f.credit} onChange={(e) => setF({ ...f, credit: e.target.value })} /></label>
            <label className="lbl">เลขที่ PO<input className="fld" value={f.po} onChange={(e) => setF({ ...f, po: e.target.value })} /></label>
            <label className="lbl">ผู้ติดต่อ<input className="fld" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></label>
            <label className="lbl">วิธีชำระเงิน<input className="fld" value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })} /></label>
          </div>
          <div className="space-y-2">
            <b className="text-sm">รายการ</b>
            {items.map((it, i) => (
              <div key={i} className="item-row">
                <textarea className="fld" style={{ resize: 'vertical' }} rows={it.description.split('\n').length} placeholder="รายละเอียดสินค้า/บริการ" value={it.description} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <input className="fld" inputMode="decimal" placeholder="จำนวน" value={it.qty} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                <input className="fld" placeholder="หน่วย" value={it.unit} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} />
                <input className="fld" inputMode="decimal" placeholder="ราคา/หน่วย" value={it.price} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                <button className="btn btn-icon btn-danger" aria-label="ลบรายการ" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <button className="btn btn-sm" onClick={() => setItems([...items, emptyItem()])}><Plus size={14} />เพิ่มรายการ</button>
            {lines > MAX_LINES && <p className={`text-sm ${lines > HARD_LINES ? 'err' : 'warn'}`}>{lines > HARD_LINES ? tooLong : `รายการยาว ${lines} บรรทัด (ปกติ ${MAX_LINES}) ใบพิมพ์จะย่อตัวอักษรให้พอดีหน้า`}</p>}
          </div>
          <label className="lbl">หมายเหตุ<textarea className="fld" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <div className="text-sm muted">{edit ? 'เลขที่ใบกำกับ (คงเดิม)' : 'เลขที่ใบกำกับที่จะออก'}: <b>{edit ? edit.inv_no : ready ? next.inv : '…'}</b> · ก่อน VAT <b>{baht(calc.base)}</b> · VAT 7% <b>{baht(calc.vat)}</b> · รวม <b>{baht(calc.base + calc.vat)}</b></div>
          {edit
            ? <div className="flex gap-2"><button className="btn btn-pri" disabled={busy} onClick={saveEdit}>{busy ? 'กำลังบันทึก…' : 'บันทึกการแก้ไข'}</button><button className="btn" disabled={busy} onClick={closeForm}>ปิดโดยไม่บันทึก</button></div>
            : <button className="btn btn-pri" disabled={busy || !ready} onClick={issue}>{busy ? 'กำลังออกใบกำกับ…' : 'ออกใบกำกับภาษี'}</button>}
        </section>
      )}
      <section className="glass tbl-wrap">
        <table className="tbl cards">
          <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th className="num">ก่อน VAT</th><th className="num">VAT</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td data-l="เลขที่">{r.inv_no}</td><td data-l="วันที่">{thDate(r.doc_date)}</td><td data-t="">{r.customer_name}</td>
                <td data-l="ก่อน VAT" className="num">{baht(+r.base_amount)}</td><td data-l="VAT" className="num">{baht(+r.vat_amount)}</td>
                <td data-l="สถานะ"><span className={`badge ${r.status === 'void' ? 'badge-bad' : 'badge-ok'}`}>{r.status === 'void' ? 'ยกเลิก' : 'ออกแล้ว'}</span></td>
                <td data-a="" style={{ whiteSpace: 'nowrap' }}>
                  <a className="btn btn-sm" href={`/invoices/print?id=${r.id}`} target="_blank" rel="noreferrer"><Printer size={14} />พิมพ์</a>{' '}
                  {r.status !== 'void' && !locked && <button className="btn btn-sm" disabled={busy} onClick={() => startEdit(r)}><Pencil size={14} />แก้ไข</button>}{' '}
                  {r.status !== 'void' && !locked && <button className="btn btn-sm btn-danger" onClick={() => voidInv(r)}><Ban size={14} />ยกเลิก</button>}
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 24 }}>{ready ? 'ยังไม่มีใบกำกับในเดือนนี้' : 'กำลังโหลด…'}</td></tr>}
          </tbody>
        </table>
      </section>
      {imp && <QuotationImport tm={tm} onClose={() => setImp(false)} onDone={() => load()} />}
      {modal && <PartnerModal type="customer" onClose={() => setModal(false)} onSaved={async (p) => { setModal(false); await load(); setF((x) => ({ ...x, partnerId: p.id })); if (edit) setCust(custOf(p)); }} />}
    </AppShell>
  );
}
