import type { Scene } from '../types'

/**
 * ============================================================================
 *  SAAS PLATFORM — sign-up → use → scale → retain.
 *  Web + mobile clients hit an API backed by compute + a database, fed by an
 *  event lake + ML models, wrapped in a users / engineering / success loop.
 * ============================================================================
 */
export const saasScene: Scene = {
  title: 'SaaS Platform',
  caption: 'sign‑up → use → scale → retain',
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    { id: 'cloud', icon: 'cloud', label: 'Cloud', u: 0.2, v: 0.07, scale: 0.95, podium: 'none' },
    { id: 'webapp', icon: 'laptop', label: 'Web App', u: 0.38, v: 0.12 },
    { id: 'mobile', icon: 'phone', label: 'Mobile App', u: 0.62, v: 0.07 },
    { id: 'api', icon: 'gear', label: 'API', u: 0.84, v: 0.22, scale: 0.95 },
    { id: 'users', icon: 'people', label: 'Users', u: 0.12, v: 0.32, tint: '#57b3ad' },
    { id: 'database', icon: 'database', label: 'Database', u: 0.46, v: 0.36 },
    { id: 'server', icon: 'server', label: 'Compute', u: 0.72, v: 0.44 },
    { id: 'auth', icon: 'shield', label: 'Auth', u: 0.9, v: 0.56, tint: '#5b8fd4' },
    { id: 'billing', icon: 'card', label: 'Billing', u: 0.3, v: 0.54, tint: '#7cc488' },
    { id: 'analytics', icon: 'chart', label: 'Analytics', u: 0.66, v: 0.68 },
    { id: 'email', icon: 'envelope', label: 'Email', u: 0.16, v: 0.68, scale: 0.9 },
    { id: 'docs', icon: 'document', label: 'Docs', u: 0.46, v: 0.86, scale: 0.85 },
  ],

  links: [
    { from: 'users', to: 'webapp', junction: true },
    { from: 'users', to: 'mobile' },
    { from: 'webapp', to: 'api', junction: true },
    { from: 'mobile', to: 'api' },
    { from: 'api', to: 'server' },
    { from: 'api', to: 'database', junction: true },
    { from: 'server', to: 'cloud' },
    { from: 'api', to: 'auth' },
    { from: 'webapp', to: 'billing' },
    { from: 'billing', to: 'analytics', junction: true },
    { from: 'api', to: 'email' },
    { from: 'analytics', to: 'users' },
    { from: 'docs', to: 'users' },
  ],

  roots: [
    { id: 'lake', label: 'EVENT LAKE', kind: 'database', count: 3, dx: -150 },
    { id: 'models', label: 'ML MODELS', kind: 'cube', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'users', label: 'USERS', glyph: 'people', angleDeg: -90 },
    { id: 'eng', label: 'ENGINEERING', glyph: 'gear', angleDeg: 143 },
    { id: 'success', label: 'SUCCESS', glyph: 'heart', angleDeg: 37 },
  ],
}
