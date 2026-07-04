# Business Workflow — JSON contract (for the backend)

This is the **JSON structure the backend sends** to render a business-workflow
diagram. The frontend does the rest:

```
backend JSON  ──►  analyzeWorkflow()  ──►  Scene  ──►  isometric renderer
                   (validate · map icons · auto-layout · defaults)
```

**You do not send icons or coordinates.** Send *business semantics* — a list of
`nodes` (each with a `type`) and the `links` between them. The frontend maps
each `type` to an icon and lays everything out automatically. Unknown types and
bad links never crash it — they fall back and are reported.

---

## Top-level shape

```jsonc
{
  "title":   "Insurance Claims",                 // optional — heading
  "caption": "file → assess → approve → pay",    // optional — subheading
  "nodes":   [ /* required — the boxes */ ],
  "links":   [ /* optional — the wires */ ],
  "inputs":  [ /* optional — data feeds under the board */ ],
  "loop":    [ /* optional — role badges around the loop */ ]
}
```

### `nodes[]` — the things in the workflow (required)

| Field | Type | Required | Notes |
| ----- | ---- | -------- | ----- |
| `id` | string | **yes** | unique; referenced by links |
| `type` | string | recommended | semantic category → mapped to an icon (see vocab below) |
| `label` | string | no | shown on hover; defaults to `id` |
| `icon` | string | no | force a specific icon (bypasses `type`) — see the icon list |
| `tint` | string | no | hex accent, e.g. `"#5b8fd4"` (people/card/shield/flag/pin/pill…) |
| `u`, `v` | number | no | explicit board position 0–1; **omit → auto-laid-out** |
| `scale` | number | no | size multiplier |
| `podium` | string | no | `"disc"` \| `"rect"` \| `"none"` |

### `links[]` — directed connections (optional)

```jsonc
{ "from": "portal", "to": "claim", "junction": true }
```
`junction` (optional) draws a small hollow node at the mid-point. Links whose
`from`/`to` don't match a node id are **dropped** and counted in the report.

### `inputs[]` — feeds under the board (optional)

```jsonc
{ "label": "POLICIES", "kind": "database", "count": 3 }
```
`kind`: `"database"` \| `"cube"` \| `"server"` (default `database`). `count`
1–6 (default 3). Horizontal spread is automatic.

### `loop[]` — role badges around the feedback loop (optional)

```jsonc
{ "label": "COMPLIANCE", "type": "compliance" }   // or "glyph": "shield"
```
Position around the circle is automatic. `glyph` (optional) or `type` picks the
badge symbol: `person people gear chart cart shield truck bulb phone coin heart leaf doc gift`.

---

## Semantic `type` vocabulary

Send a plain business word. These are the common ones (synonyms in brackets all
map the same); **case/spacing/underscores don't matter**, and anything
unrecognised falls back to a neutral box (and is listed in the report).

| `type` (examples) | drawn as |
| ----------------- | -------- |
| `customer` `client` `user` `patient` `guest` `team` | group of people |
| `person` `agent` `staff` `doctor` `advisor` `driver` | single person |
| `store` `shop` `retail` | shop front |
| `website` `portal` `dashboard` `pos` `atm` `kiosk` | monitor |
| `web` `app` `webapp` `software` | laptop |
| `mobile` `phone` `sms` | smartphone |
| `api` `service` `process` `workflow` `integration` | gear |
| `automation` `robot` | robot arm |
| `database` `db` `ledger` `datalake` `data` | database |
| `records` `folder` `archive` | folder |
| `server` `backend` `compute` `cluster` | server rack |
| `cloud` `hosting` `cdn` `saas` | cloud |
| `warehouse` · `inventory` `stock` `storage` | warehouse · containers |
| `factory` `plant` `kitchen` `production` | factory |
| `office` `hq` `headquarters` | office tower |
| `bank` `branch` | bank building |
| `hospital` `clinic` · `pharmacy` `pill` · `lab` | hospital · pill · beaker |
| `house` `home` `property` | house |
| `payment` `card` `billing` `checkout` | payment card |
| `money` `revenue` `payout` `cash` `wallet` | $ coin |
| `cart` `basket` `order` · `bag` `takeaway` | cart · bag |
| `parcel` `package` `shipment` `goods` `product` | box |
| `delivery` `shipping` `logistics` `courier` `ambulance` | truck |
| `freight` `vessel` `cargo` `port` | ship |
| `document` `report` `contract` `form` `claim` `invoice` | document |
| `email` `mail` `message` `notification` | envelope |
| `analytics` `metrics` `kpi` `reporting` `reviews` | bar chart |
| `idea` `research` `innovation` `strategy` | lightbulb |
| `security` `auth` `compliance` `fraud` `risk` `kyc` | shield |
| `lock` `vault` `encryption` `privacy` | padlock |
| `gift` `reward` `loyalty` `promo` | gift |
| `clock` `schedule` `sla` `appointment` `booking` | clock |
| `flag` `goal` `milestone` `launch` `approval` | flag |
| `location` `address` `map` `region` | map pin |
| `support` `maintenance` `repair` `devops` `ops` | tools |
| `safety` `qa` `quality` `inspection` | cones |
| `food` `meal` `dish` `catering` | plate |

> Prefer to be exact? Set `icon` directly to any of these kinds:
> `office store warehouse factory factories house hospital bank datacenter server
> database cloud laptop phone monitor gear robotArm robotArmRow document folder
> envelope cart bag parcel containers coin card chart bulb shield lock gift clock
> flag pin tools cones person people truck truckFleet ship beaker pill plate`.

---

## Full example payload

```json
{
  "title": "Insurance Claims",
  "caption": "file → assess → approve → pay",
  "nodes": [
    { "id": "policyholder", "label": "Policyholder", "type": "customer" },
    { "id": "portal",       "label": "Claims Portal", "type": "webapp" },
    { "id": "claim",        "label": "Claim",         "type": "claim" },
    { "id": "agent",        "label": "Claims Agent",  "type": "agent" },
    { "id": "policies",     "label": "Policy DB",     "type": "database" },
    { "id": "fraud",        "label": "Fraud Check",   "type": "fraud" },
    { "id": "assessor",     "label": "Assessor",      "type": "person" },
    { "id": "payout",       "label": "Payout",        "type": "payout" },
    { "id": "notify",       "label": "Notification",  "type": "email" }
  ],
  "links": [
    { "from": "policyholder", "to": "portal" },
    { "from": "portal", "to": "claim", "junction": true },
    { "from": "claim", "to": "agent" },
    { "from": "agent", "to": "policies" },
    { "from": "agent", "to": "fraud", "junction": true },
    { "from": "fraud", "to": "assessor" },
    { "from": "assessor", "to": "payout" },
    { "from": "payout", "to": "policyholder" },
    { "from": "payout", "to": "notify" }
  ],
  "inputs": [
    { "label": "POLICIES", "kind": "database" },
    { "label": "RISK MODELS", "kind": "cube" }
  ],
  "loop": [
    { "label": "CUSTOMERS", "type": "customer" },
    { "label": "CLAIMS TEAM", "type": "team" },
    { "label": "COMPLIANCE", "type": "compliance" }
  ]
}
```

Minimum viable payload is just nodes + links — everything else is optional.

---

## How the frontend consumes it

```ts
import { analyzeWorkflow } from './blueprint/contract'
import BlueprintCanvas from './blueprint/BlueprintCanvas'

const raw = await fetch('/api/workflow').then((r) => r.json())
const { scene, report } = analyzeWorkflow(raw)   // never throws on bad data

if (!report.ok) console.warn(report.errors)       // e.g. "Payload has no nodes."
if (report.warnings.length) console.warn(report.warnings) // dropped links, unmapped types…

// <BlueprintCanvas scene={scene} />
```

`analyzeWorkflow()` is **total** — it always returns a renderable `scene`, plus
a `report` you can log during integration:

```ts
report = {
  ok: boolean,
  errors: string[],       // hard problems (e.g. no nodes)
  warnings: string[],     // dropped links, duplicate ids, unmapped types
  nodeCount, linkCount,
  unmappedTypes: string[],
  droppedLinks: number,
}
```

The contract types live in [`src/blueprint/contract.ts`](src/blueprint/contract.ts)
(`WorkflowInput`), and the live "From Backend" tab in the app renders the example
above straight through this pipeline.
