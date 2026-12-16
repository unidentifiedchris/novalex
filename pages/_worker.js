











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

 function boardClient(env     ) {
  return async (path        , params      , method = params ? 'POST' : 'GET') => {
    const url = new URL('https://api.trello.com/1/' + path)
    if (!/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_KEY.trim()) || !/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_TOKEN.trim()))
      throw Error('Formato de credenciales de Trello incorrecto')
    const response = await fetch(url, {
      method,
      redirect: 'manual',
      headers: {
        Authorization:
          'OAuth oauth_consumer_key="' +
          env.TRELLO_KEY.trim() +
          '", oauth_token="' +
          env.TRELLO_TOKEN.trim() +
          '"',
      },
      body: params ? new URLSearchParams(params) : undefined,
      signal: AbortSignal.timeout(10000),
    }).catch((e     ) => {
      throw Error('Conexión interrumpida · ' + e.name)
    })
    if (!response.ok) throw Error('Trello respondió con código ' + response.status)
    if (!response.headers.get('content-type')?.includes('json')) throw Error('Trello no devolvió JSON')
    return response.json()
  }
}
 async function boardInfo(env     , reviewers                     , team       ) {
  const board = await boardClient(env)(
    'boards/' +
      env.TRELLO_BOARD +
      '?fields=name,url,prefs&cards=open&card_fields=idList,due,dueComplete,idMembers&lists=open&list_fields=name',
  )
  if (!board.prefs || !board.lists || !board.cards)
    throw Error('Trello no incluyó ' + ['prefs', 'lists', 'cards'].filter((k) => !board[k]).join(', '))
  const inboxes = team.filter((p) => p.role === 'reviewer').map((p) => reviewers.get(p.name))
  return {
    name: board.name,
    url: board.url,
    private: board.prefs.permissionLevel === 'private',
    lists: board.lists.map((l     ) => ({
      name: l.name,
      initial: l.id === env.TRELLO_LIST,
      cards: board.cards
        .filter((c     ) => c.idList === l.id)
        .map((c     ) => ({
          id: c.id,
          due: c.due,
          complete: c.dueComplete,
          inbox: c.idMembers.length === 1 ? inboxes.indexOf(c.idMembers[0]) + 1 : 0,
        })),
    })),
  }
}

 function teamFor(env     , user     ) {
  const profiles = env.PILOT_USERS
    ? JSON.parse(env.PILOT_USERS)
    : env.MEMBERS
      ? Object.entries(JSON.parse(env.MEMBERS)).map(([name, role]) => ({ name, role }))
      : ['author', 'coordinator', 'reviewer', 'approver'].map((role, i) => ({
          role,
          name: ['Investigador', 'Coordinador', env.REVIEWER || 'Revisor', 'Responsable'][i],
        }))
  return profiles
}
 function choose(team       , role        , requested         ) {
  const options = team.filter((p) => p.role === role)
  const selected = requested
    ? options.find((p) => p.name === requested)
    : options.length === 1
      ? options[0]
      : undefined
  if (!selected) throw Error('Elige una persona habilitada para esta tarea.')
  return selected.name
}
 function owners(study     , team       ) {
  const single = (role        ) => {
    const people = team.filter((p) => p.role === role)
    return people.length === 1 ? people[0].name : undefined
  }
  const creator = study.log[0].name
  study.author ??= creator === 'Investigador' ? single('author') : creator
  study.coordinator ??= single('coordinator')
  study.approver ??= single('approver')
  return study
}
 function assignReview(version     , name        ) {
  if (version.reviewer !== name) {
    for (const f of version.findings) {
      f.checked = false
      delete f.checker
      delete f.at
    }
    version.reviewer = name
  }
}
 function reviewerMap(env     , team       ) {
  const map = new Map                ()
  for (const p of team.filter((p) => p.role === 'reviewer')) {
    const id = p.trelloId || (p.name === (env.REVIEWER || 'Revisor') ? env.TRELLO_MEMBER : undefined)
    if (id) {
      if ([...map.values()].includes(id)) throw Error('Dos revisores comparten una cuenta de Trello.')
      map.set(p.name, id)
    }
  }
  return map
}





function matchesReference(card     , code        ) {
  const marker = '[' + code + ']'
  return card.name?.includes(marker) || card.desc?.split('\n').includes('Referencia · ' + marker)
}
 function cardDeadline(day        ) {
  return new Date(day + 'T17:00:00-04:00').toISOString()
}
 function validateCard(card     , env     , v     ) {
  if (
    card.idBoard !== env.TRELLO_BOARD ||
    !card.id ||
    !card.shortUrl?.startsWith('https://trello.com/c/') ||
    (v.cardId ? card.id !== v.cardId : !matchesReference(card, v.code))
  )
    throw Error('La tarjeta no corresponde al encargo.')
}
 function applyCard(v     , card     , list        , team       , env     ) {
  validateCard(card, env, v)
  v.card = card.shortUrl
  v.cardId = card.id
  v.sync = card.closed ? 'Archivada' : list
  v.externalDone = !!card.dueComplete
  delete v.syncError
  if (v.state !== 'review') return
  const mapping = reviewerMap(env, team)
  const match = [...mapping].find(([, id]) => card.idMembers?.length === 1 && card.idMembers[0] === id)
  if (match) {
    assignReview(v, match[0])
    delete v.assignmentConflict
  } else {
    v.assignmentConflict = true
    v.syncError = 'Selecciona un único revisor vinculado al tablero.'
  }
  if (card.due) {
    v.dueAt = new Date(card.due).toISOString()
    v.due = new Date(Date.parse(v.dueAt) - 14400000).toISOString().slice(0, 10)
  } else {
    v.due = null
    v.dueAt = null
    v.syncError = 'Falta la fecha de vencimiento en Trello.'
  }
  if (card.closed) v.syncError = 'La tarjeta está archivada. Restáurala en Trello.'
}
 async function readCard(env     , v     , team       , id = v.cardId) {
  const client = boardClient(env)
  const card = await client('cards/' + id + '?list=true&list_fields=name')
  validateCard(card, env, v)
  const list = card.list || (await client('lists/' + card.idList + '?fields=name'))
  applyCard(v, card, list.name, team, env)
}
 function syncLabel(v     ) {
  return ['Trello', v.sync, v.reviewer, v.dueAt, v.externalDone ? 'Plazo completado' : '', v.syncError]
    .filter(Boolean)
    .join(' · ')
}
 async function pushCard(env     , s     , team       , origin        ) {
  const v = s.versions.at(-1)
  const client = boardClient(env)
  const member = reviewerMap(env, team).get(v.reviewer)
  const board = await client(
    'boards/' + env.TRELLO_BOARD + '?fields=prefs&lists=open&list_fields=name&members=all&member_fields=fullName',
  )
  if (board.prefs?.permissionLevel !== 'private') throw Error('El tablero debe ser privado.')
  if (!member || !board.members.some((m     ) => m.id === member))
    throw Error('El revisor no pertenece al tablero.')
  const closed = ['returned', 'accepted', 'authorized'].includes(v.state)
  const column = closed ? 'Done' : v.outbound.kind === 'started' ? 'Doing' : null
  const list = board.lists.find((x     ) => (column ? x.name === column : x.id === env.TRELLO_LIST))
  if (!list) throw Error('Revisa las listas del tablero.')
  const template = reviewCard(s, v, origin)
  const name = template.name
  const due = v.dueAt || cardDeadline(v.due)
  let existing
  if (!v.cardId) {
    const cards = await client(
      'boards/' +
        env.TRELLO_BOARD +
        '/cards/all?fields=idBoard,name,desc,shortUrl,closed,idList,idMembers,due,dueComplete',
    )
    const matches = cards.filter((x     ) => matchesReference(x, v.code))
    if (matches.length > 1) throw Error('Hay varias tarjetas con este código. Revisa el tablero.')
    existing = matches[0]
  } else existing = await client('cards/' + v.cardId)
  let card
  if (existing) {
    validateCard(existing, env, v)
    if (existing.closed) throw Error('La tarjeta está archivada. Restáurala en Trello.')
    const patch = closed
      ? { name, idList: list.id, dueComplete: 'true' }
      : v.outbound.kind === 'started'
        ? { idList: list.id }
        : { idMembers: member, due, dueComplete: 'false' }
    card = await client('cards/' + existing.id, patch, 'PUT')
  } else {
    card = await client('cards', {
      ...template,
      name,
      idList: list.id,
      idMembers: member,
      due,
      dueComplete: String(closed),
    })
  }
  const actual = board.lists.find((x     ) => x.id === card.idList)
  if (!actual) throw Error('No se pudo confirmar la lista de la tarjeta.')
  applyCard(v, card, actual.name, team, env)
  delete v.outbound
  v.synced = new Date().toISOString()
}

 async function beginReview(env     , v     , team       ) {
  const client = boardClient(env)
  const card = await client('cards/' + v.cardId)
  validateCard(card, env, v)
  const member = reviewerMap(env, team).get(v.reviewer)
  if (
    card.closed ||
    card.idMembers?.length !== 1 ||
    card.idMembers[0] !== member ||
    card.idList !== env.TRELLO_LIST
  )
    throw Error('La tarjeta cambió. Actualiza el estado antes de continuar.')
  const lists = await client('boards/' + env.TRELLO_BOARD + '/lists?fields=name')
  const doing = lists.find((l     ) => l.name === 'Doing')
  if (!doing) throw Error('Falta la lista Doing.')
  await client('cards/' + v.cardId, { idList: doing.id }, 'PUT')
}




 async function hookPath(env     ) {
  const bytes = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    bytes.encode(env.TRELLO_TOKEN.trim()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, bytes.encode('novalex/trello/' + env.TRELLO_BOARD))
  return '/events/trello/' + Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}
 async function connectBoard(env     , origin        ) {
  if (!env.PILOT_USERS || origin !== 'https://novastack-ucab.pages.dev')
    throw Error('Usa la dirección principal del piloto.')
  const client = boardClient(env)
  const callbackURL = origin + (await hookPath(env))
  const hook = await client('webhooks', {
    description: 'NovaLex · Seguimiento de revisiones',
    idModel: env.TRELLO_BOARD,
    callbackURL,
  })
  return { active: hook.active, id: hook.id }
}
 async function receiveBoardEvent(request         , env     , profiles       ) {
  if (!env.TRELLO_TOKEN || new URL(request.url).pathname !== (await hookPath(env)))
    return new Response(null, { status: 404 })
  if (request.method === 'HEAD') return new Response(null, { status: 200 })
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const event      = await request.json()
  const id = event.action?.data?.card?.id
  if (event.model?.id !== env.TRELLO_BOARD || !id || !/^[a-f0-9]{24}$/i.test(id))
    return new Response(null, { status: 204 })
  const college = 'Colegio piloto'
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await env.DB.prepare(
      "SELECT body FROM dossiers WHERE college=? AND json_extract(body,'$.versions[#-1].cardId')=?",
    )
      .bind(college, id)
      .first()
    if (!row) return new Response(null, { status: 204 })
    const study = JSON.parse(row.body)
    const v = study.versions.at(-1)
    if (v.outbound || v.state !== 'review') return new Response(null, { status: 204 })
    const before = JSON.stringify(v)
    try {
      await readCard(env, v, profiles)
    } catch (error     ) {
      if (!/404|no corresponde/.test(error.message)) return new Response(null, { status: 503 })
      v.syncError = 'La tarjeta ya no está disponible en el tablero.'
    }
    if (before === JSON.stringify(v)) return new Response(null, { status: 204 })
    v.synced = new Date().toISOString()
    study.log.push({
      name: 'Trello',
      role: 'integration',
      at: v.synced,
      n: study.versions.length,
      label: syncLabel(v),
    })
    const rev = study.rev++
    const result = await env.DB.prepare(
      'UPDATE dossiers SET body=?,revision=? WHERE id=? AND college=? AND revision=?',
    )
      .bind(JSON.stringify(study), study.rev, study.id, college, rev)
      .run()
    if (result.meta.changes === 1) return new Response(null, { status: 204 })
  }
  return new Response(null, { status: 503 })
}

 function reviewCard(study     , version     , origin        ) {
  const count = version.findings.length
  const number = study.versions.length
  const reference = study.id.slice(0, 8).toUpperCase()
  const action = {
    returned: 'Correcciones solicitadas',
    accepted: 'Revisión aceptada',
    authorized: 'Informe autorizado',
  }[String(version.state)] || 'Revisar citas y conclusiones'
  return {
    name: `${action} · OBS-${reference} · V${number}`,
    desc: [
      origin
        ? `[Abrir el estudio en NovaLex](${origin}/#${study.id})`
        : `Abrir EST-${reference} en el navegador donde se guardó el estudio.`,
      '',
      `**Versión ${number}** · ${count} ${count === 1 ? 'hallazgo' : 'hallazgos'}`,
      '',
      '### Revisión jurídica',
      '1. Cotejar las citas con las fuentes originales.',
      '2. Verificar el respaldo de cada conclusión.',
      '3. Registrar la aceptación o pedir correcciones en NovaLex.',
      '',
      '---',
      'Mover la tarjeta a Done solo cierra la tarea en Trello.',
      '',
      `Referencia · [${version.code}]`,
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
    const team = teamFor(env, user)
    const mapped = reviewerMap(env, team)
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
        studies: results.map((r     ) => readStudy(r.body)),
      })
    }
    check(
      req.method === 'POST' &&
        req.headers.get('content-type') === 'application/json' &&
        (env.offline === true || req.headers.get('origin') === new URL(req.url).origin),
    )
    const b      = await req.json(),
      a = b.action
    if (a === 'connect') {
      check(live && role === 'coordinator')
      return send(await connectBoard(env, new URL(req.url).origin))
    }
    if (a === 'board') {
      check(live && role === 'coordinator')
      return send(await boardInfo(env, mapped, team))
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
    async function save(label        ) {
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
    async function transmit(kind        , label        ) {
      if (!live) return save(label)
      v.outbound = { kind, until: Date.now() + 65000 }
      await save(label)
      try {
        await pushCard(env, s, team, new URL(req.url).origin)
      } catch (e     ) {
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
      verified: v.findings.filter((f     ) => f.checked).length,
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
        const f = v.findings.find((x     ) => x.id === b.finding)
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
        await transmit(
          a,
          a === 'return' ? 'Devuelto · ' + v.reason : a === 'accept' ? 'Revisión aceptada' : 'Emisión autorizada',
        )
        break
      case 'revise':
        check(own && v.state === 'returned')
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
        (u.trelloId !== undefined && (u.role !== 'reviewer' || !/^[a-f0-9]{24}$/i.test(u.trelloId))) ||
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
    if (url.pathname.startsWith('/events/trello/') && configured)
      return receiveBoardEvent(request, env, pilotDirectory(env))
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
