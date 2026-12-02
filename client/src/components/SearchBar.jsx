import { useEffect, useState } from 'react';

export default function SearchBar({ onSearch, delay = 350 }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      onSearch(value.trim());
    }, delay);

    return () => window.clearTimeout(timeoutId);
  }, [value, delay, onSearch]);

  return (
    <label className="search-control">
      <span aria-hidden="true">⌕</span>
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search by title or author…"
        aria-label="Search books by title or author"
      />
      {value && (
        <button type="button" className="clear-search" onClick={() => setValue('')} aria-label="Clear search">
          ×
        </button>
      )}
    </label>
  );
}
