import { useState } from 'react';
import { useAuth } from './authContext';
import styles from './AuthBar.module.css';

export function AuthBar() {
  const { ready, enabled, user, signIn, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Closing the Google popup is a choice, not an error
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError('Đăng nhập thất bại, vui lòng thử lại.');
      }
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) {
    return <p className={styles.note}>Chế độ chỉ xem (chưa cấu hình Firebase)</p>;
  }
  if (!ready) {
    return (
      <p className={styles.note} aria-live="polite">
        Đang kiểm tra phiên đăng nhập…
      </p>
    );
  }

  return (
    <div className={styles.bar}>
      {user ? (
        <>
          {user.photoURL ? (
            <img className={styles.avatar} src={user.photoURL} alt="" width={32} height={32} referrerPolicy="no-referrer" />
          ) : (
            <span className={styles.initial} aria-hidden="true">
              {user.displayName.charAt(0).toUpperCase()}
            </span>
          )}
          <span className={styles.name}>{user.displayName}</span>
          <button type="button" className={styles.button} onClick={() => void run(signOut)} disabled={busy}>
            Đăng xuất
          </button>
        </>
      ) : (
        <button type="button" className={styles.primary} onClick={() => void run(signIn)} disabled={busy}>
          Đăng nhập với Google
        </button>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}