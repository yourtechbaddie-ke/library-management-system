'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { signIn, signInWithGoogle, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nextPath, setNextPath] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (next && next.startsWith('/')) setNextPath(next);
  }, []);

  useEffect(() => {
    if (user) {
      router.replace(nextPath || (user.role === 'LIBRARIAN' ? '/admin' : '/my-library'));
    }
  }, [user, nextPath, router]);

  async function handleGoogle() {
    setBusy(true);
    setError('');
    try {
      const signedUser = await signInWithGoogle();
      router.push(nextPath || (signedUser.role === 'LIBRARIAN' ? '/admin' : '/my-library'));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete Google sign-in.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedUser = await signIn({ email, password });
      router.push(nextPath || (signedUser.role === 'LIBRARIAN' ? '/admin' : '/my-library'));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-card">
      <span className="eyebrow">MEMBER ACCESS</span>
      <h1>Welcome back.</h1>
      <p>Sign in to manage your reading list, borrow requests, reviews, and study reservations.</p>

      <div className="oauth-stack">
        <button
          type="button"
          className="button button-gold google-btn"
          disabled={busy}
          onClick={() => void handleGoogle()}
        >
          {busy ? 'Connecting…' : 'Continue with Google'}
        </button>
      </div>

      <div className="divider-line">
        <span>or sign in with email</span>
      </div>

      <form className="form-stack" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? (
          <p className="form-feedback error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="button button-quiet" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in with email'}
        </button>
      </form>

      <p style={{ marginTop: 18 }}>
        New to the library?{' '}
        <Link className="back-link" href="/register">
          Create a patron account
        </Link>
      </p>
    </section>
  );
}