'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/AuthProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { register, signInWithGoogle, user } = useAuth();
  const [name, setName] = useState('');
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
      const result = await register({ name, email, password });
      if (result.user) {
        router.push(nextPath || (result.user.role === 'LIBRARIAN' ? '/admin' : '/my-library'));
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-card">
      <span className="eyebrow">BECOME A MEMBER</span>
      <h1>Find your place.</h1>
      <p>
        Join Midnight Library to sync your reading list across devices, request loans, book study
        spaces, and leave reviews.
      </p>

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
        <span>or register with email</span>
      </div>

      <form className="form-stack" onSubmit={submit}>
        <label>
          Full name
          <input
            type="text"
            autoComplete="name"
            minLength={2}
            maxLength={100}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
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
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="muted-small">Use at least 8 characters.</span>
        </label>
        {error ? (
          <p className="form-feedback error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="button button-quiet" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p style={{ marginTop: 18 }}>
        Already a member?{' '}
        <Link className="back-link" href="/login">
          Sign in
        </Link>
      </p>
    </section>
  );
}