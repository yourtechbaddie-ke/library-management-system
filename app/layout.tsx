import type { Metadata } from 'next';
import './globals.css';
import './capstone.css';
import { Providers } from './components/Providers';
import { AppShell } from './components/AppShell';

export const metadata: Metadata = {
  title: 'Midnight Library | The Art of Discovery',
  description: 'Discover books, manage your reading life, request loans and reserve library spaces.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}