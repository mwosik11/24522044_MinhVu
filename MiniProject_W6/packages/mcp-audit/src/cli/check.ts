/**
 * Deterministic CI gates built on the same read-only MCP tool functions the agent uses:
 *   npm run check -w packages/mcp-audit -- guardrails
 *   npm run check -w packages/mcp-audit -- secrets
 *   npm run check -w packages/mcp-audit -- probe http://127.0.0.1:4000
 * Exit code 1 when a gate fails. No model, no API key, no writes.
 */
import { auditConfig } from '../config.js';
import { checkGuardrails } from '../tools/checkGuardrails.js';
import { probeApiAuth } from '../tools/probeApiAuth.js';
import { scanSecrets } from '../tools/scanSecrets.js';
import { Workspace } from '../workspace.js';

const [command, argument] = process.argv.slice(2);
const config = auditConfig();
const workspace = await Workspace.open(config.root);

switch (command) {
  case 'guardrails': {
    const { findings, rulesChecked } = await checkGuardrails(workspace);
    console.warn(`check_guardrails: ${rulesChecked.length} rules, ${findings.length} finding(s)`);
    findings.forEach((f) => console.error(`  ${f.severity.toUpperCase()} ${f.rule} ${f.file}:${f.line} — ${f.detail}`));
    process.exitCode = findings.length ? 1 : 0;
    break;
  }
  case 'secrets': {
    // A local, gitignored .env is expected on a laptop; only committed-looking secrets fail the gate.
    const { findings, filesScanned } = await scanSecrets(workspace);
    const blocking = findings.filter((f) => f.rule !== 'ENV_FILE_PRESENT');
    console.warn(`scan_secrets: ${filesScanned} files, ${blocking.length} secret finding(s)`);
    blocking.forEach((f) => console.error(`  ${f.rule} ${f.file}:${f.line} — ${f.detail}`));
    process.exitCode = blocking.length ? 1 : 0;
    break;
  }
  case 'probe': {
    if (!argument) throw new Error('Usage: check probe <api-base-url>');
    const { results, allGuarded } = await probeApiAuth(argument, config.allowedHosts);
    for (const r of results) console.warn(`  ${r.ok ? 'PASS' : 'FAIL'} ${r.endpoint}: anonymous ${r.anonymous}, forged token ${r.forgedToken}`);
    console.warn(allGuarded ? 'probe_api_auth: every mutating endpoint answers 401' : 'probe_api_auth: UNGUARDED endpoint found');
    process.exitCode = allGuarded ? 0 : 1;
    break;
  }
  default:
    console.error('Usage: check guardrails | secrets | probe <api-base-url>');
    process.exitCode = 2;
}
