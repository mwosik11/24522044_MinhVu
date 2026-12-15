const TIME_ZONE = 'Asia/Ho_Chi_Minh';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: TIME_ZONE, weekday: 'short', day: '2-digit', month: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const shortTime = new Intl.DateTimeFormat('vi-VN', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false });

export const formatMatchDate = (iso: string): string => dateFormat.format(new Date(iso));
export const formatClock = (epochMs: number): string => timeFormat.format(new Date(epochMs));
export const formatTime = (iso: string): string => shortTime.format(new Date(iso));

/** +3, 0, −2 with a real minus sign (screen readers say "trừ"/"minus"). */
export function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}