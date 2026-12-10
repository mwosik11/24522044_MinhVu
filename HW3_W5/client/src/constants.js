// Keep in sync with server/src/data/rooms.js
export const ROOMS = [
  {
    id: 'appeal-hub',
    name: 'Community Appeal Hub',
    topic: '#JusticeForHimassTanVuu — evidence verification and appeal coordination',
  },
  {
    id: 'hen-ho',
    name: 'Hen Ho Nhung Khong Yeu',
    topic: 'Khiem & Huong Giang tactical debate room',
  },
]

export const ROOM_IDS = ROOMS.map((room) => room.id)
export const DEFAULT_ROOM_ID = ROOMS[0].id
export const MESSAGE_MAX_LENGTH = 1000

export const channelForRoom = (roomId) => `private-room-${roomId}`
export const MESSAGE_EVENT = 'new-message'