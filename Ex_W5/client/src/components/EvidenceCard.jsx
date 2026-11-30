// [LAB5][Ex 0.2] Thẻ bằng chứng — <article> + <dl> ngữ nghĩa
export function EvidenceCard({ clip }) {
  const status = clip.fps >= 59.4 ? 'NOMINAL' : clip.fps >= 55 ? 'MARGINAL' : 'DESYNC';
  const titleId = `ev-title-${clip._id}`;
  return (
    <article className="evidence-card" aria-labelledby={titleId}>
      <h3 id={titleId}>{clip.title}</h3>
      <dl className="kv">
        <dt>Giải đấu</dt><dd>{clip.stage}</dd>
        <dt>FPS</dt><dd>{clip.fps}</dd>
        <dt>Recoil dọc</dt><dd>{clip.verticalRecoilDeg}°</dd>
        <dt>Trạng thái</dt><dd data-status={status}>{status}</dd>
      </dl>
    </article>
  );
}