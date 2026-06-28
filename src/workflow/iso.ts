/**
 * ============================================================================
 *  Isometric projection + small geometry / colour helpers.
 *  Pure math, no canvas — safe to unit-test or reuse anywhere.
 * ============================================================================
 *
 *  We use the classic 2:1 "dimetric" projection (a tile is `tile` wide and
 *  `tile / 2` tall). Grid coordinates (gx, gy) map to world pixels like so:
 *
 *      worldX = (gx - gy) * (tile / 2)
 *      worldY = (gx + gy) * (tile / 4) - z      // z raises a point upward
 *
 *  +gx  → right & down,   +gy → left & down.
 *  The "depth" of a point (for back-to-front painting) is simply gx + gy:
 *  larger = closer to the viewer = drawn later / on top.
 */

import type { Vec2, WorkflowNode } from './types'

export type P = Vec2

/** Project a grid coordinate (+ optional height z) to world pixels. */
export function isoToWorld(gx: number, gy: number, tile: number, z = 0): P {
  return {
    x: (gx - gy) * (tile / 2),
    y: (gx + gy) * (tile / 4) - z,
  }
}

/** Painter's-algorithm depth key for a grid coordinate. */
export function depthAt(gx: number, gy: number): number {
  return gx + gy
}

// ---------------------------------------------------------------------------
//  Node footprint geometry
// ---------------------------------------------------------------------------

export interface NodeCorners {
  /** base (ground, z = 0) corners */
  base: { A: P; B: P; C: P; D: P }
  /** top (roof, z = height) corners */
  top: { A: P; B: P; C: P; D: P }
  height: number
  /** footprint centre in grid units (for depth + labels) */
  centerGrid: P
  /** footprint centre in world px at roof height (anchor for labels) */
  roofCenter: P
}

export function nodeFootprint(n: WorkflowNode): { fw: number; fh: number } {
  return { fw: n.fw ?? 2, fh: n.fh ?? 2 }
}

/**
 * Corner layout (viewed from the south):
 *
 *            A (north / back)
 *           / \
 *   (west) D   B (east)
 *           \ /
 *            C (south / front, closest to viewer)
 */
export function nodeCorners(n: WorkflowNode, tile: number, height: number): NodeCorners {
  const { fw, fh } = nodeFootprint(n)
  const A = isoToWorld(n.gx, n.gy, tile)
  const B = isoToWorld(n.gx + fw, n.gy, tile)
  const C = isoToWorld(n.gx + fw, n.gy + fh, tile)
  const D = isoToWorld(n.gx, n.gy + fh, tile)
  const up = (p: P): P => ({ x: p.x, y: p.y - height })
  const centerGrid = { x: n.gx + fw / 2, y: n.gy + fh / 2 }
  return {
    base: { A, B, C, D },
    top: { A: up(A), B: up(B), C: up(C), D: up(D) },
    height,
    centerGrid,
    roofCenter: { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 - height },
  }
}

/** World-space centre of a node footprint on the ground (for routing flows). */
export function nodeCenterGround(n: WorkflowNode, tile: number): P {
  const { fw, fh } = nodeFootprint(n)
  return isoToWorld(n.gx + fw / 2, n.gy + fh / 2, tile)
}

// ---------------------------------------------------------------------------
//  Vector / path helpers
// ---------------------------------------------------------------------------

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function lerpP(a: P, b: P, t: number): P {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
}

/** Bilinear point inside a quad given by 4 corners (u,v ∈ [0,1]). */
export function quadPoint(bl: P, br: P, tr: P, tl: P, u: P): P {
  const bottom = lerpP(bl, br, u.x)
  const top = lerpP(tl, tr, u.x)
  return lerpP(bottom, top, u.y)
}

export interface SampledPath {
  pts: P[]
  cum: number[] // cumulative length at each point
  total: number
}

/** Pre-compute cumulative arc-length for a poly-line. */
export function buildPath(pts: P[]): SampledPath {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x
    const dy = pts[i].y - pts[i - 1].y
    cum.push(cum[i - 1] + Math.hypot(dx, dy))
  }
  return { pts, cum, total: cum[cum.length - 1] || 1 }
}

/** Sample a path at parameter t ∈ [0,1]; returns position + unit direction. */
export function samplePath(path: SampledPath, t: number): { pos: P; dir: P } {
  const target = Math.max(0, Math.min(1, t)) * path.total
  let i = 1
  while (i < path.cum.length - 1 && path.cum[i] < target) i++
  const segLen = path.cum[i] - path.cum[i - 1] || 1
  const localT = (target - path.cum[i - 1]) / segLen
  const a = path.pts[i - 1]
  const b = path.pts[i]
  const pos = lerpP(a, b, localT)
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { pos, dir: { x: (b.x - a.x) / len, y: (b.y - a.y) / len } }
}

/** Standard ray-casting point-in-polygon test. */
export function pointInPoly(p: P, poly: P[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    const intersect =
      a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    if (intersect) inside = !inside
  }
  return inside
}

// ---------------------------------------------------------------------------
//  Colour helpers
// ---------------------------------------------------------------------------

/** Lighten (amt > 0) or darken (amt < 0) a hex colour. amt ∈ [-1, 1]. */
export function shade(hex: string, amt: number): string {
  const c = hex.replace('#', '')
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c
  const num = parseInt(full, 16)
  let r = (num >> 16) & 255
  let g = (num >> 8) & 255
  let b = num & 255
  if (amt >= 0) {
    r += (255 - r) * amt
    g += (255 - g) * amt
    b += (255 - b) * amt
  } else {
    r *= 1 + amt
    g *= 1 + amt
    b *= 1 + amt
  }
  const h = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${h(r)}${h(g)}${h(b)}`
}

/** hex → rgba() string with the given alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const c = hex.replace('#', '')
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c
  const num = parseInt(full, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
