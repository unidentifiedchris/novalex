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
