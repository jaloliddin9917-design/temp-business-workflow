import { useCallback, useEffect, useRef, useState } from 'react'
import type { BlueprintScene } from './types'
import { blueprintExtent, hitTestBlueprint, renderBlueprint, type P } from './render'

interface Camera {
  x: number
  y: number
  zoom: number
}
interface Props {
  scene: BlueprintScene
  autoplay?: boolean
}

const MIN_ZOOM = 0.2
const MAX_ZOOM = 4

function fitCamera(scene: BlueprintScene, w: number, h: number): Camera {
  const b = blueprintExtent(scene)
  const pad = 40
  const bw = Math.max(1, b.maxX - b.minX)
  const bh = Math.max(1, b.maxY - b.minY)
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min((w - pad * 2) / bw, (h - pad * 2) / bh)))
  const cx = (b.minX + b.maxX) / 2
  const cy = (b.minY + b.maxY) / 2
  return { x: w / 2 - cx * zoom, y: h / 2 - cy * zoom, zoom }
}

export default function BlueprintCanvas({ scene, autoplay = true }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const camRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 })
  const clockRef = useRef(0)
  const lastTsRef = useRef(0)
  const playingRef = useRef(autoplay)
  const hoverRef = useRef<string | null>(null)
  const camReadyRef = useRef(false)
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: number } | null>(null)

  const [playing, setPlaying] = useState(autoplay)
  const [hoverId, setHoverId] = useState<string | null>(null)

  const toWorld = useCallback((clientX: number, clientY: number): P => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const cam = camRef.current
    return { x: (clientX - rect.left - cam.x) / cam.zoom, y: (clientY - rect.top - cam.y) / cam.zoom }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let alive = true

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      sizeRef.current = { w, h, dpr }
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      if (!camReadyRef.current && w > 0 && h > 0) {
        camRef.current = fitCamera(scene, w, h)
        camReadyRef.current = true
      }
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrap)

    const frame = (ts: number) => {
      if (!alive) return
      const { w, h, dpr } = sizeRef.current
      if (lastTsRef.current === 0) lastTsRef.current = ts
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000)
      lastTsRef.current = ts
      if (playingRef.current) clockRef.current += dt

      const cam = camRef.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
      ctx.translate(cam.x, cam.y)
      ctx.scale(cam.zoom, cam.zoom)
      renderBlueprint(ctx, { scene, time: clockRef.current, zoom: cam.zoom, hoveredId: hoverRef.current })

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [scene])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, cx: camRef.current.x, cy: camRef.current.y, moved: 0 }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current
    if (drag?.active) {
      const dx = e.clientX - drag.sx
      const dy = e.clientY - drag.sy
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
      camRef.current = { ...camRef.current, x: drag.cx + dx, y: drag.cy + dy }
      return
    }
    const id = hitTestBlueprint(scene, toWorld(e.clientX, e.clientY))
    if (id !== hoverRef.current) {
      hoverRef.current = id
      setHoverId(id)
    }
  }
  const endDrag = () => {
    dragRef.current = null
  }
  const onWheel = (e: React.WheelEvent) => {
    const cam = camRef.current
    const rect = canvasRef.current!.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const wx = (mx - cam.x) / cam.zoom
    const wy = (my - cam.y) / cam.zoom
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * Math.exp(-e.deltaY * 0.0015)))
    camRef.current = { x: mx - wx * zoom, y: my - wy * zoom, zoom }
  }

  const togglePlay = () => {
    playingRef.current = !playingRef.current
    setPlaying(playingRef.current)
  }
  const resetView = () => {
    const { w, h } = sizeRef.current
    camRef.current = fitCamera(scene, w, h)
  }
  const zoomBy = (mult: number) => {
    const { w, h } = sizeRef.current
    const cam = camRef.current
    const wx = (w / 2 - cam.x) / cam.zoom
    const wy = (h / 2 - cam.y) / cam.zoom
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * mult))
    camRef.current = { x: w / 2 - wx * zoom, y: h / 2 - wy * zoom, zoom }
  }

  return (
    <div className="bp-root" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="bp-canvas"
        style={{ cursor: hoverId ? 'pointer' : dragRef.current?.active ? 'grabbing' : 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={onWheel}
      />
      <div className="bp-controls">
        <button onClick={togglePlay} title={playing ? 'Pause' : 'Play'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button onClick={() => zoomBy(1.2)} title="Zoom in">
          ＋
        </button>
        <button onClick={() => zoomBy(1 / 1.2)} title="Zoom out">
          －
        </button>
        <button onClick={resetView} title="Reset view">
          ⤾
        </button>
      </div>
    </div>
  )
}
