'use client';
import { useState } from 'react';
import { FileDown, Database } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { today } from '@/lib/vat';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { exportMonth, type XRow } from '@/lib/exportXlsx';

const TABLES = ['partners', 'purchase_vat', 'sales_vat', 'invoices', 'invoice_items', 'credit_notes', 'month_locks'];

export default function ExportPage() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key); setErr('');
    try { await fn(); } catch (e: any) { setErr(e?.message || 'ไม่สำเร็จ'); }
    setBusy('');
  }
  async function month() {
    const get = async (table: string): Promise<XRow[]> => {
      const { data, error } = await supabase.from(table).select(table === 'sales_vat' ? '*, partners(branch,tax_id), invoices(customer_tax_id)' : '*, partners(branch,tax_id)').eq('tax_month', tm).order('ref_no');
      if (error) throw new Error(error.message);
      return (data || []).map((r: any) => {
        const p = Array.isArray(r.partners) ? r.partners[0] : r.partners;
        // ใช้เลขที่พิมพ์บนใบกำกับก่อน ถ้าไม่มีจึงใช้จากทะเบียนคู่ค้า
        const inv = Array.isArray(r.invoices) ? r.invoices[0] : r.invoices;
        return { doc_date: r.doc_date, inv_no: r.inv_no, ref_no: r.ref_no, partner_name: r.partner_name, branch: p?.branch, tin: inv?.customer_tax_id || p?.tax_id || '', base_amount: +r.base_amount, vat_amount: +r.vat_amount };
      });
    };
    const [p, s] = await Promise.all([get('purchase_vat'), get('sales_vat')]);
    await exportMonth(tm, p, s);
  }
  async function backup() {
    const out: Record<string, any[]> = {};
    for (const t of TABLES) {
      const { data, error } = await supabase.from(t).select('*').limit(50000);
      if (error) throw new Error(`${t}: ${error.message}`);
      out[t] = data || [];
    }
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), tables: out }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `smart-vat-backup-${today()}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <AppShell title="ส่งออก / สำรองข้อมูล" sub="Excel รายงานภาษีรายเดือน และไฟล์สำรองข้อมูลทั้งระบบ" actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      {err && <p className="text-sm err">{err}</p>}
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
        <section className="glass card-pad space-y-2">
          <b>รายงานภาษีซื้อ-ขาย (Excel)</b>
          <p className="text-sm muted">3 ชีต: สรุป / ภาษีซื้อ / ภาษีขาย เดือน {tm} พร้อมเลขผู้เสียภาษีของคู่ค้า</p>
          <button className="btn btn-pri" disabled={!!busy} onClick={() => run('m', month)}><FileDown size={16} />{busy === 'm' ? 'กำลังสร้าง…' : 'ดาวน์โหลด'}</button>
        </section>
        <section className="glass card-pad space-y-2">
          <b>สำรองข้อมูลทั้งระบบ (JSON)</b>
          <p className="text-sm muted">คู่ค้า ภาษีซื้อ/ขาย ใบกำกับ ใบลดหนี้ ล็อกเดือน (ไฟล์แนบเก็บแยกในที่เก็บไฟล์)</p>
          <button className="btn btn-pri" disabled={!!busy} onClick={() => run('b', backup)}><Database size={16} />{busy === 'b' ? 'กำลังสร้าง…' : 'ดาวน์โหลดไฟล์สำรอง'}</button>
        </section>
      </div>
    </AppShell>
  );
}
