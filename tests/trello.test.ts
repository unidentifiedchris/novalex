import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { api } from '../src/api.ts'
import { hookPath, receiveBoardEvent } from '../src/hooks.ts'
import { applyCard } from '../src/sync.ts'

const profiles = [
  { role: 'author', name: 'Ana' },
  { role: 'coordinator', name: 'Leo' },
  { role: 'reviewer', name: 'Eva', trelloId: 'e' },
  { role: 'reviewer', name: 'Max', trelloId: 'm' },
  { role: 'approver', name: 'Luz' },
]
const settings = {
  PILOT_USERS: JSON.stringify(profiles),
  REVIEWER: 'Eva',
  TRELLO_KEY: 'demo',
  TRELLO_TOKEN: 'demo',
  TRELLO_BOARD: 'board',
  TRELLO_MEMBER: 'e',
  TRELLO_LIST: 'todo',
}
const cardId = 'abc123abc123abc123abc123'
const board = {
  prefs: { permissionLevel: 'private' },
  members: [{ id: 'e' }, { id: 'm' }],
  lists: [
    { id: 'todo', name: 'To Do' },
    { id: 'doing', name: 'Doing' },
    { id: 'done', name: 'Done' },
  ],
}
test('PT-01 y PT-03 · recuperar envío, reasignar por tarjeta y completar sin duplicar', async (t) => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('db/0001.sql', 'utf8'))
  const DB = {
    prepare: (sql: string) => ({
      bind: (...p: any[]) => ({
        first: () => db.prepare(sql).get(...p),
        all: () => ({ results: db.prepare(sql).all(...p) }),
        run: () => ({ meta: db.prepare(sql).run(...p) }),
      }),
    }),
  }
  const env = { ...settings, DB }
  let writes = 0,
    card: any
  t.mock.method(globalThis, 'fetch', async (url: URL, opts: any) => {
    const patch = Object.fromEntries(opts.body || [])
    if (patch.idMembers) patch.idMembers = [patch.idMembers]
    if ('dueComplete' in patch) patch.dueComplete = patch.dueComplete === 'true'
    if (url.pathname === '/1/boards/board') return Response.json(board)
    if (url.pathname === '/1/boards/board/cards/all') return Response.json(card ? [card] : [])
    if (opts.method === 'POST') {
      assert.equal(url.pathname, '/1/cards')
      assert.match(patch.desc, /Abrir el estudio en NovaLex/)
      assert.match(patch.name, /^Revisar citas y conclusiones · OBS-[A-F0-9]{8} · V1$/)
      assert.ok(patch.desc.includes('[OBS-' + s.id + '-1]'))
      assert.doesNotMatch(patch.name + patch.desc, /Caso|Eva|example.org\/[^#]/)
      writes++
      card = { ...patch, id: cardId, shortUrl: 'https://trello.com/c/test', idBoard: 'board' }
      throw Error('timeout')
    }
    assert.equal(url.pathname, '/1/cards/' + cardId)
    if (opts.method === 'PUT') Object.assign(card, patch)
    return Response.json({ ...card, list: board.lists.find((l) => l.id === card.idList) })
  })
  let s: any
  async function act(index: number, action: string, body = {}, status = 200) {
    const req = new Request('https://example.org/api', {
      method: 'POST',
      headers: { Origin: 'https://example.org', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s?.id, rev: s?.rev, action, ...body }),
    })
    const res = await api(req, env, { college: 'Colegio piloto', ...profiles[index] })
    const val = await res.json()
    assert.equal(res.status, status, JSON.stringify(val))
    if (res.ok) s = val
  }
  await act(1, 'create', {
    title: 'Caso',
    question: 'Q',
    date: '2020-01-01',
    scope: 'Fuentes oficiales',
    recipient: 'Comisión',
    jurisdiction: 'Venezuela',
  })
  assert.equal(s.author, 'Ana')
  assert.equal(s.coordinator, 'Leo')
  await act(0, 'source', { title: 'Fuente', edition: '1', url: 'https://example.org' })
  await act(0, 'finding', {
    source: s.sources[0].id,
    claim: 'c',
    passage: 'p',
    response: 'r',
    prompt: 'q',
    locator: '1',
  })
  const assignment = { reviewer: 'Eva', due: '2026-12-20', method: 'm', limits: 'l' }
  await act(1, 'submit', assignment, 400)
  await act(0, 'ready')
  await act(1, 'submit', assignment)
  assert.equal(s.versions[0].sync, 'Pendiente de confirmación')
  assert.equal(s.versions[0].outbound.until, 0)
  await act(1, 'retry')
  assert.equal(writes, 1)
  assert.equal(s.versions[0].sync, 'To Do')
  await act(1, 'retry', {}, 400)
  const finding = s.versions[0].findings[0].id
  await act(2, 'check', { finding })
  assert.equal(card.idList, 'doing')
  await act(1, 'assign', { reviewer: 'Max', due: '2026-12-21' })
  assert.deepEqual(card.idMembers, ['m'])
  assert.equal(card.due, '2026-12-21T21:00:00.000Z')
  assert.equal(s.versions[0].findings[0].checked, false)
  await act(2, 'check', { finding }, 400)
  const callback = 'https://example.org' + (await hookPath(env))
  const event = () =>
    receiveBoardEvent(
      new Request(callback, {
        method: 'POST',
        body: JSON.stringify({ model: { id: 'board' }, action: { data: { card: { id: cardId } } } }),
      }),
      env,
      profiles,
    )
  Object.assign(card, {
    idMembers: ['e'],
    due: '2026-12-23T01:00:00.000Z',
    idList: 'done',
    dueComplete: true,
  })
  assert.equal((await event()).status, 204)
  const read = () => JSON.parse((db.prepare('select body from dossiers').get() as any).body)
  s = read()
  assert.equal(s.versions[0].due, '2026-12-22')
  assert.equal(s.versions[0].state, 'review')
  assert.equal(s.versions[0].reviewer, 'Eva')
  assert.equal(s.versions[0].sync, 'Done')
  await event()
  assert.equal(read().rev, s.rev)
  await act(2, 'check', { finding })
  card.idMembers = ['m']
  await act(2, 'accept', { supported: true }, 409)
  s = read()
  assert.equal(s.versions[0].state, 'review')
  assert.equal(s.versions[0].reviewer, 'Max')
  await act(3, 'check', { finding })
  await act(3, 'accept', { supported: true })
  assert.equal(card.idList, 'done')
  assert.equal(card.dueComplete, true)
  await act(4, 'authorize')
  assert.match(card.name, /autorizado/)
  assert.equal(writes, 1)
  db.close()
})
test('Un integrante ajeno al perfil no recibe permisos y otro tablero no se acepta', () => {
  const version: any = { state: 'review', reviewer: 'Eva', cardId, findings: [] }
  const card = {
    id: cardId,
    idBoard: 'board',
    shortUrl: 'https://trello.com/c/test',
    idMembers: ['external'],
    due: '2026-12-12',
  }
  applyCard(version, card, 'Doing', profiles, settings)
  assert.equal(version.assignmentConflict, true)
  assert.throws(() => applyCard(version, { ...card, idBoard: 'other' }, 'Done', profiles, settings))
})
test('El receptor exige la ruta de verificación y responde al alta', async () => {
  const base = 'https://example.org'
  assert.equal(
    (await receiveBoardEvent(new Request(base + '/events/trello/other'), settings, profiles)).status,
    404,
  )
  assert.equal(
    (
      await receiveBoardEvent(
        new Request(base + (await hookPath(settings)), { method: 'HEAD' }),
        settings,
        profiles,
      )
    ).status,
    200,
  )
})

test('El tablero agrupa las tarjetas por lista e identifica la bandeja sin mostrar nombres', async (t) => {
  const { boardInfo } = await import('../src/board.ts')
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ...board,
      cards: [
        { id: 'a', idList: 'doing', idMembers: ['m'], due: '2026-01-01', dueComplete: false },
        { id: 'b', idList: 'done', idMembers: ['e', 'm'], dueComplete: true },
      ],
    }),
  )
  const info = await boardInfo(
    settings,
    new Map([
      ['Eva', 'e'],
      ['Max', 'm'],
    ]),
    profiles,
  )
  assert.deepEqual(info.lists[0].cards, [])
  assert.equal(info.lists[1].cards[0].inbox, 2)
  assert.equal(info.lists[2].cards[0].inbox, 0)
  assert.doesNotMatch(JSON.stringify(info), /Eva|Max/)
})
