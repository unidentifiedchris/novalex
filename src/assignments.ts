export function teamFor(env: any, user: any) {
  const profiles = env.PILOT_USERS
    ? JSON.parse(env.PILOT_USERS)
    : env.MEMBERS
      ? Object.entries(JSON.parse(env.MEMBERS)).map(([name, role]) => ({ name, role }))
      : ['author', 'coordinator', 'reviewer', 'approver'].map((role, i) => ({
          role,
          name: ['Investigador', 'Coordinador', env.REVIEWER || 'Revisor', 'Responsable'][i],
        }))
  return profiles as any[]
}
export function choose(team: any[], role: string, requested?: string) {
  const options = team.filter((p) => p.role === role)
  const selected = requested
    ? options.find((p) => p.name === requested)
    : options.length === 1
      ? options[0]
      : undefined
  if (!selected) throw Error('Elige una persona habilitada para esta tarea.')
  return selected.name
}
export function owners(study: any, team: any[]) {
  const single = (role: string) => {
    const people = team.filter((p) => p.role === role)
    return people.length === 1 ? people[0].name : undefined
  }
  const creator = study.log[0].name
  study.author ??= creator === 'Investigador' ? single('author') : creator
  study.coordinator ??= single('coordinator')
  study.approver ??= single('approver')
  return study
}
export function assignReview(version: any, name: string) {
  if (version.reviewer !== name) {
    for (const f of version.findings) {
      f.checked = false
      delete f.checker
      delete f.at
    }
    version.reviewer = name
  }
}
export function reviewerMap(env: any, team: any[]) {
  const map = new Map<string, string>()
  for (const p of team.filter((p) => p.role === 'reviewer')) {
    const id = p.trelloId || (p.name === (env.REVIEWER || 'Revisor') ? env.TRELLO_MEMBER : undefined)
    if (id) {
      if ([...map.values()].includes(id)) throw Error('Dos revisores comparten una cuenta de Trello.')
      map.set(p.name, id)
    }
  }
  return map
}
