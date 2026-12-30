import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

interface SplashParticle {
  ox: number
  oy: number
  sx: number
  sy: number
  sz: number
  gold: boolean
}

/**
 * Cinema-grade automotive liquid-gold splash intro:
 * - Obsidian stage with pulsing molten amber bloom
 * - Precision circular gauge SVG arc + 00 -> 100 counter
 * - Dotted particle-matrix "MM" monogram converging from swirling amber sparks
 * - Diagonal liquid-gold light sweep
 * - Dual satin curtain split reveal synced with the hero opening timeline
 */
export function SplashIntro() {
  const [done, setDone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const ringTicksRef = useRef<SVGCircleElement>(null)
  const pctRef = useRef<HTMLSpanElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const sheenRef = useRef<HTMLDivElement>(null)
  const centerRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLDivElement>(null)
  const subRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLDivElement>(null)
  const topCurtainRef = useRef<HTMLDivElement>(null)
  const botCurtainRef = useRef<HTMLDivElement>(null)
  const seamRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (done) {
      document.documentElement.dataset.splash = 'revealed'
      window.dispatchEvent(new CustomEvent('splash:reveal'))
      return
    }

    const root = rootRef.current
    const canvas = canvasRef.current
    if (!root || !canvas) {
      document.documentElement.dataset.splash = 'revealed'
      window.dispatchEvent(new CustomEvent('splash:reveal'))
      setDone(true)
      return
    }

    let revealed = false
    let closed = false
    const fireReveal = () => {
      if (revealed) return
      revealed = true
      document.documentElement.dataset.splash = 'revealed'
      if (root) root.style.pointerEvents = 'none'
      window.dispatchEvent(new CustomEvent('splash:reveal'))
    }

    // Build dotted particle-matrix "MM" monogram sized proportionally inside the r=98 ring
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const emblemPx = Math.max(200, Math.min(248, window.innerWidth * 0.52))
    const size = Math.round(emblemPx * 0.78)
    canvas.width = Math.round(size * dpr)
    canvas.height = Math.round(size * dpr)
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
    const ctx = canvas.getContext('2d')

    const particles: SplashParticle[] = []
    if (ctx) {
      const off = document.createElement('canvas')
      off.width = size
      off.height = size
      const octx = off.getContext('2d')
      if (octx) {
        const fs = Math.round(size * 0.41)
        octx.font = `700 ${fs}px "Albert Sans", system-ui, sans-serif`
        octx.fillStyle = '#ffffff'
        octx.textAlign = 'center'
        octx.textBaseline = 'middle'
        octx.fillText('MM', size / 2, size / 2 + 2)
        const data = octx.getImageData(0, 0, size, size).data
        const step = size >= 170 ? 4 : 3
        for (let y = 0; y < size; y += step) {
          for (let x = 0; x < size; x += step) {
            const a = data[(y * size + x) * 4 + 3]
            if (a > 120) {
              const ang = Math.random() * Math.PI * 2
              const dist = size * (0.42 + Math.random() * 0.65)
              particles.push({
                ox: x,
                oy: y,
                sx: size / 2 + Math.cos(ang) * dist,
                sy: size / 2 + Math.sin(ang) * dist,
                sz: step * (0.58 + Math.random() * 0.14),
                gold: Math.random() < 0.34,
              })
            }
          }
        }
      }
    }

    // Extra subtle ambient sparks orbiting the monogram
    const sparks = Array.from({ length: 28 }, (_, i) => {
      const ang = (i / 28) * Math.PI * 2 + Math.random() * 0.2
      const r0 = size * (0.38 + Math.random() * 0.18)
      return { ang, r0, sz: 1.5 + Math.random() * 1.8, speed: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.8) }
    })

    const state = { morph: 0, dissolve: 0, spin: 0, pct: 0 }

    const drawFrame = () => {
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, size, size)

      // Orbiting golden micro sparks
      const sparkAlpha = Math.max(0, Math.min(1, state.morph * 1.4) * (1 - state.dissolve))
      if (sparkAlpha > 0.01) {
        for (const sp of sparks) {
          const a = sp.ang + state.spin * sp.speed
          const r = sp.r0 * (0.88 + 0.18 * (1 - state.morph)) + state.dissolve * size * 0.45
          const x = size / 2 + Math.cos(a) * r
          const y = size / 2 + Math.sin(a) * r
          ctx.fillStyle = `rgba(255, 196, 68, ${(sparkAlpha * 0.65).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(x, y, sp.sz, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Dotted monogram particles converging into place -> dissolving outward on reveal
      const m = state.morph
      const dis = state.dissolve
      for (const p of particles) {
        const bx = p.sx + (p.ox - p.sx) * m
        const by = p.sy + (p.oy - p.sy) * m
        const dx = bx - size / 2
        const dy = by - size / 2
        const x = bx + dx * dis * 0.95
        const y = by + dy * dis * 0.95 - dis * 28
        const alpha = Math.max(0, Math.min(1, 0.15 + m * 0.85) * (1 - dis))
        if (alpha <= 0.02) continue
        if (p.gold || m < 0.88 || dis > 0.08) {
          const mix = Math.min(1, (1 - m) * 1.4 + dis * 1.2 + (p.gold ? 0.35 : 0))
          const r = 255
          const g = Math.round(255 - 65 * mix)
          const b = Math.round(255 - 195 * mix)
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`
        } else {
          ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`
        }
        const s = p.sz * (1 + dis * 0.5)
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
      }
    }

    drawFrame()

    const ring = ringRef.current
    const ringLen = ring ? ring.getTotalLength() : 0
    if (ring && ringLen) {
      ring.style.strokeDasharray = `${ringLen}`
      ring.style.strokeDashoffset = `${ringLen}`
    }

    // Lock root + body scrolling while curtains are closed (hides desktop scrollbar)
    const prevHtmlOverflow = document.documentElement.style.overflow
    const prevBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    const restoreScroll = () => {
      document.documentElement.style.overflow = prevHtmlOverflow
      document.body.style.overflow = prevBodyOverflow
    }

    const ctxGsap = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (closed) return
          closed = true
          restoreScroll()
          fireReveal()
          setDone(true)
        },
      })

      // 1. Ambient molten amber bloom + faint gauge ring fade-in
      tl.fromTo(
        glowRef.current,
        { scale: 0.35, opacity: 0 },
        { scale: 1.05, opacity: 1, duration: 0.9, ease: 'power3.out' },
        0,
      )
      tl.fromTo(
        ringTicksRef.current,
        { opacity: 0, scale: 0.82, svgOrigin: '120 120' },
        { opacity: 0.45, scale: 1, duration: 0.55, ease: 'power2.out' },
        0.05,
      )

      // 2. Particle "MM" convergence + gauge arc trace + counter 00 -> 100
      tl.to(
        state,
        {
          morph: 1,
          spin: 2.2,
          duration: 0.92,
          ease: 'expo.out',
          onUpdate: drawFrame,
        },
        0.06,
      )
      if (ring && ringLen) {
        tl.to(
          ring,
          {
            strokeDashoffset: 0,
            duration: 1.02,
            ease: 'power3.inOut',
          },
          0.08,
        )
      }
      tl.to(
        state,
        {
          pct: 100,
          duration: 1.02,
          ease: 'power3.inOut',
          onUpdate: () => {
            if (pctRef.current) {
              pctRef.current.textContent = String(Math.round(state.pct)).padStart(3, '0')
            }
          },
        },
        0.08,
      )

      // 3. Tracked name & tagline reveal from masked clip
      tl.fromTo(
        wordRef.current,
        { yPercent: 115, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.58, ease: 'power3.out' },
        0.34,
      )
      tl.fromTo(
        subRef.current,
        { yPercent: 115, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.54, ease: 'power3.out' },
        0.46,
      )
      tl.fromTo(
        counterRef.current,
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out' },
        0.12,
      )

      // 4. Diagonal liquid-gold light sweep across the emblem
      tl.fromTo(
        sheenRef.current,
        { xPercent: -140, opacity: 0 },
        {
          keyframes: [
            { xPercent: -10, opacity: 0.9, duration: 0.28, ease: 'power2.in' },
            { xPercent: 140, opacity: 0, duration: 0.3, ease: 'power2.out' },
          ],
        },
        0.78,
      )

      // 5. Monogram bursts outward + golden horizon seam flashes across center
      tl.to(
        state,
        {
          dissolve: 1,
          spin: 3.1,
          duration: 0.48,
          ease: 'power2.in',
          onUpdate: drawFrame,
        },
        1.14,
      )
      tl.to(
        centerRef.current,
        { scale: 1.12, opacity: 0, duration: 0.44, ease: 'power3.in' },
        1.14,
      )
      tl.fromTo(
        seamRef.current,
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 1, duration: 0.34, ease: 'expo.out' },
        1.16,
      )

      // 6. Trigger hero opening animations & peel twin obsidian curtains apart
      tl.add(() => {
        fireReveal()
      }, 1.28)
      tl.to(
        seamRef.current,
        { opacity: 0, duration: 0.28, ease: 'power2.out' },
        1.34,
      )
      tl.to(
        topCurtainRef.current,
        { yPercent: -102, duration: 0.72, ease: 'expo.inOut' },
        1.28,
      )
      tl.to(
        botCurtainRef.current,
        { yPercent: 102, duration: 0.72, ease: 'expo.inOut' },
        1.28,
      )
    }, root)

    // Allow instant skip with Escape
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        ctxGsap.revert()
        closed = true
        restoreScroll()
        fireReveal()
        setDone(true)
      }
    }
    window.addEventListener('keydown', onKey)

    // Generous failsafe so slow devices / heavy WebGL startup never truncate the curtain split
    const failsafe = window.setTimeout(() => {
      if (!closed) {
        ctxGsap.revert()
        closed = true
        restoreScroll()
        fireReveal()
        setDone(true)
      }
    }, 6500)

    return () => {
      window.clearTimeout(failsafe)
      window.removeEventListener('keydown', onKey)
      restoreScroll()
      ctxGsap.revert()
    }
  }, [done])

  if (done) return null

  return (
    <div ref={rootRef} className="splash-intro" aria-hidden="true">
      <div ref={topCurtainRef} className="splash-curtain splash-curtain-top" />
      <div ref={botCurtainRef} className="splash-curtain splash-curtain-bot" />
      <div ref={seamRef} className="splash-seam" />

      <div ref={centerRef} className="splash-stage">
        <div ref={glowRef} className="splash-glow" />

        <div className="splash-emblem">
          <svg className="splash-ring-svg" viewBox="0 0 240 240">
            <defs>
              <linearGradient id="splashGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ff6b35" />
                <stop offset="50%" stopColor="#FFB800" />
                <stop offset="100%" stopColor="#ffe58a" />
              </linearGradient>
            </defs>
            <circle
              ref={ringTicksRef}
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1"
              strokeDasharray="2 7"
            />
            <circle
              cx="120"
              cy="120"
              r="98"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.5"
            />
            <circle
              ref={ringRef}
              cx="120"
              cy="120"
              r="98"
              fill="none"
              stroke="url(#splashGold)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="616"
              strokeDashoffset="616"
              transform="rotate(-90 120 120)"
            />
          </svg>

          <canvas ref={canvasRef} className="splash-canvas" />
          <div ref={sheenRef} className="splash-sheen" />
        </div>

        <div className="splash-mask">
          <div ref={wordRef} className="splash-word">
            MUZAMIL MAJEED
          </div>
        </div>
        <div className="splash-mask">
          <div ref={subRef} className="splash-sub">
            AUTOMOTIVE SALES &amp; MARKETING
          </div>
        </div>
        <div ref={counterRef} className="splash-counter">
          <span ref={pctRef}>000</span>
          <span className="splash-pct-mark">%</span>
        </div>
      </div>
    </div>
  )
}
