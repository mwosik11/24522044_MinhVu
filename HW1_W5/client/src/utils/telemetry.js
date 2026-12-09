// Baseline vertical recoil (degrees) per server zone — simulated values for the lab.
export const ZONE_BASELINE_DEG = { AS: 14.0, KR: 13.6, SEA: 14.4 }

export function calcZoneDelta(verticalRecoilDeg, zone) {
  const baseline = ZONE_BASELINE_DEG[zone] ?? ZONE_BASELINE_DEG.AS
  return Math.round((verticalRecoilDeg - baseline) * 100) / 100
}

// NOMINAL: 60fps ± 1% (>= 59.4) · MARGINAL: 55–59.4 · DESYNC: < 55
export function getFpsBadge(fps) {
  if (fps >= 59.4) return 'NOMINAL'
  if (fps >= 55) return 'MARGINAL'
  return 'DESYNC'
}

export function formatSigned(value, unit = '') {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value}${unit}`
}