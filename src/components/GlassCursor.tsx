import { useEffect, useRef } from 'react'
import { HOVER_X, HOVER_Y, PRESS, stepSpring, type Spring } from '@/components/liquid-glass/controls/glass/physics'
import { DEFAULTS, SHADOW_PAD, type GlassConfig } from '@/lib/ybouane-liquidglass/defaults'
import { renderYbouaneGlass } from '@/lib/ybouane-liquidglass/sceneCapture'

const BUBBLE_SIZE = 54

/**
 * Pure crystal-clear liquid glass droplet using the exact @ybouane/liquidglass WebGL shader.
 * Zero white border ring, zero fake red/orange tint — pure optical refraction of the live page.
 */
const CURSOR_GLASS_CONFIG: GlassConfig = {
  ...DEFAULTS,
  blurAmount: 0,
  refraction: 0.95,
  chromAberration: 0.025,
  edgeHighlight: 0.06,
  specular: 0.24,
  fresnel: 0.55,
  distortion: 0,
  cornerRadius: BUBBLE_SIZE / 2,
  zRadius: BUBBLE_SIZE / 2,
  opacity: 1.0,
  saturation: 0.04,
  tintStrength: 0,
  brightness: 0.01,
  shadowOpacity: 0.24,
  shadowSpread: 8,
  shadowOffsetY: 3,
  floating: false,
  button: false,
  bevelMode: 0,
}

export function GlassCursor() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const wrap = wrapRef.current
    const bubble = bubbleRef.current
    const canvas = canvasRef.current
    const dot = dotRef.current
    if (!finePointer || !wrap || !bubble || !canvas || !dot) return

    document.documentElement.classList.add('glass-cursor-on')

    const pad = SHADOW_PAD
    canvas.style.left = `${-pad}px`
    canvas.style.top = `${-pad}px`
    canvas.style.width = `${BUBBLE_SIZE + pad * 2}px`
    canvas.style.height = `${BUBBLE_SIZE + pad * 2}px`

    const sxSpr: Spring = { x: 1, v: 0 }
    const sySpr: Spring = { x: 1, v: 0 }
    const pressSpr: Spring = { x: 0, v: 0 }
    let targetHover = 0
    let targetPress = 0

    let tx = -200
    let ty = -200
    let bx = -200
    let by = -200
    let visible = false
    let needsPaint = false
    let cRaf: number | null = null
    let prev = performance.now()
    let destroyed = false

    const stepCursor = (now: number) => {
      cRaf = null
      if (destroyed || !visible) return

      const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000))
      prev = now

      const follow = 1 - Math.exp(-dt * 24)
      bx += (tx - bx) * follow
      by += (ty - by) * follow

      const baseScale = targetHover ? 1.18 : 1.0
      const a1 = stepSpring(sxSpr, baseScale, HOVER_X.omega, HOVER_X.zeta, dt)
      const a2 = stepSpring(sySpr, baseScale, HOVER_Y.omega, HOVER_Y.zeta, dt)
      const a3 = stepSpring(pressSpr, targetPress, PRESS.omega, PRESS.zeta, dt)
      const pScale = 1 - pressSpr.x * 0.12
      const scale = sxSpr.x * pScale

      bubble.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const boxLeft = bx - BUBBLE_SIZE / 2
      const boxTop = by - BUBBLE_SIZE / 2

      const ok = renderYbouaneGlass(canvas, boxLeft, boxTop, BUBBLE_SIZE, BUBBLE_SIZE, CURSOR_GLASS_CONFIG, dpr, {
        skip: (el) => el === wrap || wrap.contains(el),
        onStale: () => wakeCursor(true),
      })
      bubble.dataset.webgl = ok ? '1' : '0'
      needsPaint = false

      const dist = Math.hypot(tx - bx, ty - by)
      if (dist > 0.2 || a1 || a2 || a3 || needsPaint) {
        cRaf = requestAnimationFrame(stepCursor)
      }
    }

    const wakeCursor = (forcePaint = false) => {
      if (forcePaint) needsPaint = true
      if (!visible || cRaf !== null || document.hidden || destroyed) return
      prev = performance.now()
      cRaf = requestAnimationFrame(stepCursor)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      tx = e.clientX
      ty = e.clientY
      if (!visible) {
        bx = tx
        by = ty
        visible = true
        wrap.classList.add('is-visible')
      }
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`
      const target = e.target as HTMLElement | null
      const interactive = !!(
        target &&
        target.closest &&
        target.closest('a, button, [role="button"], [role="tab"], .project-card, .tool-item')
      )
      targetHover = interactive ? 1 : 0
      wrap.classList.toggle('is-hover', interactive)
      wakeCursor(true)
    }

    const onScroll = () => {
      if (visible) wakeCursor(true)
    }

    const onDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      targetPress = 1
      wrap.classList.add('is-press')
      wakeCursor(true)
    }

    const onUp = () => {
      targetPress = 0
      wrap.classList.remove('is-press')
      wakeCursor(true)
    }

    const onLeave = () => {
      visible = false
      wrap.classList.remove('is-visible', 'is-hover', 'is-press')
    }

    const onVis = () => {
      if (document.hidden && cRaf !== null) {
        cancelAnimationFrame(cRaf)
        cRaf = null
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('pointercancel', onUp, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      destroyed = true
      if (cRaf !== null) cancelAnimationFrame(cRaf)
      document.documentElement.classList.remove('glass-cursor-on')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('mouseleave', onLeave)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div
      className="yb-cursor"
      id="glassCursor"
      ref={wrapRef}
      data-yb-skip=""
      data-glass-skip=""
      aria-hidden="true"
    >
      <div className="yb-cursor-bubble" ref={bubbleRef}>
        <canvas ref={canvasRef} className="yb-cursor-canvas" />
      </div>
      <div className="yb-cursor-dot" ref={dotRef} />
    </div>
  )
}
