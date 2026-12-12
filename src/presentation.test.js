import test from 'node:test'
import assert from 'node:assert/strict'
import { CYCLE, HOLD, POP_IN, POP_OUT, START_DELAY, easeOutBack, popAmount, presentationAt } from './presentation.js'

test('owner timings', () => {
  assert.deepEqual([POP_IN, HOLD, POP_OUT], [0.9, 4, 0.8])
})
test('waits before the first photo', () => {
  assert.equal(presentationAt(START_DELAY - .01, 27).phase, 'idle')
  assert.equal(presentationAt(START_DELAY + .01, 27).phase, 'in')
})
test('count climbs through each photo and lands exactly on total at the final return', () => {
  const at = n => presentationAt(START_DELAY + n * CYCLE, 27)
  assert.equal(at(0).count, 0)
  assert.equal(at(5).count, 5)
  assert.equal(at(5).index, 5)
  assert.ok(Math.abs(presentationAt(START_DELAY + 26.5 * CYCLE, 27).count - 26.5) < 1e-9)
  const last = at(27)
  assert.equal(last.count, 27)
  assert.equal(last.returned, true)
  assert.equal(last.elapsed, 0)
  assert.equal(presentationAt(START_DELAY + 27 * CYCLE + 4, 27).elapsed, 4)
})
test('phases follow pop in, hold, pop out', () => {
  const s = START_DELAY + 3 * CYCLE
  assert.equal(presentationAt(s + POP_IN / 2, 27).phase, 'in')
  assert.equal(presentationAt(s + POP_IN + 1, 27).phase, 'hold')
  assert.equal(presentationAt(s + POP_IN + HOLD + POP_OUT / 2, 27).phase, 'out')
})
test('stops after one round and stays at rest', () => {
  const end = START_DELAY + 27 * CYCLE
  for (const later of [1, 7, 20, 600, 86400]) {
    const state = presentationAt(end + later, 27)
    assert.equal(state.phase, 'rest')
    assert.equal(state.index, -1)
    assert.equal(state.count, 27)
    assert.equal(state.returned, true)
    assert.ok(Math.abs(state.elapsed - later) < 1e-6)
    assert.equal(popAmount(state), 0)
  }
})
test('no photos means idle', () => {
  assert.equal(presentationAt(100, 0).phase, 'idle')
})
test('pop overshoots then settles, and returns home smoothly', () => {
  assert.equal(easeOutBack(0), 0)
  assert.ok(Math.abs(easeOutBack(1) - 1) < 1e-9)
  assert.ok(Math.max(...[.6, .7, .8].map(easeOutBack)) > 1.05)
  assert.equal(popAmount({ phase: 'out', progress: 1 }), 0)
  assert.equal(popAmount({ phase: 'hold', progress: .5 }), 1)
})
test('after the one round the progress burst settles and stays at rest', async () => {
  const { burstFrame } = await import('./burst.js')
  for (const elapsed of [7, 60, 86400]) {
    const frame = burstFrame(27, 27, elapsed, 0)
    assert.deepEqual([frame.spread, frame.decorations, frame.dissolve], [0, 0, 0])
  }
  assert.equal(burstFrame(27, 27, 86400, 1).spread, 1)
})
