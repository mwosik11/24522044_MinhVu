/**
 * Interactive QA agent:
 *   npm run agent -- --workspace .demo-workspace --url http://127.0.0.1:4173/ --fix src/EvidenceCard.tsx
 *
 * Every call to propose_a11y_patch pauses and asks y/N on the terminal. Without a TTY
 * (CI, piped input) the answer is always "no": the agent can never write files unattended.
 */
import { createInterface } from 'node:readline/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createQaAgent, MAX_AGENT_STEPS } from './qaAgent.js';
import { connectMcpTools } from './mcpTools.js';
import { resolveModel } from './model.js';
import { runQaSession, type ApprovalRequest } from './session.js';

try {
  process.loadEnvFile('.env');
} catch {
  /* .env is optional */
}

const { values } = parseArgs({
  options: {
    workspace: { type: 'string', default: process.env.MCP_WORKSPACE_ROOT ?? '.' },
    url: { type: 'string' },
    fix: { type: 'string', multiple: true, default: [] },
    prompt: { type: 'string' },
  },
});

const workspace = path.resolve(values.workspace ?? '.');
const prompt =
  values.prompt ??
  [
    `Audit the project in the workspace root.`,
    values.url ? `Audit the running page ${values.url}.` : 'No URL to audit.',
    values.fix && values.fix.length > 0 ? `Propose accessibility patches for: ${values.fix.join(', ')}.` : 'Do not patch files.',
  ].join(' ');

async function askHuman(request: ApprovalRequest): Promise<boolean> {
  console.error('\n────────── APPROVAL REQUIRED ──────────');
  console.error(`Tool:   ${request.toolName}`);
  console.error(`Input:  ${JSON.stringify(request.input)}`);
  if (request.reason) console.error(`Why:    ${request.reason}`);
  if (!process.stdin.isTTY) {
    console.error('No interactive terminal: DENIED automatically.');
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await rl.question('Allow this file change? [y/N] ');
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

let model: ReturnType<typeof resolveModel>;
try {
  model = resolveModel(process.env.QA_AGENT_MODEL); // fail fast, before spawning the server
} catch (err) {
  console.error(`✖ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

const { client, tools } = await connectMcpTools({
  ...(process.env as Record<string, string>),
  MCP_WORKSPACE_ROOT: workspace,
});

try {
  const agent = createQaAgent(model, tools);
  console.error(`QA agent: workspace=${workspace}, max ${MAX_AGENT_STEPS} steps per run, patch tool needs approval.`);
  const result = await runQaSession(agent, prompt, askHuman);

  console.log(result.text);
  console.error(
    `\n— ${result.totalSteps} step(s), ${result.rounds} round(s), approvals: ` +
      (result.decisions.map((d) => `${d.toolName}=${d.approved ? 'approved' : 'denied'}`).join(', ') || 'none'),
  );
} finally {
  await client.close();
}