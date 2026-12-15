import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const tasks = vm.runInNewContext(readFileSync('ui/tasks.js', 'utf8') + '\nmyTasks')
test('Mis tareas separa personas, plazos y entregas previas', () => {
  const study = {
    author: 'Ana',
    coordinator: 'Beto',
    approver: 'Carlos',
    versions: [{ state: 'draft', findings: [] }],
  }
  const list = (role: string, name: string) => tasks([study], { role, name }, Date.parse('2026-12-14T21:00:00Z'))
  assert.equal(list('author', 'Ana')[0].group, 'open')
  assert.equal(list('author', 'Otra').length, 0)
  assert.equal(list('coordinator', 'Beto').length, 0)
  const v: any = study.versions[0]
  v.ready = '2026-12-12'
  assert.equal(list('author', 'Ana')[0].group, 'done')
  assert.equal(list('coordinator', 'Beto')[0].group, 'open')
  Object.assign(v, { state: 'review', sent: '2026-12-13', reviewer: 'Sara', due: '2026-12-14', card: 'url' })
  assert.equal(list('reviewer', 'Otra').length, 0)
  assert.equal(list('reviewer', 'Sara')[0].group, 'open')
  v.dueAt = '2026-12-14T20:59:00Z'
  assert.equal(list('reviewer', 'Sara')[0].group, 'late')
  Object.assign(v, { state: 'accepted', decided: '2026-12-14' })
  assert.equal(list('reviewer', 'Sara')[0].group, 'done')
  assert.equal(list('approver', 'Carlos')[0].group, 'open')
  assert.equal(list('approver', 'Otro').length, 0)
})
