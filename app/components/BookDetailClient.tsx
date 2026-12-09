'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { listBookReviews } from '../lib/firestore-data';
import type { Book, BookChaptersPayload, Review, ReviewResponse } from '../lib/types';
import { useAuth } from './AuthProvider';
import { BorrowButton } from './BorrowButton';
import { RatingStars } from './RatingStars';
import { useReadingList } from './ReadingListProvider';
import { ReviewForm } from './ReviewForm';

const variantFor = (id: string) =>
  ['cover-a', 'cover-b', 'cover-c', 'cover-d', 'cover-e'][
    Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5
  ];

function computeSummary(list: Review[]) {
  const totalReviews = list.length;
  const averageRating = totalReviews
    ? Number((list.reduce((sum, item) => sum + item.rating, 0) / totalReviews).toFixed(2))
    : 0;
  return { averageRating, totalReviews };
}

function splitParagraphs(content: string): string[] {
  return content
    .split(/\n{2,}/)
    .map((block) => block.replace(/\n+/g, ' ').trim())
    .filter(Boolean);
}

export function BookDetailClient({
  book,
  initialReviews,
}: {
  book: Book;
  initialReviews: ReviewResponse;
}) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>(initialReviews.data || []);
  const [summary, setSummary] = useState(
    initialReviews.summary || { averageRating: 0, totalReviews: 0 },
  );
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);

  const [chapterPayload, setChapterPayload] = useState<BookChaptersPayload | null>(null);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [chapterError, setChapterError] = useState('');
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const readerRef = useRef<HTMLElement | null>(null);

  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = variantFor(book.id);
  const showPhotoCover = Boolean(book.coverUrl) && !coverFailed;

  useEffect(() => {
    let active = true;
    setLoadingReviews(true);
    void listBookReviews(book.id)
      .then((res) => {
        if (!active) return;
        setReviews(res.data);
        setSummary(res.summary);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [book.id]);

  useEffect(() => {
    let active = true;
    setLoadingChapters(true);
    setChapterError('');
    setChapterPayload(null);
    setActiveChapterIdx(0);

    const params = new URLSearchParams();
    if (book.title) params.set('title', book.title);
    if (book.author) params.set('author', book.author);
    if (book.gutenbergId) params.set('gutenbergId', book.gutenbergId);
    if (book.fullTextUrl) params.set('fullTextUrl', book.fullTextUrl);

    void fetch(`/api/books/${encodeURIComponent(book.id)}/chapters?${params.toString()}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const body = (await res.json()) as BookChaptersPayload & { message?: string };
        if (!res.ok) {
          throw new Error(body.message || 'Full chapters could not be loaded for this edition.');
        }
        return body;
      })
      .then((data) => {
        if (!active) return;
        setChapterPayload(data);
        setActiveChapterIdx(0);
      })
      .catch((cause) => {
        if (!active) return;
        setChapterError(
          cause instanceof Error
            ? cause.message
            : 'Full chapters are currently unavailable for this title.',
        );
      })
      .finally(() => {
        if (active) setLoadingChapters(false);
      });

    return () => {
      active = false;
    };
  }, [book.id, book.title, book.author, book.gutenbergId, book.fullTextUrl]);

  const existingUserReview = useMemo(
    () => (user ? reviews.find((item) => item.user.id === user.id) ?? null : null),
    [reviews, user],
  );

  const activeChapter = chapterPayload?.chapters[activeChapterIdx] ?? null;
  const activeParagraphs = useMemo(
    () => (activeChapter ? splitParagraphs(activeChapter.content) : []),
    [activeChapter],
  );

  function selectChapter(index: number, scrollIntoView = false) {
    setActiveChapterIdx(index);
    if (scrollIntoView) {
      readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleSaved(review: Review) {
    setReviews((current) => {
      const next = [review, ...current.filter((item) => item.id !== review.id)];
      setSummary(computeSummary(next));
      return next;
    });
  }

  function handleDeleted(reviewId: string) {
    setReviews((current) => {
      const next = current.filter((item) => item.id !== reviewId);
      setSummary(computeSummary(next));
      return next;
    });
  }

  return (
    <>
      <Link href="/" className="back-link">
        ← Back to the collection
      </Link>

      <section className="book-detail-grid">
        <div className="book-detail-cover">
          <div className={`book-cover ${coverVariant} ${showPhotoCover ? 'has-photo' : ''}`}>
            {showPhotoCover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={book.coverUrl!}
                alt={`Cover of ${book.title}`}
                className="cover-image"
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
              />
            ) : (
              <>
                <span className="cover-kicker">
                  {book.publicDomainCandidate ? 'PUBLIC-DOMAIN COLLECTION' : 'LIBRARY INVENTORY'}
                </span>
                <strong>{book.title}</strong>
                <span className="cover-author">{book.author}</span>
              </>
            )}
          </div>
        </div>

        <div className="book-detail-copy">
          <span className="eyebrow">{book.genre?.name || 'PUBLISHED WORK'}</span>
          <h1>{book.title}</h1>
          <p className="author-line">
            by {book.author}
            {book.publishedYear ? ` · First published ${book.publishedYear}` : ''}
          </p>

          <RatingStars rating={summary.averageRating} count={summary.totalReviews} />

          <p className="description">
            {book.description ||
              'A verified public-domain published work retrieved live from the archive.'}
          </p>

          <div className="detail-meta">
            <span>Language: {book.languages?.join(', ') || 'English'}</span>
            <span>Source: {book.source || 'Open Library Public Domain'}</span>
            <span>
              Rights:{' '}
              {book.publicDomainCandidate ? 'Public-domain candidate' : 'Library holding'}
            </span>
            {typeof book.editionCount === 'number' ? (
              <span>{book.editionCount.toLocaleString()} editions</span>
            ) : (
              <span>{book.availableCopies ?? book.copies ?? 1} available copies</span>
            )}
          </div>

          <div className="detail-actions">
            <a href="#chapters" className="button button-gold">
              {chapterPayload
                ? `Read ${chapterPayload.totalChapters} chapters`
                : 'Read chapters ↓'}
            </a>
            <BorrowButton book={book} />
            <button type="button" className="button button-quiet" onClick={() => toggle(book)}>
              {saved ? '♥ Saved to reading list' : '♡ Save for later'}
            </button>
            {book.fullTextUrl ? (
              <a
                className="button button-quiet"
                href={book.fullTextUrl}
                target="_blank"
                rel="noreferrer"
              >
                Archive source ↗
              </a>
            ) : null}
          </div>

          {book.ebookUrl ? (
            <p>
              <a className="back-link" href={book.ebookUrl} target="_blank" rel="noreferrer">
                View catalogue record ↗
              </a>
            </p>
          ) : null}

          <p className="muted-small">
            Rights classifications serve as a screening aid rather than legal counsel. Verify
            edition or translation rights before commercial redistribution.
          </p>
        </div>
      </section>

      <section className="chapter-reader-section" id="chapters" ref={readerRef}>
        <div className="chapter-reader-head">
          <div>
            <span className="eyebrow">COMPLETE UNABRIDGED TEXT</span>
            <h2 className="section-title">Read entire chapters</h2>
            <p className="section-subtitle">
              {chapterPayload
                ? `${chapterPayload.totalChapters} complete chapters · ${chapterPayload.totalWords.toLocaleString()} words · Retrieved live from ${chapterPayload.sourceName}`
                : 'Pulling the complete public-domain chapters directly into the reading room.'}
            </p>
          </div>
          {chapterPayload ? (
            <div className="chapter-head-controls">
              <select
                className="filter-select"
                aria-label="Jump to chapter"
                value={activeChapterIdx}
                onChange={(event) => selectChapter(Number(event.target.value), false)}
              >
                {chapterPayload.chapters.map((chapter) => (
                  <option key={chapter.index} value={chapter.index}>
                    {chapter.title} ({chapter.wordCount.toLocaleString()} words)
                  </option>
                ))}
              </select>
              <a
                className="button button-quiet button-sm"
                href={chapterPayload.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Source edition ↗
              </a>
            </div>
          ) : null}
        </div>

        {loadingChapters ? (
          <div className="panel" style={{ marginTop: 18 }}>
            <p className="muted-small" style={{ margin: 0 }}>
              Fetching full book chapters from the public-domain text archive…
            </p>
          </div>
        ) : chapterError ? (
          <div className="empty-state" style={{ marginTop: 18 }}>
            <strong>Full chapters unavailable online for this edition.</strong>
            <p className="muted-small" style={{ margin: '8px 0 0' }}>
              {chapterError}
            </p>
          </div>
        ) : chapterPayload && activeChapter ? (
          <div className="chapter-reader-layout">
            <aside className="chapter-index" aria-label="Chapter index">
              <div className="chapter-index-header">
                <span className="eyebrow">TABLE OF CONTENTS</span>
                <small>{chapterPayload.totalChapters} parts</small>
              </div>
              <div className="chapter-index-list">
                {chapterPayload.chapters.map((chapter) => {
                  const isActive = chapter.index === activeChapterIdx;
                  return (
                    <button
                      key={chapter.index}
                      type="button"
                      className={isActive ? 'chapter-index-item active' : 'chapter-index-item'}
                      onClick={() => selectChapter(chapter.index, false)}
                      aria-current={isActive ? 'true' : undefined}
                    >
                      <span className="chapter-index-title">{chapter.title}</span>
                      <span className="chapter-index-meta">
                        {chapter.wordCount.toLocaleString()} words
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <article className="chapter-canvas">
              <header className="chapter-canvas-head">
                <span className="eyebrow">{activeChapter.label}</span>
                <h3>{activeChapter.title}</h3>
                <p className="muted-small">
                  {activeChapter.wordCount.toLocaleString()} words · About{' '}
                  {Math.max(1, Math.round(activeChapter.wordCount / 220))} min read
                </p>
              </header>

              <div className="chapter-prose">
                {activeParagraphs.map((paragraph, idx) => (
                  <p key={`${activeChapter.index}-${idx}`}>{paragraph}</p>
                ))}
              </div>

              <footer className="chapter-canvas-foot">
                <button
                  type="button"
                  className="button button-quiet"
                  disabled={activeChapterIdx <= 0}
                  onClick={() => selectChapter(activeChapterIdx - 1, true)}
                >
                  ← Previous chapter
                </button>
                <span className="muted-small">
                  Chapter {activeChapterIdx + 1} of {chapterPayload.totalChapters}
                </span>
                <button
                  type="button"
                  className="button button-gold"
                  disabled={activeChapterIdx >= chapterPayload.totalChapters - 1}
                  onClick={() => selectChapter(activeChapterIdx + 1, true)}
                >
                  Next chapter →
                </button>
              </footer>
            </article>
          </div>
        ) : null}
      </section>

      <section className="review-layout">
        <div>
          <span className="eyebrow">FROM THE READING COMMUNITY</span>
          <h2 className="section-title">Reader reviews</h2>
          <p className="section-subtitle">
            Thoughts and ratings shared by Midnight Library members.
          </p>
          <div className="review-list" style={{ marginTop: 17 }}>
            {loadingReviews ? (
              <p className="muted-small">Loading reader reviews…</p>
            ) : reviews.length ? (
              reviews.map((review) => (
                <article className="review-item" key={review.id}>
                  <div className="review-item-head">
                    <strong>{review.user?.name || 'Library reader'}</strong>
                    <RatingStars rating={review.rating} />
                  </div>
                  {review.comment ? (
                    <p>{review.comment}</p>
                  ) : (
                    <p className="muted-small">
                      This reader left a star rating without a written note.
                    </p>
                  )}
                  <small className="muted-small">
                    {new Date(review.createdAt).toLocaleDateString()}
                  </small>
                </article>
              ))
            ) : (
              <div className="empty-state">
                No reviews yet. Be the first reader to share an impression.
              </div>
            )}
          </div>
        </div>

        <div>
          <span className="eyebrow">YOUR PERSPECTIVE</span>
          <h2 className="section-title">
            {existingUserReview ? 'Edit your review' : 'Leave a review'}
          </h2>
          <p className="section-subtitle">
            One review per member and book. Updates replace your previous rating cleanly.
          </p>
          <div style={{ marginTop: 17 }}>
            <ReviewForm
              bookId={book.id}
              existingReview={existingUserReview}
              onSaved={handleSaved}
              onDeleted={handleDeleted}
            />
          </div>
        </div>
      </section>
    </>
  );
}