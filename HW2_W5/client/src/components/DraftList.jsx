import { useAppState } from '../context/useApp.js'
import { formatDateTime } from '../utils/format.js'

export function DraftList() {
  const { drafts } = useAppState()

  return (
    <section className="panel" aria-labelledby="drafts-heading">
      <h2 id="drafts-heading">Staged appeal drafts ({drafts.items.length})</h2>
      {drafts.status === 'ERROR' && <p role="alert">Could not load drafts: {drafts.error}</p>}
      {drafts.status === 'SUCCESS' && drafts.items.length === 0 && <p>No drafts staged yet.</p>}

      <ol className="draft-list">
        {drafts.items.map((draft) => (
          <li key={draft._id} className="draft">
            <p className="draft__meta">
              <span className={`tag tag--${draft.source}`}>{draft.source === 'agent' ? 'AI agent' : 'Human'}</span> #
              {draft.playerTag} · <time dateTime={draft.createdAt}>{formatDateTime(draft.createdAt)}</time> ·{' '}
              {draft.status}
            </p>
            {/* Rendered as plain text — React escapes it, never dangerouslySetInnerHTML for untrusted content */}
            <p className="draft__text">{draft.appealText}</p>
            {draft.supportingQuote && <blockquote>{draft.supportingQuote}</blockquote>}
            {draft.injectionFlags.length > 0 && (
              <p className="warning">Flagged: {draft.injectionFlags.join(', ')}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}