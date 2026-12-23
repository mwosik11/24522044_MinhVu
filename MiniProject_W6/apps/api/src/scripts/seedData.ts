/** Fictional demo content only: no real people, clubs or legal cases. */
export const TEAMS = [
  { teamId: 'riverside-rovers', name: 'Riverside Rovers', won: 11, drawn: 3, lost: 2, goalsFor: 34, goalsAgainst: 14 },
  { teamId: 'harbour-city', name: 'Harbour City', won: 10, drawn: 4, lost: 2, goalsFor: 30, goalsAgainst: 15 },
  { teamId: 'northgate-athletic', name: 'Northgate Athletic', won: 9, drawn: 3, lost: 4, goalsFor: 27, goalsAgainst: 18 },
  { teamId: 'old-mill-united', name: 'Old Mill United', won: 7, drawn: 5, lost: 4, goalsFor: 24, goalsAgainst: 20 },
  { teamId: 'lakeside-town', name: 'Lakeside Town', won: 6, drawn: 5, lost: 5, goalsFor: 21, goalsAgainst: 21 },
  { teamId: 'westbrook-wanderers', name: 'Westbrook Wanderers', won: 5, drawn: 5, lost: 6, goalsFor: 19, goalsAgainst: 22 },
  { teamId: 'copper-valley', name: 'Copper Valley', won: 4, drawn: 5, lost: 7, goalsFor: 17, goalsAgainst: 24 },
  { teamId: 'saint-elm-sc', name: 'Saint Elm SC', won: 3, drawn: 6, lost: 7, goalsFor: 15, goalsAgainst: 23 },
  { teamId: 'man-dan-fc', name: 'Man Dan FC', won: 3, drawn: 4, lost: 9, goalsFor: 13, goalsAgainst: 27 },
  { teamId: 'bayview-borough', name: 'Bayview Borough', won: 2, drawn: 4, lost: 10, goalsFor: 11, goalsAgainst: 30 }
] as const;

export const DOSSIERS = [
  {
    _id: 'riverside-playground-safety',
    title: 'Riverside playground safety review',
    summary: 'Residents collect photos and inspection notes about a broken playground fence and ask the district to repair it before the school holidays.',
    status: 'open',
    petition: { _id: 'riverside-playground-repair', title: 'Repair the Riverside playground fence', goal: 500 }
  },
  {
    _id: 'night-bus-route-14',
    title: 'Night bus route 14 reliability',
    summary: 'Commuters document late and cancelled night buses with timestamps and ask for a published reliability report.',
    status: 'verified',
    petition: { _id: 'night-bus-14-report', title: 'Publish a monthly reliability report for route 14', goal: 300 }
  }
] as const;

export const WELCOME_POST = {
  authorUid: 'seed',
  authorName: 'S3T Pulse',
  body: 'Matchday thread is open: share your reaction to the next Man Dan FC game.',
  mediaUrl: null,
  clientRequestId: '00000000-0000-4000-8000-000000000001'
};
