import * as T from 'three'
import { random } from './random'
import { startY } from './tree'

// Firelight for the dark opening: while the night is still hidden, an amber glow
// breathes behind the tree, spills onto the snow at its base, and a few large,
// faint golden bokeh lights drift at the edges of the frame. All of it eases out
// as the landscape is revealed (`background` 0 → 1), handing the floor over to
// the field's own warm glow. Everything is additive and drawn at the far plane or
// on the ground, so the tree, photos and captions always stay in front of it.

const AMBER = new T.Color('#ff9a45')
const GOLD = new T.Color('#ffc06a')
// Soft candle white-gold for the halo and floor: warm, but quieter than the bokeh's amber.
const CANDLE = new T.Color('#ffe2b8')

// ── Halo: a full-screen quad at the far plane, centred on the tree's projection ─
const haloVertex = `
  varying vec2 vNdc;
  void main(){ vNdc=position.xy; gl_Position=vec4(position.xy,.99999,1.); }
`
const haloFragment = `
  uniform vec2 center; uniform float radius; uniform float aspect; uniform float strength; uniform float time;
  uniform vec3 color;
  varying vec2 vNdc;
  void main(){
    vec2 d=vec2((vNdc.x-center.x)*aspect,(vNdc.y-center.y)*.82)/radius;
    float r2=dot(d,d);
    // Firelight: a slow, small breath; never a flicker you can count.
    float breath=.93+.045*sin(time*.9)+.025*sin(time*2.3+1.7);
    float glow=(exp(-r2*1.9)*.42+exp(-sqrt(r2)*2.9)*.12)*breath*strength;
    if(glow<.002)discard;
    gl_FragColor=vec4(color*glow,glow);
  }
`

// ── Ground pool: warm light on the (still unseen) snow around the trunk ─────────
const poolVertex = `
  varying vec2 vUv;
  void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`
const poolFragment = `
  uniform float strength; uniform float time; uniform vec3 color;
  varying vec2 vUv;
  void main(){
    float r=length(vUv);
    float breath=.92+.05*sin(time*.9+.6)+.03*sin(time*2.7);
    float pool=(exp(-r*r*9.)*.5+exp(-r*4.4)*.14)*(1.-smoothstep(.75,1.,r));
    float a=pool*breath*strength;
    if(a<.002)discard;
    gl_FragColor=vec4(color*a,a);
  }
`

// ── Bokeh: a handful of big soft discs in screen space, kept to the frame's edges ─
const bokehVertex = `
  uniform float time; uniform float height; uniform float aspect;
  attribute float seed; attribute float size; attribute float tone;
  varying float vAlpha; varying float vTone;
  void main(){
    vec2 p=position.xy;
    p.x+=sin(time*.045+seed*20.)*.06;
    p.y+=sin(time*.032+seed*13.)*.07+cos(time*.021+seed*7.)*.03;
    vAlpha=.62+.38*sin(time*.18+seed*31.);
    vTone=tone;
    gl_PointSize=min(size*height,240.);
    gl_Position=vec4(p,.99998,1.);
  }
`
const bokehFragment = `
  uniform float strength; uniform vec3 gold; uniform vec3 amber;
  varying float vAlpha; varying float vTone;
  void main(){
    float r=length(gl_PointCoord*2.-1.);
    // Out-of-focus disc: a wide soft falloff with only a whisper of rim, so it reads as distant light, not lens dust.
    float shape=(1.-smoothstep(.25,1.,r))*(.86+.14*smoothstep(.35,.8,r));
    float a=shape*vAlpha*strength*.16;
    if(a<.002)discard;
    // Additive blending already weights by alpha, so the colour stays unpremultiplied.
    gl_FragColor=vec4(mix(amber,gold,vTone),a);
  }
`

const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }

function makeBokeh(scale) {
  const rng = random(77011)
  const count = scale > .5 ? 7 : 4
  const position = [], seed = [], size = [], tone = []
  for (let i = 0; i < count; i++) {
    // Alternate sides, stay out of the central column where the tree and photos live.
    const side = i % 2 ? 1 : -1
    position.push(side * (.5 + rng() * .42), -.55 + rng() * 1.25, 0)
    seed.push(rng())
    size.push(.11 + rng() * .11)
    tone.push(rng())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 1))
  geometry.setAttribute('size', new T.Float32BufferAttribute(size, 1))
  geometry.setAttribute('tone', new T.Float32BufferAttribute(tone, 1))
  const points = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, height: { value: 900 }, aspect: { value: 1 }, strength: { value: 0 }, gold: { value: GOLD.clone() }, amber: { value: AMBER.clone() } },
    vertexShader: bokehVertex, fragmentShader: bokehFragment, ...additive,
  }))
  points.frustumCulled = false
  points.renderOrder = -6
  return points
}

export function makeWarmth({ scene, camera, renderer, scale = 1 }) {
  const halo = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { center: { value: new T.Vector2() }, radius: { value: .5 }, aspect: { value: 1 }, strength: { value: 0 }, time: { value: 0 }, color: { value: CANDLE.clone().multiplyScalar(.3) } },
    vertexShader: haloVertex, fragmentShader: haloFragment, ...additive,
  }))
  halo.frustumCulled = false
  halo.renderOrder = -7

  const pool = new T.Mesh(new T.PlaneGeometry(24, 24), new T.ShaderMaterial({
    uniforms: { strength: { value: 0 }, time: { value: 0 }, color: { value: CANDLE.clone().multiplyScalar(.42) } },
    vertexShader: poolVertex, fragmentShader: poolFragment, ...additive,
  }))
  pool.rotation.x = -Math.PI / 2
  pool.position.y = startY - .43
  pool.renderOrder = -5

  const bokeh = makeBokeh(scale)
  const parts = [halo, pool, bokeh]
  scene.add(...parts)

  const base = new T.Vector3(), top = new T.Vector3(), size = new T.Vector2()
  return {
    frame({ time, background }) {
      const dark = 1 - Math.min(1, Math.max(0, background))
      // Halo and floor crossfade with the revealed landscape; bokeh leaves a little earlier.
      const glow = dark * dark * (3 - 2 * dark)
      const drift = dark * dark
      for (const part of parts) part.visible = dark > .002
      if (dark <= .002) return
      renderer.getDrawingBufferSize(size)
      const aspect = size.x / Math.max(1, size.y)
      // Project the tree's heart and crown to place and size the halo on screen.
      base.set(0, .4, 0).project(camera)
      top.set(0, 7.6, 0).project(camera)
      const h = halo.material.uniforms
      h.center.value.set(base.x, base.y)
      h.radius.value = Math.max(.25, Math.abs(top.y - base.y) * 1.05)
      h.aspect.value = aspect
      h.strength.value = glow
      h.time.value = time
      const p = pool.material.uniforms
      p.strength.value = glow
      p.time.value = time
      const b = bokeh.material.uniforms
      b.strength.value = drift
      b.time.value = time
      b.height.value = size.y
      b.aspect.value = aspect
    },
    dispose() {
      for (const part of parts) {
        part.removeFromParent()
        part.geometry.dispose()
        part.material.dispose()
      }
    },
  }
}
