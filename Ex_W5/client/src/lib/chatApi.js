// [LAB5][Sprint 3] Post a message with a Firebase ID token (verified server-side by verifyFirebaseToken)
import { auth } from './firebase.js';
import { sendJSON } from './api.js';

export async function postChatMessage(roomId, text, { via = 'ui' } = {}) {
  if (!auth?.currentUser) throw new Error('Please sign in with Google before sending.');
  const token = await auth.currentUser.getIdToken();
  return sendJSON(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, {
    method: 'POST',
    token,
    body: { text, via },
  });
}