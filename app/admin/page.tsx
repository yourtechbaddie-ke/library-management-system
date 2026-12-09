'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import type { Book, Genre } from '../lib/types';
import { useAuth } from '../components/AuthProvider';

type Borrow = { id: string; status: string; requestedAt: string; user?: { name: string; email: string } | null; book?: Book | null };
type Booking = { id: string; startAt: string; endAt: string; status: string; purpose?: string | null; user?: { name: string; email: string } | null; space?: { name: string; location?: string | null } | null };
type Space = { id: string; name: string; capacity: number; location?: string | null };
type Tab = 'books' | 'borrows' | 'bookings' | 'spaces' | 'genres';
const statuses = ['REQUESTED', 'APPROVED', 'REJECTED', 'BORROWED', 'RETURNED'];

export default function AdminPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('books');
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [borrows, setBorrows] = useState<Borrow[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [book, setBook] = useState({ title: '', author: '', isbn: '', publishedYear: '', copies: '1', genreId: '' });
  const [space, setSpace] = useState({ name: '', description: '', capacity: '1', location: '' });
  const [genreName, setGenreName] = useState('');

  const load = useCallback(async () => {
    if (user?.role !== 'LIBRARIAN') return;
    setBusy(true); setError('');
    try {
      const [b, g, r, k, s] = await Promise.all([
        apiFetch<{ data: Book[] }>('/books?limit=32'), apiFetch<Genre[]>('/genres'),
        apiFetch<Borrow[]>('/borrow-requests'), apiFetch<Booking[]>('/bookings'), apiFetch<Space[]>('/spaces'),
      ]);
      setBooks(b.data || []); setGenres(g); setBorrows(r); setBookings(k); setSpaces(s);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load library operations.'); }
    finally { setBusy(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function addBook(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await apiFetch('/books', { method: 'POST', body: JSON.stringify({
        ...book, publishedYear: book.publishedYear ? Number(book.publishedYear) : undefined,
        copies: Number(book.copies), genreId: book.genreId || undefined, isbn: book.isbn || undefined,
      }) });
      setBook({ title: '', author: '', isbn: '', publishedYear: '', copies: '1', genreId: '' });
      setNotice('Librarian-managed book record added.'); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not add the book.'); }
    finally { setBusy(false); }
  }

  async function updateBorrow(id: string, status: string) {
    setBusy(true); setError('');
    try { await apiFetch('/borrow-requests/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ status }) }); setNotice('Borrow request updated.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update the request.'); }
    finally { setBusy(false); }
  }

  async function addSpace(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await apiFetch('/spaces', { method: 'POST', body: JSON.stringify({ ...space, capacity: Number(space.capacity) }) }); setSpace({ name: '', description: '', capacity: '1', location: '' }); setNotice('Study space created.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create the space.'); }
    finally { setBusy(false); }
  }

  async function addGenre(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await apiFetch('/genres', { method: 'POST', body: JSON.stringify({ name: genreName }) }); setGenreName(''); setNotice('Genre created.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create the genre.'); }
    finally { setBusy(false); }
  }

  if (loading) return <p className="muted-small">Checking librarian access…</p>;
  if (!user) return <div className="panel"><span className="eyebrow">LIBRARIAN ACCESS</span><h1 className="page-heading">Library operations.</h1><p>Sign in with an approved librarian account to manage the collection and member activity.</p><Link className="button button-gold" href="/login">Sign in</Link></div>;
  if (user.role !== 'LIBRARIAN') return <div className="error-state"><strong>Access restricted.</strong><p>This workspace is available to librarian accounts only.</p><Link href="/" className="back-link">Return to the catalogue</Link></div>;

  return <section>
    <span className="eyebrow">LIBRARIAN WORKSPACE</span><h1 className="page-heading">Library operations.</h1>
    <p className="section-subtitle">Manage member requests, spaces, subjects and librarian-managed catalogue records. External public-domain titles remain attributed to their source.</p>
    <div className="stats-row" style={{ marginTop: 22 }}>
      <article className="stat-card"><small>LIVE TITLES LOADED</small><strong>{books.length}</strong><span>External catalogue results</span></article>
      <article className="stat-card"><small>ACCESS REQUESTS</small><strong>{borrows.length}</strong><span>Member book requests</span></article>
      <article className="stat-card"><small>SPACE BOOKINGS</small><strong>{bookings.length}</strong><span>Member reservations</span></article>
    </div>
    {error ? <div className="error-state" role="alert">{error}</div> : null}
    {notice ? <div className="panel" role="status">{notice}</div> : null}
    <div className="admin-tabs" role="tablist" aria-label="Librarian sections">
      {(['books', 'borrows', 'bookings', 'spaces', 'genres'] as Tab[]).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? 'admin-tab active' : 'admin-tab'} onClick={() => setTab(item)}>{item === 'borrows' ? 'Book requests' : item[0].toUpperCase() + item.slice(1)}</button>)}
      <button className="button button-quiet" style={{ marginLeft: 'auto' }} disabled={busy} onClick={() => void load()}>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </div>

    {tab === 'books' ? <>
      <form className="admin-form" onSubmit={addBook}>
        <span className="eyebrow">ADD A LIBRARIAN-MANAGED RECORD</span>
        <div className="admin-form-grid">
          <label>Book title<input className="field" required value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} /></label>
          <label>Author<input className="field" required value={book.author} onChange={(e) => setBook({ ...book, author: e.target.value })} /></label>
          <label>ISBN (optional)<input className="field" value={book.isbn} onChange={(e) => setBook({ ...book, isbn: e.target.value })} /></label>
          <label>Published year<input className="field" type="number" min="0" value={book.publishedYear} onChange={(e) => setBook({ ...book, publishedYear: e.target.value })} /></label>
          <label>Copies<input className="field" type="number" min="0" value={book.copies} onChange={(e) => setBook({ ...book, copies: e.target.value })} /></label>
          <label>Subject<select value={book.genreId} onChange={(e) => setBook({ ...book, genreId: e.target.value })}><option value="">No subject selected</option>{genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}</select></label>
        </div>
        <button className="button button-gold" type="submit" disabled={busy}>Add catalogue record</button>
      </form>
      <div className="data-list">
        {books.map((item) => <article className="data-row" key={item.id}><div><strong>{item.title}</strong><small>{item.author} · {item.source || 'Live catalogue'}</small></div><span className="muted-small">{item.publicDomainCandidate ? 'Public-domain candidate' : 'Source rights review'}</span></article>)}
      </div>
    </> : null}

    {tab === 'borrows' ? <div className="data-list">
      {borrows.length ? borrows.map((item) => <article className="data-row" key={item.id}>
        <div><strong>{item.book?.title || 'Book request'}</strong><small>{item.user?.name || 'Member'} · {item.user?.email || ''} · {new Date(item.requestedAt).toLocaleString()}</small></div>
        <select value={item.status} onChange={(e) => void updateBorrow(item.id, e.target.value)} disabled={busy}>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
      </article>) : <div className="empty-state">No book requests have been submitted yet.</div>}
    </div> : null}

    {tab === 'bookings' ? <div className="data-list">
      {bookings.length ? bookings.map((item) => <article className="data-row" key={item.id}>
        <div><strong>{item.space?.name || 'Library space'}</strong><small>{item.user?.name || 'Member'} · {item.user?.email || ''}</small><small>{new Date(item.startAt).toLocaleString()} – {new Date(item.endAt).toLocaleTimeString()} · {item.purpose || 'Study session'}</small></div>
        <span className="status-pill">{item.status}</span>
      </article>) : <div className="empty-state">No study-space bookings yet.</div>}
    </div> : null}

    {tab === 'spaces' ? <>
      <form className="admin-form" onSubmit={addSpace}>
        <span className="eyebrow">CREATE A STUDY SPACE</span>
        <div className="admin-form-grid">
          <label>Name<input className="field" required value={space.name} onChange={(e) => setSpace({ ...space, name: e.target.value })} /></label>
          <label>Location<input className="field" value={space.location} onChange={(e) => setSpace({ ...space, location: e.target.value })} /></label>
          <label>Capacity<input className="field" type="number" min="1" required value={space.capacity} onChange={(e) => setSpace({ ...space, capacity: e.target.value })} /></label>
          <label>Description<input className="field" value={space.description} onChange={(e) => setSpace({ ...space, description: e.target.value })} /></label>
        </div>
        <button className="button button-gold" type="submit" disabled={busy}>Create space</button>
      </form>
      <div className="data-list">{spaces.map((item) => <article className="data-row" key={item.id}><div><strong>{item.name}</strong><small>{item.location || 'Library'} · {item.capacity} seats</small></div><span className="status-pill">ACTIVE</span></article>)}</div>
    </> : null}

    {tab === 'genres' ? <>
      <form className="admin-form" onSubmit={addGenre}>
        <span className="eyebrow">ADD A SUBJECT LABEL</span>
        <label>Subject name<input className="field" required value={genreName} onChange={(e) => setGenreName(e.target.value)} /></label>
        <button className="button button-gold" type="submit" disabled={busy}>Add subject</button>
      </form>
      <div className="data-list">{genres.map((item) => <article className="data-row" key={item.id}><strong>{item.name}</strong><span className="muted-small">{item.source || 'Catalogue'}</span></article>)}</div>
    </> : null}
  </section>;
}