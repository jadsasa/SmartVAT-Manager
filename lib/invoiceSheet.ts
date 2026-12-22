import { bahtText } from './bahtText';
import { COMPANY } from './vat';
import { money } from './format';

export type SheetData = {
  no: string; date: [number, number, number]; cust: string; addr: string[]; tax: string; po: string; contact: string;
  credit: string; bill: string; cheque: string; void?: boolean;
  items: { lines: string[]; qty: number; unit: string; price: number }[];
};
export const SHEET_PAGES = [
  { tab: 'ต้นฉบับใบกำกับภาษี', title: 'ต้นฉบับใบกำกับภาษี/ใบส่งสินค้า/ใบแจ้งหนี้', k: 'inv', bill: false },
  { tab: 'ใบแจ้งหนี้', title: 'สำเนาใบส่งสินค้า/ใบแจ้งหนี้', k: 'inv', bill: true },
  { tab: 'สำเนาใบกำกับภาษี', title: 'สำเนาใบกำกับภาษี', k: 'inv', bill: true },
  { tab: 'ต้นฉบับใบเสร็จ', title: 'ต้นฉบับใบเสร็จรับเงิน', k: 'rc', bill: false },
  { tab: 'สำเนาใบเสร็จ', title: 'สำเนาใบเสร็จรับเงิน', k: 'rc', bill: false },
] as const;

export function splitAddr(a: string): string[] {
  a = (a || '').replace(/\s+/g, ' ').trim();
  if (!a) return ['', ''];
  const m = a.slice(10).search(/\s(ตำบล|แขวง|ต\.)/);
  if (m >= 0) return [a.slice(0, m + 10), a.slice(m + 11)];
  if (a.length <= 62) return [a, ''];
  const cut = a.lastIndexOf(' ', 62);
  return cut > 20 ? [a.slice(0, cut), a.slice(cut + 1)] : [a.slice(0, 62), a.slice(62)];
}

export const MAX_LINES = 15, HARD_LINES = 30;
export const countLines = (items: string[][]) => items.reduce((s, l) => s + l.length, 0);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const bd = (d: [number, number, number]) => `${String(d[2]).padStart(2, '0')}/${String(d[1]).padStart(2, '0')}/${d[0] + 543}`;
const W = [6.7, .4, 25.1, 4.4, 14.1, .7, 10, 5.1, 6, 5.4, 7.1, 13.1];
const S = 190 / W.reduce((a, b) => a + b, 0);
const H = [25.5, 20.1, 20.1, 20.1, 12.75, 21.75, 21, 21, 21, 4.5, 21, 14.25, 2.25, ...Array(15).fill(20.1), 21, 21, 21.75, 5.25, 13.5, 23.25, 23.25, 20.25, 21, 11.25, 21, 9.75, 21, 15];
const PT = 0.3528, M = 10;
const X = [M], Y = [M];
W.forEach((w) => X.push(X[X.length - 1] + w * S));
H.forEach((h) => Y.push(Y[Y.length - 1] + h * PT));
const mm = (v: number) => v.toFixed(2) + 'mm';

export function buildPage(D: SheetData, P: { title: string; k: string; bill: boolean }): string {
  let h = '';
  const f = (pt: number) => `font-size:calc(var(--k,1)*${pt}pt)`;
  const t = (r: number, c1: number, c2: number, s: string, o: any = {}) => {
    const pd = o.p ?? (r >= 5 && r <= 30 ? 1.8 : 0), pl = o.dx ?? pd;
    // o.fit = บรรทัดที่หน้าเว็บจะย่อให้พอดีช่องได้ ผ่านตัวแปร --fit-<ชื่อ>
    h += `<div class="a ${o.al || ''} ${o.b ? 'b' : ''}"${o.fit ? ` data-fit="${o.fit}"` : ''} style="left:${mm(X[c1])};top:${mm(Y[r] + (o.dy || 0))};width:${mm(o.w ?? X[c2 + 1] - X[c1])};height:${mm(o.h ?? Y[(o.r2 ?? r) + 1] - Y[r])};padding:0 ${mm(pd)} 0 ${mm(pl)};${o.fit ? `font-size:calc(var(--k,1)*var(--fit-${o.fit},1)*${o.s || 14}pt)` : f(o.s || 14)}">${esc(s)}</div>`;
  };
  const box = (r1: number, r2: number, c1: number, c2: number, o = '') => { h += `<div class="bx" style="left:${mm(X[c1])};top:${mm(Y[r1])};width:${mm(X[c2 + 1] - X[c1])};height:${mm(Y[r2 + 1] - Y[r1])};${o}"></div>`; };
  const vl = (c: number, r1: number, r2: number) => { h += `<div class="vl" style="left:${mm(X[c])};top:${mm(Y[r1])};height:${mm(Y[r2 + 1] - Y[r1])}"></div>`; };
  const hl = (y: number, c1: number, c2: number, cl = 'ln') => { h += `<div class="${cl}" style="left:${mm(X[c1])};top:${mm(y)};width:${mm(X[c2 + 1] - X[c1])}"></div>`; };
  const CO = COMPANY.name;
  t(0, 0, 6, CO, { s: 22, fit: 'co', w: 98.3 }); // เครื่องที่ไม่มีฟอนต์ Angsana จะย่อ ไม่ทับหัวเอกสารด้านขวา
  t(0, 6, 11, P.title, { s: 18, al: 'r', b: 1, fit: 'title' });
  t(1, 10, 11, 'เอกสารออกเป็นชุด', { s: 11, al: 'r' });
  t(1, 0, 11, 'สำนักงานใหญ่ 82/33 หมู่บ้านมาริสา ซอยสุเหร่าคลองหนึ่ง 5 แขวงบางชัน', { s: 13 });
  t(2, 0, 11, 'เขตคลองสามวา กรุงเทพฯ  10510', { s: 13 });
  t(3, 0, 11, 'เลขประจำตัวผู้เสียภาษี  ' + COMPANY.taxId, { s: 13 });
  t(2, 10, 10, 'เลขที่'); t(2, 11, 11, D.no); t(3, 10, 10, 'วันที่ '); t(3, 11, 11, bd(D.date));
  box(5, 8, 0, 5); box(5, 8, 6, 11);
  t(5, 0, 1, 'ลูกค้า', { dx: 2 }); t(5, 2, 5, D.cust, { fit: 'cust' }); t(6, 0, 1, 'ที่อยู่', { dx: 2 }); t(6, 2, 5, D.addr[0], { fit: 'a1' }); t(7, 2, 5, D.addr[1] || '', { fit: 'a2' }); t(8, 2, 5, 'เลขประจำตัวผู้เสียภาษี ' + D.tax);
  t(5, 6, 6, 'ใบสั่งซื้อ', { s: 12, dx: 2 }); t(5, 7, 9, D.po, { s: 13 }); t(5, 10, 10, 'วางบิล', { s: 12 }); t(5, 11, 11, D.bill, { s: 11 });
  t(6, 6, 6, 'ผู้ติดต่อ', { s: 12, dx: 2 }); t(6, 7, 9, D.contact, { s: 13 }); t(6, 10, 10, 'รับเช็ค', { s: 12 }); t(6, 11, 11, D.cheque);
  t(7, 6, 6, 'เครดิต', { s: 12, dx: 2 });
  const days = parseInt(D.credit, 10);
  if (!isNaN(days)) {
    t(7, 7, 7, String(days), { al: 'r' }); t(7, 8, 8, ' วัน');
    const due = new Date(Date.UTC(D.date[0], D.date[1] - 1, D.date[2] + days));
    t(8, 6, 6, 'ครบกำหนด', { s: 12, dx: 2 }); t(8, 7, 8, bd([due.getUTCFullYear(), due.getUTCMonth() + 1, due.getUTCDate()]));
  } else { t(7, 7, 8, D.credit, { al: 'l' }); t(8, 6, 6, 'ครบกำหนด', { s: 12, dx: 2 }); }
  box(10, 27, 0, 11);
  [1, 6, 8, 10].forEach((c) => vl(c + 1, 10, 27));
  hl(Y[12], 0, 11);
  t(10, 0, 1, 'ลำดับที่', { al: 'c', b: 1 }); t(11, 0, 1, 'No.', { al: 'c', b: 1, s: 15 });
  t(10, 2, 6, 'รายการสินค้า', { al: 'c', b: 1 }); t(11, 2, 6, 'Description', { al: 'c', b: 1, s: 15 });
  t(10, 7, 8, 'จำนวน', { al: 'c', b: 1 }); t(11, 7, 8, 'Qty.', { al: 'c', b: 1, s: 15 });
  t(10, 9, 10, 'ราคา/หน่วย', { al: 'c', b: 1 }); t(11, 9, 10, 'Unit', { al: 'c', b: 1, s: 15 });
  t(10, 11, 11, 'จำนวนเงิน', { al: 'c', b: 1 }); t(11, 11, 11, 'Amount', { al: 'c', b: 1, s: 15 });
  // ช่องรายการสูง 15 บรรทัด ถ้ายาวกว่านั้นจะบีบระยะบรรทัดและตัวอักษรให้พอดี ไม่ตัดรายการทิ้ง
  const n = countLines(D.items.map((it) => it.lines)), k = Math.min(1, MAX_LINES / Math.max(1, n));
  const it14 = k === 1 ? 14 : Math.min(14, 14 * k * 1.15);
  let row = 0, sum = 0, no = 0;
  const cell = (c1: number, c2: number, s: string, al = '') => t(13, c1, c2, s, { al, s: it14, dy: row * 20.1 * PT * k, h: 20.1 * PT * k });
  D.items.forEach((it) => {
    // ไม่มีทั้งจำนวนและราคา = บรรทัดคำอธิบาย (เช่น SN) ไม่มีลำดับและไม่พิมพ์เลข 0 ตามแบบไฟล์ต้นฉบับ
    const detail = !it.qty && !it.price;
    if (!detail) no++;
    sum += it.qty * it.price;
    it.lines.forEach((ln, j) => {
      if (j === 0 && !detail) {
        cell(0, 1, String(no), 'c'); cell(7, 7, String(it.qty), 'c'); cell(8, 8, it.unit, 'c');
        cell(9, 10, money(it.price), 'r'); cell(11, 11, money(it.qty * it.price), 'r');
      }
      cell(2, 6, ln); row++;
    });
  });
  const vat = Math.round(sum * 7) / 100, tot = Math.round((sum + vat) * 100) / 100;
  t(28, 7, 10, 'ราคารวมสินค้าหรือบริการ'); t(29, 7, 10, 'ภาษีมูลค่าเพิ่ม '); t(30, 7, 10, 'จำนวนเงินรวมทั้งสิ้น');
  [28, 29, 30].forEach((r) => box(r, r, 11, 11));
  hl(Y[31] + 0.8, 11, 11, 'ln');
  t(28, 11, 11, money(sum), { al: 'r' }); t(29, 11, 11, money(vat), { al: 'r' }); t(30, 11, 11, money(tot), { al: 'r' });
  h += `<div class="bx" style="left:${mm(X[0])};top:${mm(Y[30])};width:${mm(X[7] - X[0])};height:${mm(Y[32] - Y[30])};border-radius:2.5mm"></div>`;
  t(30, 0, 6, '(' + bahtText(tot) + ')', { al: 'c', r2: 31 });
  if (P.k === 'inv') {
    t(28, 0, 1, 'หมายเหตุ', { s: 13 });
    t(32, 0, 11, '1.สินค้าตามรายการข้างต้น แม้จะได้ส่งมอบแก่ผู้ซื้อแล้วก็ยังเป็นทรัพย์สินของผู้ขายจนกว่าผู้ซื้อจะได้ชำระเงินเสร็จเรียบร้อยแล้ว', { s: 11 });
    t(33, 0, 11, '2.หากสินค้ามีปัญหา รับเปลี่ยนสินค้าในสภาพสมบูรณ์ภายใน 7 วันนับจากวันซื้อภายใต้เงื่อนไขของทางร้าน ยกเว้นสินค้าซอฟแวร์', { s: 11, dy: -3 });
    t(34, 0, 6, '3.ได้รับสินค้าดังรายการข้างบนไว้ถูกต้องในสภาพเรียบร้อยดีแล้ว', { s: 11, dy: -6 });
    t(36, 0, 1, 'ผู้รับสินค้า'); hl(Y[37], 2, 2, 'dt'); t(36, 3, 3, 'วันที่'); t(36, 4, 4, '      /        /'); hl(Y[37], 4, 4, 'dt');
    t(36, 8, 8, 'ผู้อนุมัติ'); hl(Y[37], 9, 11, 'dt');
    t(38, 0, 1, 'ผู้ส่งสินค้า'); hl(Y[39], 2, 2, 'dt'); t(38, 3, 3, 'วันที่'); t(38, 4, 4, '      /        /'); hl(Y[39], 4, 4, 'dt');
    t(38, 8, 11, 'ในนาม ' + CO, { s: 11 });
    if (P.bill) { t(40, 0, 1, 'ผู้รับวางบิล'); hl(Y[41], 2, 2, 'dt'); t(40, 3, 3, 'วันที่'); t(40, 4, 4, '      /        /'); hl(Y[41], 4, 4, 'dt'); t(40, 6, 6, 'นัดชำระวันที่'); t(40, 7, 9, '      /        /'); hl(Y[41], 7, 9, 'dt'); }
  } else {
    t(32, 0, 1, 'ชำระโดย', { s: 16, b: 1 });
    box(33, 33, 0, 0, `margin:1.4mm 1.2mm;height:${mm(3.2)};width:${mm(3.2)}`); box(35, 35, 0, 0, `margin:1.4mm 1.2mm;height:${mm(3.2)};width:${mm(3.2)}`);
    t(33, 2, 11, 'เงินสด/เงินโอน ....................................................... บาท', { s: 16 });
    t(35, 2, 11, 'เช็คธนาคาร ........................................................... จำนวนเงิน ..............................', { s: 16 });
    t(37, 2, 11, 'สาขา................................................เลขที่เช็ค ..............................  ลงวันที่ ...../...../.......', { s: 16 });
    t(39, 0, 1, 'ผู้รับเงิน', { s: 16 }); t(39, 2, 3, '.........................................................', { s: 16 });
    t(39, 4, 6, 'วันที่ .........../........../............', { s: 16 }); t(39, 7, 8, 'ผู้อนุมัติ', { s: 16, al: 'r' }); t(39, 9, 11, '..................................................', { s: 16 });
    t(41, 0, 6, 'หมายเหตุ : กรณีชำระด้วยเช็ค ใบเสร็จรับเงินจะสมบูรณ์ต่อเมื่อเช็คได้รับการชำระแล้ว', { s: 11 });
    t(41, 8, 11, 'ในนาม ' + CO, { s: 11, al: 'r' });
  }
  if (D.void) h += '<div class="vd">ยกเลิก</div>';
  return `<div class="pw"><div class="pg">${h}</div></div>`;
}

export const SHEET_CSS = `
.sheet-root{--bg:#e9ecef}
.sheet-root .pw{background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);overflow:hidden}
.sheet-root .pw.hide{display:none}
.sheet-root .pg{width:210mm;height:297mm;position:relative;transform-origin:top left;background:#fff;color:#000;font-family:"Angsana New","AngsanaUPC","Sarabun",sans-serif}
.sheet-root .a{position:absolute;display:flex;align-items:center;white-space:pre;line-height:1}
.sheet-root .r{justify-content:flex-end}.sheet-root .c{justify-content:center}.sheet-root .b{font-weight:700}
.sheet-root .bx{position:absolute;border:.3mm solid #000}
.sheet-root .ln{position:absolute;border-top:.3mm solid #000}.sheet-root .dt{position:absolute;border-top:.3mm dotted #000}
.sheet-root .vd{position:absolute;left:0;right:0;top:105mm;text-align:center;font-size:110pt;font-weight:700;line-height:1;color:rgba(200,0,0,.28);transform:rotate(-28deg);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet-root .vl{position:absolute;border-left:.3mm solid #000}
@media print{
 @page{size:A4;margin:0}
 html,body{background:#fff!important}body::before{display:none!important}
 .sheet-root{min-height:0!important}
 .tp-root,.sheet-bar,.sheet-note{display:none!important}
 .sheet-stage{padding:0!important;gap:0!important;display:block!important}
 .sheet-root .pw,.sheet-root .pw.hide{display:block!important;width:210mm!important;height:297mm!important;box-shadow:none}
 .sheet-root .pw + .pw{page-break-before:always;break-before:page}
 .sheet-root[data-print="one"] .pw{page-break-before:auto;break-before:auto}
 .sheet-root[data-print="one"] .pw.hide{display:none!important}
 .sheet-root .pg{transform:none!important}
}`;
