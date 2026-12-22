'use client';
import { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Camera, Upload, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

/** ย่อรูปจากกล้องมือถือก่อนส่ง (ลดเวลา + เลี่ยงขีดจำกัดขนาด body) PDF ส่งตามเดิม */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 1_500_000) return file;
  const bmp = await createImageBitmap(file); const s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = bmp.width * s; c.height = bmp.height * s;
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), 'image/jpeg', 0.85));
  return new File([blob], 'scan.jpg', { type: 'image/jpeg' });
}

/** เปิด PDF ในเบราว์เซอร์ (รองรับรหัสผ่าน) แล้วแปลงหน้าแรก (สูงสุด 2 หน้า) เป็นรูป JPEG — รหัสผ่านไม่ถูกส่งไปเซิร์ฟเวอร์ */
async function pdfToImage(file: File, password?: string): Promise<File> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password }).promise;
  const n = Math.min(doc.numPages, 2), pages: HTMLCanvasElement[] = [];
  for (let i = 1; i <= n; i++) {
    const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), sc = Math.min(2.5, 1400 / v1.width), vp = pg.getViewport({ scale: sc });
    const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    await pg.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise; pages.push(c);
  }
  const out = document.createElement('canvas'); out.width = Math.max(...pages.map((c) => c.width)); out.height = pages.reduce((h, c) => h + c.height, 0);
  const ctx = out.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height);
  let y = 0; pages.forEach((c) => { ctx.drawImage(c, 0, y); y += c.height; });
  const blob: Blob = await new Promise((ok) => out.toBlob((b) => ok(b!), 'image/jpeg', 0.85));
  return new File([blob], 'scan.jpg', { type: 'image/jpeg' });
}

export default function ScanButton({ mode, label, onResult }: { mode: 'invoice' | 'partner'; label: string; onResult: (data: any, warnings: string[], file: File) => void }) {
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [over, setOver] = useState(false);
  const [lock, setLock] = useState<File | null>(null), [pw, setPw] = useState('');

  async function run(f?: File | null, password?: string) {
    if (!f) return; setBusy(true); setMsg('');
    try {
      let up = f;
      if (f.type === 'application/pdf') {
        try { up = await pdfToImage(f, password); setLock(null); setPw(''); }
        catch (e: any) {
          if (e?.name === 'PasswordException') { setLock(f); setMsg(e.code === 2 ? 'รหัสผ่านไม่ถูกต้อง ลองใหม่อีกครั้ง' : ''); setBusy(false); return; }
          up = f; /* เปิดด้วย pdf.js ไม่ได้ ส่งไฟล์เดิมให้ AI */
        }
      }
      up = await shrink(up);
      const fd = new FormData(); fd.append('mode', mode); fd.append('file', up);
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch('/api/ocr', { method: 'POST', body: fd, headers: { Authorization: `Bearer ${session?.access_token}` } });
      const raw = await r.text(); let j: any; try { j = JSON.parse(raw); } catch { throw new Error(r.status === 504 || /timed? ?out|error occurred/i.test(raw) ? 'เซิร์ฟเวอร์หมดเวลา ลองใหม่อีกครั้ง' : `เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ (${r.status})`); }
      if (!r.ok) throw new Error(j.error || 'สแกนไม่สำเร็จ');
      onResult(j.data, j.warnings || [], f.size <= 10 * 1024 * 1024 ? f : up);
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); run(e.dataTransfer.files[0]); }}
      className="scanbox" data-over={over ? '1' : undefined}>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={pick} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { run(e.target.files?.[0]); e.target.value = ''; }} />
      <b>{label}</b>
      <button type="button" disabled={busy} onClick={() => cam.current?.click()} className="btn btn-pri btn-sm"><Camera size={16} />ถ่ายรูป</button>
      <button type="button" disabled={busy} onClick={() => pick.current?.click()} className="btn btn-sm"><Upload size={16} />อัปโหลด / ลากไฟล์วาง</button>
      {busy && <span className="flex items-center gap-1 warn"><Loader2 size={16} className="animate-spin" />AI กำลังอ่านเอกสาร...</span>}
      {lock && <form className="w-full flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(lock, pw); }}>
        <Lock size={16} className="warn" /><span className="warn">ไฟล์ {lock.name} มีรหัสผ่าน (ใช้เปิดในเครื่องนี้เท่านั้น ไม่ส่งไปเซิร์ฟเวอร์)</span>
        <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="รหัสผ่านไฟล์ PDF" className="fld" />
        <button disabled={busy || !pw} className="btn btn-pri btn-sm">เปิดไฟล์และสแกน</button>
        <button type="button" onClick={() => { setLock(null); setPw(''); setMsg(''); }} className="btn btn-sm">ยกเลิก</button></form>}
      {msg && <span className="err">{msg}</span>}
    </div>
  );
}
