/**
 * ============================================================================
 *  Business Workflow — data model
 * ----------------------------------------------------------------------------
 *  The ENTIRE scene is described by one `WorkflowScene` JSON object.
 *  The canvas renderer reads this object and draws a 2.5D isometric world.
 *  Edit `scene.ts` to describe YOUR solution — no drawing code required.
 * ============================================================================
 */

export interface Vec2 {
  x: number
  y: number
}

/**
 * The category of a place/building in the scene.
 * Drives which 2.5D model + icon is drawn for the node.
 */
export type NodeKind =
  | 'customer' // people who buy — drawn as little houses + customer figures
  | 'store' // sales channel / web platform / shop front
  | 'factory' // production plant (chimney + smoke + workers)
  | 'warehouse' // storage (long low building + loading door)
  | 'logistics' // distribution / dispatch hub (loading bays)
  | 'office' // HQ / management / the "brain" of the solution

/**
 * The category of a connection between two nodes.
 * Drives the colour and whether physical vehicles travel the route.
 */
export type FlowKind =
  | 'order' // a customer request / purchase order (information)
  | 'data' // system / production / management data
  | 'goods' // physical product moving between sites
  | 'delivery' // last-mile delivery to the customer
  | 'money' // payment / revenue

export type VehicleKind = 'truck' | 'van' | 'none'

/** A place in the world: factory, store, warehouse, customer cluster, … */
export interface WorkflowNode {
  id: string
  kind: NodeKind
  label: string
  /** optional secondary line shown under the label (a role, KPI, etc.) */
  sub?: string
  /** step number in the workflow — shown in a badge on the node */
  step?: number

  /** grid anchor (north tile of the footprint), in tile units */
  gx: number
  gy: number
  /** footprint size, in tiles (defaults 2 × 2) */
  fw?: number
  fh?: number
  /** building height in world px before zoom (defaults per kind) */
  height?: number

  /** override the accent colour (otherwise a per-kind default is used) */
  color?: string
  /** how many little people figures to scatter around this node */
  people?: number
}

/** A directed connection describing how work flows between two nodes. */
export interface WorkflowFlow {
  id: string
  /** source node id */
  from: string
  /** target node id */
  to: string
  kind: FlowKind
  label?: string
  /** drive a moving vehicle of this kind along the route (physical flows) */
  vehicle?: VehicleKind
  /** number of vehicles travelling the route at once (defaults 1) */
  vehicleCount?: number
  /** optional intermediate way-points (tile coords) so roads can bend */
  via?: Vec2[]
}

/** The whole scene — this is the "big JSON" the renderer consumes. */
export interface WorkflowScene {
  meta: {
    title: string
    subtitle?: string
  }
  grid: {
    cols: number
    rows: number
    /** tile width in px (tile height is half of this — classic 2:1 iso) */
    tile: number
  }
  nodes: WorkflowNode[]
  flows: WorkflowFlow[]
}
