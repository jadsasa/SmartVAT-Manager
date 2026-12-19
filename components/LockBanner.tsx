import { Lock } from 'lucide-react';
export default function LockBanner({ tm }: { tm: string }) {
  return (
    <div className="glass p-3 text-sm flex items-center gap-2 warn" role="status">
      <Lock size={16} /> เดือนภาษี {tm} ถูกล็อกแล้ว เพิ่ม/แก้ไข/ลบรายการไม่ได้ (ปลดล็อกได้ที่หน้า "สรุป ภ.พ.30")
    </div>
  );
}
