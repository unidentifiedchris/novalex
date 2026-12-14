import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const menu = readFileSync('ui/menu.js', 'utf8')
const pending = vm.runInNewContext(menu + '\nneedsAction')
test('Cada perfil ve primero las tareas que le corresponden', () => {
  const pendingFor = (role: string, state: string, fields = {}) =>
    pending({ state, findings: [], ...fields }, { role, name: 'Ana' })
  assert.equal(pendingFor('author', 'returned'), true)
  assert.equal(pendingFor('coordinator', 'draft'), false)
  assert.equal(pendingFor('coordinator', 'draft', { findings: [{}] }), true)
  assert.equal(pendingFor('coordinator', 'review', { card: 'url' }), false)
  assert.equal(pendingFor('reviewer', 'review', { reviewer: 'Ana' }), true)
  assert.equal(pendingFor('reviewer', 'review', { reviewer: 'Otro' }), false)
  assert.equal(pendingFor('approver', 'accepted'), true)
  assert.equal(pendingFor('approver', 'authorized'), false)
})
