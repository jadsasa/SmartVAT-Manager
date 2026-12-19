'use client';
import { usePathname, useRouter } from 'next/navigation';
import { ICONS } from '@/lib/icons';

export const NAV_ITEMS: { key: string; label: string; href: string }[] = [
  { key: 'dash', label: 'ภาพรวม', href: '/' },
  { key: 'purchase', label: 'ภาษีซื้อ', href: '/purchase' },
  { key: 'sales', label: 'ภาษีขาย', href: '/sales' },
  { key: 'invoices', label: 'ออกใบกำกับ', href: '/invoices' },
  { key: 'credit', label: 'ใบลด/เพิ่มหนี้', href: '/credit-notes' },
  { key: 'report', label: 'รายงานภาษี', href: '/report' },
  { key: 'vat30', label: 'สรุป ภ.พ.30', href: '/vat30' },
  { key: 'customers', label: 'ลูกค้า', href: '/customers' },
  { key: 'suppliers', label: 'Supplier', href: '/suppliers' },
  { key: 'export', label: 'ส่งออก/สำรอง', href: '/export' },
  { key: 'audit', label: 'ประวัติแก้ไข', href: '/audit' },
];

export default function Nav() {
  const router = useRouter();
  const path = usePathname() || '/';
  const active = NAV_ITEMS.filter((i) => (i.href === '/' ? path === '/' : path === i.href || path.startsWith(i.href + '/'))).sort((a, b) => b.href.length - a.href.length)[0]?.key;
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
