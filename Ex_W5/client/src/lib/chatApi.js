// [LAB5][Sprint 3] Gửi tin nhắn kèm Firebase ID token (server kiểm tra bằng verifyFirebaseToken)
import { auth } from './firebase.js';
import { sendJSON } from './api.js';

export async function postChatMessage(roomId, text, { via = 'ui' } = {}) {
  if (!auth?.currentUser) throw new Error('Bạn cần đăng nhập Google trước khi gửi.');
  const token = await auth.currentUser.getIdToken();
  return sendJSON(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, {
    method: 'POST',
    token,
    body: { text, via },
  });
}