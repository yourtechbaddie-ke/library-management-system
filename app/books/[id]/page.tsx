import Link from 'next/link';
import { apiServerRequest } from '../../lib/server-api';
import type { Book, ReviewResponse } from '../../lib/types';
import { BookDetailClient } from '../../components/BookDetailClient';

export const dynamic = 'force-dynamic';

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return <div className="error-state"><strong>Invalid book address.</strong><p><Link href="/">Return to the catalogue.</Link></p></div>;
  }

  try {
    const book = await apiServerRequest<Book>(\`/api/books/\${id}\`);
    const initialReviews = await apiServerRequest<ReviewResponse>(\`/api/reviews/book/\${id}\`).catch(() => ({
      data: [],
      summary: { averageRating: 0, totalReviews: 0 },
    }));
    return <BookDetailClient book={book} initialReviews={initialReviews} />;
  } catch (error) {
    return (
      <div className="error-state" role="alert">
        <strong>We could not load this book.</strong>
        <p>{error instanceof Error ? error.message : 'The library service is temporarily unavailable.'}</p>
        <Link href="/" className="button button-quiet">Return to the collection</Link>
      </div>
    );
  }
}