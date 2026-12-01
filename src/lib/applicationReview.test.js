import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reviewState, currentReviewEntry, reviewIsLocked, departmentApproved, canEvaluateApplication } from './applicationReview.js'

const record = (round, history, correction = null) => ({ review_workflow: { version: history.length, round, history, correction } })

test('a recommendation locks document editing without granting final approval', () => {
  const application = record(1, [{ type: 'recommendation', round: 1, outcome: 'approved' }])
  assert.equal(reviewIsLocked(application), true)
  assert.equal(departmentApproved(application), false)
})

test('only the current round Department Head approval unlocks completion', () => {
  const history = [{ type: 'recommendation', round: 1, outcome: 'approved' }, { type: 'decision', round: 1, outcome: 'approved' }]
  assert.equal(departmentApproved(record(1, history)), true)
  assert.equal(departmentApproved(record(2, history)), false)
  assert.equal(departmentApproved({ status: 'Approved' }), false)
})

test('returned corrections stay locked until routed back for evaluation', () => {
  for (const status of ['awaiting_dispatch', 'with_cooperative']) {
    assert.equal(reviewIsLocked(record(2, [], { status })), true)
  }
  assert.equal(reviewIsLocked(record(2, [{ type: 'decision', round: 1, outcome: 'returned' }], { status: 'with_evaluator' })), false)
})

test('revised recommendations preserve earlier entries and use the latest current recommendation', () => {
  const history = [{ type: 'recommendation', id: 'old', round: 1 }, { type: 'recommendation', id: 'new', round: 1 }]
  const state = reviewState(record(1, history))
  assert.equal(currentReviewEntry(state, 'recommendation').id, 'new')
  assert.equal(history.length, 2)
  assert.equal(history[0].id, 'old')
})

test('legacy applications start with an empty review without inventing decisions', () => {
  assert.deepEqual(reviewState({ status: 'Approved' }), { version: 0, round: 1, history: [], correction: null })
})

test('evaluators regain correction access and lose it after re-endorsement', () => {
  const evaluator = { role: 'evaluator' }
  const application = { ...record(2, [], { status: 'with_evaluator' }), application_type: 'new', status: 'In review', processing: { stage: 'evaluating' } }
  assert.equal(canEvaluateApplication(application, evaluator), true)
  const endorsed = { ...application, processing: { stage: 'endorsed' }, review_workflow: { ...application.review_workflow, correction: { status: 'evaluated' } } }
  assert.equal(canEvaluateApplication(endorsed, evaluator), false)
  assert.equal(canEvaluateApplication(endorsed, { role: 'admin' }), true)
  assert.equal(canEvaluateApplication({ ...endorsed, status: 'Approved' }, { role: 'admin' }), false)
})
