export function RatingStars({ rating, count }: { rating: number; count?: number }) {
  const rounded = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="rating-line" aria-label={\`\${rating.toFixed(1)} out of 5 stars\`}>
      <span className="rating-stars" aria-hidden="true">{'★'.repeat(rounded)}{'☆'.repeat(5 - rounded)}</span>
      <span className="rating-number">{rating.toFixed(1)}</span>
      {typeof count === 'number' ? <span className="rating-count">({count} {count === 1 ? 'review' : 'reviews'})</span> : null}
    </span>
  );
}