/** ตรวจเลขผู้เสียภาษี/บัตรประชาชนไทย 13 หลัก (check digit mod 11) */
export function validTaxId(id?: string | null) {
  if (!id || !/^\d{13}$/.test(id)) return false;
  const s = [...id].slice(0, 12).reduce((a, c, i) => a + +c * (13 - i), 0);
  return (11 - (s % 11)) % 10 === +id[12];
}
/** แปลงปี พ.ศ. -> ค.ศ. ถ้า > 2400 */
export function toIsoDate(d?: string | null) {
  const m = d?.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null;
  const y = +m[1] > 2400 ? +m[1] - 543 : +m[1];
  return `${y}-${m[2]}-${m[3]}`;
}
/** ชื่อบริษัทแบบตัดคำนำหน้า/ท้าย เพื่อจับคู่กับรายชื่อในระบบ */
export const normName = (s: string) =>
  s.toLowerCase().replace(/บริษัท|บมจ\.?|บจก\.?|บจ\.?|หจก\.?|จำกัด|\(มหาชน\)|\(สำนักงานใหญ่\)|co\.?,?\s*ltd\.?|company|limited/g, '').replace(/[\s.,()\-]/g, '');
export function matchPartner<T extends { name: string; tax_id: string | null }>(list: T[], name?: string, taxId?: string) {
  if (taxId) { const t = list.find((p) => p.tax_id === taxId); if (t) return t; }
  const n = normName(name || ''); if (!n) return undefined;
  return list.find((p) => normName(p.name) === n) || list.find((p) => { const q = normName(p.name); return q.length > 4 && (q.includes(n) || n.includes(q)); });
}
