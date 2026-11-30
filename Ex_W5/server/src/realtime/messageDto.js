// [LAB5][Ex 2.2] DTO dùng chung cho REST và Change Stream — _id dạng string làm React key ổn định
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