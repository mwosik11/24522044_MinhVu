import { Router } from 'express';
import { channelForRoom, ROOM_IDS } from '../data/rooms.js';

const ALLOWED_CHANNELS = new Set(ROOM_IDS.map(channelForRoom));
const SOCKET_ID = /^\d+\.\d+$/;

// POST /api/pusher/auth — the WebSocket "handshake" guard.
// pusher-js calls this (form-encoded socket_id + channel_name) before joining a private channel;
// only users with a valid Firebase ID token get a signature, and only for our two room channels.
export function createPusherAuthRouter({ verifyToken, pusher }) {
  const router = Router();

  router.post('/auth', verifyToken, (req, res) => {
    const socketId = req.body?.socket_id;
    const channel = req.body?.channel_name;
    if (typeof socketId !== 'string' || !SOCKET_ID.test(socketId)) {
      return res.status(400).json({ error: 'Invalid socket_id' });
    }
    if (typeof channel !== 'string' || !ALLOWED_CHANNELS.has(channel)) {
      return res.status(403).json({ error: 'Channel not allowed' });
    }
    return res.json(pusher.authorizeChannel(socketId, channel));
  });

  return router;
}