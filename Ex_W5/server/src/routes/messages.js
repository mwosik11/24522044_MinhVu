// [LAB5][Ex 2.2] GET room history (50 latest) + POST guarded by token verification and payload validation
import { Router } from 'express';
import { Message, ROOM_IDS } from '../models/Message.js';
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken.js';
import { toMessageDto } from '../realtime/messageDto.js';

export const messagesRouter = Router();

messagesRouter.get('/:roomId/messages', async (req, res) => {
  const { roomId } = req.params;
  if (!ROOM_IDS.includes(roomId)) return res.status(404).json({ error: 'Room not found' });
  const docs = await Message.find({ roomId }).sort({ createdAt: -1 }).limit(50).lean();
  res.json(docs.reverse().map(toMessageDto));
});

messagesRouter.post('/:roomId/messages', verifyFirebaseToken, async (req, res) => {
  const { roomId } = req.params;
  if (!ROOM_IDS.includes(roomId)) return res.status(404).json({ error: 'Room not found' });

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 500) {
    return res.status(400).json({ error: 'text is required (1–500 characters)' });
  }

  const doc = await Message.create({
    roomId,
    text,
    senderUid: req.user.uid,
    senderName: req.user.name ?? req.user.email ?? 'Anonymous',
    role: req.body.via === 'webmcp' ? 'agent' : 'member',
  });
  res.status(201).json(toMessageDto(doc.toObject()));
});