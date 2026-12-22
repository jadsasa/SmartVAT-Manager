import { r2 } from './format';
export const COMPANY = {
  name: 'บริษัท เจเจ แอนด์ เอ็ม อินเตอร์เนชั่นแนล จำกัด',
  taxId: '0105554007863',
  address: '82/33 หมู่บ้านมาริสา ซอยสุเหร่าคลองหนึ่ง 5  แขวงบางชัน  เขตคลองสามวา กรุงเทพฯ  10510',
};
/** ยอดก่อน VAT -> VAT 7% */
export const fromBase = (base: number) => ({ base: r2(base), vat: r2(base * 0.07) });
/** ยอดรวม VAT -> ถอด VAT กลับ (VAT = รวม*7/107, ปัด 2 ตำแหน่ง, base = รวม - VAT) */
export const fromTotal = (total: number) => { const vat = r2((total * 7) / 107); return { base: r2(total - vat), vat }; };
/** tax_month 'MM/YY' (พ.ศ. 2 หลัก) */
export const taxMonth = (m: number, buddhistYear: number) => `${String(m).padStart(2, '0')}/${String(buddhistYear % 100).padStart(2, '0')}`;
/** ภาษีซื้อ: 10/01, 10/02 ... */
export const nextPurchaseRef = (tm: string, existing: string[]) => `${tm.slice(0, 2)}/${String(maxSeq(existing) + 1).padStart(2, '0')}`;
/** ภาษีขาย: ref 10/01 (รูปแบบเดียวกันทั้งเดือน รายงานเรียงตามเลขนี้) และ inv JJM6910001 */
export const nextSales = (tm: string, refs: string[], invNos: string[]) => {
  // เลขใบกำกับนับแยกจากเลขอ้างอิง: ใบที่ยกเลิกแล้วยังกินเลข ส่วนใบลด/เพิ่มหนี้ไม่ทำให้เลขใบกำกับข้าม
  const prefix = invPrefix(tm);
  const inv = Math.max(0, ...invNos.filter((x) => x.startsWith(prefix)).map((x) => { const t = x.slice(prefix.length); return /^\d+$/.test(t) ? +t : 0; })) + 1;
  return { ref: `${tm.slice(0, 2)}/${String(maxSeq(refs) + 1).padStart(2, '0')}`, inv: prefix + String(inv).padStart(3, '0') };
};
export const invPrefix = (tm: string) => `JJM${tm.slice(3)}${tm.slice(0, 2)}`;
/** วันนี้ตามเวลาไทย 'YYYY-MM-DD' (toISOString เป็นเวลา UTC จึงได้เมื่อวานก่อน 7 โมงเช้า) */
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
const maxSeq = (refs: string[]) => Math.max(0, ...refs.map((r) => parseInt(r.split('/')[1] || '0', 10) || 0));
export const thDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${+y + 543}`; };
export const baht = (n: number) => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 'dd/mm/yyyy' (พ.ศ. หรือ ค.ศ.) -> 'YYYY-MM-DD' (ค.ศ.) หรือ null ถ้าไม่ถูกต้อง */
export const thToIso = (s: string) => {
  const m = s.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if (!m) return null;
  const y = +m[3] > 2400 ? +m[3] - 543 : +m[3]; const d = new Date(Date.UTC(y, +m[2] - 1, +m[1]));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[1]) return null;
  return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
};
/** วันที่ (ISO) อยู่ในเดือนภาษี 'MM/YY' (พ.ศ.) หรือไม่ */
export const inTaxMonth = (iso: string, tm: string) => iso.slice(5, 7) === tm.slice(0, 2) && (+iso.slice(0, 4) + 543) % 100 === +tm.slice(3);
