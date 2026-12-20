export type ThemeStyle = 'glass' | 'aurora' | 'clay' | 'solid' | 'brutal';
export type ThemeLayout = 'side' | 'rail' | 'top' | 'dock';
export type ThemeRadius = 'sharp' | 'medium' | 'round';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type ThemeFont = 'prompt' | 'noto' | 'sarabun' | 'kanit' | 'plex' | 'mitr' | 'pridi' | 'niramit' | 'k2d' | 'krub' | 'athiti' | 'bai' | 'chakra' | 'mali' | 'maitree' | 'itim' | 'sriracha';
export type Theme = {
  v: number;
  preset: string; // 'system' | 'custom' | preset id
  accent: string; // สีหลัก
  secondary: string; // สีรอง
  mode: ThemeMode;
  style: ThemeStyle;
  layout: ThemeLayout;
  radius: ThemeRadius;
  blur: number;
  motion: boolean;
  font: ThemeFont;
  fontSize: number; // 0..3
  iconSize: number; // 0..3
};

export const FONT_STACKS: Record<ThemeFont, string> = {
  prompt: '"Prompt", "Noto Sans Thai", system-ui, sans-serif',
  noto: '"Noto Sans Thai", "Noto Sans Thai", system-ui, sans-serif',
  sarabun: '"Sarabun", "Noto Sans Thai", system-ui, sans-serif',
  kanit: '"Kanit", "Noto Sans Thai", system-ui, sans-serif',
  plex: '"IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif',
  mitr: '"Mitr", "Noto Sans Thai", system-ui, sans-serif',
  pridi: '"Pridi", "Noto Sans Thai", system-ui, sans-serif',
  niramit: '"Niramit", "Noto Sans Thai", system-ui, sans-serif',
  k2d: '"K2D", "Noto Sans Thai", system-ui, sans-serif',
  krub: '"Krub", "Noto Sans Thai", system-ui, sans-serif',
  athiti: '"Athiti", "Noto Sans Thai", system-ui, sans-serif',
  bai: '"Bai Jamjuree", "Noto Sans Thai", system-ui, sans-serif',
  chakra: '"Chakra Petch", "Noto Sans Thai", system-ui, sans-serif',
  mali: '"Mali", "Noto Sans Thai", system-ui, sans-serif',
  maitree: '"Maitree", "Noto Sans Thai", system-ui, sans-serif',
  itim: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
  sriracha: '"Sriracha", "Noto Sans Thai", system-ui, sans-serif',
};
export const THEME_KEY = 'jjm-theme';
export const THEME_CSS_KEY = 'jjm-theme-css';
export const FONT_SCALE = [0.9, 1, 1.1, 1.2];
export const ICON_SCALE = [0.85, 1, 1.2, 1.4];
export const SIZE_NAMES = ['เล็ก', 'ปกติ', 'ใหญ่', 'ใหญ่มาก'];
export const DEFAULT_THEME: Theme = { v: 2, preset: 'system', accent: '#50d6ad', secondary: '#6aa7ff', mode: 'auto', style: 'glass', layout: 'side', radius: 'medium', blur: 20, motion: true, font: 'prompt', fontSize: 1, iconSize: 1 };

/** ธีมสำเร็จรูป 16 แบบ (ชื่อไม่เกิน 10 ตัวอักษร) — ชุดสีพื้นหลัง/ตัวอักษรคำนวณจากสีหลักอัตโนมัติ */
export type Preset = { id: string; name: string; mode: 'dark' | 'light'; primary: string; secondary: string };
export const PRESETS: Preset[] = [
  { id: 'mint', name: 'มิ้นต์', mode: 'dark', primary: '#50d6ad', secondary: '#6aa7ff' },
  { id: 'ocean', name: 'มหาสมุทร', mode: 'dark', primary: '#29b6f6', secondary: '#7c4dff' },
  { id: 'forest', name: 'ป่าเขียว', mode: 'dark', primary: '#66bb6a', secondary: '#ffd54f' },
  { id: 'sunset', name: 'ซันเซ็ต', mode: 'dark', primary: '#ff8a50', secondary: '#ec407a' },
  { id: 'indigo', name: 'ม่วงคราม', mode: 'dark', primary: '#8c9eff', secondary: '#ff80ab' },
  { id: 'ruby', name: 'ทับทิม', mode: 'dark', primary: '#ff5c7a', secondary: '#ffb74d' },
  { id: 'cocoa', name: 'ช็อกโกแลต', mode: 'dark', primary: '#d7a86e', secondary: '#8d6e63' },
  { id: 'night', name: 'เที่ยงคืน', mode: 'dark', primary: '#64b5f6', secondary: '#4db6ac' },
  { id: 'mintl', name: 'มิ้นต์ใส', mode: 'light', primary: '#12a37f', secondary: '#4f8cff' },
  { id: 'sky', name: 'ฟ้าใส', mode: 'light', primary: '#1e88e5', secondary: '#26c6da' },
  { id: 'peach', name: 'พีช', mode: 'light', primary: '#f4733a', secondary: '#ffb199' },
  { id: 'lavender', name: 'ลาเวนเดอร์', mode: 'light', primary: '#7e57c2', secondary: '#f06292' },
  { id: 'lime', name: 'มะนาว', mode: 'light', primary: '#7cb342', secondary: '#fbc02d' },
  { id: 'rose', name: 'กุหลาบ', mode: 'light', primary: '#e91e63', secondary: '#ff8a65' },
  { id: 'sand', name: 'ทราย', mode: 'light', primary: '#b8860b', secondary: '#8d6e63' },
  { id: 'cloud', name: 'เมฆ', mode: 'light', primary: '#546e7a', secondary: '#42a5f5' },
];

/* ---------- เครื่องมือสี ---------- */
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
function hexToRgb(h: string): [number, number, number] {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [80, 214, 173];
}
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToHex(h: number, s: number, l: number) {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
function lum(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** ปรับความสว่างของสี fg จนตัดกับ bg ได้อย่างน้อย min (ไปทางสว่างหรือมืดตามพื้นหลัง) */
function ensure(fg: string, bg: string, min: number) {
  if (contrast(fg, bg) >= min) return fg;
  const [h, s, l0] = rgbToHsl(...hexToRgb(fg));
  const up = lum(bg) < 0.4;
  let l = l0;
  for (let i = 0; i < 60 && contrast(hslToHex(h, s, l), bg) < min; i++) l = clamp(l + (up ? 0.015 : -0.015), 0, 1);
  const out = hslToHex(h, s, l);
  return contrast(out, bg) >= min ? out : up ? '#ffffff' : '#000000';
}
export function normHex(v: string, fallback: string) {
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;
}

/** สร้างชุดสีทั้งหมดจากสีหลัก/สีรอง + โหมด และปรับ contrast ให้อ่านง่าย (WCAG AA) */
export function derive(primary: string, secondary: string, mode: 'dark' | 'light'): Record<string, string> {
  const [h, s0] = rgbToHsl(...hexToRgb(primary));
  const sat = clamp(s0 * 0.55, 0.1, 0.42);
  const dark = mode === 'dark';
  const bg = dark ? hslToHex(h, sat, 0.07) : hslToHex(h, sat, 0.95);
  const panel = dark ? hslToHex(h, sat, 0.11) : '#ffffff';
  const panel2 = dark ? hslToHex(h, sat, 0.15) : hslToHex(h, sat, 0.97);
  const line = dark ? hslToHex(h, sat * 0.8, 0.25) : hslToHex(h, sat * 0.8, 0.86);
  const text = ensure(dark ? hslToHex(h, 0.25, 0.94) : hslToHex(h, 0.4, 0.14), bg, 7);
  const muted = ensure(dark ? hslToHex(h, 0.15, 0.68) : hslToHex(h, 0.18, 0.38), dark ? panel : bg, 4.5);
  const accent = ensure(primary, dark ? panel : bg, 3);
  const onAccent = contrast('#ffffff', accent) >= contrast('#0b1220', accent) ? '#ffffff' : '#0b1220';
  const v: Record<string, string> = {
    '--bg': bg, '--panel': panel, '--panel2': panel2, '--line': line, '--text': text, '--muted': muted,
    '--accent': accent, '--secondary': secondary, '--on-accent': onAccent,
    '--g-blob2': `color-mix(in srgb, ${secondary} ${dark ? 50 : 38}%, transparent)`,
  };
  if (dark) v['--g-fill-strong'] = panel + 'd9';
  return v;
}
const MANAGED = ['--bg', '--panel', '--panel2', '--line', '--text', '--muted', '--accent', '--secondary', '--on-accent', '--g-blob2', '--g-fill-strong'];

export function loadTheme(): Theme {
  try {
    const s = JSON.parse(localStorage.getItem(THEME_KEY) || '{}');
    const t: Theme = { ...DEFAULT_THEME, ...s };
    if (s.v !== 2) {
      // ย้ายค่าจากเวอร์ชันเก่า: ใช้ Prompt เป็นฟอนต์เริ่มต้น และแปลงขนาดตัวอักษรเดิม
      t.font = 'prompt';
      t.preset = s.accent && s.accent !== DEFAULT_THEME.accent ? 'custom' : 'system';
      if (typeof s.scale === 'number') t.fontSize = FONT_SCALE.reduce((b, x, i) => (Math.abs(x - s.scale) < Math.abs(FONT_SCALE[b] - s.scale) ? i : b), 1);
      if (s.mode === 'auto' && t.preset === 'custom') t.mode = 'dark';
      t.v = 2;
    }
    t.accent = normHex(t.accent, DEFAULT_THEME.accent);
    t.secondary = normHex(t.secondary, DEFAULT_THEME.secondary);
    return t;
  } catch {
    return DEFAULT_THEME;
  }
}

export function resolveMode(m: ThemeMode): 'dark' | 'light' {
  if (m !== 'auto') return m;
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(t: Theme) {
  const d = document.documentElement;
  const mode = resolveMode(t.mode);
  d.dataset.style = t.style;
  d.dataset.layout = t.layout;
  d.dataset.radius = t.radius;
  d.dataset.motion = t.motion ? 'on' : 'off';
  d.dataset.mode = mode;
  d.dataset.font = t.font;
  d.style.setProperty('--ff', FONT_STACKS[t.font] || FONT_STACKS.prompt);
  d.dataset.palette = t.preset === 'system' ? 'default' : 'custom';
  d.classList.toggle('dark', mode === 'dark');
  MANAGED.forEach((k) => d.style.removeProperty(k));
  // "ตามระบบ" ใช้สีมาตรฐานของแอป สลับสว่าง/มืดตามเครื่อง; อย่างอื่นคำนวณชุดสีเอง
  const css = t.preset === 'system' ? { '--accent': t.accent, '--secondary': t.secondary } : derive(t.accent, t.secondary, mode);
  Object.entries(css).forEach(([k, v]) => d.style.setProperty(k, v));
  d.style.setProperty('--blur', `${t.blur}px`);
  d.style.setProperty('--fs', String(FONT_SCALE[t.fontSize] ?? 1));
  d.style.setProperty('--is', String(ICON_SCALE[t.iconSize] ?? 1));
  try {
    localStorage.setItem(THEME_CSS_KEY, JSON.stringify(css));
  } catch {}
  window.dispatchEvent(new CustomEvent('jjm-theme-applied', { detail: mode }));
}

export function saveTheme(t: Theme) {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(t));
  } catch {}
}

/** สคริปต์สั้น ๆ ใส่ใน <head> เพื่อให้ธีมขึ้นทันทีก่อน render ไม่กะพริบ */
export const THEME_BOOT = `try{var s=JSON.parse(localStorage.getItem('${THEME_KEY}')||'{}'),d=document.documentElement;if(s.v===2){if(s.style)d.dataset.style=s.style;if(s.layout)d.dataset.layout=s.layout;if(s.radius)d.dataset.radius=s.radius;if(s.motion===false)d.dataset.motion='off';if(typeof s.blur==='number')d.style.setProperty('--blur',s.blur+'px');if(s.font){d.dataset.font=s.font;var FS=${JSON.stringify(FONT_STACKS)};if(FS[s.font])d.style.setProperty('--ff',FS[s.font])}d.dataset.palette=s.preset==='system'?'default':'custom';var F=${JSON.stringify(FONT_SCALE)},I=${JSON.stringify(ICON_SCALE)};d.style.setProperty('--fs',F[s.fontSize]||1);d.style.setProperty('--is',I[s.iconSize]||1);var c=JSON.parse(localStorage.getItem('${THEME_CSS_KEY}')||'{}');for(var k in c)d.style.setProperty(k,c[k]);var m=s.mode||'auto';if(m==='auto')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.dataset.mode=m;if(m==='light')d.classList.remove('dark')}}catch(e){}`;
