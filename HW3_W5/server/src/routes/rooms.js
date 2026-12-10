import { Router } from 'express';
import { ROOMS, ROOM_IDS } from '../data/rooms.js';
import { Message, toMessagePayload } from '../models/Message.js';
import { createMessageSchema, historyQuerySchema } from '../validation/message.js';
import { sanitizeUntrustedText } from '../services/sanitize.js';
import { writeLimiter } from '../middleware/rateLimits.js';

function requireKnownRoom(req, res, next) {
  if (!ROOM_IDS.includes(req.params.roomId)) {
    return res.status(404).json({ error: 'Unknown room' });
  }
  return next();
}

export function createRoomsRouter({ verifyToken }) {
  const router = Router();

  // GET /api/v2/rooms — public room directory
  router.get('/', (req, res) => {
    res.json({ items: ROOMS });
  });

  // GET /api/v2/rooms/:roomId/messages?before=<ISO>&limit=30 — history, oldest → newest
  router.get('/:roomId/messages', verifyToken, requireKnownRoom, async (req, res) => {
    const { before, limit } = historyQuerySchema.parse(req.query);
    const filter = { roomId: req.params.roomId, ...(before ? { createdAt: { $lt: new Date(before) } } : {}) };
    const docs = await Message.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ items: docs.reverse().map(toMessagePayload), hasMore: docs.length === limit });
  });

  // POST /api/v2/rooms/:roomId/messages — persist only. Broadcasting is done by the Change Stream,
  // so every insert (from this API, a script or the shell) reaches the room exactly once.
  router.post('/:roomId/messages', verifyToken, requireKnownRoom, writeLimiter, async (req, res) => {
    const { text, via } = createMessageSchema.parse(req.body);
    const clean = sanitizeUntrustedText(text, 1000);
    if (!clean) return res.status(422).json({ error: 'Message is empty after sanitization' });

    const doc = await Message.create({
      roomId: req.params.roomId,
      text: clean,
      senderUid: req.user.uid,
      senderName: req.user.name,
      senderPhoto: req.user.picture,
      via,
    });
    res.status(201).json(toMessagePayload(doc));
  });

  return router;
}