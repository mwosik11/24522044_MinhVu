const STORAGE_KEY = 'uits3t.hw1.voterId'
let memoryFallback = null

// Anonymous UUID that survives reloads → the server hashes it into voterHash (idempotent endorse).
export function getVoterId() {
  try {
    let id = localStorage.getItem(STORAGE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(STORAGE_KEY, id)
    }
    return id
  } catch {
    // Safari private mode / blocked storage → keep it in memory for the current session
    memoryFallback ??= crypto.randomUUID()
    return memoryFallback
  }
}