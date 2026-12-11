import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duplicateUnitIdentifier } from './unitIdentifiers.js'

test('special permit units accept empty, missing, or repeated legacy body numbers', () => {
  for (const body of ['', null, undefined, 'B1-001']) {
    assert.equal(duplicateUnitIdentifier([
      { mv: 'MV-1', plate: 'ABC-1', body },
      { mv: 'MV-2', plate: 'ABC-2', body },
    ], 'special_permit'), null)
  }
})

test('special permit duplicate checks still reject MV and plate duplicates ignoring case and whitespace', () => {
  assert.equal(duplicateUnitIdentifier([
    { mv: ' mv-1 ', plate: 'ABC-1' }, { mv: 'MV-1', plate: 'ABC-2' },
  ], 'special_permit'), 'mv')
  assert.equal(duplicateUnitIdentifier([
    { mv: 'MV-1', plate: ' abc-1 ' }, { mv: 'MV-2', plate: 'ABC-1' },
  ], 'special_permit'), 'plate')
})

test('franchise applications keep body number uniqueness validation', () => {
  for (const type of ['new', 'renewal', 'dropping_substitution']) {
    assert.equal(duplicateUnitIdentifier([
      { mv: 'MV-1', plate: 'ABC-1', body: ' b1-001 ' },
      { mv: 'MV-2', plate: 'ABC-2', body: 'B1-001' },
    ], type), 'body')
  }
})
