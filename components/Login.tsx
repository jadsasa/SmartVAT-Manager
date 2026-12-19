'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    setBusy(false);
  }
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={submit} className="glass p-6 w-full max-w-sm space-y-3">
        <h1 className="text-xl font-bold">Smart VAT Manager</h1>
        <p className="text-sm muted">เจเจ แอนด์ เอ็ม อินเตอร์เนชั่นแนล — เข้าสู่ระบบ</p>
        <input className="fld w-full" type="email" placeholder="อีเมล" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="fld w-full" type="password" placeholder="รหัสผ่าน" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err && <p className="text-sm err">{err}</p>}
        <button disabled={busy} className="btn btn-pri w-full">{busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
      </form>
    </main>
  );
}
