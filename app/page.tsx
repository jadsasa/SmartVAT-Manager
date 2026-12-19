'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import MonthPicker from '@/components/MonthPicker';
import { supabase } from '@/lib/supabase';
import { useTaxMonth } from '@/lib/useTaxMonth';
import { useLock } from '@/lib/useLock';
import { baht, thDate } from '@/lib/vat';
import { lastTms, r2 } from '@/lib/format';
import { ICONS } from '@/lib/icons';

type Mon = { tm: string; sb: number; sv: number; pb: number; pv: number };
type Variant = 'cards' | 'chart' | 'table';
const VARS: { k: Variant; l: string }[] = [{ k: 'cards', l: 'การ์ด+กราฟ' }, { k: 'chart', l: 'กราฟใหญ่' }, { k: 'table', l: 'ตาราง' }];

function Ico({ k }: { k: string }) {
  return <span className="tile-ico"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="#23324a" strokeWidth="1.4" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[k] || '' }} /></span>;
}

function Chart({ data, h = 220 }: { data: Mon[]; h?: number }) {
  const W = 640, padL = 56, padB = 28, padT = 12;
  const max = Math.max(1, ...data.flatMap((d) => [d.sv, d.pv]));
  const nice = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.ceil(max / nice) * nice;
  const y = (v: number) => padT + (h - padT - padB) * (1 - v / top);
  const bw = (W - padL - 8) / data.length;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top);
  return (
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" role="img" aria-label="ภาษีขายเทียบภาษีซื้อรายเดือน">
      {ticks.map((t) => (<g key={t}><line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--g-line)" strokeDasharray={t ? '3 4' : undefined} /><text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{t >= 1000 ? `${r2(t / 1000)}k` : t}</text></g>))}
      {data.map((d, i) => {
        const x0 = padL + i * bw + bw * 0.14, w = bw * 0.36;
        return (
          <g key={d.tm}>
            <rect x={x0} y={y(d.sv)} width={w} height={Math.max(0, y(0) - y(d.sv))} rx="4" fill="var(--accent)"><title>ภาษีขาย {baht(d.sv)}</title></rect>
            <rect x={x0 + w + 3} y={y(d.pv)} width={w} height={Math.max(0, y(0) - y(d.pv))} rx="4" fill="var(--muted)" opacity=".75"><title>ภาษีซื้อ {baht(d.pv)}</title></rect>
            <text x={padL + i * bw + bw / 2} y={h - 8} textAnchor="middle" fontSize="12" fill="var(--muted)">{d.tm}</text>
          </g>
        );
      })}
    </svg>
  );
}

const PAL = ['var(--accent)', '#5b8def', '#f4a259', '#e56b6f', '#9b7ede', '#8a99ad'];
function Donut({ data, total, size = 190 }: { data: { n: string; v: number }[]; total: number; size?: number }) {
  const R = 70, C = 2 * Math.PI * R; let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="สัดส่วนยอดขายตามลูกค้า" style={{ flex: '0 0 auto' }}>
        <circle cx="100" cy="100" r={R} fill="none" stroke="var(--g-line)" strokeWidth="26" />
        {total > 0 && data.map((d, i) => { const len = (d.v / total) * C; const el = <circle key={d.n} cx="100" cy="100" r={R} fill="none" stroke={PAL[i % PAL.length]} strokeWidth="26" strokeDasharray={`${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`} strokeDashoffset={-acc} transform="rotate(-90 100 100)"><title>{d.n} {baht(d.v)} ({r2((d.v / total) * 100)}%)</title></circle>; acc += len; return el; })}
        <text x="100" y="93" textAnchor="middle" fontSize="11" fill="var(--muted)">ยอดขายก่อน VAT</text>
        <text x="100" y="114" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">{baht(total)}</text>
      </svg>
      <div className="text-sm space-y-1.5" style={{ flex: '1 1 180px', minWidth: 0 }}>
        {data.map((d, i) => (
          <div key={d.n} className="flex items-center gap-2" style={{ minWidth: 0 }}>
            <i className="inline-block rounded" style={{ width: 11, height: 11, background: PAL[i % PAL.length], flex: '0 0 auto' }} />
            <span className="truncate" style={{ flex: 1, minWidth: 0 }} title={d.n}>{d.n}</span>
            <span className="muted" style={{ flex: '0 0 auto' }}>{total ? r2((d.v / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { m, by, tm, setM, setBy } = useTaxMonth();
  const { locked } = useLock(tm);
  const [mons, setMons] = useState<Mon[]>([]);
  const [top, setTop] = useState<{ n: string; v: number }[]>([]);
  const [share, setShare] = useState<{ n: string; v: number }[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [v, setV] = useState<Variant>('cards');
  const [err, setErr] = useState('');

  useEffect(() => { try { const s = localStorage.getItem('jjm-dash') as Variant; if (s) setV(s); } catch {} }, []);
  const pick = (k: Variant) => { setV(k); try { localStorage.setItem('jjm-dash', k); } catch {} };

  useEffect(() => {
    (async () => {
      const tms = lastTms(tm, 6);
      const [s, p] = await Promise.all([
        supabase.from('sales_vat').select('tax_month,base_amount,vat_amount,partner_name,inv_no,doc_date,ref_no').in('tax_month', tms),
        supabase.from('purchase_vat').select('tax_month,base_amount,vat_amount').in('tax_month', tms),
      ]);
      if (s.error || p.error) return setErr((s.error || p.error)!.message);
      const rows: Mon[] = tms.map((t) => ({
        tm: t,
        sb: r2((s.data || []).filter((x: any) => x.tax_month === t).reduce((a: number, x: any) => a + +x.base_amount, 0)),
        sv: r2((s.data || []).filter((x: any) => x.tax_month === t).reduce((a: number, x: any) => a + +x.vat_amount, 0)),
        pb: r2((p.data || []).filter((x: any) => x.tax_month === t).reduce((a: number, x: any) => a + +x.base_amount, 0)),
        pv: r2((p.data || []).filter((x: any) => x.tax_month === t).reduce((a: number, x: any) => a + +x.vat_amount, 0)),
      }));
      setMons(rows);
      const cur = (s.data || []).filter((x: any) => x.tax_month === tm);
      const by: Record<string, number> = {};
      cur.forEach((x: any) => { by[x.partner_name] = (by[x.partner_name] || 0) + +x.base_amount; });
      const all = Object.entries(by).map(([n, v]) => ({ n, v })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
      setTop(all.slice(0, 5));
      const rest = r2(all.slice(5).reduce((a, x) => a + x.v, 0));
      setShare([...all.slice(0, 5), ...(rest > 0 ? [{ n: 'อื่น ๆ', v: rest }] : [])]);
      setRecent([...cur].sort((a: any, b: any) => (a.doc_date < b.doc_date ? 1 : -1)).slice(0, 6));
    })();
  }, [tm]);

  const cur = mons[mons.length - 1];
  const net = cur ? r2(cur.sv - cur.pv) : 0;
  const maxTop = useMemo(() => Math.max(1, ...top.map((t) => t.v)), [top]);
  const cards = cur && (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
      {[
        { i: 'sales', l: 'ยอดขายก่อน VAT', v: cur.sb },
        { i: 'sales', l: 'ภาษีขาย', v: cur.sv },
        { i: 'purchase', l: 'ภาษีซื้อ', v: cur.pv },
        { i: 'vat30', l: net >= 0 ? 'ภาษีที่ต้องชำระ (ก่อนยกมา)' : 'ภาษีชำระเกิน', v: Math.abs(net) },
      ].map((c) => (
        <div key={c.l} className="glass card-pad flex items-center gap-3"><Ico k={c.i} /><div className="stat"><small>{c.l}</small><b>{baht(c.v)}</b></div></div>
      ))}
    </div>
  );

  return (
    <AppShell title="ภาพรวม" sub={`เดือนภาษี ${tm}${locked ? ' · ล็อกแล้ว' : ''}`} actions={<>
      <div className="tabs">{VARS.map((x) => <button key={x.k} className={v === x.k ? 'on' : ''} onClick={() => pick(x.k)}>{x.l}</button>)}</div>
      <MonthPicker m={m} by={by} setM={setM} setBy={setBy} /></>}>
      {err && <p className="text-sm err">{err}</p>}
      {v !== 'table' && cards}
      {v !== 'table' && (<div className="flex flex-wrap gap-3 items-stretch">
        <section className="glass card-pad" style={{ flex: '2 1 440px', minWidth: 0 }}>
          <div className="flex items-center justify-between mb-2"><b>ภาษีขาย vs ภาษีซื้อ 6 เดือนล่าสุด</b>
            <span className="text-xs muted"><i style={{ background: 'var(--accent)' }} className="inline-block w-3 h-3 rounded mr-1" />ขาย <i style={{ background: 'var(--muted)' }} className="inline-block w-3 h-3 rounded ml-3 mr-1" />ซื้อ</span></div>
          <Chart data={mons} h={v === 'chart' ? 340 : 240} />
        </section>
        <section className="glass card-pad space-y-3" style={{ flex: '1 1 300px', minWidth: 0 }}><b>สัดส่วนยอดขายตามลูกค้า เดือนนี้</b>
          {share.length ? <Donut data={share} total={r2(share.reduce((a, x) => a + x.v, 0))} size={210} /> : <p className="text-sm muted">ยังไม่มีรายการขาย</p>}
        </section>
      </div>)}
      {v === 'table' && (
        <section className="glass tbl-wrap">
          <table className="tbl"><thead><tr><th>เดือน</th><th className="num">ยอดขาย</th><th className="num">ภาษีขาย</th><th className="num">ยอดซื้อ</th><th className="num">ภาษีซื้อ</th><th className="num">สุทธิ</th></tr></thead>
            <tbody>{[...mons].reverse().map((d) => <tr key={d.tm}><td>{d.tm}</td><td className="num">{baht(d.sb)}</td><td className="num">{baht(d.sv)}</td><td className="num">{baht(d.pb)}</td><td className="num">{baht(d.pv)}</td><td className="num">{baht(r2(d.sv - d.pv))}</td></tr>)}</tbody></table>
        </section>
      )}
      {v !== 'chart' && (
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
          <section className="glass card-pad space-y-2"><b>ลูกค้ายอดสูงสุดเดือนนี้</b>
            {top.map((t) => (<div key={t.n} className="text-sm"><div className="flex justify-between gap-2"><span>{t.n}</span><span>{baht(t.v)}</span></div><div style={{ height: 6, borderRadius: 4, background: 'var(--g-line)' }}><div style={{ height: 6, borderRadius: 4, width: `${(t.v / maxTop) * 100}%`, background: 'var(--accent)' }} /></div></div>))}
            {!top.length && <p className="text-sm muted">ยังไม่มีรายการขาย</p>}
          </section>
          <section className="glass card-pad space-y-2"><b>รายการขายล่าสุด</b>
            {recent.map((r) => (<div key={r.inv_no} className="text-sm flex justify-between gap-2"><span>{thDate(r.doc_date)} · {r.inv_no}<span className="muted"> · {r.partner_name}</span></span><span>{baht(+r.base_amount)}</span></div>))}
            {!recent.length && <p className="text-sm muted">ยังไม่มีรายการ</p>}
            <Link href="/sales" className="btn btn-sm">ไปหน้าภาษีขาย</Link>
          </section>
        </div>
      )}
    </AppShell>
  );
}
