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

const $ = (q) => document.querySelector(q),
  root = $('#root'),
  modal = $('#modal')
let data,
  s,
  v,
  n,
  tab = 0,
  role,
  busy = false,
  timer,
  directory,
  profile,
  screen = 'profiles'
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const roles = {
  coordinator: 'Coordinación',
  author: 'Investigador',
  reviewer: 'Revisor',
  approver: 'Responsable',
}
const duties = {
  author: 'Coteja fuentes, prepara el estudio y corrige hallazgos.',
  coordinator: 'Define el encargo y luego asigna revisor y plazo.',
  reviewer: 'Coteja las citas y evalúa las conclusiones.',
  approver: 'Revisa el informe y autoriza su emisión.',
}
const states = {
  draft: 'En preparación',
  review: 'En revisión',
  returned: 'Requiere correcciones',
  accepted: 'Pendiente de autorización',
  authorized: 'Emisión autorizada',
}
const date = (x) =>
  new Date(x).toLocaleString('es-VE', {
    dateStyle: 'short',
    timeStyle: 'short',
    hour12: false,
    timeZone: 'America/Caracas',
  })
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Caracas' }).format(new Date())
const day = (x) => x.split('-').reverse().join('/')
const btn = (k, t, c = '', reason = '') =>
  `<span class="control"><button type="button" class="${c}" data-k="${esc(k)}" ${reason ? 'disabled' : ''}>${esc(t)}</button>${reason ? `<small>${esc(reason)}</small>` : ''}</span>`
const sec = (k, t, why = '') => btn(k, t, 'secondary', why)
const tag = (t) => `<span class="tag">${esc(t)}</span>`
const anchor = (url, t) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`
const notify = (t) => {
  clearTimeout(timer)
  $('#notice').textContent = t
  timer = setTimeout(() => ($('#notice').textContent = ''), 4000)
}
const src = (f) => s.sources.find((x) => x.id === f.source)
function permission(who, state) {
  if (role === who && s) {
    const assigned = who === 'reviewer' ? v?.reviewer : s[who]
    if (assigned && data.user.name !== assigned)
      return who === 'reviewer' ? 'Asignación · ' + inboxLabel(assigned) : 'Asignado a ' + assigned + '.'
    if (who === 'author' && state === 'draft' && v?.ready) return 'Enviado a coordinación.'
  }
  return role !== who
    ? 'Solo para el perfil ' + roles[who] + '.'
    : state && v.state !== state
      ? 'Disponible en «' + states[state] + '».'
      : ''
}
const logo = '<img class="productLogo" src="/novalex.png" alt="NovaLex">'
const brand = `<div class="brand">${logo}<span>Sistema Legal Tech de Investigación Jurídica</span></div>`
async function call(body, selected = profile) {
  const options = {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Role': selected.role,
      'X-User': selected.id,
    },
    body: body && JSON.stringify(body),
  }
  const r = typeof offline === 'function' ? await offline(options) : await fetch('/api', options)
  if (!r.headers.get('Content-Type')?.includes('application/json'))
    throw Error('No se pudo abrir la sesión. Comprueba el acceso.')
  const x = await r.json()
  if (!r.ok) throw Error(x.error)
  return x
}

function listTitle(list) {
  return (
    new Map([
      ['To Do', 'Por iniciar'],
      ['Doing', 'En curso'],
      ['Done', 'Finalizadas'],
    ]).get(list) || list
  )
}
function inboxLabel(name) {
  const reviewers = data.people.filter((p) => p.role === 'reviewer')
  const index = reviewers.findIndex((p) => p.name === name)
  if (index === -1) return 'Sin asignación vigente'
  return reviewers.length > 1 ? 'Bandeja ' + (index + 1) : 'Revisor'
}
function cardStatus(version) {
  if (version.syncError || version.assignmentConflict) return 'Requiere atención'
  if (version.outbound) return 'Envío pendiente'
  if (!version.card) return 'Sin vincular'
  if (version.sync === 'Done') return 'Finalizada en Trello'
  if (version.sync === 'Vínculo manual') return 'Vinculada'
  return listTitle(version.sync)
}
function boardItem(study, card, list) {
  const current = study.versions.at(-1)
  const pending = current.state === 'review'
  const deadline =
    card.due && !card.complete
      ? `<small class="${Date.parse(card.due) < Date.now() ? 'overdue' : ''}">Vence el ${date(card.due)}</small>`
      : ''
  const inbox = card.inbox ? 'Bandeja ' + card.inbox : 'Revisar asignación'
  const status = pending
    ? card.complete || list === 'Done'
      ? 'Falta la decisión en NovaLex'
      : inbox
    : states[current.state]
  return `<article class="boardItem">
    <small>OBS-${esc(study.id.slice(0, 8).toUpperCase())} · V${study.versions.length}</small>
    <button data-k="boardStudy:${esc(study.id)}">${esc(study.title)}</button>
    <small>${esc(status)}</small>${deadline}
    ${anchor(current.card, 'Abrir tarjeta')}
  </article>`
}
async function openBoard() {
  const [info, fresh] = await Promise.all([call({ action: 'board' }), call()])
  const studies = new Map(
    fresh.studies.filter((x) => x.versions.at(-1).cardId).map((x) => [x.versions.at(-1).cardId, x]),
  )
  const columns = info.lists.map((list) => {
    const linked = list.cards.filter((card) => studies.has(card.id))
    const items = linked.map((card) => boardItem(studies.get(card.id), card, list.name)).join('')
    return `<section><div class="row between"><b>${esc(listTitle(list.name))}</b>${tag(linked.length)}</div>
    ${items || '<small>Sin tarjetas vinculadas</small>'}</section>`
  })
  data = fresh
  if (s) s = data.studies.find((x) => x.id === s.id)
  render()
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Revisiones en Trello</h2>${sec('cancel', 'Cerrar')}</div>
    <div class="row between"><span>Versión actual de cada estudio</span>${anchor(info.url, 'Abrir tablero')}</div>
    ${info.private ? '' : '<p class="warning">Revisa la privacidad del tablero.</p>'}
    <div class="boardGrid">${columns.join('')}</div>
    <small>La lista indica el avance en Trello. La decisión se registra en NovaLex.</small>`
  modal.showModal()
}
function trelloPanel(why, manage) {
  if (!v.code)
    return `<p>${data.live ? 'Trello recibirá el encargo, el plazo y el enlace al estudio.' : 'Después de solicitar la revisión, crea la tarjeta en Trello y vincúlala aquí.'}</p>`
  const active = v.state === 'review'
  const controls = []
  const instructions = !manage
    ? 'Coordinación debe vincular la tarjeta.'
    : data.live
      ? 'Vincula la tarjeta existente.'
      : 'Copia los datos en Trello y vincula la tarjeta con su enlace.'
  if (v.card) controls.push(anchor(v.card, 'Abrir tarjeta'))
  if (v.cardId && active && data.live && !v.outbound) {
    controls.push(sec('refresh', 'Actualizar estado'))
    if (!why && v.sync === 'To Do') controls.push(sec('start', 'Iniciar revisión en Trello'))
  }
  if (v.outbound && manage) controls.push(btn('retry', 'Reintentar sincronización'))
  if (!v.card && active && !data.live) {
    controls.push(
      anchor('https://trello.com', 'Abrir Trello'),
      sec('card', 'Copiar datos de tarjeta', !manage ? 'Solo para coordinación.' : ''),
    )
  }
  if (!v.card && active)
    controls.push(sec('link', 'Vincular tarjeta', manage ? '' : 'Solo para coordinación.'))
  const warning =
    v.syncError ||
    (active && (v.externalDone || v.sync === 'Done') ? 'Falta registrar la decisión en NovaLex.' : '')
  return `<section class="tracking">
    <div class="row between"><b>Trello</b>${tag(cardStatus(v))}</div>
    ${warning ? `<p class="warning">${esc(warning)}</p>` : ''}
    ${!v.card && active && !v.outbound ? `<small>${instructions}</small>` : ''}
    <div class="trackActions blocked">${controls.join('')}</div>
  </section>`
}

let taskFilter = 'open'
function myTasks(studies, user, now = Date.now()) {
  const tasks = []
  for (const study of studies) {
    const active = study.versions.at(-1)
    for (const [index, version] of study.versions.entries()) {
      const current = version === active
      function add(role, person, label, tab, done, due) {
        if (user.role !== role || user.name !== person) return
        const group = done ? 'done' : due && Date.parse(due) < now ? 'late' : 'open'
        tasks.push({ study, version, index, tab: current ? tab : 4, group, label, due, done })
      }
      const deadline = version.dueAt || (version.due ? version.due + 'T17:00:00-04:00' : null)
      const prepared = version.ready || version.sent
      if (prepared || (current && version.state === 'draft'))
        add(
          'author',
          study.author,
          index ? 'Corregir hallazgos' : 'Preparar estudio',
          version.findings.length ? 1 : 0,
          prepared,
        )
      if (version.sent || (current && version.ready))
        add('coordinator', version.coordinator || study.coordinator, 'Asignar revisión', 2, version.sent)
      if (current && (version.syncError || version.outbound))
        add('coordinator', study.coordinator, 'Resolver sincronización', 2)
      if (current && version.state === 'review' && !version.card && !version.syncError && !version.outbound)
        add('coordinator', study.coordinator, 'Vincular tarjeta', 2, null, deadline)
      if (version.sent && !version.assignmentConflict)
        add(
          'reviewer',
          version.reviewer,
          version.reason
            ? 'Devuelto con observaciones'
            : version.decided
              ? 'Revisión aceptada'
              : 'Revisar citas y conclusiones',
          2,
          version.decided,
          deadline,
        )
      if (version.reason) add('author', study.author, 'Atender devolución', 0, study.versions[index + 1]?.created)
      if (['accepted', 'authorized'].includes(version.state))
        add('approver', version.by || study.approver, 'Autorizar informe', 3, version.authorized)
    }
  }
  return tasks.sort((a, b) =>
    a.done && b.done ? b.done.localeCompare(a.done) : (a.due || 'z').localeCompare(b.due || 'z'),
  )
}
function taskRow(t) {
  const { study: x, index, version: v } = t
  const when = t.done ? 'Completada · ' + date(t.done) : t.due ? 'Vence · ' + date(t.due) : 'Sin plazo'
  return `<button class="studyRow taskRow" data-k="task:${x.id}:${t.tab}"><span><small>${esc(t.label)} · Versión ${index + 1}</small><strong>${esc(x.title)}</strong></span><span>${esc(when)}</span>${v.code && (v.card || data.live) ? tag(cardStatus(v)) : ''}<b>→</b></button>`
}
function taskList() {
  const tasks = myTasks(data.studies, data.user)
  const tabs = [
    ['open', 'Pendientes'],
    ['late', 'Vencidas'],
    ['done', 'Completadas'],
  ]
  const selected = tasks.filter((t) => t.group === taskFilter)
  return `<nav aria-label="Filtrar mis tareas">${tabs.map(([id, title]) => btn('filter:' + id, title + ' (' + tasks.filter((t) => t.group === id).length + ')', taskFilter === id ? 'active' : '')).join('')}</nav>
 ${selected.map(taskRow).join('') || '<p class="empty">No tienes tareas en esta sección.</p>'}`
}

function profiles() {
  const notes = {
    shared: '',
    local: 'Simulación en este equipo. Usa únicamente datos públicos de prueba.',
    offline: 'Simulación en este navegador. Solo se guardan datos en este dispositivo.',
    access: 'Tu cuenta determina las funciones disponibles.',
  }
  const note = notes[directory.mode]
  const cards = Object.keys(roles).map((role) => {
    const index = directory.profiles.findIndex((user) => user.role === role)
    if (index < 0) return ''
    return `<button class="person" data-k="user:${index}"><strong>${roles[role]}</strong><span>${duties[role]}</span><b>Entrar →</b></button>`
  })
  return `<section class="intro"><h1>¿Qué función vas a desempeñar?</h1>${note ? `<p>${note}</p>` : ''}</section>
 <div class="profiles">${cards.join('')}</div>
 <footer class="developer">Desarrollado por <img src="/novastack.png" alt="NovaStack Development"></footer>`
}
function inboxes() {
  const users = directory.profiles.filter((user) => user.role === role)
  if (users.length < 2) return ''
  const options = users.map((user, index) => {
    const pending = myTasks(data.studies, user).filter((task) => !task.done).length
    return `<button data-k="user:${directory.profiles.indexOf(user)}" aria-pressed="${profile === user}" class="${profile === user ? '' : 'secondary'}">Bandeja ${index + 1} (${pending})</button>`
  })
  return `<div class="row inboxes" role="group" aria-label="Bandejas y tareas por atender">${options.join('')}</div>`
}
function studyRow(x) {
  const current = x.versions.at(-1)
  return `<button class="studyRow" data-k="open:${x.id}"><span><strong>${esc(x.title)}</strong><small>EST-${x.id.slice(0, 8)} · Corte al ${esc(day(x.date))} · Versión ${x.versions.length}</small></span>${current.state === 'review' && current.due ? `<span>Vence el ${esc(day(current.due))}</span>` : ''}${tag(current.ready && current.state === 'draft' ? 'En coordinación' : states[current.state])}<b>→</b></button>`
}
function menu() {
  return `<div class="row between"><h1>Mis tareas</h1>${sec('reload', 'Actualizar')}</div>${inboxes()}${taskList()}`
}
function studiesView() {
  return `<section id="studies"><div class="row between"><h1>Estudios del colegio</h1>${sec('reload', 'Actualizar')}</div>
 ${data.studies.map(studyRow).join('') || '<p class="empty">Aún no hay estudios registrados.</p>'}</section>`
}

let compact = false
const glyphs = {
  panel: 'M4 4h16v16H4z M14 4v16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  plus: 'M12 4v16 M4 12h16',
  tasks: 'M9 6h12 M9 12h12 M9 18h12 M2 5l2 2 3-4 M2 11l2 2 3-4 M2 17l2 2 3-4',
  studies: 'M2 6V4h7l3 3h10v13H2V6z M2 10h20',
  example: 'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4',
  board: 'M3 4h18v16H3z M8 8v8 M15 8v4',
  recent: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  swap: 'M3 8h17l-4-4 M21 16H4l4 4',
}
function sideLink(k, label, icon, active = false, why = '') {
  return `<button type="button" data-k="${esc(k)}" aria-label="${esc(label)}" title="${esc(why || label)}" ${active ? 'aria-current="page"' : ''} ${why ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[icon]}"/></svg><span>${esc(label)}</span></button>`
}
function navigation() {
  if (!data) return `<header><div class="wrap">${brand}</div></header>`
  const why = role === 'coordinator' ? '' : 'Coordinación inicia los estudios.'
  const recent = [...data.studies].sort((a, b) => b.log.at(-1).at.localeCompare(a.log.at(-1).at)).slice(0, 8)
  return `<div class="sidebar" role="navigation" aria-label="Navegación principal">
 <div class="sideTop">${compact ? '<img class="productMark" src="/favicon.png" alt="NovaLex">' : logo}${sideLink('panel', compact ? 'Ampliar panel' : 'Contraer panel', 'panel')}${sideLink('search', 'Buscar estudios', 'search')}</div>
 ${sideLink('create', 'Nuevo estudio', 'plus', false, why)}
 ${sideLink('example', 'Abrir ejemplo', 'example', false, why)}
 ${why ? `<small>${esc(why)}</small>` : ''}
 ${sideLink('home', 'Mis tareas', 'tasks', screen === 'home')}
 ${sideLink('studies', 'Estudios del colegio', 'studies', screen === 'studies')}
 ${role === 'coordinator' && data.live ? sideLink('board', 'Tablero de Trello', 'board') : ''}
 <section class="recents">${recent.length ? '<h2>Recientes</h2>' : ''}${recent.map((x) => sideLink('recent:' + x.id, x.title, 'recent', s?.id === x.id)).join('')}</section>
 <div class="sideBottom"><span class="saved" role="status"></span><strong>${roles[role]}</strong>
 ${sideLink('switch', directory.mode === 'access' ? 'Volver al acceso' : 'Cambiar rol', 'swap')}</div></div>`
}
function searchStudies() {
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Buscar estudios</h2>${sec('cancel', 'Cerrar')}</div><input type="search" autofocus placeholder="Título, pregunta o código" aria-label="Título, pregunta o código"><div class="matches"></div>`
  const input = modal.querySelector('input')
  const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  input.oninput = () => {
    const match = normalize(input.value.trim())
    const studies = data.studies.filter((x) =>
      normalize(x.title + ' ' + x.question + ' EST-' + x.id).includes(match),
    )
    modal.querySelector('.matches').innerHTML =
      studies.map(studyRow).join('') || '<p>No se encontraron estudios.</p>'
  }
  input.oninput()
  modal.showModal()
}

function readPanel(title, body) {
  const reader = document.createElement('dialog')
  reader.setAttribute('aria-label', title)
  reader.innerHTML = `<div class="row between"><h2>${esc(title)}</h2><button type="button" class="secondary">Cerrar</button></div>${body}`
  document.body.append(reader)
  reader.querySelector('button').onclick = () => reader.close()
  reader.onclose = () => reader.remove()
  reader.showModal()
}
function showAnswer(f) {
  readPanel(
    'Consulta y respuesta de Harvey',
    `<pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div>`,
  )
}
function showEvidence(f) {
  readPanel(
    'Fundamento y citas',
    `<h3>${esc(f.claim)}</h3>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p>`,
  )
}
function showVersion(i) {
  const x = s.versions[i]
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Versión ${+i + 1}</h2>${sec('cancel', 'Cerrar')}</div>
 ${x.decided ? `<p>Tiempo de revisión · ${elapsed(x.sent, x.decided)}</p>` : ''}
 <p>${esc(x.reason || x.method)}</p><p>${x.coordinator ? 'Solicitud de ' + esc(x.coordinator) + ' · ' : ''}${esc(x.acceptedBy || x.reviewer)} ${x.decided ? date(x.decided) : ''}</p>
 ${x.by ? `<p>Autorizado por ${esc(x.by)} · ${date(x.authorized)}</p>` : ''}
 ${x.findings.map((f, j) => finding(f, j, '', i)).join('')}`
  modal.showModal()
}

function render() {
  v = s?.versions.at(-1)
  n = s?.versions.length
  root.className = data ? 'shell' + (compact ? ' compact' : '') : ''
  root.innerHTML = `${navigation()}
 <main class="wrap">${screen === 'profiles' ? profiles() : screen === 'home' ? menu() : screen === 'studies' ? studiesView() : screen === 'missing' ? '<h1>Estudio no disponible</h1><p>Verifica el enlace o vuelve al menú principal.</p>' : study()}</main>`
}
function route() {
  const id = location.hash.slice(1)
  s = data.studies.find((x) => x.id === id)
  screen = !id ? 'home' : id === 'studies' ? 'studies' : s ? 'study' : 'missing'
  const current = s?.versions.at(-1)
  tab =
    current?.state === 'review' || (current?.ready && current?.state === 'draft')
      ? 2
      : ['accepted', 'authorized'].includes(current?.state)
        ? 3
        : 0
  render()
}
function navigate(id = '') {
  history.pushState(null, '', '#' + id)
  route()
  window.scrollTo(0, 0)
}
async function load() {
  directory =
    typeof offline === 'function'
      ? demoDirectory('offline')
      : await fetch('/profiles').then(async (r) => {
          if (!r.ok) throw Error(await r.text())
          return r.json()
        })
  render()
}
async function enter(selected = profile) {
  data = await call(undefined, selected)
  if (selected !== profile) taskFilter = 'open'
  profile = selected
  role = data.user.role
  modal.close()
  modal.replaceChildren()
  route()
}

async function updateTasks() {
  if (!data || busy || document.querySelector('dialog[open]') || document.hidden || !data.live) return
  const previous = data.studies
  try {
    const fresh = await call()
    if (data?.studies !== previous || busy || document.querySelector('dialog[open]')) return
    const changed =
      fresh.studies.length !== data.studies.length ||
      fresh.studies.some((x) => !data.studies.some((y) => x.id === y.id && x.rev === y.rev))
    if (!changed && screen !== 'home') return
    const focus = document.activeElement?.dataset.k
    data = fresh
    if (s) s = data.studies.find((x) => x.id === s.id)
    render()
    if (focus) root.querySelector('[data-k="' + focus + '"]')?.focus({ preventScroll: true })
  } catch {
    notify('No se pudo actualizar la bandeja. Pulsa Actualizar.')
  }
}
if (typeof window !== 'undefined' && window.setInterval) window.setInterval(updateTasks, 30000)

function briefDetails(study) {
  if (!study.scope) return ''
  return `<p class="brief"><b>Alcance y criterios</b> · ${esc(study.scope)}
    <small>${esc(study.jurisdiction)} · Para ${esc(study.recipient)} · Corte al ${day(study.date)}</small></p>`
}
function study() {
  const count = v.findings.filter((f) => f.checked).length
  const previous = s.versions[n - 2]
  const correction = v.reason || (v.state === 'draft' && previous?.reason)
  return `<div class="row between titleRow"><h1 class="studyTitle">${esc(s.title)}</h1>${tag(v.ready && v.state === 'draft' ? 'En coordinación' : states[v.state])}</div>
 <p class="question">${esc(s.question)}</p>
 ${correction ? `<div class="box"><b>Corrección solicitada</b> · ${esc(correction)}${v.state === 'returned' ? btn('revise', 'Crear versión ' + (n + 1) + ' para corregir', '', permission('author')) : ''}</div>` : ''}
 <nav>${['Fuentes', 'Investigación', 'Revisión', 'Informe', 'Historial'].map((t, i) => btn('tab:' + i, t, i === tab ? 'active' : '')).join('')}</nav>
 ${[sources, research, () => review(count), reportView, historyView][tab]()}`
}
function validity(source) {
  return source.validity
    ? `<p class="validity">Vigencia y reformas · ${esc(source.validity)}</p>`
    : '<span class="warning">Vigencia al corte sin documentar</span>'
}
function sources() {
  const add = btn('source', '＋ Añadir fuente', '', permission('author', 'draft'))
  return `<div class="row between"><h2>Fuentes del estudio</h2>${v.state === 'draft' ? add : ''}</div>
 ${briefDetails(s)}
 ${s.sources.map((x) => `<article><div class="row between"><h3>${esc(x.title)}</h3>${anchor(x.url, 'Abrir original')}</div>${esc(x.edition)} · ${x.reserved ? 'Reservada · Excluida de la consulta y las citas' : validity(x)}</article>`).join('') || '<p class="empty">Aún no se han registrado fuentes.</p>'}
 ${admitted().length ? sec('tab:1', 'Continuar a investigación →') : ''}`
}

const admitted = () => s.sources.filter((x) => !x.reserved)
const prompt = () =>
  `Pregunta: ${s.question}${s.scope ? '\nAlcance y criterios: ' + s.scope + '\nJurisdicción: ' + s.jurisdiction : ''}\nFecha de corte: ${day(s.date)}\nUsa solo los documentos seleccionados:\n${admitted()
    .map((x) => x.title + ' · ' + x.edition + ' ' + x.url)
    .join(
      '\n',
    )}\nPara cada fuente, indica artículo o página, pasaje literal y qué permite concluir. Distingue inferencias. Señala contradicciones y evidencia insuficiente. No inventes referencias.`
function markdown(text) {
  const md = window.markdownit({ html: false, breaks: true }).disable('image')
  md.validateLink = (url) => /^https:\/\//i.test(url)
  md.renderer.rules.link_open = (tokens, i, options, env, self) => {
    tokens[i].attrSet('target', '_blank')
    tokens[i].attrSet('rel', 'noopener noreferrer')
    return self.renderToken(tokens, i, options)
  }
  return md.render(text)
}
function evidence(f) {
  const citations = [f, ...(f.citations || [])]
  return citations
    .map(
      (c, i) =>
        `<blockquote>${esc(c.passage)}</blockquote>${anchor(src(c).url, src(c).title)} · ${esc(src(c).edition)} · ${esc(c.locator)}${citations[i + 1]?.source === c.source ? '' : validity(src(c))}`,
    )
    .join('')
}
function finding(f, i, controls = '', version = n - 1) {
  return `<article><div class="row between"><span class="eyebrow">Hallazgo ${i + 1}</span>${tag(f.checked ? 'Texto cotejado' : 'Sin cotejar')}</div><h3>${esc(f.claim)}</h3>${evidence(f)}
 ${f.objection ? `<p class="box">Observación · ${esc(f.objection)}</p>` : ''}
 <div class="findingActions">${sec('answer:' + version + ':' + i, 'Ver respuesta de Harvey')}${controls}</div></article>`
}
function research() {
  const why = permission('author', 'draft') || (!admitted().length ? 'Añade una fuente admitida.' : '')
  const steps = `<div class="steps">
 <div><b>1. Prepara la consulta</b>${sec('copy', 'Copiar consulta', !admitted().length ? 'Faltan fuentes admitidas.' : '')}</div>
 <div><b>2. Selecciona los originales</b>${sec('harvey', 'Abrir Harvey ↗')}</div>
 <div><b>3. Pega la respuesta</b>${btn('finding', 'Registrar hallazgo', '', why)}</div></div>
 ${sec('prompt', 'Ver consulta y fuentes (' + admitted().length + ')')}`
  return `${v.state === 'draft' ? steps : ''}
 <div class="row between"><h2>Hallazgos (${v.findings.length})</h2>${sec('tab:2', 'Ver sección de revisión →')}</div>
 ${v.findings.map((f, i) => finding(f, i, v.state === 'draft' ? sec('finding:' + i, 'Editar hallazgo', why) : '')).join('')}`
}

function changes() {
  const old = s.versions[n - 2]
  if (!old?.reason) return ''
  const changed = v.findings.flatMap((f, i) => {
    const prior = old.findings.find((x) => x.id === f.id)
    if (!prior) return ['Hallazgo ' + (i + 1) + ' añadido']
    const fields = ['claim', 'passage', 'locator', 'source', 'citations', 'response', 'prompt']
    return fields.some((k) => JSON.stringify(prior[k]) !== JSON.stringify(f[k]))
      ? ['Hallazgo ' + (i + 1) + ' modificado']
      : []
  })
  return `<div class="correction"><b>Observación de la versión ${n - 1}</b> · ${esc(old.reason)}<small>${changed.join(' · ') || 'Sin cambios en los hallazgos'} · ${sec('compare', 'Comparar versiones')}</small></div>`
}
function review(count) {
  const why = v.assignmentConflict
    ? 'Coordinación debe confirmar el revisor.'
    : permission('reviewer', 'review')
  const submit = btn(
    'submit',
    'Solicitar revisión',
    '',
    permission('coordinator', 'draft') || (!v.findings.length ? 'Faltan hallazgos.' : ''),
  )
  const missing = v.findings.filter((f) => [f, ...(f.citations || [])].some((c) => !src(c).validity)).length
  const decision =
    btn(
      'accept',
      'Aceptar conclusiones',
      '',
      why || (!count || count !== v.findings.length ? 'Coteja todos los hallazgos.' : ''),
    ) + sec('return', 'Devolver el estudio', why)
  const actions =
    v.state === 'draft'
      ? v.ready
        ? submit
        : btn(
            'ready',
            'Enviar a coordinación',
            '',
            permission('author', 'draft') || (!v.findings.length ? 'Registra un hallazgo.' : ''),
          )
      : v.state === 'review'
        ? why
          ? `<div class="blocked">${decision}<small>${esc(why)}</small></div>`
          : decision
        : sec('tab:3', 'Ver informe →')
  const manage = role === 'coordinator' && data.user.name === s.coordinator
  const support =
    !v.outbound && v.state === 'review' && manage ? sec('assign', 'Cambiar revisor o plazo') : ''
  const tracking = v.code ? trelloPanel(why, manage) : ''
  return `<div class="workspace"><section><h2>Hallazgos (${v.findings.length})</h2>${changes()}
 ${v.findings.map((f, i) => finding(f, i, !why ? `<div class="row between">${sec('check:' + i, f.checked ? 'Retirar cotejo' : 'Confirmar cotejo', why)}${sec('return:' + i, 'Objetar este hallazgo', why)}</div>` : '')).join('') || '<p>El investigador debe registrar un hallazgo para iniciar la revisión.</p>'}
 </section><aside><h3>Revisión · Versión ${n}</h3>
 ${v.due ? `<p>${v.assignmentConflict ? 'Asignación pendiente' : inboxLabel(v.reviewer)}<br>${v.decided ? 'Decisión del ' + date(v.decided) : 'Vence el ' + date(v.dueAt || v.due + 'T17:00:00-04:00')}</p>` : ''}
 ${tracking}
 <progress max="${v.findings.length || 1}" value="${count}"></progress>
 <small>${count} de ${v.findings.length} ${v.findings.length === 1 ? 'hallazgo cotejado' : 'hallazgos cotejados'}</small>
 ${missing ? `<p class="warning">Vigencia sin documentar · ${missing} ${missing === 1 ? 'hallazgo' : 'hallazgos'}</p>` : ''}
 ${support}${v.outbound ? '' : actions}</aside></div>`
}
function compareVersions() {
  const prior = s.versions[n - 2]
  const column = (f, num) =>
    `<section><h3>Versión ${num}</h3>${f ? `<strong>${esc(f.claim)}</strong>${evidence(f)}${sec('answer:' + (num - 1) + ':' + s.versions[num - 1].findings.indexOf(f), 'Ver respuesta de Harvey')}` : 'Hallazgo nuevo en la versión siguiente.'}</section>`
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Comparar versiones</h2>${sec('cancel', 'Cerrar')}</div>
 <p>Corrección solicitada · ${esc(prior.reason)}</p>
 ${v.findings
   .map(
     (f, i) =>
       `<div class="eyebrow">Hallazgo ${i + 1}</div><div class="comparison">${column(
         prior.findings.find((x) => x.id === f.id),
         n - 1,
       )}${column(f, n)}</div>`,
   )
   .join('')}`
  modal.showModal()
}

function elapsed(start, end) {
  if (!start || !end) return ''
  const seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000)
  return seconds < 1 ? 'menos de un segundo' : seconds + ' s'
}
function report() {
  return `<div class="report"><div class="eyebrow">NovaLex · EST-${s.id.slice(0, 8)} · Versión ${n}</div>
 <h2>${esc(s.title)}</h2><p>${esc(s.question)} · Corte al ${esc(day(s.date))}</p>
 ${briefDetails(s)}
 ${v.method ? `<p><b>Método</b> · ${esc(v.method)}<br><b>Limitaciones</b> · ${esc(v.limits)}</p>` : ''}
 ${v.findings.map((f, j) => `<article><h3>${j + 1}. ${esc(f.claim)}</h3>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p></article>`).join('') || '<p>Sin hallazgos registrados.</p>'}
 <h3>Decisiones</h3><p>Encargo registrado por ${esc(s.log[0].name)} · ${date(s.log[0].at)}</p>
 ${data.user.local || directory?.mode === 'shared' ? '<p>Simulación con perfiles de prueba. Los perfiles son ficticios.</p>' : '<p>Las decisiones identifican a los usuarios del estudio. Este registro no constituye una firma digital.</p>'}${s.versions.map((x, j) => `<p>Versión ${j + 1} · ${states[x.state]} ${esc(x.code)}<br>${x.coordinator ? 'Solicitud de ' + esc(x.coordinator) + ' · ' : ''}${x.reviewer ? 'Revisión de ' + esc(x.acceptedBy || x.reviewer) : ''} ${x.decided ? date(x.decided) : ''} ${esc(x.reason)}</p>`).join('')}
 ${v.by ? 'Emisión autorizada por ' + esc(v.by) + ' · ' + date(v.authorized) : 'Pendiente de autorización'}</div>`
}
function reportView() {
  const approved = v.state === 'authorized'
  const action = approved
    ? btn('print', 'Imprimir / Guardar PDF')
    : v.state === 'accepted'
      ? btn(
          'authorize',
          'Autorizar emisión',
          '',
          permission('approver') || (s.date > today() ? 'Espera a la fecha de corte.' : ''),
        )
      : sec('tab:2', 'Ver revisión →')
  return `<div class="workspace"><section><h2>Conclusiones</h2>
 ${
   v.findings
     .map(
       (f, i) => `<article><h3>${i + 1}. ${esc(f.claim)}</h3>
 ${sec('evidence:' + i, 'Ver fundamento y citas (' + (1 + (f.citations?.length || 0)) + ')')}</article>`,
     )
     .join('') || '<p>No hay conclusiones registradas.</p>'
 }
 ${briefDetails(s)}
 ${v.method ? `<h3>Método</h3><p>${esc(v.method)}</p><h3>Limitaciones</h3><p>${esc(v.limits)}</p>` : ''}
 </section><aside><h3>${approved ? 'Informe autorizado' : 'Vista previa'}</h3>
 ${approved ? `<p>${esc(v.by)} · ${date(v.authorized)}</p>` : v.acceptedBy ? `<p>Revisado por ${esc(v.acceptedBy)}</p>` : '<p>El informe requiere revisión y autorización.</p>'}
 ${action}${sec('tab:4', 'Consultar decisiones')}
 <small>${directory.mode === 'access' ? 'El registro no constituye una firma digital.' : 'Simulación con perfiles de prueba.'}</small></aside></div>`
}
function historyView() {
  return ` <h2>Historial de entregas</h2>${s.versions[0].sent ? `<p>Preparación inicial · ${elapsed(s.log[0].at, s.versions[0].sent)}</p>` : ''}
 <p>Estudio EST-${s.id.slice(0, 8)} · Corte al ${esc(day(s.date))}</p>
 ${s.versions.map((x, i) => `<article class="row between"><b>Versión ${i + 1} · ${states[x.state]}</b><div class="row">${x.card ? anchor(x.card, 'Abrir tarjeta de Trello') : ''}${sec('version:' + i, 'Ver versión ' + (i + 1))}</div></article>`).join('')}
 <h3>Actividad</h3>
 ${[...s.log]
   .reverse()
   .map(
     (x) =>
       `<div class="log"><small>${date(x.at)} · Versión ${x.n} · ${esc(x.name)}</small><b>${esc(x.label)}</b></div>`,
   )
   .join('')}`
}

const field = (key, label, val = '', type = 'text', extra = '') =>
  `<label>${label}${type === 'area' ? `<textarea required maxlength="30000" name="${key}">${esc(val)}</textarea>` : `<input required type="${type}" name="${key}" value="${esc(val)}" ${extra}>`}</label>`
function form(action, title, body, extra = {}) {
  modal.innerHTML = `<form><h2 id="dialogTitle">${esc(title)}</h2>${body}<p id="err" role="alert"></p><div class="row">${sec('cancel', 'Cancelar')}<button>${action === 'create' ? 'Asignar al investigador' : 'Confirmar'}</button></div></form>`
  modal.showModal()
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.target))
    if (action === 'finding') {
      fields.citations = [...modal.querySelectorAll('fieldset')]
        .slice(1)
        .map((el) =>
          Object.fromEntries(['source', 'locator', 'passage'].map((k) => [k, fields[k + el.dataset.index]])),
        )
    }
    run(() => mutate(action, { ...fields, ...extra }))
  }
}
function citation(f = {}, i = '') {
  return `<fieldset data-index="${i}"><legend>${i ? 'Cita adicional' : 'Cita principal'}</legend>
 ${admitted()
   .map(
     (x) =>
       `<div class="source"><label><input type="radio" required name="source${i}" value="${x.id}" ${x.id === f.source || (!f.source && admitted().length === 1) ? 'checked' : ''}>${esc(x.title)} · ${esc(x.edition)}</label>${anchor(x.url, 'Abrir original')}</div>`,
   )
   .join('')}
 ${field('locator' + i, 'Artículo, numeral o página', f.locator)}${field('passage' + i, 'Pasaje literal', f.passage, 'area')}${i ? sec('removeCitation', 'Retirar cita') : ''}</fieldset>`
}
function peopleField(key, title, current) {
  const choices = data.people.filter((p) => p.role === key)
  return `<fieldset><legend>${title}</legend>${choices
    .map((p) => {
      const disabled = key === 'reviewer' && data.live && !p.linked
      return `<label><input type="radio" name="${key}" value="${esc(p.name)}" required ${current === p.name || choices.length === 1 ? 'checked' : ''} ${disabled ? 'disabled' : ''}> ${esc(key === 'reviewer' ? inboxLabel(p.name) : p.name)}${disabled ? ' · Sin vínculo con Trello' : ''}</label>`
    })
    .join('')}</fieldset>`
}
function assignmentField(key, title) {
  const options = data.people.filter((p) => p.role === key)
  if (options.length === 1) return ''
  if (!options.length) return `<p class="warning">Falta configurar el perfil ${title}.</p>`
  return peopleField(key, title)
}
function showForm(a, i) {
  const ex = a === 'example'
  if (a === 'create' || ex)
    return form(
      'create',
      'Nuevo estudio',
      field('title', 'Título', ex ? 'Otorgamiento de actos a distancia' : '') +
        field(
          'question',
          'Pregunta de investigación',
          ex ? '¿Qué actos pueden otorgarse a distancia ante una notaría venezolana?' : '',
          'area',
        ) +
        field(
          'scope',
          'Alcance y criterios de investigación',
          ex ? 'Examinar los requisitos del otorgamiento a distancia en fuentes oficiales vigentes.' : '',
          'area',
        ) +
        '<div class="briefFields">' +
        field('recipient', 'Destinatario', ex ? 'Comisión de Derecho Civil' : '') +
        field('jurisdiction', 'Jurisdicción', ex ? 'Venezuela' : '') +
        field('date', 'Fecha de corte', today(), 'date', 'max="' + today() + '"') +
        '</div>' +
        assignmentField('author', 'Investigador') +
        assignmentField('approver', 'Responsable de emisión'),
    )
  if (a === 'source')
    return form(
      a,
      'Añadir fuente',
      '<p>Identifica la norma, el emisor, el número y la fecha de la Gaceta Oficial. Comprueba su vigencia antes de citarla.</p>' +
        field('title', 'Documento y emisor') +
        field('edition', 'Número y fecha de Gaceta Oficial o edición de la fuente') +
        '<label>Vigencia y reformas consideradas (opcional)<textarea name="validity" maxlength="30000" placeholder="Indica qué publicación consultaste y qué reformas aplicaban a la fecha de corte."></textarea></label>' +
        field('url', 'Enlace HTTPS', '', 'url') +
        '<label><input type="checkbox" name="reserved"> Reservada · excluir de la consulta</label>',
    )
  if (a === 'finding') {
    const f = v.findings[i] || {}
    return form(
      a,
      'Hallazgo documental',
      field('prompt', 'Consulta que usaste en Harvey', f.prompt || prompt(), 'area') +
        field('response', 'Pega la respuesta original de Harvey (Markdown)', f.response, 'area') +
        '<div class="markdown" id="preview">' +
        (f.response ? markdown(f.response) : 'Aquí verás la respuesta con formato.') +
        '</div>' +
        field('claim', 'Tu conclusión jurídica', f.claim, 'area') +
        '<div id="citations">' +
        citation(f) +
        (f.citations || []).map((c, j) => citation(c, j + 1)).join('') +
        '</div>' +
        sec('addCitation', '＋ Añadir otra cita'),
      { finding: f.id },
    )
  }
  if (a === 'ready')
    return form(
      'ready',
      'Enviar a coordinación',
      '<p>Coordinación recibirá la versión ' +
        n +
        '. El contenido quedará cerrado para edición hasta que se soliciten correcciones.</p>',
    )
  if (a === 'assign')
    return form(
      'assign',
      'Responsable y plazo',
      peopleField('reviewer', 'Revisor', v.reviewer) +
        field('due', 'Vencimiento a las 17:00 de Caracas', v.due, 'date') +
        '<p>Si cambias el revisor, deberá cotejar de nuevo las citas.</p>',
    )
  if (a === 'submit')
    return form(
      a,
      'Solicitar revisión',
      peopleField('reviewer', 'Revisor') +
        field('due', 'Vencimiento a las 17:00 de Caracas', '', 'date') +
        field('method', 'Método de investigación') +
        field('limits', 'Limitaciones') +
        '<p>El investigador solo podrá corregir el texto si el revisor solicita cambios.</p>' +
        trelloPanel(),
    )
  if (a === 'link')
    return form(a, 'Vincular tarjeta', field('card', 'URL de la tarjeta de Trello', '', 'url'))
  if (a === 'return')
    return form(
      a,
      i === undefined ? 'Devolver el estudio' : 'Devolver por objeción al hallazgo ' + (+i + 1),
      '<p>El estudio volverá al investigador para que prepare una nueva versión.</p>' +
        field('reason', 'Motivo y corrección solicitada', '', 'area'),
      { finding: v.findings[i]?.id },
    )
  if (a === 'accept')
    return form(
      a,
      'Aceptar conclusiones',
      '<label><input type="checkbox" required> He evaluado las conclusiones y confirmo que las citas las respaldan.</label>',
      { supported: true },
    )
  if (a === 'authorize')
    return form(
      a,
      'Autorizar emisión',
      '<p>Confirmo la emisión del informe «' + esc(s.title) + '», versión ' + n + '.</p>',
    )
}

async function run(fn) {
  if (busy) return
  busy = true
  try {
    await fn()
  } catch (e) {
    if (modal.open) $('#err').textContent = e.message
    else notify(e.message)
  } finally {
    busy = false
  }
}
async function mutate(action, fields = {}) {
  const x = await call({ id: s?.id, rev: s?.rev, action, ...fields })
  modal.close()
  s = x
  data.studies = [s, ...data.studies.filter((z) => z.id !== x.id)]
  if (action === 'create') {
    navigate(s.id)
    notify('El investigador ya tiene el encargo en «Mis tareas».')
    return
  }
  if (action === 'ready') tab = 2
  if (action === 'revise') tab = 1
  if (action === 'authorize' || action === 'accept') tab = 3
  render()
  const error = x.versions.at(-1).syncError
  if (error) notify(error)
  else {
    const saved = $('.saved')
    saved.textContent = 'Cambios guardados'
    setTimeout(() => (saved.textContent = ''), 3500)
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Texto copiado')
  } catch {
    form('copyText', 'Selecciona y copia el texto', field('copy', 'Contenido', text, 'area'))
    modal.querySelector('textarea').select()
    modal.querySelector('button:not([type])').remove()
  }
}
document.oninput = (e) => {
  if (e.target.name === 'response') $('#preview').innerHTML = markdown(e.target.value)
}
document.onclick = (e) => {
  const el = e.target.closest('[data-k]'),
    k = el?.dataset.k
  if (!k || el.disabled || busy) return
  const [a, i] = k.split(':')
  if (a === 'cancel') {
    modal.close()
    modal.replaceChildren()
    return
  }
  if (a === 'panel') {
    compact = !compact
    render()
    $('[data-k="panel"]').focus()
    return
  }
  if (a === 'search') return searchStudies()
  if (a === 'recent') return navigate(i)
  if (a === 'studies') return navigate('studies')
  if (a === 'answer') return showAnswer(s.versions[Number(i)].findings[Number(k.split(':')[2])])
  if (a === 'evidence') return showEvidence(v.findings[i])
  if (a === 'version') return showVersion(i)
  if (a === 'prompt')
    return readPanel(
      'Consulta y fuentes',
      `<p>NovaLex no envía documentos a Harvey.</p><pre>${esc(prompt())}</pre>`,
    )
  if (a === 'user') {
    if (!data) compact = false
    return run(() => enter(directory.profiles[i]))
  }
  if (a === 'switch') {
    clearTimeout(timer)
    $('#notice').textContent = ''
    data = s = v = profile = role = undefined
    screen = 'profiles'
    modal.replaceChildren()
    render()
    window.scrollTo(0, 0)
    return
  }
  if (a === 'home') return navigate()
  if (a === 'reload') return run(enter)
  if (a === 'board') return run(openBoard)
  if (a === 'boardStudy') {
    modal.close()
    navigate(i)
    tab = 2
    return render()
  }
  if (a === 'filter') {
    taskFilter = i
    return render()
  }
  if (a === 'task') {
    navigate(i)
    tab = Number(k.split(':')[2])
    return render()
  }
  if (a === 'open') {
    modal.close()
    return navigate(i)
  }
  if (a === 'tab') {
    tab = +i
    render()
    $('nav').scrollIntoView({ block: 'nearest' })
    return
  }
  if (a === 'start')
    return run(async () => {
      await call({ action: 'start', id: s.id, rev: s.rev })
      notify('Revisión iniciada. Esperando confirmación de Trello.')
      setTimeout(updateTasks, 2500)
    })
  if (a === 'compare') return compareVersions()
  if (a === 'copy') return copy(prompt())
  if (a === 'harvey')
    return window.open('https://app.harvey.ai', '_blank', 'noopener,noreferrer,popup,width=870,height=850')
  if (a === 'card') {
    const card = reviewCard(s, v, location.protocol === 'file:' ? '' : location.origin)
    return copy(card.name + '\n\n' + card.desc)
  }
  if (a === 'addCitation')
    return $('#citations').insertAdjacentHTML('beforeend', citation({}, crypto.randomUUID()))
  if (a === 'removeCitation') return el.closest('fieldset').remove()
  if (a === 'check') return run(() => mutate(a, { finding: v.findings[i].id }))
  if (a === 'print' && v.state === 'authorized') {
    document.body.insertAdjacentHTML('beforeend', report())
    try {
      window.print()
    } finally {
      $('body > .report').remove()
    }
    return
  }
  if (['revise', 'refresh', 'retry'].includes(a)) return run(() => mutate(a))
  showForm(a, i)
}
if (typeof window !== 'undefined')
  window.onpopstate = () => {
    if (data) route()
  }
load().catch((e) => (root.textContent = e.message))
