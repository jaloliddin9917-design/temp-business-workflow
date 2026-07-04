/**
 * ============================================================================
 *  Isometric line-art renderer for the "industrial chip" blueprint.
 * ----------------------------------------------------------------------------
 *  Pure black-outline / pastel-fill drawing on a white background.
 *  Everything is drawn in WORLD coords (chip centre = origin); the React
 *  component supplies the camera transform and per-frame line width.
 * ============================================================================
 */

import type { BadgeGlyph, BlueprintScene, IconKind, IconNode, TeamBadge } from './types'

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

// ===========================================================================
//  GENERIC ICON LIBRARY  (added on top of the industrial set above)
// ===========================================================================
//  Extended palette
const PAPER = '#f7f8fb'
const DARK = '#333a46'
const DARK_TOP = '#3f4756'
const SKY = '#cfe4f6'
const SKY_TOP = '#e3f0fb'
const BLUE = '#5b8fd4'
const TEAL = '#57b3ad'
const SILVER = '#d9dde4'
const LED_G = '#7cc488'
const LED_A = '#e9bd55'

// ---- extra primitives ----
/** pitched (gable) roof: the ridge runs along the `a` axis at b = 0. */
function gableRoof(ctx: Ctx, base: P, sa: number, sb: number, rise: number, s: number, top: string, side: string) {
  const a0 = -sa / 2
  const a1 = sa / 2
  const b0 = -sb / 2
  const b1 = sb / 2
  const P0 = (a: number, b: number, c: number) => proj(base, a, b, c, s)
  const ridgeB = P0(a0, 0, rise)
  const ridgeF = P0(a1, 0, rise)
  face(ctx, [P0(a0, b0, 0), P0(a1, b0, 0), ridgeF, ridgeB], shade(top, -0.06)) // -b slope
  face(ctx, [P0(a0, b1, 0), P0(a1, b1, 0), ridgeF, ridgeB], top) // +b slope
  face(ctx, [P0(a1, b0, 0), P0(a1, b1, 0), ridgeF], side) // front gable
}
/** an upright rectangular panel in the a = const plane (faces the viewer). */
function panelA(base: P, a: number, b0: number, b1: number, c0: number, c1: number, s: number): [P, P, P, P] {
  return [proj(base, a, b0, c0, s), proj(base, a, b1, c0, s), proj(base, a, b1, c1, s), proj(base, a, b0, c1, s)]
}

// ---- buildings ----
function drawStore(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 2.4, 1.8, 1.25, s, WALL, WALL_SIDE)
  box(ctx, { x: base.x, y: base.y - 1.25 * s }, 2.5, 1.9, 0.14, s, PLATE, PLATE_SIDE)
  face(ctx, panelA(base, 1.2, -0.72, 0.42, 0.12, 0.82, s), GLASS) // window
  face(ctx, panelA(base, 1.2, 0.5, 0.86, 0.0, 0.95, s), shade(WALL_SIDE, -0.1)) // door
  // striped awning over the front
  const inner0 = proj(base, 1.2, -0.85, 0.92, s)
  const inner1 = proj(base, 1.2, 0.9, 0.92, s)
  const outer0 = proj(base, 1.95, -0.85, 0.6, s)
  const outer1 = proj(base, 1.95, 0.9, 0.6, s)
  for (let i = 0; i < 7; i++) {
    const q = [lerpP(inner0, inner1, i / 7), lerpP(inner0, inner1, (i + 1) / 7), lerpP(outer0, outer1, (i + 1) / 7), lerpP(outer0, outer1, i / 7)]
    face(ctx, q, i % 2 === 0 ? RED : '#ffffff')
  }
}
function drawWarehouse(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 3.0, 2.0, 1.05, s, WALL, WALL_SIDE)
  gableRoof(ctx, { x: base.x, y: base.y - 1.05 * s }, 3.0, 2.0, 0.55, s, SILVER, shade(SILVER, -0.08))
  const door = panelA(base, 1.5, -0.55, 0.75, 0.0, 0.8, s)
  face(ctx, door, shade(WALL_SIDE, -0.12))
  for (let k = 1; k < 5; k++) outline(ctx, [lerpP(door[0], door[3], k / 5), lerpP(door[1], door[2], k / 5)])
}
function drawHouse(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.8, 1.7, 1.0, s, CREAM, shade(CREAM, -0.06))
  gableRoof(ctx, { x: base.x, y: base.y - 1.0 * s }, 1.95, 1.85, 0.9, s, RED, shade(RED, -0.08))
  face(ctx, panelA(base, 0.9, -0.14, 0.32, 0.0, 0.6, s), TRUNK) // door
  face(ctx, panelA(base, 0.9, -0.62, -0.28, 0.34, 0.74, s), GLASS) // window
}
function drawHospital(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 2.0, 1.8, 2.2, s, '#f2f5fa', '#e4eaf2')
  windows(ctx, rightWall(base, 2.0, 1.8, 2.0, s), 3, 3)
  windows(ctx, leftWall(base, 2.0, 1.8, 2.0, s), 3, 3)
  const cc = 1.55
  face(ctx, panelA(base, 1.0, -0.12, 0.12, cc - 0.34, cc + 0.34, s), RED)
  face(ctx, panelA(base, 1.0, -0.34, 0.34, cc - 0.12, cc + 0.12, s), RED)
}
function drawBank(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 2.6, 2.0, 0.28, s, PLATE, PLATE_SIDE) // steps
  const bodyBase = { x: base.x, y: base.y - 0.28 * s }
  box(ctx, bodyBase, 2.1, 1.6, 1.5, s, CREAM, shade(CREAM, -0.06))
  for (let i = 0; i < 4; i++) {
    const cb = proj(bodyBase, 1.15, -0.9 + i * 0.6, 0, s)
    cylinder(ctx, cb.x, cb.y, s * 0.16, s * 1.4, POD_TOP, POD_SIDE)
  }
  face(ctx, [proj(bodyBase, 1.15, -1.0, 1.5, s), proj(bodyBase, 1.15, 1.0, 1.5, s), proj(bodyBase, 1.15, 0, 2.2, s)], CREAM) // pediment
}
function drawDatacenter(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 2.6, 2.0, 1.3, s, '#e7ecf3', '#d8dfe9')
  const w = rightWall(base, 2.6, 2.0, 1.2, s)
  for (let k = 1; k < 7; k++) outline(ctx, [quad(w[0], w[1], w[2], w[3], 0, k / 7), quad(w[0], w[1], w[2], w[3], 1, k / 7)])
  dot(ctx, quad(w[0], w[1], w[2], w[3], 0.2, 0.5), s * 0.09, s * 0.06, LED_G)
  dot(ctx, quad(w[0], w[1], w[2], w[3], 0.32, 0.5), s * 0.09, s * 0.06, LED_A)
  const roof = { x: base.x, y: base.y - 1.3 * s }
  for (const a of [-0.6, 0.6]) box(ctx, proj(roof, a, 0, 0, s), 0.7, 0.7, 0.4, s, SILVER, shade(SILVER, -0.1))
}

// ---- tech / data ----
function drawServer(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.4, 1.7, 2.2, s, DARK, DARK_TOP)
  const w = rightWall(base, 1.4, 1.7, 2.2, s)
  for (let j = 0; j < 6; j++) {
    const v0 = (j + 0.15) / 6
    const v1 = (j + 0.85) / 6
    face(ctx, [quad(w[0], w[1], w[2], w[3], 0.12, v0), quad(w[0], w[1], w[2], w[3], 0.88, v0), quad(w[0], w[1], w[2], w[3], 0.88, v1), quad(w[0], w[1], w[2], w[3], 0.12, v1)], shade(DARK, 0.12))
    dot(ctx, quad(w[0], w[1], w[2], w[3], 0.22, (v0 + v1) / 2), s * 0.07, s * 0.05, LED_G)
    dot(ctx, quad(w[0], w[1], w[2], w[3], 0.32, (v0 + v1) / 2), s * 0.07, s * 0.05, LED_A)
  }
}
function drawDatabaseIcon(ctx: Ctx, base: P, s: number) {
  cylinder(ctx, base.x, base.y, s * 1.15, s * 1.7, SKY_TOP, SKY)
  ctx.save()
  ctx.strokeStyle = shade(SKY, -0.22)
  for (const oy of [0.4, 0.72]) {
    ctx.beginPath()
    ctx.ellipse(base.x, base.y - s * 1.7 + s * 1.7 * oy, s * 1.15, s * 1.15 * 0.5, 0, 0, Math.PI)
    ctx.stroke()
  }
  ctx.restore()
}
function drawCloud(ctx: Ctx, base: P, s: number) {
  const cx = base.x
  const cy = base.y - s * 1.0
  const lobes: [number, number, number][] = [
    [cx - 1.0 * s, cy + 0.15 * s, 0.7],
    [cx + 1.0 * s, cy + 0.2 * s, 0.72],
    [cx - 0.1 * s, cy - 0.5 * s, 0.9],
    [cx + 0.55 * s, cy - 0.15 * s, 0.7],
    [cx, cy + 0.25 * s, 1.15],
  ]
  for (const [x, y, r] of lobes) dot(ctx, { x, y }, r * s, r * s * 0.82, '#ffffff', false)
  for (const [x, y, r] of lobes) dot(ctx, { x, y }, r * s, r * s * 0.82, null)
}
function drawLaptop(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.8, 1.25, 0.1, s, SILVER, shade(SILVER, -0.12))
  const scr = proj(base, -0.8, 0, 0.1, s)
  box(ctx, scr, 0.12, 1.3, 1.25, s, DARK, DARK_TOP)
  face(ctx, panelA(scr, 0.06, -0.55, 0.55, 0.12, 1.12, s), GLASS)
}
function drawPhone(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 0.16, 0.95, 1.7, s, DARK, DARK_TOP)
  face(ctx, panelA(base, 0.08, -0.38, 0.38, 0.12, 1.5, s), SKY)
  dot(ctx, proj(base, 0.08, 0, 1.62, s), s * 0.05, s * 0.05, shade(DARK, 0.25))
  dot(ctx, proj(base, 0.08, 0, 0.06, s), s * 0.07, s * 0.05, shade(DARK, 0.25))
}
function drawMonitor(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 0.9, 0.7, 0.1, s, SILVER, shade(SILVER, -0.12))
  box(ctx, proj(base, 0, 0, 0.1, s), 0.2, 0.2, 0.55, s, SILVER, shade(SILVER, -0.14))
  const scr = proj(base, -0.05, 0, 0.6, s)
  box(ctx, scr, 0.14, 1.9, 1.2, s, DARK, DARK_TOP)
  face(ctx, panelA(scr, 0.07, -0.82, 0.82, 0.12, 1.08, s), SKY)
}

// ---- objects / flow ----
function drawDocument(ctx: Ctx, base: P, s: number) {
  face(ctx, panelA(base, 0, -0.62, 0.62, 0.0, 1.65, s), PAPER)
  ctx.save()
  ctx.strokeStyle = shade(PAPER, -0.35)
  for (let k = 1; k <= 5; k++) {
    const c = 0.3 + k * 0.22
    outline(ctx, [proj(base, 0, -0.42, c, s), proj(base, 0, 0.42, c, s)])
  }
  ctx.restore()
  const fold = 0.28
  face(ctx, [proj(base, 0, 0.62 - fold, 1.65, s), proj(base, 0, 0.62, 1.65, s), proj(base, 0, 0.62, 1.65 - fold, s)], shade(PAPER, -0.12))
}
function drawFolder(ctx: Ctx, base: P, s: number) {
  box(ctx, proj(base, -0.2, -0.2, 0, s), 0.7, 0.5, 0.62, s, shade(GOLD, -0.04), shade(GOLD, -0.16)) // tab
  box(ctx, base, 1.6, 1.15, 0.5, s, GOLD_TOP, GOLD)
}
function drawEnvelope(ctx: Ctx, base: P, s: number) {
  const w = panelA(base, 0, -0.85, 0.85, 0.0, 1.1, s)
  face(ctx, w, PAPER)
  ctx.save()
  ctx.strokeStyle = shade(PAPER, -0.35)
  outline(ctx, [w[3], proj(base, 0, 0, 0.5, s), w[2]])
  ctx.restore()
}
function drawCart(ctx: Ctx, base: P, s: number) {
  const bb = proj(base, 0, 0, 0.55, s)
  box(ctx, bb, 1.3, 0.95, 0.7, s, PURPLE_TOP, PURPLE)
  const w = rightWall(bb, 1.3, 0.95, 0.7, s)
  for (let k = 1; k < 4; k++) outline(ctx, [quad(w[0], w[1], w[2], w[3], k / 4, 0), quad(w[0], w[1], w[2], w[3], k / 4, 1)])
  outline(ctx, [proj(bb, -0.65, 0, 0.7, s), proj(base, -1.15, 0, 1.55, s)]) // handle
  ctx.fillStyle = INK
  dot(ctx, proj(base, 0.5, 0.35, 0, s), s * 0.16, s * 0.1, INK)
  dot(ctx, proj(base, -0.4, -0.1, 0, s), s * 0.16, s * 0.1, INK)
}
function drawBag(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? TEAL
  box(ctx, base, 1.15, 0.95, 1.4, s, shade(col, 0.18), col)
  const top = base.y - 1.4 * s
  ctx.save()
  ctx.lineWidth = inkW * 1.4
  for (const bx of [-0.32, 0.32]) {
    const p = proj({ x: base.x, y: top }, 0, bx, 0, s)
    ctx.beginPath()
    ctx.ellipse(p.x, p.y - s * 0.24, s * 0.26, s * 0.34, 0, Math.PI * 0.85, Math.PI * 2.15)
    ctx.stroke()
  }
  ctx.restore()
}
function drawCard(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? BLUE
  const w = panelA(base, 0, -0.95, 0.95, 0.15, 1.3, s)
  face(ctx, w, col)
  face(ctx, [quad(w[0], w[1], w[2], w[3], 0, 0.78), quad(w[0], w[1], w[2], w[3], 1, 0.78), quad(w[0], w[1], w[2], w[3], 1, 0.92), quad(w[0], w[1], w[2], w[3], 0, 0.92)], DARK) // stripe
  face(ctx, [quad(w[0], w[1], w[2], w[3], 0.12, 0.32), quad(w[0], w[1], w[2], w[3], 0.32, 0.32), quad(w[0], w[1], w[2], w[3], 0.32, 0.55), quad(w[0], w[1], w[2], w[3], 0.12, 0.55)], GOLD) // chip
}
function drawChart(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.9, 1.5, 0.12, s, POD_TOP, POD_SIDE)
  const topB = { x: base.x, y: base.y - 0.12 * s }
  const bars: [number, number, string][] = [[-0.6, 0.8, RED], [-0.15, 1.35, GOLD], [0.3, 1.0, GREEN], [0.75, 1.7, BLUE]]
  for (const [b, h, col] of bars) box(ctx, proj(topB, 0.2, b, 0, s), 0.3, 0.3, h, s, shade(col, 0.2), col)
}
function drawBulb(ctx: Ctx, base: P, s: number) {
  cylinder(ctx, base.x, base.y, s * 0.34, s * 0.4, SILVER, shade(SILVER, -0.12))
  const c = { x: base.x, y: base.y - s * 1.15 }
  dot(ctx, c, s * 0.72, s * 0.72, GOLD_TOP)
  ctx.save()
  ctx.strokeStyle = shade(GOLD, -0.2)
  outline(ctx, [{ x: c.x - s * 0.2, y: c.y + s * 0.1 }, { x: c.x - s * 0.08, y: c.y - s * 0.15 }, { x: c.x + s * 0.08, y: c.y - s * 0.15 }, { x: c.x + s * 0.2, y: c.y + s * 0.1 }])
  ctx.restore()
}
function drawShield(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? BLUE
  const P0 = (b: number, c: number) => proj(base, 0, b, c, s)
  face(ctx, [P0(-0.7, 1.6), P0(0.7, 1.6), P0(0.7, 0.8), P0(0, 0), P0(-0.7, 0.8)], shade(col, 0.1))
  ctx.save()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = inkW * 2.2
  ctx.lineCap = 'round'
  outline(ctx, [P0(-0.32, 0.85), P0(-0.05, 0.55), P0(0.4, 1.15)])
  ctx.restore()
}
function drawLock(ctx: Ctx, base: P, s: number) {
  const P0 = (b: number, c: number) => proj(base, 0, b, c, s)
  ctx.save()
  ctx.lineWidth = inkW * 2.6
  const sh = proj(base, 0, 0, 1.15, s)
  ctx.beginPath()
  ctx.ellipse(sh.x, sh.y, s * 0.42, s * 0.5, 0, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  face(ctx, [P0(-0.6, 0), P0(0.6, 0), P0(0.6, 1.15), P0(-0.6, 1.15)], GOLD)
  dot(ctx, proj(base, 0, 0, 0.6, s), s * 0.12, s * 0.12, DARK)
}
function drawGift(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? RED
  box(ctx, base, 1.3, 1.3, 1.1, s, shade(col, 0.16), col)
  const top = { x: base.x, y: base.y - 1.1 * s }
  ctx.save()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = inkW * 2.6
  outline(ctx, [proj(top, 0, -0.65, 0, s), proj(top, 0, 0.65, 0, s)])
  outline(ctx, [proj(top, -0.65, 0, 0, s), proj(top, 0.65, 0, 0, s)])
  ctx.restore()
  dot(ctx, proj(top, 0, 0, 0, s), s * 0.18, s * 0.14, GOLD)
}
function drawClock(ctx: Ctx, base: P, s: number) {
  cylinder(ctx, base.x, base.y, s * 0.4, s * 0.3, METAL, shade(METAL, -0.1))
  const c = { x: base.x, y: base.y - s * 1.18 }
  dot(ctx, c, s * 0.85, s * 0.85, POD_TOP)
  dot(ctx, c, s * 0.7, s * 0.7, '#ffffff')
  ctx.save()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    outline(ctx, [{ x: c.x + Math.cos(a) * s * 0.58, y: c.y + Math.sin(a) * s * 0.58 }, { x: c.x + Math.cos(a) * s * 0.7, y: c.y + Math.sin(a) * s * 0.7 }])
  }
  ctx.lineWidth = inkW * 1.6
  outline(ctx, [c, { x: c.x, y: c.y - s * 0.48 }])
  outline(ctx, [c, { x: c.x + s * 0.38, y: c.y + s * 0.1 }])
  ctx.restore()
}
function drawFlag(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? RED
  ctx.save()
  ctx.lineWidth = inkW * 1.8
  outline(ctx, [proj(base, 0, 0, 0, s), proj(base, 0, 0, 2.1, s)])
  ctx.restore()
  face(ctx, [proj(base, 0, 0, 2.1, s), proj(base, 0, 1.4, 1.95, s), proj(base, 0, 1.4, 1.35, s), proj(base, 0, 0, 1.5, s)], col)
  dot(ctx, proj(base, 0, 0, 0, s), s * 0.2, s * 0.12, INK)
}
function drawPin(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? RED
  const c = { x: base.x, y: base.y - s * 1.35 }
  face(ctx, [{ x: c.x - s * 0.55, y: c.y + s * 0.2 }, { x: c.x + s * 0.55, y: c.y + s * 0.2 }, { x: base.x, y: base.y }], col)
  dot(ctx, c, s * 0.62, s * 0.62, col)
  dot(ctx, c, s * 0.26, s * 0.26, '#ffffff')
}

// ---- people ----
function drawPerson(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? BLUE
  cylinder(ctx, base.x, base.y, s * 0.5, s * 1.0, shade(col, 0.14), col)
  dot(ctx, { x: base.x, y: base.y - s * 1.35 }, s * 0.42, s * 0.42, '#f0d0b4')
}
function drawPeople(ctx: Ctx, base: P, s: number, tint?: string) {
  const spots = [
    { a: -0.6, b: -0.5, t: tint ?? BLUE },
    { a: 0.6, b: -0.3, t: tint ? shade(tint, -0.12) : TEAL },
    { a: 0.0, b: 0.6, t: tint ? shade(tint, 0.14) : GOLD },
  ].sort((x, y) => x.a + x.b - (y.a + y.b))
  for (const sp of spots) drawPerson(ctx, proj(base, sp.a, sp.b, 0, s), s * 0.72, sp.t)
}

// ---- domain flavour ----
function drawBeaker(ctx: Ctx, base: P, s: number) {
  const P0 = (b: number, c: number) => proj(base, 0, b, c, s)
  face(ctx, [P0(-0.22, 1.5), P0(0.22, 1.5), P0(0.22, 1.05), P0(0.7, 0.1), P0(-0.7, 0.1), P0(-0.22, 1.05)], GLASS)
  face(ctx, [P0(0.5, 0.45), P0(-0.5, 0.45), P0(-0.7, 0.1), P0(0.7, 0.1)], TEAL)
  dot(ctx, P0(-0.15, 0.3), s * 0.07, s * 0.07, '#ffffff')
  dot(ctx, P0(0.2, 0.22), s * 0.05, s * 0.05, '#ffffff')
}
function drawPill(ctx: Ctx, base: P, s: number, tint?: string) {
  const col = tint ?? RED
  const c = { x: base.x, y: base.y - s * 0.6 }
  const ux = Math.cos(-0.5)
  const uy = Math.sin(-0.5)
  const L = s * 0.62
  const R = s * 0.4
  const px = -uy * R
  const py = ux * R
  const e1 = { x: c.x + ux * L, y: c.y + uy * L }
  const e2 = { x: c.x - ux * L, y: c.y - uy * L }
  face(ctx, [{ x: c.x + px, y: c.y + py }, { x: e1.x + px, y: e1.y + py }, { x: e1.x - px, y: e1.y - py }, { x: c.x - px, y: c.y - py }], col)
  face(ctx, [{ x: e2.x + px, y: e2.y + py }, { x: c.x + px, y: c.y + py }, { x: c.x - px, y: c.y - py }, { x: e2.x - px, y: e2.y - py }], '#ffffff')
  dot(ctx, e1, R, R, col)
  dot(ctx, e2, R, R, '#ffffff')
}
function drawPlate(ctx: Ctx, base: P, s: number) {
  cylinder(ctx, base.x, base.y, s * 1.2, s * 0.16, POD_TOP, POD_SIDE)
  const c = { x: base.x, y: base.y - s * 0.16 }
  ctx.beginPath()
  ctx.ellipse(c.x, c.y, s * 0.85, s * 0.8, 0, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fillStyle = SILVER
  ctx.fill()
  ctx.stroke()
  dot(ctx, c, s * 0.85, s * 0.28, null)
  dot(ctx, { x: c.x, y: c.y - s * 0.82 }, s * 0.1, s * 0.08, METAL)
}

/** small server rack used as a root/input under the board. */
function drawRootServer(ctx: Ctx, c: P, s: number) {
  box(ctx, { x: c.x, y: c.y }, 1.1, 1.1, 1.3, s, DARK, DARK_TOP)
  const w = rightWall({ x: c.x, y: c.y }, 1.1, 1.1, 1.3, s)
  for (let j = 0; j < 3; j++) dot(ctx, quad(w[0], w[1], w[2], w[3], 0.3, (j + 0.5) / 3), s * 0.08, s * 0.06, LED_G)
}

/** fallback for an icon kind the library doesn't recognise (e.g. external JSON). */
function drawUnknown(ctx: Ctx, base: P, s: number) {
  box(ctx, base, 1.4, 1.4, 1.4, s, PLATE, PLATE_SIDE)
  const top = proj(base, 0, 0, 1.4, s)
  ctx.save()
  ctx.fillStyle = INK
  ctx.font = `700 ${s * 1.4}px ui-sans-serif, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('?', top.x, top.y)
  ctx.restore()
}

const ICON_FN: Record<IconKind, (ctx: Ctx, base: P, s: number, time: number, tint?: string) => void> = {
  // industrial (original)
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
  // generic — buildings
  store: (c, b, s) => drawStore(c, b, s),
  warehouse: (c, b, s) => drawWarehouse(c, b, s),
  house: (c, b, s) => drawHouse(c, b, s),
  hospital: (c, b, s) => drawHospital(c, b, s),
  bank: (c, b, s) => drawBank(c, b, s),
  datacenter: (c, b, s) => drawDatacenter(c, b, s),
  // generic — tech / data
  server: (c, b, s) => drawServer(c, b, s),
  database: (c, b, s) => drawDatabaseIcon(c, b, s),
  cloud: (c, b, s) => drawCloud(c, b, s),
  laptop: (c, b, s) => drawLaptop(c, b, s),
  phone: (c, b, s) => drawPhone(c, b, s),
  monitor: (c, b, s) => drawMonitor(c, b, s),
  // generic — objects
  document: (c, b, s) => drawDocument(c, b, s),
  folder: (c, b, s) => drawFolder(c, b, s),
  envelope: (c, b, s) => drawEnvelope(c, b, s),
  cart: (c, b, s) => drawCart(c, b, s),
  bag: (c, b, s, _t, tint) => drawBag(c, b, s, tint),
  card: (c, b, s, _t, tint) => drawCard(c, b, s, tint),
  chart: (c, b, s) => drawChart(c, b, s),
  bulb: (c, b, s) => drawBulb(c, b, s),
  shield: (c, b, s, _t, tint) => drawShield(c, b, s, tint),
  lock: (c, b, s) => drawLock(c, b, s),
  gift: (c, b, s, _t, tint) => drawGift(c, b, s, tint),
  clock: (c, b, s) => drawClock(c, b, s),
  flag: (c, b, s, _t, tint) => drawFlag(c, b, s, tint),
  pin: (c, b, s, _t, tint) => drawPin(c, b, s, tint),
  // generic — people
  person: (c, b, s, _t, tint) => drawPerson(c, b, s, tint),
  people: (c, b, s, _t, tint) => drawPeople(c, b, s, tint),
  // generic — domain flavour
  beaker: (c, b, s) => drawBeaker(c, b, s),
  pill: (c, b, s, _t, tint) => drawPill(c, b, s, tint),
  plate: (c, b, s) => drawPlate(c, b, s),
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
      else if (grp.kind === 'server') drawRootServer(ctx, c, g.unit * 0.95)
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
  badgeGlyph(ctx, t.glyph, c, R)
  ctx.restore()
  // label (two lines), placed away from the chip
  const above = t.angleDeg < 0 || t.angleDeg > 180
  const ly = above ? c.y - R - g.unit * 2.2 : c.y + R + g.unit * 1.6
  const lines = t.label.split('\n')
  lines.forEach((ln, i) => label(ctx, ln, { x: c.x, y: ly + i * g.unit * 1.7 }, g.unit * 1.35, true))
}

function gearGlyph(ctx: Ctx, gx: number, gy: number, gr: number) {
  ctx.beginPath()
  for (let i = 0; i <= 16; i++) {
    const ang = (i / 16) * Math.PI * 2
    const rr = i % 2 === 0 ? gr : gr * 0.72
    const x = gx + Math.cos(ang) * rr
    const y = gy + Math.sin(ang) * rr
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.stroke()
  dot(ctx, { x: gx, y: gy }, gr * 0.35, gr * 0.35, null)
}

/** the little line-glyph drawn inside a loop badge. */
function badgeGlyph(ctx: Ctx, glyph: BadgeGlyph, c: P, R: number) {
  ctx.save()
  ctx.lineWidth = Math.max(inkW, R * 0.05)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const hr = R * 0.22
  switch (glyph) {
    case 'person':
      dot(ctx, { x: c.x, y: c.y - R * 0.3 }, hr, hr, null)
      bust(ctx, c.x, c.y + R * 0.02, R * 0.5)
      break
    case 'people':
      for (const dx of [-0.36, 0.36]) {
        dot(ctx, { x: c.x + dx * R, y: c.y - R * 0.26 }, hr * 0.85, hr * 0.85, null)
        bust(ctx, c.x + dx * R, c.y + R * 0.06, R * 0.3)
      }
      break
    case 'gear':
      gearGlyph(ctx, c.x, c.y, R * 0.6)
      break
    case 'chart': {
      const bx = c.x - R * 0.5
      const by = c.y + R * 0.5
      outline(ctx, [{ x: bx, y: c.y - R * 0.55 }, { x: bx, y: by }, { x: c.x + R * 0.55, y: by }])
      ;[0.45, 0.75, 1.05].forEach((h, i) => {
        const x = bx + R * 0.28 + i * R * 0.34
        outline(ctx, [{ x, y: by }, { x, y: by - R * h }])
      })
      break
    }
    case 'cart': {
      const y = c.y - R * 0.1
      outline(ctx, [
        { x: c.x - R * 0.55, y: y - R * 0.4 },
        { x: c.x - R * 0.4, y: y - R * 0.4 },
        { x: c.x - R * 0.2, y: y + R * 0.3 },
        { x: c.x + R * 0.5, y: y + R * 0.3 },
        { x: c.x + R * 0.62, y: y - R * 0.2 },
        { x: c.x - R * 0.28, y: y - R * 0.2 },
      ])
      dot(ctx, { x: c.x - R * 0.12, y: y + R * 0.55 }, R * 0.1, R * 0.1, null)
      dot(ctx, { x: c.x + R * 0.4, y: y + R * 0.55 }, R * 0.1, R * 0.1, null)
      break
    }
    case 'shield':
      outline(
        ctx,
        [
          { x: c.x, y: c.y - R * 0.6 },
          { x: c.x + R * 0.5, y: c.y - R * 0.35 },
          { x: c.x + R * 0.45, y: c.y + R * 0.25 },
          { x: c.x, y: c.y + R * 0.6 },
          { x: c.x - R * 0.45, y: c.y + R * 0.25 },
          { x: c.x - R * 0.5, y: c.y - R * 0.35 },
        ],
        true,
      )
      outline(ctx, [{ x: c.x - R * 0.22, y: c.y }, { x: c.x - R * 0.02, y: c.y + R * 0.22 }, { x: c.x + R * 0.3, y: c.y - R * 0.25 }])
      break
    case 'truck': {
      const y = c.y
      ctx.strokeRect(c.x - R * 0.6, y - R * 0.3, R * 0.75, R * 0.55)
      ctx.beginPath()
      ctx.moveTo(c.x + R * 0.15, y - R * 0.1)
      ctx.lineTo(c.x + R * 0.4, y - R * 0.1)
      ctx.lineTo(c.x + R * 0.55, y + R * 0.1)
      ctx.lineTo(c.x + R * 0.55, y + R * 0.25)
      ctx.lineTo(c.x + R * 0.15, y + R * 0.25)
      ctx.stroke()
      dot(ctx, { x: c.x - R * 0.32, y: y + R * 0.32 }, R * 0.12, R * 0.12, null)
      dot(ctx, { x: c.x + R * 0.4, y: y + R * 0.32 }, R * 0.12, R * 0.12, null)
      break
    }
    case 'bulb':
      dot(ctx, { x: c.x, y: c.y - R * 0.15 }, R * 0.4, R * 0.4, null)
      outline(ctx, [{ x: c.x - R * 0.18, y: c.y + R * 0.3 }, { x: c.x + R * 0.18, y: c.y + R * 0.3 }])
      outline(ctx, [{ x: c.x - R * 0.14, y: c.y + R * 0.45 }, { x: c.x + R * 0.14, y: c.y + R * 0.45 }])
      break
    case 'phone':
      ctx.strokeRect(c.x - R * 0.3, c.y - R * 0.55, R * 0.6, R * 1.1)
      outline(ctx, [{ x: c.x - R * 0.12, y: c.y + R * 0.4 }, { x: c.x + R * 0.12, y: c.y + R * 0.4 }])
      break
    case 'coin':
      dot(ctx, c, R * 0.5, R * 0.5, null)
      ctx.save()
      ctx.fillStyle = INK
      ctx.font = `700 ${R * 0.7}px ui-sans-serif, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('$', c.x, c.y + R * 0.02)
      ctx.restore()
      break
    case 'heart': {
      const w = R * 0.5
      ctx.beginPath()
      ctx.moveTo(c.x, c.y + w * 0.95)
      ctx.bezierCurveTo(c.x - w * 1.3, c.y - w * 0.35, c.x - w * 0.5, c.y - w * 1.1, c.x, c.y - w * 0.2)
      ctx.bezierCurveTo(c.x + w * 0.5, c.y - w * 1.1, c.x + w * 1.3, c.y - w * 0.35, c.x, c.y + w * 0.95)
      ctx.stroke()
      break
    }
    case 'leaf':
      ctx.beginPath()
      ctx.ellipse(c.x, c.y, R * 0.55, R * 0.3, -Math.PI / 4, 0, Math.PI * 2)
      ctx.stroke()
      outline(ctx, [{ x: c.x - R * 0.38, y: c.y + R * 0.38 }, { x: c.x + R * 0.38, y: c.y - R * 0.38 }])
      break
    case 'doc':
      ctx.strokeRect(c.x - R * 0.38, c.y - R * 0.5, R * 0.76, R * 1.0)
      for (let k = 0; k < 3; k++) outline(ctx, [{ x: c.x - R * 0.22, y: c.y - R * 0.2 + k * R * 0.25 }, { x: c.x + R * 0.22, y: c.y - R * 0.2 + k * R * 0.25 }])
      break
    case 'gift':
      ctx.strokeRect(c.x - R * 0.42, c.y - R * 0.35, R * 0.84, R * 0.75)
      outline(ctx, [{ x: c.x, y: c.y - R * 0.35 }, { x: c.x, y: c.y + R * 0.4 }])
      dot(ctx, { x: c.x, y: c.y - R * 0.45 }, R * 0.12, R * 0.1, null)
      break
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
    ;(ICON_FN[n.icon] ?? drawUnknown)(ctx, iconBase(n, g), s, time, n.tint)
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
