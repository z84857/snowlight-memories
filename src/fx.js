import * as T from 'three'
import { random } from './random'

// Atmosphere layered on the tree: light rays from the star, frost that sparkles
// on the branches, embers drifting up from the gifts, and soft out-of-focus
// bokeh lights. Art direction: warm firelight against the cold aurora; every
// motion is slow and continuous (no blinking), and nothing moves under
// reduced motion because `time` stands still there.
//
// `amount` (0..2 per effect, from src/site.config.js) scales strength; `scale`
// (0.35..1, from the device tier) scales particle counts.

const TAU = Math.PI * 2
const startY = -5.5, height = 13.1, radius = 5.15
const widthAt = t => radius * Math.pow(Math.max(0, 1 - t), .82) * (.85 + .15 * Math.min(1, t * 10))

function pointsGeometry(rows) {
  const geometry = new T.BufferGeometry()
  for (const [name, size] of Object.entries(rows.layout)) geometry.setAttribute(name, new T.Float32BufferAttribute(rows[name], size))
  return geometry
}

// ── Star rays ───────────────────────────────────────────────────────────────
const raysVertex = `
  varying vec2 vUv;
  void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`
const raysFragment = `
  uniform float time; uniform float strength; uniform float boost;
  varying vec2 vUv;
  void main(){
    vec2 p=vUv*2.-1.;
    float r=length(p);
    float a=atan(p.y,p.x);
    float longRays=pow(abs(cos(a*4.+time*.05)),60.)*exp(-r*2.4);
    float fineRays=pow(abs(cos(a*9.-time*.08+.7)),26.)*exp(-r*4.2)*.65;
    float glow=exp(-r*r*18.)*.55+exp(-r*3.6)*.22;
    float pulse=.86+.14*sin(time*1.1)+boost;
    float edge=1.-smoothstep(.55,1.,r);
    float alpha=(longRays+fineRays+glow)*edge*pulse*strength;
    if(alpha<.004)discard;
    gl_FragColor=vec4(vec3(1.,.83,.58)*alpha,alpha);
  }
`
function makeRays(amount) {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: .55 * amount }, boost: { value: 0 } },
    vertexShader: raysVertex, fragmentShader: raysFragment,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material)
  mesh.scale.setScalar(7.5)
  mesh.renderOrder = 2
  return mesh
}

// ── Shared soft-point shader (frost glints, embers, bokeh) ──────────────────
const fxVertex = `
  uniform float time; uniform float pixels; uniform float fade; uniform float mode;
  attribute vec3 color; attribute float seed; attribute float size;
  varying vec3 vColor; varying float vAlpha; varying float vGlint;
  void main(){
    vec3 p=position;
    float a=1.;
    float glint=0.;
    if(mode<.5){
      // Frost: a glint travels across the crystals as the tree turns.
      vec4 world=modelMatrix*vec4(p,1.);
      float phase=time*(.35+seed*.8)+seed*61.+(world.x-world.z)*.9;
      glint=pow(max(0.,sin(phase)),48.);
      a=.32+.68*glint;
    } else if(mode<1.5){
      // Embers: rise from the gifts, sway, fade out, start again.
      float life=mod(time*(.10+seed*.10)+seed*9.,1.);
      p.y+=life*4.2;
      p.x+=sin(time*.6+seed*30.)*.35*life;
      p.z+=cos(time*.5+seed*24.)*.35*life;
      a=smoothstep(0.,.12,life)*(1.-smoothstep(.62,1.,life))*(.75+.25*sin(time*3.+seed*50.));
    } else {
      // Bokeh: slow drift, dimmer when it passes close to the lens.
      p.x+=sin(time*.07+seed*20.)*.9;
      p.y+=sin(time*.05+seed*13.)*.6;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float depth=max(1.,-mv.z);
    if(mode>1.5)a*=smoothstep(18.,30.,depth);
    vColor=color; vAlpha=a*fade; vGlint=glint;
    gl_PointSize=clamp(size*pixels*(1.+glint*2.6)*300./depth,1.,mode>1.5?190.:56.);
    gl_Position=projectionMatrix*mv;
  }
`
const fxFragment = `
  uniform float mode;
  varying vec3 vColor; varying float vAlpha; varying float vGlint;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float shape;
    if(mode>1.5){
      // Out-of-focus disc with a slightly brighter rim.
      shape=(1.-smoothstep(.78,.96,r))*(.7+.3*smoothstep(.55,.92,r));
    } else {
      float core=exp(-r*r*12.);
      float cross=(exp(-abs(p.x)*28.-abs(p.y)*3.2)+exp(-abs(p.y)*28.-abs(p.x)*3.2))*vGlint;
      shape=core+cross*.9;
    }
    float alpha=shape*vAlpha;
    if(alpha<.01)discard;
    gl_FragColor=vec4(vColor*alpha,alpha);
  }
`
function fxPoints(rows, mode) {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, pixels: { value: 1 }, fade: { value: 1 }, mode: { value: mode } },
    vertexShader: fxVertex, fragmentShader: fxFragment,
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  })
  const points = new T.Points(pointsGeometry(rows), material)
  points.frustumCulled = false
  return points
}
const rowsOf = layout => ({ layout, ...Object.fromEntries(Object.keys(layout).map(key => [key, []])) })
const tint = (hex, k) => new T.Color(hex).multiplyScalar(k).toArray()

// ── Frost: settled snow (soft, opaque-ish) plus crystals that glint ─────────
const snowVertex = `
  uniform float pixels; uniform float fade;
  attribute float size;
  varying float vAlpha;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vAlpha=fade;
    gl_PointSize=clamp(size*pixels*300./max(1.,-mv.z),1.,24.);
    gl_Position=projectionMatrix*mv;
  }
`
const snowFragment = `
  uniform vec3 tint;
  varying float vAlpha;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float a=(1.-smoothstep(.55,.95,r))*.82*vAlpha;
    if(a<.02)discard;
    gl_FragColor=vec4(tint,a);
    #include <colorspace_fragment>
  }
`
function makeFrost(amount, scale) {
  const rng = random(77123)
  const settled = rowsOf({ position: 3, size: 1 })
  const crystals = rowsOf({ position: 3, color: 3, seed: 1, size: 1 })
  const clumps = Math.round(1500 * scale), glints = Math.round(900 * scale)
  const onBranch = () => {
    // Bias toward the tips of each tier, where snow would rest.
    const t = .06 + Math.pow(rng(), 1.05) * .86
    const angle = rng() * TAU
    const r = widthAt(t) * (.78 + rng() * .26)
    return [Math.cos(angle) * r, startY + height * t + .05 + rng() * .06, Math.sin(angle) * r]
  }
  for (let i = 0; i < clumps; i++) {
    settled.position.push(...onBranch())
    settled.size.push(.045 + Math.pow(rng(), 2) * .06)
  }
  for (let i = 0; i < glints; i++) {
    crystals.position.push(...onBranch())
    crystals.color.push(...tint(rng() < .7 ? '#e9f6ff' : '#bff5e6', .55 + rng() * .5))
    crystals.seed.push(rng())
    crystals.size.push(.05 + rng() * .05)
  }
  const snowMaterial = new T.ShaderMaterial({
    uniforms: { pixels: { value: 1 }, fade: { value: Math.min(1, amount) }, tint: { value: new T.Color('#eef5fb') } },
    vertexShader: snowVertex, fragmentShader: snowFragment, transparent: true, depthWrite: false,
  })
  const snow = new T.Points(pointsGeometry(settled), snowMaterial)
  snow.frustumCulled = false
  const sparkle = fxPoints(crystals, 0)
  const group = new T.Group()
  group.add(snow, sparkle)
  return { group, snow, sparkle, base: Math.min(1, amount) }
}

function makeEmbers(amount, scale) {
  const rng = random(99071)
  const rows = rowsOf({ position: 3, color: 3, seed: 1, size: 1 })
  const count = Math.round(70 * scale * Math.min(2, amount))
  for (let i = 0; i < count; i++) {
    const angle = rng() * TAU, r = 2.6 + Math.pow(rng(), .7) * 5.6
    rows.position.push(Math.cos(angle) * r, startY - .2 + rng() * .8, Math.sin(angle) * r)
    rows.color.push(...tint(rng() < .8 ? '#ffb15a' : '#ffd99a', .7 + rng() * .5))
    rows.seed.push(rng())
    rows.size.push(.1 + rng() * .12)
  }
  return fxPoints(rows, 1)
}

function makeBokeh(amount, scale) {
  const rng = random(41203)
  const rows = rowsOf({ position: 3, color: 3, seed: 1, size: 1 })
  const count = Math.round(16 * scale)
  const palette = ['#ffc777', '#ffd9a0', '#ffb36b', '#7fe8d0']
  for (let i = 0; i < count; i++) {
    // Far behind the tree, like distant lights out of focus; never between lens and tree.
    const angle = rng() * TAU, r = 26 + rng() * 14
    rows.position.push(Math.cos(angle) * r, -3 + rng() * 9, Math.sin(angle) * r)
    rows.color.push(...tint(palette[i % 7 === 3 ? 3 : Math.floor(rng() * 3)], (.16 + rng() * .14) * Math.min(2, amount)))
    rows.seed.push(rng())
    rows.size.push(2.2 + rng() * 3)
  }
  return fxPoints(rows, 2)
}

// Faint aurora bands added to the reflection studio, so ornaments and gift
// ribbons pick up the green of the sky above them.
export function addAuroraToStudio(studio, amount) {
  if (amount <= 0) return
  const bands = [
    ['#27e3a4', [0, 22, -6], [26, 3.2], -.35],
    ['#1fc7b6', [-7, 20, 5], [22, 2.4], .25],
    ['#5cf0b8', [8, 21, 3], [18, 2], .5],
    ['#2aa9d6', [0, 17, 12], [24, 2.6], -.15],
  ]
  for (const [hex, position, [w, h], tilt] of bands) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({
      color: new T.Color(hex).multiplyScalar(2.2 * amount), side: T.DoubleSide,
    }))
    mesh.position.set(...position)
    mesh.rotation.set(Math.PI / 2 + tilt * .3, 0, tilt)
    studio.add(mesh)
  }
}

export function makeFx({ amounts, scale, star, treeRoot, scene, camera }) {
  const parts = []
  const rays = amounts.starRays > 0 ? makeRays(amounts.starRays) : null
  if (rays) star.add(rays)
  const frost = amounts.frost > 0 ? makeFrost(amounts.frost, scale) : null
  if (frost) treeRoot.add(frost.group)
  const embers = amounts.embers > 0 ? makeEmbers(amounts.embers, scale) : null
  if (embers) scene.add(embers)
  const bokeh = amounts.bokeh > 0 && scale > .5 ? makeBokeh(amounts.bokeh, scale) : null
  if (bokeh) scene.add(bokeh)
  for (const part of [rays, frost?.group, embers, bokeh]) if (part) parts.push(part)
  const parentRotation = new T.Quaternion()

  return {
    // Drop the costlier layers when the device is struggling.
    degrade(level) {
      if (bokeh) bokeh.visible = level < 1
      if (frost) frost.sparkle.visible = level < 2
    },
    frame({ time, pixels, dissolve, floating, starBoost }) {
      const visible = (1 - dissolve) * (1 - floating)
      if (rays) {
        // Face the camera.
        rays.parent.getWorldQuaternion(parentRotation).invert()
        rays.quaternion.copy(parentRotation).multiply(camera.quaternion)
        rays.material.uniforms.time.value = time
        rays.material.uniforms.boost.value = starBoost
        rays.visible = visible > .02
      }
      if (frost) {
        frost.snow.material.uniforms.pixels.value = pixels
        frost.snow.material.uniforms.fade.value = frost.base * visible
        const u = frost.sparkle.material.uniforms
        u.time.value = time; u.pixels.value = pixels; u.fade.value = Math.min(1.6, amounts.frost) * visible
        frost.group.visible = visible > .02
      }
      for (const points of [embers, bokeh]) {
        if (!points) continue
        const u = points.material.uniforms
        u.time.value = time; u.pixels.value = pixels
        u.fade.value = points === embers ? 1 - floating * .6 : 1
      }
    },
    dispose() {
      for (const part of parts) {
        part.removeFromParent()
        part.traverse(object => { object.geometry?.dispose(); object.material?.dispose() })
      }
    },
  }
}
