// Tiny dependency-free SVG line chart. The numbers it shows are also listed as text in the panel,
// so the chart is decorative for screen readers apart from its summary label.
export function Sparkline({ values, min, max, threshold, label }) {
  const width = 240
  const height = 48
  const span = max - min || 1
  const x = (i) => (i / Math.max(values.length - 1, 1)) * width
  const y = (v) => height - ((Math.min(Math.max(v, min), max) - min) / span) * height
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')

  return (
    <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} preserveAspectRatio="none">
      {threshold !== undefined && (
        <line x1="0" x2={width} y1={y(threshold)} y2={y(threshold)} className="sparkline__threshold" />
      )}
      <polyline points={points} className="sparkline__line" />
    </svg>
  )
}