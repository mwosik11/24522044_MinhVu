// [LAB5][Ex 3.1] Shows WebMCP support status — dual interface: human users + AI agents
import { getModelContext } from '../lib/modelContext.js';

export function AgentStatus() {
  const supported = getModelContext() !== null;
  return (
    <p role="note">
      {supported
        ? 'WebMCP: tools exposed to the browser AI agent (searchEvidenceClips, sendSupportMessage).'
        : 'WebMCP: not supported by this browser — the app still works normally for human users.'}
    </p>
  );
}