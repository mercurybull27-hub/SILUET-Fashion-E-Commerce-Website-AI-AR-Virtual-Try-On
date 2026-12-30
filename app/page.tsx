'use client'
import {useState,useRef,useEffect} from 'react'
import {Heart,ShoppingBag,ArrowLeft,ArrowRight,ArrowUpRight,X,ScanLine,Sparkles,Camera,Plus,Minus} from 'lucide-react'
import Overlay from './overlay'
import Spin from './spin'
import Rail from './rail'
import ProductImage from './product-image'
import {variants,styleOf,primary,colourOf} from './fit/catalog.mjs'
const items=[
 ['Washed Denim Jacket','Charcoal','Slate','Outerwear',799,'Pria'],
 ['Cable Knit Sweater','Oat','Sand','Knitwear',599,'Wanita'],
 ['Relaxed Hoodie','Burgundy','Graphite','Hoodie',549,'Unisex'],
 ['Utility Jacket','Sage','Stone','Outerwear',749,'Wanita'],
 ['Oxford Shirt','Sky','Fog','Kemeja',449,'Pria'],
 ['Flight Bomber','Black','Ash','Outerwear',899,'Unisex'],
 ['Ribbed Half Zip','Forest','Ocean','Knitwear',499,'Pria'],
 ['Soft Knit Cardigan','Rose','Lilac','Knitwear',429,'Wanita'],
 ['Plaid Flannel Shirt','Rust','Midnight','Kemeja',379,'Pria'],
 ['Breton Stripe Tee','Ivory','Navy','Kaus',279,'Wanita']
] as const
const count=items.length
const serial=(n:number)=>String(n).padStart(2,'0')
const catalogOrder=[6,7,8,9,0,1,2,3,4,5]
const money=(n:number)=>'Rp'+(n*1000).toLocaleString('id-ID')
const sizes=['S','M','L','XL']
function Look({asset,alt,card=false,zoom=false}:{asset:number,alt:string,card?:boolean,zoom?:boolean}){
 const [failed,onFailure]=useState(false)
 const path='/models/'+asset
 const style={transform:zoom?'scale(2)':''}
 if(failed)return <ProductImage asset={asset} alt={alt} style={style}/>
 return <span className="look">
   <img src={path+'.webp'} alt={alt} width="544" height="680" style={style}
    srcSet={card?path+'-sm.webp 320w, '+path+'.webp 544w':undefined}
    sizes={card?'(max-width: 700px) 46vw, 27vw':undefined}
    loading={card?'lazy':'eager'} onError={()=>onFailure(true)}/>
   <span>Ilustrasi AI</span>
 </span>
}

export default function Home(){
 const [id,set]=useState(2),[panel,open]=useState(''),[gender,g]=useState('Semua'),[cat,c]=useState('Semua'),[size,s]=useState('M'),[zoom,z]=useState(false)
 const [view,setView]=useState(0)
 const [likes,l]=useState<number[]>([]),[bag,b]=useState<string[]>([])
 const dialog=useRef<HTMLDialogElement>(null)
 const i=styleOf(id),p=items[i],color=p[colourOf(id)],favorite=likes.includes(id)
 function select(n:number){set(n);z(false)}
 function show(key:string){open(key);dialog.current?.showModal()}
 function close(){dialog.current?.close();open('');z(false)}
 function inspect(n:number){setView(0);select(n);show('Inspect')}
 function shop(n:string){g(n);c('Semua');document.querySelector('#shop')?.scrollIntoView({behavior:'smooth'})}
 const tryOn=<button className="dark" onClick={()=>show('Fitting Room')}><Sparkles size={17}/>Try On · AR</button>
 const like=<button aria-label="Simpan" onClick={()=>l(favorite?likes.filter(x=>x!==id):[...likes,id])}><Heart fill={favorite?'currentColor':'none'}/></button>
 return <>
 <header><a href="#" className="logo">SILUET</a><nav>{['Wanita','Pria','Semua'].map(x=><button key={x} onClick={()=>shop(x)}>{x==='Semua'?'Katalog':x}</button>)}</nav>
 <aside><button onClick={()=>show('Fitting Room')}><ScanLine/><span>Fitting Room</span></button><button aria-label="Wishlist" onClick={()=>show('Wishlist')}><Heart/>{likes.length||''}</button><button aria-label="Bag" onClick={()=>show('Bag')}><ShoppingBag/>{bag.length||''}</button></aside></header>
 <main>
 <div className="intro"><small><em/> THE RAIL　 /　 01—{serial(count)}</small><h1>See it. Wear it. <i>Own it.</i></h1><small>VOL. 01　—　ESSENTIALS</small></div>
 <Rail names={items.map(item=>item[0])} id={id} select={select} inspect={()=>inspect(id)}/>
 <div className="summary"><div className="arrows"><button aria-label="Sebelumnya" onClick={()=>select(primary((i+count-1)%count))}><ArrowLeft/></button>{serial(i+1)} / {serial(count)}<button aria-label="Berikutnya" onClick={()=>select(primary((i+1)%count))}><ArrowRight/></button></div>
 <div aria-live="polite"><h2>{p[0]}</h2>{color}　·　{money(p[4])}</div>
 <aside><button className="outline" onClick={()=>inspect(id)}>Inspect</button>{tryOn}</aside></div>
 </main>
 <section className="campaign" aria-labelledby="campaign-title">
   <img src="/denim-knit-1440.webp"
     srcSet="/denim-knit-960.webp 960w, /denim-knit-1440.webp 1440w, /denim-knit-1881.webp 1881w"
     sizes="(max-width: 700px) 190vw, 100vw" width="1881" height="836"
     loading="lazy" decoding="async"
     alt="Dua model tersenyum di teras tepi laut, mengenakan jaket denim Charcoal dan sweater rajut Oat."/>
   <div className="campaignCopy">
     <div>

       <h2 id="campaign-title" lang="en">Denim<br/><i>&amp; Knit</i></h2>
     </div>
     <div className="campaignShop" role="group" aria-label="Lihat detail pakaian di foto">
       {[0,1].map(n=><button key={n} onClick={()=>inspect(n)} aria-haspopup="dialog"
         aria-label={`Lihat ${items[n][0]} warna ${items[n][1]}`}>
         {items[n][0]}<ArrowUpRight aria-hidden="true"/>
       </button>)}
     </div>
   </div>
 </section>
 <section id="shop"><h2>Koleksi</h2><div className="filters">{['Semua','Wanita','Pria'].map(x=><button key={x} aria-pressed={gender===x} onClick={()=>g(x)}>{x}</button>)}<select aria-label="Kategori" value={cat} onChange={e=>c(e.target.value)}>{['Semua',...new Set(items.map(item=>item[3]))].map(x=><option value={x} key={x}>{x==='Semua'?'Semua kategori':x}</option>)}</select></div>
 <div className="grid">{catalogOrder.map(n=>{
   const [name,col,,category,price,sex]=items[n]
   if((gender!=='Semua'&&sex!==gender&&sex!=='Unisex')||(cat!=='Semua'&&cat!==category))return null
   return <button key={name} onClick={()=>inspect(primary(n))}>
     {n>=6&&<span className="newItem">Baru</span>}
     <Look asset={primary(n)} alt="" card/>
     <strong>{name}</strong>{col} · {money(price)}
   </button>
 })}</div>
 </section>
 <section className="park" aria-label="Koleksi di taman">
   <img src="/park-1440.webp" srcSet="/park-960.webp 960w, /park-1440.webp 1440w, /park-1920.webp 1920w"
     sizes="(max-width:700px) 148vw,100vw" loading="lazy" decoding="async" width="1920" height="817"
     alt="Ilustrasi AI dua pria mengobrol di bangku taman dengan rajut hijau Forest dan hoodie Burgundy."/>
   <div>{[12,2].map(asset=><button key={asset} aria-haspopup="dialog" onClick={()=>inspect(asset)}>
     {items[styleOf(asset)][0]} <ArrowUpRight aria-hidden="true"/>
   </button>)}</div>
 </section>
 <footer className="credit">
   <span>SILUET <span aria-hidden="true">/</span> Karya Rashya Iman Dehavilland</span>
   <div>
   <a href="https://www.instagram.com/rdehavilland/" target="_blank" rel="noopener noreferrer">Instagram <ArrowUpRight aria-hidden="true"/></a>
   <a href="https://www.tiktok.com/@rashyadv" target="_blank" rel="noopener noreferrer">TikTok <ArrowUpRight aria-hidden="true"/></a>
   <a href="https://github.com/mercurybull27-hub" target="_blank" rel="noopener noreferrer" aria-label="GitHub Rashya Iman Dehavilland (tab baru)">GitHub <ArrowUpRight aria-hidden="true"/></a>
   </div>
 </footer>
 <dialog ref={dialog} onCancel={close}><div className="top"><strong>{panel}</strong><button aria-label="Tutup" onClick={close}><X/></button></div>
 {panel==='Inspect'&&<>
 {view===2?<Spin key={id} asset={id} name={p[0]}/>:<button className="photo" aria-label="Zoom" onClick={()=>z(!zoom)}>{view===0?<Look key={id} asset={id} alt={p[0]+" · "+color+" pada model"} zoom={zoom}/>:<ProductImage style={{transform:zoom?'scale(2)':''}} asset={id} alt={p[0]}/>} {zoom?<Minus/>:<Plus/>}</button>}
 <div className="views" role="group" aria-label="Galeri">
   {['Model','Produk','360°'].map((label,k)=><button key={label} aria-pressed={view===k} onClick={()=>{setView(k);z(false)}}>{label}</button>)}
 </div>
 <div className="row"><h2>{p[0]}</h2>{like}</div>{money(p[4])} · {p[5]}
 <div className="options">{variants[i].map((n,j)=><button key={n} aria-pressed={n===id} onClick={()=>select(n)}><ProductImage width="40" asset={n} alt=""/>{p[j?2:1]}</button>)}</div>
 <div className="options">{sizes.map(x=><button key={x} aria-pressed={size===x} onClick={()=>s(x)}>{x}</button>)}</div>
 <details><summary>Panduan ukuran (cm)</summary><p>Contoh ukuran pakaian · lebar dada × panjang</p>{sizes.map((x,n)=><p key={x}>{x}　{50+n*3} × {65+n*2}</p>)}</details>
 <div className="options"><button className="outline" onClick={()=>{b([...bag,id+' '+size]);show('Bag')}}>+ Bag</button>{tryOn}</div></>}
 {panel==='Fitting Room'&&<Room id={id} select={select}/>}
 {(panel==='Bag'||panel==='Wishlist')&&<>
 {(panel==='Bag'?bag:likes.map(String)).map((key,index)=>{
 const [num,sz]=key.split(' '),n=Number(num),q=items[styleOf(n)]
 return <div className="row" key={index}><button onClick={()=>inspect(n)}><ProductImage width="70" asset={n} alt=""/>{q[0]} · {q[colourOf(n)]} {sz} · {money(q[4])}</button><button aria-label="Hapus" onClick={()=>panel==='Bag'?b(bag.filter((_,j)=>index!==j)):l(likes.filter(x=>x!==n))}><X/></button></div>})}
 {panel==='Bag'?<p>Total demo　{money(bag.reduce((a,k)=>a+items[styleOf(parseInt(k))][4],0))}</p>:!likes.length&&'Belum ada produk tersimpan.'}</>}
 </dialog></>
}
function Room({id,select}:{id:number,select:(n:number)=>void}){
 const [mode,m]=useState(''),[seconds,t]=useState(0)
 const video=useRef<HTMLVideoElement>(null),local=useRef<MediaStream|null>(null),alive=useRef(true)
 function stop(){
 local.current?.getTracks().forEach(x=>x.stop());local.current=null
 if(video.current)video.current.srcObject=null
 m('');t(0)
 }
 useEffect(()=>{alive.current=true
 const leave=()=>{alive.current=false;stop()}
 window.addEventListener('pagehide',leave)
 return ()=>{leave();window.removeEventListener('pagehide',leave)}},[])
 const running=!!local.current
 useEffect(()=>{if(running){const interval=setInterval(()=>t(n=>n+1),1000);return ()=>clearInterval(interval)}},[running])
 async function start(){
 m('Meminta izin…')
 try{
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
 if(!alive.current){stream.getTracks().forEach(x=>x.stop());return}
 local.current=stream;video.current!.srcObject=stream;stream.getVideoTracks()[0].onended=stop;m('Preview lokal · AR')
 }catch(err){m(err instanceof DOMException&&err.name==='NotAllowedError'?'Izin ditolak. Izinkan kamera di browser.':'Kamera tidak tersedia. Gunakan HTTPS atau localhost.')}
 }
 return <div className="fitting">
  <div className="arStage">
    <div className="camera">
      <video ref={video} autoPlay muted playsInline/>
      {!running&&<><div className="guide"/><ProductImage asset={id} alt=""/></>}
      <small>{mode||'Preview lokal · AR'} · {seconds}s</small>
    </div>
    {running&&<Overlay video={video} id={id}/>}
  </div>
  <div className="roomActions">
    <strong>{items[styleOf(id)][0]} · {items[styleOf(id)][colourOf(id)]}</strong>
    <button disabled={mode==='Meminta izin…'} className="dark" onClick={running?stop:start}><Camera/>{running?'Stop':'Mulai kamera'}</button>
  </div>
  <div className="roomColors" role="group" aria-label="Warna pakaian">
    {variants[styleOf(id)].map((variant,index)=><button type="button" key={variant} aria-pressed={id===variant} onClick={()=>select(variant)}>{items[styleOf(id)][index===0?1:2]}</button>)}
  </div>
  <div className="thumbs">{items.map(([name],n)=><button key={n} aria-pressed={n===styleOf(id)} onClick={()=>select(n===styleOf(id)?id:primary(n))}><ProductImage asset={n===styleOf(id)?id:primary(n)} alt={name}/></button>)}</div>
  <p>AI Pose menyesuaikan bentuk baju dengan gerakanmu. Baju asli bisa terlihat di tepi atau saat lengan menyilang. Preview AR ini tidak mengganti pakaian secara generatif atau menentukan ukuran.</p>
  <p>Video tetap di perangkat. Tanpa mikrofon. <a href="/pose/NOTICE.txt" target="_blank" rel="noopener">MediaPipe</a></p>
 </div>
}
