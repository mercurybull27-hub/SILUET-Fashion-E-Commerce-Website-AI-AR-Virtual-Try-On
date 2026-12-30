import {along,clamp,distance,lerp,mix,visible} from './pose.mjs'

// A local frame fixed to the wearer. These measurements must never inherit
// the garment's zoom, rotation or drag offset.
export function neckline(f){
  const {span:s,center,tilt:r,p}=f
  const project=q=>({
    x:((q.x-center.x)*Math.cos(r)+(q.y-center.y)*Math.sin(r))/s,
    y:((q.y-center.y)*Math.cos(r)-(q.x-center.x)*Math.sin(r))/s
  })
  const ears=visible(p[7])&&visible(p[8])
  const mouth=visible(p[9])&&visible(p[10])
  const nose=visible(p[0])?p[0]:null
  const head=ears?lerp(p[7],p[8],.5):nose
  const radius=ears?clamp(distance(p[7],p[8])/s*.565,.25,.345):.298
  const a=head?project(head):{x:0,y:-.43}
  const b=mouth?project(lerp(p[9],p[10],.5)):nose?project(nose):a
  const chin=b.y+(mouth ? .43 : nose ? .89 : 1.08)*radius
  const base=clamp(chin+.12,-.025,.085)
  const x=clamp(mix(a.x,b.x,.26)*.17,-.045,.045)
  const half=clamp(radius*.55,.155,.185)
  return {a,b,chin,base,x,half,radius}
}

// Trace both jaw and neck as a single protected region. The crown extends
// above the ears so that a raised sleeve passes behind the hair as well.
export function cutHead(ctx,f){
  const {a,b,chin,base,x,half:h,radius:r}=neckline(f)
  const jaw=mix(a.x,b.x,.34),bottom=Math.max(base,chin+.018)
  const side=Math.min(bottom-.085,chin+.06)
  ctx.save()
  ctx.translate(f.center.x,f.center.y);ctx.rotate(f.tilt);ctx.scale(f.span,f.span)
  ctx.beginPath()
  ctx.moveTo(a.x-r,a.y)
  ctx.bezierCurveTo(a.x-1.42*r,a.y-2.75*r,a.x+1.42*r,a.y-2.75*r,a.x+r,a.y)
  ctx.bezierCurveTo(a.x+r,a.y+.39*r,jaw+.69*r,chin-.18*r,jaw+h,chin)
  ctx.lineTo(x+h,side)
  ctx.bezierCurveTo(x+h,bottom+.028,x-h,bottom+.028,x-h,side)
  ctx.lineTo(jaw-h,chin)
  ctx.bezierCurveTo(jaw-.69*r,chin-.18*r,a.x-r,a.y+.39*r,a.x-r,a.y)
  ctx.closePath();ctx.fill()
  ctx.restore()
}

// Measured on the pullover texture. Each column pairs a point on the inside
// hood rim with its corresponding seam on the upper chest. The upper edge
// runs around the opening instead of stretching a second panel over it.
// [source U from centre, V, output X, output Y, chest U, chest X]
const hood=[
 [0,    .245,0,    .026,0,   0],
 [.045, .218,.115,-.025,.041,.102],
 [.078, .177,.158,-.104,.069,.17],
 [.097, .131,.175,-.242,.094,.229],
 [.118, .109,.228,-.313,.118,.29],
 [.144, .115,.296,-.307,.144,.35],
 [.171, .169,.347,-.235,.17, .41],
 [.187, .207,.382,-.176,.19, .453],
 [.211, .229,.458,-.154,.212,.50],
 [.225, .248,.523,-.121,.226,.54],
 [.237, .271,.576,-.062,.237,.565]
]
// Calibrate against the inside edge of each collar in the catalogue.
// The two colourways of a cut share the same silhouette and UVs.
// From centre to shoulder: [texture u, texture v, lateral offset, rise].
const collars=[
  // Denim, folded points and deep placket
  [[0,.310,0,-.032],[.031,.277,.102,.018],[.053,.219,.15,.105],[.069,.145,.173,.248],[.094,.159,.223,.263],[.12,.19,.282,.229]],
  // Cable knit, round ribbing
  [[0,.216,0,-.018],[.039,.209,.099,.012],[.065,.191,.147,.086],[.089,.163,.17,.202],[.108,.163,.22,.224],[.135,.18,.296,.214]],
  null,
  // Utility, wide collar
  [[0,.274,0,-.026],[.032,.256,.095,.014],[.053,.216,.147,.101],[.072,.142,.171,.253],[.091,.155,.22,.261],[.12,.186,.288,.226]],
  // Oxford, short button-down points
  [[0,.241,0,-.021],[.027,.227,.091,.015],[.048,.203,.14,.097],[.067,.139,.168,.244],[.085,.151,.204,.254],[.107,.177,.27,.22]],
  // Bomber, curved zip neck
  [[0,.27,0,-.021],[.03,.26,.092,.009],[.05,.215,.142,.086],[.066,.148,.167,.218],[.087,.154,.209,.246],[.112,.181,.27,.223]],
  // Half zip, tall ribbed stand collar
  [[0,.228,0,-.021],[.035,.215,.104,.026],[.058,.184,.153,.105],[.072,.152,.17,.241],[.093,.175,.218,.251],[.122,.201,.29,.218]],
  // Cardigan, rounded placket
  [[0,.274,0,-.025],[.043,.262,.101,.015],[.072,.222,.148,.086],[.093,.176,.17,.216],[.113,.19,.219,.232],[.132,.203,.291,.215]],
  // Flannel shirt
  [[0,.275,0,-.032],[.032,.247,.096,.018],[.058,.198,.147,.104],[.075,.151,.172,.252],[.096,.17,.214,.245],[.119,.198,.28,.215]],
  // Breton tee, shallow bound neckline
  [[0,.246,0,-.02],[.039,.236,.10,.012],[.067,.213,.144,.082],[.095,.188,.17,.206],[.108,.19,.212,.226],[.13,.205,.285,.212]]
]
const shoulders=[[.153,.204,.354,.197],[.182,.226,.409,.176],[.209,.244,.469,.154],[.224,.257,.526,.122],[.237,.279,.575,.063]]
const insetShoulders=shoulders.map(([u,v,x,rise])=>[u-.009,v+.015,x,rise])
const rims=collars.map((collar,i)=>collar
  ? [...collar,...(i>=6?insetShoulders:shoulders)].map(([u,v,x,rise],i)=>[u,v,x,-rise,hood[i][4],hood[i][5]])
  : hood)

// Half-width of the front panel excluding sleeves, from chest to hem.
const frontWidths=[
  [.208,.224,.239,.239],[.204,.218,.219,.196],[.244,.242,.24,.238],
  [.205,.234,.253,.256],[.193,.218,.242,.248],[.213,.244,.229,.204],
  [.214,.224,.222,.21],[.205,.215,.211,.205],
  [.216,.222,.232,.226],[.203,.213,.225,.225]
]

export function garmentBody(f,node,bands,style){
  const rim=rims[style]
  const {center,span:s,tilt,yaw}=f
  const {x,base,half}=neckline(f)
  const columns=Array.from({length:rim.length*2-1},(_,i)=>i-rim.length+1)
  const upper=[0,.42,1].map(t=>columns.map(i=>{
    const [u,v,dx,dy,cu,cx]=rim[Math.abs(i)],sign=Math.sign(i)
    const weight=Math.max(0,1-dx/.37)
    const start=sign*dx+weight*x+sign*weight*(half-.165)
    const lateral=mix(start,sign*cx+yaw*.024,t)
    const down=mix(dy+base*weight,.135+.018*(1-cx/.565),t)
    const q=along(along(center,tilt,s*lateral),tilt+Math.PI/2,s*down)
    // Follow the armhole at chest level so a sleeve is never printed
    // onto the front panel. Keep plackets and knit patterns proportional.
    const chestU=cu*[.215,.209,.237,.206,.191,.216,.208,.207,.212,.195][style]/.237
    return node(.5+sign*mix(u,chestU,t),mix(v,style===2 ? .338 : .355,t),q)
  }))
  const lower=bands.map(([v,c,width,r],j)=>columns.map(i=>{
    const halfU=frontWidths[style][j]
    const [, , , ,u,cx]=rim[Math.abs(i)]
    const d=Math.sign(i)*cx/.565
    const bow=(1-d*d)*s
    const q=along(c,r,width*.5*d+bow*yaw*.05)
    return node(.5+Math.sign(i)*u*halfU/.237,v,
      along(q,r+Math.PI/2,bow*[.027,.016,.01,.028][j]))
  }))
  return [...upper,...lower]
}
