'use client';
import { useEffect, useRef, useState } from 'react';
import { FONT_STACKS, PRESETS, SIZE_NAMES, applyTheme, contrast, DEFAULT_THEME, derive, loadTheme, normHex, resolveMode, saveTheme, Theme, ThemeFont, ThemeLayout, ThemeMode, ThemeRadius, ThemeStyle } from '@/lib/theme';

const STYLES: { id: ThemeStyle; name: string; note: string; swatch: string }[] = [
  { id: 'glass', name: 'Glassmorphism', note: 'กระจกเบลอ', swatch: 'linear-gradient(135deg,#1f6f63,#2a4a8c 60%,#7a4a2a)' },
  { id: 'aurora', name: 'Aurora', note: 'แสงสีเคลื่อนไหว', swatch: 'linear-gradient(135deg,#17c9a0,#8a5cff 55%,#ff5caa)' },
  { id: 'clay', name: 'Claymorphism', note: 'นูนนุ่ม', swatch: 'linear-gradient(135deg,#f6f3ff,#e7e3f4 60%,#ffd6e6)' },
  { id: 'solid', name: 'Classic', note: 'พื้นทึบ เรียบ', swatch: 'linear-gradient(135deg,#131b27,#0b1018)' },
  { id: 'brutal', name: 'Brutalism', note: 'ขอบหนา เงาแข็ง', swatch: 'linear-gradient(135deg,#fff 60%,#111 60%)' },
];
const ACCENTS = ['#50d6ad', '#6aa7ff', '#a78bfa', '#ff7ab6', '#ffb454', '#ff6b6b', '#4dd0e1', '#9be15d'];
const LAYOUTS: { id: ThemeLayout; name: string }[] = [
  { id: 'side', name: 'ซ้าย' },
  { id: 'rail', name: 'ซ้ายไอคอน' },
  { id: 'top', name: 'บน' },
  { id: 'dock', name: 'ล่างลอย' },
];
const RADII: { id: ThemeRadius; name: string }[] = [
  { id: 'sharp', name: 'เหลี่ยม' },
  { id: 'medium', name: 'กลาง' },
  { id: 'round', name: 'มน' },
];
const MODES: { id: ThemeMode; name: string }[] = [
  { id: 'dark', name: 'มืด' },
  { id: 'light', name: 'สว่าง' },
  { id: 'auto', name: 'ตามเครื่อง' },
];
const FONTS: { id: ThemeFont; name: string }[] = [
  { id: 'prompt', name: 'Prompt' },
  { id: 'noto', name: 'Noto Sans Thai' },
  { id: 'sarabun', name: 'Sarabun' },
  { id: 'kanit', name: 'Kanit' },
  { id: 'plex', name: 'IBM Plex' },
  { id: 'mitr', name: 'Mitr' },
  { id: 'pridi', name: 'Pridi' },
  { id: 'niramit', name: 'Niramit' },
  { id: 'k2d', name: 'K2D' },
  { id: 'krub', name: 'Krub' },
  { id: 'athiti', name: 'Athiti' },
  { id: 'bai', name: 'Bai Jamjuree' },
  { id: 'chakra', name: 'Chakra Petch' },
  { id: 'mali', name: 'Mali' },
  { id: 'maitree', name: 'Maitree' },
  { id: 'itim', name: 'Itim' },
  { id: 'sriracha', name: 'Sriracha' },
];

const chip = (on: boolean) => `tp-chip${on ? ' on' : ''}`;

function Seg<T extends string | number>({ items, value, onPick }: { items: { id: T; name: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="tp-seg">
      {items.map((x) => (
        <button key={String(x.id)} type="button" className={chip(value === x.id)} onClick={() => onPick(x.id)} title={x.name} aria-pressed={value === x.id}>
          {x.name}
        </button>
      ))}
    </div>
  );
}

export default function ThemePanel() {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<Theme>(DEFAULT_THEME);
  const drawer = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const s = loadTheme();
    setT(s);
    applyTheme(s);
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onMq = () => {
      const cur = loadTheme();
      if (cur.mode === 'auto') applyTheme(cur);
    };
    mq.addEventListener?.('change', onMq);
    return () => mq.removeEventListener?.('change', onMq);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    drawer.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      fab.current?.focus();
    };
  }, [open]);

  const set = (p: Partial<Theme>) => {
    const n = { ...t, ...p };
    setT(n);
    applyTheme(n);
    saveTheme(n);
  };
  const custom = (p: Partial<Theme>) => set({ preset: 'custom', ...p, mode: p.mode ?? (t.mode === 'auto' && t.preset === 'system' ? resolveMode('auto') : t.mode) });

  const mode = resolveMode(t.mode);
  const pal = derive(t.accent, t.secondary, mode);
  const ratio = contrast(pal['--text'], pal['--bg']);

  return (
    <div className="tp-root print:hidden">
      {open && <div className="tp-overlay" onClick={() => setOpen(false)} aria-hidden="true" />}
      {open && (
        <div ref={drawer} tabIndex={-1} className="tp-drawer" role="dialog" aria-modal="true" aria-label="ตั้งค่าธีม">
          <div className="tp-head">
            <b>ธีมและหน้าตา</b>
            <button className="tp-x" onClick={() => setOpen(false)} aria-label="ปิดแผงธีม">
              ✕
            </button>
          </div>

          <div className="tp-sec">โหมดสี</div>
          <Seg items={MODES} value={t.mode} onPick={(m) => (t.preset === 'system' ? set({ mode: m }) : custom({ mode: m }))} />
          <div className="tp-hint">{t.preset === 'system' ? 'ใช้สีมาตรฐานของระบบ' : `ชุดสีสร้างจากสีหลักอัตโนมัติ ความต่างตัวอักษร ${ratio.toFixed(1)}:1 (อ่านง่าย)`}</div>

          <div className="tp-sec">สไตล์</div>
          <div className="tp-grid2">
            {STYLES.map((x) => (
              <button key={x.id} type="button" className={`tp-style${t.style === x.id ? ' on' : ''}`} onClick={() => set(x.id === 'clay' && t.style !== 'clay' ? { style: x.id, mode: 'light', preset: t.preset === 'system' ? 'custom' : t.preset } : { style: x.id })} aria-pressed={t.style === x.id}>
                <span className="tp-sw" style={{ background: x.swatch }} />
                <span className="tp-n">{x.name}</span>
                <span className="tp-s">{x.note}</span>
              </button>
            ))}
          </div>

          <div className="tp-sec">โทนสีหลัก</div>
          <div className="tp-colors">
            {ACCENTS.map((c) => (
              <button key={c} type="button" className={`tp-dot${t.accent.toLowerCase() === c ? ' on' : ''}`} style={{ background: c }} onClick={() => custom({ accent: c })} aria-label={c} />
            ))}
            <label className="tp-pick" title="เลือกสีเอง">
              <input type="color" value={normHex(t.accent, '#50d6ad')} onChange={(e) => custom({ accent: e.target.value })} aria-label="สีหลัก" />
              <span>เลือกเอง</span>
            </label>
          </div>

          <div className="tp-sec">ธีมสำเร็จรูป</div>
          <div className="tp-grid2">
            <button type="button" className={`tp-preset tp-sys${t.preset === 'system' ? ' on' : ''}`} onClick={() => set({ preset: 'system', mode: 'auto', accent: DEFAULT_THEME.accent, secondary: DEFAULT_THEME.secondary })}>
              <span className="tp-sw2" style={{ background: 'linear-gradient(90deg,#0b1018 50%,#eef1f8 50%)' }} />
              <span className="nm">ตามระบบ</span>
              <span className="muted" style={{ fontSize: 11 }}>สว่าง/มืดตามเครื่อง</span>
            </button>
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className={`tp-preset${t.preset === p.id ? ' on' : ''}`} onClick={() => set({ preset: p.id, mode: p.mode, accent: p.primary, secondary: p.secondary })} title={p.name} aria-pressed={t.preset === p.id}>
                <span className="tp-sw2">
                  <i style={{ background: p.primary }} />
                  <i style={{ background: p.secondary }} />
                </span>
                <span className="nm">{p.name}</span>
                <span style={{ fontSize: 11, opacity: 0.7 }}>{p.mode === 'dark' ? '🌙' : '☀'}</span>
              </button>
            ))}
          </div>

          <div className="tp-sec">สีรอง</div>
          <div className="tp-colorrow">
            <label title="สีรอง">
              <input type="color" value={normHex(t.secondary, '#6aa7ff')} onChange={(e) => custom({ secondary: e.target.value })} aria-label="สีรอง" />
              <span>สีรอง {t.secondary}</span>
            </label>
          </div>

          <div className="tp-sec">ขนาดตัวอักษร</div>
          <Seg items={SIZE_NAMES.map((n, i) => ({ id: i, name: n }))} value={t.fontSize} onPick={(i) => set({ fontSize: i })} />
          <div className="tp-sec">ขนาดไอคอน</div>
          <Seg items={SIZE_NAMES.map((n, i) => ({ id: i, name: n }))} value={t.iconSize} onPick={(i) => set({ iconSize: i })} />
          <div className="tp-sec">ความโค้งมุม</div>
          <Seg items={RADII} value={t.radius} onPick={(r) => set({ radius: r })} />

          <div className="tp-sec">ฟอนต์</div>
          <div className="tp-grid2">
            {FONTS.map((f) => (
              <button key={f.id} type="button" className={chip(t.font === f.id)} style={{ fontFamily: FONT_STACKS[f.id], whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }} onClick={() => set({ font: f.id })} title={f.name}>
                {f.name} กขค
              </button>
            ))}
          </div>

          <details className="tp-adv">
            <summary>ตั้งค่าขั้นสูง</summary>
            <div className="tp-sec">รูปแบบเมนู</div>
            <Seg items={LAYOUTS} value={t.layout} onPick={(l) => set({ layout: l })} />
            <div className="tp-hint">บนมือถือเมนูจะอยู่ด้านล่างเสมอ</div>
            <div className="tp-sec">
              ความเบลอ <span className="tp-val">{t.blur}px</span>
            </div>
            <input className="tp-range" type="range" min={0} max={40} value={t.blur} onChange={(e) => set({ blur: Number(e.target.value) })} aria-label="ความเบลอ" />
            <label className="tp-check">
              <input type="checkbox" checked={t.motion} onChange={(e) => set({ motion: e.target.checked })} />
              พื้นหลังเคลื่อนไหว
            </label>
          </details>

          <button type="button" className="tp-reset" onClick={() => set({ ...DEFAULT_THEME })}>
            คืนค่าเริ่มต้น
          </button>
        </div>
      )}
      <button ref={fab} className="tp-fab glass" onClick={() => setOpen((v) => !v)} aria-label="เปิดแผงตั้งค่าธีม" aria-expanded={open} title="ธีมและหน้าตา">
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <g stroke="#23324a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 4C9 4 4 9 4 15.5S9 27 14.5 27c2 0 2.5-1.3 1.7-2.6-.9-1.5.1-3.4 1.9-3.4H22c3.3 0 6-2.5 6-5.6C28 8.7 22.9 4 16 4z" fill="#ffd166" />
            <circle cx="10.5" cy="13" r="1.8" fill="#ff7ab6" />
            <circle cx="16" cy="9.5" r="1.8" fill="#7bdff2" />
            <circle cx="21.5" cy="13" r="1.8" fill="#b8f2c9" />
          </g>
        </svg>
      </button>
    </div>
  );
}
