import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Master GSAP + ScrollTrigger choreography for the portfolio:
 * - Opening hero timeline (header, portrait ring, ambient orbs float, subtitle, contact cascade, navbar lift)
 * - Scroll-triggered card/pill reveals across every section (clearProps so hover/cloth transforms stay clean)
 * - Animated stat counters (0 -> target+)
 * - Continuous scrubbed ScrollTrigger parallax on Key Focus photos
 *
 * Uses `gsap.matchMedia()` so reduced-motion users get zero forced motion.
 */
export function initGsapAnimations(): () => void {
  const mm = gsap.matchMedia()

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // ── 1. OPENING HERO TIMELINE (synced with splash curtain reveal) ──
    const intro = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })

    intro
      .from('.header', {
        y: -22,
        opacity: 0,
        duration: 0.65,
        clearProps: 'transform,opacity',
      })
      .from(
        '.profile-picture-container',
        {
          scale: 0.8,
          rotation: -4,
          opacity: 0,
          duration: 0.85,
          ease: 'back.out(1.5)',
          clearProps: 'transform,opacity',
        },
        0.06,
      )
      .from(
        '.floating-orbs .orb',
        {
          scale: 0,
          opacity: 0,
          duration: 0.75,
          stagger: 0.09,
          ease: 'back.out(2)',
          clearProps: 'opacity',
        },
        0.2,
      )
      .from(
        '.hero .subtitle',
        {
          y: 20,
          opacity: 0,
          duration: 0.6,
          clearProps: 'transform,opacity',
        },
        0.14,
      )
      .from(
        '.hero .contact-item',
        {
          y: 18,
          opacity: 0,
          duration: 0.55,
          stagger: 0.065,
          clearProps: 'transform,opacity',
        },
        0.26,
      )
      .fromTo(
        '.yb-nav',
        { xPercent: -50, y: 36, scale: 0.92, opacity: 0 },
        {
          xPercent: -50,
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.78,
          ease: 'back.out(1.45)',
          clearProps: 'transform,opacity',
        },
        0.16,
      )

    let playedIntro = false
    const playIntro = () => {
      if (playedIntro) return
      playedIntro = true
      intro.play(0)
    }
    const onSplashReveal = () => playIntro()
    if (document.documentElement.dataset.splash === 'revealed') {
      playIntro()
    } else {
      window.addEventListener('splash:reveal', onSplashReveal, { once: true })
    }
    const introFallback = window.setTimeout(playIntro, 7000)

    // Subtle continuous ambient float on the 3 profile orbs
    gsap.utils.toArray<HTMLElement>('.floating-orbs .orb').forEach((orb, idx) => {
      gsap.to(orb, {
        y: idx % 2 === 0 ? -12 : 10,
        x: idx === 1 ? 8 : -7,
        rotation: idx % 2 === 0 ? 6 : -6,
        duration: 2.8 + idx * 0.55,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        delay: 0.95 + idx * 0.2,
      })
    })

    // ── 2. SUMMARY PARAGRAPHS ─────────────────────────────────────
    gsap.from('.summary-text p', {
      y: 28,
      opacity: 0,
      duration: 0.68,
      stagger: 0.1,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.summary-text',
        start: 'top 86%',
        once: true,
      },
    })

    // ── 3. STATS STRIP POP + NUMBER COUNT-UP ──────────────────────
    gsap.from('.stat-item', {
      y: 36,
      scale: 0.88,
      opacity: 0,
      duration: 0.72,
      stagger: 0.1,
      ease: 'back.out(1.6)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.stats-strip',
        start: 'top 88%',
        once: true,
      },
    })

    gsap.utils.toArray<HTMLElement>('.stat-num[data-target]').forEach((el) => {
      const target = Number(el.dataset.target || '0')
      if (!target) return
      const counter = { val: 0 }
      gsap.to(counter, {
        val: target,
        duration: 1.25,
        ease: 'power2.out',
        snap: { val: 1 },
        onUpdate: () => {
          el.textContent = `${Math.round(counter.val)}+`
        },
        scrollTrigger: {
          trigger: '.stats-strip',
          start: 'top 88%',
          once: true,
        },
      })
    })

    // ── 4. WORK EXPERIENCE TIMELINE ───────────────────────────────
    gsap.utils.toArray<HTMLElement>('.experience-item').forEach((item, i) => {
      gsap.from(item, {
        x: -34,
        y: 22,
        opacity: 0,
        duration: 0.72,
        delay: i * 0.06,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: item,
          start: 'top 88%',
          once: true,
        },
      })
    })

    // ── 5. KEY FOCUS AREAS (3D lift + scrubbed photo parallax) ───
    gsap.from('.project-card', {
      y: 52,
      rotationX: 11,
      scale: 0.92,
      transformPerspective: 1000,
      opacity: 0,
      duration: 0.8,
      stagger: 0.1,
      ease: 'back.out(1.25)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.projects-grid',
        start: 'top 86%',
        once: true,
      },
    })

    gsap.utils.toArray<HTMLImageElement>('.project-card img').forEach((img) => {
      gsap.fromTo(
        img,
        { yPercent: -5 },
        {
          yPercent: 5,
          ease: 'none',
          scrollTrigger: {
            trigger: img.parentElement,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.7,
          },
        },
      )
    })

    // ── 6. SKILLS TAGS WAVE ───────────────────────────────────────
    gsap.from('.skills-tags span', {
      scale: 0.76,
      y: 20,
      opacity: 0,
      duration: 0.55,
      stagger: { amount: 0.45, from: 'start' },
      ease: 'back.out(1.85)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.skills-tags',
        start: 'top 88%',
        once: true,
      },
    })

    // ── 7. TOOLS GRID CARDS ───────────────────────────────────────
    gsap.from('.tool-item', {
      y: 42,
      scale: 0.86,
      rotationX: 8,
      transformPerspective: 900,
      opacity: 0,
      duration: 0.68,
      stagger: { amount: 0.36, from: 'start' },
      ease: 'back.out(1.45)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.tools-grid',
        start: 'top 88%',
        once: true,
      },
    })

    // ── 8. CERTIFICATION BADGES ───────────────────────────────────
    gsap.from('.cert-badge', {
      scale: 0.82,
      y: 18,
      opacity: 0,
      duration: 0.58,
      stagger: 0.08,
      ease: 'back.out(1.7)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.cert-badge',
        start: 'top 90%',
        once: true,
      },
    })

    // ── 9. EDUCATION GLASS CARDS & LANGUAGES ──────────────────────
    gsap.from('.education [itemscope]', {
      x: -32,
      y: 22,
      opacity: 0,
      duration: 0.72,
      stagger: 0.14,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.education',
        start: 'top 86%',
        once: true,
      },
    })

    gsap.from('.lang-item', {
      x: 32,
      opacity: 0,
      duration: 0.62,
      stagger: 0.085,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.languages',
        start: 'top 86%',
        once: true,
      },
    })

    // ── 10. FOOTER SOCIAL ICONS ───────────────────────────────────
    gsap.from('.footer-links a', {
      scale: 0.55,
      y: 22,
      opacity: 0,
      duration: 0.62,
      stagger: 0.07,
      ease: 'back.out(1.9)',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '.footer-links',
        start: 'top 92%',
        once: true,
      },
    })

    // Keep ScrollTrigger positions accurate once fonts/gallery images finish loading
    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 500)
    const onLoad = () => ScrollTrigger.refresh()
    window.addEventListener('load', onLoad)

    return () => {
      window.clearTimeout(refreshTimer)
      window.clearTimeout(introFallback)
      window.removeEventListener('splash:reveal', onSplashReveal)
      window.removeEventListener('load', onLoad)
    }
  })

  return () => {
    mm.revert()
  }
}
