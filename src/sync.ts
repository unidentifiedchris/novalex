import { boardClient } from './board.ts'
import { reviewCard } from './trello.ts'
import { assignReview, reviewerMap } from './assignments.ts'

function matchesReference(card: any, code: string) {
  const marker = '[' + code + ']'
  return card.name?.includes(marker) || card.desc?.split('\n').includes('Referencia · ' + marker)
}
export function cardDeadline(day: string) {
  return new Date(day + 'T17:00:00-04:00').toISOString()
}
export function validateCard(card: any, env: any, v: any) {
  if (
    card.idBoard !== env.TRELLO_BOARD ||
    !card.id ||
    !card.shortUrl?.startsWith('https://trello.com/c/') ||
    (v.cardId ? card.id !== v.cardId : !matchesReference(card, v.code))
  )
    throw Error('La tarjeta no corresponde al encargo.')
}
export function applyCard(v: any, card: any, list: string, team: any[], env: any) {
  validateCard(card, env, v)
  v.card = card.shortUrl
  v.cardId = card.id
  v.sync = card.closed ? 'Archivada' : list
  v.externalDone = !!card.dueComplete
  delete v.syncError
  if (v.state !== 'review') return
  const mapping = reviewerMap(env, team)
  const match = [...mapping].find(([, id]) => card.idMembers?.length === 1 && card.idMembers[0] === id)
  if (match) {
    assignReview(v, match[0])
    delete v.assignmentConflict
  } else {
    v.assignmentConflict = true
    v.syncError = 'Selecciona un único revisor vinculado al tablero.'
  }
  if (card.due) {
    v.dueAt = new Date(card.due).toISOString()
    v.due = new Date(Date.parse(v.dueAt) - 14400000).toISOString().slice(0, 10)
  } else {
    v.due = null
    v.dueAt = null
    v.syncError = 'Falta la fecha de vencimiento en Trello.'
  }
  if (card.closed) v.syncError = 'La tarjeta está archivada. Restáurala en Trello.'
}
export async function readCard(env: any, v: any, team: any[], id = v.cardId) {
  const client = boardClient(env)
  const card = await client('cards/' + id + '?list=true&list_fields=name')
  validateCard(card, env, v)
  const list = card.list || (await client('lists/' + card.idList + '?fields=name'))
  applyCard(v, card, list.name, team, env)
}
export function syncLabel(v: any) {
  return ['Trello', v.sync, v.reviewer, v.dueAt, v.externalDone ? 'Plazo completado' : '', v.syncError]
    .filter(Boolean)
    .join(' · ')
}
export async function pushCard(env: any, s: any, team: any[], origin: string) {
  const v = s.versions.at(-1)
  const client = boardClient(env)
  const member = reviewerMap(env, team).get(v.reviewer)
  const board = await client(
    'boards/' + env.TRELLO_BOARD + '?fields=prefs&lists=open&list_fields=name&members=all&member_fields=fullName',
  )
  if (board.prefs?.permissionLevel !== 'private') throw Error('El tablero debe ser privado.')
  if (!member || !board.members.some((m: any) => m.id === member))
    throw Error('El revisor no pertenece al tablero.')
  const closed = ['returned', 'accepted', 'authorized'].includes(v.state)
  const column = closed ? 'Done' : v.outbound.kind === 'started' ? 'Doing' : null
  const list = board.lists.find((x: any) => (column ? x.name === column : x.id === env.TRELLO_LIST))
  if (!list) throw Error('Revisa las listas del tablero.')
  const template = reviewCard(s, v, origin)
  const name = template.name
  const due = v.dueAt || cardDeadline(v.due)
  let existing
  if (!v.cardId) {
    const cards = await client(
      'boards/' +
        env.TRELLO_BOARD +
        '/cards/all?fields=idBoard,name,desc,shortUrl,closed,idList,idMembers,due,dueComplete',
    )
    const matches = cards.filter((x: any) => matchesReference(x, v.code))
    if (matches.length > 1) throw Error('Hay varias tarjetas con este código. Revisa el tablero.')
    existing = matches[0]
  } else existing = await client('cards/' + v.cardId)
  let card
  if (existing) {
    validateCard(existing, env, v)
    if (existing.closed) throw Error('La tarjeta está archivada. Restáurala en Trello.')
    const patch = closed
      ? { name, idList: list.id, dueComplete: 'true' }
      : v.outbound.kind === 'started'
        ? { idList: list.id }
        : { idMembers: member, due, dueComplete: 'false' }
    card = await client('cards/' + existing.id, patch, 'PUT')
  } else {
    card = await client('cards', {
      ...template,
      name,
      idList: list.id,
      idMembers: member,
      due,
      dueComplete: String(closed),
    })
  }
  const actual = board.lists.find((x: any) => x.id === card.idList)
  if (!actual) throw Error('No se pudo confirmar la lista de la tarjeta.')
  applyCard(v, card, actual.name, team, env)
  delete v.outbound
  v.synced = new Date().toISOString()
}

export async function beginReview(env: any, v: any, team: any[]) {
  const client = boardClient(env)
  const card = await client('cards/' + v.cardId)
  validateCard(card, env, v)
  const member = reviewerMap(env, team).get(v.reviewer)
  if (
    card.closed ||
    card.idMembers?.length !== 1 ||
    card.idMembers[0] !== member ||
    card.idList !== env.TRELLO_LIST
  )
    throw Error('La tarjeta cambió. Actualiza el estado antes de continuar.')
  const lists = await client('boards/' + env.TRELLO_BOARD + '/lists?fields=name')
  const doing = lists.find((l: any) => l.name === 'Doing')
  if (!doing) throw Error('Falta la lista Doing.')
  await client('cards/' + v.cardId, { idList: doing.id }, 'PUT')
}
