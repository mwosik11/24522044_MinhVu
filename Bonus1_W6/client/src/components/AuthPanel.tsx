import { useState, type FormEvent } from 'react';
import type { SessionUser } from '../lib/auth';

interface AuthPanelProps {
  mode: 'demo' | 'firebase';
  ready: boolean;
  user: SessionUser | null;
  firebaseConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

function describeAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Email or password is incorrect.';
  }
  if (code.includes('too-many-requests')) return 'Too many attempts. Wait a moment and try again.';
  if (code.includes('network-request-failed')) return 'Network unavailable. Sign in again when you are online.';
  return error instanceof Error ? error.message : 'Sign-in failed.';
}

export function AuthPanel({ mode, ready, user, firebaseConfigured, onSignIn, onSignOut }: AuthPanelProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (mode === 'demo') {
    return (
      <p className="session session--demo">
        Demo identity <strong>{user?.uid}</strong> — local development only (disabled when <code>NODE_ENV=production</code>).
      </p>
    );
  }

  if (!firebaseConfigured) {
    return <p className="alert alert--warning" role="alert">Firebase is not configured. Set the <code>VITE_FIREBASE_*</code> values or enable demo mode.</p>;
  }

  if (!ready) return <p className="session" aria-busy="true">Checking your session…</p>;

  if (user) {
    return (
      <div className="session">
        <span>Signed in as <strong>{user.email ?? user.uid}</strong></span>
        <button className="button button--quiet button--small" type="button" onClick={() => void onSignOut()}>Sign out</button>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSignIn(email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} aria-labelledby="auth-title">
      <h3 id="auth-title">Sign in to publish</h3>
      <label htmlFor="auth-email">Email</label>
      <input id="auth-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="auth-password">Password</label>
      <input id="auth-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="button button--primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
    </form>
  );
}
