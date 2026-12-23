import { useState } from 'react';
import { useAuthActions, useAuthState } from '../auth/useAuth';

export function AuthButton() {
  const auth = useAuthState();
  const { signIn, signOut } = useAuthActions();
  const [error, setError] = useState<string | null>(null);
  if (auth.status === 'unavailable') return <span className="hint">Sign-in not configured</span>;
  if (auth.status === 'signed-in') {
    return (
      <button type="button" onClick={() => void signOut()}>
        Sign out <span className="visually-hidden">{auth.user.name}</span>
      </button>
    );
  }
  return (
    <>
      <button type="button" className="primary" disabled={auth.status === 'loading'} onClick={() => signIn().catch((e: Error) => setError(e.message))}>
        Sign in
      </button>
      {error && (
        <span role="alert" className="field-error">
          {error}
        </span>
      )}
    </>
  );
}
