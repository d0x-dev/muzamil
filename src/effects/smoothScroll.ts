// Lightweight inertia smooth-scroll engine for desktop wheel input + unified anchor scrolling.
// Leaves touch/trackpad horizontal scroll, ctrl+wheel zoom, and lightbox scrolling untouched.

let activeScrollTo: ((targetY: number) => void) | null = null

let _onScrollSync: (() => void) | null = null

export function setSmoothScrollSync(cb: (() => void) | null) {
  _onScrollSync = cb
}

export function scrollToSmooth(targetY: number) {
  if (activeScrollTo) {
    activeScrollTo(targetY)
    return
  }
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: targetY, behavior: prefersReduced ? 'instant' : 'smooth' })
}

export function initSmoothScroll(): () => void {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (prefersReduced || !finePointer) return () => {}

  let currentY = window.scrollY || 0
  let targetY = currentY
  let lastWrittenY = currentY
  let rafId: number | null = null
  let lastTime = performance.now()
  let destroyed = false

  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

  const clampY = (y: number) => Math.max(0, Math.min(maxScroll(), y))

  const tick = (now: number) => {
    rafId = null
    if (destroyed) return

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now

    // Smooth exponential damping — liquid yet responsive (no sluggish rubber-band)
    const lerp = 1 - Math.exp(-dt * 9.5)
    currentY += (targetY - currentY) * lerp

    if (Math.abs(targetY - currentY) < 0.45) {
      currentY = targetY
      lastWrittenY = currentY
      window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior })
      _onScrollSync?.()
      return
    }

    lastWrittenY = currentY
    window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior })
    _onScrollSync?.()
    rafId = requestAnimationFrame(tick)
  }

  const startLoop = () => {
    if (rafId !== null || destroyed || document.hidden) return
    lastTime = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  const syncIfExternal = () => {
    const sy = window.scrollY || 0
    if (Math.abs(sy - lastWrittenY) > 4) {
      currentY = sy
      targetY = sy
      lastWrittenY = sy
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }
  }

  const onWheel = (e: WheelEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (document.querySelector('.gallery-lightbox')) return
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    if (e.deltaY === 0) return

    // Skip if scrolling inside a scrollable nested element
    const node = e.target as HTMLElement | null
    let cur = node
    while (cur && cur !== document.body && cur !== document.documentElement) {
      const cs = getComputedStyle(cur)
      const overflowY = cs.overflowY
      if ((overflowY === 'auto' || overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 2) {
        return
      }
      cur = cur.parentElement
    }

    syncIfExternal()

    // Normalize wheel delta (px / lines / pages)
    let dy = e.deltaY
    if (e.deltaMode === 1) dy *= 32
    else if (e.deltaMode === 2) dy *= window.innerHeight

    // Ignore micro-events already super smooth? Still glide gently so wheel ticks feel velvety
    e.preventDefault()
    targetY = clampY(targetY + dy * 1.05)
    startLoop()
  }

  const onScroll = () => {
    if (rafId === null) syncIfExternal()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      window.setTimeout(() => {
        currentY = targetY = lastWrittenY = window.scrollY || 0
      }, 0)
    }
  }

  const onResize = () => {
    targetY = clampY(targetY)
    currentY = clampY(currentY)
  }

  const onVis = () => {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  activeScrollTo = (nextY: number) => {
    syncIfExternal()
    targetY = clampY(nextY)
    startLoop()
  }

  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('keydown', onKeyDown, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  document.addEventListener('visibilitychange', onVis)

  return () => {
    destroyed = true
    activeScrollTo = null
    if (rafId !== null) cancelAnimationFrame(rafId)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVis)
  }
}
