import { useAppState } from '../context/useApp.js'
import { BanComparisonPanel } from './BanComparisonPanel.jsx'
import { TelemetryPanel } from './TelemetryPanel.jsx'

export function ReelInsights() {
  const { selectedReelId, insights } = useAppState()
  // Derived: the loaded insights belong to another reel → a new one is on its way
  const isLoading = selectedReelId !== null && insights.reelId !== selectedReelId

  if (!selectedReelId) return <p className="panel">Select a reel to inspect its telemetry.</p>
  if (!isLoading && insights.error) {
    return (
      <p className="panel" role="alert">
        Could not load this reel: {insights.error}
      </p>
    )
  }
  if (!insights.telemetry) return null

  // Keep showing the previous reel while the next one loads → no collapse / layout shift
  return (
    <div className="insights" aria-busy={isLoading}>
      <TelemetryPanel telemetry={insights.telemetry} />
      <BanComparisonPanel comparison={insights.comparison} />
    </div>
  )
}