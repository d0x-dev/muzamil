import { useEffect, useRef, type ReactNode } from 'react'
import { DEFAULTS, SHADOW_PAD, type GlassConfig } from '@/lib/ybouane-liquidglass/defaults'
import { renderYbouaneGlass } from '@/lib/ybouane-liquidglass/sceneCapture'

export interface YbouaneNavItem<T extends string> {
  value: T
  label: string
  icon: ReactNode
}

interface YbouaneNavBarProps<T extends string> {
  items: readonly YbouaneNavItem<T>[]
  value: T
  onValueChange: (value: T) => void
  'aria-label': string
}

/**
 * Bubble liquid glass config for the WHOLE navbar track — matches GlassCursor's crystal-clear
 * @ybouane/liquidglass optics (strong bevel refraction, glossy specular highlights, subtle
 * chromatic dispersion, crisp rim, zero foggy blur).
 */
const TRACK_GLASS_CONFIG: GlassConfig = {
  ...DEFAULTS,
  blurAmount: 0,
  refraction: 0.92,
  chromAberration: 0.035,
  edgeHighlight: 0.14,
  specular: 0.24,
  fresnel: 0.72,
  distortion: 0,
  cornerRadius: 15,
  zRadius: 18,
  opacity: 1.0,
  saturation: 0.08,
  tintStrength: 0,
  brightness: 0.03,
  shadowOpacity: 0.28,
  shadowSpread: 10,
  shadowOffsetY: 3,
  floating: false,
  button: false,
  bevelMode: 0,
}

/**
 * Active slot indicator tile sitting on top of the liquid glass track (glass-on-glass).
 */
const INDICATOR_CONFIG: GlassConfig = {
  ...DEFAULTS,
  blurAmount: 0,
  refraction: 0.50,
  chromAberration: 0.045,
  edgeHighlight: 0.28,
  specular: 0.22,
  fresnel: 1.0,
  distortion: 0,
  cornerRadius: 12,
  zRadius: 11,
  opacity: 1.0,
  saturation: 0.08,
  tintStrength: 0,
  brightness: 0.06,
  shadowOpacity: 0.30,
  shadowSpread: 8,
  shadowOffsetY: 1,
  floating: false,
  button: false,
  bevelMode: 0,
}

const TRACK_SCRIM = 'rgba(0, 0, 0, 0.10)'
const TRACK_RADIUS = 15

/**
 * Evaluate cubic-bezier(0.65, 0, 0.35, 1) — the exact easing from ybouane/liquidglass demo.
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export function YbouaneNavBar<T extends string>({
  items,
  value,
  onValueChange,
  'aria-label': ariaLabel,
}: YbouaneNavBarProps<T>) {
  const navRef = useRef<HTMLElement>(null)
  const trackCanvasRef = useRef<HTMLCanvasElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const itemsRef = useRef(items)
  itemsRef.current = items
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  )
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex
  const onValueChangeRef = useRef(onValueChange)
  onValueChangeRef.current = onValueChange

  const animRef = useRef<{
    currentSlot: number
    fromSlot: number
    toSlot: number
    startTime: number
    animating: boolean
    dragging: boolean
    dragSlot: number
    scheduleRender: () => void
  }>({
    currentSlot: activeIndex,
    fromSlot: activeIndex,
    toSlot: activeIndex,
    startTime: 0,
    animating: false,
    dragging: false,
    dragSlot: activeIndex,
    scheduleRender: () => {},
  })

  // Trigger smooth slide when activeIndex changes (from click or scroll spy)
  useEffect(() => {
    const st = animRef.current
    if (st.dragging) return
    if (st.toSlot === activeIndex && (st.animating || Math.abs(st.currentSlot - activeIndex) < 0.001)) {
      return
    }
    st.fromSlot = st.currentSlot
    st.toSlot = activeIndex
    st.startTime = performance.now()
    st.animating = true
    st.scheduleRender()
  }, [activeIndex])

  useEffect(() => {
    const nav = navRef.current
    const trackCanvas = trackCanvasRef.current
    const indicator = indicatorRef.current
    const canvas = canvasRef.current
    if (!nav || !trackCanvas || !indicator || !canvas) return

    let rafId: number | null = null
    let dirty = true
    let destroyed = false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const render = (now: number) => {
      rafId = null
      if (destroyed) return

      const st = animRef.current
      const navRect = nav.getBoundingClientRect()
      const count = itemsRef.current.length
      if (navRect.width < 10 || navRect.height < 10 || count === 0) return

      let slotPos = st.currentSlot
      let keepGoing = false

      if (st.dragging) {
        slotPos = st.dragSlot
        st.currentSlot = slotPos
        dirty = true
      } else if (st.animating) {
        if (reduced) {
          slotPos = st.toSlot
          st.currentSlot = slotPos
          st.animating = false
        } else {
          const p = Math.min(1, (now - st.startTime) / 420)
          slotPos = st.fromSlot + (st.toSlot - st.fromSlot) * easeInOutCubic(p)
          st.currentSlot = slotPos
          if (p < 1) {
            keepGoing = true
            dirty = true
          } else {
            st.animating = false
          }
        }
      } else {
        st.currentSlot = st.toSlot
        slotPos = st.toSlot
      }

      if (!dirty) return
      dirty = false

      const slotW = navRect.width / count
      const indH = navRect.height
      const indLeft = navRect.left + slotPos * slotW
      const indTop = navRect.top
      const relX = slotPos * slotW

      indicator.style.width = `${slotW}px`
      indicator.style.height = `${indH}px`
      indicator.style.transform = `translate3d(${relX.toFixed(2)}px, 0, 0)`

      const pad = SHADOW_PAD
      trackCanvas.style.left = `${-pad}px`
      trackCanvas.style.top = `${-pad}px`
      trackCanvas.style.width = `${navRect.width + pad * 2}px`
      trackCanvas.style.height = `${indH + pad * 2}px`

      canvas.style.left = `${-pad}px`
      canvas.style.top = `${-pad}px`
      canvas.style.width = `${slotW + pad * 2}px`
      canvas.style.height = `${indH + pad * 2}px`

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const skipSelf = (el: Element) => el === nav || nav.contains(el)

      // Pass 1: Render the bubble liquid glass effect across the ENTIRE navbar track.
      const trackOk = renderYbouaneGlass(
        trackCanvas,
        navRect.left,
        navRect.top,
        navRect.width,
        indH,
        TRACK_GLASS_CONFIG,
        dpr,
        {
          skip: skipSelf,
          onStale: () => scheduleRender(),
          afterDom: (ctx, originLeft, originTop) => {
            const tx = navRect.left - originLeft
            const ty = navRect.top - originTop
            ctx.save()
            ctx.beginPath()
            ctx.roundRect(tx, ty, navRect.width, indH, TRACK_RADIUS)
            ctx.fillStyle = TRACK_SCRIM
            ctx.fill()
            ctx.restore()
          },
        },
      )
      nav.dataset.webgl = trackOk ? '1' : '0'

      // Pass 2: Render the active slot tile on top (glass-on-glass compositing of the track canvas).
      const indOk = renderYbouaneGlass(canvas, indLeft, indTop, slotW, indH, INDICATOR_CONFIG, dpr, {
        skip: skipSelf,
        onStale: () => scheduleRender(),
        afterDom: (ctx, originLeft, originTop) => {
          const tx = navRect.left - originLeft
          const ty = navRect.top - originTop
          ctx.save()
          ctx.beginPath()
          ctx.roundRect(tx, ty, navRect.width, indH, TRACK_RADIUS)
          ctx.clip()
          if (trackOk) {
            ctx.drawImage(
              trackCanvas,
              tx - pad,
              ty - pad,
              navRect.width + pad * 2,
              indH + pad * 2,
            )
          } else {
            ctx.fillStyle = TRACK_SCRIM
            ctx.fillRect(tx, ty, navRect.width, indH)
          }
          ctx.restore()
        },
      })

      indicator.dataset.webgl = indOk ? '1' : '0'

      if (keepGoing) {
        rafId = requestAnimationFrame(render)
      }
    }

    const scheduleRender = () => {
      dirty = true
      if (rafId !== null || destroyed) return
      rafId = requestAnimationFrame(render)
    }
    animRef.current.scheduleRender = scheduleRender

    // Initial paints + resync after delayed GSAP opening animation lands post-splash
    scheduleRender()
    const settleTimer = window.setTimeout(scheduleRender, 280)
    const settleTimer2 = window.setTimeout(scheduleRender, 1080)
    let splashT1: number | undefined
    let splashT2: number | undefined
    const onSplashReveal = () => {
      scheduleRender()
      splashT1 = window.setTimeout(scheduleRender, 520)
      splashT2 = window.setTimeout(scheduleRender, 1000)
    }
    window.addEventListener('splash:reveal', onSplashReveal, { once: true })

    const onScroll = () => scheduleRender()
    const onResize = () => scheduleRender()
    const onLoad = () => scheduleRender()

    // Re-render while user interacts with cloth/particles near the navbar
    let pointerRaf: number | null = null
    const onPointerDown = () => {
      const start = performance.now()
      const tick = (t: number) => {
        if (destroyed) return
        scheduleRender()
        if (t - start < 900) pointerRaf = requestAnimationFrame(tick)
        else pointerRaf = null
      }
      if (pointerRaf !== null) cancelAnimationFrame(pointerRaf)
      pointerRaf = requestAnimationFrame(tick)
    }

    // Smooth pointer drag across the glass nav slots
    let dragPointerId = -1
    let dragStartX = 0
    let dragged = false
    const onNavDown = (e: PointerEvent) => {
      if (e.button !== 0 || dragPointerId !== -1) return
      dragPointerId = e.pointerId
      dragStartX = e.clientX
      dragged = false
      window.addEventListener('pointermove', onNavMove)
      window.addEventListener('pointerup', onNavUp)
      window.addEventListener('pointercancel', onNavUp)
    }
    const onNavMove = (e: PointerEvent) => {
      if (e.pointerId !== dragPointerId) return
      const rect = nav.getBoundingClientRect()
      const count = itemsRef.current.length
      if (count <= 0 || rect.width <= 0) return
      if (!dragged && Math.abs(e.clientX - dragStartX) < 5) return
      dragged = true
      const slotW = rect.width / count
      const raw = (e.clientX - rect.left) / slotW - 0.5
      const clamped = Math.max(0, Math.min(count - 1, raw))
      animRef.current.dragging = true
      animRef.current.dragSlot = clamped
      animRef.current.animating = false
      scheduleRender()
    }
    const onNavUp = (e: PointerEvent) => {
      if (e.pointerId !== dragPointerId) return
      dragPointerId = -1
      window.removeEventListener('pointermove', onNavMove)
      window.removeEventListener('pointerup', onNavUp)
      window.removeEventListener('pointercancel', onNavUp)
      if (!dragged) return
      const st = animRef.current
      const count = itemsRef.current.length
      const targetIdx = Math.max(0, Math.min(count - 1, Math.round(st.dragSlot)))
      st.dragging = false
      st.fromSlot = st.dragSlot
      st.toSlot = targetIdx
      st.startTime = performance.now()
      st.animating = true
      scheduleRender()
      const item = itemsRef.current[targetIdx]
      if (item) onValueChangeRef.current(item.value)
    }

    const ro = new ResizeObserver(() => scheduleRender())
    ro.observe(nav)

    const bgImg = document.querySelector<HTMLImageElement>('.full-page-bg img')
    bgImg?.addEventListener('load', onLoad)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('load', onLoad)
    window.addEventListener('pointerup', onPointerDown, { passive: true })
    nav.addEventListener('pointerdown', onNavDown)

    return () => {
      destroyed = true
      if (rafId !== null) cancelAnimationFrame(rafId)
      if (pointerRaf !== null) cancelAnimationFrame(pointerRaf)
      window.clearTimeout(settleTimer)
      window.clearTimeout(settleTimer2)
      if (splashT1 !== undefined) window.clearTimeout(splashT1)
      if (splashT2 !== undefined) window.clearTimeout(splashT2)
      window.removeEventListener('splash:reveal', onSplashReveal)
      ro.disconnect()
      bgImg?.removeEventListener('load', onLoad)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('load', onLoad)
      window.removeEventListener('pointerup', onPointerDown)
      window.removeEventListener('pointermove', onNavMove)
      window.removeEventListener('pointerup', onNavUp)
      window.removeEventListener('pointercancel', onNavUp)
      nav.removeEventListener('pointerdown', onNavDown)
    }
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const last = items.length - 1
    let next = -1
    if (e.key === 'ArrowRight') next = idx === last ? 0 : idx + 1
    else if (e.key === 'ArrowLeft') next = idx === 0 ? last : idx - 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = last
    if (next >= 0) {
      e.preventDefault()
      onValueChange(items[next].value)
      const btn = navRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]
      btn?.focus()
    }
  }

  return (
    <nav
      ref={navRef}
      role="tablist"
      aria-label={ariaLabel}
      data-glass-skip=""
      className="yb-nav"
      style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
    >
      {/* Full-bar @ybouane/liquidglass WebGL bubble glass surface */}
      <canvas ref={trackCanvasRef} className="yb-nav-track-canvas" aria-hidden="true" />

      {items.map((item, idx) => {
        const selected = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={item.label}
            title={item.label}
            tabIndex={selected ? 0 : -1}
            className="yb-nav-tab"
            onClick={() => onValueChange(item.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
          >
            <span className="yb-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
          </button>
        )
      })}

      {/* Exact @ybouane/liquidglass WebGL indicator tile */}
      <div ref={indicatorRef} className="yb-nav-indicator" aria-hidden="true">
        <canvas ref={canvasRef} className="yb-nav-canvas" />
      </div>
    </nav>
  )
}
