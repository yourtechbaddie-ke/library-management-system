'use client';

import { ReactNode } from 'react';
import { AuthProvider } from './AuthProvider';
import { ReadingListProvider } from './ReadingListProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ReadingListProvider>{children}</ReadingListProvider>
    </AuthProvider>
  );
}