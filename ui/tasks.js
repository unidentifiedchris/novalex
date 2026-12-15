let taskFilter = 'open'
function myTasks(studies, user, now = Date.now()) {
  const tasks = []
  for (const study of studies) {
    const active = study.versions.at(-1)
    for (const [index, version] of study.versions.entries()) {
      const current = version === active
      function add(role, person, label, tab, done, due) {
        if (user.role !== role || user.name !== person) return
        const group = done ? 'done' : due && Date.parse(due) < now ? 'late' : 'open'
        tasks.push({ study, version, index, tab: current ? tab : 4, group, label, due, done })
      }
      const deadline = version.dueAt || (version.due ? version.due + 'T17:00:00-04:00' : null)
      const prepared = version.ready || version.sent
      if (prepared || (current && version.state === 'draft'))
        add(
          'author',
          study.author,
          index ? 'Corregir hallazgos' : 'Preparar estudio',
          version.findings.length ? 1 : 0,
          prepared,
        )
      if (version.sent || (current && version.ready))
        add('coordinator', version.coordinator || study.coordinator, 'Asignar revisión', 2, version.sent)
      if (current && (version.syncError || version.outbound))
        add('coordinator', study.coordinator, 'Resolver sincronización', 2)
      if (current && version.state === 'review' && !version.card && !version.syncError && !version.outbound)
        add('coordinator', study.coordinator, 'Vincular tarjeta', 2, null, deadline)
      if (version.sent && !version.assignmentConflict)
        add(
          'reviewer',
          version.reviewer,
          version.reason
            ? 'Devuelto con observaciones'
            : version.decided
              ? 'Revisión aceptada'
              : 'Revisar citas y conclusiones',
          2,
          version.decided,
          deadline,
        )
      if (version.reason) add('author', study.author, 'Atender devolución', 0, study.versions[index + 1]?.created)
      if (['accepted', 'authorized'].includes(version.state))
        add('approver', version.by || study.approver, 'Autorizar informe', 3, version.authorized)
    }
  }
  return tasks.sort((a, b) =>
    a.done && b.done ? b.done.localeCompare(a.done) : (a.due || 'z').localeCompare(b.due || 'z'),
  )
}
function taskRow(t) {
  const { study: x, index, version: v } = t
  const when = t.done ? 'Completada · ' + date(t.done) : t.due ? 'Vence · ' + date(t.due) : 'Sin plazo'
  return `<button class="studyRow taskRow" data-k="task:${x.id}:${t.tab}"><span><small>${esc(t.label)} · Versión ${index + 1}</small><strong>${esc(x.title)}</strong></span><span>${esc(when)}</span>${v.sync ? tag('Trello · ' + (v.syncError ? 'Revisar' : v.sync)) : ''}<b>→</b></button>`
}
function taskList() {
  const tasks = myTasks(data.studies, data.user)
  const tabs = [
    ['open', 'Pendientes'],
    ['late', 'Vencidas'],
    ['done', 'Completadas'],
  ]
  const selected = tasks.filter((t) => t.group === taskFilter)
  return `<nav aria-label="Filtrar mis tareas">${tabs.map(([id, title]) => btn('filter:' + id, title + ' (' + tasks.filter((t) => t.group === id).length + ')', taskFilter === id ? 'active' : '')).join('')}</nav>
 ${selected.map(taskRow).join('') || '<p class="empty">No tienes tareas en esta sección.</p>'}`
}
