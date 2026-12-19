import './globals.css';
import ThemePanel from '@/components/ThemePanel';
import { THEME_BOOT } from '@/lib/theme';

export const metadata = {
  title: 'Smart VAT Manager — เจเจ แอนด์ เอ็ม อินเตอร์เนชั่นแนล',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="dark" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="antialiased">
        {children}
        <ThemePanel />
      </body>
    </html>
  );
}
