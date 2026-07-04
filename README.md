# Business Workflow · Isometric Blueprint

A **generic**, JSON-driven engine for **isometric** business-workflow diagrams,
rendered on an HTML5 canvas in **React + TypeScript**. Describe any business as
one big `Scene` object and the *same* renderer draws it — pan, zoom, hover, and
light animation included.

Ships with **6 example workflows** and a switcher, all drawn from one generic
icon library:

| Example | File | Story |
| ------- | ---- | ----- |
| **E‑commerce** | [`scenes/ecommerce.ts`](src/blueprint/scenes/ecommerce.ts) | browse → buy → fulfil → deliver |
| **SaaS** | [`scenes/saas.ts`](src/blueprint/scenes/saas.ts) | sign‑up → use → scale → retain |
| **Restaurant** | [`scenes/restaurant.ts`](src/blueprint/scenes/restaurant.ts) | order → cook → serve → deliver |
| **Healthcare** | [`scenes/healthcare.ts`](src/blueprint/scenes/healthcare.ts) | book → treat → prescribe → follow‑up |
| **Digital Bank** | [`scenes/bank.ts`](src/blueprint/scenes/bank.ts) | onboard → transact → secure → grow |
| **Manufacturing** | [`scenes/industrial.ts`](src/blueprint/scenes/industrial.ts) | make → store → move → sell |

![blueprint](docs/blueprint.png)

Pure HTML5 Canvas 2D — **no 3D engine, no canvas library**. Switch examples with
the tab bar, or deep-link one with the URL hash (`#saas`, `#bank`, …).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
```

## Rendering JSON from a backend (unknown workflows)

Don't control the incoming JSON? Have a backend send **semantic** data — nodes
with a `type`, and links — and the frontend analyses it, maps types → icons,
**auto-lays-out** the board, and renders. No icon names or coordinates required.

```ts
import { analyzeWorkflow } from './blueprint/contract'

const raw = await fetch('/api/workflow').then((r) => r.json())
const { scene, report } = analyzeWorkflow(raw)   // total — never throws on bad data
// <BlueprintCanvas scene={scene} />  ·  report.warnings lists dropped links / unmapped types
```

👉 **Hand your backend developer [`WORKFLOW_JSON.md`](WORKFLOW_JSON.md)** — the
exact JSON structure, the semantic `type` vocabulary, and a full example. The
live **"⚙ From Backend"** tab renders a payload straight through this pipeline.

## The "big JSON"

Everything in a picture is one [`Scene`](src/blueprint/types.ts) object. The
renderer, camera, hit-testing and animation are all generic — you only ever
edit data:

```ts
export const myScene: Scene = {
  title: 'My Workflow',
  caption: 'step → step → step',
  platform: { width: 1000, ratio: 1.5 },   // the board
  icons:  [ /* generic icon nodes on podiums */ ],
  links:  [ /* wires between nodes */ ],
  roots:  [ /* inputs feeding the board from below */ ],
  teams:  [ /* role badges on the feedback loop */ ],
}
```

### A node (a generic icon on a podium)

```ts
{
  id: 'store',
  icon: 'monitor',     // any kind from the catalog below
  label: 'Online Store', // shown on hover
  u: 0.5, v: 0.06,     // position on the board (u→back, v→front; 0.5,0.5 = centre)
  scale: 1,
  podium: 'disc',      // 'disc' | 'rect' | 'none'
  tint: '#5b8fd4',     // optional accent for person/people/card/shield/flag/pin/…
}
```

### The generic icon catalog

Nothing is tied to an industry — mix and match to model any solution:

- **Places** · `office` `store` `warehouse` `factory` `factories` `house` `hospital` `bank` `datacenter`
- **Tech / data** · `server` `database` `cloud` `laptop` `phone` `monitor` `gear` `robotArm` `robotArmRow`
- **Objects / flow** · `document` `folder` `envelope` `cart` `bag` `parcel` `containers` `coin` `card` `chart` `bulb` `shield` `lock` `gift` `clock` `flag` `pin` `tools` `cones`
- **People** · `person` `people`
- **Vehicles** · `truck` `truckFleet` `ship`
- **Domain flavour** · `beaker` `pill` `plate`

### Links, inputs and the loop

```ts
links: [{ from: 'store', to: 'cart', junction: true }],   // junction = hollow node at the midpoint
roots: [{ id: 'db', label: 'PRODUCTS', kind: 'database', count: 3, dx: -150 }], // kind: 'database' | 'cube' | 'server'
teams: [{ id: 't', label: 'CUSTOMERS', glyph: 'people', angleDeg: -90 }],       // badge on the orbit
```

Badge `glyph` kinds: `person` `people` `gear` `chart` `cart` `shield` `truck`
`bulb` `phone` `coin` `heart` `leaf` `doc` `gift`.

## Add your own workflow

1. Copy any file in [`src/blueprint/scenes/`](src/blueprint/scenes) and edit the
   `icons` / `links` / `roots` / `teams`.
2. Append it to the list in [`scenes/index.ts`](src/blueprint/scenes/index.ts) —
   it appears as a new tab automatically.

## Interaction

| Action          | How                  |
| --------------- | -------------------- |
| Switch example  | tab bar / `#hash`    |
| Pan             | drag                 |
| Zoom            | wheel / `＋ －`        |
| Hover a node    | shows its label      |
| Pause / play    | `❚❚ / ▶`             |
| Reset view      | `⤾`                  |

## Project layout

```
src/
├─ main.tsx
├─ App.tsx                       scene switcher + header
└─ blueprint/
   ├─ types.ts                   the generic Scene schema + icon catalog
   ├─ render.ts                  the isometric line-art renderer + icon library
   ├─ contract.ts                ← backend JSON contract + analyzeWorkflow()
   ├─ BlueprintCanvas.tsx        React canvas: camera, pan/zoom, hover
   └─ scenes/                    ← YOUR DATA (one big JSON per workflow)
      ├─ index.ts                the list the switcher reads
      ├─ ecommerce.ts  saas.ts  restaurant.ts
      ├─ healthcare.ts  bank.ts  industrial.ts
      └─ fromBackend.ts          demo: raw payload → analyzeWorkflow()
```

See [`WORKFLOW_JSON.md`](WORKFLOW_JSON.md) for the backend JSON contract.
