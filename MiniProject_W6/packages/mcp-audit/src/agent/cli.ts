/**
 * npm run audit:agent -- --api http://127.0.0.1:4000 --web http://127.0.0.1:4173
 * Needs GOOGLE_GENERATIVE_AI_API_KEY (Gemini). The agent can only read; it writes nothing.
 */
import { parseArgs } from 'node:util';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createAuditAgent, MAX_AGENT_STEPS, reportFrom } from './auditAgent.js';
import { connectMcpTools } from './mcpTools.js';

for (const file of ['.env', '../../.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* optional */
  }
}

const { values } = parseArgs({ options: { api: { type: 'string' }, web: { type: 'string' } } });
const apiKey = process.env['GOOGLE_GENERATIVE_AI_API_KEY'];
if (!apiKey) {
  console.error('✖ GOOGLE_GENERATIVE_AI_API_KEY is not set (see .env.example).');
  process.exit(1);
}
const model = createGoogleGenerativeAI({ apiKey })(process.env['AUDIT_AGENT_MODEL'] || 'gemini-3.8-flash');
const { client, tools } = await connectMcpTools(process.env as Record<string, string>);
try {
  const agent = createAuditAgent(model, tools);
  const prompt = ['Audit the S3T Pulse capstone.', values.api ? `API base URL: ${values.api}.` : 'No API URL.', values.web ? `Web URL: ${values.web}.` : 'No web URL.'].join(' ');
  const result = await agent.generate({ prompt });
  const report = reportFrom(result.steps);
  console.error(`— ${result.steps.length} step(s) (max ${MAX_AGENT_STEPS})`);
  if (!report) {
    console.error('✖ The agent stopped without a valid final_report (step budget reached).');
    process.exitCode = 1;
  } else {
    console.warn(JSON.stringify(report, null, 2));
    if (report.verdict === 'fail') process.exitCode = 2;
  }
} finally {
  await client.close();
}
