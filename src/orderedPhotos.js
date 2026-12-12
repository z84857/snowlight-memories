// Keep the editor's shared media manifest untouched. The first matching entry
// wins, and photos added since the snapshot follow in their original order.
export function orderedPhotos(photos, order) {
  if (!Array.isArray(order) || !order.length) return photos
  const remaining = new Set(photos)
  const result = []
  for (const entry of order) {
    if (!entry?.id && !entry?.file) continue
    const photo = photos.find(item => entry.id ? item.id === entry.id : item.file === entry.file)
    if (!photo || !remaining.delete(photo)) continue
    const caption = {
      title: typeof entry.title === 'string' ? entry.title : photo.caption.title,
      text: typeof entry.text === 'string' ? entry.text : photo.caption.text,
    }
    result.push({ ...photo, caption })
  }
  return [...result, ...remaining]
}
