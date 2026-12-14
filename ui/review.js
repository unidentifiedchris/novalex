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
