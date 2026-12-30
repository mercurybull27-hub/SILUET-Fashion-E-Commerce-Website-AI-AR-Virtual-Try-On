'use client'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'

// Fit elliptical horizontal sections to the product's alpha mask. Each row
// has a torso, two independently rounded sleeves, or a thin hanger.
function sections(p:Uint8ClampedArray){
 const rows:number[][]=[]
 for(let y=0;y<512;y++){
  const solid=(x:number)=>p[(y*512+x)*4+3]>90
  function tube(lo:number,hi:number,part:number){
   while(lo<=hi&&!solid(lo))lo++
   while(hi>=lo&&!solid(hi))hi--
   if(hi<lo)return
   const mid=(lo+hi)/2, w=(hi-lo+1)/2
   const swell=Math.min(1,Math.max(0,(y-65)/85))
   const depth=y<48?2:part?Math.min(57,w*1.27):Math.min(w*.72,30+54*swell+3*Math.sin(y*.045))
   rows.push([y,mid,w,depth,part])
  }
  if(y<125)tube(0,511,0)
  else {
   const split=Math.round(143-14*Math.min(1,(y-125)/144)+9*Math.max(0,(y-360)/140))
   tube(0,split-1,1)
   tube(split,511-split,0)
   tube(512-split,511,1)
  }
 }
 return rows
}

// Orthographic ray/ellipse intersections. Resolve overlapping sleeves by depth.
// Back fabric is estimated from uninterrupted strips off the centre seam.
function renderer(canvas:HTMLCanvasElement,img:HTMLImageElement,hood:boolean){
 const ctx=canvas.getContext('2d')!
 ctx.drawImage(img,0,0,512,512)
 const p=ctx.getImageData(0,0,512,512).data,rows=sections(p)
 const frame=ctx.createImageData(512,512),out=frame.data,z=new Float32Array(512*512)
 return (angle:number)=>{
  const s=Math.sin(angle),c=Math.cos(angle)
  out.fill(0);z.fill(-Infinity)
  for(const [y,mid,w,d,arm] of rows){
   const origin=256+(mid-256)*c
   const radius=Math.hypot(w*c,d*s),base=-(mid-256)*s
   for(let x=Math.max(0,Math.ceil(origin-radius));x<=Math.min(511,origin+radius);x++){
    const u=(x-origin)/radius,v=Math.sqrt(Math.max(0,1-u*u))
    const a=(w*c*u-d*s*v)/radius,b=(d*s*u+w*c*v)/radius
    const depth=base+(-w*a*s+d*b*c),index=y*512+x
    if(depth<=z[index])continue
    // Sample just inside the cutout to keep the transparent fringe off the sides.
    let tx=mid+a*Math.max(0,w-(y>95?Math.min(4,w*.2):.5))
    let ty=y,shade=1
    if(b<0&&!arm&&y>110&&w>62){
     const t=Math.abs(a)
     tx=mid+w*(t<.72?.24+Math.abs(t-.36)*1.25:t*.95)
     if(hood&&y>272&&y<415){
      ty=270-Math.round(80*Math.sin((y-272)*Math.PI/143))
      shade=.95+.04*Math.cos(y*.06+a)
     }
    }
    if(hood&&b<0&&!arm&&y>51&&y<246){
     const rim=201-84*a*a
     if(y<rim&&Math.abs(a)<.84){
      ty=154+Math.round((y-51)*.68)
      tx=320+Math.abs(a)*32
      shade=.91+.09*Math.cos(14*a+y*.023)+.1*Math.sin((y-rim)*.07)
     }else if(y>=rim)shade*=1-.38*Math.exp(-(y-rim)/13)
    }
    const src=(ty*512+Math.round(tx))*4
    if(!p[src+3])continue
    z[index]=depth
    const nx=a*c/w+b*s/d,nz=b*c/d-a*s/w
    const light=.73+.32*Math.max(0,(nz-.42*nx)/Math.hypot(nx,nz))
    const dst=index*4
    for(let k=0;k<3;k++)out[dst+k]=p[src+k]*light*shade
    out[dst+3]=(y>95?255:p[src+3])*Math.min(1,radius-Math.abs(x-origin)+.5)
   }
  }
  ctx.putImageData(frame,0,0)
 }
}

export default function Spin({asset,name}:{asset:number,name:string}){
 const canvas=useRef<HTMLCanvasElement>(null),angle=useRef(0),last=useRef<number|null>(null)
 const [play,setPlay]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [status,setStatus]=useState('Memuat…')
 const draw=useRef<((angle:number)=>void)|null>(null)
 function turn(delta:number){angle.current+=delta;draw.current?.(angle.current)}
 useEffect(()=>{
  const img=new Image()
  img.onload=()=>{draw.current=renderer(canvas.current!,img,asset===2||asset===8);turn(0);setStatus('')}
  img.onerror=()=>setStatus('Gambar gagal dimuat. Pilih tab Produk.')
  img.src='/'+asset+'.webp'
  return ()=>{img.onload=img.onerror=null;draw.current=null}
 },[asset])
 useEffect(()=>{
  if(!play||status)return
  let id=0,start=performance.now()
  function tick(now:number){
   if(now-start>=40){turn(Math.min(100,now-start)*Math.PI/6000);start=now}
   id=requestAnimationFrame(tick)
  }
  id=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(id)
 },[play,status])
 return <div className="turntable">
  <canvas width={512} height={512} ref={canvas} tabIndex={0} aria-label={name+' 360°. Geser atau gunakan panah kiri dan kanan.'}
   onPointerDown={e=>{if(!e.isPrimary)return;e.currentTarget.setPointerCapture(e.pointerId);last.current=e.clientX;setPlay(false)}}
   onPointerMove={e=>{if(last.current===null||!e.isPrimary)return;turn((e.clientX-last.current)*Math.PI*2/e.currentTarget.clientWidth);last.current=e.clientX}}
   onLostPointerCapture={()=>last.current=null}
   onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();setPlay(false);turn(e.key==='ArrowLeft'?-.3:.3)}}}/>
  <span>{status||'Simulasi 3D · Geser untuk memutar'}</span>
  <button aria-label={play?'Jeda putaran':'Putar otomatis'} onClick={()=>setPlay(!play)}>{play?<Pause/>:<Play/>}</button>
 </div>
}
