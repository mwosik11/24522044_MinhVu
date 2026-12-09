import { ALL } from '../constants.js'

// Derived state: computed during render — never store filteredItems in state or sync it via useEffect.
export function selectVisibleReels(items, { player, stage }) {
  return items.filter(
    (reel) => (player === ALL || reel.player === player) && (stage === ALL || reel.stage === stage),
  )
}