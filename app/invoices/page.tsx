'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Printer, Trash2, Ban } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import LockBanner from '@/components/LockBanner';
import PartnerModal, { Partner } from '@/components/PartnerModal';
import QuotationImport from '@/components/QuotationImport';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { fromBase, nextSales, thDate, baht, thToIso, inTaxMonth } from '@/lib/vat';
import { r2 } from '@/lib/format';

type Item = { description: string; qty: string; unit: string; price: string };
const emptyItem = (): Item => ({ description: '', qty: '1', unit: 'ชิ้น', price: '' });
const today = () => new Date().toISOString().slice(0, 10);

export default function InvoicesPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const [list, setList] = useState<any[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [salesRefs, setSalesRefs] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(false);
  const [imp, setImp] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ partnerId: '', dateTxt: thDate(today()), kind: 'goods', credit: '30', po: '', contact: '', note: '', pay: '' });
  const [items, setItems] = useState<Item[]>([emptyItem()]);

  const load = useCallback(async () => {
    const [i, p, s] = await Promise.all([
      supabase.from('invoices').select('*').eq('tax_month', tm).order('inv_no'),
      supabase.from('partners').select('*').eq('type', 'customer').order('name'),
      supabase.from('sales_vat').select('ref_no').eq('tax_month', tm),
    ]);
    setList(i.data || []);
    setPartners((p.data || []) as Partner[]);
    setSalesRefs((s.data || []).map((x: any) => x.ref_no));
  }, [tm]);
  useEffect(() => { load(); }, [load]);

  const base = useMemo(() => r2(items.reduce((s, it) => s + (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0), 0)), [items]);
  const calc = fromBase(base);
  const next = nextSales(tm, salesRefs);

  async function issue() {
    setErr('');
    const p = partners.find((x) => x.id === f.partnerId);
    if (!p) return setErr('กรุณาเลือกลูกค้า');
    const valid = items.filter((it) => it.description.trim() && parseFloat(it.price) > 0);
    if (!valid.length) return setErr('กรุณากรอกรายการสินค้า/บริการอย่างน้อย 1 รายการ');
    const iso = thToIso(f.dateTxt);
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง ใช้ วว/ดด/ปปปป (พ.ศ.)');
    if (!inTaxMonth(iso, tm) && !confirm(`วันที่ ${thDate(iso)} ไม่อยู่ในเดือนภาษี ${tm} ออกต่อหรือไม่?`)) return;
    setBusy(true);
    const { data: inv, error } = await supabase.from('invoices').insert({
      inv_no: next.inv, doc_date: iso, tax_month: tm, partner_id: p.id, customer_name: p.name, customer_tax_id: p.tax_id, customer_address: p.address,
      po_no: f.po || null, contact: f.contact || null, credit_days: f.credit || '0', bill_note: f.note || null, pay_method: f.pay || null,
      base_amount: calc.base, vat_amount: calc.vat, status: 'issued', invoice_kind: f.kind,
    }).select().single();
    if (error || !inv) { setBusy(false); return setErr(error?.message || 'ออกใบกำกับไม่สำเร็จ'); }
    const { error: e2 } = await supabase.from('invoice_items').insert(valid.map((it, i) => ({ invoice_id: inv.id, sort: i + 1, description: it.description.trim(), qty: parseFloat(it.qty) || 1, unit: it.unit || null, unit_price: parseFloat(it.price) })));
    const { error: e3 } = await supabase.from('sales_vat').insert({ tax_month: tm, ref_no: next.ref, doc_date: iso, inv_no: next.inv, partner_id: p.id, partner_name: p.name, base_amount: calc.base, vat_amount: calc.vat, invoice_id: inv.id });
    if (e2 || e3) {
      await supabase.from('invoice_items').delete().eq('invoice_id', inv.id);
      await supabase.from('invoices').delete().eq('id', inv.id);
      setBusy(false);
      return setErr((e2 || e3)!.message);
    }
    setBusy(false); setOpen(false); setItems([emptyItem()]); load();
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
    <AppShell title="ออกใบกำกับภาษี" sub={`เดือนภาษี ${tm}`} actions={<><MonthPicker m={m} by={by} setM={setM} setBy={setBy} />{!locked && <><button className="btn" onClick={() => setImp(true)}>นำเข้าใบเสนอราคา</button><button className="btn btn-pri" onClick={() => setOpen((v) => !v)}><Plus size={16} />ออกใบกำกับใหม่</button></>}</>}>
      {locked && <LockBanner tm={tm} />}
      {err && <p className="text-sm err">{err}</p>}
      {open && !locked && (
        <section className="glass card-pad space-y-3">
          <div className="grid-form">
            <label className="lbl" style={{ gridColumn: 'span 2' }}>ลูกค้า
              <div className="flex gap-2">
                <select className="fld flex-1" value={f.partnerId} onChange={(e) => setF({ ...f, partnerId: e.target.value })}>
                  <option value="">-- เลือก --</option>
                  {partners.map((p) => <option key={p.id} value={p.id}>{p.name}{p.branch !== 'สำนักงานใหญ่' ? ` (${p.branch})` : ''}</option>)}
                </select>
                <button type="button" className="btn" onClick={() => setModal(true)}><Plus size={16} />ใหม่</button>
              </div>
            </label>
            <label className="lbl">วันที่ (พ.ศ.)<input className="fld" value={f.dateTxt} onChange={(e) => setF({ ...f, dateTxt: e.target.value })} /></label>
            <label className="lbl">ประเภท<select className="fld" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="goods">ขายสินค้า</option><option value="service">บริการ</option></select></label>
            <label className="lbl">เครดิต (วัน)<input className="fld" inputMode="numeric" value={f.credit} onChange={(e) => setF({ ...f, credit: e.target.value })} /></label>
            <label className="lbl">เลขที่ PO<input className="fld" value={f.po} onChange={(e) => setF({ ...f, po: e.target.value })} /></label>
            <label className="lbl">ผู้ติดต่อ<input className="fld" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></label>
            <label className="lbl">วิธีชำระเงิน<input className="fld" value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })} /></label>
          </div>
          <div className="space-y-2">
            <b className="text-sm">รายการ</b>
            {items.map((it, i) => (
              <div key={i} className="grid gap-2" style={{ gridTemplateColumns: 'minmax(160px,1fr) 80px 90px 120px 40px' }}>
                <input className="fld" placeholder="รายละเอียดสินค้า/บริการ" value={it.description} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                <input className="fld" inputMode="decimal" placeholder="จำนวน" value={it.qty} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                <input className="fld" placeholder="หน่วย" value={it.unit} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} />
                <input className="fld" inputMode="decimal" placeholder="ราคา/หน่วย" value={it.price} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                <button className="btn btn-icon btn-danger" aria-label="ลบรายการ" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
              </div>
            ))}
            <button className="btn btn-sm" onClick={() => setItems([...items, emptyItem()])}><Plus size={14} />เพิ่มรายการ</button>
          </div>
          <label className="lbl">หมายเหตุ<textarea className="fld" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <div className="text-sm muted">เลขที่ใบกำกับที่จะออก: <b>{next.inv}</b> · ก่อน VAT <b>{baht(calc.base)}</b> · VAT 7% <b>{baht(calc.vat)}</b> · รวม <b>{baht(calc.base + calc.vat)}</b></div>
          <button className="btn btn-pri" disabled={busy} onClick={issue}>{busy ? 'กำลังออกใบกำกับ…' : 'ออกใบกำกับภาษี'}</button>
        </section>
      )}
      <section className="glass tbl-wrap">
        <table className="tbl">
          <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th className="num">ก่อน VAT</th><th className="num">VAT</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td>{r.inv_no}</td><td>{thDate(r.doc_date)}</td><td>{r.customer_name}</td>
                <td className="num">{baht(+r.base_amount)}</td><td className="num">{baht(+r.vat_amount)}</td>
                <td><span className={`badge ${r.status === 'void' ? 'badge-bad' : 'badge-ok'}`}>{r.status === 'void' ? 'ยกเลิก' : 'ออกแล้ว'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <a className="btn btn-sm" href={`/invoices/print?id=${r.id}`} target="_blank" rel="noreferrer"><Printer size={14} />พิมพ์</a>{' '}
                  {r.status !== 'void' && !locked && <button className="btn btn-sm btn-danger" onClick={() => voidInv(r)}><Ban size={14} />ยกเลิก</button>}
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 24 }}>ยังไม่มีใบกำกับในเดือนนี้</td></tr>}
          </tbody>
        </table>
      </section>
      {imp && <QuotationImport tm={tm} onClose={() => setImp(false)} onDone={() => load()} />}
      {modal && <PartnerModal type="customer" onClose={() => setModal(false)} onSaved={async (p) => { setModal(false); await load(); setF((x) => ({ ...x, partnerId: p.id })); }} />}
    </AppShell>
  );
}
