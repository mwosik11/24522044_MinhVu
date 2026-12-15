import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createTwoFilesPatch } from 'diff';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { analyzeJsx, syntaxErrors } from '../a11y/jsxA11y.js';
import { errorMessage, fail, ok } from '../lib/toolResult.js';
import { WorkspaceError } from '../lib/workspace.js';
import type { ToolDeps } from './deps.js';

export const PROPOSE_A11Y_PATCH = 'propose_a11y_patch';

const PATCHABLE = new Set(['.tsx', '.jsx']);
const MAX_BYTES = 256 * 1024;

export const PatchInput = z.object({
  file: z.string().min(1).describe('A .tsx/.jsx file relative to the workspace root'),
  dryRun: z.boolean().default(false).describe('true = only return the diff; false = also write the fixed file'),
});

export const PatchOutput = z.object({
  file: z.string(),
  applied: z.boolean().describe('true when the file on disk was modified'),
  changed: z.boolean().describe('true when the patch is non-empty'),
  fixedCount: z.number().int(),
  manualCount: z.number().int().describe('Violations that need human wording (labels, alt text, names)'),
  violations: z.array(
    z.object({
      rule: z.string(),
      wcag: z.string(),
      impact: z.enum(['critical', 'serious', 'moderate', 'minor']),
      message: z.string(),
      target: z.string(),
      line: z.number().int(),
      column: z.number().int(),
      autoFixed: z.boolean(),
    }),
  ),
  patch: z.string().describe('Unified diff of the proposed change'),
});

export function registerProposeA11yPatch(server: McpServer, deps: ToolDeps): void {
  server.registerTool(
    PROPOSE_A11Y_PATCH,
    {
      title: 'Propose (and apply) an accessibility patch',
      description:
        'MUTATING: writes to the repository unless dryRun is true. Analyses one .tsx/.jsx file for ' +
        'accessibility defects (clickable <div>/<span>, anchors without href, buttons without type, ' +
        'images without alt, positive tabIndex, unlabeled controls, unnamed buttons), returns a unified ' +
        'diff of mechanical fixes and writes it. Clients must obtain explicit human approval before calling.',
      inputSchema: PatchInput,
      outputSchema: PatchOutput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ file, dryRun }) => {
      deps.logger.warn(`${PROPOSE_A11Y_PATCH} file=${file} dryRun=${dryRun}`);
      try {
        if (!PATCHABLE.has(path.extname(file))) throw new WorkspaceError('Only .tsx and .jsx files can be patched');
        const absolute = await deps.workspace.resolve(file);
        const relative = deps.workspace.relative(absolute);
        const original = await readFile(absolute, 'utf8');
        if (Buffer.byteLength(original) > MAX_BYTES) throw new WorkspaceError('File is too large to patch safely');

        const before = syntaxErrors(absolute, original);
        if (before.length > 0) throw new WorkspaceError(`File has syntax errors, refusing to patch: ${before[0]}`);

        const { violations, fixed } = analyzeJsx(absolute, original);
        const after = syntaxErrors(absolute, fixed);
        if (after.length > 0) throw new Error(`Generated patch does not parse, nothing written: ${after[0]}`);

        const changed = fixed !== original;
        const patch = changed ? createTwoFilesPatch(`a/${relative}`, `b/${relative}`, original, fixed, '', '', { context: 2 }) : '';
        if (changed && !dryRun) await writeFile(absolute, fixed, 'utf8');

        const fixedCount = violations.filter((v) => v.autoFixed).length;
        const result = {
          file: relative,
          applied: changed && !dryRun,
          changed,
          fixedCount,
          manualCount: violations.length - fixedCount,
          violations,
          patch,
        };
        const headline = !changed
          ? `No automatic fixes for ${relative} (${result.manualCount} issue(s) need manual work).`
          : `${dryRun ? 'Proposed' : 'Applied'} ${fixedCount} fix(es) to ${relative}; ${result.manualCount} issue(s) need manual work.`;
        return ok(headline, result);
      } catch (err) {
        deps.logger.warn(`${PROPOSE_A11Y_PATCH} failed`, errorMessage(err));
        return fail(`propose_a11y_patch failed: ${errorMessage(err)}`);
      }
    },
  );
}