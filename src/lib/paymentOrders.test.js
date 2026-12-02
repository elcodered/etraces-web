import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paymentQuote, allowsBulkMatrices, kindsForPurpose, paymentStatus, currentOrderDocuments, applicationMatchesPayment } from './paymentOrders.js'

const options = { first_matrix_cents: 10000, additional_matrix_cents: 5000, franchise_verification_cents: 5000 }
const total = (kind, quantity) => paymentQuote(kind, quantity, options).reduce((sum, line) => sum + line.amount_cents, 0)

test('bulk fare matrices charge 100 for the first and 50 for each remaining copy', () => {
  assert.equal(total('special_permit', 1), 10000)
  assert.equal(total('special_permit', 2), 15000)
  assert.equal(total('provisional_authority', 5), 30000)
  assert.equal(paymentQuote('provisional_authority', 5, options)[1].quantity, 4)
})

test('only MTOP Registration and Renewal include the 50 peso verification fee', () => {
  for (const kind of ['special_permit', 'provisional_authority']) {
    assert.equal(total(kind, 3), 20000)
    assert.equal(paymentQuote(kind, 3, options).length, 2)
  }
  for (const kind of ['mtop_registration', 'mtop_renewal']) {
    assert.equal(total(kind, 3), 15000)
    assert.equal(paymentQuote(kind, 3, options).length, 2)
    assert.equal(paymentQuote(kind, 3, options).at(-1).label, 'Franchise Verification Fee')
  }
})

test('the two payment purposes restrict the corresponding transaction choices', () => {
  assert.deepEqual(kindsForPurpose('fare_matrix'), ['special_permit', 'provisional_authority'])
  assert.deepEqual(kindsForPurpose('mtop'), ['mtop_registration', 'mtop_renewal'])
  assert.equal(applicationMatchesPayment({ application_type: 'special_permit' }, 'mtop_renewal'), false)
  assert.equal(applicationMatchesPayment({ application_type: 'renewal' }, 'mtop_renewal'), true)
})

test('issuance and receipt upload never display a verified payment status', () => {
  assert.equal(paymentStatus({ issuance_status: 'issued', receipt_status: 'none' }), 'Order issued — awaiting receipt')
  assert.equal(paymentStatus({ issuance_status: 'issued', receipt_status: 'submitted' }), 'Receipt awaiting verification')
  assert.equal(paymentStatus({ issuance_status: 'issued', receipt_status: 'verified' }), 'Payment verified')
})

test('only the current supporting submission is selected for approval', () => {
  const original = { id: 'old', batch: 0 }
  const replacement = { id: 'new', batch: 3 }
  const order = { documents: [original, replacement] }
  assert.deepEqual(currentOrderDocuments(order), [replacement])
  assert.equal(order.documents.length, 2)
})

test('a fee quote is not shown until a purpose and a valid quantity are selected', () => {
  assert.deepEqual(paymentQuote('', 1, options), [])
  assert.deepEqual(paymentQuote('special_permit', 0, options), [])
  assert.deepEqual(paymentQuote('special_permit', 1.5, options), [])
})

test('bulk quantity is available only for special permits and provisional authorities', () => {
  assert.equal(allowsBulkMatrices('special_permit'), true)
  assert.equal(allowsBulkMatrices('provisional_authority'), true)
  for (const kind of ['mtop_registration', 'mtop_renewal']) {
    assert.equal(allowsBulkMatrices(kind), false)
    assert.equal(total(kind, 100), 15000)
  }
})
