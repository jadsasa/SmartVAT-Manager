import { supabase } from '@/lib/supabase';
import { COMPANY } from '@/lib/vat';

type Kind = 'purchase' | 'sales';
type R = { ref_no: string; doc_date: string; inv_no: string; name: string; branch: string; base: number; vat: number };

const FONT = 'Angsana New';
const NUM = '_-* #,##0.00_-;\\-* #,##0.00_-;_-* "-"??_-;_-@_-';
const DATE_TH = '[$-1870000]d/mm/yyyy;@';
const thin = { style: 'thin' as const };
const BOX = { top: thin, left: thin, bottom: thin, right: thin };
const MIN_ROWS: Record<Kind, number> = { purchase: 46, sales: 48 };
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const parse = (s: string) => {
  const [y, mo, d] = String(s).slice(0, 10).split('-').map(Number);
  return { y, mo, d };
};
/** ภาษีซื้อ: วันที่ ค.ศ. + format พ.ศ. | ภาษีขาย: ปี พ.ศ. ตรงๆ เหมือนไฟล์ต้นฉบับ */
const dateFor = (s: string, kind: Kind) => {
  const { y, mo, d } = parse(s);
  const be = y < 2400 ? y + 543 : y;
  const ce = y < 2400 ? y : y - 543;
  return new Date(Date.UTC(kind === 'purchase' ? ce : be, mo - 1, d));
};

async function loadRows(kind: Kind, tm: string): Promise<R[]> {
  const table = kind === 'purchase' ? 'purchase_vat' : 'sales_vat';
  let res: any = await supabase.from(table).select('*, partners(branch)').eq('tax_month', tm).order('ref_no', { ascending: true });
  if (res.error) res = await supabase.from(table).select('*').eq('tax_month', tm).order('ref_no', { ascending: true });
  if (res.error) throw new Error(res.error.message);
  return (res.data || []).map((r: any) => {
    const p = Array.isArray(r.partners) ? r.partners[0] : r.partners;
    return {
      ref_no: r.ref_no,
      doc_date: r.doc_date,
      inv_no: r.inv_no,
      name: r.partner_name,
      branch: p?.branch || 'สำนักงานใหญ่',
      base: Number(r.base_amount) || 0,
      vat: Number(r.vat_amount) || 0,
    };
  });
}

function buildSheet(wb: any, kind: Kind, rows: R[], monthDate: Date) {
  const isP = kind === 'purchase';
  const ws = wb.addWorksheet(isP ? 'ภาษีซื้อ' : 'ขาย');
  const widths = isP ? [4.9, 9.1, 1, 21.6, 10.4, 31.1, 12.7, 12, 10.7, 10.1, 11.7] : [5.1, 11.1, 1.1, 15, 12, 3.1, 35, 14.4, 12.1, 10.3, 12];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const rh: Record<number, number> = isP
    ? { 1: 26.25, 2: 3.75, 3: 22.5, 4: 4.5, 5: 20.25, 6: 20.25, 7: 20.25, 8: 3.75, 9: 18.75, 10: 21.75 }
    : { 1: 22.5, 2: 5.25, 3: 19.5, 4: 9, 5: 17.25, 6: 17.25, 7: 17.25, 8: 7.5, 9: 20.25, 10: 21.75 };
  Object.entries(rh).forEach(([r, h]) => (ws.getRow(Number(r)).height = h));

  const set = (addr: string, value: any, o: { sz?: number; b?: boolean; h?: string; v?: string; fmt?: string; border?: boolean } = {}) => {
    const c = ws.getCell(addr);
    c.value = value;
    c.font = { name: FONT, size: o.sz ?? 14, bold: !!o.b };
    c.alignment = { horizontal: (o.h as any) ?? undefined, vertical: (o.v as any) ?? 'middle', wrapText: false };
    if (o.fmt) c.numFmt = o.fmt;
    if (o.border) c.border = BOX;
    return c;
  };
  const boxRange = (rng: string) => {
    const [a, b] = rng.split(':');
    const ca = ws.getCell(a), cb = ws.getCell(b);
    for (let r = ca.row; r <= cb.row; r++) for (let c = ca.col; c <= cb.col; c++) ws.getCell(r, c).border = BOX;
  };

  // หัวรายงาน
  if (isP) {
    ws.mergeCells('D1:E1');
    set('D1', 'เดือน/ปีภาษี', { sz: 18, h: 'right' });
    set('F1', monthDate, { sz: 18, fmt: 'mmm-yy' });
  } else {
    set('D1', 'เดือน/ปีภาษี', { sz: 18, h: 'center' });
    set('G1', { formula: "'ภาษีซื้อ'!F1", result: monthDate }, { sz: 18, fmt: 'mmm-yy' });
  }
  ws.mergeCells(isP ? 'A3:I3' : 'A3:H3');
  set('A3', isP ? 'รายงานภาษีซื้อ' : 'รายงานภาษีขาย', { sz: 18, h: 'center' });
  const isz = isP ? 14 : 12;
  set('A5', 'ชื่อผู้ประกอบการ', { sz: isz });
  set('C5', ':', { sz: 14 });
  set('D5', COMPANY.name, { sz: isz });
  if (isP) {
    ws.mergeCells('G5:I5');
    set('G5', `       เลขประจำตัวผู้เสียภาษี : ${COMPANY.taxId}`, { sz: 14 });
  } else {
    set('H5', `เลขประจำตัวผู้เสียภาษี : ${COMPANY.taxId}`, { sz: 12 });
  }
  set('A6', isP ? 'ชื่อสถานประกอบการ' : 'ชื่อสถานผู้ประกอบการ', { sz: isz });
  set('C6', ':', { sz: 14 });
  set('D6', COMPANY.name, { sz: isz });
  set('A7', 'ที่อยู่สถานประกอบการ', { sz: isz });
  set('C7', ':', { sz: 14 });
  set('D7', COMPANY.address, { sz: isz });

  // หัวตาราง
  const hs = isP ? 14 : 15;
  const heads: [string, string, string][] = isP
    ? [['A9:A10', 'A9', 'ลำดับ'], ['B9:C10', 'B9', 'วัน เดือน ปี'], ['D9:D10', 'D9', 'ใบกำกับภาษีเลขที่'], ['E9:E10', 'E9', 'เลขที่ออกใหม่'], ['F9:F10', 'F9', 'ชื่อผู้ขายสินค้า / ผู้ให้บริการ'], ['G9:G10', 'G9', 'สถานประกอบการ'], ['H9:H10', 'H9', 'มูลค่าสินค้าหรือบริการ'], ['I9:I10', 'I9', 'จำนวนเงินภาษีมูลค่าเพิ่ม']]
    : [['A9:A10', 'A9', 'ลำดับ'], ['B9:C10', 'B9', 'วัน เดือน ปี'], ['D9:D10', 'D9', 'ใบกำกับภาษีเลขที่'], ['E9:E10', 'E9', 'เลขที่ออกใหม่'], ['F9:G10', 'F9', 'ชื่อผู้ซื้อสินค้า / ผู้รับบริการ'], ['H9:H10', 'H9', 'มูลค่าสินค้าหรือบริการ'], ['I9:I10', 'I9', 'จำนวนเงินภาษีมูลค่าเพิ่ม']];
  heads.forEach(([rng, a, t]) => {
    ws.mergeCells(rng);
    set(a, t, { sz: hs, h: 'center' });
    boxRange(rng);
  });

  // รายการ
  const cap = Math.max(MIN_ROWS[kind], rows.length);
  const first = 11, last = first + cap - 1, totalRow = last + 1;
  const dsz = isP ? 14 : 15;
  for (let i = 0; i < cap; i++) {
    const r = first + i;
    const x = rows[i];
    ws.getRow(r).height = isP ? 15 : 14.25;
    if (!isP) { ws.mergeCells(`B${r}:C${r}`); ws.mergeCells(`F${r}:G${r}`); }
    set(`A${r}`, x ? i + 1 : null, { sz: dsz, h: 'center', border: true });
    set(`B${r}`, x ? dateFor(x.doc_date, kind) : null, { sz: dsz, h: 'center', border: true, fmt: isP ? DATE_TH : 'd/mm/yyyy' });
    ws.getCell(`C${r}`).border = BOX;
    set(`D${r}`, x ? x.inv_no : null, { sz: dsz, h: 'center', border: true, fmt: '@' });
    set(`E${r}`, x ? x.ref_no : null, { sz: dsz, h: 'center', border: true, fmt: '@' });
    set(`F${r}`, x ? x.name : null, { sz: isP ? 14 : 16, h: 'left', border: true });
    if (isP) set(`G${r}`, x ? x.branch : null, { sz: 14, h: 'center', border: true, fmt: '@' });
    else ws.getCell(`G${r}`).border = BOX;
    set(`H${r}`, x ? x.base : null, { sz: dsz, border: true, fmt: NUM });
    set(`I${r}`, x ? x.vat : null, { sz: dsz, border: true, fmt: NUM });
    // คอลัมน์ตรวจสอบ (นอกพื้นที่พิมพ์ เหมือนไฟล์ต้นฉบับ)
    set(`J${r}`, { formula: `H${r}*7/100`, result: x ? r2(x.base * 0.07) : 0 }, { sz: 15, fmt: NUM });
    set(`K${r}`, { formula: `+I${r}-J${r}`, result: x ? r2(x.vat - r2(x.base * 0.07)) : 0 }, { sz: 15, fmt: NUM });
  }

  // รวมทั้งสิ้น
  const tb = r2(rows.reduce((s, x) => s + x.base, 0));
  const tv = r2(rows.reduce((s, x) => s + x.vat, 0));
  ws.mergeCells(`A${totalRow}:${isP ? 'F' : 'G'}${totalRow}`);
  set(`A${totalRow}`, isP ? 'รวมทั้งสิ้น' : 'รวมทั้งสิ้น ', { sz: isP ? 14 : 16, b: true, h: 'center', border: true });
  boxRange(`A${totalRow}:${isP ? 'G' : 'G'}${totalRow}`);
  set(`H${totalRow}`, { formula: `SUM(H${first}:H${last})`, result: tb }, { sz: 16, b: true, border: true, fmt: NUM });
  set(`I${totalRow}`, { formula: `SUM(I${first}:I${last})`, result: tv }, { sz: 16, b: true, border: true, fmt: NUM });
  ws.getRow(totalRow).height = 20;

  // ตั้งค่าหน้ากระดาษ A4 แนวตั้ง ขอบแคบ
  ws.pageSetup = {
    paperSize: 9,
    orientation: 'portrait',
    margins: { left: 0.3937, right: 0.3937, top: 0.3937, bottom: 0.3937, header: 0.3, footer: 0.3 },
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    // exceljs เติม $ ให้เฉพาะตัวแรกของแต่ละฝั่ง จึงใส่ $ ที่เลขแถวเอง -> $A$1:$I$n
    printArea: `A$1:I$${totalRow}`,
    ...(isP ? {} : { printTitlesRow: '1:10' }),
  };
}

function buildData(wb: any, partners: { name: string; branch: string; type: string }[]) {
  const ws = wb.addWorksheet('Data');
  [34.4, 12, 12, 32.7].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  const hdr = (a: string, t: string) => {
    const c = ws.getCell(a);
    c.value = t;
    c.font = { name: 'Cordia New', size: 16, bold: true };
  };
  hdr('A1', 'Supplier'); hdr('B1', 'Branch'); hdr('D1', 'Customer');
  const sort = (a: any, b: any) => String(a.name).localeCompare(String(b.name), 'th');
  const sup = partners.filter((p) => p.type === 'supplier').sort(sort);
  const cus = partners.filter((p) => p.type === 'customer').sort(sort);
  sup.forEach((p, i) => {
    ws.getCell(`A${i + 2}`).value = p.name;
    ws.getCell(`A${i + 2}`).font = { name: FONT, size: 14 };
    if (p.branch && p.branch !== 'สำนักงานใหญ่') { ws.getCell(`B${i + 2}`).value = p.branch; ws.getCell(`B${i + 2}`).font = { name: FONT, size: 14 }; }
  });
  cus.forEach((p, i) => {
    ws.getCell(`D${i + 2}`).value = p.name;
    ws.getCell(`D${i + 2}`).font = { name: FONT, size: 14 };
  });
}

/** สร้างไฟล์ Excel ภาษีซื้อ-ขาย ของเดือนที่เลือก (ชีต ภาษีซื้อ / ขาย / Data) แล้วดาวน์โหลด */
export async function exportReportXlsx(tm: string, m: number, by: number) {
  const mod: any = await import('exceljs');
  const ExcelJS = mod.default || mod;
  const [pur, sal, pr] = await Promise.all([
    loadRows('purchase', tm),
    loadRows('sales', tm),
    supabase.from('partners').select('name,branch,type'),
  ]);
  const wb = new ExcelJS.Workbook();
  const monthDate = new Date(Date.UTC(by, m - 1, 1));
  buildSheet(wb, 'purchase', pur, monthDate);
  buildSheet(wb, 'sales', sal, monthDate);
  buildData(wb, ((pr as any).data || []) as any[]);
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `ภาษีซื้อ-ขายเดือน ${tm.replace('/', '-')}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
