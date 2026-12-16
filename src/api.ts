import { teamFor, choose, owners, assignReview, reviewerMap } from './assignments.ts'
import { beginReview, cardDeadline, pushCard, readCard, syncLabel } from './sync.ts'
import { connectBoard } from './hooks.ts'
import { boardInfo } from './board.ts'
import { recordFinding } from './findings.ts'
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
    const team = teamFor(env, user)
    const mapped = reviewerMap(env, team)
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
      return owners(study, team)
    }
    if (req.method === 'GET') {
      const { results } = await db
        .prepare('SELECT body FROM dossiers WHERE college=? ORDER BY rowid DESC')
        .bind(college)
        .all()
      return send({
        user,
        live,
        people: team.map((p) => ({ name: p.name, role: p.role, linked: mapped.has(p.name) })),
        studies: results.map((r: any) => readStudy(r.body)),
      })
    }
    check(
      req.method === 'POST' &&
        req.headers.get('content-type') === 'application/json' &&
        (env.offline === true || req.headers.get('origin') === new URL(req.url).origin),
    )
    const b: any = await req.json(),
      a = b.action
    if (a === 'connect') {
      check(live && role === 'coordinator')
      return send(await connectBoard(env, new URL(req.url).origin))
    }
    if (a === 'board') {
      check(live && role === 'coordinator')
      return send(await boardInfo(env, mapped, team))
    }
    const field = (k: string) => {
      const x = b[k]
      check(typeof x === 'string' && x.trim() && x.length <= 30000, 'Revisa el campo ' + k)
      return x.trim()
    }
    const uid = () => crypto.randomUUID(),
      stamp = now()
    const draft = () => ({ state: 'draft', findings: [], created: now() })
    if (a === 'create') {
      check(role === 'coordinator', 'Solo Coordinación puede crear el encargo.')
      const date = validDate(field('date'))
      check(date <= caracasDay(), 'La fecha de corte no puede ser futura.')
      const s = {
        id: uid(),
        rev: 1,
        coordinator: name,
        author: choose(team, 'author', b.author),
        approver: choose(team, 'approver', b.approver),
        title: field('title'),
        question: field('question'),
        scope: field('scope'),
        recipient: field('recipient'),
        jurisdiction: field('jurisdiction'),
        date,
        sources: [],
        versions: [draft()],
        log: [{ name, role, at: stamp, n: 1, label: 'Encargo asignado a investigación' }],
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
    const manage = role === 'coordinator' && s.coordinator === name
    const own = role === 'author' && s.author === name
    if (v.outbound?.until > Date.now())
      return send({ error: 'Sincronización en curso. Actualiza en unos segundos.' }, 409)
    if (v.outbound && !['retry', 'link', 'assign'].includes(a))
      return send({ error: 'Coordinación debe reintentar la sincronización en Revisión.' }, 409)
    async function transmit(kind: string, label: string) {
      if (!live) return save(label)
      v.outbound = { kind, until: Date.now() + 65000 }
      await save(label)
      try {
        await pushCard(env, s, team, new URL(req.url).origin)
      } catch (e: any) {
        v.outbound.until = 0
        v.syncError =
          e.name === 'TimeoutError' || e.message === 'timeout'
            ? 'Trello no confirmó el envío.'
            : e.message.slice(0, 100)
        return save('Sincronización pendiente · ' + v.syncError)
      }
      await save(syncLabel(v))
    }
    function setAssignment() {
      const reviewer = choose(team, 'reviewer', b.reviewer)
      check(!live || mapped.has(reviewer), 'El revisor necesita una cuenta de Trello vinculada.')
      assignReview(v, reviewer)
      v.due = validDate(field('due'))
      v.dueAt = cardDeadline(v.due)
    }
    const ctx = {
      role,
      current: true,
      assigned: role === 'reviewer' && name === v.reviewer && !v.assignmentConflict,
      total: v.findings.length,
      verified: v.findings.filter((f: any) => f.checked).length,
      reason: b.reason,
    }
    if (live && v.cardId && v.state === 'review' && ctx.assigned && ['return', 'accept'].includes(a)) {
      const reviewer = v.reviewer
      await readCard(env, v, team)
      if (v.assignmentConflict || v.reviewer !== reviewer) {
        v.synced = now()
        await save(syncLabel(v))
        return send({ error: 'La asignación cambió en Trello. Actualiza el estudio.' }, 409)
      }
    }
    const edit = own && v.state === 'draft' && !v.ready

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
      case 'ready':
        check(edit && v.findings.length, 'Registra un hallazgo antes de enviar.')
        v.ready = stamp
        await save('Enviado a coordinación · ' + s.coordinator)
        break
      case 'submit': {
        check(manage && v.ready, 'Falta el envío del investigador a coordinación.')
        v.state = transition(v.state, 'submit', ctx)
        setAssignment()
        v.sent = stamp
        v.code = 'OBS-' + s.id + '-' + n
        v.coordinator = name
        v.method = field('method')
        v.limits = field('limits')
        v.sync = live ? 'Pendiente de confirmación' : 'Manual'
        await transmit('submit', 'Revisión solicitada · ' + v.reviewer + ' · ' + v.due)
        break
      }
      case 'assign':
        check(manage && v.state === 'review')
        setAssignment()
        await transmit('assign', 'Encargo actualizado · ' + v.reviewer + ' · ' + v.due)
        break
      case 'retry':
        check(manage && live && v.outbound)
        await transmit(v.outbound.kind, 'Reintento de sincronización')
        break
      case 'link': {
        check(manage && v.state === 'review' && !v.card)
        const url = link(field('card'), 'trello.com'),
          key = new URL(url).pathname.match(/^\/c\/([\w-]+)/)?.[1]
        check(key, 'Usa https://trello.com/c/…')
        if (live) {
          await readCard(env, v, team, key)
          delete v.outbound
        } else {
          v.card = url
          v.cardId = key
          v.sync = 'Vínculo manual'
        }
        await save('Enlace registrado')
        break
      }
      case 'refresh': {
        check(live && v.cardId && v.state === 'review')
        await readCard(env, v, team)
        v.synced = now()
        await save(syncLabel(v))
        break
      }
      case 'start':
        check(live && ctx.assigned && v.cardId && v.state === 'review')
        await beginReview(env, v, team)
        return send({ requested: true })
      case 'check': {
        check(ctx.assigned && v.state === 'review')
        const f = v.findings.find((x: any) => x.id === b.finding)
        check(f)
        f.checked = !f.checked
        f.checker = name
        f.at = stamp
        if (live && f.checked && ctx.verified === 0 && v.sync === 'To Do')
          await transmit('started', 'Pasaje cotejado')
        else await save(f.checked ? 'Pasaje cotejado' : 'Cotejo retirado')
        break
      }
      case 'return':
      case 'accept':
      case 'authorize':
        if (a === 'authorize') check(name === s.approver)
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
        await transmit(
          a,
          a === 'return' ? 'Devuelto · ' + v.reason : a === 'accept' ? 'Revisión aceptada' : 'Emisión autorizada',
        )
        break
      case 'revise':
        check(own && v.state === 'returned')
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
