/**
 * networkParticles.js
 * Dependency-free connected-particle network animation for <canvas>.
 * Designed to sit behind hero content (z-index below content, pointer-events: none).
 */

const DEFAULTS = {
  color: '48 96% 53%',
  dotAlpha: 0.5,
  lineAlpha: 0.3,
  iconAlpha: 0.35,
  minDistance: 150,
  baseSpeed: 0.35,
  mouseRadius: 220,
  repelStrength: 0.5,
  icons: false,
  iconTypes: ['book', 'cap', 'bulb'],
}

function autoParticleCount(width) {
  if (width < 640) return 24
  if (width < 1024) return 44
  return 72
}

function hslToRgb(hsl) {
  const m =
    hsl.replace(/hsl\(|\)$/g, '').match(/(\d{1,3})\s*,?\s*(\d{1,3})%\s*,?\s*(\d{1,3})%/) ||
    hsl.match(/(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%/)
  if (!m) return { r: 79, g: 70, b: 229 }

  let h = parseInt(m[1], 10) / 360
  let s = parseInt(m[2], 10) / 100
  let l = parseInt(m[3], 10) / 100
  let r, g, b

  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }
}

export class NetworkParticles {
  constructor(canvas, userOpts = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: true })
    this.opts = { ...DEFAULTS, ...userOpts }
    this.rgb = hslToRgb(this.opts.color)

    this.width = 0
    this.height = 0
    this.dpr = Math.max(1, window.devicePixelRatio || 1)

    this.particles = []
    this.mouse = { x: null, y: null, active: false }

    this.raf = null
    this.stopped = false
    this.paused = false
    this.reducedMotion = false

    this._boundMouseMove = this._onMouseMove.bind(this)
    this._boundMouseLeave = this._onMouseLeave.bind(this)
    this._boundVisibility = this._onVisibility.bind(this)
    this._boundMedia = this._onMediaChange.bind(this)
  }

  start() {
    this.stopped = false
    this.resize()
    this.createParticles()
    this._bindEvents(true)
    this.paused = false
    this.animate()
    return this
  }
  destroy() {
    this.stopped = true
    this.paused = true
    cancelAnimationFrame(this.raf)
    this._bindEvents(false)
    window.removeEventListener('visibilitychange', this._boundVisibility)
    window
      .matchMedia('(prefers-reduced-motion: reduce)')
      .removeEventListener('change', this._boundMedia)
    this.canvas.removeEventListener('mousemove', this._boundMouseMove)
    this.canvas.removeEventListener('mouseleave', this._boundMouseLeave)
  }

  /** Call when the canvas element size changes (window resize, orientation, etc.) */
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    const dpr = Math.max(1, window.devicePixelRatio || 1)
    this.dpr = dpr

    // High-DPI: make backing store CSS px * dpr, then scale the context so
    // all drawing happens in CSS pixels.
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr))
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.width = rect.width
    this.height = rect.height

    // Rebalance count when crossing breakpoints
    const target = autoParticleCount(this.width)
    while (this.particles.length > target) this.particles.pop()
    while (this.particles.length < target) {
      this.particles.push(new Particle(this.width, this.height, this.opts))
    }
    this.particles.forEach((p) => p.clamp(this.width, this.height))
  }

  setColor(hsl) {
    this.opts.color = hsl
    this.rgb = hslToRgb(hsl)
  }

  setReducedMotion(reduced) {
    this.reducedMotion = !!reduced
  }

  /* ---------- events ---------- */

  _bindEvents(on) {
    const win = window
    const canvas = this.canvas
    if (on) {
      win.addEventListener('visibilitychange', this._boundVisibility)
      win.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', this._boundMedia)
      canvas.addEventListener('mousemove', this._boundMouseMove)
      canvas.addEventListener('mouseleave', this._boundMouseLeave)
    } else {
      win.removeEventListener('visibilitychange', this._boundVisibility)
      win.matchMedia('(prefers-reduced-motion: reduce)').removeEventListener('change', this._boundMedia)
      canvas.removeEventListener('mousemove', this._boundMouseMove)
      canvas.removeEventListener('mouseleave', this._boundMouseLeave)
    }
  }

  _onMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect()
    this.mouse.x = event.clientX - rect.left
    this.mouse.y = event.clientY - rect.top
    this.mouse.active = true
  }

  _onMouseLeave() {
    this.mouse.x = null
    this.mouse.y = null
    this.mouse.active = false
  }

  _onVisibility() {
    if (document.visibilityState === 'hidden') {
      this.paused = true
    } else {
      this.paused = false
      this.animate()
    }
  }

  _onMediaChange(event) {
    this.reducedMotion = !!event.matches
  }

  /* ---------- render loop ---------- */

  animate() {
    if (this.stopped) return
    if (this.paused) return
    this.draw()
    this.raf = requestAnimationFrame(() => this.animate())
  }

  draw() {
    const { ctx, width, height, opts, mouse, rgb, reducedMotion } = this
    const particles = this.particles
    const md = opts.minDistance

    // Transparent clear: hero section background shows through
    ctx.clearRect(0, 0, width, height)

    // 1) Particle-to-particle lines, fading with distance
    for (let i = 0; i < particles.length; i++) {
      const p1 = particles[i]
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j]
        const dx = p1.x - p2.x
        const dy = p1.y - p2.y
        const d = Math.hypot(dx, dy)
        if (d < md) {
          const alpha = opts.lineAlpha * (1 - d / md)
          this._stroke(p1.x, p1.y, p2.x, p2.y, alpha)
        }
      }
    }

    // 2) Mouse interaction: cursor lines + gentle repulsion
    if (mouse.active && mouse.x != null) {
      particles.forEach((p) => {
        const dx = p.x - mouse.x
        const dy = p.y - mouse.y
        const d = Math.hypot(dx, dy)
        if (d < opts.mouseRadius) {
          const alpha = opts.lineAlpha * 0.55 * (1 - d / opts.mouseRadius)
          this._stroke(p.x, p.y, mouse.x, mouse.y, alpha)
          if (!reducedMotion) {
            const force = ((opts.mouseRadius - d) / opts.mouseRadius) * opts.repelStrength * 0.05
            const angle = Math.atan2(dy, dx)
            p.vx += Math.cos(angle) * force
            p.vy += Math.sin(angle) * force
          }
        }
      })
    }

    // 3) Update + draw particles
    particles.forEach((p) => {
      p.step(width, height, opts.baseSpeed, reducedMotion)
      p.draw(ctx, opts, rgb)
    })
  }

  _stroke(x1, y1, x2, y2, alpha) {
    const { ctx, rgb } = this
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`
    ctx.lineWidth = 0.5
    ctx.stroke()
  }

  /* ---------- particle factory ---------- */

  createParticles() {
    const target = autoParticleCount(this.width)
    this.particles = Array.from(
      { length: target },
      () => new Particle(this.width, this.height, this.opts)
    )
  }
}

class Particle {
  constructor(width, height, opts) {
    this.width = width
    this.height = height
    this.opts = opts
    this.x = Math.random() * width
    this.y = Math.random() * height
    const angle = Math.random() * Math.PI * 2
    const speed = 0.12 + Math.random() * 0.28
    this.vx = Math.cos(angle) * speed
    this.vy = Math.sin(angle) * speed
    this.radius = 1.4 + Math.random() * 1.6
    // ~1 in 6 particles is a study icon
    this.type =
      opts.icons && Math.random() < 0.16
        ? opts.iconTypes[Math.floor(Math.random() * opts.iconTypes.length)]
        : null
  }

  clamp(width, height) {
    if (this.x < 0) this.x = 0
    if (this.x > width) this.x = width
    if (this.y < 0) this.y = 0
    if (this.y > height) this.y = height
  }

  step(width, height, baseSpeed, reducedMotion) {
    const mult = reducedMotion ? 0.07 : 1
    this.x += this.vx * baseSpeed * mult
    this.y += this.vy * baseSpeed * mult

    // Friction keeps the drift gentle
    this.vx *= 0.96
    this.vy *= 0.96

    // Tiny organic nudge
    this.vx += (Math.random() - 0.5) * 0.015
    this.vy += (Math.random() - 0.5) * 0.015

    const cap = baseSpeed * 1.6
    this.vx = Math.max(-cap, Math.min(cap, this.vx))
    this.vy = Math.max(-cap, Math.min(cap, this.vy))

    // Wrap around edges
    if (this.x < 0) this.x = width
    else if (this.x > width) this.x = 0
    if (this.y < 0) this.y = height
    else if (this.y > height) this.y = 0
  }

  draw(ctx, opts, rgb) {
    const alpha = this.type ? opts.iconAlpha : opts.dotAlpha
    ctx.beginPath()
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`
    ctx.fill()

    if (this.type) this._drawIcon(ctx, rgb, opts)
  }

  _drawIcon(ctx, rgb, opts) {
    const size = this.radius * 3.6
    ctx.save()
    ctx.translate(this.x, this.y)
    ctx.scale(size, size)
    ctx.lineWidth = 1.1 / size
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${opts.iconAlpha})`

    if (this.type === 'book') {
      // Open book: spine + two pages
      ctx.beginPath()
      ctx.moveTo(0, -4.5)
      ctx.lineTo(0, 4.5)
      ctx.moveTo(0, -4.5)
      ctx.lineTo(-3.5, -3)
      ctx.lineTo(-3.5, 3)
      ctx.lineTo(0, 4.5)
      ctx.moveTo(0, -4.5)
      ctx.lineTo(3.5, -3)
      ctx.lineTo(3.5, 3)
      ctx.lineTo(0, 4.5)
      ctx.stroke()
    } else if (this.type === 'cap') {
      // Graduation cap: top button, tassel, mortarboard
      ctx.beginPath()
      ctx.arc(0, -4, 0.7, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, -4.7)
      ctx.lineTo(1.2, -6.5)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-3, 1)
      ctx.lineTo(3, 1)
      ctx.lineTo(1.6, 3)
      ctx.lineTo(-1.6, 3)
      ctx.closePath()
      ctx.stroke()
    } else {
      // Lightbulb: glass, base, filament
      ctx.beginPath()
      ctx.arc(0, -3, 2.6, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-1.4, 0.4)
      ctx.lineTo(1.4, 0.4)
      ctx.lineTo(0.9, 2.6)
      ctx.lineTo(-0.9, 2.6)
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-1, -1.6)
      ctx.lineTo(1, -1.6)
      ctx.stroke()
    }

    ctx.restore()
  }
}
