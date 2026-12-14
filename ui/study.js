function study() {
  const count = v.findings.filter((f) => f.checked).length
  const guide = {
    draft:
      n === 1
        ? 'El investigador prepara las fuentes y los hallazgos. El coordinador envía el estudio cuando esté listo.'
        : 'Corrige los hallazgos copiados de la versión anterior. El coordinador debe solicitar otra revisión.',
    review:
      'El contenido queda cerrado durante la revisión. El revisor puede aceptar el estudio o pedir correcciones.',
    returned:
      'El investigador puede crear una copia para corregirla. La entrega anterior se conserva en el historial.',
    accepted: 'El revisor aceptó las conclusiones. El responsable debe leer el informe y autorizar su emisión.',
    authorized: 'El informe está listo para imprimir o guardar como PDF.',
  }
  return `<div class="row between"><span class="eyebrow">EST-${s.id.slice(0, 8)} · Corte al ${esc(day(s.date))}</span>${tag(states[v.state])}</div>
 <h1>${esc(s.title)}</h1><p class="question">${esc(s.question)}</p>
 <div class="box"><strong>${n === 1 ? 'Primera versión' : 'Versión ' + n + ' · Corrección de la versión ' + (n - 1)}</strong> · ${guide[v.state]}
 ${v.reason || (v.state === 'draft' && n > 1) ? `<p><b>Observación del revisor</b> · ${esc(v.reason || s.versions[n - 2].reason)}</p>` : ''}
 ${v.state === 'returned' ? btn('revise', 'Crear versión ' + (n + 1) + ' para corregir', '', permission('author')) : ''}</div>
 <nav>${['Fuentes', 'Investigación', 'Revisión', 'Informe e historial'].map((t, i) => btn('tab:' + i, t, i === tab ? 'active' : '')).join('')}</nav>
 ${[sources, research, () => review(count), historyView][tab]()}`
}
function sources() {
  return `<div class="row between"><h2>Fuentes del estudio</h2>${btn('source', '＋ Añadir fuente', '', permission('author', 'draft'))}</div>
 <p>El investigador verifica la vigencia a la fecha de corte. Las fuentes reservadas quedan fuera de la consulta y de las citas.</p>
 ${s.sources.map((x) => `<article>${tag(x.reserved ? 'Reservada' : 'Admitida')}<h3>${esc(x.title)}</h3>${esc(x.edition)} · ${anchor(x.url, 'Abrir original')}<p>Vigencia y reformas · ${esc(x.validity || 'Sin constancia registrada')}</p></article>`).join('') || '<p>Aún no se han registrado documentos.</p>'}${sec('tab:1', 'Continuar a investigación →')}`
}
