const admitted = () => s.sources.filter((x) => !x.reserved)
const prompt = () =>
  `Pregunta: ${s.question}\nFecha de corte: ${s.date}\nUsa solo los documentos seleccionados:\n${admitted()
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
  return [f, ...(f.citations || [])]
    .map(
      (c) =>
        `<blockquote>${esc(c.passage)}</blockquote>${anchor(src(c).url, src(c).title)} · ${esc(src(c).edition)} · ${esc(c.locator)}<small>Vigencia y reformas · ${esc(src(c).validity || 'Sin constancia registrada')}</small>`,
    )
    .join('')
}
function finding(f, i, controls = '') {
  return `<article><div class="row between"><span class="eyebrow">Hallazgo ${i + 1}</span>${tag(f.checked ? 'Citas cotejadas' : 'Sin cotejar')}</div><h3>${esc(f.claim)}</h3>${evidence(f)}
 ${f.objection ? `<p class="box">Observación · ${esc(f.objection)}</p>` : ''}
 <details><summary>Consulta y respuesta de Harvey</summary><pre>${esc(f.prompt)}</pre><div class="markdown">${markdown(f.response)}</div></details>${controls}</article>`
}
function research() {
  const why =
    permission('author', 'draft') || (!admitted().length ? 'Añade una fuente admitida para continuar.' : '')
  return `<h2>Investigación con Harvey</h2>
 <p>Copia la consulta, abre Harvey y selecciona los originales. Pega la respuesta al registrar el hallazgo. NovaLex no envía los documentos.</p>
 <div class="box"><strong>Consulta preparada</strong><pre>${esc(prompt())}</pre>
 <div class="row">${btn('copy', 'Copiar consulta', '', !admitted().length ? 'Faltan fuentes admitidas.' : '')}${sec('harvey', 'Abrir Harvey en otra ventana ↗')}</div></div>
 <div class="row between">${btn('finding', '＋ Registrar hallazgo', '', why)}${sec('tab:2', 'Ir a revisión →')}</div>
 ${v.findings.map((f, i) => finding(f, i, sec('finding:' + i, 'Editar hallazgo', why))).join('')}`
}
