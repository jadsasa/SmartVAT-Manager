'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { addressWithBranch, companyFullName, invoiceFileName } from '@/lib/format';
import { buildPage, SHEET_CSS, SHEET_PAGES, SheetData, splitAddr } from '@/lib/invoiceSheet';

export default function PrintInvoice() {
  const [st, setSt] = useState<'load' | 'noauth' | 'none' | 'ok'>('load');
  const [d, setD] = useState<SheetData | null>(null);
  const [cur, setCur] = useState(0);
  const [scale, setScale] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // ตั้งค่าลง DOM ตรง ๆ เพื่อให้มีผลทันก่อนหน้าต่างพิมพ์เปิด
  const print = (mode: 'one' | 'all') => { root.current!.dataset.print = mode; window.print(); };
  useEffect(() => {
    const reset = () => { if (root.current) delete root.current.dataset.print; };
    window.addEventListener('afterprint', reset);
    return () => window.removeEventListener('afterprint', reset);
  }, []);

  // Chrome ใช้ชื่อหน้าเว็บเป็นชื่อไฟล์ตอนบันทึก PDF
  useEffect(() => { if (d) document.title = invoiceFileName(d.no, d.cust); }, [d]);

  useEffect(() => {
    (async () => {
      const id = new URLSearchParams(window.location.search).get('id');
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return setSt('noauth');
      if (!id) return setSt('none');
      const { data: inv } = await supabase.from('invoices').select('*, partners(branch)').eq('id', id).maybeSingle();
      if (!inv) return setSt('none');
      const { data: it } = await supabase.from('invoice_items').select('*').eq('invoice_id', id).order('sort');
      const branch = (Array.isArray(inv.partners) ? inv.partners[0] : inv.partners)?.branch;
      const [y, m, dd] = String(inv.doc_date).slice(0, 10).split('-').map(Number);
      setD({
        no: inv.inv_no, date: [y, m, dd], cust: companyFullName(inv.customer_name || ''), addr: splitAddr(addressWithBranch(inv.customer_address, branch, inv.customer_name || '')), tax: inv.customer_tax_id || '-',
        po: inv.po_no || '', contact: inv.contact || '', credit: String(inv.credit_days ?? ''), bill: inv.bill_note || '', cheque: inv.pay_method || '', void: inv.status === 'void',
        items: (it || []).map((x: any) => ({ lines: String(x.description).split('\n'), qty: +x.qty, unit: x.unit || '', price: +x.unit_price })),
      });
      setSt('ok');
    })();
  }, []);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (Math.min(stage.current?.clientWidth || 794, window.innerWidth) - 16) / 794));
    fit(); window.addEventListener('resize', fit);
    try {
      const c = document.createElement('canvas').getContext('2d')!, s = 'ทดสอบฟอนต์ Angsana';
      c.font = '20px monospace'; const a = c.measureText(s).width; c.font = '20px "Angsana New",monospace';
      if (c.measureText(s).width === a) document.documentElement.style.setProperty('--k', '.86');
    } catch {}
    return () => window.removeEventListener('resize', fit);
  }, [st]);

  // ชื่อ/ที่อยู่ลูกค้าที่ยาวเกินช่อง: ย่อเฉพาะบรรทัดนั้น (วัดจากหน้าที่เห็นอยู่ แล้วใช้ค่าเดียวกันทั้ง 5 หน้า)
  useEffect(() => {
    if (!d) return;
    let live = true;
    const fitText = () => {
      const el = root.current;
      if (!live || !el) return;
      el.querySelectorAll<HTMLElement>('.pw:not(.hide) [data-fit]').forEach((x) => {
        const name = `--fit-${x.dataset.fit}`, cs = getComputedStyle(x), g = document.createRange();
        el.style.removeProperty(name);
        g.selectNodeContents(x);
        const zoom = x.getBoundingClientRect().width / x.offsetWidth || 1;
        const need = g.getBoundingClientRect().width / zoom, room = x.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        if (need > room) el.style.setProperty(name, String(Math.max(0.6, (room / need) * 0.99)));
      });
    };
    fitText();
    document.fonts?.ready.then(fitText);
    return () => { live = false; };
  }, [d]);

  if (st === 'load') return <p style={{ padding: 24 }}>กำลังโหลด…</p>;
  if (st === 'noauth') return <p style={{ padding: 24 }}>กรุณาเข้าสู่ระบบก่อน แล้วเปิดลิงก์นี้อีกครั้ง</p>;
  if (st === 'none' || !d) return <p style={{ padding: 24 }}>ไม่พบใบกำกับภาษี</p>;

  return (
    <div ref={root} className="sheet-root" style={{ background: '#e9ecef', minHeight: '100vh', color: '#1f2933' }}>
      <style>{SHEET_CSS}</style>
      <div className="sheet-bar" style={{ position: 'sticky', top: 0, zIndex: 5, background: '#fff', borderBottom: '1px solid #cbd2d9', padding: '8px 10px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {SHEET_PAGES.map((p, i) => (
          <button key={p.tab} onClick={() => setCur(i)} style={{ padding: '6px 10px', border: '1px solid #cbd2d9', borderRadius: 6, background: cur === i ? '#1d4ed8' : 'transparent', color: cur === i ? '#fff' : '#1f2933', cursor: 'pointer' }}>{i + 1}. {p.tab}</button>
        ))}
        <span style={{ flex: 1 }} />
        <button onClick={() => print('one')} style={{ padding: '6px 14px', border: '1px solid #1d4ed8', borderRadius: 6, background: '#fff', color: '#1d4ed8', cursor: 'pointer', fontWeight: 700 }}>พิมพ์หน้านี้</button>
        <button onClick={() => print('all')} style={{ padding: '6px 14px', border: '1px solid #1d4ed8', borderRadius: 6, background: '#1d4ed8', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>พิมพ์ทั้งชุด 5 หน้า</button>
      </div>
      {d.void && <div className="sheet-note" style={{ background: '#fde8e8', color: '#b91c1c', padding: '8px 12px', fontWeight: 700, textAlign: 'center' }}>ใบนี้ยกเลิกแล้ว ทุกหน้าจะพิมพ์คำว่า “ยกเลิก” ทับไว้</div>}
      <div ref={stage} className="sheet-stage" style={{ padding: '8px 0 30px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        {SHEET_PAGES.map((p, i) => (
          <div key={p.tab} className={`pw ${i === cur ? '' : 'hide'}`} style={{ width: 794 * scale, height: 1123 * scale }}
            dangerouslySetInnerHTML={{ __html: buildPage(d, p).replace('<div class="pw">', '').replace(/<\/div>$/, '').replace('<div class="pg">', `<div class="pg" style="transform:scale(${scale})">`) }} />
        ))}
      </div>
    </div>
  );
}
