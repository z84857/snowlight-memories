import { useEffect, useRef, useState } from 'react'

export const defaultTrack='https://nobody-r.github.io/christmas-tree/audio/christmas-by-ikson.mp3'
const fallbackTrack=import.meta.env.BASE_URL+'audio/silent-night-music-box.mp3'
const stockPlaylist=[{id:'ikson',title:'Christmas by Ikson',src:defaultTrack}]

// Plays the soundtrack (the owner's tracks from public/my-music, or the stock
// track) and feeds an analyser that drives the lights.
export function useSound(level) {
  const element=useRef(null), graph=useRef(null), requested=useRef(true), revision=useRef(0)
  const list=useRef([]), index=useRef(0)
  const [playing,setPlaying]=useState(false)
  const [blocked,setBlocked]=useState(false)
  const [title,setTitle]=useState('')
  const [failed,setFailed]=useState(false)
  const [count,setCount]=useState(0)

  function connect() {
    const AudioContext=window.AudioContext||window.webkitAudioContext
    if(!AudioContext)return
    if(!graph.current) {
      const context=new AudioContext()
      const source=context.createMediaElementSource(element.current)
      const analyser=context.createAnalyser()
      analyser.fftSize=256
      analyser.smoothingTimeConstant=.79
      source.connect(analyser)
      analyser.connect(context.destination)
      graph.current={context,analyser,values:new Uint8Array(analyser.frequencyBinCount)}
    }
    const context=graph.current.context
    if(context.state==='suspended')context.resume().catch(()=>{})
  }
  async function play(interaction=false) {
    const audio=element.current
    if(!audio || !audio.getAttribute('src'))return
    const id=++revision.current
    requested.current=true
    if(interaction){try{connect()}catch{}}
    try {
      await audio.play()
      if(id!==revision.current)return
      setBlocked(false)
      setFailed(false)
    } catch(error) {
      if(id!==revision.current)return
      setBlocked(error.name==='NotAllowedError')
      setFailed(error.name==='NotSupportedError')
    }
  }
  function pause() {
    revision.current++
    requested.current=false
    element.current?.pause()
    setBlocked(false)
  }
  function unlock() {
    if(!requested.current || !element.current)return
    if(element.current.paused)play(true)
    else {try{connect()}catch{}}
  }
  function load(src,name,loop) {
    const audio=element.current
    if(!audio)return
    audio.loop=loop
    audio.src=src
    setTitle(name)
    setFailed(false)
  }
  function playIndex(next,interaction=false) {
    const tracks=list.current
    if(!tracks.length)return
    index.current=(next+tracks.length)%tracks.length
    const track=tracks[index.current]
    load(track.src,track.title,tracks.length===1)
    if(requested.current)play(interaction)
  }
  function setPlaylist(tracks) {
    list.current=tracks?.length?tracks:stockPlaylist
    setCount(list.current.length)
    playIndex(0)
  }

  useEffect(()=>{
    const audio=element.current
    const start=()=>setPlaying(true)
    const stop=()=>setPlaying(false)
    const ended=()=>{ if(!audio.loop)playIndex(index.current+1) }
    const error=()=>{
      if(!audio.getAttribute('src'))return
      setPlaying(false)
      if(audio.src===defaultTrack) {
        load(fallbackTrack,'Silent Night · Music Box',true)
        if(requested.current)play()
      } else if(list.current.length>1) {
        // Skip a track the browser cannot play; give up after a full lap.
        const failedTrack=list.current.splice(index.current,1)
        setCount(list.current.length)
        if(failedTrack.length)playIndex(index.current)
      } else setFailed(true)
    }
    audio.addEventListener('playing',start)
    audio.addEventListener('pause',stop)
    audio.addEventListener('ended',ended)
    audio.addEventListener('error',error)
    audio.volume=.58
    let frame
    function analyse(){
      const chain=graph.current
      if(chain && !audio.paused){
        chain.analyser.getByteFrequencyData(chain.values)
        let sum=0
        for(let i=1;i<chain.values.length;i++)sum+=chain.values[i]
        level.current=Math.min(1,sum/((chain.values.length-1)*72))
      }else level.current=0
      frame=requestAnimationFrame(analyse)
    }
    frame=requestAnimationFrame(analyse)
    return ()=>{
      revision.current++
      audio.pause()
      audio.removeEventListener('playing',start)
      audio.removeEventListener('pause',stop)
      audio.removeEventListener('ended',ended)
      audio.removeEventListener('error',error)
      cancelAnimationFrame(frame)
      graph.current?.context.close().catch(()=>{})
    }
  },[level])

  return {
    element,playing,blocked,title,failed,unlock,setPlaylist,
    canSkip:count>1,
    next:()=>playIndex(index.current+1,true),
    toggle:()=>playing?pause():play(true),
  }
}
