import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EvidencePostCard } from '../src/features/feed/EvidencePostCard';
import { PostStream } from '../src/features/feed/PostStream';
import { makePost } from './fixtures';
import { axeViolations } from './a11y';

describe('EvidencePostCard', () => {
  const post = makePost({ username: 'TanVuu Fan', caption: 'Handcam vòng 4' });

  it('renders an accessible article named by the author', () => {
    render(<EvidencePostCard item={{ post, sync: 'confirmed' }} />);
    expect(screen.getByRole('article', { name: 'TanVuu Fan' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Handcam vòng 4/ })).toHaveAttribute('src', post.mediaUrl);
    expect(screen.getByRole('img', { name: /Handcam vòng 4/ })).toHaveAttribute('loading', 'lazy');
    expect(screen.getByText(/Handcam vòng 4/, { selector: 'figcaption' })).toBeInTheDocument();
  });

  it('Like and Verify are real toggle buttons with aria-pressed', async () => {
    const user = userEvent.setup();
    render(<EvidencePostCard item={{ post, sync: 'confirmed' }} />);

    const like = screen.getByRole('button', { name: 'Thích bài đăng của TanVuu Fan' });
    expect(like).toHaveAttribute('aria-pressed', 'false');
    await user.click(like);
    expect(screen.getByRole('button', { name: 'Bỏ thích bài đăng của TanVuu Fan' })).toHaveAttribute('aria-pressed', 'true');

    const verify = screen.getByRole('button', { name: 'Xác minh bằng chứng của TanVuu Fan' });
    await user.keyboard('{Tab}');
    expect(verify).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(verify).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText('Đã xác minh').length).toBeGreaterThan(0);
  });

  it('Share copies the link when Web Share is unavailable', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<EvidencePostCard item={{ post, sync: 'confirmed' }} />);
    await user.click(screen.getByRole('button', { name: /Chia sẻ/ }));
    expect(writeText).toHaveBeenCalledWith(post.mediaUrl);
    expect(await screen.findByText('Đã sao chép liên kết ảnh.')).toBeInTheDocument();
  });

  it('pending card shows the local preview, is busy and has no actions', () => {
    render(<EvidencePostCard item={{ post, sync: 'pending', previewUrl: 'blob:preview' }} />);
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('img', { name: /Handcam/ })).toHaveAttribute('src', 'blob:preview');
    expect(screen.queryByRole('button', { name: /Thích/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Đang đăng bài');
  });

  it('failed card offers retry and dismiss with the request id', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    const failed = makePost({ clientRequestId: 'req-9' });
    render(
      <EvidencePostCard
        item={{ post: failed, sync: 'failed', errorMessage: 'HTTP 401' }}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 401');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    await user.click(screen.getByRole('button', { name: 'Bỏ bài này' }));
    expect(onRetry).toHaveBeenCalledWith('req-9');
    expect(onDismiss).toHaveBeenCalledWith('req-9');
  });

  it('renders user text as text (no HTML injection)', () => {
    const evil = makePost({ caption: '<img src=x onerror=alert(1)>' });
    const { container } = render(<EvidencePostCard item={{ post: evil, sync: 'confirmed' }} />);
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('has no axe violations', async () => {
    const { container } = render(<EvidencePostCard item={{ post, sync: 'confirmed' }} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('PostStream', () => {
  const noop = () => {};

  it('shows a busy skeleton while loading', () => {
    render(<PostStream state={{ status: 'loading', error: null, items: [] }} onReload={noop} onRetry={noop} onDismiss={noop} />);
    expect(screen.getByRole('list', { name: 'Đang tải bảng tin' })).toHaveAttribute('aria-busy', 'true');
  });

  it('shows an error with a working reload button', async () => {
    const onReload = vi.fn();
    render(<PostStream state={{ status: 'error', error: 'HTTP 503', items: [] }} onReload={onReload} onRetry={noop} onDismiss={noop} />);
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 503');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it('renders an ordered list of posts, newest first, with an empty state otherwise', () => {
    const posts = [makePost(), makePost()];
    const { rerender } = render(
      <PostStream state={{ status: 'ready', error: null, items: [] }} onReload={noop} onRetry={noop} onDismiss={noop} />,
    );
    expect(screen.getByText(/Chưa có bằng chứng/)).toBeInTheDocument();

    rerender(
      <PostStream
        state={{ status: 'ready', error: null, items: posts.map((post) => ({ post, sync: 'confirmed' as const })) }}
        onReload={noop}
        onRetry={noop}
        onDismiss={noop}
      />,
    );
    const list = screen.getByRole('list', { name: /mới nhất trước/ });
    expect(list.tagName).toBe('OL');
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});