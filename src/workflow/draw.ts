/**
 * ============================================================================
 *  2.5D isometric renderer — turns a `WorkflowScene` JSON into pixels.
 * ----------------------------------------------------------------------------
 *  Everything here draws in WORLD coordinates. The React component is
 *  responsible for applying the camera transform (pan + zoom + dpr) before
 *  calling `renderScene`, and for hit-testing via `hitTest`.
 * ============================================================================
 */

import type {
  FlowKind,
  NodeKind,
  VehicleKind,
  WorkflowFlow,
  WorkflowNode,
  WorkflowScene,
} from './types'
import {
  buildPath,
  depthAt,
  isoToWorld,
  lerpP,
  nodeCenterGround,
  nodeCorners,
  nodeFootprint,
  pointInPoly,
  quadPoint,
  samplePath,
  shade,
  withAlpha,
  type NodeCorners,
  type P,
} from './iso'

// ---------------------------------------------------------------------------
//  Theme
// ---------------------------------------------------------------------------

const ACCENT: Record<NodeKind, string> = {
  customer: '#f59e0b',
  store: '#22d3ee',
  factory: '#f43f5e',
  warehouse: '#60a5fa',
  logistics: '#a78bfa',
  office: '#34d399',
}

const ICON: Record<NodeKind, string> = {
  customer: '🛒',
  store: '🏬',
  factory: '🏭',
  warehouse: '📦',
  logistics: '🚚',
  office: '🏢',
}

const FLOW_COLOR: Record<FlowKind, string> = {
  order: '#38bdf8',
  data: '#a78bfa',
  goods: '#fbbf24',
  delivery: '#34d399',
  money: '#f472b6',
}

const DEFAULT_HEIGHT: Record<NodeKind, number> = {
  customer: 24,
  store: 46,
  factory: 64,
  warehouse: 38,
  logistics: 50,
  office: 92,
}

const GROUND_TOP = '#152038'
const GROUND_ALT = '#192741'
const GROUND_LINE = 'rgba(120,150,200,0.10)'
const GROUND_SKIRT = '#0a1124'

const VEHICLE_SPEED = 0.075 // fraction of a route per second

// Re-exported so React overlays (legend, panels) can share the same theme.
export const NODE_ACCENT = ACCENT
export const NODE_ICON = ICON
export const FLOW_COLORS = FLOW_COLOR

export function accentOf(n: WorkflowNode): string {
  return n.color ?? ACCENT[n.kind]
}
export function iconOf(n: WorkflowNode): string {
  return ICON[n.kind]
}
export function heightOf(n: WorkflowNode, tile: number): number {
  const base = n.height ?? DEFAULT_HEIGHT[n.kind]
  return base * (tile / 64)
}

// ---------------------------------------------------------------------------
//  Low-level canvas helpers
// ---------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D

function poly(ctx: Ctx, pts: P[], fill?: string, stroke?: string, lw = 1) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.lineWidth = lw
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

/**
 * A generic iso cuboid centred on a ground point `c`, sized in tile units
 * (sx along +gx, sy along +gy) and `h` pixels tall. Reused for vehicles,
 * chimneys, rooftop units, loading-bay blocks, etc.
 */
function isoCuboid(ctx: Ctx, c: P, sx: number, sy: number, h: number, tile: number, color: string) {
  const ex = { x: tile / 2, y: tile / 4 } // +gx step
  const ey = { x: -tile / 2, y: tile / 4 } // +gy step
  const hx = sx / 2
  const hy = sy / 2
  const corner = (a: number, b: number, up: number): P => ({
    x: c.x + a * ex.x + b * ey.x,
    y: c.y + a * ex.y + b * ey.y - up,
  })
  const p10 = corner(hx, -hy, 0)
  const p11 = corner(hx, hy, 0)
  const p01 = corner(-hx, hy, 0)
  const t00 = corner(-hx, -hy, h)
  const t10 = corner(hx, -hy, h)
  const t11 = corner(hx, hy, h)
  const t01 = corner(-hx, hy, h)
  const edge = shade(color, -0.45)
  poly(ctx, [p10, p11, t11, t10], shade(color, -0.04), edge, 1) // right wall
  poly(ctx, [p01, p11, t11, t01], shade(color, -0.22), edge, 1) // left wall
  poly(ctx, [t00, t10, t11, t01], shade(color, 0.2), edge, 1) // top
}

// ---------------------------------------------------------------------------
//  Building body (arbitrary footprint) + decorations
// ---------------------------------------------------------------------------

function wallQuads(c: NodeCorners) {
  return {
    right: [c.base.B, c.base.C, c.top.C, c.top.B] as P[], // bl,br,tr,tl
    left: [c.base.D, c.base.C, c.top.C, c.top.D] as P[],
    topFace: [c.top.A, c.top.B, c.top.C, c.top.D] as P[],
  }
}

function drawPrism(ctx: Ctx, c: NodeCorners, color: string) {
  const edge = shade(color, -0.5)
  const w = wallQuads(c)
  poly(ctx, w.right, shade(color, -0.04), edge, 1.2)
  poly(ctx, w.left, shade(color, -0.24), edge, 1.2)
  poly(ctx, w.topFace, shade(color, 0.18), edge, 1.2)
}

/** Draw a grid of windows onto a wall quad (bl, br, tr, tl). */
function drawWindows(ctx: Ctx, q: P[], cols: number, rows: number, accent: string) {
  const [bl, br, tr, tl] = q
  const lit = ['#fde68a', '#fef9c3', '#bae6fd']
  const dark = shade(accent, -0.55)
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const u0 = (i + 0.22) / cols
      const u1 = (i + 0.78) / cols
      const v0 = (j + 0.28) / rows
      const v1 = (j + 0.78) / rows
      const a = quadPoint(bl, br, tr, tl, { x: u0, y: v0 })
      const b = quadPoint(bl, br, tr, tl, { x: u1, y: v0 })
      const cc = quadPoint(bl, br, tr, tl, { x: u1, y: v1 })
      const d = quadPoint(bl, br, tr, tl, { x: u0, y: v1 })
      const on = (i * 7 + j * 3) % 4 === 0
      poly(ctx, [a, b, cc, d], on ? lit[(i + j) % lit.length] : dark)
    }
  }
}

/** A flat sign band across the front-right wall, with centred text. */
function drawSign(ctx: Ctx, c: NodeCorners, text: string, color: string, tile: number) {
  const q = wallQuads(c).right
  const [bl, br, tr, tl] = q
  const a = quadPoint(bl, br, tr, tl, { x: 0.08, y: 0.62 })
  const b = quadPoint(bl, br, tr, tl, { x: 0.92, y: 0.62 })
  const cc = quadPoint(bl, br, tr, tl, { x: 0.92, y: 0.86 })
  const d = quadPoint(bl, br, tr, tl, { x: 0.08, y: 0.86 })
  poly(ctx, [a, b, cc, d], shade(color, 0.05), shade(color, -0.4), 1)
  const mid = lerpP(lerpP(a, b, 0.5), lerpP(d, cc, 0.5), 0.5)
  ctx.save()
  ctx.fillStyle = '#0b1020'
  ctx.font = `700 ${Math.round(tile * 0.16)}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, mid.x, mid.y)
  ctx.restore()
}

// ---- per-kind decorators -------------------------------------------------

function decorateFactory(ctx: Ctx, n: WorkflowNode, c: NodeCorners, tile: number, time: number) {
  const accent = accentOf(n)
  // roller door on the left wall
  const lq = wallQuads(c).left
  const da = quadPoint(lq[0], lq[1], lq[2], lq[3], { x: 0.3, y: 0 })
  const db = quadPoint(lq[0], lq[1], lq[2], lq[3], { x: 0.72, y: 0 })
  const dc = quadPoint(lq[0], lq[1], lq[2], lq[3], { x: 0.72, y: 0.55 })
  const dd = quadPoint(lq[0], lq[1], lq[2], lq[3], { x: 0.3, y: 0.55 })
  poly(ctx, [da, db, dc, dd], shade(accent, -0.5), shade(accent, -0.65), 1)
  // chimney near the north (back) corner of the roof
  const { fw, fh } = nodeFootprint(n)
  const chim = isoToWorld(n.gx + fw * 0.78, n.gy + fh * 0.22, tile, heightOf(n, tile))
  isoCuboid(ctx, chim, 0.34, 0.34, tile * 0.5, tile, shade(accent, -0.35))
  // animated smoke
  const top = { x: chim.x, y: chim.y - tile * 0.5 }
  for (let i = 0; i < 5; i++) {
    const ph = (time * 0.38 + i * 0.2) % 1
    const r = tile * 0.07 + ph * tile * 0.14
    ellipse(
      ctx,
      top.x + Math.sin(ph * 6 + i) * tile * 0.08,
      top.y - ph * tile * 0.95,
      r,
      r * 0.85,
      `rgba(200,210,225,${(1 - ph) * 0.45})`,
    )
  }
  // a couple of rooftop vents
  isoCuboid(ctx, isoToWorld(n.gx + fw * 0.3, n.gy + fh * 0.4, tile, heightOf(n, tile)), 0.5, 0.5, tile * 0.12, tile, shade(accent, -0.15))
}

function decorateWarehouse(ctx: Ctx, n: WorkflowNode, c: NodeCorners, tile: number) {
  const accent = accentOf(n)
  // big shutter door on the right wall
  const rq = wallQuads(c).right
  const a = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.18, y: 0 })
  const b = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.82, y: 0 })
  const cc = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.82, y: 0.72 })
  const d = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.18, y: 0.72 })
  poly(ctx, [a, b, cc, d], '#cbd5e1', shade(accent, -0.4), 1)
  // shutter ribs
  for (let k = 1; k < 6; k++) {
    const ya = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.18, y: (0.72 * k) / 6 })
    const yb = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.82, y: (0.72 * k) / 6 })
    poly(ctx, [ya, yb], undefined, 'rgba(15,20,35,0.35)', 1)
  }
}

function decorateOffice(ctx: Ctx, n: WorkflowNode, c: NodeCorners, tile: number) {
  const accent = accentOf(n)
  const w = wallQuads(c)
  drawWindows(ctx, w.right, 4, 6, accent)
  drawWindows(ctx, w.left, 3, 6, accent)
  // rooftop unit
  const { fw, fh } = nodeFootprint(n)
  isoCuboid(ctx, isoToWorld(n.gx + fw / 2, n.gy + fh / 2, tile, heightOf(n, tile)), 0.7, 0.7, tile * 0.2, tile, shade(accent, -0.1))
}

function decorateStore(ctx: Ctx, n: WorkflowNode, c: NodeCorners, tile: number) {
  const accent = accentOf(n)
  // striped awning along the front-right wall top
  const rq = wallQuads(c).right
  const stripes = 7
  for (let i = 0; i < stripes; i++) {
    const u0 = i / stripes
    const u1 = (i + 1) / stripes
    const a = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u0, y: 0.52 })
    const b = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u1, y: 0.52 })
    const cc = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u1, y: 0.66 })
    const d = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u0, y: 0.66 })
    poly(ctx, [a, b, cc, d], i % 2 ? '#f8fafc' : accent, shade(accent, -0.4), 0.5)
  }
  // doorway
  const a = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.4, y: 0 })
  const b = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.6, y: 0 })
  const cc = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.6, y: 0.42 })
  const d = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: 0.4, y: 0.42 })
  poly(ctx, [a, b, cc, d], shade(accent, -0.55))
}

function decorateLogistics(ctx: Ctx, n: WorkflowNode, c: NodeCorners) {
  const accent = accentOf(n)
  // three loading-bay doors along the right wall
  const rq = wallQuads(c).right
  for (let i = 0; i < 3; i++) {
    const u0 = 0.12 + i * 0.28
    const u1 = u0 + 0.18
    const a = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u0, y: 0 })
    const b = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u1, y: 0 })
    const cc = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u1, y: 0.5 })
    const d = quadPoint(rq[0], rq[1], rq[2], rq[3], { x: u0, y: 0.5 })
    poly(ctx, [a, b, cc, d], '#0f172a', shade(accent, -0.4), 1)
  }
}

/** Customers are drawn as a little cluster of houses instead of one block. */
function drawCustomerCluster(ctx: Ctx, n: WorkflowNode, tile: number) {
  const accent = accentOf(n)
  const { fw, fh } = nodeFootprint(n)
  const spots = [
    { x: 0.28, y: 0.3, s: 0.9, col: accent },
    { x: 0.68, y: 0.34, s: 0.78, col: shade(accent, 0.12) },
    { x: 0.46, y: 0.68, s: 1.0, col: shade(accent, -0.08) },
  ]
  for (const sp of spots) {
    const g = { gx: n.gx + fw * sp.x, gy: n.gy + fh * sp.y }
    drawHouse(ctx, g.gx, g.gy, tile, 0.95 * sp.s, sp.col)
  }
}

/** A small house = a cuboid body + a pyramid roof. */
function drawHouse(ctx: Ctx, gx: number, gy: number, tile: number, size: number, color: string) {
  const bodyH = tile * 0.34
  const c = isoToWorld(gx, gy, tile)
  isoCuboid(ctx, c, size * 0.7, size * 0.7, bodyH, tile, color)
  // pyramid roof on top
  const ex = { x: tile / 2, y: tile / 4 }
  const ey = { x: -tile / 2, y: tile / 4 }
  const h = size * 0.35
  const top = (a: number, b: number): P => ({
    x: c.x + a * ex.x + b * ey.x,
    y: c.y + a * ex.y + b * ey.y - bodyH,
  })
  const A = top(-h, -h)
  const B = top(h, -h)
  const C = top(h, h)
  const D = top(-h, h)
  const apex = { x: c.x, y: c.y - bodyH - tile * 0.3 * size }
  const roof = shade('#e2495f', 0) // warm roof regardless of body colour
  poly(ctx, [A, B, apex], shade(roof, -0.1))
  poly(ctx, [D, A, apex], shade(roof, -0.25))
  poly(ctx, [B, C, apex], shade(roof, 0.12))
  poly(ctx, [C, D, apex], shade(roof, -0.05))
}

// ---------------------------------------------------------------------------
//  Building dispatch (with optional highlight)
// ---------------------------------------------------------------------------

export function drawBuilding(
  ctx: Ctx,
  n: WorkflowNode,
  tile: number,
  time: number,
  highlight: 'none' | 'hover' | 'select',
) {
  const c = nodeCorners(n, tile, heightOf(n, tile))
  const accent = accentOf(n)

  // soft contact shadow on the ground
  const groundC = nodeCenterGround(n, tile)
  const { fw, fh } = nodeFootprint(n)
  ellipse(ctx, groundC.x, groundC.y, (fw + fh) * tile * 0.16, (fw + fh) * tile * 0.08, 'rgba(0,0,0,0.28)')

  if (highlight !== 'none') {
    // glowing footprint ring when hovered/selected
    const ring = [c.base.A, c.base.B, c.base.C, c.base.D]
    ctx.save()
    ctx.shadowColor = accent
    ctx.shadowBlur = highlight === 'select' ? 26 : 16
    poly(ctx, ring, undefined, highlight === 'select' ? '#ffffff' : accent, 2.5)
    ctx.restore()
  }

  if (n.kind === 'customer') {
    drawCustomerCluster(ctx, n, tile)
    return c
  }

  drawPrism(ctx, c, accent)
  switch (n.kind) {
    case 'factory':
      decorateFactory(ctx, n, c, tile, time)
      drawSign(ctx, c, n.label, accent, tile)
      break
    case 'warehouse':
      decorateWarehouse(ctx, n, c, tile)
      break
    case 'office':
      decorateOffice(ctx, n, c, tile)
      break
    case 'store':
      decorateStore(ctx, n, c, tile)
      break
    case 'logistics':
      decorateLogistics(ctx, n, c)
      break
  }
  return c
}

// ---------------------------------------------------------------------------
//  Vehicles & people
// ---------------------------------------------------------------------------

export function drawVehicle(ctx: Ctx, pos: P, dir: P, kind: VehicleKind, color: string, tile: number) {
  ellipse(ctx, pos.x, pos.y + 2, tile * 0.22, tile * 0.1, 'rgba(0,0,0,0.25)')
  const face = dir.x >= 0 ? 1 : -1
  if (kind === 'truck') {
    // cargo box
    isoCuboid(ctx, { x: pos.x - face * tile * 0.12, y: pos.y }, 0.42, 0.34, tile * 0.3, tile, color)
    // cab
    isoCuboid(ctx, { x: pos.x + face * tile * 0.2, y: pos.y }, 0.22, 0.32, tile * 0.22, tile, shade(color, -0.15))
  } else {
    // van: single body + windshield highlight
    isoCuboid(ctx, pos, 0.5, 0.34, tile * 0.26, tile, color)
    ellipse(ctx, pos.x + face * tile * 0.16, pos.y - tile * 0.12, tile * 0.06, tile * 0.05, withAlpha('#cffafe', 0.85))
  }
  // wheels
  ellipse(ctx, pos.x - tile * 0.14, pos.y + tile * 0.05, tile * 0.05, tile * 0.03, '#0b1020')
  ellipse(ctx, pos.x + tile * 0.14, pos.y + tile * 0.05, tile * 0.05, tile * 0.03, '#0b1020')
}

export function drawPerson(ctx: Ctx, pos: P, color: string, tile: number, time: number, seed: number) {
  const bob = Math.sin(time * 2.4 + seed) * tile * 0.02
  const x = pos.x
  const y = pos.y + bob
  ellipse(ctx, x, y + 2, tile * 0.1, tile * 0.045, 'rgba(0,0,0,0.25)')
  // body
  roundRectPath(ctx, x - tile * 0.06, y - tile * 0.2, tile * 0.12, tile * 0.2, tile * 0.05)
  ctx.fillStyle = color
  ctx.fill()
  // head
  ellipse(ctx, x, y - tile * 0.26, tile * 0.06, tile * 0.06, '#f1c8a4')
}

// ---------------------------------------------------------------------------
//  Ground
// ---------------------------------------------------------------------------

function drawGround(ctx: Ctx, scene: WorkflowScene) {
  const { cols, rows, tile } = scene.grid
  const NW = isoToWorld(0, 0, tile)
  const NE = isoToWorld(cols, 0, tile)
  const SE = isoToWorld(cols, rows, tile)
  const SW = isoToWorld(0, rows, tile)
  const down = tile * 0.5

  // platform thickness (skirt)
  poly(ctx, [NE, SE, { x: SE.x, y: SE.y + down }, { x: NE.x, y: NE.y + down }], GROUND_SKIRT)
  poly(ctx, [SE, SW, { x: SW.x, y: SW.y + down }, { x: SE.x, y: SE.y + down }], shade(GROUND_SKIRT, 0.06))

  // top surface
  poly(ctx, [NW, NE, SE, SW], GROUND_TOP)

  // tiles (checker + grid lines)
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < rows; gy++) {
      if ((gx + gy) % 2 === 0) continue
      const a = isoToWorld(gx, gy, tile)
      const b = isoToWorld(gx + 1, gy, tile)
      const cc = isoToWorld(gx + 1, gy + 1, tile)
      const d = isoToWorld(gx, gy + 1, tile)
      poly(ctx, [a, b, cc, d], GROUND_ALT)
    }
  }
  for (let gx = 0; gx <= cols; gx++) {
    poly(ctx, [isoToWorld(gx, 0, tile), isoToWorld(gx, rows, tile)], undefined, GROUND_LINE, 1)
  }
  for (let gy = 0; gy <= rows; gy++) {
    poly(ctx, [isoToWorld(0, gy, tile), isoToWorld(cols, gy, tile)], undefined, GROUND_LINE, 1)
  }
}

// ---------------------------------------------------------------------------
//  Flows (roads + arrows) on the ground
// ---------------------------------------------------------------------------

function flowGridPath(scene: WorkflowScene, flow: WorkflowFlow): P[] | null {
  const from = scene.nodes.find((n) => n.id === flow.from)
  const to = scene.nodes.find((n) => n.id === flow.to)
  if (!from || !to) return null
  const fa = nodeFootprint(from)
  const ta = nodeFootprint(to)
  const start = { x: from.gx + fa.fw / 2, y: from.gy + fa.fh / 2 }
  const end = { x: to.gx + ta.fw / 2, y: to.gy + ta.fh / 2 }
  const via = (flow.via ?? []).map((v) => ({ x: v.x, y: v.y }))
  return [start, ...via, end]
}

function worldFromGrid(grid: P[], tile: number, z: number): P[] {
  return grid.map((g) => isoToWorld(g.x, g.y, tile, z))
}

function drawFlows(ctx: Ctx, scene: WorkflowScene, time: number, highlightId: string | null) {
  const { tile } = scene.grid
  for (const flow of scene.flows) {
    const grid = flowGridPath(scene, flow)
    if (!grid) continue
    const color = FLOW_COLOR[flow.kind]
    const physical = flow.kind === 'goods' || flow.kind === 'delivery'
    const active = highlightId === flow.from || highlightId === flow.to
    const w = worldFromGrid(grid, tile, physical ? 2 : tile * 0.42)

    if (physical) {
      // road casing + surface
      strokePath(ctx, w, tile * 0.46, '#0e1730')
      strokePath(ctx, w, tile * 0.34, '#33405e')
      // animated dashed centre line
      ctx.save()
      ctx.setLineDash([tile * 0.18, tile * 0.16])
      ctx.lineDashOffset = -time * tile * 0.9
      strokePath(ctx, w, tile * 0.05, withAlpha(color, 0.95))
      ctx.restore()
    } else {
      // floating connector with animated dashes + arrow head + pulse
      ctx.save()
      ctx.setLineDash([tile * 0.14, tile * 0.12])
      ctx.lineDashOffset = -time * tile * 1.1
      strokePath(ctx, w, active ? 3 : 2, withAlpha(color, active ? 1 : 0.8))
      ctx.restore()
      drawArrowHead(ctx, w[w.length - 2], w[w.length - 1], tile, color)
      // moving pulse
      const path = buildPath(w)
      const { pos } = samplePath(path, (time * 0.22 + hashId(flow.id)) % 1)
      ellipse(ctx, pos.x, pos.y, tile * 0.07, tile * 0.07, withAlpha(color, 0.95))
      ellipse(ctx, pos.x, pos.y, tile * 0.04, tile * 0.04, '#ffffff')
    }
  }
}

function strokePath(ctx: Ctx, pts: P[], width: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()
}

function drawArrowHead(ctx: Ctx, from: P, to: P, tile: number, color: string) {
  const ang = Math.atan2(to.y - from.y, to.x - from.x)
  const s = tile * 0.16
  const a = { x: to.x - s * Math.cos(ang - 0.5), y: to.y - s * Math.sin(ang - 0.5) }
  const b = { x: to.x - s * Math.cos(ang + 0.5), y: to.y - s * Math.sin(ang + 0.5) }
  poly(ctx, [to, a, b], color)
}

function hashId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997
  return h / 997
}

// ---------------------------------------------------------------------------
//  Floating labels
// ---------------------------------------------------------------------------

function drawLabel(ctx: Ctx, n: WorkflowNode, c: NodeCorners, tile: number, highlighted: boolean) {
  const accent = accentOf(n)
  const anchor = { x: c.roofCenter.x, y: c.roofCenter.y - tile * 0.35 }
  const pad = tile * 0.14
  const fontMain = Math.round(tile * 0.22)
  const fontSub = Math.round(tile * 0.16)

  ctx.save()
  ctx.font = `700 ${fontMain}px ui-sans-serif, system-ui, sans-serif`
  const labelW = ctx.measureText(n.label).width
  ctx.font = `500 ${fontSub}px ui-sans-serif, system-ui, sans-serif`
  const subW = n.sub ? ctx.measureText(n.sub).width : 0
  const iconW = tile * 0.42
  const textW = Math.max(labelW, subW)
  const cardW = iconW + textW + pad * 3
  const cardH = (n.sub ? tile * 0.62 : tile * 0.44) + pad
  const x = anchor.x - cardW / 2
  const y = anchor.y - cardH

  // stem
  poly(ctx, [{ x: anchor.x, y: anchor.y }, { x: anchor.x, y: c.roofCenter.y }], undefined, 'rgba(255,255,255,0.5)', 1.5)

  // card
  roundRectPath(ctx, x, y, cardW, cardH, tile * 0.1)
  ctx.fillStyle = highlighted ? 'rgba(17,24,42,0.97)' : 'rgba(17,24,42,0.86)'
  ctx.fill()
  ctx.lineWidth = highlighted ? 2 : 1
  ctx.strokeStyle = withAlpha(accent, highlighted ? 1 : 0.6)
  ctx.stroke()

  // accent bar
  roundRectPath(ctx, x, y, tile * 0.07, cardH, tile * 0.04)
  ctx.fillStyle = accent
  ctx.fill()

  // step badge / icon
  const cx = x + pad + iconW / 2
  const cy = y + cardH / 2
  ellipse(ctx, cx, cy, iconW / 2, iconW / 2, withAlpha(accent, 0.18))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (n.step != null) {
    ctx.font = `800 ${Math.round(tile * 0.22)}px ui-sans-serif, system-ui, sans-serif`
    ctx.fillStyle = accent
    ctx.fillText(String(n.step), cx, cy + 1)
  } else {
    ctx.font = `${Math.round(tile * 0.26)}px serif`
    ctx.fillText(iconOf(n), cx, cy + 1)
  }

  // text
  const tx = x + pad * 2 + iconW
  ctx.textAlign = 'left'
  ctx.fillStyle = '#f8fafc'
  ctx.font = `700 ${fontMain}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillText(n.label, tx, n.sub ? y + cardH * 0.36 : cy + 1)
  if (n.sub) {
    ctx.fillStyle = 'rgba(203,213,225,0.85)'
    ctx.font = `500 ${fontSub}px ui-sans-serif, system-ui, sans-serif`
    ctx.fillText(n.sub, tx, y + cardH * 0.68)
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
//  People placement
// ---------------------------------------------------------------------------

interface PersonInst {
  pos: P
  grid: P
  color: string
  seed: number
}

function peopleFor(n: WorkflowNode, tile: number): PersonInst[] {
  const count = n.people ?? 0
  if (count <= 0) return []
  const { fw, fh } = nodeFootprint(n)
  const isCustomer = n.kind === 'customer'
  const out: PersonInst[] = []
  for (let i = 0; i < count; i++) {
    // line them up just in front of (south of) the footprint
    const fx = 0.2 + (i % 3) * 0.3
    const fy = 1.06 + Math.floor(i / 3) * 0.22
    const gx = n.gx + fw * fx
    const gy = n.gy + fh * fy
    out.push({
      pos: isoToWorld(gx, gy, tile),
      grid: { x: gx, y: gy },
      color: isCustomer ? ['#fbbf24', '#fb923c', '#f472b6'][i % 3] : ['#38bdf8', '#22d3ee', '#818cf8'][i % 3],
      seed: i * 1.7,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
//  Vehicle instances
// ---------------------------------------------------------------------------

interface VehicleInst {
  pos: P
  dir: P
  grid: P
  kind: VehicleKind
  color: string
}

function vehiclesFor(scene: WorkflowScene, flow: WorkflowFlow, time: number): VehicleInst[] {
  if (!flow.vehicle || flow.vehicle === 'none') return []
  const grid = flowGridPath(scene, flow)
  if (!grid) return []
  const path = buildPath(grid) // sampled in GRID space → easy depth
  const count = flow.vehicleCount ?? 1
  const color = flow.vehicle === 'truck' ? '#f59e0b' : '#34d399'
  const out: VehicleInst[] = []
  for (let k = 0; k < count; k++) {
    const t = (time * VEHICLE_SPEED + k / count + hashId(flow.id)) % 1
    const a = samplePath(path, t)
    const b = samplePath(path, Math.min(1, t + 0.012))
    const wa = isoToWorld(a.pos.x, a.pos.y, scene.grid.tile)
    const wb = isoToWorld(b.pos.x, b.pos.y, scene.grid.tile)
    out.push({
      pos: wa,
      dir: { x: wb.x - wa.x, y: wb.y - wa.y },
      grid: a.pos,
      kind: flow.vehicle,
      color,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
//  Master render
// ---------------------------------------------------------------------------

export interface RenderState {
  scene: WorkflowScene
  time: number
  hoveredId: string | null
  selectedId: string | null
}

type Drawable =
  | { type: 'node'; depth: number; node: WorkflowNode }
  | { type: 'vehicle'; depth: number; v: VehicleInst }
  | { type: 'person'; depth: number; p: PersonInst }

export function renderScene(ctx: Ctx, state: RenderState) {
  const { scene, time, hoveredId, selectedId } = state
  const { tile } = scene.grid

  drawGround(ctx, scene)
  drawFlows(ctx, scene, time, selectedId ?? hoveredId)

  // collect depth-sorted drawables
  const items: Drawable[] = []
  for (const n of scene.nodes) {
    const { fw, fh } = nodeFootprint(n)
    items.push({ type: 'node', depth: depthAt(n.gx + fw / 2, n.gy + fh / 2), node: n })
    for (const p of peopleFor(n, tile)) {
      items.push({ type: 'person', depth: depthAt(p.grid.x, p.grid.y), p })
    }
  }
  for (const flow of scene.flows) {
    for (const v of vehiclesFor(scene, flow, time)) {
      items.push({ type: 'vehicle', depth: depthAt(v.grid.x, v.grid.y), v })
    }
  }
  items.sort((a, b) => a.depth - b.depth)

  for (const it of items) {
    if (it.type === 'node') {
      const hl = selectedId === it.node.id ? 'select' : hoveredId === it.node.id ? 'hover' : 'none'
      drawBuilding(ctx, it.node, tile, time, hl)
    } else if (it.type === 'vehicle') {
      drawVehicle(ctx, it.v.pos, it.v.dir, it.v.kind, it.v.color, tile)
    } else {
      drawPerson(ctx, it.p.pos, it.p.color, tile, time, it.p.seed)
    }
  }

  // labels last, on top of everything (sorted so front cards win)
  const labelled = [...scene.nodes].sort(
    (a, b) =>
      depthAt(a.gx + nodeFootprint(a).fw / 2, a.gy + nodeFootprint(a).fh / 2) -
      depthAt(b.gx + nodeFootprint(b).fw / 2, b.gy + nodeFootprint(b).fh / 2),
  )
  for (const n of labelled) {
    const c = nodeCorners(n, tile, heightOf(n, tile))
    drawLabel(ctx, n, c, tile, selectedId === n.id || hoveredId === n.id)
  }
}

// ---------------------------------------------------------------------------
//  Hit testing (world-space point → node id)
// ---------------------------------------------------------------------------

export function hitTest(scene: WorkflowScene, world: P): string | null {
  const { tile } = scene.grid
  let best: { id: string; depth: number } | null = null
  for (const n of scene.nodes) {
    const c = nodeCorners(n, tile, heightOf(n, tile))
    const polys: P[][] = [
      [c.base.A, c.base.B, c.base.C, c.base.D],
      [c.top.A, c.top.B, c.top.C, c.top.D],
      wallQuads(c).right,
      wallQuads(c).left,
    ]
    const hit = polys.some((p) => pointInPoly(world, p))
    if (hit) {
      const { fw, fh } = nodeFootprint(n)
      const depth = depthAt(n.gx + fw / 2, n.gy + fh / 2)
      if (!best || depth > best.depth) best = { id: n.id, depth }
    }
  }
  return best?.id ?? null
}
