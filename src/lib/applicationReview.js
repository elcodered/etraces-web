export const reviewOutcomes = { approved: 'Approve', returned: 'Return for correction', disapproved: 'Disapprove' }
export const decisionLabels = { approved: 'Approved', returned: 'Returned for correction', disapproved: 'Disapproved' }
export const recommendationLabels = { approved: 'Recommend approval', returned: 'Recommend correction', disapproved: 'Recommend disapproval' }
export const reviewRoles = { review_head: 'Section / Division Head', department_head: 'Department Head', client: 'Cooperative / corporation' }
export const reviewState = (application) => application.review_workflow || { version: 0, round: 1, history: [], correction: null }
export const currentReviewEntry = (state, type) => state.history.findLast((entry) => entry.type === type && entry.round === state.round)
export const reviewIsLocked = (application) => {
  const state = reviewState(application)
  return Boolean(currentReviewEntry(state, 'recommendation') || currentReviewEntry(state, 'decision') || ['awaiting_dispatch', 'with_cooperative'].includes(state.correction?.status))
}
export const departmentApproved = (application) => currentReviewEntry(reviewState(application), 'decision')?.outcome === 'approved'
export const canEvaluateApplication = (application, user) => {
  if (['Approved', 'Rejected'].includes(application.status) || reviewIsLocked(application)) return false
  const role = user.access_role || user.role
  if (role === 'admin') return true
  return role === 'evaluator' && ((['new', 'special_permit'].includes(application.application_type) && ['submitted', 'evaluating'].includes(application.processing?.stage || 'submitted')) || reviewState(application).correction?.status === 'with_evaluator')
}
