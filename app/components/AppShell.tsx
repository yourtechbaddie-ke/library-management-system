'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Component, ErrorInfo, ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { useReadingList } from './ReadingListProvider';

const links = [
  { href: '/', label: 'All books' },
  { href: '/reading-list', label: 'Reading list' },
  { href: '/my-library', label: 'My library' },
  { href: '/spaces', label: 'Study spaces' },
];

type BoundaryState = { hasError: boolean; message: string };

class PageErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Midnight Library UI boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-state" role="alert">
          <strong>Something interrupted this view.</strong>
          <p>{this.state.message}</p>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const { books } = useReadingList();

  async function handleSignOut() {
    await signOut();
    router.push('/');
    router.refresh();
  }

  return (
    <div className="app-frame">
      <header className="site-header">
        <Link href="/" className="brand-lockup" aria-label="Midnight Library home">
          <span className="brand-seal">M</span>
          <span>
            <strong>
              Midnight <em>Library</em>
            </strong>
            <small>THE ART OF DISCOVERY</small>
          </span>
        </Link>

        <nav className="primary-nav" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href ? 'nav-link active' : 'nav-link'}
            >
              {link.label}
              {link.href === '/reading-list' && books.length > 0 ? (
                <span className="nav-count">{books.length}</span>
              ) : null}
            </Link>
          ))}
          {user?.role === 'LIBRARIAN' ? (
            <Link
              href="/admin"
              className={pathname.startsWith('/admin') ? 'nav-link active' : 'nav-link'}
            >
              Operations
            </Link>
          ) : null}
        </nav>

        <div className="header-actions">
          {loading ? (
            <span className="muted-small">Checking session…</span>
          ) : user ? (
            <>
              <Link href={user.role === 'LIBRARIAN' ? '/admin' : '/my-library'} className="account-label" title={user.email}>
                {user.name}
              </Link>
              <button type="button" className="button button-quiet" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link className="button button-quiet" href="/login">
                Sign in
              </Link>
              <Link className="button button-gold" href="/register">
                Join library
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="page-content">
        <PageErrorBoundary>{children}</PageErrorBoundary>
      </main>

      <footer className="site-footer">
        <span>MIDNIGHT LIBRARY · PUBLIC-DOMAIN ARCHIVE &amp; READING ROOM</span>
        <span>Open Library live catalogue · Library holdings &amp; reservations</span>
      </footer>
    </div>
  );
}