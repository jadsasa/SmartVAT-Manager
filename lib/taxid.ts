/** เลขประจำตัวผู้เสียภาษี/บัตรประชาชน 13 หลัก ตรวจรูปแบบ + หลักตรวจสอบ (mod 11) */
export function isValidTin(id?: string | null): boolean {
  if (!id || !/^\d{13}$/.test(id)) return false;
  let s = 0;
  for (let i = 0; i < 12; i++) s += +id[i] * (13 - i);
  return (11 - (s % 11)) % 10 === +id[12];
}
/** ข้อความเตือน (ว่าง = ใช้ได้) */
export function tinProblem(id?: string | null): string {
  if (!id) return '';
  if (!/^\d{13}$/.test(id)) return 'ต้องเป็นตัวเลข 13 หลัก';
  return isValidTin(id) ? '' : 'หลักตรวจสอบไม่ถูกต้อง ตรวจเลขอีกครั้ง';
}
