export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** d/mm/yyyy (พ.ศ.) รับทั้งปี ค.ศ. และ พ.ศ. ตามแบบรายงานภาษี */
export const thDateShort = (s: string) => {
  const [y, mo, d] = String(s).slice(0, 10).split('-').map(Number);
  if (!y || !mo || !d) return '';
  return `${d}/${String(mo).padStart(2, '0')}/${y < 2400 ? y + 543 : y}`;
};
export const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const TH_MONTH_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
/** 'MM/YY' -> {m, by(พ.ศ. 4 หลัก)} */
export function parseTm(tm: string) {
  const m = +tm.slice(0, 2);
  const yy = +tm.slice(3);
  const nowBe = new Date().getFullYear() + 543;
  let by = Math.floor(nowBe / 100) * 100 + yy;
  if (by > nowBe + 50) by -= 100;
  return { m, by };
}
export const prevTm = (tm: string) => {
  const { m, by } = parseTm(tm);
  return m === 1 ? `12/${String((by - 1) % 100).padStart(2, '0')}` : `${String(m - 1).padStart(2, '0')}/${String(by % 100).padStart(2, '0')}`;
};
export const lastTms = (tm: string, n: number) => {
  const out = [tm];
  while (out.length < n) out.unshift(prevTm(out[0]));
  return out;
};

/** ชื่อไฟล์ใบกำกับ: "เลขที่ ชื่อบริษัท" แบบเดียวกับไฟล์ต้นฉบับ (ตัดคำนำหน้า/ท้ายนิติบุคคล และอักขระที่ Windows ห้ามใช้) */
export function invoiceFileName(no: string, company: string): string {
  const name = company
    .replace(/^\s*(บริษัท|บมจ\.?|บจก\.?|บจ\.?|หจก\.?|ห้างหุ้นส่วนจำกัด)\s*/, '')
    .replace(/\s*จำกัด\s*(\(มหาชน\))?\s*(\(?สำนักงานใหญ่\)?)?\s*$/, '')
    .replace(/\s*Co\.?,?\s*Ltd\.?\s*$/i, '');
  return `${no} ${name}`.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
}
