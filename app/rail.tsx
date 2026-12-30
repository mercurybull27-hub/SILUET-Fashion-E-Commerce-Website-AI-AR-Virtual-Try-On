'use client'
import {useLayoutEffect, useRef} from 'react'
import ProductImage from './product-image'
import {MoveHorizontal} from 'lucide-react'

import {primary,styleOf} from './fit/catalog.mjs'

type Props = {
  names: string[]
  id: number
  select: (index: number) => void
  inspect: () => void
}

export default function Rail({names, id, select, inspect}: Props) {
  const track = useRef<HTMLDivElement>(null)
  const active = styleOf(id)
  const last = names.length - 1
  const selected = useRef(active)
  const onSelect = useRef(select)
  const scrollingTo = useRef<number | null>(null)
  const initialized = useRef(false)

  useLayoutEffect(() => { onSelect.current = select })
  useLayoutEffect(() => {
    const el = track.current!
    let timer: number | undefined
    let touching = false
    const small = window.matchMedia('(max-width:650px)')
    // Snap targets keep a constant width. Only the images and hit areas move.
    function settle() {
      if (touching || !small.matches) return
      const step = el.firstElementChild!.getBoundingClientRect().width
      const next = Math.max(0, Math.min(last, Math.round(el.scrollLeft / step)))
      if (Math.abs(el.scrollLeft - next * step) >= 2) return
      // Ignore the previous gesture's trailing events after a tap or arrow press.
      if (scrollingTo.current !== null && next !== scrollingTo.current) return
      scrollingTo.current = null
      if (selected.current !== next) {
        onSelect.current(primary(next))
      }
    }
    function delayed() {
      window.clearTimeout(timer)
      timer = window.setTimeout(settle, 140)
    }
    const interrupt = () => { scrollingTo.current = null; window.clearTimeout(timer) }
    const down = () => { interrupt(); touching = true }
    const up = () => { touching = false; delayed() }
    function align() {
      if (!small.matches) { el.scrollLeft = 0; return }
      el.scrollLeft = selected.current * el.firstElementChild!.getBoundingClientRect().width
    }
    // Desktop shows all ten pieces. Scrub the selection by one slot per step.
    // Keep touch scrolling entirely native, including momentum and snap.
    let drag: {pointer:number, x:number, start:number, step:number, moved:boolean} | null = null
    let suppressClick = false
    function begin(e:PointerEvent) {
      suppressClick = false
      if (e.pointerType !== 'mouse' || e.button !== 0 || small.matches) return
      const width = el.querySelector('.front')!.clientWidth
      drag = {pointer:e.pointerId, x:e.clientX, start:selected.current,
              step:Math.max(42,width*.26), moved:false}
    }
    function move(e:PointerEvent) {
      if (!drag || drag.pointer !== e.pointerId || !(e.buttons & 1)) return
      const dx = e.clientX - drag.x
      if (!drag.moved) {
        if (Math.abs(dx) < 7) return
        drag.moved = true
        el.setPointerCapture(e.pointerId)
        el.classList.add('dragging')
      }
      const next = Math.max(0,Math.min(last,drag.start-Math.round(dx/drag.step)))
      if (selected.current !== next) onSelect.current(primary(next))
      el.style.setProperty('--pull',Math.tanh(dx/drag.step)*drag.step*.45+'px')
    }
    function end(e:PointerEvent) {
      if (!drag || drag.pointer !== e.pointerId) return
      suppressClick = drag.moved
      drag = null
      el.classList.remove('dragging')
      el.style.removeProperty('--pull')
    }
    function guard(e:MouseEvent) {
      if (suppressClick && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      suppressClick = false
    }
    el.addEventListener('pointerdown',begin)
    window.addEventListener('pointermove',move)
    window.addEventListener('pointerup',end)
    window.addEventListener('pointercancel',end)
    el.addEventListener('lostpointercapture',end)
    el.addEventListener('click',guard,true)
    const observer = new ResizeObserver(align)
    observer.observe(el)
    el.addEventListener('scroll', delayed, {passive:true})
    el.addEventListener('scrollend', settle)
    el.addEventListener('wheel', interrupt, {passive:true})
    el.addEventListener('touchstart', down, {passive:true})
    el.addEventListener('touchend', up)
    el.addEventListener('touchcancel', up)
    return () => {
      el.removeEventListener('pointerdown',begin)
      window.removeEventListener('pointermove',move)
      window.removeEventListener('pointerup',end)
      window.removeEventListener('pointercancel',end)
      el.removeEventListener('lostpointercapture',end)
      el.removeEventListener('click',guard,true)
      observer.disconnect()
      window.clearTimeout(timer)
      el.removeEventListener('scroll', delayed)
      el.removeEventListener('scrollend', settle)
      el.removeEventListener('wheel', interrupt)
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
    }
  }, [last])

  useLayoutEffect(() => {
    selected.current = active
    const el = track.current!
    if (window.matchMedia('(max-width:650px)').matches) {
      const left = active * el.firstElementChild!.getBoundingClientRect().width
      const animate = initialized.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (Math.abs(el.scrollLeft - left) > 1) {
        scrollingTo.current = active
        el.scrollTo({left, behavior:animate?'smooth':'instant'})
      } else scrollingTo.current = null
    }
    initialized.current = true
  }, [active])

  return <div className="rack" role="group" aria-label="Gantungan pakaian">
    <div className="bar"/>
    <div className="line" ref={track}>
      {names.map((name,n) => (
        <div className={'slot '+(n===active?'center':n<active?'before':'after')} key={name}>
          <button className={n===active?'chosen':''} aria-label={name} aria-pressed={n===active}
            onClick={()=>{if(n!==active)select(primary(n));else inspect()}}
            onKeyDown={event=>{
              const delta = event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0
              if(!delta)return
              event.preventDefault()
              const next=Math.max(0,Math.min(last,n+delta))
              if(next!==active)select(primary(next))
              track.current!.children[next].querySelector('button')!.focus({preventScroll:true})
            }}>
            <img className="profile" draggable={false} src={'/side-'+primary(n)+'.webp'} alt=""/>
            <ProductImage className="front" draggable={false} asset={n===active?id:primary(n)} alt=""/>
          </button>
        </div>
      ))}
    </div>
    <div className="swipeHint"><MoveHorizontal size={16}/> Geser untuk memilih</div>
  </div>
}
