'use client'
import {useEffect,useRef,type ComponentPropsWithoutRef} from 'react'

// The item number is stable across the rail, Inspect and the try-on renderer.
const breton:Record<number,string>={15:'breton-ivory',19:'breton-navy'}
export function productSource(asset:number){
  return breton[asset] ? '/'+breton[asset]+'.webp' : '/'+asset+'.webp'
}

// At most one retry. Never switch colour or substitute a different garment.
export function recoverImage(el:HTMLImageElement,asset:number){
  const source=productSource(asset)
  if(el.getAttribute('src')!==source)return false
  el.src=breton[asset] ? '/'+breton[asset]+'.png' : source+'?retry=1'
  return true
}

type ProductProps=Omit<ComponentPropsWithoutRef<'img'>,'src'|'onError'> & {asset:number}
export default function ProductImage({asset,...props}:ProductProps){
  const ref=useRef<HTMLImageElement>(null)
  useEffect(()=>{
    // The first request may already have failed before React attached handlers.
    const el=ref.current
    if(el?.complete&&!el.naturalWidth)recoverImage(el,asset)
  },[asset])
  return <img {...props} ref={ref} src={productSource(asset)}
    onError={event=>recoverImage(event.currentTarget,asset)}/>
}
