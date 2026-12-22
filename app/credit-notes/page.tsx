'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import LockBanner from '@/components/LockBanner';
import PartnerSelect from '@/components/PartnerSelect';
import type { Partner } from '@/components/PartnerModal';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { useLatest } from '@/lib/useLatest';
import { fromBase, fromTotal, nextSales, today, thDate, baht, thToIso } from '@/lib/vat';

export default function CreditNotesPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const [data, setData] = useState<{ tm: string; rows: any[] }>({ tm: '', rows: [] });
  const ready = data.tm === tm;
  const list = useMemo(() => (ready ? data.rows : []), [ready, data]);
  const begin = useLatest();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [salesRefs, setSalesRefs] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ kind: 'credit' as 'credit' | 'debit', dateTxt: thDate(today()), invoiceId: '', partnerId: '', orig: '', reason: '', mode: 'base' as 'base' | 'total', amount: '' });

  const load = useCallback(async () => {
    const live = begin();
    const [c, p, i, s] = await Promise.all([
      supabase.from('credit_notes').select('*').eq('tax_month', tm).order('cn_no'),
      supabase.from('partners').select('id,name').eq('type', 'customer').order('name'),
      supabase.from('invoices').select('id,inv_no,partner_id,customer_name').eq('status', 'issued').order('inv_no', { ascending: false }).limit(300),
      supabase.from('sales_vat').select('ref_no').eq('tax_month', tm),
    ]);
    if (!live()) return;
    const bad = c.error || p.error || i.error || s.error;
    if (bad) return setErr(`โหลดข้อมูลไม่สำเร็จ: ${bad.message}`);
    setData({ tm, rows: c.data || [] }); setPartners((p.data || []) as unknown as Partner[]); setInvoices(i.data || []); setSalesRefs((s.data || []).map((x: any) => x.ref_no));
  }, [tm, begin]);
  useEffect(() => { load(); }, [load]);

  const calc = useMemo(() => { const n = parseFloat(f.amount); if (!n || n <= 0) return null; return f.mode === 'base' ? fromBase(n) : fromTotal(n); }, [f.amount, f.mode]);
  const next = nextSales(tm, salesRefs, []);
  const prefix = f.kind === 'credit' ? 'CN' : 'DN';
  const cnNo = useMemo(() => {
    const yy = tm.slice(3), mm = tm.slice(0, 2);
    const head = `${prefix}${yy}${mm}`;
    const n = Math.max(0, ...list.filter((x) => x.cn_no.startsWith(head)).map((x) => parseInt(x.cn_no.slice(head.length), 10) || 0)) + 1;
    return `${head}${String(n).padStart(3, '0')}`;
  }, [list, tm, prefix]);

  function pickInvoice(id: string) {
    const inv = invoices.find((x) => x.id === id);
    setF((x) => ({ ...x, invoiceId: id, orig: inv?.inv_no || x.orig, partnerId: inv ? inv.partner_id || '' : x.partnerId }));
  }

  async function save() {
    setErr('');
    const p = partners.find((x) => x.id === f.partnerId);
    const iso = thToIso(f.dateTxt);
    if (!p) return setErr('กรุณาเลือกลูกค้า');
    if (!calc) return setErr('กรุณากรอกจำนวนเงิน');
    if (!iso) return setErr('รูปแบบวันที่ไม่ถูกต้อง');
    if (!f.orig.trim()) return setErr('กรุณาเลือกหรือกรอกเลขที่ใบกำกับเดิม');
    if (!f.reason.trim()) return setErr('กรุณาระบุเหตุผล');
    setBusy(true);
    const { data: cn, error } = await supabase.from('credit_notes').insert({
      cn_no: cnNo, kind: f.kind, doc_date: iso, tax_month: tm, invoice_id: f.invoiceId || null, orig_inv_no: f.orig.trim(),
      partner_id: p.id, partner_name: p.name, reason: f.reason.trim(), base_amount: calc.base, vat_amount: calc.vat,
    }).select().single();
    if (error || !cn) { setBusy(false); return setErr(error?.message || 'บันทึกไม่สำเร็จ'); }
    const sign = f.kind === 'credit' ? -1 : 1;
    const { error: e2 } = await supabase.from('sales_vat').insert({
      tax_month: tm, ref_no: next.ref, doc_date: iso, inv_no: cnNo, partner_id: p.id, partner_name: p.name,
      base_amount: sign * calc.base, vat_amount: sign * calc.vat, credit_note_id: cn.id,
    });
    if (e2) { await supabase.from('credit_notes').delete().eq('id', cn.id); setBusy(false); return setErr(e2.message); }
    setBusy(false); setOpen(false); setF({ ...f, amount: '', reason: '', invoiceId: '', orig: '' }); load();
  }
  async function del(r: any) {
    if (!confirm(`ลบ ${r.cn_no}? รายการในภาษีขายจะถูกลบด้วย`)) return;
    const { error } = await supabase.from('credit_notes').delete().eq('id', r.id);
    if (error) return setErr(error.message);
    load();
  }

  return (
    <AppShell title="ใบลดหนี้ / ใบเพิ่มหนี้" sub={`เดือนภาษี ${tm} · ปรับยอดในรายงานภาษีขายอัตโนมัติ`} actions={<><MonthPicker m={m} by={by} setM={setM} setBy={setBy} />{!locked && <button className="btn btn-pri" onClick={() => setOpen((v) => !v)}><Plus size={16} />ออกใหม่</button>}</>}>
      {locked && <LockBanner tm={tm} />}
      {err && <p className="text-sm err">{err}</p>}
      {open && !locked && (
        <section className="glass card-pad space-y-3 form-card">
          <div className="grid-form">
            <label className="lbl">ประเภท<select className="fld" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as any })}><option value="credit">ใบลดหนี้ (ลดยอดขาย)</option><option value="debit">ใบเพิ่มหนี้ (เพิ่มยอดขาย)</option></select></label>
            <label className="lbl">วันที่ (พ.ศ.)<input className="fld" value={f.dateTxt} onChange={(e) => setF({ ...f, dateTxt: e.target.value })} /></label>
            <label className="lbl" style={{ gridColumn: 'span 2' }}>อ้างอิงใบกำกับเดิม
              <select className="fld" value={f.invoiceId} onChange={(e) => pickInvoice(e.target.value)}>
                <option value="">-- ไม่เลือก / กรอกเอง --</option>
                {invoices.map((i) => <option key={i.id} value={i.id}>{i.inv_no} · {i.customer_name}</option>)}
              </select>
            </label>
            <label className="lbl">เลขที่ใบกำกับเดิม<input className="fld" value={f.orig} onChange={(e) => setF({ ...f, orig: e.target.value })} /></label>
            <label className="lbl" style={{ gridColumn: 'span 2' }}>ลูกค้า
              <PartnerSelect name="ลูกค้า" partners={partners} value={f.partnerId} onChange={(id) => setF({ ...f, partnerId: id })} />
            </label>
            <label className="lbl">กรอกเป็น<select className="fld" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as any })}><option value="base">ยอดก่อน VAT</option><option value="total">ยอดรวม VAT</option></select></label>
            <label className="lbl">จำนวนเงิน (บวกเสมอ)<input type="number" step="0.01" className="fld" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
            <label className="lbl" style={{ gridColumn: 'span 2' }}>เหตุผล<input className="fld" placeholder="เช่น คืนสินค้า / ส่วนลด / ราคาผิด" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></label>
          </div>
          <div className="text-sm muted">เลขที่เอกสาร <b>{cnNo}</b>{calc && <> · ก่อน VAT <b>{baht(calc.base)}</b> · VAT <b>{baht(calc.vat)}</b> · ลงภาษีขายเป็น {f.kind === 'credit' ? '−' : '+'}{baht(calc.base + calc.vat)}</>}</div>
          <button className="btn btn-pri" disabled={busy || !ready} onClick={save}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </section>
      )}
      <section className="glass tbl-wrap">
        <table className="tbl cards">
          <thead><tr><th>เลขที่</th><th>ประเภท</th><th>วันที่</th><th>อ้างอิง</th><th>ลูกค้า</th><th>เหตุผล</th><th className="num">ก่อน VAT</th><th className="num">VAT</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td data-l="เลขที่">{r.cn_no}</td><td data-l="ประเภท"><span className="badge">{r.kind === 'credit' ? 'ลดหนี้' : 'เพิ่มหนี้'}</span></td><td data-l="วันที่">{thDate(r.doc_date)}</td><td data-l="อ้างอิง">{r.orig_inv_no}</td><td data-t="">{r.partner_name}</td><td data-l="เหตุผล" className="muted">{r.reason}</td>
                <td data-l="ก่อน VAT" className="num">{baht(+r.base_amount)}</td><td data-l="VAT" className="num">{baht(+r.vat_amount)}</td>
                <td data-a="">{!locked && <button className="btn btn-sm btn-icon btn-danger" aria-label="ลบ" onClick={() => del(r)}><Trash2 size={14} /></button>}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 24 }}>{ready ? 'ยังไม่มีรายการในเดือนนี้' : 'กำลังโหลด…'}</td></tr>}
          </tbody>
        </table>
      </section>
    </AppShell>
  );
}
