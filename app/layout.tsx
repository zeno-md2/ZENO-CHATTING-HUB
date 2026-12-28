import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ZENO CHATTING HUB',
  description: 'Chat · Connect · Share',
  applicationName: 'ZENO CHATTING HUB',
  icons: { icon: '/zeno-logo.png', apple: '/zeno-logo.png' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
