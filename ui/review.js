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
    : permission('reviewer', 'review')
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
          ? `<div class="blocked">${decision}<small>${esc(why)}</small></div>`
          : decision
        : sec('tab:3', 'Ver informe →')
  const manage = role === 'coordinator' && data.user.name === s.coordinator
  const support =
    !v.outbound && v.state === 'review' && manage ? sec('assign', 'Cambiar revisor o plazo') : ''
  const tracking = v.code ? trelloPanel(why, manage) : ''
  return `<div class="workspace"><section><h2>Hallazgos (${v.findings.length})</h2>${changes()}
 ${v.findings.map((f, i) => finding(f, i, !why ? `<div class="row between">${sec('check:' + i, f.checked ? 'Retirar cotejo' : 'Confirmar cotejo', why)}${sec('return:' + i, 'Objetar este hallazgo', why)}</div>` : '')).join('') || '<p>El investigador debe registrar un hallazgo para iniciar la revisión.</p>'}
 </section><aside><h3>Revisión · Versión ${n}</h3>
 ${v.due ? `<p>${v.assignmentConflict ? 'Asignación pendiente' : inboxLabel(v.reviewer)}<br>${v.decided ? 'Decisión del ' + date(v.decided) : 'Vence el ' + date(v.dueAt || v.due + 'T17:00:00-04:00')}</p>` : ''}
 ${tracking}
 <progress max="${v.findings.length || 1}" value="${count}"></progress>
 <small>${count} de ${v.findings.length} ${v.findings.length === 1 ? 'hallazgo cotejado' : 'hallazgos cotejados'}</small>
 ${missing ? `<p class="warning">Vigencia sin documentar · ${missing} ${missing === 1 ? 'hallazgo' : 'hallazgos'}</p>` : ''}
 ${support}${v.outbound ? '' : actions}</aside></div>`
}
function compareVersions() {
  const prior = s.versions[n - 2]
  const column = (f, num) =>
    `<section><h3>Versión ${num}</h3>${f ? `<strong>${esc(f.claim)}</strong>${evidence(f)}${sec('answer:' + (num - 1) + ':' + s.versions[num - 1].findings.indexOf(f), 'Ver respuesta de Harvey')}` : 'Hallazgo nuevo en la versión siguiente.'}</section>`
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
