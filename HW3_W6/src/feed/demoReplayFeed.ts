import type { Match, Season } from '../domain/schema';
import { byKickoff, involves } from '../domain/results';
import { HttpSeasonFeed, type HttpFeedOptions } from './httpSeasonFeed';
import { initialFeedState, type FeedState, type SeasonFeed } from './types';

export interface DemoStep {
  minute: number;
  homeGoals: number;
  awayGoals: number;
  status: 'live' | 'finished';
}

/** Man Dan's next match, minute by minute: goes behind, equalises, concedes late. */
export const DEMO_SCRIPT: DemoStep[] = [
  { minute: 1, homeGoals: 0, awayGoals: 0, status: 'live' },
  { minute: 23, homeGoals: 0, awayGoals: 1, status: 'live' },
  { minute: 58, homeGoals: 1, awayGoals: 1, status: 'live' },
  { minute: 87, homeGoals: 1, awayGoals: 2, status: 'live' },
  { minute: 90, homeGoals: 1, awayGoals: 2, status: 'finished' },
];

/** Applies one script step to the focus team's next scheduled match (scores read from the focus side). */
export function applyDemoStep(season: Season, step: DemoStep): Season {
  const next = season.matches
    .filter((m) => (m.status === 'scheduled' || m.status === 'live') && involves(m, season.focusTeamId))
    .toSorted(byKickoff)[0];
  if (!next) return season;
  const focusHome = next.homeId === season.focusTeamId;
  const updated: Match = {
    ...next,
    status: step.status,
    homeGoals: focusHome ? step.homeGoals : step.awayGoals,
    awayGoals: focusHome ? step.awayGoals : step.homeGoals,
    minute: step.minute,
  };
  return {
    ...season,
    revision: `${season.revision}+demo-${step.minute}-${step.status}`,
    matches: season.matches.map((m) => (m.id === next.id ? updated : m)),
  };
}

/**
 * `?feed=demo`: loads the real season once, then replays a scripted live match so the
 * real-time behaviour (provisional streak, live announcements) can be shown on any day.
 */
export class DemoReplayFeed implements SeasonFeed {
  private state: FeedState = initialFeedState('demo');
  private readonly listeners = new Set<() => void>();
  private readonly source: HttpSeasonFeed;
  private base: Season | null = null;
  private stepIndex = -1;
  private timer: ReturnType<typeof setInterval> | undefined;
  private unsubscribeSource: (() => void) | undefined;

  constructor(
    options: Omit<HttpFeedOptions, 'intervalMs'>,
    private readonly stepMs = 8_000,
    private readonly script: DemoStep[] = DEMO_SCRIPT,
  ) {
    // the base season only needs loading once: an effectively infinite poll interval
    this.source = new HttpSeasonFeed({ ...options, intervalMs: 24 * 3_600_000 });
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      this.unsubscribeSource = this.source.subscribe(this.onSource);
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.unsubscribeSource?.();
        clearInterval(this.timer);
        this.timer = undefined;
      }
    };
  };

  getSnapshot = (): FeedState => this.state;

  refresh = (): Promise<void> => this.source.refresh();

  private readonly onSource = (): void => {
    const source = this.source.getSnapshot();
    this.base = source.season;
    // The match clock starts once the base season is on screen, not at subscribe time
    if (this.base && this.timer === undefined && this.listeners.size > 0) this.timer = setInterval(this.advance, this.stepMs);
    this.emit({ ...source, mode: 'demo', season: this.current() });
  };

  private readonly advance = (): void => {
    if (!this.base || this.stepIndex >= this.script.length - 1) return;
    this.stepIndex += 1;
    this.emit({ ...this.state, season: this.current(), updatedAt: Date.now() });
  };

  private current(): Season | null {
    if (!this.base) return null;
    const step = this.script[this.stepIndex];
    return step ? applyDemoStep(this.base, step) : this.base;
  }

  private emit(next: FeedState): void {
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}