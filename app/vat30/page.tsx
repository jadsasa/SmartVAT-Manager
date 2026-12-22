'use client';
import { useCallback, useEffect, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { baht } from '@/lib/vat';
import { parseTm, TH_MONTH_FULL, r2 } from '@/lib/format';

/** ภาษีชำระเกินสะสมที่ยกมาถึงต้นเดือน tm ไล่ตั้งแต่เดือนแรกที่มีข้อมูล (ยอดเกินที่ใช้ไม่หมดจะยกต่อไปเรื่อย ๆ) */
async function carryInto(tm: string): Promise<number> {
  const key = (t: string) => +(t.slice(3) + t.slice(0, 2));
  const net: Record<string, number> = {};
  for (const [table, sign] of [['sales_vat', 1], ['purchase_vat', -1]] as const) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(table).select('tax_month,vat_amount').order('id').range(from, from + 999);
      if (error) throw new Error(error.message);
      data.forEach((r: any) => { net[r.tax_month] = (net[r.tax_month] || 0) + sign * +r.vat_amount; });
      if (data.length < 1000) break;
    }
  }
  return Object.keys(net).filter((t) => key(t) < key(tm)).sort((a, b) => key(a) - key(b)).reduce((c, t) => Math.max(0, r2(c - net[t])), 0);
}

type Sum = { sb: number; sv: number; pb: number; pv: number; cb: number; cv: number; n: number; np: number };

export default function Vat30Page() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked, reload } = useLock(tm);
  const [s, setS] = useState<Sum | null>(null);
  const [prev, setPrev] = useState<number | null>(null);
  const [err, setErr] = useState('');

  const calcFor = useCallback(async (t: string) => {
    const [a, b] = await Promise.all([
      supabase.from('sales_vat').select('base_amount,vat_amount,credit_note_id').eq('tax_month', t),
      supabase.from('purchase_vat').select('base_amount,vat_amount').eq('tax_month', t),
    ]);
    const sa = a.data || [], pa = b.data || [];
    const sum = (arr: any[], k: string) => r2(arr.reduce((x, r) => x + +r[k], 0));
    const cn = sa.filter((r: any) => r.credit_note_id);
    return { sb: sum(sa, 'base_amount'), sv: sum(sa, 'vat_amount'), pb: sum(pa, 'base_amount'), pv: sum(pa, 'vat_amount'), cb: sum(cn, 'base_amount'), cv: sum(cn, 'vat_amount'), n: sa.length, np: pa.length } as Sum;
  }, []);

  useEffect(() => {
    let live = true;
    setErr(''); setS(null); setPrev(null);
    Promise.all([calcFor(tm), carryInto(tm)]).then(([cur, c]) => { if (live) { setS(cur); setPrev(c); } }).catch((e) => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [tm, calcFor]);

  async function toggle() {
    setErr('');
    if (locked) {
      if (!confirm(`ปลดล็อกเดือน ${tm}?`)) return;
      const { error } = await supabase.from('month_locks').delete().eq('tax_month', tm); if (error) setErr(error.message);
    } else {
      if (!confirm(`ล็อกเดือน ${tm}? จะเพิ่ม/แก้/ลบรายการภาษีของเดือนนี้ไม่ได้จนกว่าจะปลดล็อก`)) return;
      const { error } = await supabase.from('month_locks').insert({ tax_month: tm }); if (error) setErr(error.message);
    }
    reload();
  }

  const net = s ? r2(s.sv - s.pv) : 0;
  const carry = prev || 0;
  const payable = r2(net - carry);
  const p = parseTm(tm);
  const Row = ({ l, b, v, bold }: { l: string; b?: number; v: number; bold?: boolean }) => (
    <tr style={bold ? { fontWeight: 700 } : undefined}><td>{l}</td><td className="num">{b === undefined ? '' : baht(b)}</td><td className="num">{baht(v)}</td></tr>
  );
  return (
    <AppShell title="สรุป ภ.พ.30" sub={`เดือนภาษี ${tm} (${TH_MONTH_FULL[p.m - 1]} ${p.by})`} actions={<><MonthPicker m={m} by={by} setM={setM} setBy={setBy} /><button className="btn" onClick={toggle}>{locked ? <><Unlock size={16} />ปลดล็อกเดือน</> : <><Lock size={16} />ล็อกเดือนนี้</>}</button></>}>
      {err && <p className="text-sm err">{err}</p>}
      {locked && <p className="text-sm badge-ok">🔒 เดือนนี้ล็อกแล้ว</p>}
      <section className="glass tbl-wrap">
        <table className="tbl">
          <thead><tr><th>รายการ</th><th className="num">มูลค่า</th><th className="num">ภาษี</th></tr></thead>
          <tbody>
            <Row l={`ยอดขายและบริการ (${s?.n ?? 0} รายการ) รวมปรับใบลด/เพิ่มหนี้`} b={s?.sb ?? 0} v={s?.sv ?? 0} />
            <Row l="  ในนั้นเป็นใบลดหนี้/เพิ่มหนี้ สุทธิ" b={s?.cb ?? 0} v={s?.cv ?? 0} />
            <Row l={`ยอดซื้อและบริการ (${s?.np ?? 0} รายการ)`} b={s?.pb ?? 0} v={s?.pv ?? 0} />
            <Row l="ภาษีขาย − ภาษีซื้อ" v={net} bold />
            <Row l="ภาษีชำระเกินยกมา (สะสมจากเดือนก่อน ๆ)" v={carry} />
            <Row l={payable >= 0 ? 'ภาษีที่ต้องชำระ' : 'ภาษีชำระเกิน (ยกไปเดือนหน้า / ขอคืน)'} v={Math.abs(payable)} bold />
          </tbody>
        </table>
      </section>
      <p className="text-xs muted">ตัวเลขนี้เป็นการสรุปจากรายการที่บันทึกในระบบ ตรวจกับแบบ ภ.พ.30 จริงก่อนยื่น (ไม่รวมเงินเพิ่ม/เบี้ยปรับ และถ้าเคยขอคืนเป็นเงินสด ให้ตัดยอดยกมาที่ขอคืนแล้วออก)</p>
    </AppShell>
  );
}
