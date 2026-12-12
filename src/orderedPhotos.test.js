import test from 'node:test'
import assert from 'node:assert/strict'
import { orderedPhotos } from './orderedPhotos.js'

const photos = ['a', 'b', 'c'].map(id => ({
  id, file: id+'.webp', url: '/images/'+id, caption: { title: id, text: 'Original' },
}))

test('editor order changes presentation and captions without mutating the shared album', () => {
  const arranged = orderedPhotos(photos, [
    { id: 'c', title: 'A night ✨', text: 'Line one\nLine two' },
    { id: 'a', title: '', text: '' },
    { id: 'b', text: 'Changed' },
  ])
  assert.deepEqual(arranged.map(photo => photo.url), ['/images/c', '/images/a', '/images/b'])
  assert.deepEqual(arranged.map(photo => photo.caption), [
    { title: 'A night ✨', text: 'Line one\nLine two' },
    { title: '', text: '' },
    { title: 'b', text: 'Changed' },
  ])
  assert.deepEqual(photos.map(photo => photo.caption.title), ['a', 'b', 'c'])
})

test('ignore missing and duplicate references, appending unlisted photos in source order', () => {
  const arranged = orderedPhotos(photos, [
    null, { id: 'gone' }, { file: 'b.webp', title: 'Chosen' }, { id: 'b', title: 'Duplicate' },
  ])
  assert.deepEqual(arranged.map(photo => photo.id), ['b', 'a', 'c'])
  assert.equal(arranged[0].caption.title, 'Chosen')
  assert.deepEqual(arranged.slice(1), [photos[0], photos[2]])
})

test('missing or unusable order falls back to the complete album', () => {
  for (const order of [undefined, null, {}, [], [{ id: 'missing' }]]) {
    assert.deepEqual(orderedPhotos(photos, order), photos)
  }
})
