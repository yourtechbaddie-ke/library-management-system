import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\/$/, '');

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice;

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!API_URL) return setError('The API is not configured yet. Please try again after deployment setup.');
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || 'Unable to sign in. Check your email and password.');
      if (!payload.access_token) throw new Error('The API response did not include an access token.');
      localStorage.setItem('midnight-library-token', payload.access_token);
      if (payload.user) localStorage.setItem('midnight-library-user', JSON.stringify(payload.user));
      navigate(location.state?.from?.pathname || '/reading-list', { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-container auth-page">
      <section className="auth-card">
        <span className="eyebrow">WELCOME BACK</span>
        <h1>Return to your reading room.</h1>
        <p className="auth-intro">Sign in to access your reading list and reserve library spaces.</p>
        {notice && <p className="form-notice" role="status">{notice}</p>}
        <form className="stacked-form" onSubmit={submit}>
          <label>Email address<input name="email" type="email" autoComplete="email" required value={form.email} onChange={update} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required value={form.password} onChange={update} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-dark" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">New to the library? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  );
}
