import { useEffect, useMemo, useRef, useState } from 'react';
import { buildDashboard } from './domain/dashboard';
import type { SeasonFeed } from './feed/types';
import { useSeasonFeed } from './feed/useSeasonFeed';
import { trackStreakChange } from './lib/observability';
import { ErrorFallback } from './components/ErrorFallback';
import { FanStories } from './components/FanStories';
import { LiveStatus } from './components/LiveStatus';
import { RecentResults } from './components/RecentResults';
import { RelegationCard } from './components/RelegationCard';
import { StandingsTable } from './components/StandingsTable';
import { StreakCard } from './components/StreakCard';

interface Props {
  feed: SeasonFeed;
  pollSeconds: number;
}

export function App({ feed, pollSeconds }: Props) {
  const state = useSeasonFeed(feed);
  const dashboard = useMemo(() => (state.season ? buildDashboard(state.season) : null), [state.season]);

  // Announce streak changes that happen while the page is open (not the initial load).
  // "Adjust state while rendering" pattern: no effect, no extra render pass.
  const streakKey = dashboard ? `${dashboard.streak.current.length}|${dashboard.streak.provisional?.length ?? ''}` : null;
  const [seenKey, setSeenKey] = useState(streakKey);
  const [announcement, setAnnouncement] = useState('');
  if (streakKey !== seenKey) {
    if (seenKey !== null && dashboard) {
      const { current, provisional } = dashboard.streak;
      setAnnouncement(
        provisional
          ? `Trực tiếp: ${dashboard.focusTeam.name} đang bị dẫn, chuỗi thua có thể lên ${provisional.length} trận.`
          : `${dashboard.focusTeam.name}: chuỗi thua liên tiếp hiện là ${current.length} trận.`,
      );
    }
    setSeenKey(streakKey);
  }

  const official = dashboard?.streak.current.length ?? null;
  const previousOfficial = useRef<number | null>(null);
  useEffect(() => {
    if (official === null) return;
    if (previousOfficial.current !== null && previousOfficial.current !== official) trackStreakChange(previousOfficial.current, official);
    previousOfficial.current = official;
  }, [official]);

  return (
    <>
      <a className="skip-link" href="#main">
        Bỏ qua đến nội dung chính
      </a>
      <header className="site-header">
        <div>
          <h1>Man Dan FC · Theo dõi khủng hoảng</h1>
          <p className="muted">
            {state.season ? `${state.season.league} · Mùa ${state.season.season}` : 'Chuỗi thua liên tiếp và cuộc đua trụ hạng'}
          </p>
        </div>
        <LiveStatus state={state} pollSeconds={pollSeconds} onRefresh={() => void feed.refresh()} />
      </header>

      <main id="main" tabIndex={-1}>
        <p className="sr-only" aria-live="assertive" data-testid="announcer">
          {announcement}
        </p>

        {state.status === 'loading' ? <p className="card">Đang tải bảng xếp hạng…</p> : null}
        {state.status === 'error' && !dashboard ? <ErrorFallback message={state.error ?? 'Lỗi không xác định'} /> : null}

        {dashboard && state.season ? (
          <div className="grid">
            <StreakCard team={dashboard.focusTeam} streak={dashboard.streak} liveMatch={dashboard.liveMatch} />
            <RelegationCard watch={dashboard.watch} />
            <div className="span-2">
              <StandingsTable
                table={dashboard.table}
                focusTeamId={state.season.focusTeamId}
                relegationSpots={state.season.relegationSpots}
                league={state.season.league}
                round={dashboard.watch.round}
              />
            </div>
            <RecentResults team={dashboard.focusTeam} recent={dashboard.recent} nextMatch={dashboard.nextMatch} teamById={dashboard.teamById} />
            {dashboard.stories ? (
              <FanStories match={dashboard.stories.match} reactions={dashboard.stories.reactions} teamById={dashboard.teamById} />
            ) : null}
          </div>
        ) : null}
      </main>

      <footer className="site-footer muted">
        Dữ liệu hư cấu phục vụ Lab 6 (UIT · S3T). Câu lạc bộ, giải đấu và người hâm mộ đều không có thật.
      </footer>
    </>
  );
}