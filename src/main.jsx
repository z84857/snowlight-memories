import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Aperture, ChevronLeft, ChevronRight, CircleHelp, Gift, Hand, Images, Keyboard,
  Mouse, MousePointerClick, Music2, Pause, SkipForward, Sparkles, Star, X,
} from 'lucide-react'
import { defaultPhotos } from './data'
import { loadAlbum, siteConfig } from './media'
import { orderedPhotos } from './orderedPhotos.js'
import { useSound } from './sound'
import { HandController } from './hand'
import { Intro } from './intro'
import './styles.css'

// An optional editor snapshot affects only the site, including the viewer and 3D gallery.
const snapshots = import.meta.glob('./albumOrder.json', { eager: true, import: 'default' })
const albumOrder = snapshots['./albumOrder.json']

const lite=new URLSearchParams(location.search).has('lite')
const c=siteConfig.colors
// The tree's own setting names, filled from src/site.config.js.
const treeSettings={
  particles:lite?Math.min(1500,siteConfig.particles):siteConfig.particles,
  boxes:lite?Math.min(80,siteConfig.gifts):siteConfig.gifts,
  bells:lite?Math.min(80,siteConfig.ornaments):siteConfig.ornaments,
  primary:c.sparkle,accent:c.accent,box1:c.giftWrap,box2:c.giftWrapAlt,bellColor:c.ornament,
}
const emptyHand={x:.5,y:.5,present:false,gesture:'idle'}
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const giftNotes=[
  'Inside: a mug of hot cocoa, still warm.',
  'Inside: one very fluffy pair of socks.',
  'Inside: a jar of gingerbread cookies.',
  'Inside: a snow globe of this very tree.',
  'Inside: a long, lazy winter morning.',
  'Inside: a little more starlight.',
  'Inside: a hug, wrapped twice.',
  'Inside: a ticket for one snowball fight.',
]
let sceneModule
const loadScene=()=>sceneModule??=import('./scene')

function useModal(ref,onClose) {
  useEffect(()=>{
    const dialog=ref.current
    const opener=document.activeElement
    if(!dialog.open)dialog.showModal()
    return ()=>{
      if(dialog.open)dialog.close()
      if(opener?.isConnected)opener.focus?.({preventScroll:true})
    }
  },[])
  return {
    onCancel:event=>{event.preventDefault();onClose()},
  }
}

const titles={gallery:'Photo album',help:'How to play'}
function Panel({kind,close,children}) {
  const ref=useRef(null)
  const modal=useModal(ref,close)
  return <dialog className="panel" ref={ref} aria-labelledby="panel-title" {...modal}
    onClick={event=>{if(event.target===event.currentTarget)close()}}>
    <div className="panel-inner">
      <header className="panel-heading">
        <h2 id="panel-title">{titles[kind]}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={close}><X size={19}/></button>
      </header>
      <div className="panel-content">{children}</div>
    </div>
  </dialog>
}

function Gallery({items,open}) {
  return <div className="gallery-panel">
    <p>{items.length===1?'One photo':`${items.length} photos`} hang around the tree. Choose one to see it up close.</p>
    <ul className="gallery-grid">
      {items.map((item,index)=><li key={item.id}>
        <button type="button" className="gallery-tile" onClick={()=>open(index)} aria-label={'Open '+(item.caption?.title||item.name)}>
          <img src={item.thumb || item.url} alt="" loading="lazy" draggable="false"/>
          {item.caption?.title&&<span className="gallery-caption">{item.caption.title}</span>}
        </button>
      </li>)}
    </ul>
    {!items.length&&<p className="gallery-empty">The album is empty.</p>}
  </div>
}

function PhotoViewer({photos,index,setIndex,onClose}) {
  const ref=useRef(null), swipe=useRef(null)
  const modal=useModal(ref,onClose)
  const count=photos.length
  const photo=photos[index]
  const go=step=>setIndex((index+step+count)%count)
  useEffect(()=>{
    for(const step of [1,-1]){const image=new Image();image.src=photos[(index+step+count)%count].url}
  },[index,photos])
  if(!photo)return null
  const title=photo.caption?.title, text=photo.caption?.text
  return <dialog className="viewer" ref={ref} aria-label="Photo viewer" aria-describedby="viewer-caption" {...modal}
    onKeyDown={event=>{
      if(event.key==='ArrowRight'){event.preventDefault();go(1)}
      else if(event.key==='ArrowLeft'){event.preventDefault();go(-1)}
      else if(event.key==='Home'){event.preventDefault();setIndex(0)}
      else if(event.key==='End'){event.preventDefault();setIndex(count-1)}
    }}>
    <div className="viewer-inner">
      <header className="viewer-top">
        <span className="viewer-count" aria-live="polite">{index+1} / {count}</span>
        <button type="button" className="icon-button" aria-label="Close photo" onClick={onClose} autoFocus><X size={20}/></button>
      </header>
      <div className="viewer-stage"
        onClick={event=>{if(event.target===event.currentTarget)onClose()}}
        onPointerDown={event=>{swipe.current={x:event.clientX,y:event.clientY,id:event.pointerId}}}
        onPointerUp={event=>{
          const start=swipe.current
          swipe.current=null
          if(!start||start.id!==event.pointerId)return
          const dx=event.clientX-start.x, dy=event.clientY-start.y
          if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.2 && count>1)go(dx<0?1:-1)
          else if(dy>90 && Math.abs(dy)>Math.abs(dx)*1.5)onClose()
        }}
        onPointerCancel={()=>{swipe.current=null}}>
        <img key={photo.id} className={reducedMotion()?'':'viewer-enter'} src={photo.url} alt={title||photo.name} draggable="false"/>
      </div>
      <div className="viewer-caption" id="viewer-caption">
        {title&&<h2>{title}</h2>}
        {text&&<p>{text}</p>}
      </div>
      {count>1&&<>
        <button type="button" className="viewer-nav viewer-prev" aria-label="Previous photo" onClick={()=>go(-1)}><ChevronLeft size={26}/></button>
        <button type="button" className="viewer-nav viewer-next" aria-label="Next photo" onClick={()=>go(1)}><ChevronRight size={26}/></button>
      </>}
    </div>
  </dialog>
}

function Help() {
  return <div className="help-list">
    <p><Mouse size={19}/><span><strong>Look around</strong>Drag to rotate the tree. Scroll or pinch to zoom.</span></p>
    <p><MousePointerClick size={19}/><span><strong>Touch everything</strong>Click the star to make it blaze, ring an ornament, or open a gift. Tap the snow for a little shimmer.</span></p>
    <p><Images size={19}/><span><strong>Photos</strong>Point at a frame to bring it closer. Click it to open the large viewer, then swipe or use the arrow keys.</span></p>
    <p><Sparkles size={19}/><span><strong>Starburst</strong>Press and hold anywhere to scatter the tree into starlight. Let go to bring it back.</span></p>
    <p><Hand size={19}/><span><strong>Hand gestures</strong>Turn on the camera, move your index finger to steer, pinch to grab a photo, open your palm to burst. Video stays on your device.</span></p>
    <p><Keyboard size={19}/><span><strong>Keyboard</strong>Tab to the scene, then: arrow keys rotate, + and − zoom, S star, G gift, O ornament, P photos, hold Space to burst.</span></p>
  </div>
}

function App() {
  const [intro,setIntro]=useState(true)
  const [revealing,setRevealing]=useState(false)
  const [panel,setPanel]=useState(null)
  const [tracking,setTracking]=useState(false)
  const [cameraStatus,setCameraStatus]=useState('off')
  const [status,setStatus]=useState('idle')
  // The scene's stage (src/stage.js): 'dark' through the photo presentation, then 'reveal' and 'done'.
  const [stage,setStage]=useState('dark')
  const [error,setError]=useState(false)
  const [photos,setPhotos]=useState([])
  const [albumReady,setAlbumReady]=useState(false)
  const [viewer,setViewer]=useState(null)
  const [toast,setToast]=useState(null)
  const [announcement,setAnnouncement]=useState('')
  const view=useRef(null), world=useRef(null), hand=useRef(emptyHand), audio=useRef(0), toastTimer=useRef(0)
  const sound=useSound(audio)
  const latest=useRef(null)
  latest.current={photos,albumReady,setViewer}

  useEffect(()=>{loadScene().catch(()=>{})},[])
  useEffect(()=>{
    let cancelled=false
    loadAlbum().then(album=>{
      if(cancelled)return
      setPhotos(album.photos.length?orderedPhotos(album.photos,albumOrder):defaultPhotos())
      setAlbumReady(true)
      sound.setPlaylist(album.music)
    })
    return ()=>{cancelled=true}
  },[])

  function showToast(text,icon) {
    clearTimeout(toastTimer.current)
    setToast({text,icon,key:Date.now()})
    toastTimer.current=setTimeout(()=>setToast(null),3200)
  }
  function onPick(event) {
    const {photos:list,setViewer:open}=latest.current
    if(event.type==='photo'){
      const index=event.id?list.findIndex(photo=>photo.id===event.id):0
      if(list.length)open(Math.max(0,index))
    } else if(event.type==='gift'){
      const note=giftNotes[Math.floor(Math.random()*giftNotes.length)]
      showToast(note,'gift')
      setAnnouncement('You opened a gift. '+note)
    } else if(event.type==='star'){
      setAnnouncement('The star blazes brighter.')
    } else if(event.type==='ornament'){
      setAnnouncement('The ornament rings and sparkles.')
    } else if(event.type==='none'){
      setAnnouncement('Nothing to reach from this side. Try rotating the tree.')
    }
  }

  useEffect(()=>{
    if(!revealing)return
    let cancelled=false
    loadScene().then(({createWorld})=>{
      if(cancelled)return
      world.current=createWorld(view.current,{lite,config:treeSettings,effects:siteConfig.effects,hand,audio,onStatus:setStatus,onStage:setStage,onPick})
      // The scene stays dark until it knows the real album, so an empty placeholder list never counts as presented.
      if(latest.current.albumReady)world.current.photos(latest.current.photos)
      world.current.setMode(siteConfig.mode)
      if(new URLSearchParams(location.search).has('test'))window.__aurora=world.current
    }).catch(error=>{
      if(cancelled)return
      console.error(error)
      setError(true)
    })
    return ()=>{cancelled=true;world.current?.dispose();world.current=null}
  },[revealing])
  useEffect(()=>{if(albumReady)world.current?.photos(photos)},[photos,albumReady])
  useEffect(()=>()=>clearTimeout(toastTimer.current),[])

  function toggleHand() {
    setCameraStatus(tracking?'off':'loading')
    setTracking(!tracking)
  }
  const gestureLabel={idle:'Calm',burst:'Starburst',hover:'Viewing'}[status]
  const {name,greeting}=siteConfig
  // Keep the screen clear until the album has been presented and the night has come back.
  const chrome=stage==='done'||error
  const hide=!chrome
  return <div className="app" data-lite={lite} data-chrome={chrome?'shown':'hidden'} onPointerDownCapture={event=>{
    if(!event.target.closest('[data-sound-toggle]'))sound.unlock()
  }}>
    <audio ref={sound.element} crossOrigin="anonymous" preload="auto"/>
    <div className="world" ref={view}/>
    {revealing&&<>
      <div className="scene-shade" aria-hidden="true"/>
      <header className="topbar" inert={hide}>
        <div className="header-actions">
          <div className="status" data-active={status!=='idle'} aria-hidden="true">
            <span className="status-dot"/><span>{siteConfig.mode==='tree'?'Tree':'Starfield'}</span><i/><span>{gestureLabel}</span>{lite&&<small>LITE</small>}
          </div>
          {sound.canSkip&&<button type="button" className="icon-button music-toggle" aria-label={'Next song'+(sound.title?`, now playing ${sound.title}`:'')}
            title="Next song" onClick={sound.next}><SkipForward size={16}/></button>}
          <button type="button" className="icon-button music-toggle" data-sound-toggle aria-label={sound.playing?'Pause music':'Play music'}
            title={(sound.playing?'Pause':'Play')+(sound.title?` · ${sound.title}`:'')} onClick={sound.toggle} aria-pressed={sound.playing}>
            {sound.playing?<Pause size={17}/>:<Music2 size={19}/>}
          </button>
        </div>
      </header>
      <main className="hero" inert={hide}>
        <div className="hero-copy">
          <h1>Merry <em>Christmas</em></h1>
          <p className={'hero-wish'+(name?' is-personal':'')}>
            {name?<><strong>{name}</strong>, {greeting}</>:greeting}
          </p>
        </div>
      </main>
      <nav className="dock" aria-label="Scene tools" inert={hide}>
        <button type="button" onClick={()=>setPanel('gallery')}><Images size={20}/><span>Album</span></button>
        <button type="button" onClick={toggleHand} aria-pressed={tracking} data-camera={cameraStatus}>
          <Hand size={20}/><span>Gestures</span>
        </button>
      </nav>
      <footer className="footer" inert={hide}>
        <div className="quick-hints">
          <span><Mouse size={15}/><span className="mouse-text">Drag to rotate · Scroll to zoom</span><span className="touch-text">Drag · Pinch to zoom</span></span>
          <i/>
          <span><Star size={15}/><span className="mouse-text">Click anything</span><span className="touch-text">Tap anything</span></span>
          <i className="hint-wide"/>
          <span className="hint-wide"><Sparkles size={15}/>Hold to burst</span>
        </div>
        <button type="button" className="help-button" onClick={()=>setPanel('help')}><CircleHelp size={17}/><span>How to play</span></button>
      </footer>
      <div className="toast-region" aria-hidden="true">
        {toast&&<div className="toast" key={toast.key}>{toast.icon==='gift'&&<Gift size={16}/>}<span>{toast.text}</span></div>}
      </div>
      <p className="sr-only" aria-live="polite">{announcement}</p>
      {tracking&&<HandController currentHand={hand} onStatus={setCameraStatus}/>}
      {error&&<div className="world-error" role="alert"><Aperture size={21}/> This device could not open the 3D scene. Check that WebGL is enabled in your browser. <a href="?lite">Try the light version</a></div>}
      {panel&&<Panel key={panel} kind={panel} close={()=>setPanel(null)}>
        {panel==='gallery'&&<Gallery items={photos} open={setViewer}/>}
        {panel==='help'&&<Help/>}
      </Panel>}
      {viewer!==null&&photos.length>0&&<PhotoViewer photos={photos} index={Math.min(viewer,photos.length-1)} setIndex={setViewer} onClose={()=>setViewer(null)}/>}
    </>}
    {intro&&<Intro name={name} message={greeting} blocked={sound.blocked} onUnlock={sound.unlock} onReveal={()=>setRevealing(true)} onFinish={()=>setIntro(false)}/>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
