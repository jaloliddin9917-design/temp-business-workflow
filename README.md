# Business Workflow · Isometric Canvas

JSON-driven **isometric** business-workflow diagrams rendered on an HTML5
canvas in **React + TypeScript**. Describe your solution as one big JSON object
and the renderer draws it — pan, zoom, click, and light animation included.

Two themes are included:

| View | Folder | Look |
| ---- | ------ | ---- |
| **Blueprint** (default) | `src/blueprint/` | Clean **line-art** "industrial chip": icons on podiums, wired together, fed by DATA + MODELS, wrapped in a feedback loop of teams |
| **2.5D city** | `src/workflow/` | Colourful filled **2.5D** scene: factory, warehouse, trucks, people on a tiled platform |

![blueprint](docs/blueprint.png)

Pure HTML5 Canvas 2D — **no 3D engine, no canvas library** (~53 KB gzipped).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
```

## Switching views

`src/App.tsx` chooses the view:

```tsx
// default — the line-art blueprint
import BlueprintCanvas from './blueprint/BlueprintCanvas'
import { blueprintScene } from './blueprint/scene'
<BlueprintCanvas scene={blueprintScene} />

// …or the colourful 2.5D city
import BusinessWorkflowCanvas from './workflow/BusinessWorkflowCanvas'
import { businessScene } from './workflow/scene'
<BusinessWorkflowCanvas scene={businessScene} />
```

## The blueprint "big JSON"

Everything in the blueprint is one [`BlueprintScene`](src/blueprint/types.ts)
object in [`src/blueprint/scene.ts`](src/blueprint/scene.ts). Edit it to model
your own solution — no drawing code changes.

```ts
export const blueprintScene: BlueprintScene = {
  platform: { width: 1000, ratio: 1.5 },   // the microchip
  icons:  [ /* things on podiums */ ],
  links:  [ /* wires between icons */ ],
  roots:  [ /* DATA / MODELS feeding the chip */ ],
  teams:  [ /* badges on the feedback loop */ ],
}
```

### An icon (a thing on a podium)

```ts
{
  id: 'factories',
  icon: 'factories',   // see the kinds below
  label: 'Plants',     // shown on hover
  u: 0.66, v: 0.05,    // position on the chip (u→back, v→front; 0.5,0.5 = centre)
  scale: 1,
  podium: 'disc',      // 'disc' | 'rect' | 'none'
}
```

Available `icon` kinds:

`factories` · `factory` · `containers` · `gear` · `robotArm` · `robotArmRow` ·
`ship` · `office` · `coin` · `truck` · `truckFleet` · `parcel` · `tools` · `cones`

### A link (a wire)

```ts
{ from: 'factories', to: 'containers', junction: true }  // junction = hollow node at the midpoint
```

### Roots (inputs under the chip) and Teams (the loop)

```ts
roots: [
  { id: 'data',   label: 'DATA',   kind: 'database', count: 3, dx: -150 },
  { id: 'models', label: 'MODELS', kind: 'cube',     count: 3, dx:  150 },
],
teams: [
  { id: 'analytics',  label: 'ANALYTICS\nTEAMS',  team: 'analytics',  angleDeg: -90 },
  { id: 'data',       label: 'DATA\nTEAMS',       team: 'data',       angleDeg: 143 },
  { id: 'operations', label: 'OPERATIONS\nTEAMS', team: 'operations', angleDeg:  37 },
]
```

## Interaction

| Action          | How                  |
| --------------- | -------------------- |
| Pan             | drag                 |
| Zoom            | wheel / `＋ －`        |
| Hover an icon   | shows its label      |
| Pause / play    | `❚❚ / ▶`             |
| Reset view      | `⤾`                  |

## Project layout

```
src/
├─ main.tsx
├─ App.tsx                       picks which view to render
├─ blueprint/                    ← the line-art industrial-chip diagram
│  ├─ types.ts                   schema (platform, icons, links, roots, teams)
│  ├─ scene.ts                   ← YOUR DATA (the "big JSON")
│  ├─ render.ts                  the isometric line-art renderer
│  └─ BlueprintCanvas.tsx        React canvas: camera, pan/zoom, hover
└─ workflow/                     ← the alternate colourful 2.5D city
   ├─ types.ts  scene.ts  iso.ts  draw.ts  BusinessWorkflowCanvas.tsx
```
