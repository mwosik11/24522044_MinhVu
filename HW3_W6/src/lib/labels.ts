import type { Mood } from '../domain/schema';
import type { Outcome } from '../domain/results';
import type { ZoneStatus } from '../domain/relegation';

export const OUTCOME_LABEL: Record<Outcome, string> = { W: 'Thắng', D: 'Hòa', L: 'Thua' };
export const OUTCOME_SHORT: Record<Outcome, string> = { W: 'T', D: 'H', L: 'B' };

export const MOOD: Record<Mood, { emoji: string; label: string }> = {
  furious: { emoji: '😡', label: 'Phẫn nộ' },
  heartbroken: { emoji: '💔', label: 'Tan nát' },
  numb: { emoji: '😶', label: 'Chai sạn' },
  sarcastic: { emoji: '🙃', label: 'Mỉa mai' },
  hopeful: { emoji: '🙏', label: 'Hy vọng' },
};

export const ZONE_LABEL: Record<ZoneStatus, string> = {
  safe: 'An toàn',
  danger: 'Báo động',
  relegation: 'Nhóm xuống hạng',
};