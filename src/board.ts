export function boardClient(env: any) {
  return async (path: string, params?: any, method = params ? 'POST' : 'GET') => {
    const url = new URL('https://api.trello.com/1/' + path)
    if (!/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_KEY.trim()) || !/^[a-zA-Z0-9_-]+$/.test(env.TRELLO_TOKEN.trim()))
      throw Error('Formato de credenciales de Trello incorrecto')
    const response = await fetch(url, {
      method,
      redirect: 'manual',
      headers: {
        Authorization:
          'OAuth oauth_consumer_key="' +
          env.TRELLO_KEY.trim() +
          '", oauth_token="' +
          env.TRELLO_TOKEN.trim() +
          '"',
      },
      body: params ? new URLSearchParams(params) : undefined,
      signal: AbortSignal.timeout(10000),
    }).catch((e: any) => {
      throw Error('Conexión interrumpida · ' + e.name)
    })
    if (!response.ok) throw Error('Trello respondió con código ' + response.status)
    if (!response.headers.get('content-type')?.includes('json')) throw Error('Trello no devolvió JSON')
    return response.json() as Promise<any>
  }
}
export async function boardInfo(env: any, reviewers: Map<string, string>, team: any[]) {
  const board = await boardClient(env)(
    'boards/' +
      env.TRELLO_BOARD +
      '?fields=name,url,prefs&cards=open&card_fields=idList,due,dueComplete,idMembers&lists=open&list_fields=name',
  )
  if (!board.prefs || !board.lists || !board.cards)
    throw Error('Trello no incluyó ' + ['prefs', 'lists', 'cards'].filter((k) => !board[k]).join(', '))
  const inboxes = team.filter((p) => p.role === 'reviewer').map((p) => reviewers.get(p.name))
  return {
    name: board.name,
    url: board.url,
    private: board.prefs.permissionLevel === 'private',
    lists: board.lists.map((l: any) => ({
      name: l.name,
      initial: l.id === env.TRELLO_LIST,
      cards: board.cards
        .filter((c: any) => c.idList === l.id)
        .map((c: any) => ({
          id: c.id,
          due: c.due,
          complete: c.dueComplete,
          inbox: c.idMembers.length === 1 ? inboxes.indexOf(c.idMembers[0]) + 1 : 0,
        })),
    })),
  }
}
