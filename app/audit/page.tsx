'use client';
import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useLatest } from '@/lib/useLatest';
import { supabase } from '@/lib/supabase';

const TABLES = ['', 'purchase_vat', 'sales_vat', 'invoices', 'credit_notes', 'partners', 'month_locks'];
const ACT: Record<string, string> = { INSERT: 'เพิ่ม', UPDATE: 'แก้ไข', DELETE: 'ลบ' };

function diff(o: any, n: any) {
  if (!o) return n ? Object.entries(n).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n') : '';
  if (!n) return Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n');
  return Object.keys(n).filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k])).map((k) => `${k}: ${JSON.stringify(o[k])} → ${JSON.stringify(n[k])}`).join('\n');
}

export default function AuditPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [t, setT] = useState('');
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const begin = useLatest();
  const load = useCallback(async () => {
    const live = begin();
    let q = supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(300);
    if (t) q = q.eq('table_name', t);
    const { data, error } = await q;
    if (!live()) return;
    setErr(error?.message || ''); setRows(data || []);
  }, [t, begin]);
  useEffect(() => { load(); }, [load]);

  return (
    <AppShell title="ประวัติการแก้ไข" sub="บันทึกอัตโนมัติทุกการเพิ่ม/แก้ไข/ลบ (ล่าสุด 300 รายการ)" actions={
      <select className="fld" value={t} onChange={(e) => setT(e.target.value)}>{TABLES.map((x) => <option key={x} value={x}>{x || 'ทุกตาราง'}</option>)}</select>}>
      {err && <p className="text-sm err">{err}</p>}
      <section className="glass tbl-wrap">
        <table className="tbl cards">
          <thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>ตาราง</th><th>การกระทำ</th><th>รายละเอียด</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => setOpen(open === r.id ? null : r.id)} style={{ cursor: 'pointer' }}>
                <td data-l="เวลา" style={{ whiteSpace: 'nowrap' }}>{new Date(r.at).toLocaleString('th-TH')}</td>
                <td data-l="ผู้ใช้">{r.user_email || '-'}</td><td data-l="ตาราง">{r.table_name}</td><td data-l="การกระทำ"><span className="badge">{ACT[r.action] || r.action}</span></td>
                <td><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: open === r.id ? 'none' : 36, overflow: 'hidden' }} className="muted">{diff(r.old_data, r.new_data)}</pre></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>ยังไม่มีประวัติ</td></tr>}
          </tbody>
        </table>
      </section>
    </AppShell>
  );
}
