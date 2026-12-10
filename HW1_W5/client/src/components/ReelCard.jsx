import { useEffect, useRef, useState } from 'react'
import { RecoilTelemetryHud } from './RecoilTelemetryHud.jsx'
import { TelemetryTicker } from './TelemetryTicker.jsx'
import { EndorseButton } from './EndorseButton.jsx'

export function ReelCard({ reel, isFirst = false }) {
  const containerRef = useRef(null)
  const videoRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(true) // muted by default → browsers allow autoplay

  // Viewport auto-play engine: only the clip covering >= 75% of the viewport plays.
  useEffect(() => {
    const container = containerRef.current
    const video = videoRef.current
    if (!container || !video) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (reducedMotion) return // respect the user's preference: no autoplay
          video.play().catch((err) => {
            // Autoplay was blocked (usually because sound is on) → force muted
            console.debug('Autoplay blocked:', err.name)
            video.muted = true
            setIsMuted(true)
          })
        } else {
          video.pause() // free the hardware decoder once the clip leaves the viewport
        }
      },
      { threshold: 0.75 },
    )

    observer.observe(container)
    return () => observer.disconnect() // teardown prevents observer leaks
  }, [])

  const togglePlayback = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) video.play().catch(() => setIsPlaying(false))
    else video.pause()
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setIsMuted(video.muted)
  }

  const headingId = `reel-title-${reel._id}`

  return (
    <article ref={containerRef} className="reel" aria-labelledby={headingId}>
      <video
        ref={videoRef}
        className="reel__video"
        src={reel.videoUrl || undefined}
        poster={reel.posterUrl || undefined}
        muted={isMuted}
        loop
        playsInline
        preload={isFirst ? 'metadata' : 'none'}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      <RecoilTelemetryHud
        telemetry={{ fps: reel.fps, verticalRecoilDeg: reel.verticalRecoilDeg, syncOffsetMs: reel.syncOffsetMs }}
        zone={reel.zone}
      />

      <footer className="reel__overlay">
        <TelemetryTicker reel={reel} />
        <h2 id={headingId} className="reel__title">
          {reel.title}
        </h2>
        <ul className="reel__tags" aria-label="Tags">
          <li>#{reel.player}</li>
          <li>{reel.stage}</li>
          <li>{reel.tournament}</li>
          {reel.isSimulated && <li className="tag--warn">Simulated data</li>}
        </ul>
        <menu className="reel__controls">
          <li>
            <button
              type="button"
              className="icon-btn"
              aria-pressed={isPlaying}
              aria-label="Toggle reel playback"
              onClick={togglePlayback}
            >
              <span aria-hidden="true">{isPlaying ? '❚❚' : '▶'}</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="icon-btn"
              aria-pressed={!isMuted}
              aria-label="Sound on"
              onClick={toggleMute}
            >
              <span aria-hidden="true">{isMuted ? '🔇' : '🔊'}</span>
            </button>
          </li>
          <li>
            <EndorseButton reel={reel} />
          </li>
        </menu>
      </footer>
    </article>
  )
}