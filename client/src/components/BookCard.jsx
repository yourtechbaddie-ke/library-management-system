import { Link } from 'react-router-dom';

export default function BookCard({ book }) {
  const genreName = book.genre?.name || 'Library collection';

  return (
    <article className="book-card">
      <Link className="book-card-link" to={`/books/${book.id}`} aria-label={`View details for ${book.title}`}>
        <div className="book-cover" aria-hidden="true">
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
    </article>
  );
}
