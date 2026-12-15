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
const roles = { author: 'Investigador', coordinator: 'Coordinador', reviewer: 'Revisor', approver: 'Responsable' }
const duties = {
  author: 'Registra fuentes, hallazgos y correcciones.',
  coordinator: 'Asigna la revisión y coordina el seguimiento.',
  reviewer: 'Coteja las citas y evalúa las conclusiones.',
  approver: 'Revisa el informe y autoriza su emisión.',
}
function restricted(label, controls) {
  return `<details class="restricted"><summary>${esc(label)}</summary><div class="row">${controls}</div></details>`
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
function permission(who, state) {
  if (role === who && s) {
    const assigned = who === 'reviewer' ? v?.reviewer : s[who]
    if (assigned && data.user.name !== assigned) return 'Asignado a ' + assigned + '.'
    if (who === 'author' && state === 'draft' && v?.ready) return 'Enviado a coordinación.'
  }
  return role !== who
    ? 'Solo para el perfil ' + roles[who] + '.'
    : state && v.state !== state
      ? 'Disponible en «' + states[state] + '».'
      : ''
}
const brand =
  '<div class="brand"><strong>NovaLex</strong><span>Sistema Legal Tech de Investigación Jurídica</span></div>'
async function call(body) {
  const options = {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Role': role,
      'X-User': profile.id,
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
