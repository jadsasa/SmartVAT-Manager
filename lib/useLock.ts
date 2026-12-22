'use client';
import { useCallback, useEffect, useState } from 'react';
import { useLatest } from '@/lib/useLatest';
import { supabase } from '@/lib/supabase';

export function useLock(tm: string) {
  const [lockedTm, setLockedTm] = useState(''); // เดือนที่รู้แน่ว่าล็อกอยู่
  const locked = lockedTm === tm;
  const begin = useLatest();
  const reload = useCallback(async () => {
    const live = begin();
    const { data } = await supabase.from('month_locks').select('tax_month').eq('tax_month', tm).maybeSingle();
    if (live()) setLockedTm(data ? tm : '');
  }, [tm, begin]);
  useEffect(() => { reload(); }, [reload]);
  /** ล็อก/ปลดล็อกเดือน คืนข้อความผิดพลาด (ว่าง = สำเร็จ) */
  const setLock = useCallback(async (on: boolean) => {
    const { error } = on ? await supabase.from('month_locks').insert({ tax_month: tm }) : await supabase.from('month_locks').delete().eq('tax_month', tm);
    await reload();
    return error?.message || '';
  }, [tm, reload]);
  return { locked, reload, setLock };
}
