'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Book } from '../lib/types';

type ReadingListContextValue = {
  books: Book[];
  ready: boolean;
  contains: (id: number) => boolean;
  toggle: (book: Book) => void;
  remove: (id: number) => void;
};

const STORAGE_KEY = 'midnight-library-reading-list';
const ReadingListContext = createContext<ReadingListContextValue | undefined>(undefined);

export function ReadingListProvider({ children }: { children: ReactNode }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setBooks(parsed.filter((item) => item && Number.isInteger(item.id)));
      }
    } catch {
      // Private browsing or storage restrictions should not prevent catalogue use.
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch {
      // The reading list remains usable in memory if browser storage is unavailable.
    }
  }, [books, ready]);

  const contains = useCallback((id: number) => books.some((book) => book.id === id), [books]);
  const toggle = useCallback((book: Book) => {
    setBooks((current) => current.some((item) => item.id === book.id)
      ? current.filter((item) => item.id !== book.id)
      : [...current, book]);
  }, []);
  const remove = useCallback((id: number) => setBooks((current) => current.filter((book) => book.id !== id)), []);

  const value = useMemo(() => ({ books, ready, contains, toggle, remove }), [books, ready, contains, toggle, remove]);
  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const value = useContext(ReadingListContext);
  if (!value) throw new Error('useReadingList must be used inside ReadingListProvider');
  return value;
}