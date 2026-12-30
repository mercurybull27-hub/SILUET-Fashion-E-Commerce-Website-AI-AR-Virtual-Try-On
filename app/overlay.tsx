'use client'
import {useEffect,useRef,useState,type RefObject} from 'react'

import {clamp,cover,mirror,fitPose,manualFit} from './fit/pose.mjs'
import {productSource,recoverImage} from './product-image'
import {renderer,texture} from './fit/blend.mjs'
type State='loading'|'lost'|'locked'|'error'
type Matte={width:number,height:number,bytes:Uint8ClampedArray}

export default function Overlay({video,id}:{video:RefObject<HTMLVideoElement|null>,id:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [expanded,expand]=useState(false)
  const [manual,setManual]=useState(false)
  const [retry,restart]=useState(0)
  const [state,setState]=useState<State>('loading')
  const [zoom,setZoom]=useState(1)
  const [angle,rotate]=useState(0)
  const offset=useRef({x:.5,y:.36})
  const drag=useRef<{x:number,y:number}|null>(null)
  const current=useRef<ReturnType<typeof fitPose>|null>(null)
  const anchor=useRef<ReturnType<typeof fitPose>|null>(null)
  function enterManual(){
    if(manual)return
    const f=anchor.current=current.current
    offset.current=f?{x:f.center.x/f.w,y:f.center.y/f.h}:{x:.5,y:.36}
    setManual(true)
  }
  const matte=useRef<Matte|null>(null)
  const frame=useRef<ReturnType<typeof renderer>|null>(null)
  const [x,setX]=useState(0),[y,setY]=useState(0)
  function reset(){
    anchor.current=manual?current.current:null
    const f=anchor.current
    offset.current=f?{x:f.center.x/f.w,y:f.center.y/f.h}:{x:.5,y:.36}
    setX(0);setY(0);rotate(0);setZoom(1);paint.current()
  }
  const photo=useRef<HTMLCanvasElement|null>(null)
  const [missing,setMissing]=useState(false)
  const paint=useRef(()=>{})
  useEffect(()=>{
    const image=new Image()
    photo.current=null;setMissing(false)
    image.onload=()=>{photo.current=texture(image);paint.current()}
    image.onerror=()=>{if(!recoverImage(image,id))setMissing(true)}
    image.src=productSource(id)
    return ()=>{image.onload=image.onerror=null}
  },[id])
  useEffect(()=>{
    const c=canvas.current!
    const draw=frame.current??=renderer(c)
    function render(){
      // Manual freezes the initial drape. Only the foreground cutout stays live.
      const w=c.clientWidth,h=c.clientHeight,o=offset.current
      const a=anchor.current
      const frozen=manual&&a&&a.w===w&&a.h===h?a:null
      const fit=manual?(frozen??manualFit(w,h,o.x,o.y)):current.current
      const dx=frozen?o.x*w-frozen.center.x:0,dy=frozen?o.y*h-frozen.center.y:0
      if(video.current)draw(video.current,photo.current,fit,id,{zoom,angle,x:x+dx,y:y+dy},matte.current,current.current)
    }
    paint.current=render
    const observer=new ResizeObserver(render)
    observer.observe(c);render()
    return ()=>observer.disconnect()
  },[manual,id,zoom,angle,x,y,video])
  useEffect(()=>{
    const v=video.current!, c=canvas.current!
    let resolution=512,disposed=false,worker:Worker|undefined,timer:number,watch:number,last=0,lastFrame=-1
    const sample=document.createElement('canvas')
    const context=sample.getContext('2d',{alpha:false})
    current.current=null;matte.current=null;paint.current();setState('loading')
    function close(){
      disposed=true;clearTimeout(timer);clearTimeout(watch);worker?.terminate()
    }
    function fallback(){
      if(disposed)return
      close();current.current=null;matte.current=null;setState('error');setManual(true);paint.current()
    }
    function schedule(delay=45){timer=window.setTimeout(sampleFrame,delay)}
    async function sampleFrame(){
      if(disposed)return
      if(document.hidden||!context||!v.videoWidth||v.readyState<2||v.currentTime===lastFrame){schedule();return}
      try{
        lastFrame=v.currentTime
        const scale=Math.min(1,resolution/Math.max(v.videoWidth,v.videoHeight))
        const width=Math.round(v.videoWidth*scale),height=Math.round(v.videoHeight*scale)
        if(sample.width!==width||sample.height!==height){sample.width=width;sample.height=height}
        context.drawImage(v,0,0,width,height)
        const frame=await createImageBitmap(sample)
        if(disposed){frame.close();return}
        watch=window.setTimeout(fallback,15000)
        worker!.postMessage({frame,time:performance.now()},[frame])
      }catch{fallback()}
    }
    try{
      worker=new Worker('/pose/track.js')
      watch=window.setTimeout(fallback,30000)
      worker.onerror=fallback
      worker.onmessage=({data})=>{
        if(disposed)return
        clearTimeout(watch)
        if(data.failed){fallback();return}
        if(data.ready){sampleFrame();return}
        if(data.cost>100)resolution=384
        else if(data.cost<42)resolution=512
        const now=performance.now()
        const w=c.clientWidth,h=c.clientHeight
        const crop=cover(v.videoWidth,v.videoHeight,w,h)
        const target=fitPose(data.points.map(p=>mirror(p,crop)),w,h,current.current,now)
        if(target){
          last=now;current.current=target;matte.current=data.matte
          setState('locked')
        }else if(now-last>350||!current.current){
          current.current=null;matte.current=null;setState('lost')
        }
        paint.current()
        // Account for inference time instead of queueing stale frames.
        schedule(clamp(68-data.cost,10,65))
      }
    }catch{fallback()}
    return close
  },[retry,video])
  const label=manual?'Manual':state==='locked'?'AI · Pose terdeteksi':state==='loading'?'Memuat AI lokal…':'Pose belum terlihat'
  return <>
    <canvas ref={canvas} className={'outfit'+(manual?' adjust':'')} aria-label="Lapisan pakaian AR"
      onPointerDown={e=>{
        if(!manual)return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX,y:e.clientY}
      }}
      onPointerMove={e=>{
        if(!manual||!drag.current)return
        const o=offset.current
        o.x=clamp(o.x+(e.clientX-drag.current.x)/e.currentTarget.clientWidth,0,1)
        o.y=clamp(o.y+(e.clientY-drag.current.y)/e.currentTarget.clientHeight,0,1)
        drag.current={x:e.clientX,y:e.clientY};paint.current()
      }}
      onLostPointerCapture={()=>{drag.current=null}}/>
    <div className="arPanel">
      <div className="arTabs">
        <button aria-pressed={!manual} onClick={()=>{if(state==='error')restart(n=>n+1);setManual(false)}}>AI Pose</button>
        <button aria-pressed={manual} onClick={enterManual}>Manual</button>
      </div>
      <p role="status"><b>{label}</b> · {missing?'Gambar gagal dimuat. Pilih produk lain.':manual?(state==='error'?'AI tidak tersedia. Geser baju dengan jari.':state==='locked'?'Geser baju. Wajah dan tangan tetap dilacak.':'Letakkan kerah di bawah dagu. Pelacakan belum aktif.'):state==='locked'?(current.current?.hips?'Ikuti gerakan perlahan.':'Pinggul belum terlihat. Mundur sedikit.'):state==='loading'?'Pilih Manual untuk langsung mencoba.':'Mundur sampai bahu dan pinggul terlihat, atau pilih Manual.'}</p>
      <label>Skala<input type="range" min="50" max="170" value={Math.round(zoom*100)} onChange={e=>setZoom(+e.target.value/100)}/>{Math.round(zoom*100)}%</label>
      <div className="fine">
        <button className="adjustToggle" aria-expanded={expanded} aria-controls="fine-tuning" onClick={()=>expand(!expanded)}>{expanded?'Tutup pengaturan':'Sesuaikan posisi'}</button>
        <button className="reset" onClick={reset}>Reset</button>
      </div>
      <div id="fine-tuning" hidden={!expanded}>
        <label>Geser X<input type="range" min="-60" max="60" value={x} onChange={e=>setX(+e.target.value)}/>{x}px</label>
        <label>Geser Y<input type="range" min="-60" max="60" value={y} onChange={e=>setY(+e.target.value)}/>{y}px</label>
        <label>Sudut<input type="range" min="-40" max="40" value={angle} onChange={e=>rotate(+e.target.value)}/>{angle}°</label>
      </div>
    </div>
  </>
}
