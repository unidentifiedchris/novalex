const demoNames = {
  author: 'Investigador',
  coordinator: 'Coordinador',
  reviewer: 'Revisor',
  approver: 'Responsable',
}
function demoDirectory(mode) {
  return { mode, profiles: Object.entries(demoNames).map(([id, name]) => ({ id, name, role: id })) }
}
function pilotDirectory(env) {
  const users = JSON.parse(env.PILOT_USERS)
  if (
    !Array.isArray(users) ||
    !users.length ||
    users.some(
      (u) =>
        !Object.hasOwn(demoNames, u.role) ||
        typeof u.id !== 'string' ||
        !/^[-a-z0-9_]+$/i.test(u.id) ||
        (u.trelloId !== undefined && (u.role !== 'reviewer' || !/^[a-f0-9]{24}$/i.test(u.trelloId))) ||
        typeof u.name !== 'string' ||
        !u.name.trim(),
    ) ||
    ['name', 'id'].some((key) => new Set(users.map((u) => u[key])).size !== users.length) ||
    !users.some((u) => u.role === 'reviewer' && u.name === env.REVIEWER)
  )
    throw Error('Perfiles incompletos')
  return users
}

export { demoDirectory, demoNames, pilotDirectory }
