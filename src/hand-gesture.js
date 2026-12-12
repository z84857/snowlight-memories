export const idleHand = { x: .5, y: .5, present: false, gesture: 'idle' }

const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]]
const trackingGraceMs = 700

// How long a gesture must hold before it counts; minimal debouncing so it stays responsive
const confirmation = { fist: 120, pinch: 60, open: 60, hover: 90 }
// Only leaving a pinch or fist gets a short grace period; other changes are immediate
const releaseDelay = { pinch: 60, fist: 60, open: 0, hover: 0 }

// Two pinch thresholds: strict to enter, loose to leave, so a slight finger gap doesn't drop a held photo
const pinchEnter = .35
const pinchExit = .58
// When the hand is far away the landmarks are too noisy to judge a pinch or fist
const minPalm = .045

export function createHandTracker() {
  let current = idleHand
  let lastSeen = -Infinity
  let candidate = 'idle'
  let candidateSince = 0
  let candidateFrames = 0
  let separatedSince = null
  let missingFrames = 0
  let gap = null
  let palmSize = null

  return (marks, aspect, now, worldMarks) => {
    if (!marks) {
      candidate = current.gesture
      candidateSince = now
      candidateFrames = 0
      separatedSince = null
      gap = null
      palmSize = null
      missingFrames++
      if (missingFrames >= 4 && now - lastSeen > trackingGraceMs) current = idleHand
      return current
    }
    lastSeen = now
    missingFrames = 0

    // World landmarks preserve finger separation when a palm turns toward its edge.
    const hasDepth = worldMarks?.length === 21
    const points = hasDepth ? worldMarks : marks
    const xScale = hasDepth ? 1 : aspect
    const vector = (a, b) => [
      (points[b].x - points[a].x) * xScale,
      points[b].y - points[a].y,
      hasDepth ? points[b].z - points[a].z : 0,
    ]
    const distance = (a, b) => Math.hypot(...vector(a, b))
    const palm = Math.max(.018, distance(0, 9), distance(5, 17) * .96)
    // Low-pass the palm size and thumb gap so a single noisy frame can't flip the gesture
    palmSize = palmSize === null ? palm : palmSize + (palm - palmSize) * .5
    // Respond fast when closing, smooth when opening: responsive without jitter
    const rawGap = distance(4, 8) / Math.max(palmSize, .001)
    gap = gap === null ? rawGap : rawGap < gap ? gap + (rawGap - gap) * .8 : gap + (rawGap - gap) * .65

    const fullyCurled = fingers.every(([base, joint, tip]) => {
      const inward = vector(base, joint)
      const outward = vector(joint, tip)
      const alignment = inward.reduce((sum, component, i) => sum + component * outward[i], 0)
      return alignment < .42 * Math.hypot(...inward) * Math.hypot(...outward)
        && distance(tip, base) < palmSize * .58
        && distance(tip, 0) < distance(joint, 0) * 1.02
    })
    const fullyOpen = fingers.every(([, joint, tip]) => distance(tip, 0) > distance(joint, 0) * 1.17)
    const thumbToPalm = distance(4, 9)
    const thumbTucked = thumbToPalm < palmSize * .74 && thumbToPalm < distance(3, 9) + palmSize * .06
    const nearEnough = palmSize > minPalm
    const fist = nearEnough && fullyCurled && thumbTucked
    const pinch = nearEnough && !fist && gap < (current.gesture === 'pinch' ? pinchExit : pinchEnter)

    let next = 'hover'
    if (fist) next = 'fist'
    else if (pinch) next = 'pinch'
    else if (fullyOpen) next = 'open'

    if (next !== candidate) {
      candidate = next
      candidateSince = now
      candidateFrames = 0
    }
    candidateFrames++

    let gesture = current.present ? current.gesture : 'hover'
    if (next !== gesture && releaseDelay[gesture] > 0) {
      // When releasing, hold the old gesture briefly and require the new one to be confirmed, avoiding jumps
      separatedSince ??= now
      const enoughFrames = next !== 'fist' || candidateFrames >= 3
      if (enoughFrames && now - separatedSince >= releaseDelay[gesture] && now - candidateSince >= confirmation[next]) gesture = next
    } else {
      separatedSince = null
      const enoughFrames = next !== 'fist' || candidateFrames >= 3
      if (enoughFrames && now - candidateSince >= confirmation[next]) gesture = next
    }

    const x = Math.min(1, Math.max(0, 1 - marks[8].x))
    const y = Math.min(1, Math.max(0, marks[8].y))
    const smoothing = current.present && current.gesture !== 'fist' ? .38 : 1
    current = {
      x: current.x + (x - current.x) * smoothing,
      y: current.y + (y - current.y) * smoothing,
      present: true,
      gesture,
    }
    return current
  }
}
