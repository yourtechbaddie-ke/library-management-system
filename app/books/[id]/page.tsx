import Link from 'next/link';
import { getLiveBookById } from '../../lib/live-catalog';
import { BookDetailClient } from '../../components/BookDetailClient';

export const dynamic = 'force-dynamic';

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^(ol-[A-Za-z0-9_-]+|gutenberg-\d+|[A-Za-z0-9_-]{6,128})$/.test(id)) {
    return (
      <div className="error-state">
        <strong>Invalid book address.</strong>
        <p>
          <Link href="/" className="back-link">Return to the catalogue.</Link>
        </p>
      </div>
    );
  }

  try {
    const book = await getLiveBookById(id);
    if (!book) {
      return (
        <div className="error-state" role="alert">
          <strong>Book not found.</strong>
          <p>This title could not be found in the live public-domain catalogue or library inventory.</p>
          <Link href="/" className="button button-quiet">Return to the collection</Link>
        </div>
      );
    }

    return (
      <BookDetailClient
        book={book}
        initialReviews={{ data: [], summary: { averageRating: 0, totalReviews: 0 } }}
      />
    );
  } catch (error) {
    return (
      <div className="error-state" role="alert">
        <strong>We could not load this book.</strong>
        <p>{error instanceof Error ? error.message : 'The live catalogue service is temporarily unavailable.'}</p>
        <Link href="/" className="button button-quiet">Return to the collection</Link>
      </div>
    );
  }
}