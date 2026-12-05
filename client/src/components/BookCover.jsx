import { useState } from 'react';

function normalizeTitle(value = '') {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function secureImageUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

/**
 * Uses an ISBN cover first, then an exact-title Open Library match, and finally
 * a matching Google Books edition. The designed jacket remains as a graceful
 * fallback when no trustworthy cover image is available.
 */
export default function BookCover({ book, className = '' }) {
  const [imageUrl, setImageUrl] = useState(
    book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(book.isbn)}-L.jpg?default=false`
      : ''
  );
  const [hasCover, setHasCover] = useState(false);
  const [fallbackStage, setFallbackStage] = useState(0);

  async function findGoogleBooksCover() {
    try {
      const query = new URLSearchParams({
        q: `intitle:${book.title} inauthor:${book.author}`,
        maxResults: '5',
        printType: 'books',
      });
      const response = await fetch(`https://www.googleapis.com/books/v1/volumes?${query}`);
      if (!response.ok) return false;
      const payload = await response.json();
      const expectedTitle = normalizeTitle(book.title);
      const candidates = (payload.items || [])
        .map((item) => item.volumeInfo)
        .filter((volume) => {
          const title = normalizeTitle(volume?.title);
          return volume?.imageLinks && (title === expectedTitle || title.startsWith(expectedTitle));
        });
      const volume = candidates[0];
      const cover = secureImageUrl(
        volume?.imageLinks?.extraLarge ||
        volume?.imageLinks?.large ||
        volume?.imageLinks?.medium ||
        volume?.imageLinks?.thumbnail ||
        volume?.imageLinks?.smallThumbnail
      );
      if (!cover) return false;
      setImageUrl(cover);
      return true;
    } catch (error) {
      console.warn('Google Books cover lookup failed.', error);
      return false;
    }
  }

  async function findAlternativeCover() {
    if (fallbackStage >= 2) {
      setFallbackStage(3);
      return;
    }

    if (fallbackStage === 0) {
      setFallbackStage(1);
      try {
        const params = new URLSearchParams({
          title: book.title,
          author: book.author,
          limit: '10',
          fields: 'cover_i,title,author_name',
        });
        const response = await fetch(`https://openlibrary.org/search.json?${params}`);
        if (response.ok) {
          const payload = await response.json();
          const expectedTitle = normalizeTitle(book.title);
          const match = (payload.docs || []).find((item) => {
            const title = normalizeTitle(item.title);
            return item.cover_i && (title === expectedTitle || title.startsWith(expectedTitle));
          });
          if (match?.cover_i) {
            setImageUrl(`https://covers.openlibrary.org/b/id/${match.cover_i}-L.jpg?default=false`);
            return;
          }
        }
      } catch (error) {
        console.warn('Open Library cover lookup failed.', error);
      }
    }

    setFallbackStage(2);
    await findGoogleBooksCover();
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
      {imageUrl && fallbackStage < 3 && (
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
      )}
    </div>
  );
}
