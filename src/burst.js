import { CYCLE, POP_OUT } from './presentation.js'

const PEAK_HOLD = 4
const SETTLE = 3
export const BURST_DURATION = PEAK_HOLD + SETTLE

function smoothstep(value) {
  const t = Math.min(1, Math.max(0, value))
  return t*t*(3-2*t)
}

// The gallery supplies fractional progress and a clock starting at the final
// return. Manual input overlays the same timeline, including during settle.
export function burstFrame(count, total, elapsed = 0, manual = 0) {
  const progress = total ? Math.min(1, count / total) : 0
  const envelope = 1 - smoothstep((elapsed - PEAK_HOLD) / SETTLE)
  const blend = (value, override = manual) => override + (1-override)*value*envelope
  return {
    spread: blend(progress*progress),
    decorations: blend(smoothstep((progress-.7)/.3)),
    // Dissolve only during the last fraction of the last photo, preserving
    // the original, faster dissolve for a deliberate press-and-hold.
    dissolve: blend(total ? smoothstep(1-(total-count)*CYCLE/POP_OUT) : 0, smoothstep((manual-.04)/.57)),
  }
}
