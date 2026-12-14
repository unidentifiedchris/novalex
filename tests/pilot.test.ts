import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { api } from '../src/api.ts'
for (const mode of ['SQLite', 'HTML']) {
  test(mode + ' PE-01: evidence, rejection, correction, print and stale write', async () => {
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
    const html = readFileSync('NovaLex.html', 'utf8').split('<script type="module">')[1].split('</script>')[0]
    const store = new Map(),
      root = { innerHTML: '' },
      doc: any = { querySelector: () => root }
    const offline = vm.runInNewContext(html.replace(/load\(\)\.catch.*$/m, 'offline'), {
      crypto,
      URL,
      Request,
      Response,
      localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
      document: doc,
      sessionStorage: {},
    })
    let s: any,
      role = 'author'
    const req = async (body?: any) => {
      const opts = {
        method: body ? 'POST' : 'GET',
        headers: { Origin: 'http://localhost', 'Content-Type': 'application/json', 'X-Role': role },
        body: JSON.stringify(body),
      }
      return mode === 'HTML'
        ? offline(opts)
        : api(
            new Request('http://localhost/api', opts),
            { DB },
            { college: 'test', role, name: role === 'reviewer' ? 'Revisor' : role },
          )
    }
    async function act(action: string, extra = {}, status = 200) {
      const r = await req({ id: s?.id, rev: s?.rev, action, ...extra })
      const x = await r.json()
      assert.equal(r.status, status, JSON.stringify(x))
      if (status === 200) s = x
    }
    await act('create', { title: 'Futuro', question: 'Q', date: '2999-01-01' }, 400)
    await act('create', { title: 'Example', question: 'Q', date: '2020-12-14' })
    await act('source', { title: 'Source', url: 'https://example.org', edition: '1' })
    const f = {
      source: s.sources[0].id,
      claim: 'original',
      prompt: 'q',
      response: 'r',
      locator: '1',
      passage: 'text',
    }
    await act('source', { title: 'Reservada', edition: '1', url: 'https://example.org/private', reserved: true })
    await act('finding', { ...f, citations: [{ source: s.sources[1].id, locator: '1', passage: 'texto' }] }, 400)
    await act('finding', f)
    await act('finding', { ...f, rev: 1 }, 409)
    const assignment = { due: '2026-12-15', method: 'test', limits: 'test' }
    role = 'coordinator'
    await act('submit', assignment)
    await act('link', { card: 'https://trello.com/c/test' })
    role = 'reviewer'
    await act('accept', {}, 400)
    await act('return', { reason: 'correct' })
    role = 'author'
    await act('revise')
    const finding = s.versions[0].findings[0].id
    await act('finding', { ...f, finding, claim: 'corrected' })
    role = 'coordinator'
    await act('submit', assignment)
    role = 'reviewer'
    await act('check', { finding })
    await act('accept', {}, 400)
    await act('accept', { supported: true })
    role = 'approver'
    await act('authorize')
    const saved = (await (await req()).json()).studies[0]
    assert.equal(saved.versions[0].findings[0].claim, 'original')
    assert.equal(saved.versions[1].findings[0].claim, 'corrected')
    assert.equal(saved.versions[1].state, 'authorized')
    const printed: any = []
    doc.body = { insertAdjacentHTML: (_, t) => printed.push(t) }
    doc.querySelector = (q) => (q === 'body > .report' ? { remove() {} } : root)
    vm.runInNewContext(
      html.replace(
        /load\(\)\.catch.*$/m,
        'data=fixture; s=data.studies[0];v=s.versions.at(-1);n=s.versions.length;document.onclick({target:{closest:()=>({dataset:{k:"print"}})}})',
      ),
      {
        document: doc,
        sessionStorage: {},
        fixture: { studies: [saved], user: { local: true } },
        window: { print() {} },
      },
    )
    assert.match(printed[0], /corrected/)
    db.close()
  })
}
test('Trello adapter: create, refresh, timeout and no duplicate retry', async (t) => {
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
  let writes = 0
  t.mock.method(globalThis, 'fetch', async (url: URL, opts: any) => {
    if (opts.method === 'POST') {
      writes++
      assert.equal(url.pathname, '/1/cards')
      assert.match(opts.body.get('desc'), /Abrir el estudio en NovaLex/)
      assert.match(opts.body.get('name'), /OBS-/)
      if (writes === 2) throw Error('timeout')
      return Response.json({ id: 'one', shortUrl: 'https://trello.com/c/one', idBoard: 'board' })
    }
    return Response.json(
      url.pathname === '/1/cards/one' ? { idBoard: 'board', idList: 'final' } : { name: 'Finalizada' },
    )
  })
  for (const num of [1, 2]) {
    let s: any
    async function act(action: string, fields = {}, expected = 200) {
      const req = new Request('http://localhost/api', {
        method: 'POST',
        headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id: s?.id, rev: s?.rev, ...fields }),
      })
      const r = await api(
        req,
        {
          DB,
          TRELLO_KEY: 'demo',
          TRELLO_TOKEN: 'demo',
          TRELLO_LIST: 'demo',
          TRELLO_MEMBER: 'demo',
          TRELLO_BOARD: 'board',
        },
        { college: 'c', name: 'A', role: ['submit', 'refresh'].includes(action) ? 'coordinator' : 'author' },
      )
      assert.equal(r.status, expected)
      if (r.ok) s = await r.json()
    }
    await act('create', { title: 'S', question: '?', date: '2020-12-14' })
    await act('source', { title: 'S', url: 'https://example.org', edition: '1' })
    await act('finding', {
      source: s.sources[0].id,
      claim: 'c',
      prompt: 'p',
      response: 'r',
      locator: 'l',
      passage: 'x',
    })
    const fields = { method: 'm', limits: 'l', due: '2026-12-15' }
    await act('submit', fields)
    if (num === 1) {
      await act('refresh')
      assert.equal(s.versions[0].sync, 'Finalizada')
    } else assert.equal(s.versions[0].sync, 'Pendiente de confirmación')
    assert.equal(s.versions[0].state, 'review')
    await act('submit', fields, 400)
    assert.equal(writes, num)
  }
  db.close()
})
