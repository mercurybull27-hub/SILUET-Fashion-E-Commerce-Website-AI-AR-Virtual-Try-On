import {styleOf} from './catalog.mjs'
import {visible,clamp,lerp,distance,ema,mix,cover} from './pose.mjs'
import {cutHead} from './garment.mjs'
import {affine,buildMesh} from './mesh.mjs'

export function harmonize(rgb,last,dt){
  const [r,g,b]=rgb
  const l=.213*r+.715*g+.072*b
  const k=last?ema(dt,620):1
  const target={brightness:clamp(1+(l-132)/920,.91,1.08),contrast:clamp(1+(136-l)/2800,.97,1.035),tint:clamp((r-b)/1800,-.036,.036)}
  if(last)for(const key of Object.keys(target))target[key]=mix(last[key],target[key],k)
  return target
}
function surface(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
// UVs follow each neckline, excluding the hanger without a second cutout.
export function texture(image){
  const ctx=surface(512,512)
  ctx.drawImage(image,0,0,512,512)
  return ctx.canvas
}
function warp(ctx,img,tri,w,h){
  // Close-up video often shows only the collar and upper third of the torso.
  if(tri.every(v=>v.pt.y>h+2)||tri.every(v=>v.pt.y< -2)||
    tri.every(v=>v.pt.x> w+2)||tri.every(v=>v.pt.x< -2))return
  const dst=tri.map(p=>p.pt)
  const transform=affine(tri.map(p=>p.uv),dst)
  if(!transform)return
  ctx.save()
  ctx.beginPath()
  // Offset each edge, including the long edges of narrow collar triangles.
  // A radial expansion alone leaves thin transparent lines down the chest.
  const [a,b,c]=dst
  const sign=Math.sign((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))
  for(let i=0;i<3;i++){
    const p=dst[i],q=dst[(i+1)%3]
    const k=sign*.78/Math.max(.01,distance(p,q))
    const x=(q.y-p.y)*k,y=(p.x-q.x)*k
    ctx.lineTo(p.x+x,p.y+y);ctx.lineTo(q.x+x,q.y+y)
  }
  ctx.closePath();ctx.clip()
  ctx.transform(...transform)
  ctx.drawImage(img,0,0,1,1)
  ctx.restore()
}
function path(ctx,points){
  ctx.beginPath()
  for(const p of points)ctx.lineTo(p.x,p.y)
  ctx.closePath()
}
export function foreground(f){
  const parts=[]
  const {p,span:s}=f
  if(!p.length)return parts
  for(const i of [11,12]){
    const elbow=p[i+2],wrist=p[i+4]
    if(!visible(wrist,.55))continue
    const finger=p[i+8]
    const inFront=wrist.z<p[i].z+s*.035
    const crossing=Math.abs(wrist.x-f.center.x)<s*.58
    if(!inFront&&wrist.y>f.center.y&&crossing)continue
    if(visible(elbow)&&inFront&&crossing){
      const start=lerp(elbow,wrist,elbow.z<p[i].z?.12:.52)
      parts.push({kind:'arm',start,end:wrist,width:s*.19})
    }
    const palm=visible(finger,.45)&&distance(wrist,finger)<s*.52?lerp(wrist,finger,.59):wrist
    parts.push({kind:'hand',c:palm,rx:s*.115,ry:s*.134})
  }
  return parts
}

export function renderer(canvas){
  const ctx=canvas.getContext('2d')
  const layer=surface(1,1),mask=surface(1,1),person=surface(1,1)
  const probe=surface(8,8)
  let light=null,last=0,sideLight=0
  function sample(video,f,now){
    if(now-last<380||!video.videoWidth||video.readyState<2)return
    const crop=cover(video.videoWidth,video.videoHeight,f.w,f.h)
    const x=(1-(f.center.x-crop.x)/crop.w)*video.videoWidth
    const y=(f.center.y-crop.y)/crop.h*video.videoHeight
    const s=f.span*video.videoWidth/crop.w
    probe.clearRect(0,0,8,8)
    probe.drawImage(video,x-s*.91,y-s*.46,s*1.82,s*1.51,0,0,8,8)
    const pixels=probe.getImageData(0,0,8,8).data,rgb=[0,0,0]
    let count=0
    const sum=[0,0],n=[0,0]
    for(let i=0;i<256;i+=4){
      if(pixels[i+3]<200)continue
      count++
      for(let j=0;j<3;j++)rgb[j]+=pixels[i+j]
      // Raw camera pixels are reversed relative to the displayed video.
      const side=(i/4)%8<4?1:0
      sum[side]+=.213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2]
      n[side]++
    }
    if(!count)return
    for(let j=0;j<3;j++)rgb[j]/=count
    const diff=n.every(v=>v>5)?sum[1]/n[1]-sum[0]/n[0]:0
    sideLight=mix(sideLight,clamp(diff/112,-1,1),light?ema(now-last,720):1)
    light=harmonize(rgb,light,now-last);last=now
  }
  function protect(f,matte){
    const parts=foreground(f)
    const {w,h}=f
    if(mask.canvas.width!==Math.ceil(w/2)||mask.canvas.height!==Math.ceil(h/2)){
      mask.canvas.width=Math.ceil(w/2);mask.canvas.height=Math.ceil(h/2)
    }
    mask.setTransform(.5,0,0,.5,0,0);mask.clearRect(0,0,w+2,h+2)
    mask.globalCompositeOperation='source-over';mask.lineCap='round'
    for(const part of parts){
      mask.beginPath()
      if(part.kind==='arm'){
        mask.lineWidth=part.width;mask.moveTo(part.start.x,part.start.y);mask.lineTo(part.end.x,part.end.y);mask.stroke()
      }else{
        mask.ellipse(part.c.x,part.c.y,part.rx,part.ry,f.tilt,0,Math.PI*2);mask.fill()
      }
    }
    // A person mask gates the cutouts only. It cannot identify the old shirt.
    if(matte){
      const {width,height,bytes}=matte
      if(person.canvas.width!==width||person.canvas.height!==height){
        person.canvas.width=width;person.canvas.height=height
      }
      person.putImageData(new ImageData(bytes,width,height),0,0)
      const c=cover(width,height,w,h)
      mask.save();mask.globalCompositeOperation='destination-in'
      mask.translate(w,0);mask.scale(-1,1)
      mask.drawImage(person.canvas,c.x,c.y,c.w,c.h)
      mask.restore()
    }
    // Never let a coarse person matte reintroduce cloth over the neck.
    cutHead(mask,f)
    ctx.save();ctx.globalCompositeOperation='destination-out'
    ctx.filter='blur('+clamp(f.span*.007,1,2)+'px)'
    ctx.drawImage(mask.canvas,0,0,w,h);ctx.restore()
  }
  return (video,img,f,id,controls,matte,wearer=f)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(devicePixelRatio,1.5,720/Math.max(w,h))
    const W=Math.round(w*dpr),H=Math.round(h*dpr)
    for(const target of [canvas,layer.canvas]){
      if(target.width!==W||target.height!==H){target.width=W;target.height=H}
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w+1,h+1)
    if(!f||!img)return
    const mesh=buildMesh(f,id,controls)
    layer.setTransform(dpr,0,0,dpr,0,0);layer.clearRect(0,0,w+1,h+1)
    for(const tri of mesh.arms)warp(layer,img,tri,w,h)
    layer.save()
    path(layer,mesh.outline);layer.clip()
    for(const tri of mesh.body)warp(layer,img,tri,w,h)
    layer.restore()
    sample(video,f,performance.now())
    layer.save()
    layer.globalCompositeOperation='source-atop'
    if(light){
      layer.fillStyle=light.tint>0?'#ffd5a2':'#bedaff'
      layer.globalAlpha=Math.abs(light.tint)
      layer.fillRect(0,0,w,h)
      layer.globalAlpha=1
    }
    const s=f.span*(controls.zoom??1)
    // Limit reflected light on pale cotton and wool, preserve the colourway.
    const sheenStrength=[.75,.42,1,.64,.43,.78,.72,.48,.61,.4][styleOf(id)]
    {
      const c=mesh.neck,dx=s*.79*Math.cos(f.tilt),dy=s*.79*Math.sin(f.tilt)
      const sheen=layer.createLinearGradient(c.x-dx,c.y-dy,c.x+dx,c.y+dy)
      for(const [k,alpha] of [[0,.038],[.22,.069],[.5,.031],[.78,.069],[1,.038]]){
        sheen.addColorStop(k,'rgba(239,210,222,'+alpha*sheenStrength*(1+sideLight*(k-.5)*1.8)+')')
      }
      layer.fillStyle=sheen;layer.fillRect(0,0,w,h)
    }
    // Contact shading stays inside the alpha of the clothing.
    for(const p of [mesh.neck,...mesh.shoulders]){
      const grad=layer.createRadialGradient(p.x,p.y,0,p.x,p.y,s*.32)
      grad.addColorStop(0,'rgba(34,22,17,.15)');grad.addColorStop(1,'rgba(34,22,17,0)')
      layer.fillStyle=grad;layer.fillRect(p.x-s*.33,p.y-s*.33,s*.66,s*.66)
    }
    const fold=layer.createLinearGradient(mesh.chest.x-s*.55,0,mesh.chest.x+s*.55,0)
    fold.addColorStop(0,'#170d0918');fold.addColorStop(.5,'#170d0900');fold.addColorStop(1,'#170d0914')
    layer.fillStyle=fold;layer.fillRect(0,0,w,h);layer.restore()
    ctx.save()
    ctx.shadowColor='#1c0c062e';ctx.shadowBlur=3*dpr;ctx.shadowOffsetY=1.7*dpr
    if(light)ctx.filter='brightness('+light.brightness+') contrast('+light.contrast+')'
    ctx.drawImage(layer.canvas,0,0,w,h)
    ctx.restore()
    if(wearer)protect(wearer,matte)
  }
}
