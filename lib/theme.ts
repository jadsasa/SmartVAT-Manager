export type ThemeStyle = 'glass' | 'aurora' | 'clay' | 'solid' | 'brutal';
export type ThemePalette = 'default' | 'ocean' | 'forest' | 'sunset';
export type ThemeLayout = 'side' | 'rail' | 'top' | 'dock';
export type ThemeRadius = 'sharp' | 'medium' | 'round';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type ThemeFont = 'noto' | 'sarabun' | 'kanit' | 'plex';
export type Theme = {
  style: ThemeStyle;
  layout: ThemeLayout;
  accent: string;
  radius: ThemeRadius;
  blur: number;
  motion: boolean;
  mode: ThemeMode;
  palette: ThemePalette;
  font: ThemeFont;
  scale: number; // 0.9 – 1.2
};

export const THEME_KEY = 'jjm-theme';
export const DEFAULT_THEME: Theme = { style: 'glass', layout: 'side', accent: '#50d6ad', radius: 'medium', blur: 20, motion: true, mode: 'dark', palette: 'default', font: 'noto', scale: 1 };

/** ชุดสีสำเร็จรูป (ใช้กับโหมดมืด) */
export const PALETTES: Record<ThemePalette, { name: string; bg: string; panel: string; line: string; text: string; muted: string; primary: string }> = {
  default: { name: 'เดิม', bg: '#0b1018', panel: '#131b27', line: '#263449', text: '#e8edf5', muted: '#92a1b7', primary: '#50d6ad' },
  ocean: { name: 'Ocean', bg: '#06202e', panel: '#0b3047', line: '#14516f', text: '#e6f6ff', muted: '#8fb7cc', primary: '#29b6f6' },
  forest: { name: 'Forest', bg: '#0f1f16', panel: '#162b1f', line: '#25432f', text: '#e8f5e9', muted: '#9bbba5', primary: '#66bb6a' },
  sunset: { name: 'Sunset', bg: '#2a1220', panel: '#3a1a2c', line: '#5a2b3f', text: '#fff1e8', muted: '#d9a9a0', primary: '#ff8a50' },
};
const PAL_VARS = ['--bg', '--panel', '--line', '--text', '--muted', '--g-fill-strong'];

export function loadTheme(): Theme {
  try {
    const s = JSON.parse(localStorage.getItem(THEME_KEY) || '{}');
    return { ...DEFAULT_THEME, ...s };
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
  d.classList.toggle('dark', mode === 'dark');
  d.dataset.palette = t.palette;
  const pal = PALETTES[t.palette] || PALETTES.default;
  if (mode === 'dark' && t.palette !== 'default') {
    d.style.setProperty('--bg', pal.bg);
    d.style.setProperty('--panel', pal.panel);
    d.style.setProperty('--line', pal.line);
    d.style.setProperty('--text', pal.text);
    d.style.setProperty('--muted', pal.muted);
    d.style.setProperty('--g-fill-strong', pal.panel + 'd9');
  } else PAL_VARS.forEach((v) => d.style.removeProperty(v));
  d.style.setProperty('--accent', t.accent);
  d.style.setProperty('--blur', `${t.blur}px`);
  d.style.setProperty('--fs', String(t.scale));
  window.dispatchEvent(new CustomEvent('jjm-theme-applied', { detail: mode }));
}

export function saveTheme(t: Theme) {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(t));
  } catch {}
}

/** สคริปต์สั้น ๆ ใส่ใน <head> เพื่อให้ธีมขึ้นทันทีไม่กะพริบ */
export const THEME_BOOT = `try{var s=JSON.parse(localStorage.getItem('${THEME_KEY}')||'{}'),d=document.documentElement;if(s.style)d.dataset.style=s.style;if(s.layout)d.dataset.layout=s.layout;if(s.radius)d.dataset.radius=s.radius;if(s.motion===false)d.dataset.motion='off';if(s.accent)d.style.setProperty('--accent',s.accent);if(typeof s.blur==='number')d.style.setProperty('--blur',s.blur+'px');if(s.font)d.dataset.font=s.font;if(s.palette)d.dataset.palette=s.palette;if(s.scale)d.style.setProperty('--fs',s.scale);var m=s.mode||'dark';if(m==='auto')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.dataset.mode=m;if(m==='light')d.classList.remove('dark')}catch(e){}`;
