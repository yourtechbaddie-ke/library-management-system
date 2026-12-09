'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../components/AuthProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await register({ name, email, password });
      if (result.user) {
        router.push(result.user.role === 'LIBRARIAN' ? '/admin' : '/my-library');
        router.refresh();
      } else {
        setNotice(result.message || 'Your account was created. Please sign in.');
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
      <p>Create an account to save books, request access, reserve study spaces and review titles.</p>
      <form className="form-stack" onSubmit={submit}>
        <label>Full name<input type="text" autoComplete="name" minLength={2} maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} /><span className="muted-small">Use at least 8 characters.</span></label>
        {error ? <p className="form-feedback" role="alert">{error}</p> : null}
        {notice ? <p className="form-feedback" role="status">{notice} <Link href="/login">Sign in</Link></p> : null}
        <button className="button button-gold" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p style={{ marginTop: 18 }}>Already a member? <Link className="back-link" href="/login">Sign in</Link></p>
    </section>
  );
}