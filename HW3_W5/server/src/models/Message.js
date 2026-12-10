import mongoose from 'mongoose';
import { ROOM_IDS } from '../data/rooms.js';

// Normalized chat message: identity fields come from the verified Firebase token, never from the request body.
const messageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, enum: ROOM_IDS },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    senderUid: { type: String, required: true },
    senderName: { type: String, required: true, maxlength: 80 },
    senderPhoto: { type: String, default: null },
    // 'agent' = posted by a browser AI agent through the WebMCP tool, after the human approved it
    via: { type: String, enum: ['human', 'agent'], default: 'human' },
  },
  { timestamps: true },
);

// History query: newest messages of one room first
messageSchema.index({ roomId: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);

// Shape sent to clients (REST + Pusher). String ids → stable React keys.
export function toMessagePayload(doc) {
  return {
    _id: String(doc._id),
    roomId: doc.roomId,
    text: doc.text,
    senderUid: doc.senderUid,
    senderName: doc.senderName,
    senderPhoto: doc.senderPhoto ?? null,
    via: doc.via ?? 'human',
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}