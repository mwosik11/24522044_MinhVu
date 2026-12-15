import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { applyDemoStep } from '../../src/feed/demoReplayFeed';
import { FakeFeed, realSeason } from './fakeFeed';

function setup() {
  const feed = new FakeFeed();
  const view = render(<App feed={feed} pollSeconds={30} />);
  return { feed, ...view };
}

describe('<App />', () => {
  it('shows a loading state, then the dashboard', () => {
    const { feed } = setup();
    expect(screen.getByText('Đang tải bảng xếp hạng…')).toBeInTheDocument();
    act(() => feed.load(realSeason()));
    expect(screen.getByRole('heading', { level: 1, name: /Man Dan FC/ })).toBeInTheDocument();
    expect(screen.getByTestId('streak-count')).toHaveTextContent('5 trận');
    expect(screen.getByTestId('focus-position')).toHaveTextContent('18');
    expect(screen.getByTestId('delta-second-bottom')).toHaveTextContent('+3 điểm');
    expect(screen.getByTestId('zone-status')).toHaveTextContent('Nhóm xuống hạng');
  });

  it('renders an accessible standings table with the focus row marked', () => {
    const { feed } = setup();
    act(() => feed.load(realSeason()));
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(21);
    const focusRow = screen.getByTestId('row-man-dan');
    expect(focusRow).toHaveAttribute('aria-current', 'true');
    expect(within(focusRow).getByRole('rowheader')).toHaveTextContent('Man Dan FC');
    expect(within(screen.getByTestId('row-pho-hien')).getByText('Áp chót')).toBeInTheDocument();
    expect(within(screen.getByTestId('row-pho-hien')).getByText(/4 điểm phạt/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /có thể cuộn ngang/ })).toHaveAttribute('tabindex', '0');
  });

  it('announces live changes but not the initial load', () => {
    const { feed } = setup();
    const season = realSeason();
    act(() => feed.load(season));
    expect(screen.getByTestId('announcer')).toBeEmptyDOMElement();

    act(() => feed.load(applyDemoStep(season, { minute: 23, homeGoals: 0, awayGoals: 1, status: 'live' })));
    expect(screen.getByTestId('provisional')).toHaveTextContent('phút 23');
    expect(screen.getByTestId('announcer')).toHaveTextContent('chuỗi thua có thể lên 6 trận');

    act(() => feed.load(applyDemoStep(season, { minute: 90, homeGoals: 1, awayGoals: 2, status: 'finished' })));
    expect(screen.getByTestId('streak-count')).toHaveTextContent('6 trận');
    expect(screen.getByTestId('announcer')).toHaveTextContent('chuỗi thua liên tiếp hiện là 6 trận');
  });

  it('keeps stale data visible with a warning when a refresh fails', () => {
    const { feed } = setup();
    act(() => feed.load(realSeason()));
    act(() => feed.push({ stale: true, error: 'HTTP 503 while loading the table' }));
    expect(screen.getByTestId('live-status')).toHaveTextContent('đang hiển thị dữ liệu cũ');
    expect(screen.getByTestId('streak-count')).toBeInTheDocument();
  });

  it('shows an alert when the first load fails', () => {
    const { feed } = setup();
    act(() => feed.push({ status: 'error', error: 'Failed to fetch' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to fetch');
  });

  it('refresh button asks the feed to reload; unmount unsubscribes (stops polling)', async () => {
    const { feed, unmount } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    expect(feed.refresh).toHaveBeenCalledTimes(1);
    expect(feed.subscribers).toBe(1);
    unmount();
    expect(feed.subscribers).toBe(0);
  });
});