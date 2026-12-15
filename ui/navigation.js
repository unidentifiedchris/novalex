function readPanel(title, body) {
  const reader = document.createElement('dialog')
  reader.setAttribute('aria-label', title)
  reader.innerHTML = `<div class="row between"><h2>${esc(title)}</h2><button type="button" class="secondary">Cerrar</button></div>${body}`
  document.body.append(reader)
  reader.querySelector('button').onclick = () => reader.close()
  reader.onclose = () => reader.remove()
  reader.showModal()
}
function showAnswer(f) {
  readPanel(
    'Consulta y respuesta de Harvey',
    `<pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div>`,
  )
}
function showEvidence(f) {
  readPanel(
    'Fundamento y citas',
    `<h3>${esc(f.claim)}</h3>${evidence(f)}<p>${f.checked ? 'Cotejado por ' + esc(f.checker) + ' · ' + date(f.at) : 'Pendiente de cotejo'}</p>`,
  )
}
function showVersion(i) {
  const x = s.versions[i]
  modal.innerHTML = `<div class="row between"><h2 id="dialogTitle">Versión ${+i + 1}</h2>${sec('cancel', 'Cerrar')}</div>
 ${x.decided ? `<p>Tiempo de revisión · ${elapsed(x.sent, x.decided)}</p>` : ''}
 <p>${esc(x.reason || x.method)}</p><p>${x.coordinator ? 'Solicitud de ' + esc(x.coordinator) + ' · ' : ''}${esc(x.acceptedBy || x.reviewer)} ${x.decided ? date(x.decided) : ''}</p>
 ${x.by ? `<p>Autorizado por ${esc(x.by)} · ${date(x.authorized)}</p>` : ''}
 ${x.findings.map((f, j) => finding(f, j, '', i)).join('')}`
  modal.showModal()
}
