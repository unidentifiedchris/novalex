











// The caller derives context from persisted records and authenticated membership.
 function transition(state       , action        , ctx         )        {
  if (!ctx.current) throw Error('STALE_VERSION')
  if (state === 'draft' && action === 'submit' && ctx.role === 'coordinator' && ctx.total > 0) return 'review'
  if (state === 'review' && ctx.role === 'reviewer' && ctx.assigned) {
    if (action === 'return') {
      if (!ctx.reason?.trim()) throw Error('MISSING_REASON')
      return 'returned'
    }
    if (action === 'accept') {
      requireEvidence(ctx)
      return 'accepted'
    }
  }
  if (state === 'accepted' && action === 'authorize' && ctx.role === 'approver') {
    requireEvidence(ctx)
    return 'authorized'
  }
  throw Error('INVALID_TRANSITION')
}
function requireEvidence(ctx         ) {
  if (ctx.total <= 0 || ctx.verified !== ctx.total) throw Error('UNVERIFIED')
}

 function boardClient(env    ){
  return async (path       ,params     ,method=params?'POST':'GET')=>{
    const url=new URL('https://api.trello.com/1/'+path)
    if(!/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_KEY.trim())||!/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_TOKEN.trim()))throw Error('Formato de credenciales de Trello incorrecto')
    const response=await fetch(url,{
      method,redirect:'manual',headers:{
        Authorization:'OAuth oauth_consumer_key="'+env.TRELLO_KEY.trim()+'", oauth_token="'+env.TRELLO_TOKEN.trim()+'"'
      },
      body:params?new URLSearchParams(params):undefined,
      signal:AbortSignal.timeout(10000)
    }).catch((e    )=>{throw Error('Trello · '+e.name+' '+String(e.message).replace(/[A-Za-z0-9_-]{18,}/g,'…').slice(0,54))})
    if(!response.ok)throw Error('Trello respondió con código '+response.status)
    if(!response.headers.get('content-type')?.includes('json'))throw Error('Trello no devolvió JSON')
    return response.json()
  }
}
 async function boardInfo(env    ){
 const board=await boardClient(env)('boards/'+env.TRELLO_BOARD+'?fields=name,url,prefs&lists=open&list_fields=name&members=all&member_fields=fullName')
 if(!board.prefs || !board.lists || !board.members) throw Error('Trello no incluyó '+['prefs','lists','members'].filter(k=>!board[k]).join(', '))
 return {name:board.name,url:board.url,private:board.prefs.permissionLevel==='private',lists:board.lists.map((l    )=>({name:l.name,initial:l.id===env.TRELLO_LIST})),members:board.members.map((m    )=>({name:m.fullName,defaultReviewer:m.id===env.TRELLO_MEMBER}))}
}

 function reviewCard(study     , version     , origin        ) {
  const count = version.findings.length
  const number = study.versions.length
  return {
    name: `[${version.code}] Revisión jurídica · Versión ${number} | NovaLex`,
    desc: [
      '## Revisión de estudio jurídico',
      `**Referencia** · ${version.code}  `,
      `**Vencimiento** · ${version.due.split('-').reverse().join('/')} a las 17:00 (Caracas)  `,
      `**Alcance** · ${count} ${count === 1 ? 'hallazgo' : 'hallazgos'}`,
      '',
      '### Tareas del revisor',
      '1. Abrir cada original y cotejar las citas.',
      '2. Evaluar si las fuentes respaldan cada conclusión.',
      '3. Aceptar el estudio o solicitar correcciones en NovaLex.',
      '',
      origin
        ? `[Abrir el estudio en NovaLex](${origin}/#${study.id})`
        : `Abrir EST-${study.id.slice(0, 8)} en el navegador donde se guardó el estudio.`,
      '',
      '> Trello organiza el seguimiento. La decisión se registra en NovaLex.',
    ].join('\n'),
  }
}

 function recordFinding(
  s     ,
  v     ,
  b     ,
  field                          ,
  check                                   ,
) {
  const source = s.sources.find((x     ) => x.id === b.source && !x.reserved)
  check(source, 'Selecciona una fuente admitida')
  const old = v.findings.find((x     ) => x.id === b.finding)
  const f = {
    id: old?.id || crypto.randomUUID(),
    source: source.id,
    claim: field('claim'),
    passage: field('passage'),
    locator: field('locator'),
    response: field('response'),
    prompt: field('prompt'),
    checked: false,
  }
  check(b.citations === undefined || Array.isArray(b.citations), 'Revisa las citas adicionales')
  const citations = (b.citations ?? []).map((c     ) => {
    check(
      s.sources.some((x     ) => x.id === c.source && !x.reserved),
      'Selecciona una fuente admitida',
    )
    for (const val of [c.passage, c.locator])
      check(typeof val === 'string' && val.trim() && val.length <= 30000, 'Completa la cita adicional')
    return { source: c.source, locator: c.locator.trim(), passage: c.passage.trim() }
  })
  Object.assign(f, { citations })
  if (old) Object.assign(old, f)
  else v.findings.push(f)
  return !!old
}





const roles = ['author', 'coordinator', 'reviewer', 'approver']
function check(ok     , msg = 'Operación no permitida') {
  if (!ok) throw new Error(msg)
}
function link(url        , host         ) {
  const u = new URL(url)
  check(u.protocol === 'https:' && (!host || u.hostname === host), 'Enlace HTTPS inválido')
  return u.href
}
function validDate(value        ) {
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
 async function api(req         , env     , user     ) {
  const send = (value     , status = 200) =>
    Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    const db = env.DB,
      { college, role, name } = user
    check(roles.includes(role) && college && name)
    const live = !!(env.TRELLO_KEY && env.TRELLO_TOKEN && env.TRELLO_LIST && env.TRELLO_MEMBER && env.TRELLO_BOARD)
    const readStudy = (body        ) => {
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
      return send({ user, live, studies: results.map((r     ) => readStudy(r.body)) })
    }
    check(
      req.method === 'POST' &&
        req.headers.get('content-type') === 'application/json' &&
        (env.offline === true || req.headers.get('origin') === new URL(req.url).origin),
    )
    const b      = await req.json(),
      a = b.action
    if(a==='board'){
      check(live && role==='coordinator')
      return send(await boardInfo(env))
    }
    const field = (k        ) => {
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
    async function save(label        ) {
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
      verified: v.findings.filter((f     ) => f.checked).length,
      reason: b.reason,
    }
    const edit = role === 'author' && v.state === 'draft'
    const trello = boardClient(env)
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
          } catch (error     ) {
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
        const f = v.findings.find((x     ) => x.id === b.finding)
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
            const observed = v.findings.find((x     ) => x.id === b.finding)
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
          findings: v.findings.map(({ checker, at, objection, ...f }     ) => ({ ...f, checked: false })),
        })
        await save('Nueva versión abierta')
        break
      default:
        throw Error('Acción desconocida')
    }
    return send(s)
  } catch (e     ) {
    return send(
      {
        error:
          (
            {
              STALE_VERSION: 'Versión anterior',
              INVALID_TRANSITION: 'Cambio de estado no permitido',
              UNVERIFIED: 'Falta cotejar evidencia',
              MISSING_REASON: 'Escribe el motivo',
            }
          )[e.message] || (e.message.length < 80 ? e.message : 'No se pudo guardar el cambio'),
      },
      400,
    )
  }
}

const demoNames = {
  author: 'Investigador',
  coordinator: 'Coordinador',
  reviewer: 'Revisor',
  approver: 'Responsable',
}
function demoDirectory(mode) {
  return { mode, profiles: Object.entries(demoNames).map(([id, name]) => ({ id, name, role: id })) }
}
function pilotDirectory(env) {
  const users = JSON.parse(env.PILOT_USERS)
  if (
    !Array.isArray(users) ||
    !users.length ||
    users.some(
      (u) =>
        !Object.hasOwn(demoNames, u.role) ||
        typeof u.id !== 'string' ||
        !/^[-a-z0-9_]+$/i.test(u.id) ||
        typeof u.name !== 'string' ||
        !u.name.trim(),
    ) ||
    ['name', 'id'].some((key) => new Set(users.map((u) => u[key])).size !== users.length) ||
    !users.some((u) => u.role === 'reviewer' && u.name === env.REVIEWER)
  )
    throw Error('Perfiles incompletos')
  return users
}



async function matchesSecret(value, expected) {
  const digest = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))
  const [a, b] = await Promise.all([digest(value), digest(expected)])
  return a.reduce((diff, x, i) => diff | (x ^ b[i]), 0) === 0
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const configured = !!(env.PILOT_PASSWORD && env.DB && env.PILOT_USERS && env.REVIEWER)
    if (url.pathname === '/health') {
      try {
        await env.DB.prepare('SELECT id FROM dossiers LIMIT 1').all()
        return Response.json({ database: 'ready', pilot: configured })
      } catch {
        return Response.json({ database: 'unavailable' }, { status: 503 })
      }
    }
    if (['/api', '/pilot', '/profiles'].includes(url.pathname)) {
      const unavailable = () => new Response('Configura los usuarios y el revisor del piloto.', { status: 503 })
      if (!configured) return unavailable()
      if (
        !(await matchesSecret(
          request.headers.get('Authorization') || '',
          'Basic ' + btoa('nova:' + env.PILOT_PASSWORD),
        ))
      )
        return new Response('Acceso al piloto', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="NovaLex"' },
        })
      let users
      try {
        users = pilotDirectory(env)
      } catch {
        return unavailable()
      }
      if (url.pathname === '/pilot') return env.ASSETS.fetch(new Request(url.origin + '/'))
      if (url.pathname === '/profiles')
        return Response.json(
          { mode: 'shared', profiles: users.map(({ id, name, role }) => ({ id, name, role })) },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      const user = users.find((u) => u.id === request.headers.get('X-User'))
      if (!user) return Response.json({ error: 'Selecciona un perfil válido.' }, { status: 403 })
      return api(request, env, { college: 'Colegio piloto', name: user.name, role: user.role, local: false })
    }
    if (url.pathname === '/' || url.pathname === '/index.html')
      return Response.redirect(url.origin + (env.PILOT_PASSWORD ? '/pilot' : '/demo'), 302)
    return env.ASSETS.fetch(request)
  },
}
