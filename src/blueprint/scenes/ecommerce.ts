import type { Scene } from '../types'

/**
 * ============================================================================
 *  E-COMMERCE — the whole online-retail workflow as one big JSON.
 *  browse → buy → fulfil → deliver, with the store fed by a catalog + CDN and
 *  wrapped in a customers / merchants / support loop.
 * ============================================================================
 */
export const ecommerceScene: Scene = {
  title: 'E‑commerce Order Flow',
  caption: 'browse → buy → fulfil → deliver',
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    { id: 'catalog', icon: 'database', label: 'Catalog', u: 0.2, v: 0.1, scale: 0.9 },
    { id: 'store', icon: 'monitor', label: 'Online Store', u: 0.5, v: 0.06 },
    { id: 'cloud', icon: 'cloud', label: 'Cloud Hosting', u: 0.8, v: 0.12, scale: 0.95, podium: 'none' },
    { id: 'customers', icon: 'people', label: 'Customers', u: 0.12, v: 0.34, tint: '#5b8fd4' },
    { id: 'cart', icon: 'cart', label: 'Cart', u: 0.6, v: 0.3, scale: 0.9 },
    { id: 'payment', icon: 'card', label: 'Payment', u: 0.84, v: 0.42, scale: 0.95, tint: '#7cc488' },
    { id: 'warehouse', icon: 'warehouse', label: 'Warehouse', u: 0.38, v: 0.5, scale: 0.9 },
    { id: 'inventory', icon: 'containers', label: 'Inventory', u: 0.66, v: 0.62, scale: 0.9 },
    { id: 'packing', icon: 'parcel', label: 'Packing', u: 0.22, v: 0.66, scale: 0.8 },
    { id: 'analytics', icon: 'chart', label: 'Analytics', u: 0.88, v: 0.72, scale: 0.9 },
    { id: 'courier', icon: 'truck', label: 'Delivery', u: 0.5, v: 0.84, scale: 0.95 },
    { id: 'support', icon: 'phone', label: 'Support', u: 0.16, v: 0.86, scale: 0.85 },
  ],

  links: [
    { from: 'customers', to: 'store', junction: true },
    { from: 'store', to: 'catalog' },
    { from: 'store', to: 'cloud' },
    { from: 'store', to: 'cart' },
    { from: 'cart', to: 'payment', junction: true },
    { from: 'payment', to: 'warehouse' },
    { from: 'warehouse', to: 'inventory' },
    { from: 'warehouse', to: 'packing', junction: true },
    { from: 'packing', to: 'courier' },
    { from: 'courier', to: 'customers', junction: true },
    { from: 'payment', to: 'analytics' },
    { from: 'support', to: 'customers' },
  ],

  roots: [
    { id: 'products', label: 'PRODUCTS', kind: 'database', count: 3, dx: -150 },
    { id: 'cdn', label: 'CDN', kind: 'server', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'buyers', label: 'CUSTOMERS', glyph: 'people', angleDeg: -90 },
    { id: 'merch', label: 'MERCHANTS', glyph: 'person', angleDeg: 143 },
    { id: 'support', label: 'SUPPORT', glyph: 'phone', angleDeg: 37 },
  ],
}
