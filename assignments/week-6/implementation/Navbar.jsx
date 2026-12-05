import { Link, NavLink } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { count } = useReadingList();
  const { isAuthenticated, logout } = useAuth();

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="Midnight Library home">
        <span className="brand-mark">M</span>
        <span>
          <strong>Midnight <em>Library</em></strong>
          <small>THE ART OF DISCOVERY</small>
        </span>
      </Link>
      <nav className="primary-nav" aria-label="Main navigation">
        <NavLink to="/">Catalogue</NavLink>
        <NavLink to="/reading-list" className="reading-list-link">Reading list <span className="reading-count">{count}</span></NavLink>
        <NavLink to="/spaces/book">Book a space</NavLink>
        {isAuthenticated
          ? <button className="nav-action" type="button" onClick={logout}>Log out</button>
          : <NavLink to="/login">Log in</NavLink>}
      </nav>
    </header>
  );
}
