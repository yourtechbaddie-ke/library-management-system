import type { Metadata } from 'next';
import './capstone.css';
import { Providers } from './components/Providers';
import { AppShell } from './components/AppShell';

export const metadata: Metadata = {
  title: 'Midnight Library | The Art of Discovery',
  description:
    'Discover copyright-free classics live from Open Library, read complete public-domain chapters, manage library inventory, request loans, and reserve quiet study spaces.',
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