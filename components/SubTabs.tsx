'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sectionOf } from '@/components/Nav';

/** แท็บย่อยของเมนูหลัก เช่น งานขาย → ใบกำกับ / ใบลดเพิ่มหนี้ / ภาษีขาย */
export default function SubTabs() {
  const path = usePathname() || '/';
  const tabs = sectionOf(path)?.tabs;
  if (!tabs) return null;
  return (
    <div className="subtabs print:hidden" role="navigation" aria-label="เมนูย่อย">
      {tabs.map((t) => <Link key={t.href} href={t.href} className={path === t.href ? 'on' : ''} aria-current={path === t.href ? 'page' : undefined}>{t.label}</Link>)}
    </div>
  );
}
