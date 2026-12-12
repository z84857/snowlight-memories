import * as T from 'three'
import { popAmount, presentationAt } from './presentation'

const turn = Math.PI * 2
const degree = Math.PI / 180
// Featured photo: share of the viewport height it fills, and how far in front of the camera it stops.
const STAGE_HEIGHT = .56, STAGE_DISTANCE = 6, FRAME_SIZE = 1.34

// Soft shadow below and a warm glow around the featured frame; transparent everywhere else.
function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const context = canvas.getContext('2d')
  const square = (blur, color, offset) => {
    context.shadowColor = color
    context.shadowBlur = blur
    context.shadowOffsetY = offset
    context.fillStyle = color
    context.beginPath()
    context.roundRect(64, 64, 128, 128, 8)
    context.fill()
  }
  square(34, 'rgba(0,4,10,.5)', 14)
  square(26, 'rgba(255,214,160,.16)', 0)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function roundedOutline(path, width, height, radius) {
  const x = width / 2, y = height / 2
  path.moveTo(-x + radius, -y)
  path.lineTo(x - radius, -y)
  path.quadraticCurveTo(x, -y, x, -y + radius)
  path.lineTo(x, y - radius)
  path.quadraticCurveTo(x, y, x - radius, y)
  path.lineTo(-x + radius, y)
  path.quadraticCurveTo(-x, y, -x, y - radius)
  path.lineTo(-x, -y + radius)
  path.quadraticCurveTo(-x, -y, -x + radius, -y)
  return path
}

function metalRing(width, height, opening, depth, bevel, z) {
  const shape = roundedOutline(new T.Shape(), width, height, .044)
  shape.holes.push(roundedOutline(new T.Path(), opening, opening, .024))
  const ring = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSegments: 2,
    bevelSize: bevel, bevelThickness: bevel, curveSegments: 4,
  })
  ring.translate(0, 0, z)
  return ring
}

// Reflection environment just for the frames: warm key, cool fill and thin light strips give the metal crisp highlights
function frameEnvironment(renderer) {
  const pmrem = new T.PMREMGenerator(renderer)
  const studio = new T.Scene()
  studio.background = new T.Color('#0a111c')
  const panel = (width, height, position, color, power) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })
    )
    mesh.position.set(...position)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  panel(7.2, 3.4, [-4.6, 2.7, 5.4], '#fff2d8', 5.4)
  panel(4.4, 5.6, [5.1, .9, 4.4], '#cfe2ff', 2.1)
  panel(.62, 7.4, [-1.1, 3.4, -4.9], '#ffffff', 9)
  panel(.34, 6.2, [3.6, -1.4, -3.8], '#ffe4b4', 6.5)
  panel(6.4, 1.1, [0, -3.9, 2.7], '#ffd6a1', 2.8)
  const texture = pmrem.fromScene(studio, .015).texture
  studio.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
  pmrem.dispose()
  return texture
}

// Fine horizontal brushing so flat reflections get a believable metal roughness
function brushedMetal() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const context = canvas.getContext('2d')
  context.fillStyle = '#8f8f8f'
  context.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 12000; i++) {
    const value = 95 + Math.floor(Math.random() * 110)
    context.fillStyle = `rgba(${value},${value},${value},.22)`
    context.fillRect(0, Math.random() * 512, 512, 1)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(2, 2)
  return texture
}

function metalFrame(envMap, brushed) {
  const rail = metalRing(1.34, 1.34, 1.182, .102, .025, -.052)
  const lip = metalRing(1.208, 1.208, 1.154, .020, .008, .054)
  const plate = new T.BoxGeometry(1.196, 1.196, .087)
  const artPlane = new T.PlaneGeometry(1.159, 1.159)
  const gold = new T.MeshPhysicalMaterial({
    color: '#e7bd82', metalness: 1, roughness: .33, roughnessMap: brushed,
    envMap, envMapIntensity: 3.1, clearcoat: .65, clearcoatRoughness: .07,
  })
  const polished = new T.MeshPhysicalMaterial({
    color: '#fff0c8', metalness: 1, roughness: .055, envMap, envMapIntensity: 4,
  })
  const backing = new T.MeshStandardMaterial({
    color: '#292e34', metalness: .92, roughness: .3, envMap, envMapIntensity: 1.7,
  })
  const sealPoints = []
  for(let arm = 0; arm < 6; arm++) {
    const angle = arm * turn / 6 + Math.PI / 2
    const x = Math.cos(angle), y = Math.sin(angle)
    sealPoints.push(0, 0, -.046, x * .135, y * .135, -.046)
    sealPoints.push(x * .086, y * .086, -.046, x * .114 - y * .036, y * .114 + x * .036, -.046)
    sealPoints.push(x * .086, y * .086, -.046, x * .114 + y * .036, y * .114 - x * .036, -.046)
  }
  const seal = new T.BufferGeometry()
  seal.setAttribute('position', new T.Float32BufferAttribute(sealPoints, 3))
  const engraving = new T.LineBasicMaterial({ color: '#ad9471', transparent: true, opacity: .75 })

  return {
    make() {
      const pivot = new T.Group()
      const box = new T.Mesh(plate, backing)
      const art = new T.Mesh(artPlane, new T.MeshBasicMaterial({ color: '#b5ac95', toneMapped: false, fog: false }))
      art.position.z = .053
      pivot.add(new T.Mesh(rail, gold), new T.Mesh(lip, polished), box, new T.LineSegments(seal, engraving), art)
      return { pivot, box, art }
    },
    dispose() {
      for (const resource of [rail, lip, plate, artPlane, seal, gold, polished, backing, engraving, brushed, envMap])resource.dispose()
    },
  }
}

// Small engraved plate under the photo that carries the caption title.
const plaqueGeometry = new T.PlaneGeometry(1.2, .2)
function drawPlaque(caption) {
  const label = (caption?.title || caption?.text || '').trim()
  if (!label) return null
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 128
  const context = canvas.getContext('2d')
  const plate = context.createLinearGradient(0, 0, 0, 128)
  plate.addColorStop(0, '#2b2219')
  plate.addColorStop(1, '#14110d')
  context.fillStyle = plate
  context.beginPath()
  context.roundRect(4, 8, 760, 112, 18)
  context.fill()
  context.strokeStyle = '#d9b27a'
  context.lineWidth = 3
  context.stroke()
  context.fillStyle = '#ffe9c2'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  let size = 54
  const font = px => `italic 500 ${px}px Cormorant, Georgia, serif`
  context.font = font(size)
  while (size > 34 && context.measureText(label).width > 700) context.font = font(size -= 2)
  let text = label
  while (context.measureText(text).width > 700 && text.length > 1) text = text.slice(0, -2) + '…'
  context.fillText(text, 384, 66)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function makeGallery(reduce, renderer) {
  const root = new T.Group()
  const cards = new Map()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2(), anchor = new T.Vector2()
  const releasePoint = new T.Vector2()
  const desired = new T.Vector3(), preview = new T.Vector3()
  const facing = new T.Quaternion(), desiredRotation = new T.Quaternion(), pitch = new T.Quaternion()
  const up = new T.Vector3(0, 1, 0)
  const envMap = frameEnvironment(renderer)
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
  const frameModel = metalFrame(envMap, brushedMetal())
  const loader = new T.TextureLoader()
  const results = []
  let hitTargets = [], hovered = null, grabbed = null, tapped = null, selected = null
  let grabbedByHand = false, releasedPhoto = null, pinchLostAt = null
  let lastHitAt = 0
  let holdClock = 0
  let restingScale = .87
  // The album presents itself one photo at a time; see presentation.js for the timings.
  let order = [], showClock = 0, show = presentationAt(-1, 0), presence = 1, presenting = null
  const stage = new T.Vector3(), rootScale = new T.Vector3(), sway = new T.Quaternion()
  const euler = new T.Euler(), captionPoint = new T.Vector3()
  const halo = new T.Mesh(new T.PlaneGeometry(2.68, 2.68), new T.MeshBasicMaterial({
    map: haloTexture(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false,
  }))
  halo.position.z = -.1
  halo.renderOrder = -1
  let overlay = null, captionKey = null
  function makeOverlay() {
    const host = renderer.domElement.parentElement
    if (!host) return null
    const element = document.createElement('div')
    element.className = 'photo-stage'
    element.setAttribute('aria-hidden', 'true')
    element.innerHTML = '<div class="photo-stage-vignette"></div><figure class="photo-stage-caption"><h2></h2><p></p></figure>'
    host.append(element)
    return { element, vignette: element.firstChild, caption: element.lastChild }
  }

  function setPlaque(card, caption) {
    const key = JSON.stringify([caption?.title || '', caption?.text || ''])
    if (card.captionKey === key) return
    card.captionKey = key
    if (card.plaque) {
      card.pivot.remove(card.plaque)
      card.plaque.material.map?.dispose()
      card.plaque.material.dispose()
      card.plaque = null
    }
    // Font may still be loading the first time; redraw once it is ready.
    const texture = drawPlaque(caption)
    if (!texture) return
    card.plaque = new T.Mesh(plaqueGeometry, new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, fog: false }))
    card.plaque.position.set(0, -.82, .03)
    card.pivot.add(card.plaque)
    document.fonts?.ready.then(() => {
      if (card.captionKey !== key || !card.plaque) return
      const fresh = drawPlaque(caption)
      if (!fresh) return
      card.plaque.material.map.dispose()
      card.plaque.material.map = fresh
      card.plaque.material.needsUpdate = true
    })
  }

  function update(items) {
    const current = new Set(items.map(item => item.id))
    for (const [id, card] of cards) {
      if (current.has(id)) continue
      root.remove(card.group)
      card.art.material.map?.dispose()
      card.art.material.dispose()
      card.plaque?.material.map?.dispose()
      card.plaque?.material.dispose()
      cards.delete(id)
    }
    // Stagger chronological rings so successive photos rotate toward the viewer.
    if (items.length !== order.length) showClock = 0
    order = items.map(item => item.id)
    const rows = Math.ceil(items.length / 9)
    restingScale = Math.min(.87, 2.15 / rows)
    for (const [index, item] of items.entries()) {
      const row = Math.floor(index / 9)
      const columns = Math.min(9, items.length - row * 9)
      const angle = .53 - (index % 9 + row * .5) * turn / columns
      const y = rows === 1 ? -1 : 1.13 - row * 4.8 / (rows - 1)
      const home = new T.Vector3(Math.sin(angle) * 8, y, Math.cos(angle) * 8)
      if (cards.has(item.id)) {
        const card = cards.get(item.id)
        Object.assign(card, { home, angle, index, caption: item.caption })
        setPlaque(card, item.caption)
        continue
      }
      const group = new T.Group()
      group.position.copy(home)
      group.scale.setScalar(restingScale)
      const frame = frameModel.make()
      frame.box.userData.id = item.id
      group.add(frame.pivot)
      root.add(group)
      const card = {...frame, group, home, index, angle, id: item.id, flipTime: 1, captionKey: null, plaque: null, caption: item.caption,
        // Each photo floats on its own rhythm.
        bob: { phase: Math.random() * turn, period: 3 + Math.random() * 2 },
        sway: { phase: Math.random() * turn, period: 3.4 + Math.random() * 1.6, yaw: Math.random() * turn }}
      cards.set(item.id, card)
      setPlaque(card, item.caption)
      loader.load(item.thumb || item.url, texture => {
        if (cards.get(item.id) !== card) {
          texture.dispose()
          return
        }
        texture.colorSpace = T.SRGBColorSpace
        texture.anisotropy = maxAnisotropy
        const ratio = texture.image.width / texture.image.height
        if (ratio > 1) {
          texture.repeat.x = 1 / ratio
          texture.offset.x = (1 - texture.repeat.x) / 2
        } else if (ratio > 0) {
          texture.repeat.y = ratio
          texture.offset.y = (1 - ratio) / 2
        }
        card.art.material.color.set('#ffffff')
        card.art.material.map = texture
        card.art.material.needsUpdate = true
      }, undefined, () => {})
    }
    hitTargets = [...cards.values()].map(card => card.box)
    if (!cards.has(tapped)) tapped = null
    if (!cards.has(hovered)) hovered = null
    if (!cards.has(grabbed)) grabbed = null
    if (!cards.has(releasedPhoto)) releasedPhoto = null
    if (!cards.has(selected)) selected = null
  }

  function hitTest(camera, x, y) {
    root.updateWorldMatrix(true, true)
    ray.setFromCamera(pointer.set(x, y), camera)
    results.length = 0
    ray.intersectObjects(hitTargets, false, results)
    return results[0]?.object.userData.id ?? null
  }

  // Brings one photo forward (keyboard focus or the open viewer), or releases it.
  function focus(id) {
    tapped = id && cards.has(id) ? id : null
  }

  function frame(camera, input, time, dt, orbitAngle) {
    // `time` stands still under reduced motion, so the grab grace period keeps its own clock
    holdClock += dt
    if (grabbedByHand) {
      if (input.pinch) pinchLostAt = null
      else if (pinchLostAt === null) pinchLostAt = holdClock
    }
    // Hand tracking sometimes drops a pinch frame; keep holding the photo through a short grace period
    const pinchGrace = grabbedByHand && pinchLostAt !== null && holdClock - pinchLostAt < .1
    const holding = grabbedByHand
      ? input.hand && (input.pinch || pinchGrace)
      : !input.hand && input.pinch
    if (grabbed && !holding) {
      if (grabbedByHand) {
        releasedPhoto = grabbed
        releasePoint.set(input.x, input.y)
        hovered = null
      }
      grabbed = null
      grabbedByHand = false
      pinchLostAt = null
    }
    const pointed = !grabbed && input.active ? hitTest(camera, input.x, input.y) : null
    // The featured photo floats under a resting pointer; only a click (handled by the scene) should stop the show for it.
    const target = presenting && pointed === presenting.id ? null : pointed
    if (input.hand && releasedPhoto && (input.pinch || (input.active && target !== releasedPhoto && releasePoint.distanceToSquared(pointer) > .14**2))) {
      releasedPhoto = null
    }
    const canHover = input.active && !grabbed && !(input.hand && releasedPhoto)
    const hit = canHover ? target : null
    if (!canHover) {
      hovered = null
    } else if (hit) {
      if (hit !== hovered) {
        hovered = hit
        anchor.copy(pointer)
      }
      lastHitAt = holdClock
    } else if (hovered) {
      // The hand cursor jitters; keep the hover through brief misses so the photo doesn't snap back
      const nearAnchor = anchor.distanceTo(pointer) < .2
      if (!nearAnchor || holdClock - lastHitAt > .18) hovered = null
    }
    if (input.pinch && hovered && !grabbed) {
      grabbed = hovered
      grabbedByHand = Boolean(input.hand)
      pinchLostAt = null
    }
    const selection = tapped || grabbed || hovered
    if (selection && selection !== selected && !reduce) cards.get(selection).flipTime = 0
    selected = selection

    // Pause the show while the visitor handles a photo or has a panel open, and let the featured photo step back.
    const busy = Boolean(selected) || Boolean(document.querySelector('dialog[open]'))
    if (!busy) showClock += dt
    presence = T.MathUtils.damp(presence, busy ? 0 : 1, 6, dt)
    show = presentationAt(showClock, order.length)
    const featured = show.index >= 0 ? cards.get(order[show.index]) : null
    const pop = featured ? popAmount(show, reduce) * presence : 0
    if (featured !== presenting) {
      if (presenting?.plaque) presenting.plaque.material.opacity = 1
      if (presenting?.art.material.map) presenting.art.material.color.setScalar(1)
      presenting = featured
      if (featured) {
        featured.rest = { position: featured.group.position.clone(), quaternion: featured.group.quaternion.clone() }
        featured.group.add(halo)
      }
      else halo.removeFromParent()
    }

    root.getWorldQuaternion(facing).invert().multiply(camera.quaternion)
    let presentScale = restingScale
    if (featured) {
      // Centre of the screen, a little high to leave room for the caption, whatever the view offset.
      stage.set(0, .1, .5).unproject(camera).sub(camera.position).normalize().multiplyScalar(STAGE_DISTANCE).add(camera.position)
      root.worldToLocal(stage)
      const view = 2 * STAGE_DISTANCE * Math.tan(camera.fov * degree / 2)
      presentScale = Math.min(STAGE_HEIGHT * view, .86 * view * camera.aspect) / FRAME_SIZE / root.getWorldScale(rootScale).y
    }
    if (selected) {
      preview.set(.10, -.14, -5.4).applyQuaternion(camera.quaternion).add(camera.position)
      root.worldToLocal(preview)
    }

    const movement = 1 - Math.exp(-dt * 5.6)
    const alignment = 1 - Math.exp(-dt * 9)
    for (const card of cards.values()) {
      const active = card.id === selected
      desired.copy(card.home)
      if (!reduce) desired.y += Math.sin(time * turn / card.bob.period + card.bob.phase) * .15
      if (active) desired.copy(preview)
      const tilt = active ? 0 : Math.sin(orbitAngle + card.angle) * .36
      desiredRotation.copy(facing).multiply(pitch.setFromAxisAngle(up, tilt))
      if (!active && !reduce) {
        const swing = time * turn / card.sway.period + card.sway.phase
        desiredRotation.multiply(sway.setFromEuler(euler.set(0, Math.sin(swing + card.sway.yaw) * 4 * degree, Math.sin(swing) * 4 * degree)))
      }
      if (card === featured && !active) {
        // Out of the ring toward the camera; the ease-out-back overshoot carries through position and scale.
        // `rest` keeps floating underneath so the flight back lands on the moving ring position.
        card.rest.position.lerp(desired, movement)
        card.rest.quaternion.slerp(desiredRotation, alignment)
        card.group.position.lerpVectors(card.rest.position, stage, Math.min(1, Math.max(0, pop)))
        card.group.quaternion.slerpQuaternions(card.rest.quaternion, facing, Math.min(1, Math.max(0, pop)))
        card.group.scale.setScalar(Math.max(.01, restingScale + (presentScale - restingScale) * pop))
        if (card.plaque) card.plaque.material.opacity = 1 - Math.min(1, Math.max(0, pop))
        halo.material.opacity = Math.min(1, Math.max(0, pop)) * .8
        // Up close the untoned photo would flood the bloom pass; ease it down a touch while featured.
        if (card.art.material.map) card.art.material.color.setScalar(1 - .2 * Math.min(1, Math.max(0, pop)))
      } else {
        card.group.position.lerp(desired, movement)
        card.group.quaternion.slerp(desiredRotation, alignment)
        card.group.scale.setScalar(T.MathUtils.damp(card.group.scale.x, active ? 1.3 : restingScale, 5.6, dt))
      }

      if (card.flipTime < 1) {
        card.flipTime = Math.min(1, card.flipTime + dt / .76)
        const eased = T.MathUtils.smoothstep(card.flipTime, 0, 1)
        card.pivot.rotation.y = eased < 1 ? eased * turn : 0
      }
    }
    stageOverlay(camera, featured, pop)
    return Boolean(selected)
  }

  // Caption below the featured photo and a light vignette (never more than 25%), drawn over the live scene.
  function stageOverlay(camera, card, pop) {
    overlay ??= makeOverlay()
    if (!overlay) return
    const shown = Math.min(1, Math.max(0, pop))
    overlay.vignette.style.opacity = (shown * .9).toFixed(3)
    const words = show.phase === 'in' ? T.MathUtils.smoothstep(show.progress, .55, 1)
      : show.phase === 'hold' ? 1 : show.phase === 'out' ? 1 - T.MathUtils.smoothstep(show.progress, 0, .4) : 0
    const alpha = card ? words * presence : 0
    overlay.caption.style.opacity = alpha.toFixed(3)
    if (!card || alpha <= 0) return
    const title = card.caption?.title || '', text = card.caption?.text || ''
    const key = card.id + title + text
    if (key !== captionKey) {
      captionKey = key
      overlay.caption.firstChild.textContent = title
      overlay.caption.lastChild.textContent = text
      overlay.caption.hidden = !title && !text
    }
    // Pin the caption just under the frame's lower edge.
    card.group.localToWorld(captionPoint.set(0, -FRAME_SIZE / 2 - .04, 0)).project(camera)
    const rect = renderer.domElement.getBoundingClientRect()
    const y = (1 - captionPoint.y) / 2 * rect.height
    overlay.caption.style.transform = `translate(-50%, ${(y + (1 - alpha) * 10).toFixed(1)}px)`
  }

  return {
    root, update, frame, focus,
    // Read by the starlight burst: fractional photos shown so far, and the moment the last one is back.
    presentation: () => ({ count: show.count, total: show.total, returned: show.returned, elapsed: show.elapsed }),
    hit: hitTest,
    ids: () => [...cards.keys()],
    position(id, target) { return cards.get(id)?.group.getWorldPosition(target) ?? null },
    dispose() {
      update([])
      overlay?.element.remove()
      halo.geometry.dispose()
      halo.material.map.dispose()
      halo.material.dispose()
      plaqueGeometry.dispose()
      frameModel.dispose()
    },
  }
}
