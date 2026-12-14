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
  if (action === 'revise') tab = 1
  if (action === 'authorize' || action === 'accept') tab = 3
  render()
  notify('Cambios guardados')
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
  if (a === 'user') {
    key = ''
    profile = directory.profiles[i]
    role = profile.role
    if (directory.mode === 'shared')
      return form('login', profile.name, field('password', 'Clave personal', '', 'password'))
    return run(() => enter())
  }
  if (a === 'switch') {
    key = ''
    data = s = v = profile = role = undefined
    screen = 'profiles'
    modal.replaceChildren()
    render()
    window.scrollTo(0, 0)
    return
  }
  if (a === 'home') return navigate()
  if (a === 'reload') return run(() => enter(key))
  if (a === 'open') return navigate(i)
  if (a === 'tab') {
    tab = +i
    render()
    $('nav').scrollIntoView({ block: 'nearest' })
    return
  }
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
  if (['revise', 'refresh'].includes(a)) return run(() => mutate(a))
  showForm(a, i)
}
if (typeof window !== 'undefined')
  window.onpopstate = () => {
    if (data) route()
  }
load().catch((e) => (root.textContent = e.message))
