'use client';
import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import Login from '@/components/Login';
import Nav from '@/components/Nav';
import SubTabs from '@/components/SubTabs';

export default function AppShell({ title, sub, actions, children }: { title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const [s, setS] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setS(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, x) => setS(x));
    return () => data.subscription.unsubscribe();
  }, []);
  if (s === undefined) return null;
  if (!s) return <Login />;
  return (
    <>
      <Nav />
      <main className="shell">
        <header className="shell-head print:hidden">
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            {sub && <p className="text-sm muted mt-1">{sub}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <span className="text-xs muted hidden md:inline">{s.user.email}</span>
            <button onClick={() => supabase.auth.signOut()} title="ออกจากระบบ" aria-label="ออกจากระบบ" className="btn btn-icon"><LogOut size={16} /></button>
          </div>
        </header>
        <SubTabs />
        {children}
      </main>
    </>
  );
}
