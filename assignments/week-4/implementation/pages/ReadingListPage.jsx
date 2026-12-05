import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function ReadingListPage() {
  const { books, removeBook, clearList } = useReadingList();

  return (
    <main className="page-container content-page">
      <div className="section-heading">
        <div><span className="eyebrow">YOUR PERSONAL SHELF</span><h1>Reading list</h1></div>
        {books.length > 0 && <button className="text-button" type="button" onClick={clearList}>Clear list</button>}
      </div>
      {books.length === 0 ? (
        <div className="state-panel"><h2>Your shelf is waiting.</h2><p>Save books from the catalogue and they will appear here.</p><Link className="button button-dark" to="/">Explore the collection</Link></div>
      ) : (
        <div className="saved-book-list">
          {books.map((book) => (
            <article className="saved-book" key={book.id}>
              <div><span className="genre-label">{book.genre?.name || 'Library collection'}</span><h2><Link to={`/books/${book.id}`}>{book.title}</Link></h2><p>{book.author}</p></div>
              <button className="text-button" type="button" onClick={() => removeBook(book.id)} aria-label={`Remove ${book.title} from reading list`}>Remove</button>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
