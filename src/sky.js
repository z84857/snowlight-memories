import * as T from 'three'
import { random } from './random'

const screenVertex = `
  varying vec2 vUv;
  void main(){ vUv=uv; gl_Position=vec4(position.xy, 1.0, 1.0); }
`

const skyFragment = `
  uniform float reveal;
  uniform float time;
  uniform float aspect;
  uniform float mobile;
  uniform float lightweight;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    vec2 u=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
  }
  float clouds(vec2 p){
    return .54*noise(p)+.25*noise(p*2.1)+.12*noise(p*4.2)+.06*noise(p*8.4);
  }
  vec3 curtain(vec2 p,float id){
    float x=p.x;
    float t=time*.38;
    float arc=.69+id*.115+.113*sin(x*2.3+id*1.26+t*.062)
      +.065*sin(x*5.5+id*2.4-t*.075)+.036*sin(x*10.8+id*.8+t*.09);
    float height=p.y-arc;
    float folds=x+.038*sin(10.*x+t*.15+id*2.)+.018*sin(p.y*5.+x*14.);
    float ribs=pow(.35+.65*noise(vec2(folds*75.,id*5.3)),1.3);
    float fine=noise(vec2(folds*220.,p.y*8.+t*.09));
    float vein=sin(folds*63.+id*7.)*.5+.5;
    float band=exp(-abs(height)*56.);
    float rays=smoothstep(-.035,.025,height)*exp(-max(height,0.)*7.5);
    float envelope=smoothstep(-.83,-.47,x)*(1.-smoothstep(.55,1.16,x));
    float variation=.34+.66*clouds(vec2(x*8.+id*9.,t*.14));
    vec3 teal=mix(vec3(.02,.34,.27),vec3(.10,.66,.50),pow(band,1.5));
    vec3 violet=vec3(.26,.10,.44);
    vec3 shade=mix(teal,violet,smoothstep(.025,.17,height)*(.55+.42*sin(x*4.+id)*sin(x*4.+id)));
    return (shade*(band*(.45+.33*fine)+rays*(.14+1.05*ribs*mix(.55,1.,vein)))+
      vec3(.013,.14,.15)*exp(-abs(height)*16.))*variation*envelope*(1.-id*.16);
  }
  float starfield(vec2 p,float grids,float cutoff) {
    vec2 g=p*grids, cell=floor(g), f=fract(g)-.5;
    float h=hash(cell+grids);
    vec2 s=vec2(hash(cell+56.),hash(cell-22.))-.5;
    float d=length(f-s*.70);
    return smoothstep(cutoff,1.,h) * (exp(-d*d*820.)+.19*exp(-d*d*115.))
      * (.88+.12*sin(time*.22+h*110.));
  }
  void main(){
    vec2 uv=vUv;
    vec2 p=vec2((uv.x-.5)*mix(clamp(aspect,.82,2.1),1.30,mobile),uv.y);
    vec3 c=mix(vec3(.030,.086,.124),vec3(.007,.016,.044),smoothstep(.10,.90,uv.y));
    c+=vec3(.024,.018,.064)*exp(-length((uv-vec2(.76,.72))*vec2(2.,3.))*2.);
    c+=vec3(.005,.026,.034)*clouds(vec2(p.x*6.,p.y*11.))*sin(uv.y*3.1);
    vec2 st=vec2(uv.x*aspect,uv.y);
    float stars=starfield(st,mix(163.,102.,lightweight),.73)*.63+starfield(st,mix(73.,48.,lightweight),.94)*.92;
    c+=vec3(.58,.76,1.)*stars*smoothstep(.16,.48,uv.y);
    vec2 a=p;
    a.y+=.20*a.x+.035*sin(a.x*6.+time*.02);
    vec3 lights=curtain(a,0.)*.60+curtain(a+vec2(.25,.16),1.)*.48;
    if(lightweight<.5)lights+=curtain(a-vec2(.20,.002),2.)*.29;
    c+=lights*smoothstep(.28,.57,uv.y);
    vec2 moon=(uv-vec2(mix(.88,.82,mobile),.827))*vec2(aspect,1.);
    float moonR=length(moon);
    float moonMask=1.-smoothstep(.014,.015,moonR);
    vec2 moonSurface=moon*68.;
    float moonLight=.54+.28*clouds(moonSurface*8.)+.24*sqrt(max(0.,1.-length(moonSurface)));
    float crescent=smoothstep(.015,.023,length(moon-vec2(.008,.004)));
    c+=vec3(.62,.68,.72)*moonMask*moonLight*(.09+.91*crescent);
    c+=vec3(.16,.22,.31)*exp(-moonR*31.)*.36;
    float grain=hash(gl_FragCoord.xy+fract(time)*.001)-.5;
    gl_FragColor=vec4(reveal*pow(max(c+grain*.013,0.),vec3(2.45)),1.);
    #include <colorspace_fragment>
  }
`

export function makeSky(lite) {
  const scene = new T.Scene()
  const camera = new T.Camera()
  const quad = new T.PlaneGeometry(2, 2)
  const uniforms = { reveal:{value:0}, time:{value:0}, aspect:{value:1}, mobile:{value:0}, lightweight:{value:lite?1:0} }
  const sky = new T.Mesh(quad, new T.ShaderMaterial({ uniforms, vertexShader:screenVertex, fragmentShader:skyFragment, depthTest:false, depthWrite:false }))
  sky.frustumCulled = false
  scene.add(sky)
  const texture = new T.CanvasTexture(document.createElement('canvas'))
  texture.colorSpace = T.SRGBColorSpace
  const terrain = new T.Mesh(quad, new T.ShaderMaterial({
    uniforms:{ reveal:uniforms.reveal, image:{value:texture} }, vertexShader:screenVertex,
    fragmentShader:'uniform float reveal; uniform sampler2D image; varying vec2 vUv; void main(){gl_FragColor=texture2D(image,vUv); gl_FragColor.rgb*=reveal; #include <colorspace_fragment> }'.replace('#include', '\n#include').replace('> }','>\n}'),
    transparent:true, depthTest:false, depthWrite:false,
  }))
  terrain.frustumCulled = false
  terrain.renderOrder = 1
  scene.add(terrain)
  return {
    scene, camera, uniforms,
    resize(width, height) {
      uniforms.aspect.value = width / height
      uniforms.mobile.value = width < 760 ? 1 : 0
      drawTerrain(texture.image, width, height, lite)
      texture.needsUpdate = true
    },
    dispose() { quad.dispose(); sky.material.dispose(); terrain.material.dispose(); texture.dispose() },
  }
}

function drawTerrain(canvas, width, height, lite) {
  const scale = Math.min(1.6, devicePixelRatio || 1)
  canvas.width = Math.round(width*scale)
  canvas.height = Math.round(height*scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  const w=width, h=height, rng=random(8072), narrow=w<760
  const horizon = narrow ? .585 : .694
  const fill= (points, color) => {
    ctx.fillStyle=color
    ctx.beginPath()
    points.forEach(([x,y],i) => i ? ctx.lineTo(x*w,y*h) : ctx.moveTo(x*w,y*h))
    ctx.closePath()
    ctx.fill()
  }

  const ranges = [
    { offset:0, height: .17, color:'#0c1b29', snow:'#2c3f4c', shade:'#102231', haze:'#0d202b' },
    { offset:.034, height:.121, color:'#0a1824', snow:'#253844', shade:'#0c1c28', haze:'#0b1c27' },
    { offset:.068, height:.086, color:'#081520', snow:'#1b2e38', shade:'#091925', haze:'#0a1a24' },
  ]
  for(const [index, layer] of ranges.entries()) {
    const base=horizon-.052+layer.offset
    const outline=[[-.14,base]]
    const faces=[]
    let x=-.16+index*.03
    while(x<1.21) {
      const span=.067+rng()*.18, elevation=layer.height*(.38+rng()*.68)
      const peak=x+span*(.30+rng()*.28), top=base-elevation
      const left=[x,base-.003], tip=[peak,top], right=[x+span,base]
      const a=[x+(peak-x)*.57,base-elevation*.51], b=[peak+(x+span-peak)*.26,base-elevation*.69]
      const c=[peak+(x+span-peak)*.58,base-elevation*.36]
      outline.push(left,a,tip,b,c,right)
      faces.push({left,tip,right,a,b,c,elevation,span})
      x+=span*.87
    }
    const body=ctx.createLinearGradient(0,(base-layer.height)*h,0,(base+.06)*h)
    body.addColorStop(0,layer.color)
    body.addColorStop(1,layer.haze)
    fill([...outline,[1.2,horizon+.1],[-.2,horizon+.1]],body)
    for(const {tip,right,a,b,c,elevation,span} of faces) {
      const [px,py]=tip
      const ridge=[px+span*.13,py+elevation*.75]
      fill([tip,b,c,right,ridge,[px+span*.024,py+elevation*.31]], layer.shade)
      ctx.globalAlpha=.69
      fill([a,tip,b,[px+span*.045,py+elevation*.22],[px+span*.059,py+elevation*.45],
        [px-span*.013,py+elevation*.34],[px-span*.064,py+elevation*.51],
        [px-span*.082,py+elevation*.43]],layer.snow)
      ctx.globalAlpha=.27
      fill([tip,[px+span*.018,py+elevation*.27],ridge,[px+span*.085,py+elevation*.55],b],layer.snow)
      ctx.globalAlpha=1
    }
  }

  const snow=ctx.createLinearGradient(0,(horizon+.022)*h,0,h)
  snow.addColorStop(0,'#0e2330')
  snow.addColorStop(.18,'#152a36')
  snow.addColorStop(.54,'#0c1c29')
  snow.addColorStop(1,'#030a13')
  fill([[-.1,horizon+.034],[.04,horizon+.043],[.2,horizon+.025],[.35,horizon+.047],[.55,horizon+.038],[.74,horizon+.045],[.9,horizon+.023],[1.1,horizon+.041],[1.1,1],[-.1,1]],snow)

  for(let j=0;j<12;j++) {
    const y=h*(horizon+.055+j*.021)
    const drift=ctx.createLinearGradient(0,y,0,y+h*.030)
    drift.addColorStop(0,'rgba(119,170,184,0)')
    drift.addColorStop(.45,'rgba(119,170,184,.055)')
    drift.addColorStop(1,'rgba(119,170,184,0)')
    ctx.fillStyle=drift
    ctx.beginPath()
    ctx.moveTo(-20,y)
    ctx.bezierCurveTo(w*.26,y-h*.016,w*.69,y+h*.029,w+20,y-h*.006)
    ctx.lineTo(w+20,y+h*.018)
    ctx.bezierCurveTo(w*.6,y+h*.04,w*.3,y+h*.012,-20,y+h*.026)
    ctx.fill()
  }
  for(let i=0;i<(lite?3200:13500);i++) {
    const x=rng()*w, y=h*(horizon+.05+rng()*(.95-horizon))
    const depth=(y/h-horizon)*3
    ctx.fillStyle=rng()<.5?'rgba(161,199,212,.06)':'rgba(0,13,29,.15)'
    ctx.fillRect(x,y,(.2+rng()*4.6)*depth,.3+depth*rng())
  }
  const vignette=ctx.createLinearGradient(0,h*.78,0,h)
  vignette.addColorStop(0,'rgba(3,10,18,0)')
  vignette.addColorStop(1,'rgba(2,6,12,.7)')
  ctx.fillStyle=vignette
  ctx.fillRect(0,h*.78,w,h*.22)
}
