'use client';
import { useCallback, useRef } from 'react';

/**
 * กันคำตอบเก่ามาช้าแล้วเขียนทับของใหม่ (เช่นสลับเดือนเร็ว ๆ)
 * const live = begin(); ...await...; if (!live()) return;
 */
export function useLatest() {
  const n = useRef(0);
  return useCallback(() => { const me = ++n.current; return () => me === n.current; }, []);
}
