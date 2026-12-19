'use client';
import { useEffect, useState } from 'react';
import { taxMonth } from '@/lib/vat';

/** เดือน/ปีภาษี (พ.ศ.) ที่เลือก — จำค่าล่าสุดไว้ใน sessionStorage ใช้ร่วมกันทุกหน้า */
export function useTaxMonth() {
  const now = new Date();
  const [m, setM] = useState(now.getMonth() + 1);
  const [by, setBy] = useState(now.getFullYear() + 543);
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem('jjm-tm') || 'null');
      if (s?.m) { setM(s.m); setBy(s.by); }
    } catch {}
  }, []);
  const set = (nm: number, nby: number) => {
    setM(nm); setBy(nby);
    try { sessionStorage.setItem('jjm-tm', JSON.stringify({ m: nm, by: nby })); } catch {}
  };
  return { m, by, tm: taxMonth(m, by), setM: (v: number) => set(v, by), setBy: (v: number) => set(m, v) };
}
