import { useEffect, useId, useRef } from 'react';
import type { Reel } from '@s3t/contracts';
import { fpsFromTimestamps, fpsHealthy, recoilAt } from './telemetry';
import styles from './Reels.module.css';

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: (now: number, metadata: { mediaTime: number; presentedFrames: number }) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * Handcam POV player with a live telemetry HUD. Frame timing comes from requestVideoFrameCallback
 * (one callback per presented frame); the HUD is written through refs, so 60 updates per second never
 * re-render React. Nothing autoplays (prefers-reduced-motion and WCAG 2.2.2).
 */
export function ReelPlayer({ reel }: { reel: Reel }) {
  const videoRef = useRef<FrameCallbackVideo>(null);
  const fpsRef = useRef<HTMLElement>(null);
  const droppedRef = useRef<HTMLElement>(null);
  const recoilRef = useRef<HTMLElement>(null);
  const reticleRef = useRef<HTMLSpanElement>(null);
  const titleId = useId();

  useEffect(() => {
    const video = videoRef.current;
    if (!video?.requestVideoFrameCallback) {
      if (fpsRef.current) fpsRef.current.textContent = 'n/a in this browser';
      return;
    }
    const timestamps: number[] = [];
    let handle = 0;
    let lastPaint = 0;
    const onFrame = (now: number, metadata: { mediaTime: number }) => {
      timestamps.push(now);
      if (timestamps.length > 240) timestamps.splice(0, timestamps.length - 240);
      const { pitchDeg, yawDeg } = recoilAt(reel.recoil, metadata.mediaTime);
      reticleRef.current?.style.setProperty('--pitch', String(pitchDeg));
      reticleRef.current?.style.setProperty('--yaw', String(yawDeg));
      if (now - lastPaint > 250) {
        // Text is refreshed 4×/s: readable and cheap; the reticle still moves every frame.
        lastPaint = now;
        const fps = fpsFromTimestamps(timestamps);
        if (fpsRef.current) {
          fpsRef.current.textContent = `${fps} / ${reel.targetFps}`;
          fpsRef.current.dataset['healthy'] = String(fpsHealthy(fps, reel.targetFps));
        }
        const quality = video.getVideoPlaybackQuality?.();
        if (droppedRef.current && quality) droppedRef.current.textContent = String(quality.droppedVideoFrames);
        if (recoilRef.current) recoilRef.current.textContent = `${pitchDeg}° / ${yawDeg}°`;
      }
      handle = video.requestVideoFrameCallback?.(onFrame) ?? 0;
    };
    handle = video.requestVideoFrameCallback(onFrame);
    return () => video.cancelVideoFrameCallback?.(handle);
  }, [reel]);

  return (
    <article className={`${styles.reel} on-ink`} aria-labelledby={titleId}>
      <h2 id={titleId}>{reel.title}</h2>
      <div className={styles.stage}>
        <video ref={videoRef} className={styles.video} src={reel.videoUrl} controls playsInline muted loop preload="metadata" aria-describedby={`${titleId}-hud`} />
        <span ref={reticleRef} className={styles.reticle} aria-hidden="true" />
      </div>
      <dl id={`${titleId}-hud`} className={styles.hud} aria-label="Playback telemetry">
        <div>
          <dt>
            Frame rate<span className="visually-hidden"> (measured / target)</span>
          </dt>
          <dd ref={fpsRef}>— / {reel.targetFps}</dd>
        </div>
        <div>
          <dt>Dropped frames</dt>
          <dd ref={droppedRef}>0</dd>
        </div>
        <div>
          <dt>
            Recoil<span className="visually-hidden"> pitch / yaw</span>
          </dt>
          <dd ref={recoilRef}>{reel.recoil.length ? '0° / 0°' : 'no telemetry'}</dd>
        </div>
      </dl>
    </article>
  );
}
