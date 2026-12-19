import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validTaxId, toIsoDate } from '@/lib/ocrUtil';
import { COMPANY } from '@/lib/vat';

export const maxDuration = 60;
const API = 'https://generativelanguage.googleapis.com/v1beta';
async function candidates(key: string) {
  let names: string[] = [];
  try {
    const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(8000) });
    names = ((await r.json()).models || []).filter((x: any) => x.supportedGenerationMethods?.includes('generateContent')).map((x: any) => String(x.name).replace('models/', ''));
    console.log('ocr models=' + names.filter((n) => n.includes('flash')).join(','));
  } catch (e: any) { console.log('ocr listModels fail=' + (e?.name || e)); }
  const ver = (n: string) => parseFloat(n.split('-')[1]) || 0;
  const pick = (re: RegExp) => names.filter((n) => re.test(n)).sort((a, b) => ver(b) - ver(a));
  const flash = pick(/^gemini-\d+(\.\d+)?-flash$/), lite = pick(/^gemini-\d+(\.\d+)?-flash-lite$/);
  return [...new Set([lite[0], flash[0], flash[1], lite[1], process.env.GEMINI_MODEL].filter(Boolean) as string[])].slice(0, 4);
}
async function callGemini(key: string, model: string, body: string, ms: number) {
  const t0 = Date.now();
  try {
    const r = await fetch(`${API}/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(ms) });
    const text = await r.text(); console.log(`ocr model=${model} status=${r.status} ms=${Date.now() - t0}`);
    return { ok: r.ok, status: r.status, text };
  } catch (e: any) { console.log(`ocr model=${model} fail=${e?.name} ms=${Date.now() - t0}`); return { ok: false, status: 0, text: e?.name === 'TimeoutError' ? `ไม่ตอบกลับภายใน ${Math.round(ms / 1000)} วินาที` : String(e?.message || e) }; }
}
const OK_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const SCHEMAS = {
  invoice: {
    prompt: `อ่านใบกำกับภาษี/ใบเสร็จรับเงิน/ใบกำกับภาษีอย่างย่อ ภาษาไทยหรืออังกฤษ แล้วดึงข้อมูลของ "ผู้ขาย" (ผู้ออกเอกสาร อยู่ในส่วน From หรือหัวบิล ไม่ใช่ผู้ซื้อในส่วน To/Bill to และห้ามใช้เลขผู้เสียภาษีของผู้ซื้อ ถ้าผู้ขายไม่ระบุเลขให้ใส่ null) วันที่ในเอกสารเป็นแบบ วัน/เดือน/ปี ไม่ใช่ เดือน/วัน/ปี
- doc_date: วันที่ออกเอกสาร รูปแบบ YYYY-MM-DD (คงปีตามที่พิมพ์ในเอกสาร ถ้าเป็น พ.ศ. ให้คงเป็น พ.ศ.)
- inv_no: เลขที่ใบกำกับภาษี (ไม่ใช่เลขที่ใบสั่งซื้อ/ใบส่งของ) ตามที่พิมพ์ทุกตัวอักษร
- seller_name: ชื่อผู้ขาย  - seller_tax_id: เลขประจำตัวผู้เสียภาษี 13 หลักของผู้ขาย ตัวเลขล้วน
- base_amount: มูลค่าก่อนภาษี  - vat_amount: ภาษีมูลค่าเพิ่ม  - total_amount: ยอดรวมสุทธิ
ถ้าไม่พบฟิลด์ใดให้ใส่ null ห้ามเดา ตัวเลขเป็น number ไม่มีเครื่องหมายคอมมา`,
    schema: { type: 'OBJECT', properties: { doc_date: { type: 'STRING', nullable: true }, inv_no: { type: 'STRING', nullable: true }, seller_name: { type: 'STRING', nullable: true }, seller_tax_id: { type: 'STRING', nullable: true }, base_amount: { type: 'NUMBER', nullable: true }, vat_amount: { type: 'NUMBER', nullable: true }, total_amount: { type: 'NUMBER', nullable: true } } },
  },
  partner: {
    prompt: `อ่านเอกสารของบริษัท (ใบ ภ.พ.20, หัวบิล/ใบกำกับภาษี, หรือนามบัตร) แล้วดึง:
- name: ชื่อบริษัทเต็ม  - branch: "สำนักงานใหญ่" หรือ "สาขา" ตามด้วยเลขสาขา 5 หลัก เช่น "สาขา 00001" (ถ้าไม่ระบุให้ null)
- tax_id: เลขประจำตัวผู้เสียภาษี 13 หลัก ตัวเลขล้วน  - address: ที่อยู่เต็มบรรทัดเดียว
ถ้าไม่พบให้ใส่ null ห้ามเดา`,
    schema: { type: 'OBJECT', properties: { name: { type: 'STRING', nullable: true }, branch: { type: 'STRING', nullable: true }, tax_id: { type: 'STRING', nullable: true }, address: { type: 'STRING', nullable: true } } },
  },
} as const;

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data: u } = token ? await sb.auth.getUser(token) : { data: { user: null } };
  if (!u.user) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบก่อน' }, { status: 401 });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน .env.local' }, { status: 500 });
  const form = await req.formData();
  const mode = form.get('mode') as keyof typeof SCHEMAS;
  const file = form.get('file') as File | null;
  if (!SCHEMAS[mode] || !file) return NextResponse.json({ error: 'คำขอไม่ถูกต้อง' }, { status: 400 });
  if (!OK_MIME.includes(file.type)) return NextResponse.json({ error: 'รองรับเฉพาะ JPG, PNG, WebP และ PDF' }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'ไฟล์ใหญ่เกิน 4MB (ถ่ายรูปแทน หรือย่อไฟล์ PDF)' }, { status: 413 });

  const warnings: string[] = [];
  const data = Buffer.from(await file.arrayBuffer()).toString('base64');
  const body = JSON.stringify({
    contents: [{ parts: [{ inline_data: { mime_type: file.type, data } }, { text: SCHEMAS[mode].prompt }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: SCHEMAS[mode].schema },
  });
  const models = await candidates(key);
  if (!models.length) models.push('gemini-2.5-flash');
  let res: { ok: boolean; status: number; text: string } = { ok: false, status: 0, text: '' };
  const errs: string[] = [];
  for (const m of models) { res = await callGemini(key, m, body, 13000); if (res.ok) break; errs.push(`${m}: ${res.status || 'timeout'}`); }
  if (!res.ok) return NextResponse.json({ error: `Gemini ผิดพลาด [${errs.join(' | ')}] ${res.text.slice(0, 120)}` }, { status: 502 });
  let out: any;
  try { out = JSON.parse(JSON.parse(res.text).candidates[0].content.parts[0].text); } catch { return NextResponse.json({ error: 'อ่านผลจาก AI ไม่สำเร็จ ลองถ่ายใหม่ให้ชัดขึ้น' }, { status: 502 }); }

  let tid = (mode === 'invoice' ? out.seller_tax_id : out.tax_id)?.replace(/\D/g, '') || null;
  if (mode === 'invoice' && tid === COMPANY.taxId) { tid = null; warnings.push('ไม่พบเลขผู้เสียภาษีของผู้ขายในเอกสาร (เลขที่พบเป็นของบริษัทเรา)'); }
  if (tid && !validTaxId(tid)) warnings.push('เลขผู้เสียภาษีไม่ผ่านการตรวจ check digit ตรวจกับเอกสารอีกครั้ง');
  if (mode === 'invoice') {
    out.seller_tax_id = tid; out.doc_date = toIsoDate(out.doc_date);
    const { base_amount: b, vat_amount: v, total_amount: t } = out;
    if (b != null && v != null && Math.abs(Math.round(b * 7) / 100 - v) > 0.06) warnings.push('VAT ไม่เท่ากับ 7% ของมูลค่า (อาจเป็นสินค้าผสมยกเว้นภาษี หรืออ่านผิด)');
    if (b != null && v != null && t != null && Math.abs(b + v - t) > 0.02) warnings.push('มูลค่า + VAT ไม่เท่ากับยอดรวม');
    if (b == null && t != null) { out.base_amount = Math.round((t - (t * 7) / 107) * 100) / 100; warnings.push('ไม่พบมูลค่าก่อนภาษี คำนวณย้อนจากยอดรวม'); }
  } else out.tax_id = tid;
  return NextResponse.json({ data: out, warnings });
}
