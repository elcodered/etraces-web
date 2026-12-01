export const paymentPurposes = {
  fare_matrix: 'Payment for Fare Matrix — Special Permit or Provisional Authority',
  mtop: 'Payment for Fare Matrix and Franchise Verification Fees — MTOP Registration or Renewal',
}
export const paymentKinds = {
  special_permit: 'Special Permit', provisional_authority: 'Provisional Authority',
  mtop_registration: 'MTOP Registration', mtop_renewal: 'MTOP Renewal',
}
export const kindsForPurpose = (purpose) => purpose === 'fare_matrix' ? ['special_permit', 'provisional_authority'] : purpose === 'mtop' ? ['mtop_registration', 'mtop_renewal'] : []
export const allowsBulkMatrices = (kind) => ['special_permit', 'provisional_authority'].includes(kind)
export const paymentMoney = (cents) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format((cents || 0) / 100)
export const paymentDate = (value) => value ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Not yet recorded'
export const paymentStatus = (order) => order.receipt_status === 'verified' ? 'Payment verified' : order.receipt_status === 'submitted' ? 'Receipt awaiting verification' : order.receipt_status === 'needs_correction' ? 'Receipt needs correction' : order.issuance_status === 'issued' ? 'Order issued — awaiting receipt' : order.issuance_status === 'needs_correction' ? 'Documents need correction' : 'Documents awaiting review'
export const currentOrderDocuments = (order) => {
  const batch = Math.max(...order.documents.map((file) => file.batch))
  return order.documents.filter((file) => file.batch === batch)
}
export const paymentQuote = (kind, quantity, options) => {
  if (!kind || !Number.isInteger(Number(quantity)) || Number(quantity) < 1 || !options) return []
  quantity = allowsBulkMatrices(kind) ? Number(quantity) : 1
  const lines = [{ label: 'First Fare Matrix', quantity: 1, unit_cents: options.first_matrix_cents, amount_cents: options.first_matrix_cents }]
  if (Number(quantity) > 1) lines.push({ label: 'Additional Fare Matrices', quantity: Number(quantity) - 1, unit_cents: options.additional_matrix_cents, amount_cents: (Number(quantity) - 1) * options.additional_matrix_cents })
  if (['mtop_registration', 'mtop_renewal'].includes(kind)) lines.push({ label: 'Franchise Verification Fee', quantity: 1, unit_cents: options.franchise_verification_cents, amount_cents: options.franchise_verification_cents })
  return lines
}
export const applicationMatchesPayment = (application, kind) => ({ special_permit: ['special_permit'], provisional_authority: ['new'], mtop_registration: ['new'], mtop_renewal: ['renewal'] })[kind]?.includes(application.application_type)
