function profiles() {
  const notes = {
    shared: 'Perfiles de demostración con nombres ficticios. El equipo comparte los estudios.',
    local: 'Simulación en este equipo. Usa únicamente datos públicos de prueba.',
    offline: 'Simulación en este navegador. Solo se guardan datos en este dispositivo.',
    access: 'Tu cuenta determina las funciones disponibles.',
  }
  return `<section class="intro"><h1>¿Qué función vas a desempeñar?</h1><p>${notes[directory.mode]}</p></section>
 <div class="profiles">${directory.profiles.map(({ name, role }, i) => `<button class="person" data-k="user:${i}"><strong>${roles[role]}</strong>${name !== roles[role] ? `<span class="profileName">${esc(name)}</span>` : ''}<span>${duties[role]}</span><b>Entrar como ${roles[role].toLowerCase()} →</b></button>`).join('')}</div>`
}
function needsAction(current, user) {
  switch (user.role) {
    case 'author':
      return current.state === 'draft' || current.state === 'returned'
    case 'coordinator':
      return (
        (current.state === 'draft' && current.findings.length > 0) || (current.state === 'review' && !current.card)
      )
    case 'reviewer':
      return current.state === 'review' && current.reviewer === user.name
    case 'approver':
      return current.state === 'accepted'
  }
}
function studyRow(x) {
  const current = x.versions.at(-1)
  return `<button class="studyRow" data-k="open:${x.id}"><span><strong>${esc(x.title)}</strong><small>EST-${x.id.slice(0, 8)} · Corte al ${esc(day(x.date))} · Versión ${x.versions.length}</small></span>${current.state === 'review' && current.due ? `<span>Vence el ${esc(day(current.due))}</span>` : ''}${tag(states[current.state])}<b>→</b></button>`
}
function menu() {
  const headings = {
    author: 'En preparación o corrección',
    coordinator: 'Pendientes de coordinación',
    reviewer: 'Pendientes de mi revisión',
    approver: 'Pendientes de mi autorización',
  }
  const pending = [],
    others = []
  for (const x of data.studies) (needsAction(x.versions.at(-1), data.user) ? pending : others).push(x)
  const create =
    btn('create', '＋ Nuevo estudio', '', permission('author')) +
    sec('example', 'Abrir ejemplo', permission('author'))
  return `<div class="row between"><h1>Estudios jurídicos</h1><div class="row">${role === 'author' ? create : ''}${sec('reload', 'Actualizar')}</div></div>
 <h2>${headings[role]} (${pending.length})</h2>${pending.map(studyRow).join('') || '<p class="empty">Estás al día. No hay estudios pendientes para tu perfil.</p>'}
 ${others.length ? `<h2>Otros estudios del colegio (${others.length})</h2>${others.map(studyRow).join('')}` : ''}
 ${role !== 'author' ? restricted('Creación de estudios · Investigador', create) : ''}`
}
