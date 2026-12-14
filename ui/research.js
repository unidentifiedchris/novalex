const admitted = () => s.sources.filter((x) => !x.reserved)
const prompt = () =>
  `Pregunta: ${s.question}\nFecha de corte: ${day(s.date)}\nUsa solo los documentos seleccionados:\n${admitted()
    .map((x) => x.title + ' · ' + x.edition + ' ' + x.url)
    .join(
      '\n',
    )}\nPara cada fuente, indica artículo o página, pasaje literal y qué permite concluir. Distingue inferencias. Señala contradicciones y evidencia insuficiente. No inventes referencias.`
function markdown(text) {
  const md = window.markdownit({ html: false, breaks: true }).disable('image')
  md.validateLink = (url) => /^https:\/\//i.test(url)
  md.renderer.rules.link_open = (tokens, i, options, env, self) => {
    tokens[i].attrSet('target', '_blank')
    tokens[i].attrSet('rel', 'noopener noreferrer')
    return self.renderToken(tokens, i, options)
  }
  return md.render(text)
}
function evidence(f) {
  const citations = [f, ...(f.citations || [])]
  return citations
    .map(
      (c, i) =>
        `<blockquote>${esc(c.passage)}</blockquote>${anchor(src(c).url, src(c).title)} · ${esc(src(c).edition)} · ${esc(c.locator)}${citations[i + 1]?.source === c.source ? '' : validity(src(c))}`,
    )
    .join('')
}
function finding(f, i, controls = '') {
  return `<article><div class="row between"><span class="eyebrow">Hallazgo ${i + 1}</span>${tag(f.checked ? 'Texto cotejado' : 'Sin cotejar')}</div><h3>${esc(f.claim)}</h3>${evidence(f)}
 ${f.objection ? `<p class="box">Observación · ${esc(f.objection)}</p>` : ''}
 <details><summary>Consulta y respuesta de Harvey</summary><pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div></details>${controls}</article>`
}
function research() {
  const why = permission('author', 'draft') || (!admitted().length ? 'Añade una fuente admitida.' : '')
  const steps = `<div class="steps">
 <div><b>1. Prepara la consulta</b>${sec('copy', 'Copiar consulta', !admitted().length ? 'Faltan fuentes admitidas.' : '')}</div>
 <div><b>2. Selecciona los originales</b>${sec('harvey', 'Abrir Harvey ↗')}</div>
 <div><b>3. Pega la respuesta</b>${btn('finding', 'Registrar hallazgo', '', why)}</div></div>
 <details><summary>Ver consulta y fuentes (${admitted().length})</summary><p>NovaLex no envía documentos a Harvey.</p><pre>${esc(prompt())}</pre></details>`
  return `${v.state === 'draft' ? steps : ''}
 <div class="row between"><h2>Hallazgos (${v.findings.length})</h2>${sec('tab:2', 'Ver sección de revisión →')}</div>
 ${v.findings.map((f, i) => finding(f, i, v.state === 'draft' ? sec('finding:' + i, 'Editar hallazgo', why) : '')).join('')}`
}
