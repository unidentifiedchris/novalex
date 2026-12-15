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
    current?.state === 'review' ||
    (current?.ready && current?.state === 'draft') ||
    (role === 'coordinator' && current?.state === 'draft')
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
