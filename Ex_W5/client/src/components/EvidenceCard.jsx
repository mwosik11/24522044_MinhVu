// [LAB5][Ex 0.2] Evidence card — semantic <article> + <dl>
export function EvidenceCard({ clip }) {
  const status = clip.fps >= 59.4 ? 'NOMINAL' : clip.fps >= 55 ? 'MARGINAL' : 'DESYNC';
  const titleId = `ev-title-${clip._id}`;
  return (
    <article className="evidence-card" aria-labelledby={titleId}>
      <h3 id={titleId}>{clip.title}</h3>
      <dl className="kv">
        <dt>Stage</dt><dd>{clip.stage}</dd>
        <dt>FPS</dt><dd>{clip.fps}</dd>
        <dt>Vertical recoil</dt><dd>{clip.verticalRecoilDeg}°</dd>
        <dt>Status</dt><dd data-status={status}>{status}</dd>
      </dl>
    </article>
  );
}