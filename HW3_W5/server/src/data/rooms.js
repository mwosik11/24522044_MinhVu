// The two chat rooms of HW3. Keep in sync with client/src/constants.js
export const ROOMS = Object.freeze([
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
]);

export const ROOM_IDS = Object.freeze(ROOMS.map((room) => room.id));

// Private channels: Pusher only lets a socket subscribe after our /api/pusher/auth endpoint approves it.
export const channelForRoom = (roomId) => `private-room-${roomId}`;
export const MESSAGE_EVENT = 'new-message';