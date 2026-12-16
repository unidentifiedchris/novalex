import { branding } from '../branding.js'
import { demoDirectory, demoNames } from './profiles.js'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { api } from './api.ts'
const db = new DatabaseSync(process.env.DB_PATH || 'novastack.sqlite')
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
const port = Number(process.env.PORT || 4317)
const names: any = demoNames
createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:' + port) throw Error()
    let path = req.url!
    if (path === '/profiles') {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(demoDirectory('local')))
      return
    }
    if (path === '/api') {
      const role = String(req.headers['x-role'] || 'author')
      let data = ''
      req.setEncoding('utf8')
      for await (const c of req) {
        data += c
        if (data.length > 200000) throw Error()
      }
      const r = await api(
        new Request('http://' + req.headers.host + path, {
          method: req.method,
          headers: req.headers as any,
          body: data || undefined,
        }),
        { ...process.env, DB, REVIEWER: 'Revisor' },
        { college: 'Colegio piloto', name: names[role], role, local: true },
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(await r.text())
      return
    }
    if (path === '/') path = '/index.html'
    if (branding.includes(path)) {
      res.setHeader('Content-Type', 'image/png')
      res.end(readFileSync('web' + path))
      return
    }
    if (!['/index.html', '/app.js', '/markdown.js', '/style.css'].includes(path)) throw Error()
    res.setHeader(
      'Content-Type',
      path.endsWith('js') ? 'text/javascript' : path.endsWith('css') ? 'text/css' : 'text/html; charset=utf-8',
    )
    res.end(readFileSync('web' + path))
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
