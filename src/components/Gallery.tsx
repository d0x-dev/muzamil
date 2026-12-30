import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import galleryImages from 'virtual:gallery-images'
import { GlassCard } from '@/components/liquid-glass'

interface Spring {
  x: number
  v: number
}

function stepSpring(s: Spring, target: number, omega: number, zeta: number, dt: number): boolean {
  const f = -omega * omega * (s.x - target) - 2 * zeta * omega * s.v
  s.v += f * dt
  s.x += s.v * dt
  if (Math.abs(s.x - target) < 0.01 && Math.abs(s.v) < 0.01) {
    s.x = target
    s.v = 0
    return false
  }
  return true
}

function labelFromUrl(url: string, index: number): string {
  const raw = decodeURIComponent(url.split('/').pop() ?? '')
  const cleaned = raw.replace(/(\.(jpe?g|png|webp|avif|gif))+$/i, '').replace(/[-_]+/g, ' ').trim()
  return cleaned || `Gallery photo ${index + 1}`
}

export function Gallery() {
  const sectionRef = useRef<HTMLElement>(null)
  const itemRefs = useRef<Array<HTMLElement | null>>([])
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  const items = useMemo(
    () => galleryImages.map((src, i) => ({ src, alt: labelFromUrl(src, i) })),
    [],
  )

  // Real damped harmonic oscillator springs per gallery card:
  // 1) Entrance pop/bounce when scrolled into view
  // 2) Continuous scroll-velocity parallax lag & tilt across columns
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const nodes = itemRefs.current.filter((n): n is HTMLElement => n !== null)
    if (nodes.length === 0) return

    if (prefersReducedMotion) {
      for (const el of nodes) {
        el.style.opacity = '1'
        el.style.transform = ''
      }
      return
    }

    const states = nodes.map((el, i) => ({
      el,
      col: i % 3,
      shown: false,
      enterDelay: 0,
      enterY: { x: 58, v: 0 } as Spring,
      enterScale: { x: 0.88, v: 0 } as Spring,
      enterRotX: { x: 14, v: 0 } as Spring,
      enterAlpha: { x: 0, v: 0 } as Spring,
      scrollY: { x: 0, v: 0 } as Spring,
      scrollTilt: { x: 0, v: 0 } as Spring,
    }))

    for (const s of states) {
      s.el.style.opacity = '0'
      s.el.style.transform = 'perspective(900px) translate3d(0, 58px, 0) rotateX(14deg) scale(0.88)'
    }

    let rafId: number | null = null
    let lastTime = performance.now()
    let lastScroll = window.scrollY || 0
    let scrollVel = 0

    const tick = (now: number) => {
      rafId = null
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      // Smoothly decay scroll velocity impulse
      scrollVel *= Math.exp(-dt * 7.5)
      const clampedVel = Math.max(-1800, Math.min(1800, scrollVel))

      let active = Math.abs(scrollVel) > 6
      for (const s of states) {
        if (s.shown && s.enterDelay > 0) {
          s.enterDelay = Math.max(0, s.enterDelay - dt)
          active = true
        }

        const entering = s.shown && s.enterDelay <= 0
        const a1 = entering ? stepSpring(s.enterY, 0, 12.5, 0.56, dt) : false
        const a2 = entering ? stepSpring(s.enterScale, 1, 13.0, 0.58, dt) : false
        const a3 = entering ? stepSpring(s.enterRotX, 0, 11.5, 0.55, dt) : false
        const a4 = entering ? stepSpring(s.enterAlpha, 1, 10.5, 0.85, dt) : false

        // Staggered column parallax & gentle bounce driven by live scroll speed
        const colWeight = s.col === 1 ? -1.15 : s.col === 2 ? 1.25 : 0.72
        const targetOffset = Math.max(-34, Math.min(34, (clampedVel / 1800) * 32 * colWeight))
        const targetTilt = Math.max(-6, Math.min(6, (clampedVel / 1800) * 5.5 * (s.col === 1 ? -1 : 1)))

        const b1 = stepSpring(s.scrollY, targetOffset, 10.5, 0.52, dt)
        const b2 = stepSpring(s.scrollTilt, targetTilt, 11.5, 0.54, dt)

        const ty = s.enterY.x + s.scrollY.x
        const rx = s.enterRotX.x + s.scrollTilt.x
        const sc = s.enterScale.x
        const op = Math.max(0, Math.min(1, s.enterAlpha.x))

        if (a1 || a2 || a3 || a4 || b1 || b2 || Math.abs(ty) > 0.05 || Math.abs(rx) > 0.05) {
          s.el.style.transform = `perspective(900px) translate3d(0, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${sc.toFixed(4)})`
          s.el.style.opacity = op.toFixed(3)
        } else if (entering) {
          s.el.style.transform = ''
          s.el.style.opacity = '1'
        }

        if (a1 || a2 || a3 || a4 || b1 || b2) active = true
      }

      if (active) {
        rafId = requestAnimationFrame(tick)
      }
    }

    const wake = () => {
      if (rafId !== null || document.hidden) return
      lastTime = performance.now()
      rafId = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(
      (entries) => {
        let idxInBatch = 0
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const st = states.find((s) => s.el === entry.target)
          if (st && !st.shown) {
            st.shown = true
            st.enterDelay = Math.min(0.28, idxInBatch * 0.07)
            idxInBatch++
            io.unobserve(entry.target)
          }
        }
        wake()
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )

    for (const s of states) io.observe(s.el)

    let lastScrollTime = performance.now()
    const onScroll = () => {
      const now = performance.now()
      const y = window.scrollY || 0
      const dt = Math.max(0.008, (now - lastScrollTime) / 1000)
      scrollVel = (y - lastScroll) / dt
      lastScroll = y
      lastScrollTime = now
      wake()
    }

    const onVis = () => {
      if (document.hidden && rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVis)

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [items.length])

  // Keyboard controls for lightbox
  useEffect(() => {
    if (lightboxIdx === null || items.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null)
      else if (e.key === 'ArrowRight') setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % items.length))
      else if (e.key === 'ArrowLeft')
        setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + items.length) % items.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIdx, items.length])

  return (
    <section id="gallery" ref={sectionRef} className="section">
      <h2 className="section-title">Gallery</h2>

      {items.length === 0 ? (
        <div
          ref={(el) => {
            itemRefs.current[0] = el
          }}
          className="gallery-spring-item"
        >
          <GlassCard surface="hybrid" tintAmount="default" className="gallery-empty rounded-[18px]">
            <svg
              className="gallery-empty-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="m21 15-5-5L5 21" />
            </svg>
            <p className="gallery-empty-title">No photos in Gallery yet</p>
            <p className="gallery-empty-desc">
              Drop <code>.jpg</code>, <code>.png</code>, <code>.webp</code>, or <code>.avif</code> images into{' '}
              <code>/gallery</code> in the project root and rebuild — they will appear here automatically.
            </p>
          </GlassCard>
        </div>
      ) : (
        <div className="gallery-grid">
          {items.map((item, idx) => (
            <button
              key={item.src}
              type="button"
              ref={(el) => {
                itemRefs.current[idx] = el
              }}
              className="gallery-card gallery-spring-item"
              onClick={() => setLightboxIdx(idx)}
              aria-label={`View ${item.alt}`}
            >
              <img src={item.src} alt={item.alt} crossOrigin="anonymous" loading="lazy" />
              <span className="gallery-caption">{item.alt}</span>
            </button>
          ))}
        </div>
      )}

      {lightboxIdx !== null &&
        items[lightboxIdx] &&
        createPortal(
          <div
            className="gallery-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={items[lightboxIdx].alt}
            onClick={() => setLightboxIdx(null)}
          >
            <button
              type="button"
              className="gallery-lb-btn gallery-lb-close"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close gallery preview"
            >
              ×
            </button>
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  className="gallery-lb-btn gallery-lb-prev"
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxIdx((lightboxIdx - 1 + items.length) % items.length)
                  }}
                  aria-label="Previous photo"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="gallery-lb-btn gallery-lb-next"
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxIdx((lightboxIdx + 1) % items.length)
                  }}
                  aria-label="Next photo"
                >
                  ›
                </button>
              </>
            )}
            <img
              src={items[lightboxIdx].src}
              alt={items[lightboxIdx].alt}
              className="gallery-lb-img"
              crossOrigin="anonymous"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body,
        )}
    </section>
  )
}
