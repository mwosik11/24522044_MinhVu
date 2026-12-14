import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as FirebaseAuth from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';

const firebaseAuthMock = vi.hoisted(() => ({
  listener: null as ((u: Partial<User> | null) => void) | null,
  subscribeCount: 0,
  unsubscribe: vi.fn(),
}));

vi.mock('firebase/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof FirebaseAuth>()),
  onAuthStateChanged: (_auth: Auth, cb: (u: Partial<User> | null) => void) => {
    firebaseAuthMock.subscribeCount += 1;
    firebaseAuthMock.listener = cb;
    return firebaseAuthMock.unsubscribe;
  },
}));

const { AuthProvider } = await import('../src/features/auth/AuthProvider');
const { AuthBar } = await import('../src/features/auth/AuthBar');

describe('AuthProvider', () => {
  it('subscribes once, not on every render or keystroke, and cleans up', async () => {
    const fakeAuth = { currentUser: null } as unknown as Auth;
    const { rerender, unmount } = render(
      <AuthProvider auth={fakeAuth}>
        <input aria-label="Tên" />
        <AuthBar />
      </AuthProvider>,
    );
    expect(screen.getByText(/Đang kiểm tra/)).toBeInTheDocument();

    act(() => firebaseAuthMock.listener?.({ uid: 'u1', displayName: 'Khiem', photoURL: null, email: 'k@uit.edu.vn' }));
    expect(screen.getByText('Khiem')).toBeInTheDocument();

    await userEvent.setup().type(screen.getByLabelText('Tên'), 'abcdef');
    rerender(
      <AuthProvider auth={fakeAuth}>
        <input aria-label="Tên" />
        <AuthBar />
      </AuthProvider>,
    );
    // StrictMode is not on here, so exactly one subscription is expected
    expect(firebaseAuthMock.subscribeCount).toBe(1);

    unmount();
    expect(firebaseAuthMock.unsubscribe).toHaveBeenCalledOnce();
  });

  it('runs in read-only mode when Firebase is not configured', () => {
    render(
      <AuthProvider auth={null}>
        <AuthBar />
      </AuthProvider>,
    );
    expect(screen.getByText(/Chế độ chỉ xem/)).toBeInTheDocument();
  });
});