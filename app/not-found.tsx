import Link from 'next/link';

export default function NotFound() {
  return <section className="empty-state"><span className="eyebrow">404 · OFF THE SHELVES</span><h1 className="page-heading">This page is not in our catalogue.</h1><p>The address may have changed or the page may no longer exist.</p><Link className="button button-gold" href="/">Return to the library</Link></section>;
}