import { RESULT_LABEL, type Result } from '../domain/match.ts'

interface ResultBadgeProps {
  result: Result
  /** Compact badges show only the letter visually; the word stays available to screen readers. */
  compact?: boolean
}

export function ResultBadge({ result, compact = false }: ResultBadgeProps) {
  const label = RESULT_LABEL[result]
  if (!compact) {
    return <span className={`badge badge-${result}`}>{label}</span>
  }
  return (
    <span className={`badge badge-${result}`}>
      <span aria-hidden="true">{result}</span>
      <span className="visually-hidden">{label}</span>
    </span>
  )
}