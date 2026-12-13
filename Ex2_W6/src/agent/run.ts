import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { google } from '@ai-sdk/google'
import { APICallError } from 'ai'
import { z } from 'zod'
import { resolveWorkspaceRoot } from '../config.js'
import { runWithApproval, type ApprovalDecider } from './approvalLoop.js'
import { createQaAgent, MAX_AGENT_STEPS } from './qaAgent.js'
import { connectToolset } from './toolset.js'

const Env = z.object({
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1, { error: 'Set GOOGLE_GENERATIVE_AI_API_KEY in .env' }),
  // gemini-2.5-flash is no longer available to new API keys (HTTP 404)
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
})

const { values: args } = parseArgs({
  options: {
    dir: { type: 'string', default: '.' },
    url: { type: 'string' },
    perf: { type: 'boolean', default: false },
  },
})

const env = Env.parse(process.env)
const workspaceRoot = resolveWorkspaceRoot()
const url = args.url ? z.url().parse(args.url) : undefined

const rl = createInterface({ input: process.stdin, output: process.stdout })
const askDeveloper: ApprovalDecider = async ({ toolName, input }) => {
  console.log(`\n⚠  The agent wants to run ${toolName}:`)
  console.log(JSON.stringify(input, null, 2))
  const answer = await rl.question('Approve this change? (y/N) ')
  return answer.trim().toLowerCase() === 'y'
}

const prompt = [
  `Audit the folder "${args.dir}" of the workspace.`,
  url ? `Then open ${url} and check its live accessibility tree with browser_snapshot.` : '',
  url && args.perf ? `Also record a performance trace of ${url} and report LCP, INP and CLS.` : '',
].join('\n')

console.log(`Workspace: ${path.relative(process.cwd(), workspaceRoot) || '.'}  Model: ${env.GEMINI_MODEL}`)
const toolset = await connectToolset({ workspaceRoot, browser: Boolean(url), devtools: Boolean(url && args.perf) })

try {
  console.log(`Tools: ${Object.keys(toolset.tools).join(', ')}`)
  const agent = createQaAgent({ model: google(env.GEMINI_MODEL), tools: toolset.tools })
  const run = await runWithApproval(agent, prompt, askDeveloper)

  console.log(`\n${run.text}`)
  console.log(`\n— ${run.steps} step(s), limit ${MAX_AGENT_STEPS} per round`)
  for (const approval of run.approvals) {
    console.log(`— ${approval.approved ? 'APPROVED' : 'REJECTED'}: ${approval.toolName} ${JSON.stringify(approval.input)}`)
  }
} catch (error) {
  // Print the provider's message instead of a stack trace that dumps the whole request body
  if (!APICallError.isInstance(error)) throw error
  console.error(`\n✘ Gemini API error ${error.statusCode ?? ''}: ${error.message}`)
  process.exitCode = 1
}
finally {
  rl.close()
  await toolset.close()
}