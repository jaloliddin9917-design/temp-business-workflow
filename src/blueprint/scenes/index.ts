import type { Scene } from '../types'
import { ecommerceScene } from './ecommerce'
import { saasScene } from './saas'
import { restaurantScene } from './restaurant'
import { healthcareScene } from './healthcare'
import { bankScene } from './bank'
import { industrialScene } from './industrial'
import { fromBackendScene } from './fromBackend'

export interface SceneEntry {
  id: string
  /** short label for the switcher tab */
  label: string
  scene: Scene
}

/**
 * Every business-workflow example the app can show. Add your own by dropping a
 * new `Scene` file next to these and appending an entry here.
 */
export const scenes: SceneEntry[] = [
  { id: 'ecommerce', label: 'E‑commerce', scene: ecommerceScene },
  { id: 'saas', label: 'SaaS', scene: saasScene },
  { id: 'restaurant', label: 'Restaurant', scene: restaurantScene },
  { id: 'healthcare', label: 'Healthcare', scene: healthcareScene },
  { id: 'bank', label: 'Digital Bank', scene: bankScene },
  { id: 'industrial', label: 'Manufacturing', scene: industrialScene },
  { id: 'backend', label: '⚙ From Backend', scene: fromBackendScene },
]

export {
  ecommerceScene,
  saasScene,
  restaurantScene,
  healthcareScene,
  bankScene,
  industrialScene,
}
