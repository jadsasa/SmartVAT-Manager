'use client';
import { useEffect, useState } from 'react';
import { PALETTES, applyTheme, DEFAULT_THEME, loadTheme, saveTheme, Theme, ThemeFont, ThemeLayout, ThemeMode, ThemePalette, ThemeRadius, ThemeStyle } from '@/lib/theme';

const STYLES: { id: ThemeStyle; name: string; note: string; swatch: string }[] = [
  { id: 'glass', name: 'Glassmorphism', note: 'กระจกเบลอ', swatch: 'linear-gradient(135deg,#1f6f63,#2a4a8c 60%,#7a4a2a)' },
  { id: 'aurora', name: 'Aurora', note: 'แสงสีเคลื่อนไหว', swatch: 'linear-gradient(135deg,#17c9a0,#8a5cff 55%,#ff5caa)' },
  { id: 'clay', name: 'Claymorphism', note: 'นูนนุ่ม', swatch: 'linear-gradient(135deg,#f6f3ff,#e7e3f4 60%,#ffd6e6)' },
  { id: 'solid', name: 'Classic', note: 'พื้นทึบ เรียบ', swatch: 'linear-gradient(135deg,#131b27,#0b1018)' },
  { id: 'brutal', name: 'Brutalism', note: 'ขอบหนา เงาแข็ง', swatch: 'linear-gradient(135deg,#fff 60%,#111 60%)' },
];
const LAYOUTS: { id: ThemeLayout; name: string }[] = [
  { id: 'side', name: 'เมนูซ้าย (มีชื่อ)' },
  { id: 'rail', name: 'เมนูซ้าย (ไอคอน)' },
  { id: 'top', name: 'เมนูบน' },
  { id: 'dock', name: 'เมนูล่างลอย' },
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
  { id: 'noto', name: 'Noto Sans Thai' },
  { id: 'sarabun', name: 'Sarabun' },
  { id: 'kanit', name: 'Kanit' },
  { id: 'plex', name: 'IBM Plex' },
];
const ACCENTS = ['#50d6ad', '#6aa7ff', '#a78bfa', '#ff7ab6', '#ffb454', '#ff6b6b', '#4dd0e1', '#9be15d'];

const seg = (on: boolean) =>
  `tp-chip${on ? ' on' : ''}`;

export default function ThemePanel() {
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<Theme>(DEFAULT_THEME);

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

  const set = (p: Partial<Theme>) => {
    const n = { ...t, ...p };
    setT(n);
    applyTheme(n);
    saveTheme(n);
  };

  return (
    <div className="tp-root print:hidden">
      {open && (
        <div className="tp-panel glass" role="dialog" aria-label="ตั้งค่าหน้าตาแอป">
          <div className="tp-head">
            <b>หน้าตาแอป</b>
            <button className="tp-x" onClick={() => setOpen(false)} aria-label="ปิด">
              ✕
            </button>
          </div>

          <div className="tp-sec">โหมดสี</div>
          <div className="tp-row">
            {MODES.map((m) => (
              <button key={m.id} className={seg(t.mode === m.id)} onClick={() => set({ mode: m.id })}>
                {m.name}
              </button>
            ))}
          </div>

          {t.mode !== 'light' && (
            <>
              <div className="tp-sec">ชุดสี</div>
              <div className="tp-row">
                {(Object.keys(PALETTES) as ThemePalette[]).map((k) => (
                  <button key={k} className={seg(t.palette === k)} onClick={() => set({ palette: k, accent: PALETTES[k].primary })}>
                    <span className="tp-dot" style={{ background: PALETTES[k].primary, width: 10, height: 10, display: 'inline-block', marginRight: 5, verticalAlign: 'middle' }} />
                    {PALETTES[k].name}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="tp-sec">สไตล์</div>
          <div className="tp-grid2">
            {STYLES.map((s) => (
              <button key={s.id} className={`tp-style${t.style === s.id ? ' on' : ''}`} onClick={() => set(s.id === 'clay' && t.style !== 'clay' ? { style: s.id, mode: 'light' } : { style: s.id })}>
                <span className="tp-sw" style={{ background: s.swatch }} />
                <span className="tp-n">{s.name}</span>
                <span className="tp-s">{s.note}</span>
              </button>
            ))}
          </div>

          <div className="tp-sec">โทนสีหลัก</div>
          <div className="tp-colors">
            {ACCENTS.map((c) => (
              <button key={c} className={`tp-dot${t.accent.toLowerCase() === c ? ' on' : ''}`} style={{ background: c }} onClick={() => set({ accent: c })} aria-label={c} />
            ))}
            <label className="tp-pick" title="เลือกสีเอง">
              <input type="color" value={t.accent} onChange={(e) => set({ accent: e.target.value })} />
              <span>เลือกเอง</span>
            </label>
          </div>

          <div className="tp-sec">รูปแบบเมนู</div>
          <div className="tp-grid2">
            {LAYOUTS.map((l) => (
              <button key={l.id} className={seg(t.layout === l.id)} onClick={() => set({ layout: l.id })}>
                {l.name}
              </button>
            ))}
          </div>
          <div className="tp-hint">บนมือถือเมนูจะอยู่ด้านล่างเสมอ</div>

          <div className="tp-sec">ความโค้งมุม</div>
          <div className="tp-row">
            {RADII.map((r) => (
              <button key={r.id} className={seg(t.radius === r.id)} onClick={() => set({ radius: r.id })}>
                {r.name}
              </button>
            ))}
          </div>

          <div className="tp-sec">
            ความเบลอ <span className="tp-val">{t.blur}px</span>
          </div>
          <input className="tp-range" type="range" min={0} max={40} value={t.blur} onChange={(e) => set({ blur: Number(e.target.value) })} />

          <div className="tp-sec">ฟอนต์</div>
          <div className="tp-grid2">
            {FONTS.map((f) => (
              <button key={f.id} className={seg(t.font === f.id)} onClick={() => set({ font: f.id })}>
                {f.name}
              </button>
            ))}
          </div>

          <div className="tp-sec">
            ขนาดตัวอักษร <span className="tp-val">{Math.round(t.scale * 100)}%</span>
          </div>
          <input className="tp-range" type="range" min={90} max={120} step={5} value={Math.round(t.scale * 100)} onChange={(e) => set({ scale: Number(e.target.value) / 100 })} />

          <label className="tp-check">
            <input type="checkbox" checked={t.motion} onChange={(e) => set({ motion: e.target.checked })} />
            พื้นหลังเคลื่อนไหว
          </label>

          <button className="tp-reset" onClick={() => set(DEFAULT_THEME)}>
            คืนค่าเริ่มต้น
          </button>
        </div>
      )}
      <button className="tp-fab glass" onClick={() => setOpen((v) => !v)} aria-label="ตั้งค่าหน้าตาแอป" aria-expanded={open} title="หน้าตาแอป">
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
