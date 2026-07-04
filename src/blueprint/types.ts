/**
 * ============================================================================
 *  Isometric blueprint diagram — GENERIC data model.
 * ----------------------------------------------------------------------------
 *  One `Scene` JSON describes an entire business-workflow picture:
 *    • a central PLATFORM (the "board" everything sits on)
 *    • NODES (generic isometric icons) on podiums, wired together by LINKS
 *    • INPUTS feeding the board from underneath (data, models, suppliers…)
 *    • a surrounding feedback LOOP of role badges (customers, teams, partners…)
 *  The icon vocabulary below is deliberately generic so the SAME renderer can
 *  draw an e-commerce, SaaS, restaurant, clinic, bank … workflow.
 *  Edit a scene file to change the picture — no drawing code required.
 * ============================================================================
 */

/**
 * The generic icon library. Every kind maps to one hand-drawn isometric,
 * line-art model in `render.ts`. Pick whichever reads best for a node —
 * nothing here is tied to a specific industry.
 */
export type IconKind =
  // ── places / buildings ────────────────────────────────────────────────
  | 'office' // multi-storey office / HQ (+ trees)
  | 'store' // shop front with awning + sign
  | 'warehouse' // wide shed with a roll-up door
  | 'factory' // single factory + smokestack
  | 'factories' // cluster of 3 factories (big group)
  | 'house' // home with a pitched roof
  | 'hospital' // clinic building with a red cross
  | 'bank' // classical building: columns + pediment
  | 'datacenter' // building full of server racks
  // ── tech / data ───────────────────────────────────────────────────────
  | 'server' // a server rack with LEDs
  | 'database' // cylindrical DB
  | 'cloud' // cloud (hosting / SaaS)
  | 'laptop' // laptop / web app
  | 'phone' // smartphone / mobile app
  | 'monitor' // desktop screen on a stand
  | 'gear' // 3D cog wheel (process / engine)
  | 'robotArm' // articulated robot arm (automation)
  | 'robotArmRow' // a row of robot arms on a bench
  // ── objects / flow ────────────────────────────────────────────────────
  | 'document' // sheet of paper with text lines
  | 'folder' // file folder
  | 'envelope' // mail / message
  | 'cart' // shopping cart
  | 'bag' // shopping / takeaway bag
  | 'parcel' // cardboard box / package
  | 'containers' // stacked shipping containers / inventory block
  | 'coin' // gold $ coin (money)
  | 'card' // credit / payment card
  | 'chart' // bar-chart on a slab (analytics)
  | 'bulb' // lightbulb (idea / R&D)
  | 'shield' // security shield with a tick
  | 'lock' // padlock (security / vault)
  | 'gift' // wrapped gift box (loyalty / reward)
  | 'clock' // clock face (scheduling / SLA)
  | 'flag' // flag on a pole (goal / milestone)
  | 'pin' // map location pin
  | 'tools' // wrench + screwdriver (support / maintenance)
  | 'cones' // traffic cones (safety / QA)
  // ── people ─────────────────────────────────────────────────────────────
  | 'person' // a single standing figure (a user / role)
  | 'people' // a small group (a team / customers)
  // ── vehicles ───────────────────────────────────────────────────────────
  | 'truck' // delivery truck
  | 'truckFleet' // a fleet of trucks on a bench
  | 'ship' // cargo ship with containers
  // ── domain flavour ──────────────────────────────────────────────────────
  | 'beaker' // lab flask (R&D / testing)
  | 'pill' // capsule (pharmacy / health)
  | 'plate' // food plate under a cloche (hospitality)

export interface IconNode {
  id: string
  icon: IconKind
  label?: string
  /**
   * Position on the platform's top face, in normalised diamond coords:
   *   u 0→1 runs from the LEFT corner to the TOP corner (toward the back)
   *   v 0→1 runs from the LEFT corner to the BOTTOM corner (toward viewer)
   * (0.5, 0.5) is the centre of the board.
   */
  u: number
  v: number
  /** size multiplier (default 1) */
  scale?: number
  /** podium under the icon (default 'disc'); 'rect' = long bench; 'none' = none */
  podium?: 'disc' | 'rect' | 'none'
  /** accent-tint override (hex) for icons that support it (person/people/flag/…) */
  tint?: string
}

/** A wire between two nodes; a small hollow ellipse can mark the join. */
export interface Link {
  from: string
  to: string
  /** draw the hollow junction ellipse at the mid-point (default true) */
  junction?: boolean
}

export type RootKind = 'database' | 'cube' | 'server'

/** An input group hanging beneath the board (DATA, SUPPLIERS, MODELS…). */
export interface RootGroup {
  id: string
  label: string
  kind: RootKind
  count: number
  /** horizontal offset from board centre, in px (− = left, + = right) */
  dx: number
}

/**
 * The little glyph drawn inside a loop badge. Generic on purpose — a badge can
 * be labelled anything ("Customers", "Suppliers", "Regulators", "Support"…).
 */
export type BadgeGlyph =
  | 'person'
  | 'people'
  | 'gear'
  | 'chart'
  | 'cart'
  | 'shield'
  | 'truck'
  | 'bulb'
  | 'phone'
  | 'coin'
  | 'heart'
  | 'leaf'
  | 'doc'
  | 'gift'

/** A badge on the surrounding feedback loop. */
export interface TeamBadge {
  id: string
  label: string
  glyph: BadgeGlyph
  /** angle on the orbit ellipse, in degrees (0 = right, −90 = top) */
  angleDeg: number
}

export interface BlueprintScene {
  /** shown above the diagram (optional) */
  title?: string
  /** one-line description under the title (optional) */
  caption?: string
  /** board width in world px; height follows `ratio` */
  platform: { width: number; ratio: number }
  icons: IconNode[]
  links: Link[]
  roots: RootGroup[]
  teams: TeamBadge[]
}

/** Generic alias — every scene file exports one of these. */
export type Scene = BlueprintScene
