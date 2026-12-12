import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSnow } from './snow.js'

for (const lite of [false, true]) {
  test(`opening flakes span the viewport including corners (lite=${lite})`, () => {
    const {screen} = makeSnow(lite)
    const points = screen.geometry.getAttribute('position')
    const cells = new Set()
    for (let i=0; i<points.count; i++) {
      const x = points.getX(i), y = points.getY(i)
      assert.ok(x>=0 && x<1 && y>=0 && y<1)
      cells.add(Math.floor(x*5) + 5*Math.floor(y*5))
    }
    assert.equal(cells.size, 25)
  })
}

test('the two snow layers share one opacity budget and clock through reveal', () => {
  const {screen, world, frame} = makeSnow(false)
  for (const background of [0, .01, .25, .5, .9, 1]) {
    frame(12, 1, background)
    assert.equal(screen.visible, background<1)
    assert.equal(world.visible, background>0)
    const opening = screen.material.uniforms
    const regular = world.material.uniforms
    assert.equal(opening.reveal.value, 1-background)
    assert.equal(regular.reveal.value, background)
    assert.equal(opening.time.value, 12)
    assert.equal(regular.time.value, 12)
  }
})
