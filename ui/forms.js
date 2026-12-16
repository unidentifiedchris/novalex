const field = (key, label, val = '', type = 'text', extra = '') =>
  `<label>${label}${type === 'area' ? `<textarea required maxlength="30000" name="${key}">${esc(val)}</textarea>` : `<input required type="${type}" name="${key}" value="${esc(val)}" ${extra}>`}</label>`
function form(action, title, body, extra = {}) {
  modal.innerHTML = `<form><h2 id="dialogTitle">${esc(title)}</h2>${body}<p id="err" role="alert"></p><div class="row">${sec('cancel', 'Cancelar')}<button>${action === 'create' ? 'Asignar al investigador' : 'Confirmar'}</button></div></form>`
  modal.showModal()
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.target))
    if (action === 'finding') {
      fields.citations = [...modal.querySelectorAll('fieldset')]
        .slice(1)
        .map((el) =>
          Object.fromEntries(['source', 'locator', 'passage'].map((k) => [k, fields[k + el.dataset.index]])),
        )
    }
    run(() => mutate(action, { ...fields, ...extra }))
  }
}
function citation(f = {}, i = '') {
  return `<fieldset data-index="${i}"><legend>${i ? 'Cita adicional' : 'Cita principal'}</legend>
 ${admitted()
   .map(
     (x) =>
       `<div class="source"><label><input type="radio" required name="source${i}" value="${x.id}" ${x.id === f.source || (!f.source && admitted().length === 1) ? 'checked' : ''}>${esc(x.title)} · ${esc(x.edition)}</label>${anchor(x.url, 'Abrir original')}</div>`,
   )
   .join('')}
 ${field('locator' + i, 'Artículo, numeral o página', f.locator)}${field('passage' + i, 'Pasaje literal', f.passage, 'area')}${i ? sec('removeCitation', 'Retirar cita') : ''}</fieldset>`
}
function peopleField(key, title, current) {
  const choices = data.people.filter((p) => p.role === key)
  return `<fieldset><legend>${title}</legend>${choices
    .map((p) => {
      const disabled = key === 'reviewer' && data.live && !p.linked
      return `<label><input type="radio" name="${key}" value="${esc(p.name)}" required ${current === p.name || choices.length === 1 ? 'checked' : ''} ${disabled ? 'disabled' : ''}> ${esc(key === 'reviewer' ? inboxLabel(p.name) : p.name)}${disabled ? ' · Sin vínculo con Trello' : ''}</label>`
    })
    .join('')}</fieldset>`
}
function assignmentField(key, title) {
  const options = data.people.filter((p) => p.role === key)
  if (options.length === 1) return ''
  if (!options.length) return `<p class="warning">Falta configurar el perfil ${title}.</p>`
  return peopleField(key, title)
}
function showForm(a, i) {
  const ex = a === 'example'
  if (a === 'create' || ex)
    return form(
      'create',
      'Nuevo estudio',
      field('title', 'Título', ex ? 'Otorgamiento de actos a distancia' : '') +
        field(
          'question',
          'Pregunta de investigación',
          ex ? '¿Qué actos pueden otorgarse a distancia ante una notaría venezolana?' : '',
          'area',
        ) +
        field(
          'scope',
          'Alcance y criterios de investigación',
          ex ? 'Examinar los requisitos del otorgamiento a distancia en fuentes oficiales vigentes.' : '',
          'area',
        ) +
        '<div class="briefFields">' +
        field('recipient', 'Destinatario', ex ? 'Comisión de Derecho Civil' : '') +
        field('jurisdiction', 'Jurisdicción', ex ? 'Venezuela' : '') +
        field('date', 'Fecha de corte', today(), 'date', 'max="' + today() + '"') +
        '</div>' +
        assignmentField('author', 'Investigador') +
        assignmentField('approver', 'Responsable de emisión'),
    )
  if (a === 'source')
    return form(
      a,
      'Añadir fuente',
      '<p>Identifica la norma, el emisor, el número y la fecha de la Gaceta Oficial. Comprueba su vigencia antes de citarla.</p>' +
        field('title', 'Documento y emisor') +
        field('edition', 'Número y fecha de Gaceta Oficial o edición de la fuente') +
        '<label>Vigencia y reformas consideradas (opcional)<textarea name="validity" maxlength="30000" placeholder="Indica qué publicación consultaste y qué reformas aplicaban a la fecha de corte."></textarea></label>' +
        field('url', 'Enlace HTTPS', '', 'url') +
        '<label><input type="checkbox" name="reserved"> Reservada · excluir de la consulta</label>',
    )
  if (a === 'finding') {
    const f = v.findings[i] || {}
    return form(
      a,
      'Hallazgo documental',
      field('prompt', 'Consulta que usaste en Harvey', f.prompt || prompt(), 'area') +
        field('response', 'Pega la respuesta original de Harvey (Markdown)', f.response, 'area') +
        '<div class="markdown" id="preview">' +
        (f.response ? markdown(f.response) : 'Aquí verás la respuesta con formato.') +
        '</div>' +
        field('claim', 'Tu conclusión jurídica', f.claim, 'area') +
        '<div id="citations">' +
        citation(f) +
        (f.citations || []).map((c, j) => citation(c, j + 1)).join('') +
        '</div>' +
        sec('addCitation', '＋ Añadir otra cita'),
      { finding: f.id },
    )
  }
  if (a === 'ready')
    return form(
      'ready',
      'Enviar a coordinación',
      '<p>Coordinación recibirá la versión ' +
        n +
        '. El contenido quedará cerrado para edición hasta que se soliciten correcciones.</p>',
    )
  if (a === 'assign')
    return form(
      'assign',
      'Responsable y plazo',
      peopleField('reviewer', 'Revisor', v.reviewer) +
        field('due', 'Vencimiento a las 17:00 de Caracas', v.due, 'date') +
        '<p>Si cambias el revisor, deberá cotejar de nuevo las citas.</p>',
    )
  if (a === 'submit')
    return form(
      a,
      'Solicitar revisión',
      peopleField('reviewer', 'Revisor') +
        field('due', 'Vencimiento a las 17:00 de Caracas', '', 'date') +
        field('method', 'Método de investigación') +
        field('limits', 'Limitaciones') +
        '<p>El investigador solo podrá corregir el texto si el revisor solicita cambios.</p>' +
        trelloPanel(),
    )
  if (a === 'link')
    return form(a, 'Vincular tarjeta', field('card', 'URL de la tarjeta de Trello', '', 'url'))
  if (a === 'return')
    return form(
      a,
      i === undefined ? 'Devolver el estudio' : 'Devolver por objeción al hallazgo ' + (+i + 1),
      '<p>El estudio volverá al investigador para que prepare una nueva versión.</p>' +
        field('reason', 'Motivo y corrección solicitada', '', 'area'),
      { finding: v.findings[i]?.id },
    )
  if (a === 'accept')
    return form(
      a,
      'Aceptar conclusiones',
      '<label><input type="checkbox" required> He evaluado las conclusiones y confirmo que las citas las respaldan.</label>',
      { supported: true },
    )
  if (a === 'authorize')
    return form(
      a,
      'Autorizar emisión',
      '<p>Confirmo la emisión del informe «' + esc(s.title) + '», versión ' + n + '.</p>',
    )
}
