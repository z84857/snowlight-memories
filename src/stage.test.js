import test from 'node:test'
import assert from 'node:assert/strict'
import { presentationAt } from './presentation.js'
import { stageAt } from './stage.js'

const afterReturn = elapsed => stageAt({ total: 2, count: 2, returned: true, elapsed })

test('background stays black through loading, presentation and burst settlement', () => {
  const dark = { stage: 'dark', background: 0 }
  assert.deepEqual(stageAt(null), dark)
  for (const clock of [0, 4, 13.8, 14, 18, 20.89]) {
    assert.deepEqual(stageAt(presentationAt(clock, 2)), dark)
  }
  assert.deepEqual(afterReturn(7), dark)
})

test('background eases in over five seconds before UI returns permanently', () => {
  const early = afterReturn(8)
  assert.equal(early.stage, 'reveal')
  assert.ok(early.background > 0 && early.background < .2)
  assert.deepEqual(afterReturn(9.5), { stage: 'reveal', background: .5 })
  const late = afterReturn(11)
  assert.equal(late.stage, 'reveal')
  assert.ok(late.background > .8 && late.background < 1)
  for (const elapsed of [12, 1000]) {
    assert.deepEqual(afterReturn(elapsed), { stage: 'done', background: 1 })
  }
})

test('a resolved empty album leaves the scene interactive', () => {
  assert.deepEqual(stageAt(presentationAt(0, 0)), { stage: 'done', background: 1 })
})
