// [LAB5][Ex 2.1] Sync sign-in state into the reducer — unsubscribes on unmount
import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase.js';
import { useAppDispatch } from '../context/AppProvider.jsx';

export function useAuthSync() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!auth) return undefined;
    return onAuthStateChanged(auth, (user) => {
      dispatch({
        type: 'SET_USER',
        payload: user ? { uid: user.uid, displayName: user.displayName ?? user.email ?? 'User' } : null,
      });
    });
  }, [dispatch]);
}