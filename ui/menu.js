function profiles() {
  const notes = {
    shared: 'Elige tu perfil de prueba. Los revisores se vinculan a miembros del tablero privado.',
    local: 'Simulación en este equipo. Usa únicamente datos públicos de prueba.',
    offline: 'Simulación en este navegador. Solo se guardan datos en este dispositivo.',
    access: 'Tu cuenta determina las funciones disponibles.',
  }
  return `<section class="intro"><h1>¿Qué función vas a desempeñar?</h1><p>${notes[directory.mode]}</p></section>
 <div class="profiles ${directory.profiles.length > 4 ? 'team' : ''}">${directory.profiles.map(({ name, role }, i) => `<button class="person" data-k="user:${i}"><strong>${roles[role]}</strong>${name !== roles[role] ? `<span class="profileName">${esc(name)}</span>` : ''}<span>${duties[role]}</span><b>Entrar como ${roles[role].toLowerCase()} →</b></button>`).join('')}</div>`
}
function studyRow(x) {
  const current = x.versions.at(-1)
  return `<button class="studyRow" data-k="open:${x.id}"><span><strong>${esc(x.title)}</strong><small>EST-${x.id.slice(0, 8)} · Corte al ${esc(day(x.date))} · Versión ${x.versions.length}</small></span>${current.state === 'review' && current.due ? `<span>Vence el ${esc(day(current.due))}</span>` : ''}${tag(current.ready && current.state === 'draft' ? 'En coordinación' : states[current.state])}<b>→</b></button>`
}
function menu() {
  return `<div class="row between"><h1>Mis tareas</h1>${sec('reload', 'Actualizar')}</div>${taskList()}`
}
function studiesView() {
  return `<section id="studies"><div class="row between"><h1>Estudios del colegio</h1>${sec('reload', 'Actualizar')}</div>
 ${data.studies.map(studyRow).join('') || '<p class="empty">Aún no hay estudios registrados.</p>'}</section>`
}
