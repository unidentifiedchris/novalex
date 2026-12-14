import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { transition } from '../src/workflow.ts'
const ctx = { role: 'reviewer', assigned: true, current: true, total: 1, verified: 1 } as const
test('v1 returned, v2 independently reviewed and authorized', () => {
  const submit = () => transition('draft', 'submit', { ...ctx, role: 'coordinator', verified: 0 })
  assert.equal(transition(submit(), 'return', { ...ctx, reason: 'Cita incompleta' }), 'returned')
  assert.throws(() => transition('returned', 'authorize', { ...ctx, role: 'approver' }))
  const accepted = transition(submit(), 'accept', ctx)
  assert.equal(transition(accepted, 'authorize', { ...ctx, role: 'approver' }), 'authorized')
})
test('rejection requires a reason', () =>
  assert.throws(() => transition('review', 'return', ctx), /MISSING_REASON/))
test('missing support blocks approval', () =>
  assert.throws(() => transition('review', 'accept', { ...ctx, verified: 0 }), /UNVERIFIED/))
test('unassigned reviewer cannot accept', () =>
  assert.throws(() => transition('review', 'accept', { ...ctx, assigned: false })))
test('stale versions cannot be approved', () =>
  assert.throws(() => transition('review', 'accept', { ...ctx, current: false }), /STALE_VERSION/))
test('card completion has no legal effect', () =>
  assert.throws(() => transition('review', 'authorize', { ...ctx, role: 'approver' })))
test('reviewer cannot authorize', () => assert.throws(() => transition('accepted', 'authorize', ctx)))
test('migration enforces study boundaries and a single assignment per version', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(readFileSync(new URL('../migrations/0001_core.sql', import.meta.url), 'utf8'))
  db.exec(`INSERT INTO colleges VALUES('c','Colegio');
 INSERT INTO studies(id,college,question,cutoff) VALUES('a','c','Q','2026-12-14'),('b','c','Q','2026-12-14');
 INSERT INTO versions(study,n,author,method,limitations) VALUES('a',1,'A','m','l');
 INSERT INTO consultations(study,id,author,prompt,response,mode) VALUES('b','q','A','p','r','manual');`)
  assert.throws(() => db.exec("INSERT INTO findings VALUES('a',1,'h','q','claim')"), /FOREIGN KEY/)
  const insert = db.prepare(
    "INSERT INTO assignments(id,study,n,reviewer,due,sync) VALUES(?,'a',1,'B','2026-12-15','pending')",
  )
  insert.run('obs1')
  assert.throws(() => insert.run('obs2'), /UNIQUE/)
  db.close()
})
