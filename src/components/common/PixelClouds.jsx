import { useEffect, useRef } from 'react'
import { useTheme } from '@/context/ThemeContext'

/* ── Pixel cloud tuning ────────────────────────────────────────────────────
 * Shapes are tiny ASCII bitmaps: '#' body, 'h' highlight, 'o' underside
 * shadow, '.' transparent. Each character becomes one crisp square block.
 * CLOUDS: phase = where on the wrap-around track it starts (0–1), y = where
 * it sits vertically (0 = top, 1 = bottom), speed in CSS px/second, alpha
 * scales that cloud's opacity for a little depth.
 * The grid nearly always keeps the same spacing; only width drives block size.
 * ──────────────────────────────────────────────────────────────────────── */
const MAX_BLOCK_CSS = 8
const MIN_BLOCK_CSS = 4
const MAX_DPR = 2
const FRAME_MS = 1000 / 30
const RESIZE_DEBOUNCE_MS = 150

const SHAPE_SOURCES = [
  // Big cloud (26 × 8 blocks)
  [
    '.........#####............',
    '.......##hhh###...........',
    '......##hh######....###...',
    '....#####################.',
    '..########################',
    '.#########################',
    '.#########################',
    '..ooooooooooooooooooooooo.',
  ],
  // Medium cloud (18 × 7 blocks)
  [
    '......#####.......',
    '....##hhh####.....',
    '..#############...',
    '.###############..',
    '.###############..',
    '..ooooooooooooo...',
    '....oooooooooo....',
  ],
  // Small wisp (13 × 5 blocks)
  [
    '....#####....',
    '..###hh####..',
    '.###########.',
    '.ooooooooooo.',
    '...ooooooo...',
  ],
]

const SHAPES = SHAPE_SOURCES.map((rows) => ({
  rows,
  flipped: rows.map((line) => [...line].reverse().join('')),
  cols: rows[0].length,
  height: rows.length,
}))

const CLOUDS = [
  { shape: 0, flip: false, phase: 0.05, y: 0.08, speed: 10, alpha: 1 },
  { shape: 1, flip: true, phase: 0.47, y: 0.26, speed: 8, alpha: 0.9 },
  { shape: 2, flip: false, phase: 0.76, y: 0.03, speed: 6, alpha: 0.8 },
  { shape: 0, flip: true, phase: 0.61, y: 0.62, speed: 9, alpha: 0.85 },
  { shape: 1, flip: false, phase: 0.19, y: 0.84, speed: 7, alpha: 0.8 },
]

/* Colours are deliberately faint blue tints to keep the clouds decorative. */
const PALETTES = {
  light: {
    body: 'rgba(59, 130, 246, 0.16)',
    highlight: 'rgba(255, 255, 255, 0.55)',
    shade: 'rgba(37, 99, 235, 0.15)',
  },
  dark: {
    body: 'rgba(96, 165, 250, 0.2)',
    highlight: 'rgba(219, 234, 254, 0.24)',
    shade: 'rgba(59, 130, 246, 0.22)',
  },
}

/**
 * PixelArt clouds drifting slowly across the landing background.
 *
 * A small fixed <canvas> inside GridBackground; each cloud is drawn as
 * crisp, integer-aligned squares from a tiny bitmap, wrapping around the
 * viewport. Very low opacity and slow speeds keep it in the background.
 * The loop runs at ~30fps, pauses while the tab is hidden, and renders a
 * single static frame when the visitor prefers reduced motion.
 */
export default function PixelClouds() {
  const canvasRef = useRef(null)
  const { theme } = useTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const palette = PALETTES[theme]
    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reduceQuery.matches

    let devW = 0
    let devH = 0
    let dpr = 1
    let blockDev = 1
    let timeOffset = 0
    let pausedAt = null
    let rafId = null
    let lastFrame = 0

    // Clock that stands still while the tab is hidden.
    const clockMs = () => (pausedAt !== null ? pausedAt : performance.now()) - timeOffset

    function draw(timeMs) {
      if (!devW || !devH) return
      ctx.clearRect(0, 0, devW, devH)
      const t = timeMs / 1000

      for (let n = 0; n < CLOUDS.length; n += 1) {
        const cloud = CLOUDS[n]
        const shape = SHAPES[cloud.shape]
        const lines = cloud.flip ? shape.flipped : shape.rows
        const cloudW = shape.cols * blockDev
        const cloudH = shape.height * blockDev
        const track = devW + cloudW
        const travel = (cloud.phase * track + t * cloud.speed * dpr) % track
        const x = Math.round(travel < 0 ? travel + track : travel) - cloudW
        const y = Math.round((devH - cloudH) * cloud.y)

        ctx.globalAlpha = cloud.alpha
        for (let r = 0; r < shape.height; r += 1) {
          const line = lines[r]
          const py = y + r * blockDev
          for (let c = 0; c < shape.cols; c += 1) {
            const cell = line[c]
            if (cell === '.') continue
            ctx.fillStyle =
              cell === 'o' ? palette.shade : cell === 'h' ? palette.highlight : palette.body
            ctx.fillRect(x + c * blockDev, py, blockDev, blockDev)
          }
        }
      }
      ctx.globalAlpha = 1
    }

    function resize() {
      const rect = canvas.getBoundingClientRect()
      const cssW = Math.max(1, Math.round(rect.width || window.innerWidth))
      const cssH = Math.max(1, Math.round(rect.height || window.innerHeight))
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      devW = Math.max(1, Math.round(cssW * dpr))
      devH = Math.max(1, Math.round(cssH * dpr))
      canvas.width = devW
      canvas.height = devH

      // Whole device pixels per cloud block keep every square crisp.
      const blockCss = Math.min(
        MAX_BLOCK_CSS,
        Math.max(MIN_BLOCK_CSS, Math.round(cssW / 150)),
      )
      blockDev = Math.max(3, Math.round(blockCss * dpr))
      draw(clockMs())
    }

    function tick(now) {
      rafId = null
      if (document.hidden || reduced) return
      if (now - lastFrame >= FRAME_MS) {
        lastFrame = now
        draw(clockMs())
      }
      rafId = requestAnimationFrame(tick)
    }

    function start() {
      if (rafId !== null || reduced || document.hidden) return
      lastFrame = 0
      rafId = requestAnimationFrame(tick)
    }

    function stop() {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = null
    }

    let resizeTimer = 0
    function onResize() {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        lastFrame = 0
      }, RESIZE_DEBOUNCE_MS)
    }

    function onVisibilityChange() {
      if (document.hidden) {
        if (pausedAt === null) pausedAt = performance.now()
        stop()
        return
      }
      if (pausedAt !== null) {
        timeOffset += performance.now() - pausedAt
        pausedAt = null
      }
      draw(clockMs())
      start()
    }

    function onReduceChange(event) {
      reduced = event.matches
      if (reduced) {
        stop()
        draw(clockMs())
      } else {
        draw(clockMs())
        start()
      }
    }

    resize()
    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    reduceQuery.addEventListener('change', onReduceChange)
    start()

    return () => {
      stop()
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reduceQuery.removeEventListener('change', onReduceChange)
    }
  }, [theme])

  return <canvas ref={canvasRef} className="grid-bg__clouds" aria-hidden="true" />
}
