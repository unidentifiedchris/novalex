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
