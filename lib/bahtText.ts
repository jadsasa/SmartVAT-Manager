const D = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const U = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
function chunk(s: string, hi = false): string {
  let out = '';
  const n = s.length;
  for (let i = 0; i < n; i++) {
    const d = +s[i], p = n - i - 1;
    if (d === 0) continue;
    if (p === 1 && d === 1) out += 'สิบ';
    else if (p === 1 && d === 2) out += 'ยี่สิบ';
    else if (p === 0 && d === 1 && (n > 1 || hi)) out += 'เอ็ด';
    else out += D[d] + U[p];
  }
  return out;
}
function intText(n: number): string {
  if (n === 0) return 'ศูนย์';
  let s = String(n), out = '';
  while (s.length > 6) {
    const head = s.slice(0, s.length - 6);
    out += intText(+head) + 'ล้าน';
    s = s.slice(-6);
    if (+s === 0) return out;
  }
  return out + chunk(String(+s), out !== "");
}
export function bahtText(v: number): string {
  const neg = v < 0; v = Math.abs(Math.round(v * 100) / 100);
  const baht = Math.floor(v), sat = Math.round((v - baht) * 100);
  let t = baht ? intText(baht) + 'บาท' : '';
  t += sat ? intText(sat) + 'สตางค์' : 'ถ้วน';
  if (!baht && !sat) t = 'ศูนย์บาทถ้วน';
  return (neg ? 'ลบ' : '') + t;
}
