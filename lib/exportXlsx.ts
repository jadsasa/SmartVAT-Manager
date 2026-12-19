import { COMPANY } from './vat';
import { TH_MONTH_FULL, parseTm, r2 } from './format';

export type XRow = { doc_date: string; inv_no: string; ref_no: string; partner_name: string; branch?: string; tin?: string; base_amount: number; vat_amount: number };

const FONT = 'Angsana New';
const NAVY = 'FF1F3A5F', BAND = 'FFF1F5FA', TOT = 'FFDCE6F2', LINE = 'FFB7C3D3';
const thin = { style: 'thin', color: { argb: LINE } } as const;
const box = { top: thin, left: thin, bottom: thin, right: thin };
const NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const thText = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return `${d}/${String(m).padStart(2, '0')}/${y + 543}`; };

const COLS = [
  { k: 'no', h: 'ลำดับ', w: 8 }, { k: 'date', h: 'วัน เดือน ปี', w: 17 }, { k: 'inv', h: 'ใบกำกับภาษีเลขที่', w: 32 },
  { k: 'ref', h: 'เลขที่ออกใหม่', w: 14 }, { k: 'name', h: '', w: 46 }, { k: 'tin', h: 'เลขประจำตัวผู้เสียภาษี', w: 23 },
  { k: 'branch', h: 'สถานประกอบการ', w: 19 }, { k: 'base', h: 'มูลค่าสินค้าหรือบริการ', w: 21 }, { k: 'vat', h: 'ภาษีมูลค่าเพิ่ม', w: 18 }, { k: 'total', h: 'รวมทั้งสิ้น', w: 20 },
] as const;

function sheet(wb: any, kind: 'purchase' | 'sales', tm: string, rows: XRow[]) {
  const P = kind === 'purchase';
  const ws = wb.addWorksheet(P ? 'ภาษีซื้อ' : 'ภาษีขาย', { views: [{ state: 'frozen', ySplit: 8, showGridLines: false }] });
  COLS.forEach((c, i) => (ws.getColumn(i + 1).width = c.w));
  const { m, by } = parseTm(tm);
  const f = (sz: number, bold = false, color = 'FF1B2430') => ({ name: FONT, size: sz, bold, color: { argb: color } });
  const put = (addr: string, v: any, font: any, al: any = {}, extra: any = {}) => { const c = ws.getCell(addr); c.value = v; c.font = font; c.alignment = { vertical: 'middle', ...al }; Object.assign(c, extra); return c; };

  ws.mergeCells('A1:J1'); put('A1', P ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย', f(24, true, NAVY), { horizontal: 'center' }); ws.getRow(1).height = 34;
  ws.mergeCells('A2:J2'); put('A2', `เดือนภาษี ${TH_MONTH_FULL[m - 1]} ${by}`, f(16), { horizontal: 'center' }); ws.getRow(2).height = 24;
  ws.mergeCells('A4:G4'); put('A4', `ชื่อผู้ประกอบการ : ${COMPANY.name}`, f(14)); ws.mergeCells('H4:J4'); put('H4', `เลขประจำตัวผู้เสียภาษี : ${COMPANY.taxId}`, f(14), { horizontal: 'right' });
  ws.mergeCells('A5:J5'); put('A5', `ที่อยู่สถานประกอบการ : ${COMPANY.address}`, f(14));
  ws.mergeCells('A6:J6'); put('A6', `ใบกำกับภาษี${P ? 'ซื้อ' : 'ขาย'}ทั้งหมด ${rows.length} รายการ${P ? '' : ' (ใบลดหนี้แสดงเป็นยอดติดลบ)'}`, f(12, false, 'FF6B7787'));
  [4, 5, 6].forEach((r) => (ws.getRow(r).height = 20));

  // หัวตาราง
  ws.getRow(8).height = 40;
  COLS.forEach((c, i) => {
    const cell = ws.getCell(8, i + 1);
    cell.value = c.k === 'name' ? (P ? 'ชื่อผู้ขายสินค้า / ผู้ให้บริการ' : 'ชื่อผู้ซื้อสินค้า / ผู้รับบริการ') : c.h;
    cell.font = f(14, true, 'FFFFFFFF'); cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; cell.border = box;
  });
  ws.getRow(7).height = 6;

  const first = 9;
  rows.forEach((x, i) => {
    const r = first + i, ws_ = ws.getRow(r); ws_.height = 21;
    const vals: any[] = [i + 1, thText(x.doc_date), x.inv_no, x.ref_no, x.partner_name, x.tin || '', x.branch || 'สำนักงานใหญ่', +x.base_amount, +x.vat_amount, { formula: `H${r}+I${r}`, result: r2(+x.base_amount + +x.vat_amount) }];
    vals.forEach((v, j) => {
      const c = ws.getCell(r, j + 1); c.value = v; c.font = f(14); c.border = box;
      const k = COLS[j].k;
      c.alignment = { vertical: 'middle', shrinkToFit: ['inv', 'name', 'tin', 'branch'].includes(k), horizontal: k === 'name' ? 'left' : k === 'base' || k === 'vat' || k === 'total' ? 'right' : 'center' };
      if (k === 'date') c.numFmt = '@'; if (k === 'base' || k === 'vat' || k === 'total') c.numFmt = NUM; if (k === 'tin' || k === 'ref') c.numFmt = '@';
      if (i % 2) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BAND } };
    });
  });
  const last = Math.max(first, first + rows.length - 1), total = first + Math.max(rows.length, 1);
  ws.getRow(total).height = 26;
  ws.mergeCells(`A${total}:G${total}`);
  put(`A${total}`, 'รวมทั้งสิ้น', f(16, true), { horizontal: 'center' });
  (['H', 'I', 'J'] as const).forEach((col) => {
    const sum = r2(rows.reduce((s, x) => s + (col === 'H' ? +x.base_amount : col === 'I' ? +x.vat_amount : +x.base_amount + +x.vat_amount), 0));
    const c = ws.getCell(`${col}${total}`); c.value = rows.length ? { formula: `SUM(${col}${first}:${col}${last})`, result: sum } : 0; c.font = f(16, true); c.numFmt = NUM; c.alignment = { horizontal: 'right', vertical: 'middle' };
  });
  for (let c = 1; c <= 10; c++) { const cell = ws.getCell(total, c); cell.border = { ...box, top: { style: 'medium', color: { argb: NAVY } } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOT } }; }
  ws.autoFilter = { from: { row: 8, column: 1 }, to: { row: Math.max(8, total - 1), column: 10 } };
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '8:8', printArea: `A1:J${total}`, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } };
  ws.headerFooter = { oddFooter: '&C&"Angsana New"&12หน้า &P / &N' };
  return { total, rows: rows.length };
}

export async function buildWorkbook(tm: string, purchase: XRow[], sales: XRow[]) {
  const ExcelJS: any = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = COMPANY.name; wb.created = new Date();
  const ws = wb.addWorksheet('สรุป', { views: [{ showGridLines: false }] });
  const p = sheet(wb, 'purchase', tm, purchase);
  const s = sheet(wb, 'sales', tm, sales);
  // ชีตสรุป อ้างสูตรจาก 2 ชีตข้างบน
  [34, 20, 20, 20].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const { m, by } = parseTm(tm);
  const font = (sz: number, b = false, c = 'FF1B2430') => ({ name: FONT, size: sz, bold: b, color: { argb: c } });
  ws.mergeCells('A1:D1'); Object.assign(ws.getCell('A1'), { value: `สรุปภาษีซื้อ-ขาย เดือนภาษี ${TH_MONTH_FULL[m - 1]} ${by}`, font: font(22, true, NAVY), alignment: { horizontal: 'center' } });
  ws.getRow(1).height = 34;
  ws.addRow([]);
  const head = ws.addRow(['รายการ', 'จำนวนรายการ', 'มูลค่าสินค้า/บริการ', 'ภาษีมูลค่าเพิ่ม']);
  head.height = 28; head.eachCell((c: any) => { c.font = font(14, true, 'FFFFFFFF'); c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.border = box; });
  const sum = (rs: XRow[], k: 'base_amount' | 'vat_amount') => r2(rs.reduce((a, x) => a + +x[k], 0));
  const line = (label: string, cnt: any, base: any, vat: any, bold = false) => {
    const r = ws.addRow([label, cnt, base, vat]); r.height = 24;
    r.eachCell((c: any, i: number) => { c.font = font(14, bold); c.border = box; c.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'right' }; if (i > 2) c.numFmt = NUM; });
    return r;
  };
  const sRow = `'ภาษีขาย'!`, pRow = `'ภาษีซื้อ'!`;
  line('ภาษีขาย (รวมปรับใบลด/เพิ่มหนี้)', s.rows, { formula: `${sRow}H${s.total}`, result: sum(sales, 'base_amount') }, { formula: `${sRow}I${s.total}`, result: sum(sales, 'vat_amount') });
  line('ภาษีซื้อ', p.rows, { formula: `${pRow}H${p.total}`, result: sum(purchase, 'base_amount') }, { formula: `${pRow}I${p.total}`, result: sum(purchase, 'vat_amount') });
  const net = r2(sum(sales, 'vat_amount') - sum(purchase, 'vat_amount'));
  const r = line('ภาษีขาย − ภาษีซื้อ (บวก = ต้องชำระ, ลบ = ชำระเกิน)', '', '', { formula: 'D4-D5', result: net }, true);
  r.eachCell((c: any) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOT } }));
  ws.getCell('A8').value = 'ตัวเลขสรุปจากรายการที่บันทึกในระบบ ตรวจกับแบบ ภ.พ.30 จริงก่อนยื่น'; ws.getCell('A8').font = font(12, false, 'FF6B7787');
  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return wb;
}

/** ส่งออกไฟล์เดียว 3 ชีต (สรุป / ภาษีซื้อ / ภาษีขาย) */
export async function exportMonth(tm: string, purchase: XRow[], sales: XRow[]) {
  const wb = await buildWorkbook(tm, purchase, sales);
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `ภาษีซื้อ-ขายเดือน ${tm.replace('/', '-')}.xlsx`; a.click();
}
