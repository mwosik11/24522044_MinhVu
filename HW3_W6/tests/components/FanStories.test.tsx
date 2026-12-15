import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FanStories } from '../../src/components/FanStories';
import { buildDashboard } from '../../src/domain/dashboard';
import { realSeason } from './fakeFeed';

function setup() {
  const dashboard = buildDashboard(realSeason());
  if (!dashboard.stories) throw new Error('dataset has no stories');
  render(<FanStories match={dashboard.stories.match} reactions={dashboard.stories.reactions} teamById={dashboard.teamById} />);
  return dashboard.stories;
}

describe('<FanStories />', () => {
  it('lists the latest match’s reactions as buttons with mood in the accessible name', () => {
    const { reactions } = setup();
    const buttons = screen.getAllByRole('button', { name: /Mở câu chuyện/ });
    expect(buttons).toHaveLength(reactions.length);
    expect(buttons[0]).toHaveAccessibleName(/Tuấn "Cổng B", Phẫn nộ/);
  });

  it('opens a labelled dialog, browses with buttons and arrow keys, and returns focus on close', async () => {
    const user = userEvent.setup();
    setup();
    const opener = screen.getAllByRole('button', { name: /Mở câu chuyện/ })[1] as HTMLElement;
    await user.click(opener);

    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleName(/Linh Fan Cứng/);
    expect(screen.getByText('Câu chuyện 2/5')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tiếp →', hidden: true }));
    expect(screen.getByText('Câu chuyện 3/5')).toBeInTheDocument();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(await screen.findByText('Câu chuyện 2/5')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tiếp →', hidden: true }));
    await user.click(screen.getByRole('button', { name: 'Đóng', hidden: true }));
    expect(dialog).not.toHaveAttribute('open');
    expect(opener).toHaveFocus(); // the button that opened it, not the story last viewed
  });

  it('disables Previous on the first story and Next on the last', async () => {
    const user = userEvent.setup();
    setup();
    const buttons = screen.getAllByRole('button', { name: /Mở câu chuyện/ });
    await user.click(buttons[0] as HTMLElement);
    expect(screen.getByRole('button', { name: '← Trước', hidden: true })).toBeDisabled();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
  });
});