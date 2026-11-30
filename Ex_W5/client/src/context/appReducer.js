// [LAB5][Ex 0.1 + Ex 2.1] Pure reducer — no side effects, no mutation, no fetching
import { EVIDENCE_SEED } from '../data/evidenceSeed.js';

export const ROOMS = [
  { id: 'appeal-hub', name: 'Community Appeal Hub' },
  { id: 'hen-ho-khong-yeu', name: 'Hen Ho Nhung Khong Yeu' },
];

export const initialState = {
  theme: 'dark',
  activeTab: 'evidence',
  evidenceList: EVIDENCE_SEED,
  filterTag: '',
  currentPage: 1,
  pageSize: 6,
  user: null,
  activeRoom: ROOMS[0].id,
  messagesByRoom: {},
};

export function appReducer(state, action) {
  switch (action.type) {
    case 'TOGGLE_THEME':
      // Fixes legacy React 3/6 bug: the toggle logic was inverted
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    case 'SET_TAB':
      return { ...state, activeTab: action.payload };
    case 'SET_FILTER':
      return { ...state, filterTag: action.payload, currentPage: 1 };
    case 'SET_PAGE':
      return { ...state, currentPage: action.payload };
    // [LAB5][Ex 2.1] Auth + real-time chat rooms (deduplicated by _id)
    case 'SET_USER':
      return { ...state, user: action.payload };
    case 'SET_ROOM':
      return { ...state, activeRoom: action.payload };
    case 'SET_MESSAGES': {
      const { roomId, messages } = action.payload;
      const current = state.messagesByRoom[roomId] ?? [];
      const ids = new Set(messages.map((m) => m._id));
      const merged = [...messages, ...current.filter((m) => !ids.has(m._id))];
      return { ...state, messagesByRoom: { ...state.messagesByRoom, [roomId]: merged } };
    }
    case 'APPEND_MESSAGE': {
      const message = action.payload;
      const current = state.messagesByRoom[message.roomId] ?? [];
      if (current.some((m) => m._id === message._id)) return state;
      return { ...state, messagesByRoom: { ...state.messagesByRoom, [message.roomId]: [...current, message] } };
    }
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}