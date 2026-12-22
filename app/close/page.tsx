'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, FileDown, FileText, Lock, Printer, Unlock } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { baht, fromBase, inTaxMonth, invPrefix, thDate } from '@/lib/vat';
import { r2 } from '@/lib/format';
import { exportMonth } from '@/lib/exportXlsx';
import { carryInto, fetchAll, monthRows, MonthRow } from '@/lib/monthData';

type Check = { ok: string; bad: string; items: string[]; href: string; go: string };
type Data = { checks: Check[]; p: MonthRow[]; s: MonthRow[]; carry: number };
const uniq = (a: string[]) => [...new Set(a)];

async function inspect(tm: string): Promise<Data> {
  const [p, s, inv, all, carry] = await Promise.all([
    monthRows('purchase_vat', tm), monthRows('sales_vat', tm),
    supabase.from('invoices').select('id,inv_no,status,base_amount,vat_amount,doc_date').eq('tax_month', tm),
    fetchAll('purchase_vat', 'id,tax_month,ref_no,inv_no,partner_id,partner_name'), carryInto(tm),
  ]);
  if (inv.error) throw new Error(inv.error.message);
  const seen: Record<string, any[]> = {};
  all.forEach((r) => (seen[`${r.partner_id}|${r.inv_no}`] ||= []).push(r));
  const dup = Object.values(seen).filter((g) => g.length > 1 && g.some((r) => r.tax_month === tm)).map((g) => `${g[0].inv_no} ${g[0].partner_name} (${g.map((r) => r.ref_no).join(', ')})`);
  const bySale = new Map(s.filter((r) => r.invoice_id).map((r) => [r.invoice_id, r]));
  const mismatch = inv.data.filter((i: any) => {
    const r = bySale.get(i.id);
    return i.status === 'void' ? !!r : !r || r.base_amount !== +i.base_amount || r.vat_amount !== +i.vat_amount || r.doc_date !== i.doc_date;
  }).map((i: any) => i.inv_no);
  const head = invPrefix(tm);
  const used = new Set([...s, ...inv.data].map((r: any) => r.inv_no).filter((n: string) => n.startsWith(head)).map((n: string) => +n.slice(head.length)).filter((n) => n > 0));
  const gaps = Array.from({ length: Math.max(0, ...used) }, (_, i) => i + 1).filter((n) => !used.has(n)).map((n) => head + String(n).padStart(3, '0'));
  const rowName = (r: MonthRow) => `${r.ref_no} ${r.inv_no}`;
  const checks: Check[] = [
    { ok: 'ภาษีซื้อมีเลขผู้เสียภาษีของผู้ขายครบ', bad: 'ผู้ขายยังไม่มีเลขผู้เสียภาษี', items: uniq(p.filter((r) => !r.tin).map((r) => r.partner_name)), href: '/partners?type=supplier', go: 'ไปเติมที่คู่ค้า' },
    { ok: 'ภาษีขายมีเลขผู้เสียภาษีของลูกค้าครบ', bad: 'ลูกค้ายังไม่มีเลขผู้เสียภาษี', items: uniq(s.filter((r) => !r.tin).map((r) => r.partner_name)), href: '/partners', go: 'ไปเติมที่คู่ค้า' },
    { ok: 'ไม่มีบิลซื้อซ้ำ (ตรวจทุกเดือน)', bad: 'เลขบิลซื้อซ้ำ', items: dup, href: '/purchase', go: 'ไปแก้ที่ภาษีซื้อ' },
    { ok: 'ภาษีซื้อมีไฟล์แนบครบ', bad: 'ภาษีซื้อยังไม่มีไฟล์แนบ', items: p.filter((r) => !r.attachment_path).map((r) => `${rowName(r)} ${r.partner_name}`), href: '/purchase', go: 'ไปแนบไฟล์' },
    { ok: 'ใบกำกับตรงกับภาษีขายทุกใบ', bad: 'ใบกำกับไม่ตรงกับภาษีขาย', items: mismatch, href: '/invoices', go: 'ไปดูใบกำกับ' },
    { ok: 'เลขใบกำกับเรียงต่อเนื่อง', bad: 'เลขใบกำกับข้าม', items: gaps, href: '/invoices', go: 'ไปดูใบกำกับ' },
    { ok: 'วันที่เอกสารอยู่ในเดือนภาษีทั้งหมด', bad: 'วันที่เอกสารอยู่นอกเดือนภาษี', items: [...p, ...s].filter((r) => !inTaxMonth(r.doc_date, tm)).map((r) => `${rowName(r)} (${thDate(r.doc_date)})`), href: '/report', go: 'ไปดูรายงาน' },
    { ok: 'ยอด VAT ตรงกับ 7%', bad: 'ยอด VAT ต่างจาก 7%', items: [...p, ...s].filter((r) => Math.abs(r.vat_amount - fromBase(r.base_amount).vat) > 0.05).map((r) => `${rowName(r)} (${baht(r.vat_amount)})`), href: '/report', go: 'ไปดูรายงาน' },
  ];
  return { checks, p, s, carry };
}

export default function ClosePage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked, setLock } = useLock(tm);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    let live = true;
    setD(null); setErr('');
    inspect(tm).then((x) => { if (live) setD(x); }).catch((e) => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [tm]);
  useEffect(() => load(), [load]);

  const sum = (rs: MonthRow[], k: 'base_amount' | 'vat_amount') => r2(rs.reduce((a, r) => a + r[k], 0));
  const bad = d ? d.checks.filter((c) => c.items.length) : [];
  const pay = d ? r2(sum(d.s, 'vat_amount') - sum(d.p, 'vat_amount') - d.carry) : 0;

  async function excel() {
    setBusy(true); setErr('');
    try { await exportMonth(tm, d!.p, d!.s); } catch (e: any) { setErr(e?.message || 'สร้างไฟล์ไม่สำเร็จ'); }
    setBusy(false);
  }
  async function toggle() {
    const q = locked ? `ปลดล็อกเดือน ${tm}?` : `${bad.length ? `ยังมี ${bad.length} เรื่องที่ควรตรวจ\n` : ''}ล็อกเดือน ${tm}? จะเพิ่ม/แก้/ลบรายการภาษีและใบกำกับของเดือนนี้ไม่ได้จนกว่าจะปลดล็อก`;
    if (!confirm(q)) return;
    setErr(await setLock(!locked));
  }

  return (
    <AppShell title="ปิดเดือน" sub={`เดือนภาษี ${tm}${locked ? ' · ล็อกแล้ว' : ''}`} actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      {err && <p className="text-sm err">{err}</p>}
      {!d && !err && <p className="text-sm muted">กำลังตรวจข้อมูล…</p>}
      {d && <>
        <section className="glass card-pad space-y-2">
          <div className="flex flex-wrap justify-between items-center gap-2"><b>1. ตรวจข้อมูล</b><span className={`badge ${bad.length ? 'warn' : 'badge-ok'}`}>{bad.length ? `ควรตรวจ ${bad.length} เรื่อง` : 'ผ่านทุกข้อ'}</span></div>
          <ul className="checks">
            {d.checks.map((c) => c.items.length ? (
              <li key={c.ok}><AlertTriangle size={18} className="warn" /><details><summary><b>{c.bad}</b> {c.items.length} รายการ</summary><ul>{c.items.map((x) => <li key={x}>{x}</li>)}</ul></details><Link href={c.href} className="btn btn-sm">{c.go}</Link></li>
            ) : <li key={c.ok}><CheckCircle2 size={18} className="badge-ok" /><span>{c.ok}</span></li>)}
          </ul>
        </section>
        <section className="glass card-pad space-y-3">
          <b>2. ออกรายงาน</b>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>
            <div className="stat"><small>ภาษีขาย ({d.s.length} รายการ)</small><b>{baht(sum(d.s, 'vat_amount'))}</b></div>
            <div className="stat"><small>ภาษีซื้อ ({d.p.length} รายการ)</small><b>{baht(sum(d.p, 'vat_amount'))}</b></div>
            <div className="stat"><small>{pay >= 0 ? 'ภาษีที่ต้องชำระ' : 'ภาษีชำระเกิน'}{d.carry > 0 && ` (หักยกมา ${baht(d.carry)})`}</small><b>{baht(Math.abs(pay))}</b></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/report?view=print&kind=both" className="btn"><Printer size={16} />พิมพ์รายงานภาษีซื้อ-ขาย</Link>
            <Link href="/vat30" className="btn"><FileText size={16} />ดูสรุป ภ.พ.30</Link>
            <button className="btn" disabled={busy} onClick={excel}><FileDown size={16} />{busy ? 'กำลังสร้าง…' : 'ดาวน์โหลด Excel'}</button>
          </div>
        </section>
        <section className="glass card-pad space-y-2">
          <b>3. ล็อกเดือน</b>
          <p className="text-sm muted">{locked ? 'เดือนนี้ล็อกแล้ว ข้อมูลภาษีและใบกำกับแก้ไขไม่ได้' : 'ล็อกหลังยื่น ภ.พ.30 แล้ว เพื่อกันข้อมูลที่ยื่นไปถูกแก้โดยไม่ตั้งใจ'}</p>
          <button className={`btn ${locked ? '' : 'btn-pri'}`} onClick={toggle}>{locked ? <><Unlock size={16} />ปลดล็อกเดือน</> : <><Lock size={16} />ล็อกเดือนนี้</>}</button>
        </section>
      </>}
    </AppShell>
  );
}
