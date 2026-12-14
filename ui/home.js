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
