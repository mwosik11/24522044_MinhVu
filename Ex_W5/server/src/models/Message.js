// [LAB5][Ex 2.2] Schema tin nhắn chuẩn hoá: roomId, senderUid, senderName, role, timestamps
import mongoose from 'mongoose';

export const ROOM_IDS = ['appeal-hub', 'hen-ho-khong-yeu'];

const messageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, enum: ROOM_IDS },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    senderUid: { type: String, required: true },
    senderName: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ['member', 'agent'], default: 'member' },
  },
  { timestamps: true },
);

messageSchema.index({ roomId: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);