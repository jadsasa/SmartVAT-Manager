'use client';
import { TH_MONTH_FULL } from '@/lib/format';

export default function MonthPicker({ m, by, setM, setBy }: { m: number; by: number; setM: (v: number) => void; setBy: (v: number) => void }) {
  const y = new Date().getFullYear() + 543;
  const years = [y - 3, y - 2, y - 1, y, y + 1];
  return (
    <div className="flex gap-2">
      <select className="fld" aria-label="เดือน" value={m} onChange={(e) => setM(+e.target.value)}>
        {TH_MONTH_FULL.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
      </select>
      <select className="fld" aria-label="ปี พ.ศ." value={by} onChange={(e) => setBy(+e.target.value)}>
        {years.map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
    </div>
  );
}
