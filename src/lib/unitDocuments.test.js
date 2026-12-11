import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupUnitDocuments } from './unitDocuments.js'

test('shuffled uploads are paired by unit in operational unit order', () => {
  const units = [{ id: 'UNIT-10' }, { id: 'UNIT-11' }, { id: 'UNIT-12' }]
  const documents = [
    { id: 'insurance-2', key: 'insurance-UNIT-11' },
    { id: 'orcr-3', key: 'orcr-UNIT-12' },
    { id: 'letter', key: 'applicationLetter' },
    { id: 'orcr-1', key: 'orcr-UNIT-10', url: '/original', review_status: 'nc', notice: 'Replace file' },
    { id: 'insurance-1', key: 'insurance-UNIT-10' },
    { id: 'orcr-2', key: 'orcr-UNIT-11' },
    { id: 'inspection', key: 'vehicleInspection' },
  ]
  const { general, groups } = groupUnitDocuments(units, documents)
  assert.deepEqual(general.map((doc) => doc.id), ['letter', 'inspection'])
  assert.deepEqual(groups.map((group) => [group.number, group.documents.map((doc) => doc.id)]), [
    [1, ['orcr-1', 'insurance-1']], [2, ['orcr-2', 'insurance-2']], [3, ['orcr-3']],
  ])
  assert.equal(groups[0].documents[0].label, 'OR/CR')
  assert.equal(groups[0].documents[1].label, 'Vehicle insurance')
  assert.equal(groups[0].documents[0].url, '/original')
  assert.equal(groups[0].documents[0].notice, 'Replace file')
  assert.equal(documents[3].label, undefined)
})
