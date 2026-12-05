import { useState } from 'react';

/**
 * Displays the real jacket where Open Library has one. ISBN lookup is tried
 * first; title + author search supplies a cover ID when the ISBN edition has
 * no jacket in the Covers archive.
 */
export default function BookCover({ book, className = '' }) {
  const [imageUrl, setImageUrl] = useState(
    `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(book.isbn || '')}-L.jpg?default=false`
  );
  const [hasCover, setHasCover] = useState(false);
  const [searched, setSearched] = useState(false);

  async function findAlternativeCover() {
    if (searched) return;
    setSearched(true);
    try {
      const params = new URLSearchParams({
        title: book.title,
        author: book.author,
        limit: '5',
        fields: 'cover_i,title,author_name',
      });
      const response = await fetch(`https://openlibrary.org/search.json?${params}`);
      if (!response.ok) return;
      const payload = await response.json();
      const match = (payload.docs || []).find((item) => item.cover_i);
      if (match?.cover_i) {
        setImageUrl(`https://covers.openlibrary.org/b/id/${match.cover_i}-L.jpg?default=false`);
      }
    } catch (error) {
      console.warn('A book cover could not be retrieved.', error);
    }
  }

  return (
    <div className={className} aria-label={`Cover of ${book.title}`} style={{ position: 'relative', overflow: 'hidden' }}>
      {!hasCover && (
        <>
          <span className="cover-kicker">MIDNIGHT LIBRARY</span>
          <span className="cover-rule" />
          <strong>{book.title}</strong>
          <span className="cover-author">{book.author}</span>
          <span className="cover-seal">✦</span>
        </>
      )}
      <img
        key={imageUrl}
        src={imageUrl}
        alt={`Cover of ${book.title} by ${book.author}`}
        loading="lazy"
        onLoad={() => setHasCover(true)}
        onError={findAlternativeCover}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: hasCover ? 'block' : 'none',
        }}
      />
    </div>
  );
}
