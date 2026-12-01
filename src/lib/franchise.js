export const applicationStatus = { pending: 'Awaiting review', in_review: 'In review', revision: 'Needs changes', approved: 'Approved', rejected: 'Rejected' }
export function mapApplication(record) {
  return { ...record, apiId: record.id, id: record.reference, coop: `COOP-${record.user_id}`, route: record.route_code, count: record.unit_count, status: applicationStatus[record.status] || record.status, submitted: record.created_at.slice(0, 10), reviewNotes: record.review_notes }
}

export const documentStatus = (doc) => !doc.filename ? 'Missing' : ({ approved: 'Approved', reviewed: 'Reviewed', nc: 'NC', resubmitted: 'Response submitted' })[doc.review_status] || (doc.reviewed ? 'Reviewed' : 'Attached')
