import type { BlueprintScene } from './types'

/**
 * ============================================================================
 *  THE "BIG JSON" for the line-art blueprint diagram.
 * ----------------------------------------------------------------------------
 *  Positions (u,v) were measured from the reference image and converted to the
 *  chip's normalised diamond coordinates:
 *     u: 0 = left corner → 1 = top corner   (toward the back)
 *     v: 0 = left corner → 1 = bottom corner (toward the viewer)
 *  Edit freely to model your own solution.
 * ============================================================================
 */
export const blueprintScene: BlueprintScene = {
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    // --- back row (top of the chip) ---
    { id: 'factories', icon: 'factories', label: 'Plants', u: 0.66, v: 0.05, scale: 1, podium: 'none' },
    { id: 'containers', icon: 'containers', label: 'Inventory', u: 0.8, v: 0.28, scale: 0.92 },
    { id: 'cones', icon: 'cones', label: 'Safety', u: 0.71, v: 0.22, scale: 0.95, podium: 'none' },
    { id: 'gear', icon: 'gear', label: 'Process', u: 0.88, v: 0.59, scale: 0.95 },
    { id: 'robotRow', icon: 'robotArmRow', label: 'Assembly', u: 0.2, v: 0.05, scale: 1, podium: 'rect' },

    // --- middle row ---
    { id: 'factory', icon: 'factory', label: 'Production', u: 0.36, v: 0.29, scale: 0.85 },
    { id: 'office', icon: 'office', label: 'HQ', u: 0.53, v: 0.47, scale: 0.95 },
    { id: 'coin', icon: 'coin', label: 'Revenue', u: 0.675, v: 0.7, scale: 0.85 },
    { id: 'robotArm', icon: 'robotArm', label: 'Robotics', u: 0.89, v: 0.92, scale: 0.85 },

    // --- front row (toward viewer) ---
    { id: 'ship', icon: 'ship', label: 'Shipping', u: 0.1, v: 0.33, scale: 0.95 },
    { id: 'parcel', icon: 'parcel', label: 'Packages', u: 0.13, v: 0.61, scale: 0.72 },
    { id: 'truck', icon: 'truck', label: 'Delivery', u: 0.34, v: 0.73, scale: 0.9 },
    { id: 'fleet', icon: 'truckFleet', label: 'Fleet', u: 0.58, v: 0.86, scale: 1, podium: 'rect' },
    { id: 'tools', icon: 'tools', label: 'Maintenance', u: 0.15, v: 0.86, scale: 0.72 },
  ],

  links: [
    { from: 'factories', to: 'containers', junction: true },
    { from: 'factories', to: 'factory' },
    { from: 'containers', to: 'office', junction: true },
    { from: 'containers', to: 'gear' },
    { from: 'office', to: 'coin', junction: true },
    { from: 'gear', to: 'coin' },
    { from: 'coin', to: 'robotArm' },
    { from: 'coin', to: 'truck', junction: true },
    { from: 'office', to: 'factory' },
    { from: 'office', to: 'truck' },
    { from: 'factory', to: 'ship' },
    { from: 'ship', to: 'parcel' },
    { from: 'parcel', to: 'truck' },
    { from: 'truck', to: 'tools' },
    { from: 'truck', to: 'fleet' },
    { from: 'robotRow', to: 'factory', junction: true },
  ],

  roots: [
    { id: 'data', label: 'DATA', kind: 'database', count: 3, dx: -150 },
    { id: 'models', label: 'MODELS', kind: 'cube', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'analytics', label: 'ANALYTICS\nTEAMS', team: 'analytics', angleDeg: -90 },
    { id: 'data', label: 'DATA\nTEAMS', team: 'data', angleDeg: 143 },
    { id: 'operations', label: 'OPERATIONS\nTEAMS', team: 'operations', angleDeg: 37 },
  ],
}
