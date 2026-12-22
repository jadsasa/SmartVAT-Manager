import ExcelJS from 'exceljs';

export type QItem = { lines: string[]; qty: number; unit: string; price: number };
export type Quotation = {
  filename: string; hash: string; quoNo: string; dateIso: string; company: string; attn: string;
  credit: string; validity: string; items: QItem[]; warnings: string[];
};

const txt = (v: any): string => {
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((x: any) => x.text).join('');
    if ('result' in v) return txt(v.result);
    if ('text' in v) return String(v.text);
    if (v instanceof Date) return '';
  }
  return String(v);
};
const num = (v: any): number => {
  if (v && typeof v === 'object' && 'result' in v) v = v.result;
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const clean = (s: string) => s.replace(/\t+/g, ' ').replace(/\s+$/g, '');

function dateIso(v: any): string {
  if (v && typeof v === 'object' && 'result' in v) v = v.result;
  if (v instanceof Date) {
    let y = v.getUTCFullYear();
    if (y > 2400) y -= 543;
    return `${y}-${String(v.getUTCMonth() + 1).padStart(2, '0')}-${String(v.getUTCDate()).padStart(2, '0')}`;
  }
  return '';
}

async function sha256(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const guessUnit = (d: string) => (/computer|printer|notebook|laptop|monitor|aio|desktop/i.test(d) ? 'MACH' : /agreement|service|บริการ|ค่าแรง/i.test(d) ? 'งาน' : 'PCS');

/** อ่านใบเสนอราคาตามแบบ "งานขาย" (A=ลำดับ, C=รายละเอียด, K=จำนวน, M=ราคา/หน่วย). ไม่อ่านคอลัมน์ทุน/กำไร */
export async function parseQuotation(file: File): Promise<Quotation> {
  const buf = await file.arrayBuffer();
  const hash = await sha256(buf);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet('งานขาย') || wb.worksheets[0];
  const warnings: string[] = [];
  const q: Quotation = { filename: file.name, hash, quoNo: txt(ws.getCell('O9').value).trim(), dateIso: dateIso(ws.getCell('O8').value), company: clean(txt(ws.getCell('E9').value)).trim(), attn: clean(txt(ws.getCell('E8').value)).trim(), credit: '30', validity: '', items: [], warnings };
  if (!q.quoNo) warnings.push('ไม่พบเลขที่ใบเสนอราคา (O9)');
  if (!q.dateIso) warnings.push('ไม่พบวันที่เสนอราคา (O8)');
  if (!q.company) warnings.push('ไม่พบชื่อบริษัทลูกค้า (E9)');

  let cur: QItem | null = null;
  let end = ws.rowCount;
  for (let r = 18; r <= ws.rowCount; r++) {
    const a = clean(txt(ws.getCell(r, 1).value)).trim();
    if (/^validity/i.test(a)) { end = r - 1; break; }
  }
  for (let r = 18; r <= end; r++) {
    const a = ws.getCell(r, 1).value, c = clean(txt(ws.getCell(r, 3).value));
    const qty = num(ws.getCell(r, 11).value), price = num(ws.getCell(r, 13).value);
    if (!isNaN(num(a)) && c.trim() && !isNaN(qty) && !isNaN(price)) {
      cur = { lines: [c.trim()], qty, unit: guessUnit(c), price };
      q.items.push(cur);
    } else if (cur && c.trim()) {
      if (/^หมายเหตุ/.test(c.trim())) { cur = null; continue; }
      cur.lines.push(c);
    }
  }
  for (let r = end + 1; r <= ws.rowCount; r++) {
    const a = clean(txt(ws.getCell(r, 1).value)).trim();
    const f = ws.getCell(r, 6).value;
    if (/^payment/i.test(a)) { const n = num(f); q.credit = isNaN(n) ? (txt(f).trim() || '30') : String(n); }
    if (/^validity/i.test(a)) q.validity = txt(f).trim();
  }
  if (!q.items.length) warnings.push('ไม่พบรายการสินค้า/บริการ');
  const lines = q.items.reduce((s, i) => s + i.lines.length, 0);
  if (lines > 15) warnings.push(`รายการยาว ${lines} บรรทัด (ปกติ 15) ใบพิมพ์จะย่อตัวอักษรให้พอดีหน้า`);
  return q;
}
