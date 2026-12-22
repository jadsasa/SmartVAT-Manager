'use client';
import { useEffect, useMemo, useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { parseQuotation, Quotation } from '@/lib/quotation';
import { fromBase, nextSales, invPrefix, today, baht } from '@/lib/vat';
import { addressWithBranch, companyFullName, r2 } from '@/lib/format';
import PartnerSelect from '@/components/PartnerSelect';
import { countLines, HARD_LINES } from '@/lib/invoiceSheet';
import { normName } from '@/lib/ocrUtil';

import type { Partner as P } from '@/components/PartnerModal';
type Draft = Quotation & { partnerId: string; po: string; dup: boolean; skip: boolean };

function guess(partners: P[], company: string) {
  const n = normName(company);
  if (!n) return '';
  const hit = partners.filter((p) => { const m = normName(p.name); return m === n || m.includes(n) || n.includes(m); });
  return hit.length === 1 ? hit[0].id : '';
}

export default function QuotationImport({ tm, onClose, onDone }: { tm: string; onClose: () => void; onDone: () => void }) {
  const [partners, setPartners] = useState<P[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { supabase.from('partners').select('id,name,branch,tax_id,address').eq('type', 'customer').order('name').then((r) => setPartners((r.data || []) as unknown as P[])); }, []);

  async function pick(files: FileList | null) {
    if (!files) return;
    setErr('');
    const out: Draft[] = [];
    for (const f of Array.from(files)) {
      try {
        const q = await parseQuotation(f);
        const { data } = await supabase.from('quotation_imports').select('id').eq('source_hash', q.hash).maybeSingle();
        out.push({ ...q, partnerId: guess(partners, q.company), po: '', dup: !!data, skip: !!data });
      } catch (e: any) { setErr(`${f.name}: ${e.message}`); }
    }
    setDrafts((d) => [...d, ...out]);
  }
  const upd = (i: number, p: Partial<Draft>) => setDrafts((d) => d.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const base = (d: Draft) => r2(d.items.reduce((s, i) => s + i.qty * i.price, 0));
  const ready = useMemo(() => drafts.filter((d) => !d.skip), [drafts]);

  async function run() {
    setErr('');
    const bad = ready.find((d) => !d.partnerId || !d.items.length || !d.dateIso);
    if (bad) return setErr(`${bad.filename}: เลือกลูกค้าให้ครบ และตรวจว่ามีรายการสินค้า/วันที่`);
    const long = ready.find((d) => countLines(d.items.map((x) => x.lines)) > HARD_LINES);
    if (long) return setErr(`${long.filename}: รายการยาวเกิน ${HARD_LINES} บรรทัดที่พิมพ์ได้ในใบเดียว`);
    setBusy(true);
    try {
      const [refs, nos] = await Promise.all([
        supabase.from('sales_vat').select('ref_no,inv_no').eq('tax_month', tm),
        supabase.from('invoices').select('inv_no').like('inv_no', `${invPrefix(tm)}%`),
      ]);
      if (refs.error || nos.error) throw new Error((refs.error || nos.error)!.message);
      const used = refs.data.map((x: any) => x.ref_no), usedInv = [...refs.data, ...nos.data].map((x: any) => x.inv_no);
      for (const d of ready) {
        const p = partners.find((x) => x.id === d.partnerId)!;
        const iso = today();
        const nx = nextSales(tm, used, usedInv); used.push(nx.ref); usedInv.push(nx.inv);
        const c = fromBase(base(d));
        const qi = await supabase.from('quotation_imports').insert({ source_hash: d.hash, source_filename: d.filename }).select().single();
        if (qi.error) throw new Error(`${d.filename}: ${qi.error.message}`);
        const inv = await supabase.from('invoices').insert({
          inv_no: nx.inv, doc_date: iso, tax_month: tm, partner_id: p.id, customer_name: companyFullName(p.name), customer_tax_id: p.tax_id, customer_address: addressWithBranch(p.address, p.branch, p.name),
          po_no: d.po || null, credit_days: d.credit, base_amount: c.base, vat_amount: c.vat, status: 'issued', invoice_kind: 'goods',
          quotation_import_id: qi.data.id, invoice_group_id: crypto.randomUUID(),
        }).select().single();
        if (inv.error) { await supabase.from('quotation_imports').delete().eq('id', qi.data.id); throw new Error(`${d.filename}: ${inv.error.message}`); }
        const it = await supabase.from('invoice_items').insert(d.items.map((x, i) => ({ invoice_id: inv.data.id, sort: i + 1, description: x.lines.join('\n'), qty: x.qty, unit: x.unit, unit_price: x.price })));
        const sv = await supabase.from('sales_vat').insert({ tax_month: tm, ref_no: nx.ref, doc_date: iso, inv_no: nx.inv, partner_id: p.id, partner_name: companyFullName(p.name), base_amount: c.base, vat_amount: c.vat, invoice_id: inv.data.id });
        if (it.error || sv.error) {
          await supabase.from('invoice_items').delete().eq('invoice_id', inv.data.id);
          await supabase.from('invoices').delete().eq('id', inv.data.id);
          await supabase.from('quotation_imports').delete().eq('id', qi.data.id);
          throw new Error(`${d.filename}: ${(it.error || sv.error)!.message}`);
        }
      }
      onDone();
    } catch (e: any) { setErr(e.message); onDone(); }
    setBusy(false);
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 860, width: '100%' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-3"><b className="text-lg">นำเข้าใบเสนอราคา → ออกใบกำกับภาษี</b><button className="btn btn-icon" aria-label="ปิด" onClick={onClose}><X size={16} /></button></div>
        <label className="btn btn-pri" style={{ cursor: 'pointer' }}><Upload size={16} />เลือกไฟล์ใบเสนอราคา (.xlsx หลายไฟล์ได้)
          <input type="file" hidden multiple accept=".xlsx" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} /></label>
        <p className="text-xs muted mt-2">อ่านเฉพาะเลขที่/วันที่/ลูกค้า/รายการ/จำนวน/ราคาต่อหน่วย (ไม่อ่านคอลัมน์ทุนและกำไร) ใบกำกับจะลงวันที่วันนี้ และเลขที่ใบกำกับรันต่อให้อัตโนมัติ</p>
        {err && <p className="text-sm err mt-2">{err}</p>}
        <div className="space-y-3 mt-3" style={{ maxHeight: '60vh', overflow: 'auto' }}>
          {drafts.map((d, i) => (
            <div key={d.hash + i} className="glass card-pad space-y-2" style={d.skip ? { opacity: .55 } : undefined}>
              <div className="flex justify-between gap-2 items-start">
                <div className="text-sm"><b>{d.quoNo || '-'}</b> · {d.company} · <span className="muted">{d.filename}</span></div>
                <div className="flex gap-2 items-center">
                  <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={!d.skip} onChange={(e) => upd(i, { skip: !e.target.checked })} />นำเข้า</label>
                  <button className="btn btn-sm btn-icon btn-danger" aria-label="เอาออก" onClick={() => setDrafts((x) => x.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </div>
              </div>
              {d.dup && <p className="text-xs warn">ไฟล์นี้เคยนำเข้าแล้ว (ข้ามอัตโนมัติ ติ๊ก “นำเข้า” ถ้าต้องการออกซ้ำ)</p>}
              {d.warnings.map((w) => <p key={w} className="text-xs warn">{w}</p>)}
              <div className="grid-form">
                <label className="lbl" style={{ gridColumn: 'span 2' }}>ลูกค้า{!d.partnerId && <span className="warn"> (ไม่พบในระบบ เลือกเอง หรือเพิ่มที่หน้าคู่ค้าก่อน)</span>}
                  <PartnerSelect name="ลูกค้า" partners={partners} value={d.partnerId} onChange={(id) => upd(i, { partnerId: id })} /></label>
                <label className="lbl">เลขที่ PO<input className="fld" value={d.po} onChange={(e) => upd(i, { po: e.target.value })} /></label>
                <label className="lbl">เครดิต (วัน หรือ “สด”)<input className="fld" value={d.credit} onChange={(e) => upd(i, { credit: e.target.value })} /></label>
              </div>
              <table className="tbl"><thead><tr><th>รายการ</th><th>จำนวน</th><th>หน่วย</th><th className="num">ราคา/หน่วย</th></tr></thead>
                <tbody>{d.items.map((it, k) => (
                  <tr key={k}><td style={{ whiteSpace: 'pre-wrap' }}>{it.lines[0]}{it.lines.length > 1 && <span className="muted"> (+{it.lines.length - 1} บรรทัด)</span>}</td><td>{it.qty}</td>
                    <td><input className="fld" style={{ width: 80 }} value={it.unit} onChange={(e) => upd(i, { items: d.items.map((x, j) => (j === k ? { ...x, unit: e.target.value } : x)) })} /></td><td className="num">{baht(it.price)}</td></tr>))}</tbody></table>
              <div className="text-sm muted">ก่อน VAT <b>{baht(base(d))}</b> · VAT <b>{baht(fromBase(base(d)).vat)}</b></div>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-3"><button className="btn" onClick={onClose}>ปิด</button><button className="btn btn-pri" disabled={busy || !ready.length} onClick={run}>{busy ? 'กำลังออกใบกำกับ…' : `ออกใบกำกับ ${ready.length} ใบ`}</button></div>
      </div>
    </div>
  );
}
