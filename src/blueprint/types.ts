/**
 * ============================================================================
 *  Blueprint diagram — data model (isometric line-art "industrial chip").
 * ----------------------------------------------------------------------------
 *  One `BlueprintScene` JSON describes the whole picture:
 *    • a central microchip PLATFORM
 *    • ICONS sitting on podiums, wired together by LINKS
 *    • ROOTS (DATA / MODELS) feeding the chip from underneath
 *    • a surrounding feedback loop of TEAMS (Analytics / Data / Operations)
 *  Edit `scene.ts` to change the picture — no drawing code required.
 * ============================================================================
 */

/** Which line-art object is drawn for an icon node. */
export type IconKind =
  | 'factories' // cluster of 3 factories with smokestacks (the big top group)
  | 'factory' // a single factory + smokestack
  | 'containers' // stacked shipping containers / server block
  | 'gear' // 3D cog wheel
  | 'robotArm' // a single articulated robot arm
  | 'robotArmRow' // a row of robot arms on a long bench
  | 'ship' // cargo ship with containers
  | 'office' // multi-storey office building (+ trees)
  | 'coin' // gold $ coin
  | 'truck' // delivery truck
  | 'truckFleet' // a fleet of trucks on a bench
  | 'parcel' // cardboard box
  | 'tools' // screwdriver + wrench
  | 'cones' // traffic cones

export interface IconNode {
  id: string
  icon: IconKind
  label?: string
  /**
   * Position on the chip's top face, in normalised diamond coords:
   *   u 0→1 runs from the LEFT corner to the TOP corner (toward the back)
   *   v 0→1 runs from the LEFT corner to the BOTTOM corner (toward viewer)
   * (0.5, 0.5) is the centre of the chip.
   */
  u: number
  v: number
  /** size multiplier (default 1) */
  scale?: number
  /** podium under the icon (default 'disc'); 'rect' = long bench; 'none' = none */
  podium?: 'disc' | 'rect' | 'none'
}

/** A wire between two icons; a small hollow ellipse marks the join. */
export interface Link {
  from: string
  to: string
  /** draw the hollow junction ellipse at the mid-point (default true) */
  junction?: boolean
}

export type RootKind = 'database' | 'cube'

/** An input group hanging beneath the chip (DATA, MODELS). */
export interface RootGroup {
  id: string
  label: string
  kind: RootKind
  count: number
  /** horizontal offset from chip centre, in px (− = left, + = right) */
  dx: number
}

export type TeamKind = 'analytics' | 'data' | 'operations'

/** A team badge on the surrounding feedback loop. */
export interface TeamBadge {
  id: string
  label: string
  team: TeamKind
  /** angle on the orbit ellipse, in degrees (0 = right, −90 = top) */
  angleDeg: number
}

export interface BlueprintScene {
  /** chip width in world px; height follows `ratio` */
  platform: { width: number; ratio: number }
  icons: IconNode[]
  links: Link[]
  roots: RootGroup[]
  teams: TeamBadge[]
}
