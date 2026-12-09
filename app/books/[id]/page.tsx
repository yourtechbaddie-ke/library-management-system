import Link from 'next/link';
import { apiServerRequest } from '../../lib/server-api';
import type { Book, ReviewResponse } from '../../lib/types';
import { BookDetailClient } from '../../components/BookDetailClient';

export const dynamic = 'force-dynamic';

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^(gutenberg-\d+|[A-Za-z0-9_-]{8,})$/.test(id)) {
    return <div className="error-state"><strong>Invalid book address.</strong><p><Link href="/">Return to the catalogue.</Link></p></div>;
  }
  try {
    const safeId = encodeURIComponent(id);
    const book = await apiServerRequest<Book>(`/api/books/${safeId}`);
    const initialReviews = await apiServerRequest<ReviewResponse>(`/api/reviews/book/${safeId}`).catch(() => ({
      data: [], summary: { averageRating: 0, totalReviews: 0 },
    }));
    return <BookDetailClient book={book} initialReviews={initialReviews} />;
  } catch (error) {
    return <div className="error-state" role="alert">
      <strong>We could not load this book.</strong>
      <p>{error instanceof Error ? error.message : 'The live catalogue service is temporarily unavailable.'}</p>
      <Link href="/" className="button button-quiet">Return to the collection</Link>
    </div>;
  }
}