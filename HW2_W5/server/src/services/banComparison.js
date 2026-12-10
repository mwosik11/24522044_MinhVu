import { summarizeTelemetry } from './telemetryStats.js';

const HOUR_MS = 3_600_000;
const ICT_OFFSET = '+07:00'; // the sources report dates in Vietnam / Korea local time

// Compares the official ban-log milestones against one handcam clip.
// It reports timing facts and footage quality only — it does NOT produce a guilty/innocent verdict.
export function compareBanTimeline(reel, frames, timeline) {
  const clipStart = new Date(reel.recordedAt);
  const clipEnd = new Date(clipStart.getTime() + reel.durationSec * 1000);
  const stats = summarizeTelemetry(frames, reel.zone);

  const events = timeline.map((evt) => {
    const at = new Date(`${evt.at}T00:00:00${ICT_OFFSET}`);
    const hoursFromClipEnd = Math.round((at.getTime() - clipEnd.getTime()) / HOUR_MS);
    return {
      id: evt.id,
      kind: evt.kind,
      at: evt.at,
      precision: evt.precision,
      title: evt.title,
      hoursAfterClip: hoursFromClipEnd,
      sources: evt.sources,
    };
  });

  const ban = events.find((e) => e.kind === 'ban-issued');
  const footageQuality = stats.fps?.badge === 'NOMINAL' ? 'USABLE_60FPS' : 'DEGRADED';

  return {
    reelId: String(reel._id),
    player: reel.player,
    clip: {
      recordedAt: clipStart.toISOString(),
      endsAt: clipEnd.toISOString(),
      durationSec: reel.durationSec,
      isSimulated: reel.isSimulated,
    },
    footage: {
      quality: footageQuality,
      fpsBadge: stats.fps?.badge ?? null,
      pctFramesWithin60fpsTolerance: stats.fps?.pctWithinTolerance ?? null,
      samplesOverOneFrameDesync: stats.desync?.samplesOverOneFrame ?? null,
    },
    banIssuedAt: ban?.at ?? null,
    clipPredatesBan: ban ? ban.hoursAfterClip > 0 : null,
    daysBetweenClipAndBan: ban ? Math.round(ban.hoursAfterClip / 24) : null,
    events,
    caveats: [
      'Ban-log dates come from press reports with day-level precision; exact server timestamps are not public.',
      'Telemetry for these clips is simulated lab data.',
      "KRAFTON's stated finding was stream-sniping (use of external information); recoil and fps data do not address that finding directly.",
    ],
  };
}