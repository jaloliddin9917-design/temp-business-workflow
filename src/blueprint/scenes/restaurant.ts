import type { Scene } from '../types'

/**
 * ============================================================================
 *  RESTAURANT — order → cook → serve → deliver.
 *  Guests order via an app / the restaurant, the kitchen cooks from a pantry
 *  fed by suppliers, dishes go out for dine-in or delivery. Recipes + orders
 *  feed the board; a guests / kitchen / delivery loop wraps it.
 * ============================================================================
 */
export const restaurantScene: Scene = {
  title: 'Restaurant Workflow',
  caption: 'order → cook → serve → deliver',
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    { id: 'menu', icon: 'document', label: 'Menu', u: 0.2, v: 0.08, scale: 0.85 },
    { id: 'app', icon: 'phone', label: 'Ordering App', u: 0.36, v: 0.1, scale: 0.9 },
    { id: 'restaurant', icon: 'store', label: 'Restaurant', u: 0.58, v: 0.08 },
    { id: 'kitchen', icon: 'factory', label: 'Kitchen', u: 0.82, v: 0.24 },
    { id: 'guests', icon: 'people', label: 'Guests', u: 0.12, v: 0.34, tint: '#e39ab4' },
    { id: 'dishes', icon: 'plate', label: 'Dishes', u: 0.5, v: 0.42, scale: 0.95 },
    { id: 'payment', icon: 'card', label: 'Payment', u: 0.84, v: 0.5, tint: '#e9bd55' },
    { id: 'suppliers', icon: 'truck', label: 'Suppliers', u: 0.3, v: 0.54 },
    { id: 'pantry', icon: 'containers', label: 'Pantry', u: 0.68, v: 0.64, scale: 0.85 },
    { id: 'takeaway', icon: 'bag', label: 'Takeaway', u: 0.2, v: 0.66, tint: '#ef8b3d' },
    { id: 'delivery', icon: 'truck', label: 'Delivery', u: 0.5, v: 0.84 },
    { id: 'reviews', icon: 'chart', label: 'Reviews', u: 0.86, v: 0.82, scale: 0.9 },
  ],

  links: [
    { from: 'guests', to: 'app', junction: true },
    { from: 'app', to: 'restaurant' },
    { from: 'menu', to: 'app' },
    { from: 'restaurant', to: 'kitchen', junction: true },
    { from: 'suppliers', to: 'kitchen' },
    { from: 'kitchen', to: 'pantry' },
    { from: 'kitchen', to: 'dishes', junction: true },
    { from: 'dishes', to: 'payment' },
    { from: 'dishes', to: 'takeaway' },
    { from: 'takeaway', to: 'delivery' },
    { from: 'delivery', to: 'guests', junction: true },
    { from: 'payment', to: 'reviews' },
  ],

  roots: [
    { id: 'recipes', label: 'RECIPES', kind: 'database', count: 3, dx: -150 },
    { id: 'orders', label: 'ORDERS', kind: 'cube', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'guests', label: 'GUESTS', glyph: 'people', angleDeg: -90 },
    { id: 'kitchen', label: 'KITCHEN', glyph: 'person', angleDeg: 143 },
    { id: 'delivery', label: 'DELIVERY', glyph: 'truck', angleDeg: 37 },
  ],
}
