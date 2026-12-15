async function run(fn) {
  if (busy) return
  busy = true
  try {
    await fn()
  } catch (e) {
    if (modal.open) $('#err').textContent = e.message
    else notify(e.message)
  } finally {
    busy = false
  }
}
async function mutate(action, fields = {}) {
  const x = await call({ id: s?.id, rev: s?.rev, action, ...fields })
  modal.close()
  s = x
  data.studies = [s, ...data.studies.filter((z) => z.id !== x.id)]
  if (action === 'create') return navigate(s.id)
  if (action === 'ready') tab = 2
  if (action === 'revise') tab = 1
  if (action === 'authorize' || action === 'accept') tab = 3
  render()
  const error = x.versions.at(-1).syncError
  if (error) notify(error)
  else {
    const saved = $('.saved')
    saved.textContent = 'Cambios guardados'
    setTimeout(() => (saved.textContent = ''), 3500)
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Texto copiado')
  } catch {
    form('copyText', 'Selecciona y copia el texto', field('copy', 'Contenido', text, 'area'))
    modal.querySelector('textarea').select()
    modal.querySelector('button:not([type])').remove()
  }
}
document.oninput = (e) => {
  if (e.target.name === 'response') $('#preview').innerHTML = markdown(e.target.value)
}
document.onclick = (e) => {
  const el = e.target.closest('[data-k]'),
    k = el?.dataset.k
  if (!k || el.disabled || busy) return
  const [a, i] = k.split(':')
  if (a === 'cancel') {
    modal.close()
    modal.replaceChildren()
    return
  }
  if (a === 'panel') {
    compact = !compact
    render()
    $('[data-k="panel"]').focus()
    return
  }
  if (a === 'search') return searchStudies()
  if (a === 'recent') return navigate(i)
  if (a === 'studies') return navigate('studies')
  if (a === 'answer') return showAnswer(s.versions[Number(i)].findings[Number(k.split(':')[2])])
  if (a === 'evidence') return showEvidence(v.findings[i])
  if (a === 'version') return showVersion(i)
  if (a === 'prompt')
    return readPanel(
      'Consulta y fuentes',
      `<p>NovaLex no envía documentos a Harvey.</p><pre>${esc(prompt())}</pre>`,
    )
  if (a === 'user') {
    compact = false
    taskFilter = 'open'
    profile = directory.profiles[i]
    role = profile.role
    return run(enter)
  }
  if (a === 'switch') {
    data = s = v = profile = role = undefined
    screen = 'profiles'
    modal.replaceChildren()
    render()
    window.scrollTo(0, 0)
    return
  }
  if (a === 'home') return navigate()
  if (a === 'reload') return run(enter)
  if (a === 'board')
    return run(async () => {
      const info = await call({ action: 'board' })
      modal.innerHTML = `<h2 id="dialogTitle">Tablero de Trello</h2><p>${anchor(info.url, info.name)}</p><p>${info.private ? 'Privado' : 'Revisa la privacidad del tablero'} · ${info.lists.map((l) => esc(l.name)).join(' → ')}</p>${sec('cancel', 'Cerrar')}`
      modal.showModal()
    })
  if (a === 'filter') {
    taskFilter = i
    return render()
  }
  if (a === 'task') {
    navigate(i)
    tab = Number(k.split(':')[2])
    return render()
  }
  if (a === 'open') {
    modal.close()
    return navigate(i)
  }
  if (a === 'tab') {
    tab = +i
    render()
    $('nav').scrollIntoView({ block: 'nearest' })
    return
  }
  if (a === 'start')
    return run(async () => {
      await call({ action: 'start', id: s.id, rev: s.rev })
      notify('Revisión iniciada. Esperando confirmación de Trello.')
      setTimeout(updateTasks, 2500)
    })
  if (a === 'compare') return compareVersions()
  if (a === 'copy') return copy(prompt())
  if (a === 'harvey')
    return window.open('https://app.harvey.ai', '_blank', 'noopener,noreferrer,popup,width=870,height=850')
  if (a === 'card') {
    const card = reviewCard(s, v, location.protocol === 'file:' ? '' : location.origin)
    return copy(card.name + '\n\n' + card.desc)
  }
  if (a === 'addCitation')
    return $('#citations').insertAdjacentHTML('beforeend', citation({}, crypto.randomUUID()))
  if (a === 'removeCitation') return el.closest('fieldset').remove()
  if (a === 'check') return run(() => mutate(a, { finding: v.findings[i].id }))
  if (a === 'print' && v.state === 'authorized') {
    document.body.insertAdjacentHTML('beforeend', report())
    try {
      window.print()
    } finally {
      $('body > .report').remove()
    }
    return
  }
  if (['revise', 'refresh', 'retry'].includes(a)) return run(() => mutate(a))
  showForm(a, i)
}
if (typeof window !== 'undefined')
  window.onpopstate = () => {
    if (data) route()
  }
load().catch((e) => (root.textContent = e.message))
