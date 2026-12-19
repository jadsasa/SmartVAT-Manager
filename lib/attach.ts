import { supabase } from '@/lib/supabase';

export const ATT_BUCKET = 'attachments';
const safe = (n: string) => n.replace(/[^\w.\-]+/g, '_').slice(-80);

/** อัปโหลดไฟล์แนบ คืน path ที่เก็บ */
export async function uploadAttachment(folder: string, file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 10 MB');
  const path = `${folder}/${Date.now()}-${safe(file.name)}`;
  const { error } = await supabase.storage.from(ATT_BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) throw new Error(error.message);
  return path;
}
export async function openAttachment(path: string) {
  const { data, error } = await supabase.storage.from(ATT_BUCKET).createSignedUrl(path, 120);
  if (error || !data) throw new Error(error?.message || 'เปิดไฟล์ไม่ได้');
  window.open(data.signedUrl, '_blank', 'noopener');
}
export async function removeAttachment(path: string) {
  await supabase.storage.from(ATT_BUCKET).remove([path]);
}
