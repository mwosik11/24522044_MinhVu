import { describe, expect, it, vi } from 'vitest';

const verifyIdToken = vi.hoisted(() => vi.fn());

vi.mock('firebase-admin/app', () => ({
  getApps: () => [],
  initializeApp: vi.fn((options: unknown) => ({ options })),
}));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken }) }));

const { initializeApp } = await import('firebase-admin/app');
const { createFirebaseTokenVerifier } = await import('../src/lib/firebaseAdmin.js');

describe('createFirebaseTokenVerifier', () => {
  it('initialises with the project id only (no service-account secret)', () => {
    createFirebaseTokenVerifier('hw1-demo');
    expect(initializeApp).toHaveBeenCalledWith({ projectId: 'hw1-demo' });
  });

  it('does not request a revocation check, which would need admin credentials', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', name: 'Khiem', email: 'k@uit.edu.vn', picture: undefined });
    const verify = createFirebaseTokenVerifier('hw1-demo');

    const user = await verify('a.b.c');

    expect(verifyIdToken).toHaveBeenCalledWith('a.b.c');
    expect(verifyIdToken.mock.calls[0]).toHaveLength(1);
    expect(user).toEqual({ uid: 'u1', name: 'Khiem', email: 'k@uit.edu.vn', picture: null });
  });

  it('maps a missing display name to null and propagates verification errors', async () => {
    verifyIdToken.mockResolvedValueOnce({ uid: 'u2' });
    const verify = createFirebaseTokenVerifier('hw1-demo');
    await expect(verify('a.b.c')).resolves.toEqual({ uid: 'u2', name: null, email: null, picture: null });

    verifyIdToken.mockRejectedValueOnce(new Error('auth/id-token-expired'));
    await expect(verify('a.b.c')).rejects.toThrow('auth/id-token-expired');
  });
});