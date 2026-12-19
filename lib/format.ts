export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
