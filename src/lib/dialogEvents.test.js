import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleDialogClose } from './dialogEvents.js'

test('closing a preview clears the preview while preserving its parent review', () => {
  const preview = {}
  const review = {}
  let previewOpen = true
  let reviewOpen = true
  let stopped = false
  const event = { target: preview, currentTarget: preview, stopPropagation: () => { stopped = true } }

  handleDialogClose(event, () => { previewOpen = false })
  if (!stopped) handleDialogClose({ ...event, currentTarget: review }, () => { reviewOpen = false })

  assert.equal(previewOpen, false)
  assert.equal(stopped, true)
  assert.equal(reviewOpen, true)
})

test('a parent dialog ignores close events originating in a nested dialog', () => {
  let cleared = false
  handleDialogClose({ target: {}, currentTarget: {}, stopPropagation: () => {} }, () => { cleared = true })
  assert.equal(cleared, false)
})

test('closing the review itself still clears its selected record', () => {
  const review = {}
  let selected = { id: 'COOP-3' }
  handleDialogClose({ target: review, currentTarget: review, stopPropagation: () => {} }, () => { selected = null })
  assert.equal(selected, null)
})
