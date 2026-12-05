import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';

const STORAGE_KEY = 'midnight-library-reading-list';
const ReadingListContext = createContext(null);

function restoreReadingList() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((book) => book && book.id != null) : [];
  } catch {
    return [];
  }
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK': {
      const book = action.payload;
      if (!book || book.id == null || state.some((item) => String(item.id) === String(book.id))) return state;
      return [...state, book];
    }
    case 'REMOVE_BOOK':
      return state.filter((book) => String(book.id) !== String(action.payload));
    case 'CLEAR_LIST':
      return [];
    default:
      return state;
  }
}

export function ReadingListProvider({ children }) {
  const [books, dispatch] = useReducer(readingListReducer, undefined, restoreReadingList);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch (error) {
      console.warn('Reading list could not be saved in this browser.', error);
    }
  }, [books]);

  const value = useMemo(() => ({
    books,
    count: books.length,
    addBook: (book) => dispatch({ type: 'ADD_BOOK', payload: book }),
    removeBook: (bookId) => dispatch({ type: 'REMOVE_BOOK', payload: bookId }),
    clearList: () => dispatch({ type: 'CLEAR_LIST' }),
  }), [books]);

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) throw new Error('useReadingList must be used inside ReadingListProvider.');
  return context;
}
