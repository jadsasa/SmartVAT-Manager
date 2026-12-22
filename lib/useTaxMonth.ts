'use client';
import { useState } from 'react';
import { taxMonth } from '@/lib/vat';

/** อ่านเดือนที่จำไว้ตั้งแต่ครั้งแรก จะได้ไม่โหลดข้อมูลเดือนปัจจุบันมาทิ้งก่อน (AppShell ยังไม่วาดอะไรในรอบแรก จึงไม่ชนกับ HTML จากเซิร์ฟเวอร์) */
function initial() {
  const now = new Date();
  try {
    const s = JSON.parse(sessionStorage.getItem('jjm-tm') || 'null');
    if (s?.m && s?.by) return { m: +s.m, by: +s.by };
  } catch {}
  return { m: now.getMonth() + 1, by: now.getFullYear() + 543 };
}

/** เดือน/ปีภาษี (พ.ศ.) ที่เลือก — จำค่าล่าสุดไว้ใน sessionStorage ใช้ร่วมกันทุกหน้า */
export function useTaxMonth() {
  const [{ m, by }, setCur] = useState(initial);
  const set = (nm: number, nby: number) => {
    setCur({ m: nm, by: nby });
    try { sessionStorage.setItem('jjm-tm', JSON.stringify({ m: nm, by: nby })); } catch {}
  };
  return { m, by, tm: taxMonth(m, by), setM: (v: number) => set(v, by), setBy: (v: number) => set(m, v) };
}
