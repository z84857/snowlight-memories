import { BURST_DURATION } from './burst.js'
import { easeInOutCubic } from './presentation.js'

const REVEAL_DURATION = 5

// null means the album is still loading. A resolved empty album skips the show.
export function stageAt(show) {
  if (show?.total === 0) return { stage: 'done', background: 1 }
  if (!show?.returned || show.elapsed <= BURST_DURATION) return { stage: 'dark', background: 0 }
  const progress = (show.elapsed - BURST_DURATION) / REVEAL_DURATION
  if (progress >= 1) return { stage: 'done', background: 1 }
  return { stage: 'reveal', background: easeInOutCubic(progress) }
}
