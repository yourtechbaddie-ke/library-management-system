'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  clearUserReadingList,
  listUserReadingList,
  removeBookFromUserReadingList,
  saveBookToUserReadingList,
} from '../lib/firestore-data';
import type { Book } from '../lib/types';
import { useAuth } from './AuthProvider';

type ReadingListContextValue = {
  books: Book[];
  ready: boolean;
  syncing: boolean;
  contains: (id: string) => boolean;
  toggle: (book: Book) => void;
  remove: (id: string) => void;
  clear: () => void;
};

type ReadingListAction =
  | { type: 'HYDRATE_LIST'; payload: Book[] }
  | { type: 'ADD_BOOK'; payload: Book }
  | { type: 'REMOVE_BOOK'; payload: string }
  | { type: 'CLEAR_LIST' };

const STORAGE_KEY = 'midnight-library-reading-list';
const ReadingListContext = createContext<ReadingListContextValue | undefined>(undefined);

function readingListReducer(state: Book[], action: ReadingListAction): Book[] {
  switch (action.type) {
    case 'HYDRATE_LIST': {
      const seen = new Set<string>();
      const merged: Book[] = [];
      for (const item of action.payload) {
        if (item && typeof item.id === 'string' && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
      return merged;
    }
    case 'ADD_BOOK':
      if (state.some((item) => item.id === action.payload.id)) return state;
      return [action.payload, ...state];
    case 'REMOVE_BOOK':
      return state.filter((item) => item.id !== action.payload);
    case 'CLEAR_LIST':
      return [];
    default:
      return state;
  }
}

export function ReadingListProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const [books, dispatch] = useReducer(readingListReducer, []);
  const booksRef = useRef<Book[]>(books);
  booksRef.current = books;
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Hydrate from localStorage on first client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          dispatch({ type: 'HYDRATE_LIST', payload: parsed });
        }
      }
    } catch {
      // Browser storage is optional; the list remains usable in memory.
    } finally {
      setReady(true);
    }
  }, []);

  // Sync with backend reading list when signed in
  useEffect(() => {
    if (!ready || !authReady || !user) return;
    let active = true;
    setSyncing(true);

    void listUserReadingList(user.id)
      .then((remoteBooks) => {
        if (!active) return;
        dispatch({
          type: 'HYDRATE_LIST',
          payload: [...remoteBooks, ...booksRef.current],
        });
      })
      .catch(() => {
        // Keep local list usable even if offline
      })
      .finally(() => {
        if (active) setSyncing(false);
      });

    return () => {
      active = false;
    };
  }, [user, authReady, ready]);

  // Persist locally on every change
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch {
      // Storage may be disabled in private mode
    }
  }, [books, ready]);

  const contains = useCallback((id: string) => books.some((book) => book.id === id), [books]);

  const toggle = useCallback(
    (book: Book) => {
      const alreadySaved = books.some((item) => item.id === book.id);
      if (alreadySaved) {
        dispatch({ type: 'REMOVE_BOOK', payload: book.id });
        if (user) void removeBookFromUserReadingList(user.id, book.id).catch(() => undefined);
      } else {
        dispatch({ type: 'ADD_BOOK', payload: book });
        if (user) void saveBookToUserReadingList(user.id, book).catch(() => undefined);
      }
    },
    [books, user],
  );

  const remove = useCallback(
    (id: string) => {
      dispatch({ type: 'REMOVE_BOOK', payload: id });
      if (user) void removeBookFromUserReadingList(user.id, id).catch(() => undefined);
    },
    [user],
  );

  const clear = useCallback(() => {
    dispatch({ type: 'CLEAR_LIST' });
    if (user) void clearUserReadingList(user.id).catch(() => undefined);
  }, [user]);

  const value = useMemo(
    () => ({ books, ready, syncing, contains, toggle, remove, clear }),
    [books, ready, syncing, contains, toggle, remove, clear],
  );

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const value = useContext(ReadingListContext);
  if (!value) throw new Error('useReadingList must be used inside ReadingListProvider');
  return value;
}
