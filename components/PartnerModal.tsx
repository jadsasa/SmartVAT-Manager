'use client';
import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import ScanButton from '@/components/ScanButton';
import { tinProblem } from '@/lib/taxid';

export type Partner = { id: string; type: 'supplier' | 'customer'; name: string; name_en?: string | null; branch: string; tax_id: string | null; address: string | null };

export default function PartnerModal({ type, initial, onClose, onSaved }: { type: 'supplier' | 'customer'; initial?: Partial<Partner>; onClose: () => void; onSaved: (p: Partner) => void }) {
  const [f, setF] = useState({ name: initial?.name || '', name_en: initial?.name_en || '', branch: initial?.branch || 'สำนักงานใหญ่', tax_id: initial?.tax_id || '', address: initial?.address || '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const tin = tinProblem(f.tax_id);
  const label = type === 'supplier' ? 'ผู้ขาย (Supplier)' : 'ลูกค้า';

  async function save() {
    setErr('');
    if (!f.name.trim()) return setErr('กรุณากรอกชื่อ');
    if (f.tax_id && !/^\d{13}$/.test(f.tax_id)) return setErr('เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
    setBusy(true);
    const row = { type, name: f.name.trim(), name_en: f.name_en.trim() || null, branch: f.branch.trim() || 'สำนักงานใหญ่', tax_id: f.tax_id || null, address: f.address.trim() || null };
    const q = initial?.id ? supabase.from('partners').update(row).eq('id', initial.id) : supabase.from('partners').insert(row);
    const { data, error } = await q.select().single();
    setBusy(false);
    if (error) return setErr(error.code === '23505' ? 'มีชื่อและสาขานี้อยู่แล้ว' : error.message);
    onSaved(data as Partner);
  }

  return (
    <div className="modal-bg" role="dialog" aria-modal="true">
      <div className="glass modal space-y-3">
        <div className="flex justify-between items-center">
          <b>{initial?.id ? `แก้ไข${label}` : `เพิ่ม${label}ใหม่`}</b>
          <button onClick={onClose} aria-label="ปิด" className="btn btn-icon btn-sm"><X size={16} /></button>
        </div>
        {!initial?.id && <ScanButton mode="partner" label="สแกน ภ.พ.20 / หัวบิล / นามบัตร" onResult={(d: any, w: string[]) => { setF((x) => ({ ...x, name: d.name || x.name, branch: d.branch || x.branch, tax_id: d.tax_id || x.tax_id, address: d.address || x.address })); setErr(w.join(' · ')); }} />}
        <input className="fld w-full" placeholder="ชื่อบริษัท / ชื่อผู้ซื้อ" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="fld w-full" placeholder="ชื่อภาษาอังกฤษ (ถ้ามี)" value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} />
        <input className="fld w-full" placeholder="สถานประกอบการ (สำนักงานใหญ่ / สาขา 00001)" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} />
        <div>
          <input className="fld w-full" inputMode="numeric" placeholder="เลขประจำตัวผู้เสียภาษี 13 หลัก" maxLength={13} value={f.tax_id} onChange={(e) => setF({ ...f, tax_id: e.target.value.replace(/\D/g, '') })} />
          {tin && <p className="text-xs warn mt-1">{tin} (บันทึกได้ แต่ควรตรวจกับเอกสารจริง)</p>}
        </div>
        <textarea className="fld w-full" rows={3} placeholder="ที่อยู่" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        {err && <p className="text-sm err">{err}</p>}
        <button onClick={save} disabled={busy} className="btn btn-pri w-full">{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </div>
    </div>
  );
}
