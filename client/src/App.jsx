import { Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ReadingListProvider } from './context/ReadingListContext.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReadingListPage from './pages/ReadingListPage.jsx';
import SpaceBookingPage from './pages/SpaceBookingPage.jsx';

function NotFound() {
  return (
    <main className="page-container state-page">
      <h1>Page not found</h1>
      <p>The page you requested does not exist.</p>
      <Link className="text-link" to="/">Return to the catalogue</Link>
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ReadingListProvider>
        <div className="app-shell">
          <Navbar />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/books/:id" element={<BookDetail />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/reading-list" element={<ProtectedRoute><ReadingListPage /></ProtectedRoute>} />
            <Route path="/spaces/book" element={<ProtectedRoute><SpaceBookingPage /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <footer className="site-footer">
            MIDNIGHT LIBRARY <span>Read slowly. Discover endlessly.</span>
          </footer>
        </div>
      </ReadingListProvider>
    </AuthProvider>
  );
}
