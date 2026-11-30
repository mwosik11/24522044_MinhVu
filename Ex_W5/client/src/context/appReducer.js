// [LAB5][Ex 0.1] Pure reducer — không side-effect, không mutate, không fetch
import { EVIDENCE_SEED } from '../data/evidenceSeed.js';

export const ROOMS = [
  { id: 'appeal-hub', name: 'Community Appeal Hub' },
  { id: 'hen-ho-khong-yeu', name: 'Hẹn Hò Nhưng Không Yêu' },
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
      // Sửa bug legacy React 3/6: logic toggle bị đảo ngược
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };
    case 'SET_TAB':
      return { ...state, activeTab: action.payload };
    case 'SET_FILTER':
      return { ...state, filterTag: action.payload, currentPage: 1 };
    case 'SET_PAGE':
      return { ...state, currentPage: action.payload };
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}