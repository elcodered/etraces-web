import routes from './franchiseRoutes.json'
import { franchiseRequirements } from './applicationRequirements'

export const previewCooperatives = [
  { id: 'COOP-001', name: 'Buhangin Transport Cooperative', registration: 'SAMPLE-REG-001', representative: 'Alex Santos', email: 'alex@example.com', contact: 'Sample contact 001', status: 'Awaiting review', submitted: '2026-10-15', missing: [] },
  { id: 'COOP-002', name: 'Ampayon Drivers Cooperative', registration: 'SAMPLE-REG-002', representative: 'Jamie Reyes', email: 'jamie@example.com', contact: 'Sample contact 002', status: 'Approved', submitted: '2026-10-14', missing: [] },
  { id: 'COOP-003', name: 'Libertad Mobility Cooperative', registration: '', representative: 'Sam Cruz', email: 'sam@example.com', contact: 'Sample contact 003', status: 'Needs changes', submitted: '2026-10-13', missing: ['representativeId'] },
  { id: 'COOP-004', name: 'San Vicente Transport Cooperative', registration: 'SAMPLE-REG-004', representative: 'Taylor Garcia', email: 'taylor@example.com', contact: 'Sample contact 004', status: 'Approved', submitted: '2026-10-12', missing: [] },
]

export function makeDocuments(definitions, prefix, missing = []) {
  return definitions.map(([key, label]) => ({ id: `${prefix}-${key}`, key, label, filename: missing.includes(key) ? null : `${prefix.toLowerCase()}-${key}.pdf`, reviewed: false }))
}

export const previewApplications = [
  { id: 'APP-2026-001', coop: 'COOP-002', type: 'New Franchise', route: 'B8', count: 3, status: 'Awaiting review', submitted: '2026-10-15', missing: [] },
  { id: 'APP-2026-002', coop: 'COOP-004', type: 'New Franchise', route: 'Y17', count: 2, status: 'Needs changes', submitted: '2026-10-14', missing: ['insurance', 'dep'] },
  { id: 'APP-2026-003', coop: 'COOP-002', type: 'Renewal of Franchise', route: 'B7', count: 1, status: 'In review', submitted: '2026-10-13', missing: [] },
  { id: 'APP-2026-004', coop: 'COOP-004', type: 'Dropping and Substitution', route: 'Y18', count: 1, status: 'Approved', submitted: '2026-10-12', missing: [] },
  { id: 'APP-2026-005', coop: 'COOP-002', type: 'Completion of NAU', route: 'B8', count: 1, status: 'Awaiting review', submitted: '2026-10-15', missing: [] },
].map((application, index) => {
  const units = Array.from({ length: application.count }, (_, i) => ({ id: `UNIT-${index + 1}-${i + 1}`, mv: `DEMO-MV-${index + 1}${i + 1}`, body: `DEMO-${index + 1}${i + 1}`, plate: `DEMO-${index + 1}${i + 1}P`, coop: application.coop, application: application.id, route: application.route }))
  const route = routes.find((item) => item.code === application.route)
  // Only the new-franchise checklist exists on the client; other workflows remain previews.
  const documents = application.type === 'New Franchise' ? makeDocuments([
    ['operationalList', 'List of operational units'], ...franchiseRequirements,
    ...(application.count < route.authorizedUnits ? [['undertaking', 'Affidavit of undertaking for NAU']] : []),
    ...units.map((unit) => [`orcr-${unit.id}`, `OR/CR — ${unit.body}`]),
  ], application.id, application.missing) : []
  return { ...application, units, documents }
})

export const previewRequests = [
  { id: 'PER-001', kind: 'Special permits', coop: 'COOP-002', subject: 'Special permit request', status: 'Awaiting review', submitted: '2026-10-15', details: 'Sample request for cooperative tricycle operations.' },
  { id: 'INS-001', kind: 'Inspections', coop: 'COOP-004', subject: 'Request an inspection schedule', status: 'In review', submitted: '2026-10-14', details: 'Sample inspection scheduling request.', unit: 'DEMO-21' },
  { id: 'CMP-001', kind: 'Complaints', coop: 'COOP-002', subject: 'Tricycle operation concern', status: 'Awaiting review', submitted: '2026-10-15', details: 'Sample concern about a tricycle operation. No actual complaint has been submitted.', category: 'Tricycle operation', location: 'Sample location, Butuan City' },
]

export function initialCooperatives() {
  return previewCooperatives.map((coop) => ({ ...coop, documents: makeDocuments([
    ['representativeId', 'Authorized representative’s valid ID'],
    ['cooperativeDocument', 'Cooperative registration / accreditation'],
  ], coop.id, coop.missing) }))
}
