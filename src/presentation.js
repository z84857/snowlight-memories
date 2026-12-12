// Seconds for each featured photo: fly out toward the camera, hold, fly back.
export const POP_IN = 0.9
export const HOLD = 4
export const POP_OUT = 0.8
// Quiet time before the first photo. The album is presented once; afterwards the scene stays interactive.
export const START_DELAY = 2.5

export const CYCLE = POP_IN + HOLD + POP_OUT

const clamp01 = value => Math.min(1, Math.max(0, value))
// Overshoots by about 10% and settles: the "pop" of a photo arriving.
export function easeOutBack(t, overshoot = 1.70158) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const x = t - 1
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x
}
export const easeInOutCubic = t => {
  t = clamp01(t)
  return t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}
export const easeOutCubic = t => 1 - (1 - clamp01(t)) ** 3

// Where the sequence stands `clock` seconds after it started, for `total` photos.
// count rises from i to i + 1 across photo i and is exactly `total` once the last
// photo is back; `elapsed` counts seconds since that moment. There is only one round:
// from then on it stays at rest, so the burst settles and nothing presents again.
export function presentationAt(clock, total) {
  const idle = { index: -1, phase: 'idle', progress: 0, count: 0, total, returned: false, elapsed: 0 }
  if (!(total > 0) || !(clock >= 0)) return idle
  const local = clock - START_DELAY
  if (local < 0) return idle
  const index = Math.floor(local / CYCLE + 1e-9)
  if (index >= total) {
    return { index: -1, phase: 'rest', progress: 0, count: total, total, returned: true, elapsed: Math.max(0, local - total * CYCLE) }
  }
  const within = Math.max(0, local - index * CYCLE)
  const phase = within < POP_IN ? 'in' : within < POP_IN + HOLD ? 'hold' : 'out'
  const progress = phase === 'in' ? within / POP_IN : phase === 'hold' ? (within - POP_IN) / HOLD : (within - POP_IN - HOLD) / POP_OUT
  return { index, phase, progress, count: index + within / CYCLE, total, returned: false, elapsed: 0 }
}

// How far out of the ring a photo is: 0 at home, 1 fully presented (overshoots while popping in).
export function popAmount(state, reduce = false) {
  if (state.phase === 'in') return reduce ? easeOutCubic(state.progress) : easeOutBack(state.progress)
  if (state.phase === 'hold') return 1
  if (state.phase === 'out') return 1 - easeInOutCubic(state.progress)
  return 0
}
