import { COMPANY } from './vat';

export type XRow = { doc_date: string; inv_no: string; ref_no: string; partner_name: string; branch?: string; base_amount: number; vat_amount: number };
const FONT = 'Angsana New';
const thin = { style: 'thin' } as const;
const box = { top: thin, left: thin, bottom: thin, right: thin };
const ACC = '_-* #,##0.00_-;\\-* #,##0.00_-;_-* "-"??_-;_-@_-';
const ACC2 = '_(* #,##0.00_);_(* \\(#,##0.00\\);_(* "-"??_);_(@_)';
const THDATE = '[$-1870000]d/mm/yyyy;@';
const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

/** รูปแบบเหมือนไฟล์ภาษีซื้อ-ขายต้นฉบับ: Angsana New, หัวตารางควบรวม 2 แถว, เส้นขอบบางทุกช่อง, ตัวเลขแบบบัญชี, แถวว่างมีเส้นขอบถึงแถวรวม */
function sheet(wb: any, kind: 'purchase' | 'sales', tm: string, rows: XRow[]) {
  const P = kind === 'purchase';
  const ws = wb.addWorksheet(P ? 'ภาษีซื้อ' : 'ขาย');
  const widths = P ? [4.86, 9.14, 1, 21.57, 10.43, 31.14, 12.71, 12, 10.71, 10.14, 11.71] : [5.14, 11.14, 1.14, 15, 12, 3.14, 35, 14.43, 12.14, 10.29, 12];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const heights = P ? { 1: 26.25, 2: 3.75, 3: 22.5, 4: 4.5, 5: 20.25, 6: 20.25, 7: 20.25, 8: 3.75, 9: 18.75, 10: 21.75 } : { 1: 22.5, 2: 5.25, 3: 19.5, 4: 9, 5: 17.25, 6: 17.25, 7: 17.25, 8: 7.5, 9: 20.25, 10: 21.75 };
  Object.entries(heights).forEach(([r, h]) => (ws.getRow(+r).height = h));
  const lab = P ? 14 : 12, hdr = P ? 14 : 15, body = P ? 14 : 15, name = P ? 14 : 16, bodyH = P ? 15 : 14.25;
  const mm = +tm.slice(0, 2), yy = +tm.slice(3), lastCol = 'I';

  const set = (addr: string, v: any, size: number, o: any = {}) => {
    const c = ws.getCell(addr); c.value = v; c.font = { name: FONT, family: 1, size, bold: !!o.bold };
    c.alignment = { horizontal: o.h, vertical: o.v || 'middle', wrapText: o.wrap };
    if (o.fmt) c.numFmt = o.fmt; if (o.border) c.border = box; return c;
  };
  // ส่วนหัว
  if (P) { ws.mergeCells('D1:E1'); set('D1', 'เดือน/ปีภาษี', 18, { h: 'right' }); set('F1', new Date(Date.UTC(2500 + yy, mm - 1, 1)), 18, { h: 'left', fmt: 'mmm-yy' }); }
  else { ws.mergeCells('D1:F1'); set('D1', 'เดือน/ปีภาษี', 18, { h: 'center' }); set('G1', new Date(Date.UTC(2500 + yy, mm - 1, 1)), 18, { h: 'left', fmt: 'mmm-yy' }); }
  ws.mergeCells(P ? 'A3:I3' : 'A3:H3'); set('A3', P ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย', 18, { h: 'center' });
  [['A5', 'ชื่อผู้ประกอบการ', 'D5', COMPANY.name], ['A6', P ? 'ชื่อสถานประกอบการ' : 'ชื่อสถานผู้ประกอบการ', 'D6', COMPANY.name], ['A7', 'ที่อยู่สถานประกอบการ', 'D7', COMPANY.address]].forEach(([a, t, d, v], i) => {
    set(a, t, lab); set(`C${5 + i}`, ':', 14, { h: 'center' }); set(d, v, lab, { h: 'left' });
  });
  if (P) { ws.mergeCells('G5:I5'); set('G5', `       เลขประจำตัวผู้เสียภาษี : ${COMPANY.taxId}`, lab, { h: 'center' }); }
  else set('H5', `เลขประจำตัวผู้เสียภาษี : ${COMPANY.taxId}`, lab, { h: 'left' });

  // หัวตาราง (ควบรวมแถว 9-10)
  const heads: [string, string, string][] = P
    ? [['A9', 'A10', 'ลำดับ'], ['B9', 'C10', 'วัน เดือน ปี'], ['D9', 'D10', 'ใบกำกับภาษีเลขที่'], ['E9', 'E10', 'เลขที่ออกใหม่'], ['F9', 'F10', 'ชื่อผู้ขายสินค้า / ผู้ให้บริการ'], ['G9', 'G10', 'สถานประกอบการ'], ['H9', 'H10', 'มูลค่าสินค้าหรือบริการ'], ['I9', 'I10', 'จำนวนเงินภาษีมูลค่าเพิ่ม']]
    : [['A9', 'A10', 'ลำดับ'], ['B9', 'C10', 'วัน เดือน ปี'], ['D9', 'D10', 'ใบกำกับภาษีเลขที่'], ['E9', 'E10', 'เลขที่ออกใหม่'], ['F9', 'G10', 'ชื่อลูกค้า'], ['H9', 'H10', 'มูลค่าสินค้าหรือบริการ'], ['I9', 'I10', 'จำนวนเงินภาษีมูลค่าเพิ่ม']];
  for (let r = 9; r <= 10; r++) for (let c = 1; c <= 9; c++) ws.getCell(r, c).border = box;
  heads.forEach(([a, b, t]) => { ws.mergeCells(`${a}:${b}`); set(a, t, hdr, { h: 'center', wrap: true, border: true }); });

  // เนื้อหา: เติมแถวว่างมีเส้นขอบเหมือนต้นฉบับ (ซื้อ 46 แถว / ขาย 48 แถว)
  const n = Math.max(rows.length, P ? 46 : 48), first = 11, total = first + n;
  for (let i = 0; i < n; i++) {
    const r = first + i, x = rows[i];
    ws.getRow(r).height = bodyH;
    for (let c = 1; c <= 9; c++) ws.getCell(r, c).border = box;
    if (!P) { ws.mergeCells(`B${r}:C${r}`); ws.mergeCells(`F${r}:G${r}`); }
    set(`A${r}`, x ? i + 1 : null, body, { h: 'center', border: true });
    set(`B${r}`, x ? toDate(x.doc_date) : null, body, { h: 'center', fmt: THDATE, border: true });
    set(`D${r}`, x?.inv_no ?? null, body, { h: 'center', border: true });
    set(`E${r}`, x?.ref_no ?? null, body, { h: 'center', border: true, fmt: P ? '@' : undefined });
    set(`F${r}`, x?.partner_name ?? null, name, { h: 'left', border: true });
    if (P) set(`G${r}`, x ? x.branch || 'สำนักงานใหญ่' : null, body, { h: 'center', border: true, fmt: '@' });
    set(`H${r}`, x ? +x.base_amount : null, body, { h: P ? 'center' : undefined, fmt: ACC, border: true });
    set(`I${r}`, x ? +x.vat_amount : null, body, { h: P ? 'center' : undefined, fmt: ACC, border: true });
    if (x) { // คอลัมน์ตรวจสอบนอกพื้นที่พิมพ์ (VAT 7% คำนวณ และส่วนต่าง) เหมือนต้นฉบับ
      set(`J${r}`, { formula: `H${r}*7/100`, result: +x.base_amount * 0.07 }, 15, { h: P ? 'center' : undefined, fmt: ACC });
      set(`K${r}`, { formula: `+I${r}-J${r}`, result: +x.vat_amount - +x.base_amount * 0.07 }, 15, { h: P ? 'center' : undefined, fmt: ACC2 });
    }
  }
  // แถวรวม
  ws.getRow(total).height = P ? 21 : 20.25;
  for (let c = 1; c <= 9; c++) ws.getCell(total, c).border = box;
  ws.mergeCells(P ? `A${total}:F${total}` : `A${total}:G${total}`);
  set(`A${total}`, P ? 'รวมทั้งสิ้น' : 'รวมทั้งสิ้น ', P ? 14 : 16, { bold: true, h: 'center', border: true });
  const sum = (f: 'base_amount' | 'vat_amount') => rows.reduce((s, r) => s + +r[f], 0);
  set(`H${total}`, { formula: `SUM(H${first}:H${total - 1})`, result: sum('base_amount') }, 16, { bold: true, fmt: ACC2, border: true });
  set(`I${total}`, { formula: `SUM(I${first}:I${total - 1})`, result: sum('vat_amount') }, 16, { bold: true, fmt: ACC2, border: true });
  if (P) set(`G${total}`, null, 16, { bold: true, h: 'center', fmt: '@', border: true });

  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printArea: `A1:${lastCol}${total}`, ...(P ? {} : { printTitlesRow: '1:10' }), margins: { left: 0.39, right: 0.39, top: 0.39, bottom: 0.39, header: 0.3, footer: 0.3 } };
}

export async function buildWorkbook(tm: string, purchase: XRow[], sales: XRow[]) {
  const ExcelJS: any = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  sheet(wb, 'purchase', tm, purchase); sheet(wb, 'sales', tm, sales);
  return wb;
}

/** ส่งออกไฟล์เดียวมี 2 ชีต (ภาษีซื้อ + ขาย) เหมือนไฟล์ต้นฉบับ ชื่อไฟล์: ภาษีซื้อ-ขายเดือน MM-YY.xlsx */
export async function exportMonth(tm: string, purchase: XRow[], sales: XRow[]) {
  const wb = await buildWorkbook(tm, purchase, sales);
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `ภาษีซื้อ-ขายเดือน ${tm.replace('/', '-')}.xlsx`; a.click();
}
