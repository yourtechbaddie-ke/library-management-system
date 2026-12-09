export type Genre = {
  id: string;
  name: string;
  description?: string | null;
  source?: string;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  isbn?: string | null;
  publishedYear?: number | null;
  copies?: number;
  availableCopies?: number;
  genreId?: string;
  genre?: Genre;
  description?: string | null;
  readingPreview?: string | null;
  fullTextUrl?: string | null;
  ebookUrl?: string | null;
  coverUrl?: string | null;
  rightsStatus?: string;
  publicDomainCandidate?: boolean;
  digitalAccess?: boolean;
  subjects?: string[];
  languages?: string[];
  downloadCount?: number;
  editionCount?: number;
  gutenbergId?: string | null;
  source?: string;
};

export type BookChapter = {
  index: number;
  label: string;
  title: string;
  content: string;
  wordCount: number;
};

export type BookChaptersPayload = {
  bookId: string;
  title: string;
  author: string;
  sourceName: string;
  sourceUrl: string;
  gutenbergId?: string | null;
  totalChapters: number;
  totalWords: number;
  chapters: BookChapter[];
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: 'PATRON' | 'LIBRARIAN';
};

export type Review = {
  id: string;
  bookId?: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt?: string;
  user: { id: string; name: string };
};

export type ReviewResponse = {
  data: Review[];
  summary: { averageRating: number; totalReviews: number };
};

export type Space = {
  id: string;
  name: string;
  description?: string | null;
  capacity: number;
  location?: string | null;
  isActive?: boolean;
};

export type SpaceBooking = {
  id: string;
  userId?: string;
  userName?: string;
  spaceId: string;
  spaceName?: string;
  spaceLocation?: string | null;
  startAt: string;
  endAt: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | string;
  purpose?: string | null;
  user?: { id?: string; name: string; email?: string } | null;
  space?: { id?: string; name: string; location?: string | null } | null;
};

export type BorrowRequestRecord = {
  id: string;
  userId?: string;
  userName?: string;
  bookId: string;
  bookTitle?: string;
  bookAuthor?: string;
  bookSource?: string | null;
  bookEbookUrl?: string | null;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'BORROWED' | 'RETURNED' | string;
  requestedAt: string;
  dueDate?: string | null;
  returnedAt?: string | null;
  fineAmount?: number;
  user?: { id?: string; name: string; email?: string } | null;
  book?: { title: string; author: string; ebookUrl?: string | null } | null;
};