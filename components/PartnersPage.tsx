'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PartnerModal, { Partner } from '@/components/PartnerModal';
import { useLatest } from '@/lib/useLatest';
import { supabase } from '@/lib/supabase';
import { tinProblem } from '@/lib/taxid';

export default function PartnersPage() {
  const [type, setType] = useState<'customer' | 'supplier'>('customer');
  useEffect(() => { if (new URLSearchParams(window.location.search).get('type') === 'supplier') setType('supplier'); }, []);
  const [rows, setRows] = useState<Partner[]>([]);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<Partial<Partner> | null>(null);
  const [err, setErr] = useState('');
  const label = type === 'customer' ? 'ลูกค้า' : 'Supplier';

  const begin = useLatest();
  const load = useCallback(async () => {
    const live = begin();
    const { data, error } = await supabase.from('partners').select('*').eq('type', type).order('name');
    if (!live()) return;
    if (error) return setErr(`โหลดข้อมูลไม่สำเร็จ: ${error.message}`);
    setRows((data || []) as Partner[]);
  }, [type, begin]);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? rows.filter((r) => `${r.name} ${r.name_en || ''} ${r.tax_id || ''} ${r.address || ''}`.toLowerCase().includes(s)) : rows;
  }, [rows, q]);

  async function del(p: Partner) {
    if (!confirm(`ลบ ${p.name}?`)) return;
    const { error } = await supabase.from('partners').delete().eq('id', p.id);
    if (error) return setErr(error.code === '23503' ? 'ลบไม่ได้ เพราะมีรายการภาษีหรือใบกำกับที่อ้างถึงรายนี้อยู่' : error.message);
    setErr(''); load();
  }

  return (
    <AppShell title="คู่ค้า" sub={`${label} ${rows.length} ราย`} actions={<><div className="tabs">{(['customer', 'supplier'] as const).map((k) => <button key={k} className={type === k ? 'on' : ''} onClick={() => { setType(k); setQ(''); }}>{k === 'customer' ? 'ลูกค้า' : 'Supplier'}</button>)}</div><button className="btn btn-pri" onClick={() => setModal({})}><Plus size={16} />เพิ่ม{label}</button></>}>
      <input className="fld" placeholder="ค้นหาชื่อ / เลขผู้เสียภาษี / ที่อยู่" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="text-sm err">{err}</p>}
      <section className="glass tbl-wrap">
        <table className="tbl cards">
          <thead><tr><th>ชื่อ</th><th>สาขา</th><th>เลขผู้เสียภาษี</th><th>ที่อยู่</th><th /></tr></thead>
          <tbody>
            {list.map((p) => {
              const bad = p.tax_id ? tinProblem(p.tax_id) : '';
              return (
                <tr key={p.id}>
                  <td data-t="">{p.name}{p.name_en && <div className="text-xs muted">{p.name_en}</div>}</td>
                  <td data-l="สาขา">{p.branch}</td>
                  <td data-l="เลขผู้เสียภาษี">{p.tax_id || <span className="muted">-</span>}{bad && <span className="badge ml-2 warn" title={bad}>ตรวจเลข</span>}</td>
                  <td data-l="ที่อยู่" className="muted" style={{ maxWidth: 380 }}>{p.address}</td>
                  <td data-a="" style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn btn-sm btn-icon" aria-label="แก้ไข" onClick={() => setModal(p)}><Pencil size={14} /></button>{' '}
                    <button className="btn btn-sm btn-icon btn-danger" aria-label="ลบ" onClick={() => del(p)}><Trash2 size={14} /></button>
                  </td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>ไม่พบข้อมูล</td></tr>}
          </tbody>
        </table>
      </section>
      {modal && <PartnerModal type={type} initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </AppShell>
  );
}
