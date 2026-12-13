import { useEffect, useRef, useState } from "react"

interface Particle {
  x: number
  y: number
  direction: number
  speed: number
  turnRate: number
  targetTurnRate: number
  turnTimer: number
  radius: number
}

const GOLD = "212, 160, 23"
const AREA_PER_PARTICLE = 12_000
const MIN_PARTICLES = 35
const MAX_PARTICLES = 160
const CONNECTION_DISTANCE = 130
const MAX_FRAME_DELTA_SECONDS = 0.05
const MAX_TURN_RATE = 0.22

type Props = {
  /** Peak node/edge opacity multiplier, 0-1. Marketing pages want full
   * strength; the /app backdrop wants ~0.07 so glass panels refract it
   * without competing with foreground content. */
  opacity?: number
  /** Below this viewport width the canvas doesn't mount at all — battery
   * cost isn't worth it on mobile, callers should show a static CSS wash
   * instead (see .ambient-wash in index.css). */
  minWidthPx?: number
  className?: string
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function particleCount(width: number, height: number) {
  return Math.max(
    MIN_PARTICLES,
    Math.min(MAX_PARTICLES, Math.round((width * height) / AREA_PER_PARTICLE)),
  )
}

/** Start in jittered grid cells so the whole viewport gets an even spread. */
function createParticles(count: number, width: number, height: number): Particle[] {
  const columns = Math.ceil(Math.sqrt(count * (width / height)))
  const rows = Math.ceil(count / columns)

  return Array.from({ length: count }, (_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)

    return {
      x: ((column + Math.random()) * width) / columns,
      y: ((row + Math.random()) * height) / rows,
      direction: Math.random() * Math.PI * 2,
      speed: randomBetween(4, 10),
      turnRate: randomBetween(-0.04, 0.04),
      targetTurnRate: randomBetween(-MAX_TURN_RATE, MAX_TURN_RATE),
      turnTimer: randomBetween(1.5, 4),
      radius: randomBetween(1.2, 2.2),
    }
  })
}

export default function ConstellationCanvas({ opacity = 1, minWidthPx = 0, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(() =>
    typeof window === "undefined" ? true : window.innerWidth >= minWidthPx,
  )

  useEffect(() => {
    if (minWidthPx <= 0) return
    const mq = window.matchMedia(`(min-width: ${minWidthPx}px)`)
    const onChange = () => setVisible(mq.matches)
    onChange()
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [minWidthPx])

  useEffect(() => {
    if (!visible) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    let reducedMotion = motionQuery.matches
    let paused = document.hidden
    let animationFrame = 0
    let lastTimestamp: number | null = null
    let width = 0
    let height = 0
    let particles: Particle[] = []

    const render = () => {
      ctx.clearRect(0, 0, width, height)

      const isDark = document.documentElement.classList.contains("dark")
      const lineStrength = (isDark ? 0.2 : 0.34) * opacity
      const particleStrength = (isDark ? 0.56 : 0.76) * opacity
      const maxDistanceSquared = CONNECTION_DISTANCE * CONNECTION_DISTANCE

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i]
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const distanceSquared = dx * dx + dy * dy
          if (distanceSquared >= maxDistanceSquared) continue

          const distance = Math.sqrt(distanceSquared)
          const proximity = 1 - distance / CONNECTION_DISTANCE
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.strokeStyle = `rgba(${GOLD}, ${lineStrength * proximity})`
          ctx.lineWidth = 0.8
          ctx.stroke()
        }
      }

      ctx.fillStyle = `rgba(${GOLD}, ${particleStrength})`
      for (const particle of particles) {
        ctx.beginPath()
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const resize = () => {
      const previousWidth = width
      const previousHeight = height
      width = window.innerWidth
      height = window.innerHeight
      const pixelRatio = Math.max(1, window.devicePixelRatio || 1)

      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      // Move existing dots with the window: a phone's address bar resizes on scroll, and new dots would jump.
      const count = particleCount(width, height)
      if (!previousWidth || !previousHeight) {
        particles = createParticles(count, width, height)
      } else {
        for (const particle of particles) {
          particle.x *= width / previousWidth
          particle.y *= height / previousHeight
        }
        while (particles.length > count) particles.splice(Math.floor(Math.random() * particles.length), 1)
        particles.push(...createParticles(count - particles.length, width, height))
      }
      render()
    }

    const update = (deltaSeconds: number) => {
      for (const particle of particles) {
        particle.turnTimer -= deltaSeconds
        if (particle.turnTimer <= 0) {
          particle.targetTurnRate = randomBetween(-MAX_TURN_RATE, MAX_TURN_RATE)
          particle.turnTimer = randomBetween(2, 5)
        }

        particle.turnRate +=
          (particle.targetTurnRate - particle.turnRate) * Math.min(1, deltaSeconds * 0.7)
        particle.direction += particle.turnRate * deltaSeconds
        particle.x += Math.cos(particle.direction) * particle.speed * deltaSeconds
        particle.y += Math.sin(particle.direction) * particle.speed * deltaSeconds

        const margin = particle.radius
        if (particle.x < -margin) particle.x = width + margin
        else if (particle.x > width + margin) particle.x = -margin
        if (particle.y < -margin) particle.y = height + margin
        else if (particle.y > height + margin) particle.y = -margin
      }
    }

    const stopAnimation = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame)
      animationFrame = 0
      lastTimestamp = null
    }

    const frame = (timestamp: number) => {
      animationFrame = 0
      if (paused || reducedMotion) return

      const deltaSeconds = lastTimestamp === null
        ? 0
        : Math.min((timestamp - lastTimestamp) / 1000, MAX_FRAME_DELTA_SECONDS)
      lastTimestamp = timestamp
      update(deltaSeconds)
      render()
      animationFrame = requestAnimationFrame(frame)
    }

    const startAnimation = () => {
      if (paused || reducedMotion || animationFrame) return
      lastTimestamp = null
      animationFrame = requestAnimationFrame(frame)
    }

    const onVisibilityChange = () => {
      paused = document.hidden
      if (paused) stopAnimation()
      else startAnimation()
    }

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches
      if (reducedMotion) {
        stopAnimation()
        render()
      } else {
        startAnimation()
      }
    }

    const redrawForTheme = () => render()

    resize()
    window.addEventListener("resize", resize)
    window.addEventListener("themechange", redrawForTheme)
    window.addEventListener("storage", redrawForTheme)
    document.addEventListener("visibilitychange", onVisibilityChange)
    motionQuery.addEventListener("change", onMotionChange)
    startAnimation()

    return () => {
      stopAnimation()
      window.removeEventListener("resize", resize)
      window.removeEventListener("themechange", redrawForTheme)
      window.removeEventListener("storage", redrawForTheme)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      motionQuery.removeEventListener("change", onMotionChange)
    }
  }, [visible, opacity])

  if (!visible) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className ?? "pointer-events-none fixed inset-0 z-0"}
    />
  )
}
