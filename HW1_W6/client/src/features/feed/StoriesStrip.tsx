import { useRef, useState } from 'react';
import type { Post } from '../../types/post';
import { StoryViewer } from './StoryViewer';
import styles from './StoriesStrip.module.css';

interface Props {
  stories: Post[];
}

export function StoriesStrip({ stories }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  function scrollBy(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  }

  function open(index: number, trigger: HTMLButtonElement) {
    openerRef.current = trigger;
    setOpenIndex(index);
  }

  function close() {
    setOpenIndex(null);
    // Return focus to the button that opened the viewer (WCAG 2.4.3 focus order)
    openerRef.current?.focus();
    openerRef.current = null;
  }

  return (
    <section className={styles.strip} aria-labelledby="stories-heading">
      <div className={styles.head}>
        <h2 id="stories-heading" className={styles.heading}>
          Nhật ký sự cố mới nhất
        </h2>
        {stories.length > 3 && (
          <div className={styles.scrollButtons}>
            <button type="button" className={styles.scroll} onClick={() => scrollBy(-1)} aria-label="Cuộn stories sang trái">
              ←
            </button>
            <button type="button" className={styles.scroll} onClick={() => scrollBy(1)} aria-label="Cuộn stories sang phải">
              →
            </button>
          </div>
        )}
      </div>

      {stories.length === 0 ? (
        <p className={styles.empty}>Stories sẽ xuất hiện khi có bằng chứng đầu tiên.</p>
      ) : (
        <ul ref={trackRef} className={styles.track}>
          {stories.map((story, index) => (
            <li key={story._id} className={styles.item}>
              <button
                type="button"
                className={styles.story}
                onClick={(e) => open(index, e.currentTarget)}
                aria-label={`Xem story của ${story.username}: ${story.caption}`}
              >
                <img className={styles.thumb} src={story.mediaUrl} alt="" width={72} height={72} loading="lazy" />
                <span className={styles.name} aria-hidden="true">
                  {story.username}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <StoryViewer stories={stories} index={openIndex} onNavigate={setOpenIndex} onClose={close} />
    </section>
  );
}