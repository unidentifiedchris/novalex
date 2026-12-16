function briefDetails(study) {
  if (!study.scope) return ''
  return `<p class="brief"><b>Alcance y criterios</b> · ${esc(study.scope)}
    <small>${esc(study.jurisdiction)} · Para ${esc(study.recipient)} · Corte al ${day(study.date)}</small></p>`
}
function study() {
  const count = v.findings.filter((f) => f.checked).length
  const previous = s.versions[n - 2]
  const correction = v.reason || (v.state === 'draft' && previous?.reason)
  return `<div class="row between titleRow"><h1 class="studyTitle">${esc(s.title)}</h1>${tag(v.ready && v.state === 'draft' ? 'En coordinación' : states[v.state])}</div>
 <p class="question">${esc(s.question)}</p>
 ${correction ? `<div class="box"><b>Corrección solicitada</b> · ${esc(correction)}${v.state === 'returned' ? btn('revise', 'Crear versión ' + (n + 1) + ' para corregir', '', permission('author')) : ''}</div>` : ''}
 <nav>${['Fuentes', 'Investigación', 'Revisión', 'Informe', 'Historial'].map((t, i) => btn('tab:' + i, t, i === tab ? 'active' : '')).join('')}</nav>
 ${[sources, research, () => review(count), reportView, historyView][tab]()}`
}
function validity(source) {
  return source.validity
    ? `<p class="validity">Vigencia y reformas · ${esc(source.validity)}</p>`
    : '<span class="warning">Vigencia al corte sin documentar</span>'
}
function sources() {
  const add = btn('source', '＋ Añadir fuente', '', permission('author', 'draft'))
  return `<div class="row between"><h2>Fuentes del estudio</h2>${v.state === 'draft' ? add : ''}</div>
 ${briefDetails(s)}
 ${s.sources.map((x) => `<article><div class="row between"><h3>${esc(x.title)}</h3>${anchor(x.url, 'Abrir original')}</div>${esc(x.edition)} · ${x.reserved ? 'Reservada · Excluida de la consulta y las citas' : validity(x)}</article>`).join('') || '<p class="empty">Aún no se han registrado fuentes.</p>'}
 ${admitted().length ? sec('tab:1', 'Continuar a investigación →') : ''}`
}
