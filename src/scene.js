import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { Pass } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { burstFrame } from './burst'
import { stageAt } from './stage'
import { makeWarmth } from './warmth'
import { makeSnow } from './snow'
import { makeSky } from './sky'
import { random } from './random'
import { makeTree, startY } from './tree'
import { makeGallery } from './gallery'
import { makeEffects } from './effects'
import { addAuroraToStudio, makeFx } from './fx'

const TAU=Math.PI*2
const fit=(a,b,speed,dt)=>T.MathUtils.damp(a,b,speed,dt)

class WorldPass extends Pass {
  constructor(sky, scene, camera) {
    super()
    this.sky=sky
    this.scene=scene
    this.camera=camera
    this.needsSwap=false
  }
  render(renderer, writeBuffer, readBuffer) {
    renderer.setRenderTarget(this.renderToScreen?null:readBuffer)
    renderer.clear()
    if(this.sky.uniforms.reveal.value>0)renderer.render(this.sky.scene,this.sky.camera)
    renderer.clearDepth()
    renderer.render(this.scene,this.camera)
  }
}

function ground() {
  const group=new T.Group()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(128,128,10,128,128,128)
  gradient.addColorStop(0,'rgba(255,172,85,.49)')
  gradient.addColorStop(.22,'rgba(219,140,75,.36)')
  gradient.addColorStop(.49,'rgba(144,103,78,.28)')
  gradient.addColorStop(.73,'rgba(114,103,92,.1)')
  gradient.addColorStop(1,'rgba(20,20,20,0)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,256,256)
  const rng=random(1818)
  for(let i=0;i<4300;i++){
    const a=rng()*TAU,r=Math.sqrt(rng())*124,s=.2+rng()*1.75
    ctx.fillStyle=i%5?'rgba(255,224,163,'+((1-r/124)*.29)+')':'rgba(10,25,46,'+((1-r/124)*.24)+')'
    ctx.fillRect(128+Math.cos(a)*r,128+Math.sin(a)*r,s,s*.83)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const glow=new T.Mesh(new T.PlaneGeometry(26,22),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  glow.rotation.x=-Math.PI/2
  glow.position.y=startY-.42
  glow.renderOrder=-4
  group.add(glow)
  const ringMaterial=new T.MeshBasicMaterial({color:'#ebb278',transparent:true,opacity:.22,depthWrite:false,toneMapped:false,side:T.DoubleSide})
  const ring=new T.Mesh(new T.RingGeometry(6.51,6.55,128),ringMaterial)
  ring.rotation.x=-Math.PI/2
  ring.position.y=startY-.405
  ring.renderOrder=-3
  group.add(ring)
  return { group,ringMaterial,glowMaterial:glow.material }
}

export function createWorld(element, options) {
  const { lite, config, hand, audio, onStatus, onStage=()=>{}, onPick=()=>{} }=options
  const amounts={starRays:1,twinkle:1,bokeh:0,frost:1,embers:1,auroraReflections:1,musicGlow:1,bloom:1,...options.effects}
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Device tier: 2 full, 1 phones and modest machines, 0 for ?lite.
  const phone=matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height)<760
  const modest=(navigator.hardwareConcurrency||8)<=4 || (navigator.deviceMemory||8)<=4
  const tier=lite?0:phone||modest?1:2
  const fxScale=[.35,.65,1][tier]
  const renderer=new T.WebGLRenderer({alpha:false,antialias:lite,powerPreference:'high-performance', preserveDrawingBuffer:false})
  renderer.autoClear=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.12
  renderer.domElement.setAttribute('role','application')
  renderer.domElement.setAttribute('aria-roledescription','3D scene')
  renderer.domElement.setAttribute('aria-label','A 3D Christmas tree under the northern lights. Arrow keys rotate, plus and minus zoom, S lights the star, G opens a gift, O rings an ornament, P opens the photos, hold Space for a starburst.')
  renderer.domElement.tabIndex=0
  element.append(renderer.domElement)
  const scene=new T.Scene()
  scene.fog=new T.Fog('#0b1a26',37,72)
  const camera=new T.PerspectiveCamera(40,1,.3,150)
  let initialPosition=false
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.enablePan=false
  controls.enableDamping=!reduce
  controls.dampingFactor=.085
  controls.minDistance=8
  controls.maxDistance=45
  controls.minPolarAngle=.55
  controls.maxPolarAngle=Math.PI*.55
  controls.target.set(0,.74,0)
  const sky=makeSky(lite)
  const tree=makeTree(lite,config)
  const gallery=makeGallery(reduce,renderer)
  tree.root.add(gallery.root)
  const effects=makeEffects(reduce)
  tree.root.add(effects.root)
  const snow=makeSnow(lite)
  const field=ground()
  scene.add(tree.root,snow.world,snow.screen,field.group)
  const fx=makeFx({amounts,scale:fxScale,star:tree.starGroup,treeRoot:tree.root,scene,camera})
  const warmth=makeWarmth({scene,camera,renderer,scale:fxScale})
  tree.setTwinkle(amounts.twinkle)
  scene.add(new T.HemisphereLight('#b0e2f4','#323b36',1.23))
  const cool=new T.DirectionalLight('#a0dfff',1.92)
  cool.position.set(-8,6,-6)
  const warm=new T.DirectionalLight('#ffe1a6',1.90)
  warm.position.set(6,5,9)
  const rim=new T.DirectionalLight('#69cba3',.77)
  rim.position.set(-6,3,7)
  scene.add(cool,warm,rim)
  const generator=new T.PMREMGenerator(renderer)
  const studio=new RoomEnvironment()
  addAuroraToStudio(studio,amounts.auroraReflections*(tier?1:.6))
  const environment=generator.fromScene(studio,.032)
  scene.environment=environment.texture
  scene.environmentIntensity=.39
  studio.dispose()
  generator.dispose()
  const worldPass=new WorldPass(sky,scene,camera)
  const composer=lite||amounts.bloom<=0?null:new EffectComposer(renderer)
  const bloomBase=.32*amounts.bloom
  const bloom=lite||amounts.bloom<=0?null:new UnrealBloomPass(new T.Vector2(1,1),bloomBase,.48,.62)
  const output=!composer?null:new OutputPass()
  if(composer) {
    composer.addPass(worldPass)
    if(bloom)composer.addPass(bloom)
    composer.addPass(output)
  }
  let pixelCap=tier===2?1.45:1.25, degrade=0, slowLevel=0, swell=0, perfFrames=0, perfStart=0
  let albumReady=false, stage='dark'
  let mode='tree', frameId=0, prev=null, time=0, manual=0, floating=0, level=0, pixels=1, burstWidth=1, status='', disposed=false
  const mouse={x:0,y:0,active:false,pinch:false}
  let activePointer=null
  const surface=renderer.domElement
  const pointers=new Set()
  const press={x:0,y:0,at:0,moved:false,timer:0}
  const ray=new T.Raycaster(), ndc=new T.Vector2()
  let pointerMoved=false, keyBurst=false, hoverTarget=null
  function coordinates(event) {
    const rect=surface.getBoundingClientRect()
    if(!rect.width || !rect.height)return
    mouse.x=(event.clientX-rect.left)/rect.width*2-1
    mouse.y=1-(event.clientY-rect.top)/rect.height*2
    mouse.active=event.clientX>=rect.left && event.clientX<=rect.right && event.clientY>=rect.top && event.clientY<=rect.bottom
    pointerMoved=true
  }
  const local=point=>tree.root.worldToLocal(point.clone())
  const rootInverse=new T.Matrix4()
  // What happens when something in the scene is clicked, tapped or chosen by key.
  function respond(hit) {
    if(!hit)return
    if(hit.type==='star'){
      tree.star()
      effects.spawn(local(hit.point),['#ffd27a','#fff4d6','#ffb453','#ffe9a8'],{count:110,speed:5,size:.9,lifeTime:1.9,up:.8})
    } else if(hit.type==='ornament'){
      tree.ring(hit.id,reduce)
      effects.spawn(local(hit.point),[hit.color,'#fff4d6','#ffd27a'],{count:42,speed:2.6,size:.5,lifeTime:1.2,up:.6})
    } else if(hit.type==='gift'){
      rootInverse.copy(tree.root.matrixWorld).invert()
      effects.lid(rootInverse.clone().multiply(hit.matrix),hit.color)
      const top=hit.point.clone()
      top.y+=hit.size*.5
      effects.spawn(local(top),[hit.color,'#ffd27a','#ff5964','#9be8c8','#fff4d6'],{count:80,speed:3.2,size:.55,lifeTime:1.7,up:2.6})
    } else if(hit.point){
      effects.spawn(local(hit.point),['#cfefff','#ffffff','#ffe6b8'],{count:22,speed:1.5,size:.4,lifeTime:1,up:.3})
    }
    onPick({type:hit.type,id:hit.id})
  }
  function pickAt(x,y) {
    const photo=gallery.hit(camera,x,y)
    if(photo){onPick({type:'photo',id:photo});return}
    tree.root.updateWorldMatrix(true,true)
    ray.setFromCamera(ndc.set(x,y),camera)
    const hit=tree.pick(ray,camera)
    if(hit)return respond(hit)
    // Empty sky or foliage: a little shimmer where the tap landed, level with the tree.
    const distance=camera.position.distanceTo(controls.target)
    respond({type:'sky',point:ray.ray.at(distance*.92,new T.Vector3())})
  }
  const cancelPress=()=>{ clearTimeout(press.timer); press.timer=0 }
  const down=event=>{
    pointers.add(event.pointerId)
    if(pointers.size>1){press.moved=true;cancelPress();mouse.pinch=false;return}
    if(event.button!==0 || activePointer!==null)return
    activePointer=event.pointerId
    coordinates(event)
    Object.assign(press,{x:event.clientX,y:event.clientY,at:performance.now(),moved:false})
    // Press and hold (without dragging) to burst the tree into starlight.
    cancelPress()
    press.timer=setTimeout(()=>{ if(!press.moved && activePointer!==null)mouse.pinch=true },260)
  }
  const move=event=>{
    coordinates(event)
    if(event.pointerId===activePointer && !press.moved && Math.hypot(event.clientX-press.x,event.clientY-press.y)>8){
      press.moved=true
      if(!mouse.pinch)cancelPress()
    }
  }
  const up=event=>{
    pointers.delete(event.pointerId)
    if(event.pointerId!==activePointer)return
    activePointer=null
    cancelPress()
    const tap=event.type==='pointerup' && !press.moved && !mouse.pinch && performance.now()-press.at<500
    mouse.pinch=false
    if(tap){coordinates(event);pickAt(mouse.x,mouse.y)}
    if(event.pointerType==='touch' || event.type==='pointercancel')mouse.active=false
  }
  const leave=()=>{ mouse.active=false }
  const blur=()=>{ activePointer=null; pointers.clear(); cancelPress(); mouse.active=false; mouse.pinch=false; keyBurst=false }
  const spherical=new T.Spherical(), offset=new T.Vector3()
  function orbit(azimuth,polar,scale=1) {
    offset.copy(camera.position).sub(controls.target)
    spherical.setFromVector3(offset)
    spherical.theta+=azimuth
    spherical.phi=T.MathUtils.clamp(spherical.phi+polar,controls.minPolarAngle,controls.maxPolarAngle)
    spherical.radius=T.MathUtils.clamp(spherical.radius*scale,controls.minDistance,controls.maxDistance)
    offset.setFromSpherical(spherical)
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }
  function act(type) {
    if(type==='photo'){onPick({type:'photo',id:null});return}
    tree.root.updateWorldMatrix(true,true)
    const hit=tree.sample(type,camera)
    if(hit)respond(hit)
    else onPick({type:'none'})
  }
  const keys={ArrowLeft:()=>orbit(-.18,0),ArrowRight:()=>orbit(.18,0),ArrowUp:()=>orbit(0,-.1),ArrowDown:()=>orbit(0,.1),
    '+':()=>orbit(0,0,.88),'=':()=>orbit(0,0,.88),'-':()=>orbit(0,0,1.14),_:()=>orbit(0,0,1.14),
    s:()=>act('star'),g:()=>act('gift'),o:()=>act('ornament'),p:()=>act('photo')}
  const keydown=event=>{
    if(event.metaKey||event.ctrlKey||event.altKey)return
    if(event.key===' '){event.preventDefault();keyBurst=true;return}
    const handler=keys[event.key.length===1?event.key.toLowerCase():event.key]
    if(!handler)return
    event.preventDefault()
    if(event.repeat && /^[sgop]$/i.test(event.key))return
    handler()
  }
  const keyup=event=>{ if(event.key===' ')keyBurst=false }
  surface.addEventListener('pointermove',move)
  surface.addEventListener('pointerleave',leave)
  surface.addEventListener('pointerdown',down)
  surface.addEventListener('keydown',keydown)
  surface.addEventListener('keyup',keyup)
  surface.addEventListener('blur',()=>{keyBurst=false})
  window.addEventListener('pointerup',up)
  window.addEventListener('pointercancel',up)
  window.addEventListener('blur',blur)
  function resize() {
    const w=element.clientWidth,h=element.clientHeight
    if(!w||!h)return
    const mobile=w<760, ratio=w/h
    burstWidth=T.MathUtils.clamp(ratio*.81,.43,1)
    pixels=Math.min(lite?1:pixelCap,window.devicePixelRatio||1)
    renderer.setPixelRatio(pixels)
    renderer.setSize(w,h,false)
    if(composer){composer.setPixelRatio(pixels);composer.setSize(w,h)}
    sky.resize(w,h)
    camera.aspect=ratio
    scene.fog.near=mobile?45:37
    if(!initialPosition) {
      camera.position.set(0,3.45,mobile?Math.min(44,Math.max(40,19.7/ratio)):29.5)
      camera.lookAt(controls.target)
      initialPosition=true
    }
    camera.setViewOffset(w,h,mobile?0:-w*.083,mobile?h*.095:-h*.005,w,h)
    camera.updateProjectionMatrix()
    controls.update()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(element)
  resize()

  // Watch real frame times for a few seconds at a time; when the device can't
  // keep up, lower resolution first, then shed the costlier layers.
  function adapt(now) {
    if(degrade>=3)return
    if(!perfStart){perfStart=now+2500;return}
    if(now<perfStart)return
    perfFrames++
    if(now-perfStart<2000)return
    const average=(now-perfStart)/perfFrames
    perfStart=now; perfFrames=0
    if(average<24)return
    degrade++
    if(degrade===1){pixelCap=Math.max(1,pixelCap-.25);resize()}
    else if(degrade===2){fx.degrade(1);pixelCap=1;resize()}
    else fx.degrade(2)
  }
  function tick(now) {
    if(disposed)return
    frameId=requestAnimationFrame(tick)
    if(document.hidden){prev=null; perfStart=perfFrames=0; return}
    const dt=prev===null?1/60:Math.min(.14,Math.max(0,(now-prev)/1000))
    prev=now
    if(!reduce)time+=dt
    controls.update()
    const current=hand.current
    const control=current.present && !mouse.pinch
      ? {x:current.x*2-1,y:1-current.y*2,active:current.gesture!=='fist',pinch:current.gesture==='pinch',hand:true}
      : mouse
    const handBurst=current.present && (current.gesture==='pinch'||current.gesture==='open')
    const burst=mouse.pinch || handBurst || keyBurst
    manual=fit(manual,burst?1:0,burst?7.6:5.9,dt)
    if(burst && manual>.999)manual=1
    if(!burst && manual<.0007)manual=0
    floating=fit(floating,mode==='float'?1:0,2.8,dt)
    level=reduce?0:fit(level,audio.current,6,dt)
    // Music swell: how far the level jumps above its slow average. It brightens
    // the lights themselves; raising global bloom would veil the whole scene.
    slowLevel=fit(slowLevel,level,.8,dt)
    swell=fit(swell,Math.max(0,level-slowLevel)*3.2*amounts.musicGlow,9,dt)
    // Compute the camera-facing photo pose in the same transform we render.
    if(!reduce && floating<.05)tree.root.rotation.y+=dt*.12
    const hovered=gallery.frame(camera,control,time,dt,tree.root.rotation.y)
    const show=gallery.presentation()
    const {count,total,returned,elapsed}=show
    const {stage:nextStage,background}=stageAt(albumReady?show:null)
    if(stage!==nextStage){stage=nextStage;onStage(stage)}
    sky.uniforms.reveal.value=background
    warmth.frame({time,background})
    field.group.visible=background>0
    snow.frame(time,pixels,background)
    field.glowMaterial.opacity=background
    const intensity=burstFrame(count,total,elapsed,manual)
    tree.frame({time,dt,...intensity,burstWidth,floating,audio:Math.min(1.2,level+swell*.4),pixels,reduce})
    sky.uniforms.time.value=time
    field.ringMaterial.opacity=background*(.18+Math.sin(time*.35)*.03)
    if(bloom)bloom.strength=bloomBase+tree.starGlow*.08
    rim.intensity=.77*(1+.22*Math.sin(time*.17))
    fx.frame({time,pixels,dissolve:tree.dissolve,floating,starBoost:tree.starGlow*1.4+Math.min(.6,swell)})
    adapt(now)
    // Hover halo on ornaments, gifts and the star, so it's clear they can be clicked.
    if(!hovered && !burst && control.active && (pointerMoved || control.hand)){
      tree.root.updateWorldMatrix(true,true)
      ray.setFromCamera(ndc.set(control.x,control.y),camera)
      hoverTarget=tree.pick(ray,camera)
      effects.hover(hoverTarget?local(hoverTarget.point):null,hoverTarget?.type==='star'?3.2:Math.min(2.4,.9+(hoverTarget?.size??0)*2.2),hoverTarget?.color)
      pointerMoved=false
    } else if(hovered || burst || !control.active){hoverTarget=null;effects.hover(null)}
    effects.frame(dt,pixels)
    const next=burst || (returned && intensity.spread>0)?'burst':hovered?'hover':'idle'
    if(next!==status){status=next;onStatus(next)}
    const cursor=burst?'grabbing':hovered||hoverTarget?'pointer':'grab'
    if(surface.style.cursor!==cursor)surface.style.cursor=cursor
    if(composer)composer.render(dt)
    else {worldPass.renderToScreen=true;worldPass.render(renderer,null,null)}
  }
  frameId=requestAnimationFrame(tick)
  return {
    config: tree.update,
    photos(items){gallery.update(items);albumReady=true},
    get stage(){return stage},
    focusPhoto: gallery.focus,
    quality: () => ({tier,degrade,pixels}),
    // Test hook (?test): where on screen a kind of object currently is.
    locate(type) {
      tree.root.updateWorldMatrix(true,true)
      let point=null
      if(type==='photo'){
        // Choose the frame nearest the camera.
        let best=Infinity
        for(const id of gallery.ids()){
          const p=gallery.position(id,new T.Vector3())
          const d=p.distanceTo(camera.position)
          if(d<best){best=d;point=p}
        }
      } else point=tree.sample(type,camera)?.point??null
      if(!point)return null
      const rect=surface.getBoundingClientRect()
      const v=point.clone().project(camera)
      return {x:rect.left+(v.x+1)/2*rect.width,y:rect.top+(1-v.y)/2*rect.height}
    },
    setMode(next){ mode=next },
    dispose(){
      disposed=true
      cancelAnimationFrame(frameId)
      observer.disconnect()
      controls.dispose()
      warmth.dispose()
      cancelPress()
      surface.removeEventListener('pointermove',move)
      surface.removeEventListener('keydown',keydown)
      surface.removeEventListener('keyup',keyup)
      surface.removeEventListener('pointerleave',leave)
      surface.removeEventListener('pointerdown',down)
      window.removeEventListener('pointerup',up)
      window.removeEventListener('pointercancel',up)
      window.removeEventListener('blur',blur)
      gallery.dispose()
      effects.dispose()
      fx.dispose()
      sky.dispose()
      environment.dispose()
      scene.traverse(object=>{
        object.geometry?.dispose()
        object.material?.map?.dispose()
        object.material?.dispose()
      })
      bloom?.dispose()
      output?.dispose()
      composer?.dispose()
      renderer.dispose()
      surface.remove()
    },
  }
}
