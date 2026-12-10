import { useEvidenceData } from '../hooks/useEvidenceData.js'
import { useSelectedReelInsights } from '../hooks/useSelectedReelInsights.js'

// Renders nothing: owns all data fetching so the visible panels stay presentational.
export function DataLoader() {
  useEvidenceData()
  useSelectedReelInsights()
  return null
}