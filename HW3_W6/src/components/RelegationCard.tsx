import type { RelegationWatch } from '../domain/relegation';
import { signed } from '../lib/format';
import { ZONE_LABEL } from '../lib/labels';

function movementText(movement: number | null): string {
  if (movement === null) return 'Chưa có vòng trước để so sánh.';
  if (movement > 0) return `Tăng ${movement} bậc so với vòng trước.`;
  if (movement < 0) return `Tụt ${Math.abs(movement)} bậc so với vòng trước.`;
  return 'Giữ nguyên vị trí so với vòng trước.';
}

function deltaSentence(watch: RelegationWatch): string {
  const { focus, secondFromBottom, pointsToSecondFromBottom: delta } = watch;
  if (focus.team.id === secondFromBottom.team.id) return `${focus.team.name} đang đứng áp chót.`;
  if (delta > 0) return `Hơn đội áp chót ${secondFromBottom.team.name} ${delta} điểm.`;
  if (delta < 0) return `Kém đội áp chót ${secondFromBottom.team.name} ${Math.abs(delta)} điểm.`;
  return `Bằng điểm đội áp chót ${secondFromBottom.team.name}.`;
}

export function RelegationCard({ watch }: { watch: RelegationWatch }) {
  const { focus, pointsToSecondFromBottom, pointsToSafety, safetyPosition, status, deltaChange, round } = watch;
  return (
    <section className={`card relegation relegation--${status}`} aria-labelledby="relegation-title">
      <h2 id="relegation-title">Cuộc đua trụ hạng</h2>
      <dl className="stats">
        <div>
          <dt>Vị trí</dt>
          <dd data-testid="focus-position">{focus.position}</dd>
        </div>
        <div>
          <dt>Cách vị trí áp chót</dt>
          <dd data-testid="delta-second-bottom">{signed(pointsToSecondFromBottom)} điểm</dd>
        </div>
        <div>
          <dt>Cách vị trí an toàn ({safetyPosition})</dt>
          <dd>{signed(pointsToSafety)} điểm</dd>
        </div>
      </dl>
      <p className="badge" data-testid="zone-status">
        Tình trạng: <strong>{ZONE_LABEL[status]}</strong>
      </p>
      <p>{deltaSentence(watch)}</p>
      <p className="muted">
        Sau vòng {round}: {movementText(watch.movement)}
        {deltaChange !== null && deltaChange !== 0
          ? ` Khoảng cách tới vị trí áp chót ${deltaChange > 0 ? 'nới rộng' : 'thu hẹp'} ${Math.abs(deltaChange)} điểm.`
          : ''}
      </p>
    </section>
  );
}