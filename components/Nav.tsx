'use client';
import { usePathname, useRouter } from 'next/navigation';
import { ICONS } from '@/lib/icons';

type Tab = { label: string; href: string };
export const NAV_ITEMS: { key: string; label: string; href: string; tabs?: Tab[] }[] = [
  { key: 'dash', label: 'ภาพรวม', href: '/' },
  { key: 'purchase', label: 'ภาษีซื้อ', href: '/purchase' },
  { key: 'invoices', label: 'งานขาย', href: '/invoices', tabs: [{ label: 'ใบกำกับภาษี', href: '/invoices' }, { label: 'ใบลด/เพิ่มหนี้', href: '/credit-notes' }, { label: 'ภาษีขาย', href: '/sales' }] },
  { key: 'vat30', label: 'ปิดเดือน', href: '/close', tabs: [{ label: 'เช็กลิสต์', href: '/close' }, { label: 'รายงานภาษี', href: '/report' }, { label: 'สรุป ภ.พ.30', href: '/vat30' }] },
  { key: 'customers', label: 'คู่ค้า', href: '/partners' },
  { key: 'settings', label: 'ตั้งค่า', href: '/settings', tabs: [{ label: 'ธีม', href: '/settings' }, { label: 'สำรองข้อมูล', href: '/export' }, { label: 'ประวัติแก้ไข', href: '/audit' }] },
];
/** เมนูหลักที่หน้านี้สังกัดอยู่ */
export const sectionOf = (path: string) => NAV_ITEMS.find((i) => i.href === path || i.tabs?.some((t) => t.href === path));

export default function Nav() {
  const router = useRouter();
  const path = usePathname() || '/';
  const active = sectionOf(path)?.key;
  return (
    <nav className="vnav glass print:hidden" aria-label="เมนูหลัก">
      <div className="vbrand">
        <span className="vtile">
          <svg className="vnav-ico" viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g>${ICONS.sales}</g>` }} />
        </span>
        JJM Smart VAT
      </div>
      {NAV_ITEMS.map(({ key, label, href }) => (
        <button key={key} title={label} aria-current={active === key ? 'page' : undefined} onClick={() => router.push(href)} className={`vitem${active === key ? ' on' : ''}`}>
          <svg className="vnav-ico" viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<g>${ICONS[key]}</g>` }} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
