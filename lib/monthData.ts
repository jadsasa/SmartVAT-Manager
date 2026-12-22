import { supabase } from './supabase';
import { r2 } from './format';
import type { XRow } from './exportXlsx';

/** ดึงทุกแถวของตาราง (Supabase ส่งให้ครั้งละไม่เกิน 1,000 แถว) */
export async function fetchAll(table: string, cols = '*', order = 'id'): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(cols).order(order).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

const one = (x: any) => (Array.isArray(x) ? x[0] : x);
export type MonthRow = XRow & { id: string; partner_id: string | null; invoice_id: string | null; credit_note_id: string | null; attachment_path: string | null };

/** รายการภาษีซื้อ/ขายของเดือน พร้อมเลขผู้เสียภาษี (ใช้เลขบนใบกำกับก่อน แล้วจึงทะเบียนคู่ค้า) */
export async function monthRows(table: 'purchase_vat' | 'sales_vat', tm: string): Promise<MonthRow[]> {
  const { data, error } = await supabase.from(table).select(table === 'sales_vat' ? '*, partners(branch,tax_id), invoices(customer_tax_id)' : '*, partners(branch,tax_id)').eq('tax_month', tm).order('ref_no');
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => {
    const p = one(r.partners), inv = one(r.invoices);
    return {
      id: r.id, partner_id: r.partner_id, invoice_id: r.invoice_id || null, credit_note_id: r.credit_note_id || null, attachment_path: r.attachment_path || null,
      doc_date: r.doc_date, inv_no: r.inv_no, ref_no: r.ref_no, partner_name: r.partner_name, branch: p?.branch, tin: inv?.customer_tax_id || p?.tax_id || '', base_amount: +r.base_amount, vat_amount: +r.vat_amount,
    };
  });
}

/** ภาษีชำระเกินสะสมที่ยกมาถึงต้นเดือน tm ไล่ตั้งแต่เดือนแรกที่มีข้อมูล (ยอดเกินที่ใช้ไม่หมดจะยกต่อไปเรื่อย ๆ) */
export async function carryInto(tm: string): Promise<number> {
  const key = (t: string) => +(t.slice(3) + t.slice(0, 2));
  const net: Record<string, number> = {};
  for (const [table, sign] of [['sales_vat', 1], ['purchase_vat', -1]] as const)
    (await fetchAll(table, 'tax_month,vat_amount')).forEach((r) => { net[r.tax_month] = (net[r.tax_month] || 0) + sign * +r.vat_amount; });
  return Object.keys(net).filter((t) => key(t) < key(tm)).sort((a, b) => key(a) - key(b)).reduce((c, t) => Math.max(0, r2(c - net[t])), 0);
}
