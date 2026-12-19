'use client';
import { useState } from 'react';
import { FileDown, Database } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { exportMonth } from '@/lib/exportXlsx';
import { exportReportXlsx } from '@/lib/reportXlsx';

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
    const [p, s] = await Promise.all([supabase.from('purchase_vat').select('*').eq('tax_month', tm).order('ref_no'), supabase.from('sales_vat').select('*').eq('tax_month', tm).order('ref_no')]);
    if (p.error || s.error) throw new Error((p.error || s.error)!.message);
    await exportMonth(tm, p.data || [], s.data || []);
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
    a.download = `smart-vat-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  }

  return (
    <AppShell title="ส่งออก / สำรองข้อมูล" sub="Excel ตามแบบตัวอย่าง และไฟล์สำรองข้อมูลทั้งระบบ" actions={<MonthPicker m={m} by={by} setM={setM} setBy={setBy} />}>
      {err && <p className="text-sm err">{err}</p>}
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
        <section className="glass card-pad space-y-2">
          <b>สมุดรายงานภาษีซื้อ-ขาย (รายเดือน)</b>
          <p className="text-sm muted">ไฟล์ Excel 2 ชีต ภาษีซื้อ / ภาษีขาย เดือน {tm}</p>
          <button className="btn btn-pri" disabled={!!busy} onClick={() => run('m', month)}><FileDown size={16} />{busy === 'm' ? 'กำลังสร้าง…' : 'ดาวน์โหลด'}</button>
        </section>
        <section className="glass card-pad space-y-2">
          <b>รายงานภาษีตามแบบ (พิมพ์)</b>
          <p className="text-sm muted">รูปแบบเดียวกับหน้ารายงาน เดือน {tm}</p>
          <button className="btn btn-pri" disabled={!!busy} onClick={() => run('r', () => exportReportXlsx(tm, m, by))}><FileDown size={16} />{busy === 'r' ? 'กำลังสร้าง…' : 'ดาวน์โหลด'}</button>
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
