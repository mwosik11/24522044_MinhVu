import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import type { Post } from '../../types/post';
import { formatRelative } from '../../lib/format';
import styles from './StoryViewer.module.css';

interface Props {
  stories: Post[];
  /** index of the open story, or null when closed */
  index: number | null;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

/** Native modal <dialog>: focus trap, Esc to close and inert background come for free. */
export function StoryViewer({ stories, index, onNavigate, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const story = index === null ? undefined : stories[index];

  // Sync the imperative dialog API with React state (an external system)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (story && !dialog.open) dialog.showModal();
    if (!story && dialog.open) dialog.close();
  }, [story]);

  const current = index ?? 0;
  const hasPrev = current > 0;
  const hasNext = current < stories.length - 1;

  function onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'ArrowLeft' && hasPrev) onNavigate(current - 1);
    if (e.key === 'ArrowRight' && hasNext) onNavigate(current + 1);
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onClose={onClose}
      onKeyDown={onKeyDown}
      {...(story ? { 'aria-labelledby': titleId } : { 'aria-label': 'Xem story' })}
    >
      {story && (
        <article className={styles.story}>
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {story.username}
            </h2>
            <time dateTime={story.createdAt} className={styles.time}>
              {formatRelative(story.createdAt)}
            </time>
            <p className={styles.counter} aria-live="polite">
              {current + 1} / {stories.length}
            </p>
          </header>
          <img
            className={styles.image}
            src={story.mediaUrl}
            alt={`Story của ${story.username}: ${story.caption}`}
            width={720}
            height={960}
          />
          <p className={styles.caption}>{story.caption}</p>
          <nav className={styles.nav} aria-label="Điều hướng story">
            {/* aria-disabled (not disabled) keeps focus inside the dialog at either end */}
            <button
              type="button"
              className={styles.navButton}
              aria-disabled={!hasPrev}
              onClick={() => hasPrev && onNavigate(current - 1)}
            >
              ← Trước
            </button>
            <button
              type="button"
              className={styles.navButton}
              aria-disabled={!hasNext}
              onClick={() => hasNext && onNavigate(current + 1)}
            >
              Sau →
            </button>
            <button type="button" className={styles.close} onClick={onClose} autoFocus>
              Đóng
            </button>
          </nav>
        </article>
      )}
    </dialog>
  );
}