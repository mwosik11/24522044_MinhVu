// [LAB5][Ex 1.1 + Sprint 2] ReelCard — IntersectionObserver(0.75) auto play/pause, guarded play().catch(),
// disconnect on unmount. Replaces react-ticker (dead) + MUI v4 with a CSS marquee + semantic buttons
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { EndorseButton } from './EndorseButton.jsx';

export function ReelCard({ reel }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting) {
          video.play().catch(() => setMuted(true)); // browser blocked unmuted autoplay
        } else {
          video.pause(); // free the hardware decoder when off-screen
        }
      },
      { threshold: 0.75 },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => setMuted(true));
    else video.pause();
  };

  const tickerText = `FPS ${reel.fps} · RECOIL ${reel.verticalRecoilDeg}° · SYNC ${reel.syncOffsetMs ?? 0}ms · ${reel.stage} · `;
  const titleId = `reel-title-${reel._id}`;

  return (
    <article ref={containerRef} className="reel" aria-labelledby={titleId}>
      <video
        ref={videoRef}
        className="reel__video"
        src={reel.videoUrl}
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      <p className="reel__ticker" aria-hidden="true">
        <span className="reel__ticker-track">{tickerText.repeat(4)}{tickerText.repeat(4)}</span>
      </p>
      <header className="reel__overlay">
        <h3 id={titleId}>{reel.title}</h3>
        <p>{reel.player} · {reel.stage}</p>
      </header>
      <footer className="reel__controls">
        <EndorseButton reelId={reel._id} initialCount={reel.endorsements} />
        <button type="button" className="icon-btn" aria-pressed={isPlaying} aria-label="Play or pause reel" onClick={togglePlay}>
          {isPlaying ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
        </button>
        <button type="button" className="icon-btn" aria-pressed={!muted} aria-label="Toggle sound" onClick={() => setMuted((m) => !m)}>
          {muted ? <VolumeX aria-hidden="true" size={20} /> : <Volume2 aria-hidden="true" size={20} />}
        </button>
      </footer>
    </article>
  );
}