// [LAB5][Ex 2.2] DTO shared by REST and Change Stream — string _id for stable React keys
export function toMessageDto(doc) {
  return {
    _id: String(doc._id),
    roomId: doc.roomId,
    text: doc.text,
    senderUid: doc.senderUid,
    senderName: doc.senderName,
    role: doc.role,
    createdAt: doc.createdAt,
  };
}