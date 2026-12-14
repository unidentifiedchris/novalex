import { test } from 'node:test'
import assert from 'node:assert/strict'
import pages from '../pages/_worker.js'
const profile = { id: 'maria', role: 'reviewer', name: 'María' }
const env = {
  PILOT_PASSWORD: 'shared',
  PILOT_USERS: JSON.stringify([profile]),
  REVIEWER: 'María',
  DB: { prepare: () => ({ bind: () => ({ all: () => ({ results: [] }) }) }) },
}
const request = (path: string, headers = {}, config = env) =>
  pages.fetch(
    new Request('https://example.org/' + path, {
      headers: { Authorization: 'Basic ' + btoa('nova:shared'), ...headers },
    }),
    config,
  )
test('El directorio no incluye claves y requiere acceso común', async () => {
  const r = await request('profiles')
  assert.deepEqual(await r.json(), {
    mode: 'shared',
    profiles: [{ id: 'maria', role: 'reviewer', name: 'María' }],
  })
  assert.equal((await request('profiles', { Authorization: '' })).status, 401)
  assert.equal((await request('api', {}, { ...env, PILOT_USERS: '' })).status, 503)
})
test('Una sola clave permite elegir perfil y el servidor determina el rol', async () => {
  const headers = { 'X-User': 'maria', 'X-Role': 'approver' }
  assert.equal((await request('api', { ...headers, Authorization: '' })).status, 401)
  assert.equal((await request('api')).status, 403)
  assert.equal((await request('api', { 'X-User': 'unknown' })).status, 403)
  const r = await request('api', headers)
  assert.equal((await r.json()).user.role, 'reviewer')
})
