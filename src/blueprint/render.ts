/**
 * ============================================================================
 *  Isometric line-art renderer for the "industrial chip" blueprint.
 * ----------------------------------------------------------------------------
 *  Pure black-outline / pastel-fill drawing on a white background.
 *  Everything is drawn in WORLD coords (chip centre = origin); the React
 *  component supplies the camera transform and per-frame line width.
 * ============================================================================
 */

import type { BlueprintScene, IconKind, IconNode, TeamBadge, TeamKind } from './types'

export type P = { x: number; y: number }

// ---------------------------------------------------------------------------
//  Palette (line-art)
// ---------------------------------------------------------------------------
const INK = '#222831'
const PLATE = '#efeff1'
const PLATE_SIDE = '#dededf'
const POD_TOP = '#fbfbfc'
const POD_SIDE = '#e9e9ed'
const WALL = '#eef1f6'
const WALL_SIDE = '#e3e7ee'
const ROOF = '#cfe0f2'
const ROOF_TRIM = '#3b6fae'
const GLASS = '#dfe9f4'
const PURPLE = '#cdbdef'
const PURPLE_TOP = '#e1d7f8'
const RED = '#df5147'
const SHIP_DARK = '#3c4250'
const GREEN = '#7cc488'
const TRUNK = '#a06a44'
const GOLD = '#e9bd55'
const GOLD_TOP = '#f4dc93'
const ORANGE = '#ef8b3d'
const TRUCK_BODY = '#eef2f7'
const TRUCK_CAB = '#c4d8ee'
const TRUCK_TRIM = '#3b6fae'
const CARD = '#e6d3a9'
const METAL = '#e2e5ea'
const SMOKE = '#aab2bf'
const CREAM = '#f0ead9'

// module-scoped per-frame line width (set in renderBlueprint)
let inkW = 1.5

// ---------------------------------------------------------------------------
//  Tiny helpers
// ---------------------------------------------------------------------------
type Ctx = CanvasRenderingContext2D

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
function lerpP(a: P, b: P, t: number): P {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
}
/** bilinear point in quad (bl,br,tr,tl), u,v ∈ [0,1] */
function quad(bl: P, br: P, tr: P, tl: P, u: number, v: number): P {
  return lerpP(lerpP(bl, br, u), lerpP(tl, tr, u), v)
}

/** local isometric projection of (a,b,c) units around a world base point. */
function proj(base: P, a: number, b: number, c: number, s: number): P {
  return { x: base.x + (a - b) * s, y: base.y + (a + b) * 0.5 * s - c * s }
}

function face(ctx: Ctx, pts: P[], fill: string) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.stroke()
}
function outline(ctx: Ctx, pts: P[], close = false) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  if (close) ctx.closePath()
  ctx.stroke()
}
function dot(ctx: Ctx, c: P, rx: number, ry: number, fill: string | null, strokeIt = true) {
  ctx.beginPath()
  ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (strokeIt) ctx.stroke()
}

/** centred iso cuboid: size sa×sb footprint, height h (units). */
function box(ctx: Ctx, base: P, sa: number, sb: number, h: number, s: number, top: string, side: string) {
  const a0 = -sa / 2
  const a1 = sa / 2
  const b0 = -sb / 2
  const b1 = sb / 2
  const P0 = (a: number, b: number, c: number) => proj(base, a, b, c, s)
  face(ctx, [P0(a1, b0, 0), P0(a1, b1, 0), P0(a1, b1, h), P0(a1, b0, h)], shade(side, -0.05)) // right (+a)
  face(ctx, [P0(a0, b1, 0), P0(a1, b1, 0), P0(a1, b1, h), P0(a0, b1, h)], side) // left (+b)
  face(ctx, [P0(a0, b0, h), P0(a1, b0, h), P0(a1, b1, h), P0(a0, b1, h)], top) // top
}

/** the right (+a) and left (+b) wall quads of a box, for windows etc. */
function rightWall(base: P, sa: number, sb: number, h: number, s: number) {
  const a = sa / 2
  return [
    proj(base, a, -sb / 2, 0, s),
    proj(base, a, sb / 2, 0, s),
    proj(base, a, sb / 2, h, s),
    proj(base, a, -sb / 2, h, s),
  ] as [P, P, P, P]
}
function leftWall(base: P, sa: number, sb: number, h: number, s: number) {
  const b = sb / 2
  return [
    proj(base, -sa / 2, b, 0, s),
    proj(base, sa / 2, b, 0, s),
    proj(base, sa / 2, b, h, s),
    proj(base, -sa / 2, b, h, s),
  ] as [P, P, P, P]
}

/** upright cylinder (podium / coin / database body). */
function cylinder(ctx: Ctx, cx: number, cy: number, rx: number, h: number, top: string, side: string) {
  const ry = rx * 0.5
  ctx.beginPath()
  ctx.moveTo(cx - rx, cy - h)
  ctx.lineTo(cx + rx, cy - h)
  ctx.lineTo(cx + rx, cy)
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false)
  ctx.closePath()
  ctx.fillStyle = side
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(cx, cy - h, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = top
  ctx.fill()
  ctx.stroke()
}

/** lighten/darken a hex colour. */
function shade(hex: string, amt: number): string {
  const c = hex.replace('#', '')
  const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16)
  let r = (n >> 16) & 255
  let g = (n >> 8) & 255
  let b = n & 255
  if (amt >= 0) {
    r += (255 - r) * amt
    g += (255 - g) * amt
    b += (255 - b) * amt
  } else {
    r *= 1 + amt
    g *= 1 + amt
    b *= 1 + amt
  }
  const hh = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${hh(r)}${hh(g)}${hh(b)}`
}

// ---------------------------------------------------------------------------
//  Platform geometry
// ---------------------------------------------------------------------------
export interface Geom {
  halfW: number
  halfH: number
  unit: number
}
export function geomOf(scene: BlueprintScene): Geom {
  const halfW = scene.platform.width / 2
  const halfH = halfW / scene.platform.ratio
  return { halfW, halfH, unit: scene.platform.width * 0.02 }
}
export function uvToWorld(u: number, v: number, g: Geom): P {
  return { x: g.halfW * (u + v - 1), y: g.halfH * (v - u) }
}
function corners(g: Geom) {
  return {
    N: { x: 0, y: -g.halfH },
    E: { x: g.halfW, y: 0 },
    S: { x: 0, y: g.halfH },
    W: { x: -g.halfW, y: 0 },
  }
}

// ---------------------------------------------------------------------------
//  Chip platform (with pin teeth)
// ---------------------------------------------------------------------------
function drawPlatform(ctx: Ctx, g: Geom) {
  const c = corners(g)
  const th = g.halfW * 0.045 // chip thickness
  // front side faces (under the two bottom edges)
  face(ctx, [c.W, c.S, { x: c.S.x, y: c.S.y + th }, { x: c.W.x, y: c.W.y + th }], PLATE_SIDE)
  face(ctx, [c.S, c.E, { x: c.E.x, y: c.E.y + th }, { x: c.S.x, y: c.S.y + th }], shade(PLATE_SIDE, -0.04))
  // top
  face(ctx, [c.N, c.E, c.S, c.W], PLATE)

  // pin teeth on the two front edges
  const pinLen = g.halfW * 0.045
  const pinW = g.halfW * 0.004
  ctx.fillStyle = INK
  const teeth = (a: P, b: P, count: number) => {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const tx = dx / len
    const ty = dy / len
    const n = outwardNormal(a, b)
    for (let i = 0; i < count; i++) {
      const p = lerpP(a, b, (i + 0.5) / count)
      const b1 = { x: p.x - tx * pinW, y: p.y - ty * pinW }
      const b2 = { x: p.x + tx * pinW, y: p.y + ty * pinW }
      const t1 = { x: b1.x + n.x * pinLen, y: b1.y + n.y * pinLen }
      const t2 = { x: b2.x + n.x * pinLen, y: b2.y + n.y * pinLen }
      ctx.beginPath()
      ctx.moveTo(b1.x, b1.y)
      ctx.lineTo(b2.x, b2.y)
      ctx.lineTo(t2.x, t2.y)
      ctx.lineTo(t1.x, t1.y)
      ctx.closePath()
      ctx.fill()
    }
  }
  teeth(c.W, c.S, 30)
  teeth(c.S, c.E, 30)
}
/** unit perpendicular to a→b that points away from the chip centre (origin). */
function outwardNormal(a: P, b: P): P {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  let nx = dy / len
  let ny = -dx / len
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  if (nx * mx + ny * my < 0) {
    nx = -nx
    ny = -ny
  }
  return { x: nx, y: ny }
}

// ---------------------------------------------------------------------------
//  Podiums
// ---------------------------------------------------------------------------
function podiumDisc(ctx: Ctx, p: P, r: number) {
  cylinder(ctx, p.x, p.y, r, r * 0.34, POD_TOP, POD_SIDE)
}
function podiumRect(ctx: Ctx, p: P, sa: number, sb: number, s: number) {
  box(ctx, p, sa, sb, 0.5, s, POD_TOP, POD_SIDE)
}

// ---------------------------------------------------------------------------
//  Building blocks shared by icons
// ---------------------------------------------------------------------------
function windows(ctx: Ctx, w: [P, P, P, P], cols: number, rows: number) {
  const [bl, br, tr, tl] = w
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const u0 = (i + 0.22) / cols
      const u1 = (i + 0.78) / cols
      const v0 = (j + 0.25) / rows
      const v1 = (j + 0.78) / rows
      face(
        ctx,
        [quad(bl, br, tr, tl, u0, v0), quad(bl, br, tr, tl, u1, v0), quad(bl, br, tr, tl, u1, v1), quad(bl, br, tr, tl, u0, v1)],
        GLASS,
      )
    }
  }
}

function smoke(ctx: Ctx, top: P, s: number, time: number, seed: number) {
  ctx.save()
  ctx.strokeStyle = SMOKE
  ctx.lineWidth = inkW * 0.9
  for (let i = 0; i < 2; i++) {
    const ph = (((time * 0.22 + i * 0.5 + seed) % 1) + 1) % 1
    const cy = top.y - s * 0.4 - ph * s * 2.6
    const cx = top.x + Math.sin(ph * 4 + seed * 6) * s * 0.5
    const r = s * (0.42 + ph * 0.55)
    ctx.globalAlpha = 0.9 * (1 - ph * 0.7)
    // one soft puff = overlapping white blobs (drawn back→front so it reads as a cloud)
    dot(ctx, { x: cx - r * 0.55, y: cy + r * 0.12 }, r * 0.6, r * 0.5, '#ffffff')
    dot(ctx, { x: cx + r * 0.55, y: cy + r * 0.12 }, r * 0.55, r * 0.46, '#ffffff')
    dot(ctx, { x: cx, y: cy }, r, r * 0.78, '#ffffff')
  }
  ctx.restore()
}

function factoryUnit(ctx: Ctx, base: P, s: number, time: number, stacks: number, seed: number) {
  // body
  box(ctx, base, 2.6, 1.8, 1.2, s, WALL, WALL_SIDE)
  // blue roof slab
  const roofBase = { x: base.x, y: base.y - 1.2 * s }
  box(ctx, roofBase, 2.7, 1.9, 0.16, s, ROOF, ROOF_TRIM)
  // window strip on the right wall ( |F|F| look )
  windows(ctx, rightWall(base, 2.6, 1.8, 1.0, s), 4, 1)
  // smokestacks at the back
  for (let k = 0; k < stacks; k++) {
    const off = proj(base, -0.7 - k * 0.7, -0.5, 0, s)
    box(ctx, off, 0.42, 0.42, 2.0 + k * 0.3, s, METAL, shade(METAL, -0.08))
    const stackTop = proj(off, 0, 0, 2.0 + k * 0.3, s)
    smoke(ctx, stackTop, s, time, seed + k * 0.4)
  }
}

// ---------------------------------------------------------------------------
//  Icons
// ---------------------------------------------------------------------------
function drawFactories(ctx: Ctx, base: P, s: number, time: number) {
  const units = [
    { a: -2.0, b: -1.0, sc: 0.82, st: 1 },
    { a: 1.5, b: -0.6, sc: 1.05, st: 2 },
    { a: 0.1, b: 1.3, sc: 0.92, st: 1 },
  ].sort((x, y) => x.a + x.b - (y.a + y.b))
  for (const u of units) {
    factoryUnit(ctx, proj(base, u.a, u.b, 0, s), s * u.sc, time, u.st, u.a)
  }
}

function drawFactory(ctx: Ctx, base: P, s: number, time: number) {
  factoryUnit(ctx, base, s, time, 1, 0.2)
}

function drawContainers(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 2.6, 1.5, 1.6, s, PURPLE_TOP, PURPLE)
  // vertical slats on both visible walls + a horizontal mid line
  const r = rightWall(base, 2.6, 1.5, 1.6, s)
  const l = leftWall(base, 2.6, 1.5, 1.6, s)
  for (let i = 1; i < 6; i++) {
    outline(ctx, [quad(r[0], r[1], r[2], r[3], i / 6, 0), quad(r[0], r[1], r[2], r[3], i / 6, 1)])
    outline(ctx, [quad(l[0], l[1], l[2], l[3], i / 6, 0), quad(l[0], l[1], l[2], l[3], i / 6, 1)])
  }
  outline(ctx, [quad(r[0], r[1], r[2], r[3], 0, 0.5), quad(r[0], r[1], r[2], r[3], 1, 0.5)])
  outline(ctx, [quad(l[0], l[1], l[2], l[3], 0, 0.5), quad(l[0], l[1], l[2], l[3], 1, 0.5)])
}

function drawGear(ctx: Ctx, base: P, s: number, time: number) {
  const cx = base.x
  const cy = base.y - s * 0.5
  const R = s * 1.7
  const teeth = 10
  const rot = time * 0.3
  const cog = (oy: number) => {
    ctx.beginPath()
    for (let i = 0; i <= teeth * 2; i++) {
      const ang = rot + (i / (teeth * 2)) * Math.PI * 2
      const rr = i % 2 === 0 ? R : R * 0.8
      const x = cx + Math.cos(ang) * rr
      const y = cy + oy + Math.sin(ang) * rr * 0.55
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
  }
  // thickness
  cog(s * 0.5)
  ctx.fillStyle = shade(METAL, -0.08)
  ctx.fill()
  ctx.stroke()
  cog(0)
  ctx.fillStyle = WALL
  ctx.fill()
  ctx.stroke()
  // hub
  dot(ctx, { x: cx, y: cy }, R * 0.42, R * 0.42 * 0.55, POD_TOP)
  dot(ctx, { x: cx, y: cy }, R * 0.18, R * 0.18 * 0.55, shade(METAL, -0.05))
}

/** a thick rounded segment (arm beam) between two points. */
function beam(ctx: Ctx, p0: P, p1: P, w: number, fill: string) {
  const dx = p1.x - p0.x
  const dy = p1.y - p0.y
  const len = Math.hypot(dx, dy) || 1
  const nx = (-dy / len) * w
  const ny = (dx / len) * w
  face(
    ctx,
    [
      { x: p0.x + nx, y: p0.y + ny },
      { x: p1.x + nx, y: p1.y + ny },
      { x: p1.x - nx, y: p1.y - ny },
      { x: p0.x - nx, y: p0.y - ny },
    ],
    fill,
  )
}

function singleArm(ctx: Ctx, base: P, s: number) {
  // base mount
  box(ctx, base, 0.85, 0.85, 0.5, s, PURPLE_TOP, PURPLE)
  const j0 = proj(base, 0, 0, 0.5, s)
  const elbow = { x: j0.x + s * 0.35, y: j0.y - s * 1.7 }
  const wrist = { x: elbow.x + s * 1.45, y: elbow.y - s * 0.05 }
  // upper arm + forearm as solid beams
  beam(ctx, j0, elbow, s * 0.3, PURPLE_TOP)
  beam(ctx, elbow, wrist, s * 0.25, PURPLE_TOP)
  // joints
  dot(ctx, j0, s * 0.34, s * 0.34, PURPLE)
  dot(ctx, elbow, s * 0.3, s * 0.3, PURPLE)
  dot(ctx, wrist, s * 0.2, s * 0.2, PURPLE)
  // two-finger gripper
  const tip = { x: wrist.x + s * 0.34, y: wrist.y }
  outline(ctx, [wrist, { x: tip.x, y: tip.y - s * 0.26 }])
  outline(ctx, [wrist, { x: tip.x, y: tip.y + s * 0.26 }])
}

function drawRobotArm(ctx: Ctx, base: P, s: number) {
  singleArm(ctx, base, s)
}

function drawRobotArmRow(ctx: Ctx, base: P, s: number) {
  // five arms along the bench (front ones drawn last)
  for (let i = 0; i < 5; i++) {
    const off = proj(base, 1.7 - i * 0.85, -1.2 + i * 0.6, 0, s)
    singleArm(ctx, off, s * 0.6)
  }
}

function drawShip(ctx: Ctx, base: P, s: number) {
  // hull (long box), red lower band
  box(ctx, base, 3.6, 1.3, 0.7, s, SHIP_DARK, shade(SHIP_DARK, -0.05))
  // red waterline strip (lower part of the left wall)
  const lw = leftWall(base, 3.6, 1.3, 0.35, s)
  face(ctx, [lw[0], lw[1], lw[2], lw[3]], RED)
  const rw = rightWall(base, 3.6, 1.3, 0.35, s)
  face(ctx, [rw[0], rw[1], rw[2], rw[3]], shade(RED, -0.05))
  // deck containers
  const deckBase = { x: base.x, y: base.y - 0.7 * s }
  const cols = [RED, TRUCK_CAB, GREEN, GOLD]
  for (let i = 0; i < 4; i++) {
    const cb = proj(deckBase, 1.0 - i * 0.7, -0.1, 0, s)
    box(ctx, cb, 0.6, 0.8, 0.5, s, shade(cols[i], 0.25), cols[i])
  }
  // bridge at the stern
  const bridge = proj(deckBase, -1.4, 0, 0, s)
  box(ctx, bridge, 0.8, 1.0, 0.9, s, WALL, WALL_SIDE)
  windows(ctx, rightWall(bridge, 0.8, 1.0, 0.7, s), 2, 1)
}

function drawOffice(ctx: Ctx, base: P, s: number) {
  // trees in front-left first (behind/around building base)
  const treeSpots = [
    { a: -1.4, b: 0.7 },
    { a: -1.5, b: 1.5 },
    { a: -0.8, b: 1.7 },
  ]
  for (const t of treeSpots) {
    const tb = proj(base, t.a, t.b, 0, s)
    box(ctx, tb, 0.16, 0.16, 0.7, s, TRUNK, shade(TRUNK, -0.08))
    const crown = proj(tb, 0, 0, 1.0, s)
    dot(ctx, { x: crown.x, y: crown.y - s * 0.2 }, s * 0.72, s * 0.72, GREEN)
    dot(ctx, { x: crown.x - s * 0.4, y: crown.y + s * 0.1 }, s * 0.5, s * 0.5, GREEN)
    dot(ctx, { x: crown.x + s * 0.42, y: crown.y + s * 0.08 }, s * 0.46, s * 0.46, GREEN)
  }
  // main building
  box(ctx, base, 2.0, 1.9, 2.6, s, CREAM, shade(CREAM, -0.06))
  windows(ctx, rightWall(base, 2.0, 1.9, 2.4, s), 3, 4)
  windows(ctx, leftWall(base, 2.0, 1.9, 2.4, s), 3, 4)
  // penthouse
  const pen = { x: base.x, y: base.y - 2.6 * s }
  box(ctx, pen, 1.0, 0.9, 0.7, s, CREAM, shade(CREAM, -0.06))
  windows(ctx, rightWall(pen, 1.0, 0.9, 0.6, s), 2, 1)
}

function drawCoin(ctx: Ctx, base: P, s: number) {
  cylinder(ctx, base.x, base.y, s * 1.4, s * 0.5, GOLD_TOP, GOLD)
  // $ on the top face
  ctx.save()
  ctx.fillStyle = INK
  ctx.font = `700 ${s * 1.3}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('$', base.x, base.y - s * 0.5)
  ctx.restore()
}

function truckShape(ctx: Ctx, base: P, s: number, withLogo: boolean) {
  // box body
  box(ctx, base, 1.8, 1.3, 1.2, s, TRUCK_BODY, shade(TRUCK_BODY, -0.06))
  // cab in front (+a)
  const cab = proj(base, 1.5, 0, 0, s)
  box(ctx, cab, 1.0, 1.3, 0.95, s, TRUCK_CAB, shade(TRUCK_CAB, -0.06))
  // lower trim band on the left wall
  const lw = leftWall(base, 1.8, 1.3, 0.28, s)
  face(ctx, [lw[0], lw[1], lw[2], lw[3]], TRUCK_TRIM)
  // wheels
  ctx.fillStyle = INK
  for (const a of [1.4, -0.5]) {
    dot(ctx, proj(base, a, 0.66, 0.0, s), s * 0.22, s * 0.13, INK)
  }
  if (withLogo) {
    const c = quad(...leftWall(base, 1.8, 1.3, 1.0, s), 0.5, 0.6)
    dot(ctx, c, s * 0.32, s * 0.32, POD_TOP)
    dot(ctx, c, s * 0.16, s * 0.16, TRUCK_TRIM)
  }
}
function drawTruck(ctx: Ctx, base: P, s: number) {
  truckShape(ctx, base, s, true)
}
function drawTruckFleet(ctx: Ctx, base: P, s: number) {
  // two staggered rows of small trucks (back row first)
  const spots = [
    { a: 1.0, b: -1.0 },
    { a: 0.1, b: -0.5 },
    { a: -0.8, b: 0.0 },
    { a: 0.6, b: 0.5 },
    { a: -0.3, b: 1.0 },
  ].sort((x, y) => x.a + x.b - (y.a + y.b))
  for (const sp of spots) truckShape(ctx, proj(base, sp.a, sp.b, 0, s), s * 0.72, false)
}

function drawParcel(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.5, 1.5, 1.3, s, CARD, shade(CARD, -0.08))
  // tape lines on the top
  const t = [
    proj(base, -0.75, 0, 1.3, s),
    proj(base, 0.75, 0, 1.3, s),
    proj(base, 0, -0.75, 1.3, s),
    proj(base, 0, 0.75, 1.3, s),
  ]
  ctx.save()
  ctx.strokeStyle = shade(CARD, -0.3)
  outline(ctx, [t[0], t[1]])
  outline(ctx, [t[2], t[3]])
  ctx.restore()
}

function drawTools(ctx: Ctx, base: P, s: number) {
  ctx.save()
  ctx.lineWidth = inkW
  // wrench (drawn as an outline shape) lying diagonally
  ctx.strokeStyle = INK
  ctx.fillStyle = METAL
  const wa = proj(base, -1.0, 0.6, 0.1, s)
  const wb = proj(base, 1.0, -0.6, 0.1, s)
  ctx.beginPath()
  ctx.lineWidth = inkW * 3.2
  ctx.lineCap = 'round'
  ctx.moveTo(wa.x, wa.y)
  ctx.lineTo(wb.x, wb.y)
  ctx.stroke()
  ctx.lineWidth = inkW
  dot(ctx, wb, s * 0.42, s * 0.34, METAL)
  dot(ctx, wb, s * 0.2, s * 0.16, POD_TOP)
  // screwdriver crossing the other way
  const sa = proj(base, -0.9, -0.7, 0.18, s)
  const sb = proj(base, 0.9, 0.7, 0.18, s)
  ctx.save()
  ctx.strokeStyle = RED
  ctx.lineWidth = inkW * 3.4
  outline(ctx, [sa, lerpP(sa, sb, 0.45)])
  ctx.strokeStyle = INK
  ctx.lineWidth = inkW * 1.8
  outline(ctx, [lerpP(sa, sb, 0.45), sb])
  ctx.restore()
  ctx.restore()
}

function drawCones(ctx: Ctx, base: P, s: number) {
  for (let i = 0; i < 2; i++) {
    const c = proj(base, -0.5 + i * 0.9, 0.4 - i * 0.5, 0, s)
    // base
    dot(ctx, c, s * 0.5, s * 0.25, ORANGE)
    // body triangle
    const apex = { x: c.x, y: c.y - s * 1.3 }
    face(ctx, [{ x: c.x - s * 0.42, y: c.y }, { x: c.x + s * 0.42, y: c.y }, apex], ORANGE)
    // white stripe
    ctx.save()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = inkW * 2.2
    outline(ctx, [{ x: c.x - s * 0.26, y: c.y - s * 0.55 }, { x: c.x + s * 0.26, y: c.y - s * 0.55 }])
    ctx.restore()
  }
}

const ICON_FN: Record<IconKind, (ctx: Ctx, base: P, s: number, time: number) => void> = {
  factories: drawFactories,
  factory: drawFactory,
  containers: (c, b, s) => drawContainers(c, b, s),
  gear: drawGear,
  robotArm: (c, b, s) => drawRobotArm(c, b, s),
  robotArmRow: (c, b, s) => drawRobotArmRow(c, b, s),
  ship: (c, b, s) => drawShip(c, b, s),
  office: (c, b, s) => drawOffice(c, b, s),
  coin: (c, b, s) => drawCoin(c, b, s),
  truck: (c, b, s) => drawTruck(c, b, s),
  truckFleet: (c, b, s) => drawTruckFleet(c, b, s),
  parcel: (c, b, s) => drawParcel(c, b, s),
  tools: (c, b, s) => drawTools(c, b, s),
  cones: (c, b, s) => drawCones(c, b, s),
}

// podium radius (world) for each icon
function podiumRadius(n: IconNode, g: Geom): number {
  const s = g.unit * (n.scale ?? 1)
  return s * 3.0
}
function iconBase(n: IconNode, g: Geom): P {
  const ground = uvToWorld(n.u, n.v, g)
  const lift = (n.podium ?? 'disc') === 'none' ? 0 : podiumRadius(n, g) * 0.34
  return { x: ground.x, y: ground.y - lift }
}

// ---------------------------------------------------------------------------
//  Links + junctions
// ---------------------------------------------------------------------------
function drawLinks(ctx: Ctx, scene: BlueprintScene, g: Geom) {
  const byId = new Map(scene.icons.map((n) => [n.id, n]))
  ctx.save()
  ctx.strokeStyle = INK
  ctx.lineWidth = inkW
  const junctions: P[] = []
  for (const l of scene.links) {
    const a = byId.get(l.from)
    const b = byId.get(l.to)
    if (!a || !b) continue
    const pa = uvToWorld(a.u, a.v, g)
    const pb = uvToWorld(b.u, b.v, g)
    outline(ctx, [pa, pb])
    if (l.junction === true) junctions.push(lerpP(pa, pb, 0.5))
  }
  // hollow ellipse junctions on top of the wires
  for (const j of junctions) dot(ctx, j, g.unit * 1.25, g.unit * 0.62, '#ffffff')
  ctx.restore()
}

// ---------------------------------------------------------------------------
//  Roots (DATA / MODELS)
// ---------------------------------------------------------------------------
function drawDatabase(ctx: Ctx, c: P, s: number) {
  cylinder(ctx, c.x, c.y, s, s * 1.1, POD_TOP, POD_SIDE)
  // two rings
  ctx.save()
  for (const oy of [0.37, 0.72]) {
    ctx.beginPath()
    ctx.ellipse(c.x, c.y - s * 1.1 + s * 1.1 * oy, s, s * 0.5, 0, 0, Math.PI)
    ctx.stroke()
  }
  ctx.restore()
}
function drawCube(ctx: Ctx, c: P, s: number) {
  box(ctx, { x: c.x, y: c.y }, 1.2, 1.2, 1.2, s, WALL, WALL_SIDE)
}

function drawRoots(ctx: Ctx, scene: BlueprintScene, g: Geom) {
  const anchor = { x: 0, y: g.halfH * 0.5 }
  const groupY = g.halfH + g.halfW * 0.32
  ctx.save()
  ctx.strokeStyle = INK
  ctx.lineWidth = inkW
  // cables
  for (const grp of scene.roots) {
    for (let i = 0; i < grp.count; i++) {
      const tx = grp.dx + (i - (grp.count - 1) / 2) * g.unit * 2.4
      const ty = groupY - g.unit * 1.4
      ctx.beginPath()
      ctx.moveTo(anchor.x, anchor.y)
      ctx.bezierCurveTo(anchor.x, anchor.y + g.halfH * 0.5, tx, ty - g.halfH * 0.4, tx, ty)
      ctx.stroke()
    }
  }
  // group icons + labels
  for (const grp of scene.roots) {
    for (let i = 0; i < grp.count; i++) {
      const tx = grp.dx + (i - (grp.count - 1) / 2) * g.unit * 2.4
      const c = { x: tx, y: groupY }
      if (grp.kind === 'database') drawDatabase(ctx, c, g.unit * 0.95)
      else drawCube(ctx, c, g.unit * 0.95)
    }
    label(ctx, grp.label, { x: grp.dx, y: groupY + g.unit * 2.6 }, g.unit * 1.25, true)
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
//  Orbit feedback loop + team badges
// ---------------------------------------------------------------------------
export function orbitGeom(g: Geom) {
  return { cx: 0, cy: g.halfH * 0.15, rx: g.halfW * 2.05, ry: g.halfW * 1.32 }
}

/** World bounding box to frame the whole diagram (incl. orbit + labels). */
export function blueprintExtent(scene: BlueprintScene) {
  const g = geomOf(scene)
  const o = orbitGeom(g)
  const padX = g.halfW * 0.12
  return {
    minX: o.cx - o.rx - padX,
    maxX: o.cx + o.rx + padX,
    minY: o.cy - o.ry - g.halfW * 0.22,
    maxY: o.cy + o.ry + g.halfW * 0.18,
  }
}
function ellipsePt(o: { cx: number; cy: number; rx: number; ry: number }, deg: number): P {
  const a = (deg * Math.PI) / 180
  return { x: o.cx + o.rx * Math.cos(a), y: o.cy + o.ry * Math.sin(a) }
}

function drawOrbit(ctx: Ctx, scene: BlueprintScene, g: Geom, time: number) {
  const o = orbitGeom(g)
  const order = [...scene.teams].sort((a, b) => a.angleDeg - b.angleDeg)
  ctx.save()
  ctx.strokeStyle = INK
  ctx.lineWidth = inkW * 1.3
  ctx.setLineDash([g.unit * 0.9, g.unit * 0.9])
  ctx.lineDashOffset = -time * g.unit * 4
  // arcs between consecutive badges (clockwise loop) with an arrowhead into each target
  for (let i = 0; i < order.length; i++) {
    const a = order[i]
    const b = order[(i + 1) % order.length]
    let a0 = a.angleDeg
    let a1 = b.angleDeg
    if (a1 <= a0) a1 += 360
    const gap = 16 // leave room near the badges
    drawArc(ctx, o, a0 + gap, a1 - gap)
    const tip = ellipsePt(o, a1 - gap)
    const pre = ellipsePt(o, a1 - gap - 3)
    arrowHead(ctx, pre, tip, g.unit * 1.4)
  }
  ctx.restore()

  // motion accent lines (faint)
  ctx.save()
  ctx.strokeStyle = '#c9ccd2'
  ctx.lineWidth = inkW
  for (const [deg, n] of [[-58, 3], [128, 3]] as [number, number][]) {
    const p = ellipsePt({ ...o, rx: o.rx * 1.06, ry: o.ry * 1.06 }, deg)
    for (let k = 0; k < n; k++) outline(ctx, [{ x: p.x - g.unit * 2, y: p.y + k * g.unit * 1.1 }, { x: p.x + g.unit * 2, y: p.y + k * g.unit * 1.1 }])
  }
  ctx.restore()

  // badges
  for (const t of scene.teams) drawTeamBadge(ctx, t, ellipsePt(o, t.angleDeg), g)
}

function drawArc(ctx: Ctx, o: { cx: number; cy: number; rx: number; ry: number }, d0: number, d1: number) {
  ctx.beginPath()
  const steps = 60
  for (let i = 0; i <= steps; i++) {
    const p = ellipsePt(o, lerp(d0, d1, i / steps))
    if (i === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  }
  ctx.stroke()
}
function arrowHead(ctx: Ctx, from: P, to: P, size: number) {
  const ang = Math.atan2(to.y - from.y, to.x - from.x)
  ctx.save()
  ctx.setLineDash([])
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.moveTo(to.x, to.y)
  ctx.lineTo(to.x - size * Math.cos(ang - 0.45), to.y - size * Math.sin(ang - 0.45))
  ctx.lineTo(to.x - size * Math.cos(ang + 0.45), to.y - size * Math.sin(ang + 0.45))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawTeamBadge(ctx: Ctx, t: TeamBadge, c: P, g: Geom) {
  const R = g.halfW * 0.17
  ctx.save()
  ctx.lineWidth = inkW * 1.7
  ctx.strokeStyle = INK
  dot(ctx, c, R, R, '#ffffff')
  teamGlyph(ctx, t.team, c, R)
  ctx.restore()
  // label (two lines), placed away from the chip
  const above = t.angleDeg < 0 || t.angleDeg > 180
  const ly = above ? c.y - R - g.unit * 2.2 : c.y + R + g.unit * 1.6
  const lines = t.label.split('\n')
  lines.forEach((ln, i) => label(ctx, ln, { x: c.x, y: ly + i * g.unit * 1.7 }, g.unit * 1.35, true))
}

function teamGlyph(ctx: Ctx, team: TeamKind, c: P, R: number) {
  ctx.save()
  ctx.lineWidth = Math.max(inkW, R * 0.045)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const headR = R * 0.2
  if (team === 'analytics') {
    // person on the left
    const hx = c.x - R * 0.35
    const hy = c.y - R * 0.1
    dot(ctx, { x: hx, y: hy }, headR, headR, null)
    bust(ctx, hx, hy + headR * 1.3, R * 0.4)
    // chart board on the right
    const bx = c.x + R * 0.05
    const by = c.y - R * 0.42
    ctx.strokeRect(bx, by, R * 0.6, R * 0.46)
    ctx.beginPath()
    ctx.moveTo(bx + R * 0.08, by + R * 0.36)
    ctx.lineTo(bx + R * 0.24, by + R * 0.2)
    ctx.lineTo(bx + R * 0.38, by + R * 0.28)
    ctx.lineTo(bx + R * 0.54, by + R * 0.1)
    ctx.stroke()
  } else if (team === 'data') {
    // worker with a hard hat
    const hx = c.x
    const hy = c.y - R * 0.12
    dot(ctx, { x: hx, y: hy }, headR, headR, null)
    // hard hat
    ctx.beginPath()
    ctx.arc(hx, hy - headR * 0.2, headR * 1.25, Math.PI, 0)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(hx - headR * 1.5, hy - headR * 0.2)
    ctx.lineTo(hx + headR * 1.5, hy - headR * 0.2)
    ctx.stroke()
    bust(ctx, hx, hy + headR * 1.4, R * 0.5)
  } else {
    // operations: person + gear
    const hx = c.x - R * 0.3
    const hy = c.y - R * 0.05
    dot(ctx, { x: hx, y: hy }, headR, headR, null)
    bust(ctx, hx, hy + headR * 1.3, R * 0.42)
    // small gear
    const gx = c.x + R * 0.4
    const gy = c.y + R * 0.1
    const gr = R * 0.26
    ctx.beginPath()
    for (let i = 0; i <= 16; i++) {
      const ang = (i / 16) * Math.PI * 2
      const rr = i % 2 === 0 ? gr : gr * 0.7
      const x = gx + Math.cos(ang) * rr
      const y = gy + Math.sin(ang) * rr
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
    dot(ctx, { x: gx, y: gy }, gr * 0.35, gr * 0.35, null)
  }
  ctx.restore()
}
function bust(ctx: Ctx, x: number, y: number, w: number) {
  ctx.beginPath()
  ctx.arc(x, y, w, Math.PI, 0)
  ctx.stroke()
}

function label(ctx: Ctx, text: string, at: P, size: number, bold: boolean) {
  ctx.save()
  ctx.fillStyle = INK
  ctx.font = `${bold ? 800 : 500} ${size}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, at.x, at.y)
  ctx.restore()
}

// ---------------------------------------------------------------------------
//  Master render
// ---------------------------------------------------------------------------
export interface BlueprintRenderState {
  scene: BlueprintScene
  time: number
  zoom: number
  hoveredId: string | null
}

export function renderBlueprint(ctx: Ctx, state: BlueprintRenderState) {
  const { scene, time, zoom, hoveredId } = state
  const g = geomOf(scene)
  inkW = 1.5 / zoom
  ctx.lineWidth = inkW
  ctx.strokeStyle = INK
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  drawOrbit(ctx, scene, g, time)
  drawRoots(ctx, scene, g)

  ctx.lineWidth = inkW * 1.6
  drawPlatform(ctx, g)
  ctx.lineWidth = inkW

  drawLinks(ctx, scene, g)

  // icons back→front
  const sorted = [...scene.icons].sort((a, b) => uvToWorld(a.u, a.v, g).y - uvToWorld(b.u, b.v, g).y)
  for (const n of sorted) {
    const ground = uvToWorld(n.u, n.v, g)
    const s = g.unit * (n.scale ?? 1)
    const pod = n.podium ?? 'disc'
    if (hoveredId === n.id) {
      ctx.save()
      ctx.strokeStyle = ROOF_TRIM
      ctx.lineWidth = inkW * 2.4
      dot(ctx, ground, podiumRadius(n, g) * 1.04, podiumRadius(n, g) * 1.04 * 0.5, null)
      ctx.restore()
    }
    if (pod === 'disc') podiumDisc(ctx, ground, podiumRadius(n, g))
    else if (pod === 'rect') podiumRect(ctx, ground, 5.2, 3.0, s)
    ICON_FN[n.icon](ctx, iconBase(n, g), s, time)
  }

  // hover label
  if (hoveredId) {
    const n = scene.icons.find((x) => x.id === hoveredId)
    if (n?.label) {
      const top = iconBase(n, g)
      label(ctx, n.label, { x: top.x, y: top.y - podiumRadius(n, g) - g.unit * 2 }, g.unit * 1.3, true)
    }
  }
}

// ---------------------------------------------------------------------------
//  Hit testing (world point → icon id)
// ---------------------------------------------------------------------------
export function hitTestBlueprint(scene: BlueprintScene, world: P): string | null {
  const g = geomOf(scene)
  let best: { id: string; y: number } | null = null
  for (const n of scene.icons) {
    const c = uvToWorld(n.u, n.v, g)
    const r = podiumRadius(n, g)
    const dx = (world.x - c.x) / r
    const dy = (world.y - c.y) / (r * 0.55)
    if (dx * dx + dy * dy <= 1.3) {
      if (!best || c.y > best.y) best = { id: n.id, y: c.y }
    }
  }
  return best?.id ?? null
}
