'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="error-state" role="alert"><strong>Something interrupted the reading room.</strong><p>The page could not be displayed. Please try again.</p><button className="button button-gold" onClick={() => reset()}>Try again</button></main>;
}