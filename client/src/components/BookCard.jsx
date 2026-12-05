import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function BookCard({ book }) {
  const genreName = book.genre?.name || 'Library collection';
  const { books, addBook, removeBook } = useReadingList();
  const saved = books.some((item) => String(item.id) === String(book.id));

  return (
    <article className="book-card">
      <Link className="book-card-link" to={`/books/${book.id}`} aria-label={`View details for ${book.title}`}>
        <div className="book-cover" aria-label={`Cover of ${book.title}`} style={{ position: 'relative', overflow: 'hidden' }}>
          <img src={`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(book.isbn)}-L.jpg`} alt={`Cover of ${book.title}`} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <span className="cover-kicker">MIDNIGHT LIBRARY</span>
          <span className="cover-rule" />
          <strong>{book.title}</strong>
          <span className="cover-author">{book.author}</span>
          <span className="cover-seal">✦</span>
        </div>
        <div className="book-card-info">
          <span className="genre-label">{genreName}</span>
          <h2>{book.title}</h2>
          <p>{book.author}</p>
          <div className="book-meta">
            <span>{book.publishedYear}</span>
            <span>{Number(book.copies) > 0 ? `${book.copies} copies` : 'No copies listed'}</span>
          </div>
        </div>
      </Link>
      <button className="save-book-button" type="button" onClick={() => saved ? removeBook(book.id) : addBook(book)} aria-pressed={saved}>
        {saved ? '✓ Saved to reading list' : '+ Add to reading list'}
      </button>
    </article>
  );
}
