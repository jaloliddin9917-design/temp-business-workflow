import type { Scene } from '../types'

/**
 * ============================================================================
 *  DIGITAL BANK — onboard → transact → secure → grow.
 *  Customers bank via mobile / ATM on a core-banking backend with a ledger,
 *  guarded by a vault + security. Ledger + risk models feed the board; a
 *  customers / risk & compliance / advisors loop wraps it.
 * ============================================================================
 */
export const bankScene: Scene = {
  title: 'Digital Bank',
  caption: 'onboard → transact → secure → grow',
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    { id: 'mobile', icon: 'phone', label: 'Mobile Banking', u: 0.26, v: 0.1, scale: 0.9 },
    { id: 'bank', icon: 'bank', label: 'Bank', u: 0.52, v: 0.07 },
    { id: 'atm', icon: 'monitor', label: 'ATM', u: 0.78, v: 0.16, scale: 0.9 },
    { id: 'customers', icon: 'people', label: 'Customers', u: 0.12, v: 0.34, tint: '#5b8fd4' },
    { id: 'vault', icon: 'lock', label: 'Vault', u: 0.42, v: 0.4 },
    { id: 'security', icon: 'shield', label: 'Security', u: 0.68, v: 0.44, tint: '#7cc488' },
    { id: 'cards', icon: 'card', label: 'Cards', u: 0.9, v: 0.5, tint: '#e9bd55' },
    { id: 'server', icon: 'server', label: 'Core Banking', u: 0.2, v: 0.54 },
    { id: 'ledger', icon: 'database', label: 'Ledger', u: 0.86, v: 0.66 },
    { id: 'payments', icon: 'coin', label: 'Payments', u: 0.5, v: 0.72 },
    { id: 'analytics', icon: 'chart', label: 'Analytics', u: 0.28, v: 0.74, scale: 0.9 },
    { id: 'advisor', icon: 'person', label: 'Advisor', u: 0.72, v: 0.86, tint: '#57b3ad' },
  ],

  links: [
    { from: 'customers', to: 'mobile', junction: true },
    { from: 'mobile', to: 'bank' },
    { from: 'bank', to: 'atm' },
    { from: 'bank', to: 'server', junction: true },
    { from: 'server', to: 'ledger', junction: true },
    { from: 'mobile', to: 'cards' },
    { from: 'cards', to: 'payments', junction: true },
    { from: 'payments', to: 'customers' },
    { from: 'bank', to: 'vault' },
    { from: 'vault', to: 'security' },
    { from: 'security', to: 'server' },
    { from: 'payments', to: 'analytics' },
    { from: 'advisor', to: 'customers' },
  ],

  roots: [
    { id: 'ledger', label: 'LEDGER', kind: 'database', count: 3, dx: -150 },
    { id: 'risk', label: 'RISK MODELS', kind: 'cube', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'customers', label: 'CUSTOMERS', glyph: 'people', angleDeg: -90 },
    { id: 'risk', label: 'RISK & COMPLIANCE', glyph: 'shield', angleDeg: 143 },
    { id: 'advisors', label: 'ADVISORS', glyph: 'person', angleDeg: 37 },
  ],
}
