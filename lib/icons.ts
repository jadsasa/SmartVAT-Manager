export const ICONS: Record<string, string> = {
  dash: `<path d="M5 15 16 5l11 10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="#ffd166"/>
    <path d="M3.5 15.5 16 4.5l12.5 11" fill="#ff9f68"/>
    <circle cx="12.5" cy="19" r="1.3" fill="#23324a" stroke="none"/><circle cx="19.5" cy="19" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M13 22.6q3 3 6 0" fill="none"/>`,
  purchase: `<path d="M11.5 11V9a4.5 4.5 0 0 1 9 0v2" fill="none"/>
    <path d="M6 11h20l-1.5 15a2 2 0 0 1-2 1.8h-13a2 2 0 0 1-2-1.8z" fill="#7bdff2"/>
    <circle cx="12.5" cy="17.5" r="1.3" fill="#23324a" stroke="none"/><circle cx="19.5" cy="17.5" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M13 21.5q3 3 6 0" fill="none"/>`,
  sales: `<circle cx="16" cy="16" r="11.5" fill="#ffd166"/>
    <circle cx="16" cy="16" r="7.6" fill="none" opacity=".3"/>
    <path d="M9 11.2a9 9 0 0 1 5-3.2" fill="none" stroke="#fff"/>
    <circle cx="12.7" cy="14.6" r="1.3" fill="#23324a" stroke="none"/><circle cx="19.3" cy="14.6" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M12.8 18.6q3.2 3.4 6.4 0" fill="none"/>`,
  report: `<path d="M8 4h11l6 6v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#b8f2c9"/>
    <path d="M19 4v6h6" fill="#8fe0a8"/>
    <circle cx="12.5" cy="17" r="1.3" fill="#23324a" stroke="none"/><circle cx="18.5" cy="17" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M13 21q2.5 2.6 5 0" fill="none"/>`,
  invoices: `<path d="M7 4h18v24l-3-2-3 2-3-2-3 2-3-2-3 2z" fill="#ffc8dd"/>
    <circle cx="12.7" cy="11.5" r="1.3" fill="#23324a" stroke="none"/><circle cx="19.3" cy="11.5" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M13 15q3 3 6 0" fill="none"/><path d="M11 21h10" fill="none"/>`,
  export: `<path d="M5 13h22v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="#cdb4ff"/>
    <path d="M3.5 13 6 8h20l2.5 5z" fill="#e2d4ff"/>
    <path d="M16 2.5v8M12.5 7.5 16 11l3.5-3.5" fill="none"/>
    <circle cx="12.5" cy="19.5" r="1.3" fill="#23324a" stroke="none"/><circle cx="19.5" cy="19.5" r="1.3" fill="#23324a" stroke="none"/>
    <path d="M13 23q3 3 6 0" fill="none"/>`,
  customers: `<path d="M5 28.5c0-6 5-9.5 11-9.5s11 3.5 11 9.5z" fill="#ffadad"/>
    <circle cx="16" cy="11" r="6.5" fill="#ffcfd2"/>
    <circle cx="13.6" cy="10.6" r="1.1" fill="#23324a" stroke="none"/><circle cx="18.4" cy="10.6" r="1.1" fill="#23324a" stroke="none"/>
    <path d="M13.8 13.6q2.2 2.1 4.4 0" fill="none"/>`,
  suppliers: `<rect x="2" y="8" width="17" height="14" rx="2.5" fill="#a0c4ff"/>
    <path d="M19 12.5h5.5l4.5 5v4.5H19z" fill="#c4d9ff"/>
    <circle cx="8" cy="13.8" r="1.2" fill="#23324a" stroke="none"/><circle cx="13.2" cy="13.8" r="1.2" fill="#23324a" stroke="none"/>
    <path d="M8.4 17.2q2.1 2.2 4.2 0" fill="none"/>
    <circle cx="8.5" cy="24" r="3.2" fill="#fff"/><circle cx="23.5" cy="24" r="3.2" fill="#fff"/>`,
};


ICONS.credit = `<path d="M6 5h20v22H6z" fill="#ffd6a5"/><path d="M11 12h10M11 17h6" fill="none"/>
    <circle cx="23" cy="23" r="6" fill="#ff9aa2"/><path d="M20 23h6" fill="none"/>`;
ICONS.vat30 = `<rect x="5" y="4" width="22" height="24" rx="3" fill="#caffbf"/><path d="M9 10h14M9 15h14M9 20h8" fill="none"/>
    <circle cx="22" cy="22" r="3.2" fill="#fdffb6"/>`;
ICONS.audit = `<circle cx="14" cy="14" r="8.5" fill="#bde0fe"/><path d="M20.5 20.5 27 27" fill="none"/>
    <circle cx="11.7" cy="13" r="1.1" fill="#23324a" stroke="none"/><circle cx="16.3" cy="13" r="1.1" fill="#23324a" stroke="none"/><path d="M11.8 16.4q2.2 2 4.4 0" fill="none"/>`;
ICONS.settings = `<path d="M16 3.5l2.2 3.4 3.9-1 .9 3.9 3.9.9-1 3.9 3.1 2.2-3.1 2.2 1 3.9-3.9.9-.9 3.9-3.9-1L16 28.5l-2.2-3.4-3.9 1-.9-3.9-3.9-.9 1-3.9L3 16.8l3.1-2.2-1-3.9 3.9-.9.9-3.9 3.9 1z" fill="#cbd5e1"/><circle cx="16" cy="16.5" r="6" fill="#fff"/>
    <circle cx="13.9" cy="15.6" r="1.1" fill="#23324a" stroke="none"/><circle cx="18.1" cy="15.6" r="1.1" fill="#23324a" stroke="none"/><path d="M13.9 18.4q2.1 2 4.2 0" fill="none"/>`;
