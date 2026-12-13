import { isStepCount, ToolLoopAgent, type LanguageModel, type ToolSet } from 'ai'

/** Hard cap on model ↔ tool round trips in one generate() call (prevents runaway token spend). */
export const MAX_AGENT_STEPS = 15

/** Tools that change files on disk: the loop pauses and waits for a human decision. */
export const MUTATING_TOOLS = ['apply_a11y_patch'] as const

export const QA_INSTRUCTIONS = [
  'You are a web QA agent for a React 19 + TypeScript project.',
  'Use check_env_leaks and audit_wcag_buttons to find secret leaks and WCAG 2.2 AA button problems.',
  'When a browser snapshot tool is available, use it to verify the live accessibility tree.',
  'For every "clickable-non-interactive" finding, call apply_a11y_patch with its file and line.',
  'Never invent findings: only report what the tools returned.',
  'Finish with a short Markdown report: leaks, accessibility issues, patches applied or rejected.',
].join('\n')

export function createQaAgent({ model, tools }: { model: LanguageModel; tools: ToolSet }) {
  return new ToolLoopAgent({
    model,
    instructions: QA_INSTRUCTIONS,
    tools,
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    // Human-in-the-loop: file writes never run without an explicit "yes"
    toolApproval: { apply_a11y_patch: 'user-approval' },
  })
}