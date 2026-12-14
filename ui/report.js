function elapsed(start, end) {
  if (!start || !end) return ''
  const seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000)
  return seconds < 1 ? 'menos de un segundo' : seconds + ' s'
}
function report() {
  return `<div class="report"><div class="eyebrow">NovaLex · EST-${s.id.slice(0, 8)} · Versión ${n}</div>
 <h2>${esc(s.title)}</h2><p>${esc(s.question)} · Corte al ${esc(day(s.date))}</p>
 ${v.method ? `<p><b>Método</b> · ${esc(v.method)}<br><b>Limitaciones</b> · ${esc(v.limits)}</p>` : ''}
 ${v.findings.map((f, j) => `<article><h3>${j + 1}. ${esc(f.claim)}</h3>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p></article>`).join('') || '<p>Sin hallazgos registrados.</p>'}
 <h3>Decisiones</h3><p>Estudio abierto por ${esc(s.log[0].name)} · ${date(s.log[0].at)}</p>
 ${data.user.local || directory?.mode === 'shared' ? '<p>Simulación con perfiles de prueba. Los perfiles son ficticios.</p>' : '<p>Las decisiones identifican a los usuarios del estudio. Este registro no constituye una firma digital.</p>'}${s.versions.map((x, j) => `<p>Versión ${j + 1} · ${states[x.state]} ${esc(x.code)}<br>${x.coordinator ? 'Solicitud de ' + esc(x.coordinator) + ' · ' : ''}${x.reviewer ? 'Revisión de ' + esc(x.acceptedBy || x.reviewer) : ''} ${x.decided ? date(x.decided) : ''} ${esc(x.reason)}</p>`).join('')}
 ${v.by ? 'Emisión autorizada por ' + esc(v.by) + ' · ' + date(v.authorized) : 'Pendiente de autorización'}</div>`
}
function reportView() {
  const approved = v.state === 'authorized'
  const action = approved
    ? btn('print', 'Imprimir / Guardar PDF')
    : v.state === 'accepted'
      ? btn(
          'authorize',
          'Autorizar emisión',
          '',
          permission('approver') || (s.date > today() ? 'Espera a la fecha de corte.' : ''),
        )
      : sec('tab:2', 'Ver revisión →')
  return `<div class="workspace"><section><h2>Conclusiones</h2>
 ${
   v.findings
     .map(
       (f, i) => `<article><h3>${i + 1}. ${esc(f.claim)}</h3>
 <details><summary>Ver fundamento y citas (${1 + (f.citations?.length || 0)})</summary>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p></details></article>`,
     )
     .join('') || '<p>No hay conclusiones registradas.</p>'
 }
 ${v.method ? `<h3>Método</h3><p>${esc(v.method)}</p><h3>Limitaciones</h3><p>${esc(v.limits)}</p>` : ''}
 </section><aside><h3>${approved ? 'Informe autorizado' : 'Vista previa'}</h3>
 ${approved ? `<p>${esc(v.by)} · ${date(v.authorized)}</p>` : v.acceptedBy ? `<p>Revisado por ${esc(v.acceptedBy)}</p>` : '<p>El informe requiere revisión y autorización.</p>'}
 ${action}${sec('tab:4', 'Consultar decisiones')}
 <small>${directory.mode === 'access' ? 'El registro no constituye una firma digital.' : 'Simulación con perfiles de prueba.'}</small></aside></div>`
}
function historyView() {
  return ` <h2>Historial de entregas</h2>${s.versions[0].sent ? `<p>Preparación inicial · ${elapsed(s.log[0].at, s.versions[0].sent)}</p>` : ''}
 ${s.versions.map((x, i) => `<details><summary>Versión ${i + 1} · ${states[x.state]}</summary>${x.decided ? `<p>Tiempo de revisión · ${elapsed(x.sent, x.decided)}</p>` : ''}<p>${esc(x.reason || x.method)}</p><p>${x.coordinator ? `Solicitud de ${esc(x.coordinator)} · ` : ''}${esc(x.acceptedBy || x.reviewer)} ${x.decided ? date(x.decided) : ''}</p>${x.by ? `<p>Autorizado por ${esc(x.by)} · ${date(x.authorized)}</p>` : ''}${x.card ? anchor(x.card, x.code) : ''}${x.findings.map((f, j) => finding(f, j)).join('')}</details>`).join('')}
 ${[...s.log]
   .reverse()
   .map(
     (x) =>
       `<div class="log"><small>${date(x.at)} · Versión ${x.n} · ${esc(x.name)}</small><b>${esc(x.label)}</b></div>`,
   )
   .join('')}`
}
