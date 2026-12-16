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
            {
              college: 'test',
              role,
              name: (
                {
                  author: 'Investigador',
                  coordinator: 'Coordinador',
                  reviewer: 'Revisor',
                  approver: 'Responsable',
                } as any
              )[role],
            },
          )
    }
    async function act(action: string, extra = {}, status = 200) {
      const r = await req({ id: s?.id, rev: s?.rev, action, ...extra })
      const x = await r.json()
      assert.equal(r.status, status, JSON.stringify(x))
      if (status === 200) s = x
    }
    const brief = {
      title: 'Example',
      question: 'Q',
      scope: 'Fuentes oficiales',
      recipient: 'Comisión',
      jurisdiction: 'Venezuela',
      date: '2020-12-14',
    }
    for (role of ['author', 'reviewer', 'approver']) await act('create', brief, 400)
    role = 'coordinator'
    await act('create', { ...brief, date: '2999-01-01' }, 400)
    await act('create', { ...brief, author: 'Revisor' }, 400)
    for (const key of ['scope', 'recipient', 'jurisdiction', 'question'])
      await act('create', { ...brief, [key]: ' ' }, 400)
    await act('create', brief)
    assert.equal(s.log[0].role, 'coordinator')
    assert.equal(s.author, 'Investigador')
    assert.equal(s.coordinator, 'Coordinador')
    await act('source', { title: 'Source', url: 'https://example.org', edition: '1' }, 400)
    const first = s.id
    await act('create', brief)
    assert.notEqual(first, s.id)
    role = 'author'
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
    await act('ready')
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
    await act('ready')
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
    assert.match(printed[0], /Fuentes oficiales/)
    db.close()
  })
}
