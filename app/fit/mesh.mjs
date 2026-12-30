import {styleOf} from './catalog.mjs'
import {along,clamp,distance,lerp,mix,offset,visible,adjustment} from './pose.mjs'

import {garmentBody} from './garment.mjs'

// Texture centre and half-width at bicep, elbow, forearm and cuff.
// Separate samples avoid duplicating pockets, plackets or side seams.
const sleeves=[
  [[.248,.044],[.273,.052],[.288,.059],[.308,.065],[.339,.067],[.355,.064]],
  [[.243,.045],[.268,.051],[.283,.061],[.302,.065],[.33,.06],[.353,.05]],
  [[.244,.049],[.278,.052],[.30,.056],[.328,.066],[.348,.076],[.348,.077]],
  [[.248,.045],[.277,.051],[.295,.056],[.317,.06],[.348,.06],[.36,.06]],
  [[.244,.044],[.269,.05],[.285,.054],[.305,.058],[.336,.055],[.355,.048]],
  [[.262,.051],[.295,.057],[.315,.06],[.333,.063],[.346,.066],[.328,.055]],
  [[.236,.042],[.265,.049],[.282,.054],[.305,.055],[.333,.058],[.34,.054]],
  [[.238,.041],[.265,.05],[.283,.055],[.302,.059],[.334,.058],[.343,.055]],
  [[.239,.041],[.265,.05],[.286,.05],[.308,.054],[.344,.055],[.355,.062]],
  [[.236,.04],[.261,.042],[.278,.045],[.295,.045],[.326,.05],[.354,.05]]
]
const sleeveScale=[.98,.97,1,1,.94,1.05,.98,.97,1,.91]

// Solve a Canvas2D affine map from three source vertices to three screen vertices.
export function affine([a,b,c],[u,v,w]){
  const x=b.x-a.x,y=b.y-a.y,X=c.x-a.x,Y=c.y-a.y,det=x*Y-y*X
  if(Math.abs(det)<1e-7)return null
  const A=((v.x-u.x)*Y-(w.x-u.x)*y)/det,B=((v.y-u.y)*Y-(w.y-u.y)*y)/det
  const C=((w.x-u.x)*x-(v.x-u.x)*X)/det,D=((w.y-u.y)*x-(v.y-u.y)*X)/det
  return [A,B,C,D,u.x-A*a.x-C*a.y,u.y-B*a.x-D*a.y]
}
export function grid(rows){
  const triangles=[]
  for(let y=1;y<rows.length;y++)for(let x=1;x<rows[y].length;x++){
    const a=rows[y-1][x-1],b=rows[y-1][x],c=rows[y][x],d=rows[y][x-1]
    triangles.push([a,b,c],[a,c,d])
  }
  return triangles
}
export function buildMesh(f,id,controls={}){
  const {span:s,trunk:t,tilt,lean,hipTilt,yaw,hipWidth}=f
  const apply=adjustment(f,controls)
  const node=(x,y,p)=>({uv:{x,y},pt:apply(p)})
  const center=f.center
  const hip=along(center,lean+Math.PI/2,t)
  const chest=offset(lerp(center,hip,.31),yaw*s*.065,0)
  const style=styleOf(id)
  const hem=along(hip,lean+Math.PI/2,s*[.20,.21,.24,.18,.22,.16,.20,.12,.21,.19][style])
  const width=[1.12,1.08,1.18,1.12,1.08,1.16,1.12,1.08,1.13,1.07][style]
  const body=garmentBody(f,node,[
    [style===2 ? .425 : .464,chest,s*width*1.035,mix(tilt,hipTilt,.28)],
    [.655,lerp(center,hip,.67),mix(s*width,hipWidth,.56),mix(tilt,hipTilt,.72)],
    [.855,lerp(hip,hem,.18),hipWidth*1.12,hipTilt],
    [1,hem,hipWidth*1.12,hipTilt]
  ],style)
  function arm(side){
    const i=side<0?f.l:f.r
    const base=along(center,tilt,side*s*.48)
    // The pose joint sits under the deltoid, below the shoulder seam.
    const shoulder=along(base,tilt-Math.PI/2,-s*.014)
    const elbow=f.p[i+2],wrist=f.p[i+4]
    const aim=(from,to,len,rest,limit)=>{
      if(!visible(to,.48))return along(from,rest,len)
      const angle=Math.atan2(to.y-from.y,to.x-from.x)
      const delta=Math.atan2(Math.sin(angle-rest),Math.cos(angle-rest))
      return along(from,rest+clamp(delta,-limit,limit),clamp(distance(from,to),len*.72,len*1.22))
    }
    const bent=aim(shoulder,elbow,.75*s,Math.PI/2-side*.135,2.32)
    const upper=Math.atan2(bent.y-shoulder.y,bent.x-shoulder.x)
    const end=aim(bent,wrist,.72*s,upper,1.95)
    const lower=Math.atan2(end.y-bent.y,end.x-bent.x)
    const joint=upper+.5*Math.atan2(Math.sin(lower-upper),Math.cos(lower-upper))
    // Ease from the shoulder line into the sleeve direction at the deltoid.
    const normal=tilt+Math.PI/2
    const swing=Math.atan2(Math.sin(upper-normal),Math.cos(upper-normal))
    const cap=t=>normal+t*swing
    const sleeve=[
      [.247,.201,.022,along(base,cap(.10),-s*.115),cap(.10),.126],
      [.273,.209,.04,along(base,cap(.32),-s*.063),cap(.32),.276],
      [.322,.217,style>=6 ? .037 : .044,along(shoulder,cap(.72),s*.049),cap(.72),.374],
      [.385,...sleeves[style][0],lerp(shoulder,bent,.31),upper,.44],
      [.495,...sleeves[style][1],lerp(shoulder,bent,.74),upper,.417],
      [.57,...sleeves[style][2],bent,joint,.385],
      [.657,...sleeves[style][3],lerp(bent,end,.25),lower,.369],
      [.815,...sleeves[style][4],lerp(bent,end,.62),lower,.335],
      [.993,...sleeves[style][5],end,lower,.288]
    ]
    return grid(sleeve.map(([y,u,half,c,a,width])=>[-1,1].map(d=>
      node(.5+side*u+d*half,y,along(c,a-Math.PI/2,d*width*s*sleeveScale[style]/2)))))
  }
  return {body:grid(body),arms:[...arm(-1),...arm(1)],neck:body[0][Math.floor(body[0].length/2)].pt,chest:apply(chest),hip:apply(hip),
    outline:[...body[0],...body.slice(1).map(row=>row.at(-1)),...body.at(-1).slice(0,-1).reverse(),...body.slice(1,-1).reverse().map(row=>row[0])].map(v=>v.pt),
    shoulders:[body[1][0].pt,body[1].at(-1).pt]}
}
