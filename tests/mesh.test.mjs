import test from 'node:test'
import assert from 'node:assert/strict'
import {ema,fitPose,cover,mirror,adjustment,manualFit,smoothPoints,distance} from '../app/fit/pose.mjs'
import {buildMesh,affine} from '../app/fit/mesh.mjs'
import {harmonize,foreground} from '../app/fit/blend.mjs'
const pt=(x,y,z=0,visibility=1)=>({x,y,z,visibility})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function fixture(){
 const p=Array.from({length:25},()=>pt(0,0,0,0))
 p[0]=pt(190,59,-40);p[11]=pt(120,126);p[12]=pt(260,114)
 p[13]=pt(90,225);p[14]=pt(285,216);p[15]=pt(79,306);p[16]=pt(290,305)
 p[23]=pt(150,305);p[24]=pt(252,318)
 return p
}
const fit=p=>fitPose(p,390,500,null,100)
test('object-fit cover mirror with horizontal crop and depth',()=>{
 const c=cover(1280,720,360,360)
 assert.deepEqual(c,{x:-140,y:0,w:640,h:360})
 assert.deepEqual(mirror(pt(.25,.6,-.2),c),pt(340,216,-128))
 near(mirror(pt(.5,.5),cover(480,720,480,400)).y,200)
})
test('time-based EMA is independent of frame subdivision and clears stale coordinates',()=>{
 const a=[pt(0,0)],b=[pt(100,100)]
 const half=smoothPoints(a,b,25)
 near(smoothPoints(half,b,25)[0].x,100*ema(50,52))
 near(smoothPoints(a,b,500)[0].x,100)
 const p=fixture(),last=fit(p);p[12].x+=20
 const next=fitPose(p,390,500,last,135)
 assert(next.span>last.span&&next.span<fit(p).span)
})
test('weak shoulders, low angle and uncertain hips fail safely',()=>{
 const p=fixture()
 p[23].visibility=.1
 const f=fit(p)
 assert(!f.hips);near(f.trunk,1.39*f.span)
 p[23]=pt(180,124);p[24]=pt(240,135)
 assert(!fit(p).hips)
 p[11].visibility=.25;assert.equal(fit(p),null)
 p[11]=pt(NaN,40);assert.equal(fit(p),null)
 assert.equal(fit([]),null)
})
test('affine maps all three corners including roll, skew and translation',()=>{
 const src=[pt(2,4),pt(7,4),pt(3,9)],dst=[pt(8,6),pt(9,12),pt(-4,3)]
 const [a,b,c,d,e,f]=affine(src,dst)
 src.forEach(({x,y},i)=>{near(a*x+c*y+e,dst[i].x);near(b*x+d*y+f,dst[i].y)})
 assert.equal(affine([src[0],src[0],src[2]],dst),null)
})
test('hip shift deforms lower rows independently from the clavicle',()=>{
 const p=fixture(),a=buildMesh(fit(p),3)
 p[23].x+=35;p[24].x+=20
 const b=buildMesh(fit(p),3)
 near(a.neck.x,b.neck.x);assert(b.hip.x>a.hip.x+15)
 assert(b.chest.x>a.chest.x&&b.chest.x<b.hip.x)
 assert.equal(a.body.length,240);assert.equal(a.arms.length,32)
 for(const tri of [...a.body,...a.arms])assert(affine(tri.map(x=>x.uv),tri.map(x=>x.pt)).every(Number.isFinite))
})
test('multiplier is relative to each detected body and also works in Manual',()=>{
 for(const f of [fit(fixture()),manualFit(340,470)]){
   const base=buildMesh(f,1),tuned=buildMesh(f,1,{zoom:1.13,x:12,y:-5,angle:10})
   near(distance(...tuned.shoulders),distance(...base.shoulders)*1.13)
   assert.deepEqual(adjustment(f,{x:12,y:-5})(f.center),{x:f.center.x+12,y:f.center.y-5})
 }
})
test('crossed foreground arm has a mask, rear arm and missing hand do not',()=>{
 const p=fixture();p[15]=pt(192,165,-40)
 const parts=foreground(fit(p))
 assert(parts.some(x=>x.kind==='arm'))
 p[15].z=55;assert(!foreground(fit(p)).some(x=>x.kind==='arm'))
 p[16].visibility=.1;assert(!foreground(fit(p)).some(x=>x.kind==='hand'))
 assert.equal(foreground(manualFit(390,500)).length,0)
})
test('raised elbows produce finite geometry; neutral illumination preserves color',()=>{
 const p=fixture();p[13]=pt(35,30);p[15]=pt(100,-28)
 for(const t of buildMesh(fit(p),2).arms)assert(t.every(node=>Number.isFinite(node.pt.x+node.pt.y)))
 const base=harmonize([132,132,132],null,0)
 near(base.brightness,1);near(base.tint,0)
 const extreme=harmonize([255,0,0],null,0)
 assert(extreme.tint<=.036&&extreme.brightness>=.91)
 assert(harmonize([255,0,0],base,100).tint<extreme.tint)
})
test('all garment meshes retain a neck opening through roll, scale and manual adjustment',()=>{
 for(const f of [fit(fixture()), manualFit(390,510)]){
   const controls={zoom:1.2,x:6,y:-8,angle:12}
   for(let id=0;id<20;id++){
   const plain=buildMesh(f,id),adjusted=buildMesh(f,id,controls)
   const apply=adjustment(f,controls)
   plain.body.forEach((triangle,i)=>{
     assert(affine(triangle.map(v=>v.uv),triangle.map(v=>v.pt)).every(Number.isFinite))
     triangle.forEach(({pt},j)=>{
       near(distance(apply(pt),adjusted.body[i][j].pt),0)
       const x=(pt.x-f.center.x)*Math.cos(f.tilt)+(pt.y-f.center.y)*Math.sin(f.tilt)
       const y=(pt.y-f.center.y)*Math.cos(f.tilt)-(pt.x-f.center.x)*Math.sin(f.tilt)
       if(Math.abs(x)<.09*f.span)assert(y>-.08*f.span)
     })
   })
   }
 }
})
test('every colourway has one continuous collar, with the centre below the jaw at both scales',()=>{
 const p=fixture()
 p[9]=pt(184,85);p[10]=pt(201,86);p[7]=pt(153,54);p[8]=pt(226,55)
 for(const f of [fit(p),manualFit(390,510)]){
   for(let id=0;id<20;id++){
     const m=buildMesh(f,id)
     assert.equal(m.yoke,undefined)
     assert(m.neck.y>f.center.y-.01*f.span)
     assert(m.neck.y<f.center.y+.13*f.span)
     for(const tri of m.body){
       const transform=affine(tri.map(v=>v.uv),tri.map(v=>v.pt))
       assert(transform?.every(Number.isFinite))
       const [a,b,c,d]=transform
       assert(a*d-b*c>0,'cloth triangle should not fold over itself')
     }
     const controls={zoom:1.25,x:-3,y:21,angle:-15}
     const adjusted=buildMesh(f,id,controls)
     near(distance(adjustment(f,controls)(m.neck),adjusted.neck),0)
   }
 }
})
