'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import {
  createCustomGenre,
  createInventoryBook,
  createSpace,
  deleteCustomGenre,
  deleteInventoryBook,
  ingestLiveBooksToFirestore,
  listAllBookings,
  listAllBorrowRequests,
  listCustomGenres,
  listInventoryBooks,
  listSpaces,
  toggleSpaceActive,
  updateBookingStatus,
  updateBorrowRequestStatus,
  updateInventoryBookCopies,
} from '../lib/firestore-data';
import type { Book, BorrowRequestRecord, Genre, Space, SpaceBooking } from '../lib/types';
import { useAuth } from '../components/AuthProvider';

type Tab = 'books' | 'borrows' | 'bookings' | 'spaces' | 'genres';
const borrowStatuses = ['REQUESTED', 'APPROVED', 'REJECTED', 'BORROWED', 'RETURNED'] as const;

export default function AdminPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('books');
  const [inventoryBooks, setInventoryBooks] = useState<Book[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [borrows, setBorrows] = useState<BorrowRequestRecord[]>([]);
  const [bookings, setBookings] = useState<SpaceBooking[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    isbn: '',
    publishedYear: '',
    copies: '2',
    genreName: '',
    description: '',
  });
  const [spaceForm, setSpaceForm] = useState({
    name: '',
    description: '',
    capacity: '4',
    location: '',
  });
  const [genreName, setGenreName] = useState('');
  const [ingestForm, setIngestForm] = useState({
    targetCount: '60',
    search: '',
    defaultCopies: '2',
  });
  const [ingestProgress, setIngestProgress] = useState<{
    fetched: number;
    created: number;
    skipped: number;
  } | null>(null);

  const load = useCallback(async () => {
    if (user?.role !== 'LIBRARIAN') return;
    setBusy(true);
    setError('');
    try {
      const [inv, g, r, k, s, liveRes] = await Promise.all([
        listInventoryBooks(),
        listCustomGenres(),
        listAllBorrowRequests(),
        listAllBookings(),
        listSpaces(false),
        apiFetch<{ data: Book[] }>('/books?limit=60').catch(() => ({ data: [] as Book[] })),
      ]);
      setInventoryBooks(inv);
      setGenres(g);
      setBorrows(r);
      setBookings(k);
      setSpaces(s);
      setLiveCount(liveRes.data?.length || 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load library operations.');
    } finally {
      setBusy(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addBook(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createInventoryBook(user.id, {
        title: bookForm.title,
        author: bookForm.author,
        isbn: bookForm.isbn || undefined,
        publishedYear: bookForm.publishedYear ? Number(bookForm.publishedYear) : undefined,
        copies: Number(bookForm.copies || 1),
        genreName: bookForm.genreName || undefined,
        description: bookForm.description || undefined,
      });
      setBookForm({
        title: '',
        author: '',
        isbn: '',
        publishedYear: '',
        copies: '2',
        genreName: '',
        description: '',
      });
      setNotice('Inventory book saved to the library catalogue.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add the inventory book.');
    } finally {
      setBusy(false);
    }
  }

  async function runLiveIngestion(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setError('');
    setNotice('');
    setIngestProgress({ fetched: 0, created: 0, skipped: 0 });
    try {
      const result = await ingestLiveBooksToFirestore(user.id, {
        targetCount: Number(ingestForm.targetCount || 60),
        search: ingestForm.search.trim() || undefined,
        defaultCopies: Number(ingestForm.defaultCopies || 2),
        onProgress: (progress) => setIngestProgress(progress),
      });
      setNotice(
        `Ingested ${result.created} copyright-free books from Open Library into the library inventory (${result.skipped} already in inventory, ${result.totalInventory} total holdings).`,
      );
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not ingest copyright-free books from Open Library.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function adjustCopies(bookId: string, nextCopies: number) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateInventoryBookCopies(bookId, Math.max(0, nextCopies));
      setNotice('Book copy count updated.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update copies.');
    } finally {
      setBusy(false);
    }
  }

  async function removeInventoryBook(bookId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await deleteInventoryBook(bookId);
      setNotice('Inventory record removed from the library catalogue.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete record.');
    } finally {
      setBusy(false);
    }
  }

  async function updateBorrow(
    id: string,
    status: (typeof borrowStatuses)[number],
  ) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateBorrowRequestStatus(id, status);
      setNotice('Borrow request updated.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update borrow request.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBookingStatus(id: string, status: 'CONFIRMED' | 'CANCELLED') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateBookingStatus(id, status);
      setNotice(`Booking ${status.toLowerCase()}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update booking.');
    } finally {
      setBusy(false);
    }
  }

  async function addSpace(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createSpace({
        name: spaceForm.name,
        description: spaceForm.description || undefined,
        capacity: Number(spaceForm.capacity || 1),
        location: spaceForm.location || undefined,
      });
      setSpaceForm({ name: '', description: '', capacity: '4', location: '' });
      setNotice('Study space added to the library directory.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the space.');
    } finally {
      setBusy(false);
    }
  }

  async function flipSpace(spaceId: string, currentActive: boolean) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await toggleSpaceActive(spaceId, !currentActive);
      setNotice(`Study space ${!currentActive ? 'activated' : 'paused'}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update space status.');
    } finally {
      setBusy(false);
    }
  }

  async function addGenre(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await createCustomGenre(genreName);
      setGenreName('');
      setNotice('Subject label added to the library catalogue.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the subject.');
    } finally {
      setBusy(false);
    }
  }

  async function removeGenre(id: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await deleteCustomGenre(id);
      setNotice('Subject label removed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove subject.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted-small">Checking librarian access…</p>;
  if (!user) {
    return (
      <div className="panel">
        <span className="eyebrow">LIBRARIAN ACCESS</span>
        <h1 className="page-heading">Library operations.</h1>
        <p>Sign in with an approved librarian account to manage library holdings and member requests.</p>
        <Link className="button button-gold" href="/login?next=/admin">
          Sign in
        </Link>
      </div>
    );
  }
  if (user.role !== 'LIBRARIAN') {
    return (
      <div className="error-state">
        <strong>Access restricted.</strong>
        <p>This operations workspace is restricted to verified librarian accounts.</p>
        <Link href="/" className="back-link">
          Return to the catalogue
        </Link>
      </div>
    );
  }

  return (
    <section>
      <span className="eyebrow">LIBRARIAN WORKSPACE</span>
      <h1 className="page-heading">Library operations.</h1>
      <p className="section-subtitle">
        Manage live library inventory, member book requests, room schedules, study spaces, and
        subject classifications.
      </p>

      <div className="stats-row" style={{ marginTop: 22 }}>
        <article className="stat-card">
          <small>INVENTORY + LIVE TITLES</small>
          <strong>{inventoryBooks.length} / {liveCount}</strong>
          <span>Library holdings · live archive titles</span>
        </article>
        <article className="stat-card">
          <small>ACCESS REQUESTS</small>
          <strong>{borrows.length}</strong>
          <span>Member book requests</span>
        </article>
        <article className="stat-card">
          <small>SPACE BOOKINGS</small>
          <strong>{bookings.length}</strong>
          <span>Reservations across all rooms</span>
        </article>
      </div>

      {error ? (
        <div className="error-state" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="panel" role="status">
          {notice}
        </div>
      ) : null}

      <div className="admin-tabs" role="tablist" aria-label="Librarian sections">
        {(['books', 'borrows', 'bookings', 'spaces', 'genres'] as Tab[]).map((item) => (
          <button
            key={item}
            role="tab"
            type="button"
            aria-selected={tab === item}
            className={tab === item ? 'admin-tab active' : 'admin-tab'}
            onClick={() => setTab(item)}
          >
            {item === 'borrows'
              ? 'Book requests'
              : item === 'books'
                ? 'Inventory books'
                : item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
        <button
          type="button"
          className="button button-quiet"
          style={{ marginLeft: 'auto' }}
          disabled={busy}
          onClick={() => void load()}
        >
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {tab === 'books' ? (
        <>
          <form className="admin-form" onSubmit={runLiveIngestion} style={{ marginBottom: 18 }}>
            <span className="eyebrow">OPEN LIBRARY LIVE INGESTION UTILITY</span>
            <p className="muted-small" style={{ margin: 0 }}>
              Fetch live pre-1928 copyright-free works directly from Open Library and save them into
              your library inventory with deterministic deduplication (no seeded static data).
            </p>
            <div className="admin-form-grid">
              <label>
                Target book count (minimum 50)
                <select
                  value={ingestForm.targetCount}
                  onChange={(e) => setIngestForm({ ...ingestForm, targetCount: e.target.value })}
                >
                  <option value="50">50 copyright-free books</option>
                  <option value="60">60 copyright-free books</option>
                  <option value="75">75 copyright-free books</option>
                  <option value="100">100 copyright-free books</option>
                </select>
              </label>
              <label>
                Copies per ingested title
                <input
                  className="field"
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={ingestForm.defaultCopies}
                  onChange={(e) => setIngestForm({ ...ingestForm, defaultCopies: e.target.value })}
                />
              </label>
            </div>
            <label>
              Optional Open Library query / topic (leave blank for most widely published classics)
              <input
                className="field"
                placeholder="e.g. philosophy, poetry, dickens, or leave blank"
                value={ingestForm.search}
                onChange={(e) => setIngestForm({ ...ingestForm, search: e.target.value })}
              />
            </label>
            <div className="inline-actions">
              <button className="button button-gold" type="submit" disabled={busy}>
                {busy ? 'Fetching & ingesting…' : 'Fetch & ingest live books to inventory'}
              </button>
              {ingestProgress ? (
                <span className="muted-small">
                  Fetched {ingestProgress.fetched} · Saved {ingestProgress.created} · Skipped{' '}
                  {ingestProgress.skipped} existing
                </span>
              ) : null}
            </div>
          </form>

          <form className="admin-form" onSubmit={addBook}>
            <span className="eyebrow">ADD SINGLE TITLE TO LIBRARY INVENTORY</span>
            <div className="admin-form-grid">
              <label>
                Book title
                <input
                  className="field"
                  required
                  value={bookForm.title}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                />
              </label>
              <label>
                Author
                <input
                  className="field"
                  required
                  value={bookForm.author}
                  onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                />
              </label>
              <label>
                ISBN (optional)
                <input
                  className="field"
                  value={bookForm.isbn}
                  onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                />
              </label>
              <label>
                Published year
                <input
                  className="field"
                  type="number"
                  min="0"
                  max="2100"
                  value={bookForm.publishedYear}
                  onChange={(e) => setBookForm({ ...bookForm, publishedYear: e.target.value })}
                />
              </label>
              <label>
                Copies
                <input
                  className="field"
                  type="number"
                  min="0"
                  required
                  value={bookForm.copies}
                  onChange={(e) => setBookForm({ ...bookForm, copies: e.target.value })}
                />
              </label>
              <label>
                Subject
                <input
                  className="field"
                  list="inventory-subjects"
                  placeholder="e.g. Literary Fiction"
                  value={bookForm.genreName}
                  onChange={(e) => setBookForm({ ...bookForm, genreName: e.target.value })}
                />
                <datalist id="inventory-subjects">
                  {genres.map((genre) => (
                    <option key={genre.id} value={genre.name} />
                  ))}
                </datalist>
              </label>
            </div>
            <label>
              Notes / description (optional)
              <input
                className="field"
                value={bookForm.description}
                onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
              />
            </label>
            <div>
              <button className="button button-gold" type="submit" disabled={busy}>
                Save to library inventory
              </button>
            </div>
          </form>

          <div className="data-list" style={{ marginTop: 18 }}>
            {inventoryBooks.length ? (
              inventoryBooks.map((item) => (
                <article className="data-row" key={item.id}>
                  <div>
                    <strong>
                      <Link href={`/books/${encodeURIComponent(item.id)}`}>{item.title}</Link>
                    </strong>
                    <small>
                      {item.author} · {item.genre?.name || 'Library Collection'}
                      {item.isbn ? ` · ISBN ${item.isbn}` : ''}
                    </small>
                  </div>
                  <div className="inline-actions">
                    <span className="status-tag">{item.copies ?? 1} copies</span>
                    <button
                      type="button"
                      className="button button-quiet button-sm"
                      disabled={busy || (item.copies ?? 1) <= 0}
                      onClick={() => void adjustCopies(item.id, (item.copies ?? 1) - 1)}
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      className="button button-quiet button-sm"
                      disabled={busy}
                      onClick={() => void adjustCopies(item.id, (item.copies ?? 1) + 1)}
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="button button-danger button-sm"
                      disabled={busy}
                      onClick={() => void removeInventoryBook(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                No physical inventory records saved yet. Add one above or use the Open Library
                ingestion utility — live archive classics ({liveCount} loaded) remain automatically
                searchable on the main catalogue.
              </div>
            )}
          </div>
        </>
      ) : null}

      {tab === 'borrows' ? (
        <div className="data-list">
          {borrows.length ? (
            borrows.map((item) => (
              <article className="data-row" key={item.id}>
                <div>
                  <strong>{item.book?.title || item.bookTitle || 'Book request'}</strong>
                  <small>
                    {item.user?.name || item.userName || 'Member'} ·{' '}
                    {new Date(item.requestedAt).toLocaleString()}
                  </small>
                  {item.dueDate ? (
                    <small>
                      Due {new Date(item.dueDate).toLocaleDateString()} · Fine KES{' '}
                      {Number(item.fineAmount || 0).toFixed(2)}
                    </small>
                  ) : null}
                </div>
                <select
                  className="filter-select"
                  value={item.status}
                  aria-label={`Status for ${item.bookTitle}`}
                  onChange={(e) =>
                    void updateBorrow(item.id, e.target.value as (typeof borrowStatuses)[number])
                  }
                  disabled={busy}
                >
                  {borrowStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </article>
            ))
          ) : (
            <div className="empty-state">No book access requests have been submitted yet.</div>
          )}
        </div>
      ) : null}

      {tab === 'bookings' ? (
        <div className="data-list">
          {bookings.length ? (
            bookings.map((item) => (
              <article className="data-row" key={item.id}>
                <div>
                  <strong>{item.space?.name || item.spaceName || 'Library space'}</strong>
                  <small>{item.user?.name || item.userName || 'Member'}</small>
                  <small>
                    {new Date(item.startAt).toLocaleString()} –{' '}
                    {new Date(item.endAt).toLocaleTimeString()} · {item.purpose || 'Study session'}
                  </small>
                </div>
                <div className="inline-actions">
                  <span className={`status-tag ${item.status.toLowerCase()}`}>{item.status}</span>
                  {item.status !== 'CANCELLED' ? (
                    <button
                      type="button"
                      className="button button-danger button-sm"
                      disabled={busy}
                      onClick={() => void handleBookingStatus(item.id, 'CANCELLED')}
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <div className="empty-state">No study-space bookings yet.</div>
          )}
        </div>
      ) : null}

      {tab === 'spaces' ? (
        <>
          <form className="admin-form" onSubmit={addSpace}>
            <span className="eyebrow">CREATE A STUDY SPACE</span>
            <div className="admin-form-grid">
              <label>
                Room name
                <input
                  className="field"
                  required
                  value={spaceForm.name}
                  onChange={(e) => setSpaceForm({ ...spaceForm, name: e.target.value })}
                />
              </label>
              <label>
                Location
                <input
                  className="field"
                  placeholder="e.g. East Mezzanine, Floor 2"
                  value={spaceForm.location}
                  onChange={(e) => setSpaceForm({ ...spaceForm, location: e.target.value })}
                />
              </label>
              <label>
                Capacity
                <input
                  className="field"
                  type="number"
                  min="1"
                  required
                  value={spaceForm.capacity}
                  onChange={(e) => setSpaceForm({ ...spaceForm, capacity: e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  className="field"
                  value={spaceForm.description}
                  onChange={(e) => setSpaceForm({ ...spaceForm, description: e.target.value })}
                />
              </label>
            </div>
            <div>
              <button className="button button-gold" type="submit" disabled={busy}>
                Create study space
              </button>
            </div>
          </form>

          <div className="data-list" style={{ marginTop: 18 }}>
            {spaces.length ? (
              spaces.map((item) => (
                <article className="data-row" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      {item.location || 'Library'} · {item.capacity} seats
                    </small>
                  </div>
                  <div className="inline-actions">
                    <span className={`status-tag ${item.isActive ? '' : 'cancelled'}`}>
                      {item.isActive ? 'ACTIVE' : 'PAUSED'}
                    </span>
                    <button
                      type="button"
                      className="button button-quiet button-sm"
                      disabled={busy}
                      onClick={() => void flipSpace(item.id, Boolean(item.isActive))}
                    >
                      {item.isActive ? 'Pause' : 'Activate'}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">No study spaces created yet. Add your first room above.</div>
            )}
          </div>
        </>
      ) : null}

      {tab === 'genres' ? (
        <>
          <form className="admin-form" onSubmit={addGenre}>
            <span className="eyebrow">ADD A SUBJECT LABEL</span>
            <label>
              Subject name
              <input
                className="field"
                required
                value={genreName}
                onChange={(e) => setGenreName(e.target.value)}
              />
            </label>
            <div>
              <button className="button button-gold" type="submit" disabled={busy}>
                Add subject
              </button>
            </div>
          </form>

          <div className="data-list" style={{ marginTop: 18 }}>
            {genres.length ? (
              genres.map((item) => (
                <article className="data-row" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <small>{item.source || 'Library'}</small>
                  </div>
                  <button
                    type="button"
                    className="button button-danger button-sm"
                    disabled={busy}
                    onClick={() => void removeGenre(item.id)}
                  >
                    Remove
                  </button>
                </article>
              ))
            ) : (
              <div className="empty-state">
                No custom library subjects added yet. Subjects from Open Library books are indexed
                automatically on the catalogue.
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}