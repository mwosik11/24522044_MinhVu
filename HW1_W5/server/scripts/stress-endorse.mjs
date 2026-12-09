// Concurrent endorse stress test (works on Windows/macOS/Linux, Node >= 20):
//   node scripts/stress-endorse.mjs <reelId> [n=20] [--distinct] [--base=http://localhost:4000]
// Default:    n PARALLEL requests from the SAME voter → expect exactly 1x200, (n-1)x409, counter +1 (idempotent)
// --distinct: n DIFFERENT voters in parallel          → expect n x200, counter +n               (atomic $inc, no lost update)
const args = process.argv.slice(2)
const reelId = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a))
const n = Number(args.find((a) => /^\d+$/.test(a)) ?? 20)
const distinct = args.includes('--distinct')
const base = (args.find((a) => a.startsWith('--base=')) ?? '--base=http://localhost:4000').slice(7)

if (!reelId) {
  console.error('Usage: node scripts/stress-endorse.mjs <reelId> [n] [--distinct] [--base=URL]')
  process.exit(1)
}

const readCount = async () => {
  const body = await (await fetch(`${base}/api/v2/reels`)).json()
  return body.items.find((r) => r._id === reelId)?.endorsements
}

const before = await readCount()
if (before === undefined) {
  console.error(`Reel ${reelId} not found at ${base}`)
  process.exit(1)
}

const sharedVoter = crypto.randomUUID()
const responses = await Promise.all(
  Array.from({ length: n }, () =>
    fetch(`${base}/api/v2/reels/${reelId}/endorse`, {
      method: 'PATCH',
      headers: { 'X-Voter-Id': distinct ? crypto.randomUUID() : sharedVoter },
    }),
  ),
)

const tally = {}
for (const res of responses) tally[res.status] = (tally[res.status] ?? 0) + 1
const after = await readCount()

console.log(`mode: ${distinct ? 'distinct voters' : 'same voter'} · requests: ${n}`)
console.table(tally)
console.log(`endorsements: ${before} -> ${after}`)

const pass = distinct
  ? tally[200] === n && after - before === n
  : tally[200] === 1 && tally[409] === n - 1 && after - before === 1
console.log(pass ? 'PASS' : 'FAIL')
process.exitCode = pass ? 0 : 1