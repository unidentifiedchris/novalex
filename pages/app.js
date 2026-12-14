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
  key = '',
  screen = 'profiles'
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const roles = { author: 'Investigador', coordinator: 'Coordinador', reviewer: 'Revisor', approver: 'Responsable' }
const duties = {
  author: 'Formula la pregunta, incorpora fuentes y corrige los hallazgos.',
  coordinator: 'Envía el estudio a revisión y da seguimiento a la tarjeta de Trello.',
  reviewer: 'Coteja las citas, evalúa las conclusiones y solicita cambios o acepta el estudio.',
  approver: 'Examina el informe revisado y autoriza su emisión.',
}
const states = {
  draft: 'En preparación',
  review: 'En revisión',
  returned: 'Requiere correcciones',
  accepted: 'Pendiente de autorización',
  authorized: 'Emisión autorizada',
}
const date = (x) =>
  new Date(x).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Caracas' })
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
const permission = (who, state) =>
  role !== who
    ? 'Solo para el perfil ' + roles[who] + '.'
    : state && v.state !== state
      ? 'Disponible en «' + states[state] + '».'
      : ''
const brand =
  '<div class="brand"><strong>NovaLex</strong><span>Sistema Legal Tech de Investigación Jurídica</span></div>'
async function call(body) {
  const options = {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Role': role,
      'X-User': profile.id,
      'X-Profile-Key': encodeURIComponent(key),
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

function profiles() {
  const notes = {
    shared: 'Elige tu nombre e introduce tu clave personal. El equipo comparte los estudios del colegio.',
    local:
      'Simulación en este equipo. Los estudios se guardan en el servidor local. Usa solo datos públicos de prueba.',
    offline:
      'Simulación en este navegador. Los estudios se guardan aquí y no se comparten con otros equipos. Usa solo datos públicos de prueba.',
    access: 'Tu cuenta determina las funciones disponibles.',
  }
  return `<section class="intro"><div class="eyebrow">Acceso al espacio de trabajo</div><h1>¿Quién va a trabajar?</h1><p>${notes[directory.mode]}</p></section>
 <div class="profiles">${directory.profiles.map(({ name, role }, i) => `<button class="person" data-k="user:${i}"><span class="monogram">${esc(name.slice(0, 1))}</span><strong>${esc(name)}</strong>${name !== roles[role] ? tag(roles[role]) : ''}<span>${duties[role]}</span><b>Entrar →</b></button>`).join('')}</div>`
}
function menu() {
  return `<section class="intro"><div class="eyebrow">Menú principal</div><h1>Estudios jurídicos</h1><p>${duties[role]}</p>
 <div class="row">${btn('create', '＋ Nuevo estudio', '', permission('author'))}${sec('example', 'Abrir estudio de ejemplo', permission('author'))}${sec('reload', 'Actualizar lista')}</div></section>
 <h2>Estudios del colegio</h2>${data.studies.map((x) => `<button class="studyRow" data-k="open:${x.id}"><span><small>EST-${x.id.slice(0, 8)} · Corte al ${esc(day(x.date))}</small><strong>${esc(x.title)}</strong></span>${tag(states[x.versions.at(-1).state])}<b>→</b></button>`).join('') || '<p>Todavía no hay estudios. El investigador puede crear el primero.</p>'}`
}
function render() {
  v = s?.versions.at(-1)
  n = s?.versions.length
  root.innerHTML = `<header><div class="wrap">${brand}${data ? `<div class="row">${sec('home', 'Menú principal')}<span>${esc(data.user.name)}${data.user.name !== roles[role] ? ' · ' + roles[role] : ''}</span>${sec('switch', directory.mode === 'access' ? 'Volver al acceso' : 'Cambiar usuario')}</div>` : ''}</div></header>
 <main class="wrap">${screen === 'profiles' ? profiles() : screen === 'home' ? menu() : screen === 'missing' ? '<h1>Estudio no disponible</h1><p>Verifica el enlace o vuelve al menú principal.</p>' : study()}</main>`
}
function route() {
  const id = location.hash.slice(1)
  s = data.studies.find((x) => x.id === id)
  screen = !id ? 'home' : s ? 'study' : 'missing'
  tab =
    s?.versions.at(-1).state === 'review'
      ? 2
      : ['accepted', 'authorized'].includes(s?.versions.at(-1).state)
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
async function enter(password = '') {
  key = password
  data = await call()
  role = data.user.role
  modal.close()
  modal.replaceChildren()
  route()
}

function study() {
  const count = v.findings.filter((f) => f.checked).length
  const guide = {
    draft:
      n === 1
        ? 'El investigador prepara las fuentes y los hallazgos. El coordinador envía el estudio cuando esté listo.'
        : 'Corrige los hallazgos copiados de la versión anterior. El coordinador debe solicitar otra revisión.',
    review:
      'El contenido queda cerrado durante la revisión. El revisor puede aceptar el estudio o pedir correcciones.',
    returned:
      'El investigador puede crear una copia para corregirla. La entrega anterior se conserva en el historial.',
    accepted: 'El revisor aceptó las conclusiones. El responsable debe leer el informe y autorizar su emisión.',
    authorized: 'El informe está listo para imprimir o guardar como PDF.',
  }
  return `<div class="row between"><span class="eyebrow">EST-${s.id.slice(0, 8)} · Corte al ${esc(day(s.date))}</span>${tag(states[v.state])}</div>
 <h1>${esc(s.title)}</h1><p class="question">${esc(s.question)}</p>
 <div class="box"><strong>${n === 1 ? 'Primera versión' : 'Versión ' + n + ' · Corrección de la versión ' + (n - 1)}</strong> · ${guide[v.state]}
 ${v.reason || (v.state === 'draft' && n > 1) ? `<p><b>Observación del revisor</b> · ${esc(v.reason || s.versions[n - 2].reason)}</p>` : ''}
 ${v.state === 'returned' ? btn('revise', 'Crear versión ' + (n + 1) + ' para corregir', '', permission('author')) : ''}</div>
 <nav>${['Fuentes', 'Investigación', 'Revisión', 'Informe e historial'].map((t, i) => btn('tab:' + i, t, i === tab ? 'active' : '')).join('')}</nav>
 ${[sources, research, () => review(count), historyView][tab]()}`
}
function sources() {
  return `<div class="row between"><h2>Fuentes del estudio</h2>${btn('source', '＋ Añadir fuente', '', permission('author', 'draft'))}</div>
 <p>El investigador verifica la vigencia a la fecha de corte. Las fuentes reservadas quedan fuera de la consulta y de las citas.</p>
 ${s.sources.map((x) => `<article>${tag(x.reserved ? 'Reservada' : 'Admitida')}<h3>${esc(x.title)}</h3>${esc(x.edition)} · ${anchor(x.url, 'Abrir original')}<p>Vigencia y reformas · ${esc(x.validity || 'Sin constancia registrada')}</p></article>`).join('') || '<p>Aún no se han registrado documentos.</p>'}${sec('tab:1', 'Continuar a investigación →')}`
}

const admitted = () => s.sources.filter((x) => !x.reserved)
const prompt = () =>
  `Pregunta: ${s.question}\nFecha de corte: ${s.date}\nUsa solo los documentos seleccionados:\n${admitted()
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
  return [f, ...(f.citations || [])]
    .map(
      (c) =>
        `<blockquote>${esc(c.passage)}</blockquote>${anchor(src(c).url, src(c).title)} · ${esc(src(c).edition)} · ${esc(c.locator)}<small>Vigencia y reformas · ${esc(src(c).validity || 'Sin constancia registrada')}</small>`,
    )
    .join('')
}
function finding(f, i, controls = '') {
  return `<article><div class="row between"><span class="eyebrow">Hallazgo ${i + 1}</span>${tag(f.checked ? 'Citas cotejadas' : 'Sin cotejar')}</div><h3>${esc(f.claim)}</h3>${evidence(f)}
 ${f.objection ? `<p class="box">Observación · ${esc(f.objection)}</p>` : ''}
 <details><summary>Consulta y respuesta de Harvey</summary><pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div></details>${controls}</article>`
}
function research() {
  const why =
    permission('author', 'draft') || (!admitted().length ? 'Añade una fuente admitida para continuar.' : '')
  return `<h2>Investigación con Harvey</h2>
 <p>Copia la consulta, abre Harvey y selecciona los originales. Pega la respuesta al registrar el hallazgo. NovaLex no envía los documentos.</p>
 <div class="box"><strong>Consulta preparada</strong><pre>${esc(prompt())}</pre>
 <div class="row">${btn('copy', 'Copiar consulta', '', !admitted().length ? 'Faltan fuentes admitidas.' : '')}${sec('harvey', 'Abrir Harvey en otra ventana ↗')}</div></div>
 <div class="row between">${btn('finding', '＋ Registrar hallazgo', '', why)}${sec('tab:2', 'Ir a revisión →')}</div>
 ${v.findings.map((f, i) => finding(f, i, sec('finding:' + i, 'Editar hallazgo', why))).join('')}`
}

function trelloPanel() {
  if (!v.code)
    return `<p>${data.live ? 'Al solicitar la revisión se creará una tarjeta en Trello con el código, el plazo y un enlace al estudio.' : 'Después de solicitar la revisión, crea una tarjeta en Trello y vincúlala aquí.'}</p>`
  const why = permission('coordinator', 'review')
  const note = v.card
    ? 'La lista de Trello indica el avance de la tarea. La decisión se registra aquí.'
    : v.syncError || v.sync === 'Pendiente de confirmación'
      ? 'Busca el código en Trello antes de crear otra tarjeta para evitar duplicados.'
      : 'Busca el código en Trello. Si no existe, crea la tarjeta con los datos de abajo y pega su enlace aquí.'
  return `<div class="box"><h3>Seguimiento en Trello · ${esc(v.code)}</h3>
 <p>Revisor · ${esc(v.reviewer)} · Vence el ${esc(day(v.due))} a las 17:00</p>
 <strong>${esc(v.syncError || v.sync)}${v.synced ? ' · ' + date(v.synced) : ''}</strong><p>${note}</p>
 <div class="row">${v.card ? anchor(v.card, 'Abrir tarjeta') + sec('refresh', 'Actualizar estado', v.state !== 'review' ? 'Revisión cerrada.' : !data.live ? 'Consulta la lista directamente en Trello.' : '') : anchor('https://trello.com', 'Abrir Trello') + sec('card', 'Copiar datos de tarjeta', why) + sec('link', 'Vincular tarjeta', why)}</div></div>`
}
function review(count) {
  const why =
    permission('reviewer', 'review') || (data.user.name !== v.reviewer ? 'Asignado a ' + v.reviewer + '.' : '')
  return `<h2>Revisión del estudio</h2>${trelloPanel()}
 ${btn('submit', 'Solicitar revisión', '', permission('coordinator', 'draft') || (!v.findings.length ? 'Registra al menos un hallazgo.' : ''))}
 <h3>Hallazgos cotejados · ${count} de ${v.findings.length}</h3>
 <p>Abre cada original y comprueba el texto y la ubicación de todas las citas del hallazgo. Después evalúa si justifican la conclusión.</p>
 ${v.findings.map((f, i) => finding(f, i, `<div class="row">${sec('check:' + i, f.checked ? 'Retirar cotejo' : 'Confirmar cotejo de citas', why)}${sec('return:' + i, 'Objetar este hallazgo', why)}</div>`)).join('')}
 <div class="row">${sec('return', 'Solicitar cambios', why)}${btn('accept', 'Aceptar conclusiones', '', why || (!count || count !== v.findings.length ? 'Coteja todos los hallazgos.' : ''))}${sec('tab:3', 'Ver informe →')}</div>`
}

function elapsed(start, end) {
  if (!start || !end) return ''
  const seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000)
  return seconds < 1 ? 'menos de un segundo' : seconds + ' s'
}
function report() {
  return `<div class="report"><div class="eyebrow">NovaLex · EST-${s.id.slice(0, 8)} · Versión ${n}</div>
 <h2>${esc(s.title)}</h2><p>${esc(s.question)} · Corte al ${esc(day(s.date))}</p>
 ${v.method ? `<p><b>Método</b> · ${esc(v.method)}<br><b>Limitaciones</b> · ${esc(v.limits)}</p>` : ''}
 ${v.findings.map((f, j) => `<article><h3>${j + 1}. ${esc(f.claim)}</h3>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p></article>`).join('') || '<p>Sin hallazgos registrados.</p>'}
 <h3>Decisiones</h3><p>Estudio abierto por ${esc(s.log[0].name)} · ${date(s.log[0].at)}</p>
 ${data.user.local ? '<p>Simulación con perfiles de prueba. Los cargos no identifican a personas reales.</p>' : '<p>Las decisiones identifican a los usuarios del estudio. Este registro no constituye una firma digital.</p>'}${s.versions.map((x, j) => `<p>Versión ${j + 1} · ${states[x.state]} ${esc(x.code)}<br>${x.coordinator ? 'Solicitud de ' + esc(x.coordinator) + ' · ' : ''}${x.reviewer ? 'Revisión de ' + esc(x.acceptedBy || x.reviewer) : ''} ${x.decided ? date(x.decided) : ''} ${esc(x.reason)}</p>`).join('')}
 ${v.by ? 'Emisión autorizada por ' + esc(v.by) + ' · ' + date(v.authorized) : 'Pendiente de autorización'}</div>`
}
function historyView() {
  return `<h2>${v.state === 'authorized' ? 'Informe autorizado' : 'Vista previa del informe'}</h2>${report()}
 <div class="row">${btn('authorize', 'Autorizar emisión', '', permission('approver', 'accepted') || (s.date > today() ? 'Espera a la fecha de corte.' : ''))}${sec('print', 'Imprimir / Guardar PDF', v.state === 'authorized' ? '' : 'Requiere autorización del responsable.')}</div>
 <h2>Historial de entregas</h2>${s.versions[0].sent ? `<p>Preparación inicial · ${elapsed(s.log[0].at, s.versions[0].sent)}</p>` : ''}
 ${s.versions.map((x, i) => `<details><summary>Versión ${i + 1} · ${states[x.state]}</summary>${x.decided ? `<p>Tiempo de revisión · ${elapsed(x.sent, x.decided)}</p>` : ''}<p>${esc(x.reason || x.method)}</p>${x.card ? anchor(x.card, x.code) : ''}${x.findings.map((f, j) => finding(f, j)).join('')}</details>`).join('')}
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
  modal.innerHTML = `<form><h2 id="dialogTitle">${esc(title)}</h2>${body}<p id="err" role="alert"></p><div class="row">${sec('cancel', 'Cancelar')}<button>Confirmar</button></div></form>`
  modal.showModal()
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.target))
    if (action === 'login') return run(() => enter(fields.password))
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
        field('date', 'Fecha de corte en Caracas', today(), 'date', 'max="' + today() + '"'),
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
  if (a === 'submit')
    return form(
      a,
      'Solicitar revisión',
      field('due', 'Vencimiento', '', 'date') +
        field('method', 'Método de investigación') +
        field('limits', 'Limitaciones') +
        '<p>El investigador solo podrá corregir el texto si el revisor solicita cambios.</p>' +
        trelloPanel(),
    )
  if (a === 'link') return form(a, 'Vincular tarjeta', field('card', 'URL de la tarjeta de Trello', '', 'url'))
  if (a === 'return')
    return form(
      a,
      i === undefined ? 'Solicitar cambios' : 'Objeción al hallazgo ' + (+i + 1),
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
  if (action === 'create') return navigate(s.id)
  if (action === 'revise') tab = 1
  if (action === 'authorize' || action === 'accept') tab = 3
  render()
  notify('Cambios guardados')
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
  if (a === 'user') {
    key = ''
    profile = directory.profiles[i]
    role = profile.role
    if (directory.mode === 'shared')
      return form('login', profile.name, field('password', 'Clave personal', '', 'password'))
    return run(() => enter())
  }
  if (a === 'switch') {
    key = ''
    data = s = v = profile = role = undefined
    screen = 'profiles'
    modal.replaceChildren()
    render()
    window.scrollTo(0, 0)
    return
  }
  if (a === 'home') return navigate()
  if (a === 'reload') return run(() => enter(key))
  if (a === 'open') return navigate(i)
  if (a === 'tab') {
    tab = +i
    render()
    $('nav').scrollIntoView({ block: 'nearest' })
    return
  }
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
  if (['revise', 'refresh'].includes(a)) return run(() => mutate(a))
  showForm(a, i)
}
if (typeof window !== 'undefined')
  window.onpopstate = () => {
    if (data) route()
  }
load().catch((e) => (root.textContent = e.message))
