import * as T from 'three'
import { random } from './random.js'

// The opening snow wraps in viewport coordinates, independent of camera orbit.
const screenVertex=`
  uniform float time; uniform float pixels;
  attribute float seed; attribute float size;
  varying float vAlpha;
  varying vec3 tint;
  void main(){
    vec2 uv=position.xy;
    uv.y-=time*(.028+.046*seed);
    uv.x+=.013*sin(time*.58+seed*39.)+time*.003;
    vec2 clip=fract(uv)*2.-1.;
    // The camera view offset shifts the tree away from screen center.
    vec2 delta=clip+projectionMatrix[2].xy;
    delta.x*=projectionMatrix[1].y/projectionMatrix[0].x;
    float warmth=1.-smoothstep(.15,1.15,length(delta));
    tint=mix(vec3(.73,.82,.94),vec3(1.,.62,.25),warmth);
    vAlpha=(.11+.19*seed)*(1.-.35*warmth);
    gl_PointSize=size*pixels;
    gl_Position=vec4(clip,0.,1.);
  }
`

const snowVertex=`
  uniform float time; uniform float pixels;
  attribute float seed; attribute float size;
  varying float vAlpha;
  varying vec3 tint;
  void main(){
    tint=vec3(.58,.72,.86);
    vec3 p=position;
    p.y=mod(p.y-time*(.20+seed*.38)+32.,28.)-10.;
    p.x+=sin(time*.26+seed*37.+p.y*.32)*(.30+seed*.4);
    p.z+=cos(time*.2+seed*41.)*.42;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vAlpha=smoothstep(3.,11.,-mv.z)*(.14+seed*.38)*smoothstep(-9.5,-6.,p.y);
    gl_PointSize=clamp(size*pixels*38./max(2.,-mv.z),1.,12.);
    gl_Position=projectionMatrix*mv;
  }
`
const snowFragment=`
  uniform float reveal;
  varying vec3 tint;
  varying float vAlpha;
  void main(){
    float r=length(gl_PointCoord-.5);
    float a=(1.-smoothstep(.07,.48,r))*vAlpha;
    if(a<.018)discard;
    gl_FragColor=vec4(tint,a*reveal);
    #include <colorspace_fragment>
  }
`

function snowfall(lite,screen) {
  const rng=random(screen?491:4817), points=[], sizes=[], seeds=[]
  const count=screen?(lite?180:340):(lite?300:950)
  for(let i=0;i<count;i++){
    if(screen){
      points.push(rng(),rng(),0)
      sizes.push(2.3+rng()*3.2)
      seeds.push(rng())
      continue
    }
    const angle=rng()*Math.PI*2,r=Math.sqrt(rng())*30
    points.push(Math.cos(angle)*r,rng()*28,Math.sin(angle)*r)
    sizes.push(.85+Math.pow(rng(),4)*4.3)
    seeds.push(rng())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const snow=new T.Points(geo,new T.ShaderMaterial({ uniforms:{reveal:{value:0},time:{value:0},pixels:{value:1}},
    vertexShader:screen?screenVertex:snowVertex,fragmentShader:snowFragment,transparent:true,depthWrite:false,toneMapped:false }))
  snow.frustumCulled=false
  return snow
}

export function makeSnow(lite) {
  const screen=snowfall(lite,true), world=snowfall(lite,false)
  screen.renderOrder=10
  function update(layer,time,pixels,weight) {
    layer.visible=weight>0
    const uniforms=layer.material.uniforms
    uniforms.time.value=time
    uniforms.pixels.value=pixels
    uniforms.reveal.value=weight
  }
  return {
    screen, world,
    frame(time,pixels,background) {
      update(screen,time,pixels,1-background)
      update(world,time,pixels,background)
    },
  }
}
