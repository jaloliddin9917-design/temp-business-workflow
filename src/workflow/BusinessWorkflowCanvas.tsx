import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { WorkflowNode, WorkflowScene } from './types'
import { heightOf, hitTest, renderScene, FLOW_COLORS, NODE_ICON } from './draw'
import { nodeCorners, type P } from './iso'

interface Camera {
  x: number
  y: number
  zoom: number
}

interface Props {
  scene: WorkflowScene
  /** start with the vehicles / smoke animating (default true) */
  autoplay?: boolean
}

const MIN_ZOOM = 0.35
const MAX_ZOOM = 2.4
const CLICK_SLOP = 5 // px of movement still counted as a click

/** World-space bounding box of the whole scene (buildings + ground). */
function sceneBounds(scene: WorkflowScene) {
  const { tile, cols, rows } = scene.grid
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const acc = (p: P) => {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  for (const n of scene.nodes) {
    const c = nodeCorners(n, tile, heightOf(n, tile))
    Object.values(c.base).forEach(acc)
    Object.values(c.top).forEach(acc)
  }
  // include the ground platform so empty scenes still frame nicely
  acc({ x: (0 - 0) * (tile / 2), y: 0 })
  acc({ x: (cols - 0) * (tile / 2), y: (cols / 2) * (tile / 2) })
  acc({ x: (0 - rows) * (tile / 2), y: (rows / 2) * (tile / 2) })
  acc({ x: (cols - rows) * (tile / 2), y: ((cols + rows) / 2) * (tile / 2) + tile })
  return { minX, minY, maxX, maxY }
}

function fitCamera(scene: WorkflowScene, w: number, h: number): Camera {
  const b = sceneBounds(scene)
  const pad = 90
  const sw = Math.max(1, b.maxX - b.minX)
  const sh = Math.max(1, b.maxY - b.minY)
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(MAX_ZOOM, Math.min((w - pad * 2) / sw, (h - pad * 2) / sh)),
  )
  const cx = (b.minX + b.maxX) / 2
  const cy = (b.minY + b.maxY) / 2
  return { x: w / 2 - cx * zoom, y: h / 2 - cy * zoom, zoom }
}

export default function BusinessWorkflowCanvas({ scene, autoplay = true }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Mutable render state lives in refs so the RAF loop never triggers React renders.
  const camRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 })
  const clockRef = useRef(0)
  const lastTsRef = useRef(0)
  const playingRef = useRef(autoplay)
  const hoverRef = useRef<string | null>(null)
  const selectRef = useRef<string | null>(null)
  const camReadyRef = useRef(false)

  const dragRef = useRef<{ active: boolean; sx: number; sy: number; cx: number; cy: number; moved: number } | null>(
    null,
  )

  // React state only for things the overlay UI needs to reflect.
  const [playing, setPlaying] = useState(autoplay)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const nodeById = useMemo(() => {
    const m = new Map<string, WorkflowNode>()
    for (const n of scene.nodes) m.set(n.id, n)
    return m
  }, [scene])

  // ---- mouse → world helper ----------------------------------------------
  const toWorld = useCallback((clientX: number, clientY: number): P => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const cam = camRef.current
    return {
      x: (clientX - rect.left - cam.x) / cam.zoom,
      y: (clientY - rect.top - cam.y) / cam.zoom,
    }
  }, [])

  // ---- the render loop ----------------------------------------------------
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
      // sky / backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#0e1530')
      grad.addColorStop(1, '#0a0f22')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      ctx.translate(cam.x, cam.y)
      ctx.scale(cam.zoom, cam.zoom)
      renderScene(ctx, {
        scene,
        time: clockRef.current,
        hoveredId: hoverRef.current,
        selectedId: selectRef.current,
      })

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [scene])

  // ---- pointer interaction ------------------------------------------------
  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    dragRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      cx: camRef.current.x,
      cy: camRef.current.y,
      moved: 0,
    }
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
    // hover hit-testing
    const world = toWorld(e.clientX, e.clientY)
    const id = hitTest(scene, world)
    if (id !== hoverRef.current) {
      hoverRef.current = id
      setHoverId(id)
    }
  }

  const endDrag = (e: React.PointerEvent) => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    if (drag.moved <= CLICK_SLOP) {
      // treat as a click → select / deselect
      const world = toWorld(e.clientX, e.clientY)
      const id = hitTest(scene, world)
      selectRef.current = id
      setSelectedId(id)
    }
  }

  const onWheel = (e: React.WheelEvent) => {
    const cam = camRef.current
    const rect = canvasRef.current!.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const worldX = (mx - cam.x) / cam.zoom
    const worldY = (my - cam.y) / cam.zoom
    const factor = Math.exp(-e.deltaY * 0.0015)
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * factor))
    camRef.current = { x: mx - worldX * zoom, y: my - worldY * zoom, zoom }
  }

  // ---- overlay controls ---------------------------------------------------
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
    const cx = w / 2
    const cy = h / 2
    const wx = (cx - cam.x) / cam.zoom
    const wy = (cy - cam.y) / cam.zoom
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * mult))
    camRef.current = { x: cx - wx * zoom, y: cy - wy * zoom, zoom }
  }

  const selected = selectedId ? nodeById.get(selectedId) ?? null : null
  const selectedFlows = useMemo(() => {
    if (!selectedId) return []
    return scene.flows.filter((f) => f.from === selectedId || f.to === selectedId)
  }, [scene, selectedId])

  const flowKindsUsed = useMemo(() => {
    const set = new Set(scene.flows.map((f) => f.kind))
    return Array.from(set)
  }, [scene])

  return (
    <div className="wf-root" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="wf-canvas"
        style={{ cursor: hoverId ? 'pointer' : dragRef.current?.active ? 'grabbing' : 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={onWheel}
      />

      {/* Title */}
      <div className="wf-title">
        <h1>{scene.meta.title}</h1>
        {scene.meta.subtitle && <p>{scene.meta.subtitle}</p>}
      </div>

      {/* Controls */}
      <div className="wf-controls">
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

      {/* Legend */}
      <div className="wf-legend">
        <span className="wf-legend-title">Flows</span>
        {flowKindsUsed.map((k) => (
          <span className="wf-legend-item" key={k}>
            <i style={{ background: FLOW_COLORS[k] }} />
            {k}
          </span>
        ))}
        <span className="wf-legend-hint">drag to pan · scroll to zoom · click a building</span>
      </div>

      {/* Info panel */}
      {selected && (
        <div className="wf-panel">
          <button className="wf-panel-close" onClick={() => { selectRef.current = null; setSelectedId(null) }}>
            ✕
          </button>
          <div className="wf-panel-head">
            <span className="wf-panel-icon">{NODE_ICON[selected.kind]}</span>
            <div>
              {selected.step != null && <span className="wf-step">Step {selected.step}</span>}
              <h2>{selected.label}</h2>
              {selected.sub && <p>{selected.sub}</p>}
            </div>
          </div>
          <div className="wf-panel-kind">{selected.kind}</div>
          {selectedFlows.length > 0 && (
            <ul className="wf-panel-flows">
              {selectedFlows.map((f) => {
                const other = f.from === selected.id ? f.to : f.from
                const dir = f.from === selected.id ? '→' : '←'
                return (
                  <li key={f.id}>
                    <i style={{ background: FLOW_COLORS[f.kind] }} />
                    <span className="wf-flow-dir">{dir}</span>
                    <span className="wf-flow-label">{f.label ?? f.kind}</span>
                    <span className="wf-flow-other">{nodeById.get(other)?.label ?? other}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
