import { drawDom } from '@/components/liquid-glass/dom-snapshot'
import { GlassRenderer } from './GlassRenderer'
import { SHADOW_PAD, type GlassConfig } from './defaults'

let _renderer: GlassRenderer | null = null
let _rendererFailed = false
const _cropCanvas = document.createElement('canvas')
const _cropCtx = _cropCanvas.getContext('2d')!

/**
 * Shared singleton WebGL renderer using the exact @ybouane/liquidglass shader pipeline.
 * Returns null if WebGL is unavailable.
 */
export function getSharedGlassRenderer(): GlassRenderer | null {
  if (_rendererFailed) return null
  if (_renderer) return _renderer
  try {
    _renderer = new GlassRenderer()
    return _renderer
  } catch (err) {
    console.warn('LiquidGlass: WebGL unavailable, falling back.', err)
    _rendererFailed = true
    return null
  }
}

export interface SceneCaptureOptions {
  /** Additional elements to skip while walking the DOM. */
  skip?: (el: Element) => boolean
  /** Called if an async image finishes loading during snapshot. */
  onStale?: () => void
  /** Optional overlay drawn right after DOM snapshot (e.g. nav track + crisp icons). */
  afterDom?: (ctx: CanvasRenderingContext2D, originLeft: number, originTop: number) => void
  /** Background fallback color if no bg image is present. */
  fallbackBg?: string
}

/**
 * Paint `.full-page-bg img` with its exact `object-fit: cover` transform and computed CSS filter
 * (`blur`, `brightness`, `saturate`) plus `.background-overlay`.
 */
function paintFixedBackdrop(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  const bgImg = document.querySelector<HTMLImageElement>('.full-page-bg img')
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    const imgRect = bgImg.getBoundingClientRect()
    const natW = bgImg.naturalWidth
    const natH = bgImg.naturalHeight
    const cs = getComputedStyle(bgImg)
    const filterStr = cs.filter && cs.filter !== 'none' ? cs.filter : 'none'

    // Expand source rect slightly when blurred so blur kernels don't pull transparent edge pixels.
    const blurMatch = /blur\(([\d.]+)px\)/.exec(filterStr)
    const blurPad = blurMatch ? Math.ceil(parseFloat(blurMatch[1]) * 2.5) : 0

    // object-fit: cover math
    const scale = Math.max(imgRect.width / natW, imgRect.height / natH)
    const drawnW = natW * scale
    const drawnH = natH * scale
    const drawnLeft = imgRect.left + (imgRect.width - drawnW) * 0.5
    const drawnTop = imgRect.top + (imgRect.height - drawnH) * 0.5

    // Desired destination region in viewport CSS px (expanded for blur)
    const vx0 = left - blurPad
    const vy0 = top - blurPad
    const vx1 = left + width + blurPad
    const vy1 = top + height + blurPad

    // Clamp to image's actual drawn box
    const cx0 = Math.max(vx0, drawnLeft)
    const cy0 = Math.max(vy0, drawnTop)
    const cx1 = Math.min(vx1, drawnLeft + drawnW)
    const cy1 = Math.min(vy1, drawnTop + drawnH)

    if (cx1 > cx0 && cy1 > cy0) {
      const sx = (cx0 - drawnLeft) / scale
      const sy = (cy0 - drawnTop) / scale
      const sw = (cx1 - cx0) / scale
      const sh = (cy1 - cy0) / scale
      const dx = cx0 - left
      const dy = cy0 - top
      const dw = cx1 - cx0
      const dh = cy1 - cy0

      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, width, height)
      ctx.clip()
      if ('filter' in ctx) ctx.filter = filterStr
      ctx.drawImage(bgImg, sx, sy, sw, sh, dx, dy, dw, dh)
      if ('filter' in ctx) ctx.filter = 'none'
      ctx.restore()
    }
  }

  const overlay = document.querySelector<HTMLElement>('.background-overlay')
  if (overlay) {
    const oc = getComputedStyle(overlay).backgroundColor
    if (oc && oc !== 'transparent' && oc !== 'rgba(0, 0, 0, 0)') {
      ctx.fillStyle = oc
      ctx.fillRect(0, 0, width, height)
    }
  }
}

/**
 * Render an element's @ybouane/liquidglass WebGL output directly into `targetCanvas`.
 *
 * `boxLeft` / `boxTop` are viewport CSS coordinates of the glass box (excluding SHADOW_PAD).
 * `boxW` / `boxH` are CSS pixel dimensions of the glass box.
 */
export function renderYbouaneGlass(
  targetCanvas: HTMLCanvasElement,
  boxLeft: number,
  boxTop: number,
  boxW: number,
  boxH: number,
  config: GlassConfig,
  dpr: number,
  options: SceneCaptureOptions = {},
): boolean {
  const renderer = getSharedGlassRenderer()
  if (!renderer || renderer.contextLost) return false
  if (boxW <= 0 || boxH <= 0) return false

  const pad = SHADOW_PAD
  const totalW = boxW + pad * 2
  const totalH = boxH + pad * 2
  const renderW = Math.max(1, Math.round(totalW * dpr))
  const renderH = Math.max(1, Math.round(totalH * dpr))

  if (targetCanvas.width !== renderW || targetCanvas.height !== renderH) {
    targetCanvas.width = renderW
    targetCanvas.height = renderH
  }
  if (_cropCanvas.width !== renderW || _cropCanvas.height !== renderH) {
    _cropCanvas.width = renderW
    _cropCanvas.height = renderH
  }

  const originLeft = boxLeft - pad
  const originTop = boxTop - pad

  _cropCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  _cropCtx.clearRect(0, 0, totalW, totalH)
  _cropCtx.fillStyle = options.fallbackBg ?? '#000000'
  _cropCtx.fillRect(0, 0, totalW, totalH)

  paintFixedBackdrop(_cropCtx, originLeft, originTop, totalW, totalH)

  const rootEl = document.getElementById('root') ?? document.body
  const userSkip = options.skip
  try {
    drawDom(_cropCtx, rootEl, {
      origin: { left: originLeft, top: originTop },
      region: {
        left: originLeft,
        top: originTop,
        right: originLeft + totalW,
        bottom: originTop + totalH,
      },
      skip: (el) => {
        if (el.id === 'glassCursor') return true
        if (el.classList.contains('full-page-bg') || el.classList.contains('background-overlay')) {
          return true
        }
        return userSkip ? userSkip(el) : false
      },
      onStale: options.onStale,
    })
  } catch {
    // Graceful fallback if DOM snapshot encounters an unexpected node
  }

  if (options.afterDom) {
    _cropCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    _cropCtx.globalAlpha = 1
    options.afterDom(_cropCtx, originLeft, originTop)
  }

  renderer.uploadAndBlur(_cropCanvas, 0, 0, renderW, renderH, config.blurAmount)
  renderer.clear()
  renderer.renderGlassPanel(config, boxW, boxH, dpr)

  const ctx = targetCanvas.getContext('2d')
  if (!ctx) return false
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, renderW, renderH)
  ctx.drawImage(renderer.canvas, 0, 0, renderW, renderH, 0, 0, renderW, renderH)
  return true
}
