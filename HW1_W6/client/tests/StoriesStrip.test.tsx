import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StoriesStrip } from '../src/features/feed/StoriesStrip';
import { makePost } from './fixtures';
import { axeViolations } from './a11y';

describe('StoriesStrip + StoryViewer', () => {
  const stories = [
    makePost({ username: 'Himass Army', caption: 'Log trận 1' }),
    makePost({ username: 'TanVuu Fan', caption: 'Log trận 2' }),
  ];

  it('shows an empty message when there is nothing to show', () => {
    render(<StoriesStrip stories={[]} />);
    expect(screen.getByText(/Stories sẽ xuất hiện/)).toBeInTheDocument();
  });

  it('opens the native dialog, navigates with buttons and arrow keys, and returns focus on close', async () => {
    const user = userEvent.setup();
    render(<StoriesStrip stories={stories} />);

    const trigger = screen.getByRole('button', { name: 'Xem story của Himass Army: Log trận 1' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Himass Army' });
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByText('1 / 2')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '← Trước' })).toHaveAttribute('aria-disabled', 'true');

    const next = within(dialog).getByRole('button', { name: 'Sau →' });
    await user.click(next);
    expect(screen.getByRole('dialog', { name: 'TanVuu Fan' })).toBeInTheDocument();
    // At the last story the button is aria-disabled but keeps focus, so arrows still work
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveFocus();
    await user.click(next);
    expect(within(dialog).getByText('2 / 2')).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('dialog', { name: 'Himass Army' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(dialog).not.toHaveAttribute('open');
    expect(trigger).toHaveFocus();
  });

  it('has no axe violations', async () => {
    const { container } = render(<StoriesStrip stories={stories} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('StoriesStrip focus management', () => {
  it('returns focus to the opener even after navigating to another story', async () => {
    const user = userEvent.setup();
    const stories = [makePost({ username: 'A' }), makePost({ username: 'B' })];
    render(<StoriesStrip stories={stories} />);
    const opener = screen.getByRole('button', { name: /Xem story của A/ });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Sau →' }));
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(opener).toHaveFocus();
  });
});