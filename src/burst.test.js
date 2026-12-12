import { CYCLE, POP_OUT } from './presentation.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { burstFrame } from './burst.js'

test('fractional photo progress grows quadratically until the final return',()=>{
  assert.equal(burstFrame(0,0).spread,0)
  assert.equal(burstFrame(13.5,27).spread,.25)
  assert.ok(burstFrame(26,27).spread>.92)
  assert.ok(burstFrame(26.999,27).spread<1)
  assert.equal(burstFrame(27,27).spread,1)
})

test('decorations stay in place through 70%, then ease outward',()=>{
  assert.equal(burstFrame(7,10).decorations,0)
  assert.ok(burstFrame(19,27).decorations>0)
  assert.ok(Math.abs(burstFrame(8.5,10).decorations-.5)<1e-9)
  assert.equal(burstFrame(27,27).decorations,1)
})

test('finale holds four seconds and eases back over three without restarting',()=>{
  for(const [seconds,value] of [[0,1],[4,1],[4.75,.84375],[5.5,.5],[7,0],[20,0]]){
    const frame=burstFrame(27,27,seconds)
    assert.equal(frame.spread,value)
    assert.equal(frame.decorations,value)
  }
})

test('manual input blends into the ongoing presentation and can reach full burst',()=>{
  assert.equal(burstFrame(13.5,27,0,.5).spread,.625)
  assert.equal(burstFrame(13.5,27,0,1).decorations,1)
  assert.equal(burstFrame(27,27,5.5,1).spread,1)
  assert.equal(burstFrame(27,27,5.5,0).spread,.5)
})

test('foliage stays intact until the last photo flies home',()=>{
  assert.equal(burstFrame(26.85,27).dissolve,0)
  assert.ok(burstFrame(26.95,27).dissolve>0)
  assert.equal(burstFrame(27,27).dissolve,1)
  assert.equal(burstFrame(27,27,7).dissolve,0)
})

test('the final return and foliage dissolve use the same duration',()=>{
  const halfWayHome=27-.5*POP_OUT/CYCLE
  assert.ok(Math.abs(burstFrame(halfWayHome,27).dissolve-.5)<1e-10)
})
