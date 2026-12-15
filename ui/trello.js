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
