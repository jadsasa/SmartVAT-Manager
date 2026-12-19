'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useLock(tm: string) {
  const [locked, setLocked] = useState(false);
  const reload = useCallback(async () => {
    const { data } = await supabase.from('month_locks').select('tax_month').eq('tax_month', tm).maybeSingle();
    setLocked(!!data);
  }, [tm]);
  useEffect(() => { reload(); }, [reload]);
  return { locked, reload };
}
