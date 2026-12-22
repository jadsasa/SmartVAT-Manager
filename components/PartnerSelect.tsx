'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { normName } from '@/lib/ocrUtil';

type P = { id: string; name: string; name_en?: string | null; branch?: string; tax_id?: string | null };
const label = (p: P) => `${p.name}${p.branch && p.branch !== 'สำนักงานใหญ่' ? ` (${p.branch})` : ''}`;

/** ช่องเลือกคู่ค้าแบบพิมพ์ค้นหาได้ (ชื่อไทย/อังกฤษ/เลขผู้เสียภาษี) ใช้ลูกศรขึ้นลงกับ Enter ได้ */
export default function PartnerSelect({ partners, value, onChange, empty = '-- เลือก --', name = 'คู่ค้า' }: { partners: P[]; value: string; onChange: (id: string) => void; empty?: string; name?: string }) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState<string | null>(null); // null = ปิดรายการอยู่
  const [hi, setHi] = useState(0);
  const cur = partners.find((p) => p.id === value);
  const hits = useMemo(() => {
    const s = (q || '').trim().toLowerCase(), n = normName(s);
    if (!s) return partners;
    return partners.filter((p) => `${label(p)} ${p.name_en || ''} ${p.tax_id || ''}`.toLowerCase().includes(s) || (!!n && normName(p.name).includes(n)));
  }, [partners, q]);
  const opts: (P | null)[] = q?.trim() ? hits : [null, ...hits];
  useEffect(() => { list.current?.children[hi]?.scrollIntoView({ block: 'nearest' }); }, [hi]);

  const pick = (p: P | null) => { onChange(p?.id || ''); setQ(null); };
  function key(e: React.KeyboardEvent) {
    if (q === null) { if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); setQ(''); setHi(0); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (hi < opts.length) pick(opts[hi]); }
    else if (e.key === 'Escape') setQ(null);
  }
  return (
    <div className="psel">
      <input className="fld w-full" role="combobox" aria-label={name} aria-expanded={q !== null} aria-controls={id} aria-activedescendant={q !== null ? `${id}-${hi}` : undefined} autoComplete="off"
        placeholder={cur ? label(cur) : empty} value={q ?? (cur ? label(cur) : '')}
        onFocus={() => { setQ(''); setHi(0); }} onClick={() => { if (q === null) { setQ(''); setHi(0); } }} onBlur={() => setQ(null)}
        onChange={(e) => { setQ(e.target.value); setHi(0); }} onKeyDown={key} />
      {q !== null && (
        <ul ref={list} id={id} role="listbox" className="psel-list" onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.preventDefault()}>
          {opts.map((p, i) => (
            <li key={p?.id || 'none'} id={`${id}-${i}`} role="option" aria-selected={(p?.id || '') === value} data-hi={i === hi ? '1' : undefined} onMouseEnter={() => setHi(i)} onClick={() => pick(p)}>
              {p ? label(p) : <span className="muted">{empty}</span>}{p?.tax_id && <small className="muted"> {p.tax_id}</small>}
            </li>
          ))}
          {!opts.length && <li className="muted">ไม่พบ “{q}”</li>}
        </ul>
      )}
    </div>
  );
}
