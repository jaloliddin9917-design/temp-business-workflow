import { analyzeWorkflow, type WorkflowInput } from '../contract'

/**
 * ============================================================================
 *  DEMO: a payload exactly as a BACKEND would send it.
 * ----------------------------------------------------------------------------
 *  Note what is NOT here: no icon names, no u/v coordinates, no layout.
 *  Just business semantics — nodes with a `type`, and the links between them.
 *  `analyzeWorkflow()` maps types → icons and auto-lays-out the whole thing.
 *
 *  This models an Insurance Claims workflow — a business the icon library was
 *  never hand-tuned for — to prove the pipeline handles an unknown payload.
 * ============================================================================
 */
export const insuranceInput: WorkflowInput = {
  title: 'Insurance Claims · from backend JSON',
  caption: 'analysed + auto-laid-out from raw semantic JSON (no coordinates)',
  nodes: [
    { id: 'policyholder', label: 'Policyholder', type: 'customer' },
    { id: 'portal', label: 'Claims Portal', type: 'webapp' },
    { id: 'claim', label: 'Claim', type: 'claim' },
    { id: 'agent', label: 'Claims Agent', type: 'agent' },
    { id: 'policies', label: 'Policy DB', type: 'database' },
    { id: 'fraud', label: 'Fraud Check', type: 'fraud' },
    { id: 'assessor', label: 'Assessor', type: 'person' },
    { id: 'repair', label: 'Repair Shop', type: 'repair' },
    { id: 'approval', label: 'Approval', type: 'approval' },
    { id: 'payout', label: 'Payout', type: 'payout' },
    { id: 'notify', label: 'Notification', type: 'email' },
    { id: 'analytics', label: 'Analytics', type: 'analytics' },
  ],
  links: [
    { from: 'policyholder', to: 'portal' },
    { from: 'portal', to: 'claim', junction: true },
    { from: 'claim', to: 'agent' },
    { from: 'agent', to: 'policies' },
    { from: 'agent', to: 'fraud', junction: true },
    { from: 'fraud', to: 'assessor' },
    { from: 'assessor', to: 'repair' },
    { from: 'assessor', to: 'approval', junction: true },
    { from: 'approval', to: 'payout' },
    { from: 'payout', to: 'policyholder' },
    { from: 'approval', to: 'notify' },
    { from: 'payout', to: 'analytics' },
  ],
  inputs: [
    { label: 'POLICIES', kind: 'database' },
    { label: 'RISK MODELS', kind: 'cube' },
  ],
  loop: [
    { label: 'CUSTOMERS', type: 'customer' },
    { label: 'CLAIMS TEAM', type: 'team' },
    { label: 'COMPLIANCE', type: 'compliance' },
  ],
}

/** The analyzer output the switcher renders. `report` is handy while integrating. */
const analysed = analyzeWorkflow(insuranceInput)
export const fromBackendScene = analysed.scene
export const fromBackendReport = analysed.report
