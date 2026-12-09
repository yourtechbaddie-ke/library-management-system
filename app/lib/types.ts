export type Genre = {
  id: number;
  name: string;
  description?: string | null;
};

export type Book = {
  id: number;
  title: string;
  author: string;
  isbn: string;
  publishedYear: number;
  copies: number;
  availableCopies?: number;
  genreId: number;
  genre?: Genre;
  description?: string | null;
  readingPreview?: string | null;
  fullTextUrl?: string | null;
  rightsStatus?: string;
};

export type User = {
  id: number;
  name: string;
  email: string;
  role: 'PATRON' | 'LIBRARIAN';
};

export type Review = {
  id: number;
  rating: number;
  comment?: string | null;
  createdAt: string;
  user: { id: number; name: string };
};

export type ReviewResponse = {
  data: Review[];
  summary: { averageRating: number; totalReviews: number };
};