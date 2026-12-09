'use client';

import type { User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { apiFetch } from './api-client';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';
import type {
  Book,
  BorrowRequestRecord,
  Genre,
  Review,
  ReviewResponse,
  Space,
  SpaceBooking,
  User,
} from './types';

export const BOOTSTRAPPED_LIBRARIAN_EMAIL = 'muhatiaregina68@gmail.com';
const FINE_RATE_PER_DAY = 50;

export function intervalsOverlap(
  requestStart: string,
  requestEnd: string,
  existingStart: string,
  existingEnd: string,
): boolean {
  return (
    new Date(existingStart).getTime() < new Date(requestEnd).getTime() &&
    new Date(existingEnd).getTime() > new Date(requestStart).getTime()
  );
}

export function calculateBorrowFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay = FINE_RATE_PER_DAY,
): number {
  const dueUtc = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const returnUtc = Date.UTC(
    returnDate.getUTCFullYear(),
    returnDate.getUTCMonth(),
    returnDate.getUTCDate(),
  );
  const overdueDays = Math.max(0, Math.floor((returnUtc - dueUtc) / 86_400_000));
  return Number((overdueDays * ratePerDay).toFixed(2));
}

export async function syncUserProfile(fbUser: FirebaseUser): Promise<User> {
  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  const displayName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Library Member')
    .trim()
    .slice(0, 120);
  const email = (fbUser.email || '').trim().toLowerCase().slice(0, 200);
  const isBootstrap = email === BOOTSTRAPPED_LIBRARIAN_EMAIL && fbUser.emailVerified;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const role: 'PATRON' | 'LIBRARIAN' = isBootstrap ? 'LIBRARIAN' : 'PATRON';
      await setDoc(ref, {
        uid: fbUser.uid,
        name: displayName,
        email,
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: fbUser.uid, name: displayName, email, role };
    }

    const existing = snap.data();
    const role: 'PATRON' | 'LIBRARIAN' =
      existing.role === 'LIBRARIAN' || isBootstrap ? 'LIBRARIAN' : 'PATRON';
    const needsRoleUpgrade = role === 'LIBRARIAN' && existing.role !== 'LIBRARIAN';
    if (existing.name !== displayName || existing.email !== email || needsRoleUpgrade) {
      await updateDoc(ref, {
        name: displayName,
        email,
        ...(needsRoleUpgrade ? { role } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    return { id: fbUser.uid, name: displayName, email, role };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Inventory Books (via Backend API) ---

export async function listInventoryBooks(): Promise<Book[]> {
  const res = await apiFetch<{ data: Book[] }>('/books?inventoryOnly=true');
  return res.data || [];
}

export async function createInventoryBook(
  _userId: string,
  input: {
    title: string;
    author: string;
    isbn?: string;
    publishedYear?: number;
    copies: number;
    genreId?: string;
    genreName?: string;
    description?: string;
  },
): Promise<Book> {
  return apiFetch<Book>('/books', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateInventoryBookCopies(bookId: string, copies: number): Promise<void> {
  await apiFetch(`/books/${encodeURIComponent(bookId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ copies }),
  });
}

export async function deleteInventoryBook(bookId: string): Promise<void> {
  await apiFetch(`/books/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
  });
}

export async function ingestLiveBooksToFirestore(
  _userId: string,
  options?: {
    targetCount?: number;
    search?: string;
    defaultCopies?: number;
    onProgress?: (progress: { fetched: number; created: number; skipped: number }) => void;
  },
): Promise<{ fetched: number; created: number; skipped: number; totalInventory: number }> {
  const result = await apiFetch<{
    fetched: number;
    created: number;
    skipped: number;
    totalInventory: number;
  }>('/books/ingest', {
    method: 'POST',
    body: JSON.stringify({
      targetCount: options?.targetCount ?? 60,
      search: options?.search?.trim() || undefined,
      defaultCopies: options?.defaultCopies ?? 2,
    }),
  });
  options?.onProgress?.({
    fetched: result.fetched,
    created: result.created,
    skipped: result.skipped,
  });
  return result;
}

// --- Genres / Subjects (via Backend API) ---

export async function listCustomGenres(): Promise<Genre[]> {
  return apiFetch<Genre[]>('/genres?customOnly=true');
}

export async function createCustomGenre(name: string, description?: string): Promise<Genre> {
  return apiFetch<Genre>('/genres', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  });
}

export async function deleteCustomGenre(id: string): Promise<void> {
  await apiFetch(`/genres/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// --- Study Spaces & Transactional Bookings (via Backend API) ---

export async function listSpaces(activeOnly = true): Promise<Space[]> {
  return apiFetch<Space[]>(`/spaces?activeOnly=${activeOnly ? 'true' : 'false'}`);
}

export async function createSpace(input: {
  name: string;
  description?: string;
  capacity: number;
  location?: string;
}): Promise<Space> {
  return apiFetch<Space>('/spaces', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function toggleSpaceActive(spaceId: string, isActive: boolean): Promise<void> {
  await apiFetch(`/spaces/${encodeURIComponent(spaceId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function createSpaceBooking(
  _user: User,
  input: { spaceId: string; startAt: string; endAt: string; purpose?: string },
): Promise<SpaceBooking> {
  return apiFetch<SpaceBooking>('/bookings', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function listUserBookings(_userId: string): Promise<SpaceBooking[]> {
  return apiFetch<SpaceBooking[]>('/bookings?scope=mine');
}

export async function listAllBookings(): Promise<SpaceBooking[]> {
  return apiFetch<SpaceBooking[]>('/bookings?scope=all');
}

export async function updateBookingStatus(
  bookingId: string,
  status: 'CONFIRMED' | 'CANCELLED',
): Promise<void> {
  await apiFetch(`/bookings/${encodeURIComponent(bookingId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

// --- Borrow / Access Requests (via Backend API) ---

export async function createBorrowRequest(
  _user: User,
  book: Book,
): Promise<BorrowRequestRecord> {
  return apiFetch<BorrowRequestRecord>('/borrow-requests', {
    method: 'POST',
    body: JSON.stringify({
      bookId: book.id,
      bookTitle: book.title,
      bookAuthor: book.author,
      bookSource: book.source ?? null,
      bookEbookUrl: book.ebookUrl ?? null,
    }),
  });
}

export async function listUserBorrowRequests(_userId: string): Promise<BorrowRequestRecord[]> {
  return apiFetch<BorrowRequestRecord[]>('/borrow-requests?scope=mine');
}

export async function listAllBorrowRequests(): Promise<BorrowRequestRecord[]> {
  return apiFetch<BorrowRequestRecord[]>('/borrow-requests?scope=all');
}

export async function updateBorrowRequestStatus(
  requestId: string,
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'BORROWED' | 'RETURNED',
): Promise<void> {
  await apiFetch(`/borrow-requests/${encodeURIComponent(requestId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

// --- Reviews & Star Ratings (via Backend API) ---

export async function listBookReviews(bookId: string): Promise<ReviewResponse> {
  return apiFetch<ReviewResponse>(`/books/${encodeURIComponent(bookId)}/reviews`);
}

export async function upsertBookReview(
  _user: User,
  bookId: string,
  rating: number,
  comment: string,
): Promise<Review> {
  return apiFetch<Review>(`/books/${encodeURIComponent(bookId)}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ rating, comment }),
  });
}

export async function deleteBookReview(_userId: string, bookId: string): Promise<void> {
  await apiFetch(`/books/${encodeURIComponent(bookId)}/reviews`, {
    method: 'DELETE',
  });
}

// --- Synced Personal Reading List (via Backend API) ---

export async function listUserReadingList(_userId: string): Promise<Book[]> {
  return apiFetch<Book[]>('/reading-list');
}

export async function saveBookToUserReadingList(_userId: string, book: Book): Promise<void> {
  await apiFetch('/reading-list', {
    method: 'POST',
    body: JSON.stringify(book),
  });
}

export async function removeBookFromUserReadingList(_userId: string, bookId: string): Promise<void> {
  await apiFetch(`/reading-list/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
  });
}

export async function clearUserReadingList(_userId: string): Promise<void> {
  await apiFetch('/reading-list', {
    method: 'DELETE',
  });
}
