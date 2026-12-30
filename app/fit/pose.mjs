// All layout coordinates are mirrored CSS pixels, including the object-fit crop.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const lerp=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
export const offset=(p,x,y)=>({x:p.x+x,y:p.y+y})
export const along=(p,angle,d)=>offset(p,d*Math.cos(angle),d*Math.sin(angle))
export const ema=(dt,tau)=>1-Math.exp(-Math.max(0,dt)/tau)
export const visible=(p,min=.52)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.visibility>=min
export function cover(vw,vh,w,h){
  const s=Math.max(w/vw,h/vh)
  return {w:vw*s,h:vh*s,x:(w-vw*s)/2,y:(h-vh*s)/2}
}
export function mirror(p,c){
  return {...p,x:c.x+(1-p.x)*c.w,y:c.y+p.y*c.h,z:(p.z||0)*c.w}
}
export function smoothPoints(previous,points,dt){
  return points.map((p,i)=>{
    const a=previous?.[i]
    if(!visible(p,.3)||!visible(a,.3)||dt>450)return p
    const k=ema(dt,i>=15&&i<=22?34:52)
    return {...p,...lerp(a,p,k),z:mix(a.z,p.z,k)}
  })
}

// Do not infer a narrow, side-on body from unreliable shoulder geometry.
export function fitPose(points,w,h,previous,now){
  if(!visible(points[11],.55)||!visible(points[12],.55))return null
  const dt=previous?now-previous.time:1000
  const old=dt<450&&previous?.w===w&&previous?.h===h?previous:null
  const p=smoothPoints(old?.p,points,dt)
  const [l,r]=p[11].x<p[12].x?[11,12]:[12,11]
  const a=p[l],b=p[r],span=distance(a,b)
  const center=lerp(a,b,.5)
  if(span<w*.08||span>w*1.32||b.x-a.x<span*.58||center.x<0||center.x>w||center.y<0||center.y>h*.91)return null
  const tilt=Math.atan2(b.y-a.y,b.x-a.x)
  const u=p[l+12],v=p[r+12]
  const mid=visible(u,.45)&&visible(v,.45)?lerp(u,v,.5):null
  const hips=!!mid&&v.x>u.x&&mid.y>center.y+span*.55&&Math.abs(mid.x-center.x)<span*.92
  const trunk=hips?clamp(distance(center,mid),span*.98,span*1.94):span*1.39
  const lean=hips?Math.atan2(center.x-mid.x,mid.y-center.y):tilt*.63
  const yaw=clamp((b.z-a.z)/span,-.65,.65)
  const measured={span,tilt,lean,yaw,trunk,hipTilt:hips?clamp(Math.atan2(v.y-u.y,v.x-u.x),-.46,.46):tilt*.45,
    hipWidth:hips?clamp(distance(u,v)*1.44,span*.84,span*1.31):span}
  // Smooth dimensions separately so fast translation doesn't drag the hem behind.
  if(old)for(const key of Object.keys(measured)){
    measured[key]=mix(old[key],measured[key],ema(dt,hips?72:125))
  }
  return {...measured,p,l,r,w,h,time:now,center,hips}
}
export function manualFit(w,h,x=.5,y=.36){
  const span=Math.min(w*.49,h*.393)
  return {center:{x:w*x,y:h*y},w,h,span,trunk:span*1.39,hipWidth:span,tilt:0,hipTilt:0,lean:0,yaw:0,p:[],hips:false}
}
export function adjustment(fit,{zoom=1,x=0,y=0,angle=0}={}){
  const origin=fit.center,r=angle*Math.PI/180
  const a=Math.cos(r)*zoom,b=Math.sin(r)*zoom
  return p=>offset(origin,x+a*(p.x-origin.x)-b*(p.y-origin.y),y+b*(p.x-origin.x)+a*(p.y-origin.y))
}
