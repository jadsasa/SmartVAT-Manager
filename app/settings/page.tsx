'use client';
import AppShell from '@/components/AppShell';
import { ThemeSettings } from '@/components/ThemePanel';

export default function SettingsPage() {
  return <AppShell title="ตั้งค่า" sub="ธีมและหน้าตา (จำไว้เฉพาะเครื่องนี้)"><section className="glass card-pad"><ThemeSettings /></section></AppShell>;
}
