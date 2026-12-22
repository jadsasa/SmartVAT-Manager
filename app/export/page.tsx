'use client';
import { useState } from 'react';
import { Database } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { ATT_BUCKET } from '@/lib/attach';
import { today } from '@/lib/vat';
import { fetchAll } from '@/lib/monthData';

const TABLES = ['partners', 'purchase_vat', 'sales_vat', 'invoices', 'invoice_items', 'credit_notes', 'quotation_imports', 'audit_log', 'month_locks'];

export default function BackupPage() {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  async function backup() {
    setErr(''); setDone(''); setBusy('กำลังดึงข้อมูล…');
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip(), tables: Record<string, any[]> = {};
      for (const t of TABLES) tables[t] = await fetchAll(t, '*', t === 'month_locks' ? 'tax_month' : 'id');
      const paths = [...new Set([...tables.purchase_vat, ...tables.sales_vat].map((r) => r.attachment_path).filter(Boolean) as string[])];
      const missing: string[] = [];
      for (const [i, p] of paths.entries()) {
        setBusy(`กำลังดึงไฟล์แนบ ${i + 1}/${paths.length}…`);
        const { data, error } = await supabase.storage.from(ATT_BUCKET).download(p);
        if (error || !data) missing.push(p); else zip.file(`attachments/${p}`, await data.arrayBuffer());
      }
      zip.file('data.json', JSON.stringify({ exported_at: new Date().toISOString(), missing_attachments: missing, tables }, null, 1));
      setBusy('กำลังสร้างไฟล์…');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
      a.download = `smart-vat-backup-${today()}.zip`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setDone(`สำรองแล้ว ${Object.values(tables).reduce((s, r) => s + r.length, 0).toLocaleString()} แถว และไฟล์แนบ ${paths.length - missing.length} ไฟล์`);
      if (missing.length) setErr(`ดึงไฟล์แนบไม่ได้ ${missing.length} ไฟล์: ${missing.join(', ')}`);
    } catch (e: any) { setErr(e?.message || 'สำรองข้อมูลไม่สำเร็จ'); }
    setBusy('');
  }

  return (
    <AppShell title="สำรองข้อมูล" sub="ดาวน์โหลดข้อมูลทั้งระบบเก็บไว้ในเครื่อง">
      {err && <p className="text-sm err">{err}</p>}
      <section className="glass card-pad space-y-2">
        <b>ไฟล์สำรองทั้งระบบ (.zip)</b>
        <p className="text-sm muted">รวมคู่ค้า ภาษีซื้อ/ขาย ใบกำกับ ใบลด/เพิ่มหนี้ ประวัติแก้ไข และไฟล์แนบทุกไฟล์ (ส่วน Excel รายเดือนอยู่ที่หน้า “ปิดเดือน”)</p>
        <button className="btn btn-pri" disabled={!!busy} onClick={backup}><Database size={16} />{busy || 'ดาวน์โหลดไฟล์สำรอง'}</button>
        {done && <p className="text-sm badge-ok" role="status">{done}</p>}
      </section>
    </AppShell>
  );
}
