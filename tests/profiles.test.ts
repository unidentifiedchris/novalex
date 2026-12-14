import { test } from 'node:test'
import assert from 'node:assert/strict'
import pages from '../pages/_worker.js'
const profile = { id: 'maria', role: 'reviewer', name: 'María', password: 'ejemplo-local-2026' }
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
test('La clave personal identifica al usuario y el servidor decide el rol', async () => {
  const headers = { 'X-User': 'maria', 'X-Role': 'approver' }
  assert.equal((await request('api', headers)).status, 403)
  const r = await request('api', { ...headers, 'X-Profile-Key': profile.password })
  assert.equal((await r.json()).user.role, 'reviewer')
})
