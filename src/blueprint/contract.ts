import type { BadgeGlyph, IconKind, Link, RootKind, Scene } from './types'

/**
 * ============================================================================
 *  WORKFLOW INGESTION CONTRACT
 * ----------------------------------------------------------------------------
 *  This is the boundary between an UNKNOWN backend payload and the renderer.
 *
 *  The backend does NOT need to know anything about the diagram — no icon
 *  names, no pixel/board coordinates. It sends *semantic business data*:
 *  a list of nodes (each with a `type`) and the links between them.
 *
 *      raw WorkflowInput  ──►  analyzeWorkflow()  ──►  Scene  ──►  renderer
 *
 *  `analyzeWorkflow()` validates the payload, maps each node's `type` to an
 *  icon, auto-lays-out anything without explicit coordinates, fills defaults,
 *  and returns a render-ready `Scene` plus an `AnalysisReport` (errors +
 *  warnings) so you can see exactly how an unfamiliar payload was interpreted.
 * ============================================================================
 */

// ---------------------------------------------------------------------------
//  The external contract — what a backend sends
// ---------------------------------------------------------------------------
export interface WorkflowNodeInput {
  /** stable id, referenced by links (required) */
  id: string
  /** shown on hover; defaults to the id */
  label?: string
  /** semantic category, e.g. 'customer' | 'payment' | 'database' | 'delivery'.
   *  Mapped to an icon by the analyzer (unknown → a neutral default). */
  type?: string
  /** explicit icon override — bypasses `type` mapping (must be a known kind) */
  icon?: IconKind
  /** accent colour (hex) for icons that support it */
  tint?: string
  /** size multiplier (default auto) */
  scale?: number
  /** podium under the icon (default 'disc') */
  podium?: 'disc' | 'rect' | 'none'
  /** OPTIONAL explicit board position; omit and it is auto-laid-out */
  u?: number
  v?: number
}

export interface WorkflowLinkInput {
  from: string
  to: string
  /** optional (not drawn yet — reserved) */
  label?: string
  /** hollow node at the mid-point (default false) */
  junction?: boolean
}

export interface WorkflowInputGroupInput {
  id?: string
  label: string
  /** 'database' | 'cube' | 'server' (default 'database') */
  kind?: RootKind
  count?: number
}

export interface WorkflowLoopInput {
  id?: string
  label: string
  /** explicit badge glyph, or supply `type` and let the analyzer pick */
  glyph?: BadgeGlyph
  type?: string
}

/** The whole payload — the "JSON structure" to hand a backend developer. */
export interface WorkflowInput {
  title?: string
  caption?: string
  platform?: { width?: number; ratio?: number }
  nodes: WorkflowNodeInput[]
  links?: WorkflowLinkInput[]
  /** inputs feeding the board from underneath (data stores, suppliers…) */
  inputs?: WorkflowInputGroupInput[]
  /** role badges around the feedback loop (customers, teams, partners…) */
  loop?: WorkflowLoopInput[]
}

/** What the analyzer learned about a payload — surface this during integration. */
export interface AnalysisReport {
  ok: boolean
  errors: string[]
  warnings: string[]
  nodeCount: number
  linkCount: number
  /** node `type`s that had no mapping and fell back to the default icon */
  unmappedTypes: string[]
  /** links dropped because they referenced a missing node id */
  droppedLinks: number
}

// ---------------------------------------------------------------------------
//  Known vocabulary (runtime guards — keep in sync with types.ts)
// ---------------------------------------------------------------------------
const ICON_KINDS: IconKind[] = [
  'office', 'store', 'warehouse', 'factory', 'factories', 'house', 'hospital', 'bank', 'datacenter',
  'server', 'database', 'cloud', 'laptop', 'phone', 'monitor', 'gear', 'robotArm', 'robotArmRow',
  'document', 'folder', 'envelope', 'cart', 'bag', 'parcel', 'containers', 'coin', 'card', 'chart',
  'bulb', 'shield', 'lock', 'gift', 'clock', 'flag', 'pin', 'tools', 'cones',
  'person', 'people', 'truck', 'truckFleet', 'ship', 'beaker', 'pill', 'plate',
]
const ICON_SET = new Set<string>(ICON_KINDS)
const GLYPHS: BadgeGlyph[] = ['person', 'people', 'gear', 'chart', 'cart', 'shield', 'truck', 'bulb', 'phone', 'coin', 'heart', 'leaf', 'doc', 'gift']
const GLYPH_SET = new Set<string>(GLYPHS)

const DEFAULT_ICON: IconKind = 'parcel'
const DEFAULT_GLYPH: BadgeGlyph = 'person'

// ---------------------------------------------------------------------------
//  Semantic maps — business term → icon / badge glyph (with synonyms)
// ---------------------------------------------------------------------------
const TYPE_ICON: Record<string, IconKind> = {
  customer: 'people', customers: 'people', client: 'people', clients: 'people', user: 'people', users: 'people',
  guest: 'people', guests: 'people', patient: 'people', patients: 'people', audience: 'people', member: 'people',
  members: 'people', team: 'people', teams: 'people', crowd: 'people', people: 'people',
  person: 'person', staff: 'person', employee: 'person', agent: 'person', doctor: 'person', nurse: 'person',
  advisor: 'person', driver: 'person', worker: 'person', operator: 'person', manager: 'person', clerk: 'person',
  store: 'store', shop: 'store', retail: 'store', storefront: 'store', outlet: 'store',
  pos: 'monitor', kiosk: 'monitor', atm: 'monitor', website: 'monitor', site: 'monitor', portal: 'monitor',
  dashboard: 'monitor', screen: 'monitor', desktop: 'monitor', terminal: 'monitor', monitor: 'monitor', monitoring: 'monitor',
  web: 'laptop', webapp: 'laptop', app: 'laptop', software: 'laptop', laptop: 'laptop', computer: 'laptop',
  mobile: 'phone', phone: 'phone', smartphone: 'phone', sms: 'phone', ussd: 'phone', call: 'phone',
  api: 'gear', service: 'gear', microservice: 'gear', engine: 'gear', process: 'gear', workflow: 'gear',
  pipeline: 'gear', integration: 'gear', middleware: 'gear', gear: 'gear', rule: 'gear', rules: 'gear',
  automation: 'robotArm', robot: 'robotArm', robotics: 'robotArm', assembly: 'robotArmRow',
  database: 'database', db: 'database', datastore: 'database', ledger: 'database', datalake: 'database', data: 'database',
  records: 'folder', folder: 'folder', archive: 'folder', files: 'folder',
  server: 'server', backend: 'server', compute: 'server', vm: 'server', host: 'server', cluster: 'server', core: 'server',
  datacenter: 'datacenter',
  cloud: 'cloud', hosting: 'cloud', cdn: 'cloud', saas: 'cloud', paas: 'cloud',
  warehouse: 'warehouse', depot: 'warehouse',
  inventory: 'containers', stock: 'containers', storage: 'containers', containers: 'containers',
  factory: 'factory', plant: 'factory', kitchen: 'factory', production: 'factory', mill: 'factory',
  manufacturing: 'factories', plants: 'factories',
  office: 'office', hq: 'office', headquarters: 'office', building: 'office',
  bank: 'bank', branch: 'bank', treasury: 'bank',
  hospital: 'hospital', clinic: 'hospital', health: 'hospital',
  pharmacy: 'pill', pill: 'pill', medicine: 'pill', drug: 'pill', prescription: 'pill', rx: 'pill',
  lab: 'beaker', laboratory: 'beaker', beaker: 'beaker', testing: 'beaker',
  house: 'house', home: 'house', property: 'house', housing: 'house',
  payment: 'card', card: 'card', billing: 'card', checkout: 'card', pay: 'card', transaction: 'card',
  invoice: 'document', receipt: 'document',
  money: 'coin', revenue: 'coin', cash: 'coin', payout: 'coin', finance: 'coin', fund: 'coin', wallet: 'coin',
  settlement: 'coin', payments: 'coin',
  cart: 'cart', basket: 'cart', order: 'cart', orders: 'cart', purchase: 'cart',
  bag: 'bag', takeaway: 'bag', shopping: 'bag',
  parcel: 'parcel', package: 'parcel', packaging: 'parcel', packing: 'parcel', box: 'parcel', shipment: 'parcel',
  goods: 'parcel', product: 'parcel', item: 'parcel',
  delivery: 'truck', shipping: 'truck', logistics: 'truck', transport: 'truck', courier: 'truck', dispatch: 'truck',
  ambulance: 'truck', truck: 'truck',
  fleet: 'truckFleet',
  freight: 'ship', vessel: 'ship', ship: 'ship', port: 'ship', cargo: 'ship',
  document: 'document', doc: 'document', file: 'document', report: 'document', contract: 'document', form: 'document',
  menu: 'document', claim: 'document', policy: 'document', application: 'document',
  email: 'envelope', mail: 'envelope', message: 'envelope', notification: 'envelope', notify: 'envelope',
  inbox: 'envelope', newsletter: 'envelope', envelope: 'envelope',
  analytics: 'chart', metrics: 'chart', kpi: 'chart', stats: 'chart', bi: 'chart', reporting: 'chart',
  reviews: 'chart', insights: 'chart', chart: 'chart', forecast: 'chart',
  idea: 'bulb', innovation: 'bulb', rnd: 'bulb', research: 'bulb', strategy: 'bulb', bulb: 'bulb',
  security: 'shield', auth: 'shield', authentication: 'shield', compliance: 'shield', firewall: 'shield',
  protection: 'shield', fraud: 'shield', risk: 'shield', shield: 'shield', verification: 'shield', kyc: 'shield',
  lock: 'lock', vault: 'lock', encryption: 'lock', privacy: 'lock', secure: 'lock',
  gift: 'gift', reward: 'gift', rewards: 'gift', loyalty: 'gift', promo: 'gift', promotion: 'gift', bonus: 'gift',
  clock: 'clock', schedule: 'clock', scheduling: 'clock', sla: 'clock', time: 'clock', appointment: 'clock',
  booking: 'clock', calendar: 'clock', deadline: 'clock',
  flag: 'flag', goal: 'flag', milestone: 'flag', launch: 'flag', target: 'flag', release: 'flag',
  approval: 'flag', approved: 'flag',
  location: 'pin', pin: 'pin', address: 'pin', map: 'pin', region: 'pin', geo: 'pin',
  support: 'tools', maintenance: 'tools', repair: 'tools', tools: 'tools', devops: 'tools', helpdesk: 'tools', ops: 'tools',
  safety: 'cones', qa: 'cones', quality: 'cones', inspection: 'cones', cones: 'cones',
  food: 'plate', meal: 'plate', dish: 'plate', plate: 'plate', catering: 'plate',
}

const TYPE_GLYPH: Record<string, BadgeGlyph> = {
  customer: 'people', customers: 'people', client: 'people', user: 'people', users: 'people', team: 'people',
  teams: 'people', guest: 'people', patient: 'people', audience: 'people', community: 'people', people: 'people',
  person: 'person', staff: 'person', agent: 'person', advisor: 'person', employee: 'person', manager: 'person', doctor: 'person',
  ops: 'gear', operations: 'gear', engineering: 'gear', devops: 'gear', process: 'gear', gear: 'gear',
  analytics: 'chart', data: 'chart', metrics: 'chart', reporting: 'chart', chart: 'chart',
  sales: 'cart', orders: 'cart', cart: 'cart',
  security: 'shield', compliance: 'shield', risk: 'shield', legal: 'shield', shield: 'shield',
  logistics: 'truck', delivery: 'truck', shipping: 'truck', truck: 'truck',
  product: 'bulb', innovation: 'bulb', strategy: 'bulb', idea: 'bulb', bulb: 'bulb',
  support: 'phone', contact: 'phone', phone: 'phone',
  revenue: 'coin', billing: 'coin', finance: 'coin', coin: 'coin',
  success: 'heart', care: 'heart', health: 'heart', heart: 'heart',
  sustainability: 'leaf', green: 'leaf', esg: 'leaf', leaf: 'leaf',
  admin: 'doc', docs: 'doc', documentation: 'doc', records: 'doc', doc: 'doc',
  marketing: 'gift', loyalty: 'gift', rewards: 'gift', gift: 'gift',
}

// ---------------------------------------------------------------------------
//  Resolution helpers
// ---------------------------------------------------------------------------
function norm(s: string | undefined): string {
  return (s ?? '').toLowerCase().replace(/[\s_-]+/g, '').trim()
}
function tokens(s: string | undefined): string[] {
  return (s ?? '').toLowerCase().split(/[^a-z0-9&]+/).filter(Boolean)
}
function clampU(x: number): number {
  return Math.max(0.05, Math.min(0.95, x))
}

function resolveIcon(node: WorkflowNodeInput, unmapped: Set<string>): IconKind {
  if (node.icon && ICON_SET.has(node.icon)) return node.icon
  for (const k of [node.type, node.id, node.label]) {
    const n = norm(k)
    if (ICON_SET.has(n)) return n as IconKind
    if (TYPE_ICON[n]) return TYPE_ICON[n]
  }
  for (const src of [node.type, node.label, node.id]) {
    for (const w of tokens(src)) {
      if (ICON_SET.has(w)) return w as IconKind
      if (TYPE_ICON[w]) return TYPE_ICON[w]
    }
  }
  if (node.type) unmapped.add(node.type)
  return DEFAULT_ICON
}

function resolveGlyph(loop: WorkflowLoopInput): BadgeGlyph {
  if (loop.glyph && GLYPH_SET.has(loop.glyph)) return loop.glyph
  for (const k of [loop.type, loop.label]) {
    const n = norm(k)
    if (GLYPH_SET.has(n)) return n as BadgeGlyph
    if (TYPE_GLYPH[n]) return TYPE_GLYPH[n]
  }
  for (const src of [loop.type, loop.label]) {
    for (const w of tokens(src)) {
      if (GLYPH_SET.has(w)) return w as BadgeGlyph
      if (TYPE_GLYPH[w]) return TYPE_GLYPH[w]
    }
  }
  return DEFAULT_GLYPH
}

/**
 * Auto-layout for nodes without explicit coordinates. Nodes are first ordered
 * by their distance (longest path) from a source — so connected nodes sit next
 * to each other in the sequence — then snake-filled across a grid that covers
 * the whole board. Works for chains and branchy graphs alike.
 */
function autoLayout(nodes: WorkflowNodeInput[], links: WorkflowLinkInput[]): Map<string, { u: number; v: number }> {
  const ids = nodes.map((n) => n.id)
  const layer = new Map<string, number>(ids.map((id) => [id, 0]))
  // relax longest-path layers (cap iterations = node count → safe with cycles)
  for (let iter = 0; iter < ids.length; iter++) {
    let changed = false
    for (const l of links) {
      const nl = layer.get(l.from)! + 1
      if (nl > layer.get(l.to)!) {
        layer.set(l.to, nl)
        changed = true
      }
    }
    if (!changed) break
  }
  // stable sort by layer keeps connected nodes adjacent in the sequence
  const ordered = [...ids].sort((a, b) => layer.get(a)! - layer.get(b)!)
  const N = ordered.length
  const cols = Math.max(1, Math.round(Math.sqrt(N * 1.3)))
  const rows = Math.max(1, Math.ceil(N / cols))
  const pos = new Map<string, { u: number; v: number }>()
  ordered.forEach((id, idx) => {
    const row = Math.floor(idx / cols)
    let col = idx % cols
    if (row % 2 === 1) col = cols - 1 - col // serpentine → short links row-to-row
    const rr = cols === 1 ? 0.5 : col / (cols - 1)
    const cc = rows === 1 ? 0.5 : row / (rows - 1)
    pos.set(id, { u: 0.15 + rr * 0.7, v: 0.15 + cc * 0.7 })
  })
  return pos
}

// ---------------------------------------------------------------------------
//  The analyzer
// ---------------------------------------------------------------------------
export function analyzeWorkflow(input: WorkflowInput): { scene: Scene; report: AnalysisReport } {
  const errors: string[] = []
  const warnings: string[] = []
  const unmapped = new Set<string>()

  const rawNodes = Array.isArray(input?.nodes) ? input.nodes : []
  if (rawNodes.length === 0) errors.push('Payload has no nodes.')

  const seen = new Set<string>()
  const nodes = rawNodes.filter((n) => {
    if (!n || typeof n.id !== 'string' || n.id.length === 0) {
      warnings.push('Skipped a node without a valid id.')
      return false
    }
    if (seen.has(n.id)) {
      warnings.push(`Duplicate node id "${n.id}" skipped.`)
      return false
    }
    seen.add(n.id)
    return true
  })
  const idset = new Set(nodes.map((n) => n.id))

  const rawLinks = Array.isArray(input?.links) ? input.links : []
  const links = rawLinks.filter((l) => l && idset.has(l.from) && idset.has(l.to))
  const droppedLinks = rawLinks.length - links.length
  if (droppedLinks > 0) warnings.push(`${droppedLinks} link(s) referenced a missing node and were dropped.`)

  const pos = autoLayout(nodes, links)

  const icons = nodes.map((n) => {
    const placed = typeof n.u === 'number' && typeof n.v === 'number' ? { u: n.u, v: n.v } : pos.get(n.id)!
    return {
      id: n.id,
      icon: resolveIcon(n, unmapped),
      label: n.label ?? n.id,
      u: clampU(placed.u),
      v: clampU(placed.v),
      scale: n.scale ?? 0.85,
      podium: n.podium ?? 'disc',
      tint: n.tint,
    }
  })

  const rawInputs = Array.isArray(input?.inputs) ? input.inputs : []
  const roots = rawInputs.map((g, i) => {
    const kind: RootKind = g.kind === 'cube' || g.kind === 'server' ? g.kind : 'database'
    return {
      id: g.id ?? `input${i}`,
      label: g.label ?? `INPUT ${i + 1}`,
      kind,
      count: Math.max(1, Math.min(6, g.count ?? 3)),
      dx: rawInputs.length <= 1 ? 0 : -150 + (i * 300) / (rawInputs.length - 1),
    }
  })

  const rawLoop = Array.isArray(input?.loop) ? input.loop : []
  const teams = rawLoop.map((b, i) => ({
    id: b.id ?? `loop${i}`,
    label: b.label ?? `ROLE ${i + 1}`,
    glyph: resolveGlyph(b),
    angleDeg: -90 + (i * 360) / Math.max(1, rawLoop.length),
  }))

  if (unmapped.size > 0) warnings.push(`Unmapped node types → default "${DEFAULT_ICON}" icon: ${[...unmapped].join(', ')}.`)

  const cleanLinks: Link[] = links.map((l) => ({ from: l.from, to: l.to, junction: l.junction === true }))

  const scene: Scene = {
    title: input.title,
    caption: input.caption,
    platform: { width: input.platform?.width ?? 1000, ratio: input.platform?.ratio ?? 1.5 },
    icons,
    links: cleanLinks,
    roots,
    teams,
  }

  return {
    scene,
    report: {
      ok: errors.length === 0,
      errors,
      warnings,
      nodeCount: nodes.length,
      linkCount: links.length,
      unmappedTypes: [...unmapped],
      droppedLinks,
    },
  }
}
