import type { Scene } from '../types'

/**
 * ============================================================================
 *  HEALTHCARE CLINIC — book → treat → prescribe → follow-up.
 *  Patients book in, a doctor treats them with labs + records, pharmacy fills
 *  scripts, billing settles. EHR + imaging feed the board; a patients /
 *  clinicians / admin loop wraps it.
 * ============================================================================
 */
export const healthcareScene: Scene = {
  title: 'Healthcare Clinic',
  caption: 'book → treat → prescribe → follow‑up',
  platform: { width: 1000, ratio: 1.5 },

  icons: [
    { id: 'booking', icon: 'phone', label: 'Booking', u: 0.24, v: 0.1, scale: 0.9 },
    { id: 'clinic', icon: 'hospital', label: 'Clinic', u: 0.5, v: 0.07 },
    { id: 'records', icon: 'folder', label: 'Records', u: 0.76, v: 0.16, scale: 0.9 },
    { id: 'patients', icon: 'people', label: 'Patients', u: 0.12, v: 0.34, tint: '#57b3ad' },
    { id: 'doctor', icon: 'person', label: 'Doctor', u: 0.42, v: 0.4, tint: '#5b8fd4' },
    { id: 'lab', icon: 'beaker', label: 'Lab', u: 0.68, v: 0.44, scale: 0.95 },
    { id: 'database', icon: 'database', label: 'Health Data', u: 0.9, v: 0.56 },
    { id: 'pharmacy', icon: 'pill', label: 'Pharmacy', u: 0.2, v: 0.54, tint: '#df5147' },
    { id: 'scheduling', icon: 'clock', label: 'Scheduling', u: 0.3, v: 0.72, scale: 0.9 },
    { id: 'billing', icon: 'card', label: 'Billing', u: 0.86, v: 0.66 },
    { id: 'monitor', icon: 'monitor', label: 'Monitoring', u: 0.72, v: 0.84, scale: 0.85 },
    { id: 'ambulance', icon: 'truck', label: 'Ambulance', u: 0.46, v: 0.86, tint: '#df5147' },
  ],

  links: [
    { from: 'patients', to: 'booking', junction: true },
    { from: 'booking', to: 'clinic' },
    { from: 'booking', to: 'scheduling' },
    { from: 'clinic', to: 'doctor', junction: true },
    { from: 'clinic', to: 'records' },
    { from: 'records', to: 'database' },
    { from: 'doctor', to: 'lab', junction: true },
    { from: 'lab', to: 'database' },
    { from: 'doctor', to: 'pharmacy' },
    { from: 'pharmacy', to: 'patients' },
    { from: 'doctor', to: 'monitor' },
    { from: 'clinic', to: 'billing', junction: true },
    { from: 'clinic', to: 'ambulance' },
  ],

  roots: [
    { id: 'ehr', label: 'EHR', kind: 'database', count: 3, dx: -150 },
    { id: 'imaging', label: 'IMAGING', kind: 'server', count: 3, dx: 150 },
  ],

  teams: [
    { id: 'patients', label: 'PATIENTS', glyph: 'people', angleDeg: -90 },
    { id: 'clinicians', label: 'CLINICIANS', glyph: 'person', angleDeg: 143 },
    { id: 'admin', label: 'ADMIN', glyph: 'doc', angleDeg: 37 },
  ],
}
