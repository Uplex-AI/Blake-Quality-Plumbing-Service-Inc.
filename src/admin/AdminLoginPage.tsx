import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import type { AdminUser } from '../shared/types';
import { api, setInMemoryAuthToken } from '../lib/api';
import { ArtisanLogo } from '../components/ArtisanLogo';

interface AdminLoginPageProps {
  onAuthenticated: (user: AdminUser) => void;
}

export function AdminLoginPage({ onAuthenticated }: AdminLoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login({ email, password });
      setInMemoryAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Those details were not recognized.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin-shell relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#123f86] px-4 py-12">
      <div className="pointer-events-none absolute -left-20 top-10 h-56 w-56 rounded-full bg-[#f6c945]/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-[#1a56c4]/40 blur-3xl" />
      <div className="relative w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-3 text-center">
          <div className="rounded-2xl bg-white px-3 py-2 shadow-lg">
            <ArtisanLogo />
          </div>
          <p className="text-sm text-white/80">Sign in to update your website and see new bookings.</p>
        </div>

        <div className="space-y-6 rounded-3xl bg-white p-8 shadow-[0_30px_80px_-30px_rgba(6,20,60,0.7)]">
          <div className="h-1.5 rounded-full bg-gradient-to-r from-[#123f86] via-[#1a56c4] to-[#f6c945]" />
          <div className="flex items-center gap-2.5 text-[#172033]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fff6d4] text-[#123f86]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-semibold">Welcome back</h1>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-[#172033]">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@artisanhomeservices.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#d5deec] px-3.5 py-2.5 text-sm outline-none focus:border-[#1a56c4] focus:ring-4 focus:ring-[#1a56c4]/15"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-[#172033]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#d5deec] px-3.5 py-2.5 text-sm outline-none focus:border-[#1a56c4] focus:ring-4 focus:ring-[#1a56c4]/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#123f86] py-3 text-sm font-semibold text-white transition hover:bg-[#0f3470] disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-white/80 transition hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the website
          </Link>
        </div>
      </div>
    </div>
  );
}
