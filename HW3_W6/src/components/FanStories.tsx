import { useEffect, useId, useRef, useState } from 'react';
import type { Match, Reaction, Team } from '../domain/schema';
import { formatMatchDate, formatTime } from '../lib/format';
import { MOOD } from '../lib/labels';

interface Props {
  match: Match;
  reactions: Reaction[];
  teamById: Map<string, Team>;
}

/**
 * Post-match fan reaction "stories": a row of avatar buttons, each opening a native <dialog>.
 * The dialog gives focus trapping, Esc to close and inert background for free; focus goes back
 * to the button that opened it. No auto-advance (WCAG 2.2.2: users control the pace).
 */
export function FanStories({ match, reactions, teamById }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  /** The button that opened the dialog: focus goes back to it even after browsing to other stories */
  const openedFrom = useRef<number | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const titleId = useId();
  const home = teamById.get(match.homeId)?.name ?? match.homeId;
  const away = teamById.get(match.awayId)?.name ?? match.awayId;

  const open = (i: number) => {
    openedFrom.current = i;
    setIndex(i);
    dialogRef.current?.showModal();
  };

  const onClose = () => {
    const opener = openedFrom.current === null ? null : openerRefs.current[openedFrom.current];
    openedFrom.current = null;
    setIndex(null);
    opener?.focus();
  };

  const go = (step: number) => setIndex((i) => (i === null ? i : Math.min(Math.max(i + step, 0), reactions.length - 1)));

  // ← / → browse while the dialog is open (the Previous/Next buttons stay the primary control)
  const isOpen = index !== null;
  const count = reactions.length;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step) setIndex((i) => (i === null ? i : Math.min(Math.max(i + step, 0), count - 1)));
    };
    dialog.addEventListener('keydown', onKey);
    return () => dialog.removeEventListener('keydown', onKey);
  }, [isOpen, count]);

  const story = index === null ? null : reactions[index];

  return (
    <section className="card" aria-labelledby="stories-title">
      <h2 id="stories-title">Cảm xúc người hâm mộ sau trận</h2>
      <p className="muted">
        {home} {match.homeGoals}–{match.awayGoals} {away} · <time dateTime={match.kickoff}>{formatMatchDate(match.kickoff)}</time>
      </p>
      <ul className="stories">
        {reactions.map((reaction, i) => (
          <li key={reaction.id}>
            <button
              type="button"
              className="story-chip"
              ref={(el) => {
                openerRefs.current[i] = el;
              }}
              onClick={() => open(i)}
            >
              <span className="story-chip__avatar" aria-hidden="true">
                {MOOD[reaction.mood].emoji}
              </span>
              <span className="story-chip__name">{reaction.author}</span>
              <span className="sr-only">, {MOOD[reaction.mood].label}. Mở câu chuyện</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        className="story-dialog"
        aria-labelledby={titleId}
        onClose={onClose}
      >
        {story && index !== null ? (
          <article>
            <header className="story-dialog__header">
              <p className="muted">
                Câu chuyện {index + 1}/{reactions.length}
              </p>
              <h3 id={titleId}>
                <span aria-hidden="true">{MOOD[story.mood].emoji} </span>
                {story.author}
              </h3>
              <p className="badge">{MOOD[story.mood].label}</p>
            </header>
            <blockquote className="story-dialog__text">{story.text}</blockquote>
            <p className="muted">
              Đăng lúc <time dateTime={story.postedAt}>{formatTime(story.postedAt)}</time>
            </p>
            <div className="story-dialog__actions">
              <button type="button" onClick={() => go(-1)} disabled={index === 0}>
                ← Trước
              </button>
              <button type="button" onClick={() => go(1)} disabled={index === reactions.length - 1}>
                Tiếp →
              </button>
              <button type="button" className="primary" onClick={() => dialogRef.current?.close()}>
                Đóng
              </button>
            </div>
          </article>
        ) : null}
      </dialog>
    </section>
  );
}