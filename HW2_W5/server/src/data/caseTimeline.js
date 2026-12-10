// Official case milestones with press sources. precision: 'day' = the sources give a date but no time of day.
export const CASE_TIMELINE = Object.freeze([
  {
    id: 'evt-01',
    kind: 'event-start',
    at: '2026-08-19',
    precision: 'day',
    title: 'PUBG Asia Stars 2026 begins',
    sources: ['https://vietnamnet.vn/en/vietnam-gaming-community-turns-against-unlicensed-pubg-pc-2558783.html'],
  },
  {
    id: 'evt-02',
    kind: 'disciplinary-notice',
    at: '2026-09-21',
    precision: 'day',
    title: 'KRAFTON apologizes and opens disciplinary proceedings (stream-sniping confirmed)',
    sources: [
      'https://www.invenglobal.com/articles/26396/vietnamese-player-awaiting-disciplinary-action-deletes-pubg-live-on-stream',
    ],
  },
  {
    id: 'evt-03',
    kind: 'ban-issued',
    at: '2026-09-23',
    precision: 'day',
    title: 'Permanent account bans and lifetime exclusion from KRAFTON-sanctioned events',
    sources: [
      'https://www.invenglobal.com/articles/26456/krafton-permanently-bans-2-stream-sniping-players-officially-apologizes-to-soopi',
      'https://sports.khan.co.kr/en/article/202609241017007',
    ],
  },
  {
    id: 'evt-04',
    kind: 'team-objection',
    at: '2026-09-24',
    precision: 'approx-day',
    title: 'Both teams object to the sanctions and request a review',
    sources: ['https://www.invenglobal.com/articles/26457/teams-of-himass-and-tanvuu-object-to-permanent-pubg-bans'],
  },
]);