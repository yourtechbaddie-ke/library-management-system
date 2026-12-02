import { Link, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Midnight Library home">
          <span className="brand-mark">M</span>
          <span>
            <strong>Midnight <em>Library</em></strong>
            <small>THE ART OF DISCOVERY</small>
          </span>
        </Link>
        <span className="header-note">A PLACE FOR EVERY STORY</span>
      </header>

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/books/:id" element={<BookDetail />} />
        <Route path="*" element={
          <main className="page-container state-page">
            <h1>Page not found</h1>
            <p>The page you requested does not exist.</p>
            <Link className="text-link" to="/">Return to the catalogue</Link>
          </main>
        } />
      </Routes>

      <footer className="site-footer">
        MIDNIGHT LIBRARY <span>Read slowly. Discover endlessly.</span>
      </footer>
    </div>
  );
}
