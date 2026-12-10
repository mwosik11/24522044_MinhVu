import { useAppState } from '../context/useApp.js'
import { formatDateTime } from '../utils/format.js'
import { AgentSimulator } from './AgentSimulator.jsx'

const MODE_LABEL = {
  CHECKING: 'Checking for WebMCP…',
  NATIVE: 'Native WebMCP — tools exposed to browser AI agents',
  SHIM: 'Dev shim — simulated agent (not a real browser agent)',
  UNSUPPORTED: 'WebMCP not available in this browser — human interface only',
}

export function AgentConsole() {
  const { agent } = useAppState()

  return (
    <aside className="panel agent-console" aria-labelledby="agent-heading">
      <h2 id="agent-heading">AI agent interface</h2>
      <p className={`mode mode--${agent.mode.toLowerCase()}`}>{MODE_LABEL[agent.mode]}</p>

      {agent.tools.length > 0 && (
        <>
          <h3>Registered tools</h3>
          <ul className="tool-list">
            {agent.tools.map((name) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </>
      )}

      {agent.mode === 'SHIM' && <AgentSimulator />}

      <h3>Agent activity</h3>
      {agent.log.length === 0 && <p className="note">No agent calls yet.</p>}
      <ol className="activity" aria-live="polite">
        {agent.log.map((entry) => (
          <li key={entry.id} className={`activity__item activity__item--${entry.status}`}>
            <time dateTime={entry.at}>{formatDateTime(entry.at)}</time> <code>{entry.tool}</code> —{' '}
            <strong>{entry.status}</strong>
            {entry.message && <span className="activity__message">{entry.message}</span>}
          </li>
        ))}
      </ol>
    </aside>
  )
}