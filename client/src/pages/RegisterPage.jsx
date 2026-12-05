import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\/$/, '');

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!API_URL) return setError('The API is not configured yet. Please try again after deployment setup.');
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || 'Unable to create your account.');
      // The current API returns the created user, not a JWT. Sign in to obtain a token.
      navigate('/login', { replace: true, state: { notice: 'Account created. Please sign in.' } });
    } catch (requestError) {
      setError(requestError.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-container auth-page">
      <section className="auth-card">
        <span className="eyebrow">JOIN THE LIBRARY</span>
        <h1>Make room for stories.</h1>
        <p className="auth-intro">Create a patron account to save books and access library spaces.</p>
        <form className="stacked-form" onSubmit={submit}>
          <label>Full name<input name="name" type="text" autoComplete="name" required maxLength="100" value={form.name} onChange={update} /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" required value={form.email} onChange={update} /></label>
          <label>Password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={form.password} onChange={update} /><small>Use 8–72 characters.</small></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-dark" type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}</button>
        </form>
        <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
