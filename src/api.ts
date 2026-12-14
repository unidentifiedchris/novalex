import { recordFinding } from './findings.ts'
import { reviewCard } from './trello.ts'
import { transition } from './workflow.ts'
const roles = ['author', 'coordinator', 'reviewer', 'approver']
function check(ok: any, msg = 'Operación no permitida') {
  if (!ok) throw new Error(msg)
}
function link(url: string, host?: string) {
  const u = new URL(url)
  check(u.protocol === 'https:' && (!host || u.hostname === host), 'Enlace HTTPS inválido')
  return u.href
}
function validDate(value: string) {
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
    'Fecha inválida',
  )
  return value
}
const caracasDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Caracas' }).format(new Date())
const now = () => new Date().toISOString()
export async function api(req: Request, env: any, user: any) {
  const send = (value: any, status = 200) =>
    Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    const db = env.DB,
      { college, role, name } = user
    check(roles.includes(role) && college && name)
    const live = !!(env.TRELLO_KEY && env.TRELLO_TOKEN && env.TRELLO_LIST && env.TRELLO_MEMBER && env.TRELLO_BOARD)
    const readStudy = (body: string) => {
      const study = JSON.parse(body)
      const current = study.versions.at(-1)
      if (
        env.PILOT_USERS &&
        current.state === 'review' &&
        current.reviewer === 'Revisor' &&
        !current.coordinator
      ) {
        current.reviewer = env.REVIEWER
      }
      return study
    }
    if (req.method === 'GET') {
      const { results } = await db
        .prepare('SELECT body FROM dossiers WHERE college=? ORDER BY rowid DESC')
        .bind(college)
        .all()
      return send({ user, live, studies: results.map((r: any) => readStudy(r.body)) })
    }
    check(
      req.method === 'POST' &&
        req.headers.get('content-type') === 'application/json' &&
        (env.offline === true || req.headers.get('origin') === new URL(req.url).origin),
    )
    const b: any = await req.json(),
      a = b.action
    const field = (k: string) => {
      const x = b[k]
      check(typeof x === 'string' && x.trim() && x.length <= 30000, 'Revisa el campo ' + k)
      return x.trim()
    }
    const uid = () => crypto.randomUUID(),
      stamp = now()
    const draft = () => ({ state: 'draft', findings: [], created: now() })
    if (a === 'create') {
      check(role === 'author')
      const date = validDate(field('date'))
      check(date <= caracasDay(), 'La fecha de corte no puede ser futura.')
      const s = {
        id: uid(),
        rev: 1,
        title: field('title'),
        question: field('question'),
        date,
        sources: [],
        versions: [draft()],
        log: [{ name, role, at: stamp, n: 1, label: 'Estudio abierto' }],
      }
      await db.prepare('INSERT INTO dossiers VALUES(?,?,?,?)').bind(s.id, college, 1, JSON.stringify(s)).run()
      return send(s)
    }
    const row = await db
      .prepare('SELECT body FROM dossiers WHERE id=? AND college=?')
      .bind(field('id'), college)
      .first()
    check(row)
    const s = readStudy(row.body),
      v = s.versions.at(-1),
      n = s.versions.length
    if (b.rev !== s.rev) return send({ error: 'El estudio cambió. Recarga la página.' }, 409)
    async function save(label: string) {
      s.log.push({ name, role, at: now(), n: s.versions.length, label })
      const rev = s.rev++
      const r = await db
        .prepare('UPDATE dossiers SET body=?,revision=? WHERE id=? AND college=? AND revision=?')
        .bind(JSON.stringify(s), s.rev, s.id, college, rev)
        .run()
      check(r.meta.changes === 1, 'Cambio simultáneo. Recarga la página.')
    }
    const ctx = {
      role,
      current: true,
      assigned: role === 'reviewer' && name === v.reviewer,
      total: v.findings.length,
      verified: v.findings.filter((f: any) => f.checked).length,
      reason: b.reason,
    }
    const edit = role === 'author' && v.state === 'draft'
    const trello = async (path: string, params?: any) => {
      const url = new URL('https://api.trello.com/1/' + path)
      const r = await fetch(url, {
        method: params ? 'POST' : 'GET',
        headers: {
          Authorization:
            'OAuth oauth_consumer_key="' + env.TRELLO_KEY + '", oauth_token="' + env.TRELLO_TOKEN + '"',
        },
        body: params ? new URLSearchParams(params) : undefined,
        signal: AbortSignal.timeout(10000),
      })
      check(r.ok, 'Trello no respondió correctamente')
      return (await r.json()) as any
    }
    switch (a) {
      case 'source':
        check(edit)
        s.sources.push({
          id: uid(),
          title: field('title'),
          edition: field('edition'),
          validity: b.validity ? field('validity') : '',
          url: link(field('url')),
          reserved: !!b.reserved,
        })
        await save('Fuente registrada')
        break
      case 'finding': {
        check(edit)
        const old = recordFinding(s, v, b, field, check)
        await save(old ? 'Hallazgo corregido' : 'Hallazgo registrado')
        break
      }
      case 'submit': {
        v.state = transition(v.state, 'submit', ctx)
        v.due = validDate(field('due'))
        v.reviewer = env.REVIEWER || 'Revisor'
        v.sent = stamp
        v.code = 'OBS-' + s.id.slice(0, 8) + '-' + n
        v.coordinator = name
        v.method = field('method')
        v.limits = field('limits')
        v.sync = live ? 'Pendiente de confirmación' : 'Manual'
        await save('Revisión solicitada · ' + v.code)
        if (live) {
          try {
            const card = await trello('cards', {
              idList: env.TRELLO_LIST,
              idMembers: env.TRELLO_MEMBER,
              ...reviewCard(s, v, new URL(req.url).origin),
              due: new Date(v.due + 'T17:00:00-04:00').toISOString(),
            })
            check(card.idBoard === env.TRELLO_BOARD, 'Tablero distinto al configurado')
            v.card = link(card.shortUrl, 'trello.com')
            v.cardId = card.id
            v.sync = 'Vinculada'
          } catch (error: any) {
            v.syncError =
              error.name === 'TimeoutError' || error.message === 'timeout'
                ? 'Se agotó el tiempo de espera.'
                : error.message === 'Tablero distinto al configurado'
                  ? error.message
                  : 'No se pudo confirmar la tarjeta con Trello.'
            await save(v.syncError)
            return send(s)
          }
          await save('Tarjeta creada')
        }
        break
      }
      case 'link': {
        check(role === 'coordinator' && v.state === 'review' && !v.card)
        const url = link(field('card'), 'trello.com'),
          key = new URL(url).pathname.match(/^\/c\/([\w-]+)/)?.[1]
        check(key, 'Usa https://trello.com/c/…')
        if (live) {
          const c = await trello('cards/' + key)
          check(c.idBoard === env.TRELLO_BOARD && c.name.includes(v.code), 'Comprueba tablero y código')
        }
        delete v.syncError
        v.card = url
        v.cardId = key
        v.sync = 'Vínculo manual'
        await save('Enlace registrado')
        break
      }
      case 'refresh': {
        check(live && v.cardId && v.state === 'review')
        const c = await trello('cards/' + v.cardId)
        check(c.idBoard === env.TRELLO_BOARD)
        const list = await trello('lists/' + c.idList)
        v.sync = list.name
        v.synced = now()
        await save('Trello · ' + list.name)
        break
      }
      case 'check': {
        check(ctx.assigned && v.state === 'review')
        const f = v.findings.find((x: any) => x.id === b.finding)
        check(f)
        f.checked = !f.checked
        f.checker = name
        f.at = stamp
        await save(f.checked ? 'Pasaje cotejado' : 'Cotejo retirado')
        break
      }
      case 'return':
      case 'accept':
      case 'authorize':
        v.state = transition(v.state, a, ctx)
        if (a === 'return') {
          v.reason = field('reason')
          if (b.finding) {
            const observed = v.findings.find((x: any) => x.id === b.finding)
            check(observed)
            observed.objection = v.reason
          }
        }
        if (a === 'accept') {
          check(b.supported === true, 'Confirma el fundamento de las conclusiones')
          v.acceptedBy = name
        }
        if (a === 'authorize') check(validDate(s.date) <= caracasDay(), 'La fecha de corte aún no ha llegado.')
        if (a === 'authorize') {
          v.authorized = stamp
          v.by = name
        } else v.decided = stamp
        await save(
          a === 'return' ? 'Devuelto · ' + v.reason : a === 'accept' ? 'Revisión aceptada' : 'Emisión autorizada',
        )
        break
      case 'revise':
        check(role === 'author' && v.state === 'returned')
        s.versions.push({
          ...draft(),
          findings: v.findings.map(({ checker, at, objection, ...f }: any) => ({ ...f, checked: false })),
        })
        await save('Nueva versión abierta')
        break
      default:
        throw Error('Acción desconocida')
    }
    return send(s)
  } catch (e: any) {
    return send(
      {
        error:
          (
            {
              STALE_VERSION: 'Versión anterior',
              INVALID_TRANSITION: 'Cambio de estado no permitido',
              UNVERIFIED: 'Falta cotejar evidencia',
              MISSING_REASON: 'Escribe el motivo',
            } as any
          )[e.message] || (e.message.length < 80 ? e.message : 'No se pudo guardar el cambio'),
      },
      400,
    )
  }
}
