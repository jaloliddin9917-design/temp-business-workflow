import type { WorkflowScene } from './types'

/**
 * ============================================================================
 *  THE "BIG JSON" — your business workflow as data.
 * ----------------------------------------------------------------------------
 *  This single object is everything the 2.5D canvas draws. To model YOUR
 *  solution, just edit the `nodes` (places) and `flows` (connections) below —
 *  no drawing/canvas code needs to change.
 *
 *  Grid coords: +gx goes RIGHT-and-down, +gy goes LEFT-and-down.
 *  "Depth" (what's drawn in front) is gx + gy — bigger = closer to viewer.
 *
 *  The story modelled here (a typical product/commerce solution):
 *    1. Customers place orders on the Store / platform
 *    2. The Store sends sales data up to HQ (Office)
 *    3. HQ pushes a production plan to the Factory
 *    4. The Factory ships finished goods to the Warehouse (trucks)
 *    5. The Warehouse feeds the Logistics hub (trucks)
 *    6. Logistics delivers to customers (vans)  ↻  payment flows back
 * ============================================================================
 */
export const businessScene: WorkflowScene = {
  meta: {
    title: 'How Our Solution Works',
    subtitle: 'End-to-end business workflow · order → produce → deliver',
  },
  grid: {
    cols: 16,
    rows: 12,
    tile: 64,
  },

  nodes: [
    {
      id: 'office',
      kind: 'office',
      label: 'HQ',
      sub: 'Planning & control',
      gx: 6,
      gy: 1,
      fw: 2,
      fh: 2,
      people: 2,
    },
    {
      id: 'factory',
      kind: 'factory',
      label: 'Factory',
      sub: 'Production',
      step: 3,
      gx: 11,
      gy: 2,
      fw: 3,
      fh: 3,
      people: 4,
    },
    {
      id: 'warehouse',
      kind: 'warehouse',
      label: 'Warehouse',
      sub: 'Stock & pick',
      step: 4,
      gx: 12,
      gy: 7,
      fw: 3,
      fh: 2,
      people: 2,
    },
    {
      id: 'logistics',
      kind: 'logistics',
      label: 'Logistics',
      sub: 'Dispatch & route',
      step: 5,
      gx: 7,
      gy: 6,
      fw: 2,
      fh: 2,
      people: 1,
    },
    {
      id: 'store',
      kind: 'store',
      label: 'Store',
      sub: 'Sales platform',
      step: 2,
      gx: 2,
      gy: 5,
      fw: 2,
      fh: 2,
      people: 2,
    },
    {
      id: 'customers',
      kind: 'customer',
      label: 'Customers',
      sub: 'Place orders',
      step: 1,
      gx: 1,
      gy: 9,
      fw: 3,
      fh: 2,
      people: 5,
    },
  ],

  flows: [
    {
      id: 'order',
      from: 'customers',
      to: 'store',
      kind: 'order',
      label: 'Places order',
    },
    {
      id: 'sales-data',
      from: 'store',
      to: 'office',
      kind: 'data',
      label: 'Sales data',
    },
    {
      id: 'production-plan',
      from: 'office',
      to: 'factory',
      kind: 'data',
      label: 'Production plan',
    },
    {
      id: 'make-goods',
      from: 'factory',
      to: 'warehouse',
      kind: 'goods',
      label: 'Finished goods',
      vehicle: 'truck',
      vehicleCount: 2,
      via: [{ x: 13.5, y: 5.4 }],
    },
    {
      id: 'restock',
      from: 'warehouse',
      to: 'logistics',
      kind: 'goods',
      label: 'Restock dispatch',
      vehicle: 'truck',
      vehicleCount: 1,
      via: [{ x: 11, y: 8.2 }],
    },
    {
      id: 'deliver',
      from: 'logistics',
      to: 'customers',
      kind: 'delivery',
      label: 'Last-mile delivery',
      vehicle: 'van',
      vehicleCount: 3,
      via: [{ x: 5, y: 8.6 }],
    },
    {
      id: 'payment',
      from: 'customers',
      to: 'store',
      kind: 'money',
      label: 'Payment',
      via: [{ x: 0.2, y: 7.4 }],
    },
  ],
}
