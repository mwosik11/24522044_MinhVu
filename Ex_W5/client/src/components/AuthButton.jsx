// [LAB5][Ex 2.1] Google sign-in / sign-out with the modular signInWithPopup / signOut API
import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase.js';
import { useAppState } from '../context/AppProvider.jsx';

export function AuthButton() {
  const { user } = useAppState();
  const [error, setError] = useState(null);

  if (!isFirebaseConfigured) return <span className="auth-hint">Firebase not configured (.env)</span>;

  const signIn = () => {
    setError(null);
    signInWithPopup(auth, googleProvider).catch((err) => setError(err.code ?? err.message));
  };

  if (user) {
    return (
      <span className="auth">
        <span className="auth__name">{user.displayName}</span>
        <button type="button" className="icon-btn" aria-label="Sign out" onClick={() => signOut(auth)}>
          <LogOut aria-hidden="true" size={20} />
        </button>
      </span>
    );
  }
  return (
    <span className="auth">
      <button type="button" className="btn" onClick={signIn}>
        <LogIn aria-hidden="true" size={18} /> Sign in with Google
      </button>
      {error && <span role="alert" className="error-text">{error}</span>}
    </span>
  );
}