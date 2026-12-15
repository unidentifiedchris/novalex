function trelloPanel() {
  if (!v.code)
    return `<p>${data.live ? 'Al solicitar la revisión se creará una tarjeta en Trello con el código, el plazo y un enlace al estudio.' : 'Después de solicitar la revisión, crea una tarjeta en Trello y vincúlala aquí.'}</p>`
  const why = permission('coordinator', 'review')
  const note = v.card
    ? 'La lista de Trello indica el avance de la tarea. La decisión se registra aquí.'
    : v.syncError || v.sync === 'Pendiente de confirmación'
      ? 'Reintenta la sincronización. NovaLex buscará el código antes de crear una tarjeta.'
      : 'Busca el código en Trello. Si no existe, crea la tarjeta con los datos de abajo y pega su enlace aquí.'
  return `<div class="box"><h3>Seguimiento en Trello · ${esc(v.code)}</h3>
 <p>Asignado a ${esc(v.reviewer)}</p>
 <strong>${esc(v.syncError || v.sync)}${v.synced ? ' · ' + date(v.synced) : ''}</strong><p>${v.card || role === 'coordinator' ? note : 'El coordinador vincula la tarjeta de esta revisión.'}</p>
 <div class="row">${v.card ? sec('refresh', 'Actualizar estado', v.state !== 'review' ? 'Revisión cerrada.' : !data.live ? 'Consulta la lista directamente en Trello.' : '') : anchor('https://trello.com', 'Abrir Trello') + sec('card', 'Copiar datos de tarjeta', why) + sec('link', 'Vincular tarjeta', why)}</div></div>`
}
function changes() {
  const old = s.versions[n - 2]
  if (!old?.reason) return ''
  const changed = v.findings.flatMap((f, i) => {
    const prior = old.findings.find((x) => x.id === f.id)
    if (!prior) return ['Hallazgo ' + (i + 1) + ' añadido']
    const fields = ['claim', 'passage', 'locator', 'source', 'citations', 'response', 'prompt']
    return fields.some((k) => JSON.stringify(prior[k]) !== JSON.stringify(f[k]))
      ? ['Hallazgo ' + (i + 1) + ' modificado']
      : []
  })
  return `<div class="correction"><b>Observación de la versión ${n - 1}</b> · ${esc(old.reason)}<small>${changed.join(' · ') || 'Sin cambios en los hallazgos'} · ${sec('compare', 'Comparar versiones')}</small></div>`
}
function review(count) {
  const why = v.assignmentConflict
    ? 'Coordinación debe confirmar el revisor.'
    : permission('reviewer', 'review') || (data.user.name !== v.reviewer ? 'Asignado a ' + v.reviewer + '.' : '')
  const submit = btn(
    'submit',
    'Solicitar revisión',
    '',
    permission('coordinator', 'draft') || (!v.findings.length ? 'Faltan hallazgos.' : ''),
  )
  const missing = v.findings.filter((f) => [f, ...(f.citations || [])].some((c) => !src(c).validity)).length
  const decision =
    btn(
      'accept',
      'Aceptar conclusiones',
      '',
      why || (!count || count !== v.findings.length ? 'Coteja todos los hallazgos.' : ''),
    ) + sec('return', 'Devolver el estudio', why)
  const actions =
    v.state === 'draft'
      ? v.ready
        ? submit
        : btn(
            'ready',
            'Enviar a coordinación',
            '',
            permission('author', 'draft') || (!v.findings.length ? 'Registra un hallazgo.' : ''),
          )
      : v.state === 'review'
        ? why
          ? restricted('Decisión del revisor', decision)
          : decision
        : sec('tab:3', 'Ver informe →')
  const manage = role === 'coordinator' && data.user.name === s.coordinator
  const support = v.outbound
    ? btn('retry', 'Reintentar sincronización', '', manage ? '' : 'Solo para coordinación.')
    : v.state === 'review' && manage
      ? sec('assign', 'Cambiar revisor o plazo')
      : ''
  const tracking = v.code
    ? `<details class="tracking" ${role === 'coordinator' && v.state === 'review' && !v.card ? 'open' : ''}><summary>Trello · ${esc(v.syncError || v.sync)}</summary>${trelloPanel()}</details>`
    : ''
  return `<div class="workspace"><section><h2>Hallazgos (${v.findings.length})</h2>${changes()}
 ${v.findings.map((f, i) => finding(f, i, !why ? `<div class="row between">${sec('check:' + i, f.checked ? 'Retirar cotejo' : 'Confirmar cotejo', why)}${sec('return:' + i, 'Objetar este hallazgo', why)}</div>` : '')).join('') || '<p>El investigador debe registrar un hallazgo para iniciar la revisión.</p>'}
 ${tracking}</section><aside><h3>Revisión · Versión ${n}</h3>
 ${v.due ? `<p>${esc(v.reviewer)}<br>${v.decided ? 'Decisión del ' + date(v.decided) : 'Vence el ' + date(v.dueAt || v.due + 'T17:00:00-04:00')}</p>` : ''}
 ${data.live && !why && v.card && v.sync === 'To Do' && !v.outbound ? sec('start', 'Iniciar revisión en Trello') : ''}
 ${v.card ? anchor(v.card, 'Abrir tarjeta de Trello') : ''}
 <progress max="${v.findings.length || 1}" value="${count}"></progress>
 <small>${count} de ${v.findings.length} ${v.findings.length === 1 ? 'hallazgo cotejado' : 'hallazgos cotejados'}</small>
 ${missing ? `<p class="warning">Vigencia sin documentar · ${missing} ${missing === 1 ? 'hallazgo' : 'hallazgos'}</p>` : ''}
 ${v.syncError ? `<p class="warning">${esc(v.syncError)}</p>` : ''}${support}${v.outbound ? '' : actions}</aside></div>`
}
function compareVersions() {
  const prior = s.versions[n - 2]
  const column = (f, num) =>
    `<section><h3>Versión ${num}</h3>${f ? `<strong>${esc(f.claim)}</strong>${evidence(f)}<details><summary>Consulta y respuesta</summary><pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div></details>` : 'Hallazgo nuevo en la versión siguiente.'}</section>`
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Comparar versiones</h2>${sec('cancel', 'Cerrar')}</div>
 <p>Corrección solicitada · ${esc(prior.reason)}</p>
 ${v.findings
   .map(
     (f, i) =>
       `<div class="eyebrow">Hallazgo ${i + 1}</div><div class="comparison">${column(
         prior.findings.find((x) => x.id === f.id),
         n - 1,
       )}${column(f, n)}</div>`,
   )
   .join('')}`
  modal.showModal()
}
