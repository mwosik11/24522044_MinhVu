/**
 * Deterministic generator for public/data/season.json (fictional league, fictional clubs).
 *   npx tsx scripts/generate-season.ts
 * Same seed → same file, so the committed JSON is reproducible and reviewable.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSeason, type Match, type Reaction, type Season, type Team } from '../src/domain/schema.ts';

const TEAMS: Array<[id: string, name: string, short: string, strength: number]> = [
  ['man-dan', 'Man Dan FC', 'MDF', 0.8],
  ['song-han', 'Sông Hàn United', 'SHU', 1.5],
  ['ha-thanh', 'Hà Thành City', 'HTC', 1.45],
  ['ben-nghe', 'Bến Nghé Athletic', 'BNA', 1.35],
  ['lam-vien', 'Lâm Viên Rovers', 'LVR', 1.3],
  ['truong-son', 'Trường Sơn FC', 'TSF', 1.25],
  ['cuu-long', 'Cửu Long Wanderers', 'CLW', 1.2],
  ['tay-ho', 'Tây Hồ Albion', 'THA', 1.15],
  ['phu-sa', 'Phù Sa Town', 'PST', 1.1],
  ['hai-van', 'Hải Vân Rangers', 'HVR', 1.05],
  ['co-do', 'Cố Đô Sporting', 'CDS', 1.05],
  ['bach-dang', 'Bạch Đằng Harbour', 'BDH', 1.0],
  ['tam-dao', 'Tam Đảo Highlanders', 'TDH', 0.98],
  ['vinh-ha', 'Vịnh Hạ County', 'VHC', 0.95],
  ['nui-chua', 'Núi Chúa Villa', 'NCV', 0.92],
  ['dong-thap', 'Đồng Tháp Lotus', 'DTL', 0.9],
  ['ca-mau', 'Cà Mau Mariners', 'CMM', 0.88],
  ['hoang-lien', 'Hoàng Liên Eagles', 'HLE', 0.85],
  ['song-lam', 'Sông Lam Forest', 'SLF', 0.82],
  ['pho-hien', 'Phố Hiến Borough', 'PHB', 0.78],
];

/** Man Dan's season so far, round by round (forced so the crisis story is stable). */
const MAN_DAN_SCRIPT: Record<number, [number, number]> = {
  1: [2, 1], 2: [1, 1], 3: [0, 2], 4: [2, 0], 5: [1, 1], 6: [0, 1], 7: [1, 3], 8: [2, 2], 9: [1, 0],
  10: [0, 2], 11: [1, 1], 12: [0, 0], 13: [0, 1], 14: [1, 2], 15: [0, 3], 16: [1, 4], 17: [0, 2],
};

const PLAYED_ROUNDS = 17;
const SEASON_START = Date.UTC(2026, 7, 15, 11, 30); // Sat 15 Aug 2026, 18:30 Vietnam time

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(20262027);

function poisson(lambda: number): number {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= random();
  } while (p > limit);
  return Math.min(k - 1, 7);
}

/** Double round-robin with the circle method: 38 rounds, every pair home and away. */
function schedule(ids: string[]): Array<Array<[string, string]>> {
  const n = ids.length;
  const rotating = ids.slice(1);
  const firstHalf: Array<Array<[string, string]>> = [];
  for (let r = 0; r < n - 1; r += 1) {
    const round: Array<[string, string]> = [];
    const order = [ids[0] as string, ...rotating];
    for (let i = 0; i < n / 2; i += 1) {
      const a = order[i] as string;
      const b = order[n - 1 - i] as string;
      round.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    firstHalf.push(round);
    rotating.unshift(rotating.pop() as string);
  }
  return [...firstHalf, ...firstHalf.map((round) => round.map(([h, a]) => [a, h] as [string, string]))];
}

const SLOTS_MIN = [0, 0, 150, 150, 150, 300, 1440, 1440, 1590, 1740]; // Sat/Sun kick-off offsets

export function buildSeason(): Season {
  const teams: Team[] = TEAMS.map(([id, name, shortName]) => ({ id, name, shortName }));
  const strength = new Map(TEAMS.map(([id, , , s]) => [id, s]));
  const rounds = schedule(TEAMS.map(([id]) => id));
  const matches: Match[] = [];

  rounds.forEach((pairs, index) => {
    const round = index + 1;
    pairs.forEach(([homeId, awayId], slot) => {
      const kickoff = new Date(SEASON_START + index * 7 * 86_400_000 + (SLOTS_MIN[slot] ?? 0) * 60_000).toISOString();
      const id = `r${String(round).padStart(2, '0')}-${homeId}-${awayId}`;
      if (round > PLAYED_ROUNDS) {
        matches.push({ id, round, kickoff, homeId, awayId, status: 'scheduled' });
        return;
      }
      let homeGoals = poisson(1.35 * (strength.get(homeId) ?? 1) / (strength.get(awayId) ?? 1));
      let awayGoals = poisson(1.1 * (strength.get(awayId) ?? 1) / (strength.get(homeId) ?? 1));
      const script = MAN_DAN_SCRIPT[round];
      if (script && (homeId === 'man-dan' || awayId === 'man-dan')) {
        [homeGoals, awayGoals] = homeId === 'man-dan' ? script : [script[1], script[0]];
      }
      matches.push({ id, round, kickoff, homeId, awayId, status: 'finished', homeGoals, awayGoals });
    });
  });

  // Real-world irregularities the domain code must survive
  const tweak = (round: number, slot: number, change: (m: Match) => Match) => {
    const target = matches.filter((m) => m.round === round && m.homeId !== 'man-dan' && m.awayId !== 'man-dan')[slot];
    if (!target) throw new Error(`no match to tweak in round ${round}`);
    matches[matches.indexOf(target)] = change(target);
  };
  tweak(6, 2, (m) => ({ ...m, status: 'awarded', homeGoals: 3, awayGoals: 0 }));
  tweak(11, 4, ({ homeGoals: _h, awayGoals: _a, ...m }) => ({ ...m, status: 'postponed' }));
  tweak(14, 6, ({ homeGoals: _h, awayGoals: _a, ...m }) => ({ ...m, status: 'abandoned' }));

  const manDan = matches.filter((m) => m.status === 'finished' && (m.homeId === 'man-dan' || m.awayId === 'man-dan'));
  const last = manDan.slice(-3);
  const REACTIONS: Array<[author: string, mood: Reaction['mood'], text: string]> = [
    ['Tuấn "Cổng B"', 'furious', 'Năm trận thua liền. Đội hình này đá như chưa từng gặp nhau trước giờ bóng lăn.'],
    ['Linh Fan Cứng', 'heartbroken', 'Đi xe 3 tiếng lên sân, về nhà với 0 điểm và một cơn mưa. Vẫn mua vé trận sau.'],
    ['Bác Hùng 1978', 'numb', 'Tôi xem Man Dan 48 năm. Không còn cảm giác gì nữa, chỉ còn thói quen.'],
    ['Mai Hậu Vệ Cánh', 'sarcastic', 'Tin vui: chúng ta dẫn đầu giải về số lần chạm khung gỗ. Tin buồn: phần còn lại.'],
    ['Khoa Tifo', 'hopeful', 'Còn 21 vòng. Đội áp chót chỉ hơn ta vài điểm. Chưa hết đâu, đứng dậy đi Man Dan!'],
  ];
  const reactions: Reaction[] = last.flatMap((match, i) =>
    REACTIONS.slice(0, 3 + (i === last.length - 1 ? 2 : 0)).map(([author, mood, text], j) => ({
      id: `${match.id}-fan-${j + 1}`,
      matchId: match.id,
      author,
      mood,
      text,
      postedAt: new Date(Date.parse(match.kickoff) + (110 + j * 7) * 60_000).toISOString(),
    })),
  );

  const body = {
    league: 'Giải Vô địch Hư cấu S3T',
    season: '2026-27',
    focusTeamId: 'man-dan',
    relegationSpots: 3,
    teams,
    matches,
    reactions,
    pointDeductions: [{ teamId: 'pho-hien', points: 4, reason: 'Vi phạm quy định tài chính' }],
  };
  const revision = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 12);
  return parseSeason({ revision, ...body });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const target = new URL('../public/data/season.json', import.meta.url);
  writeFileSync(target, `${JSON.stringify(buildSeason(), null, 2)}\n`);
  console.log(`wrote ${fileURLToPath(target)}`);
}