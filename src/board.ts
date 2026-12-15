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
export async function boardInfo(env: any) {
  const board = await boardClient(env)(
    'boards/' +
      env.TRELLO_BOARD +
      '?fields=name,url,prefs&lists=open&list_fields=name&members=all&member_fields=fullName',
  )
  if (!board.prefs || !board.lists || !board.members)
    throw Error('Trello no incluyó ' + ['prefs', 'lists', 'members'].filter((k) => !board[k]).join(', '))
  return {
    name: board.name,
    url: board.url,
    private: board.prefs.permissionLevel === 'private',
    lists: board.lists.map((l: any) => ({ name: l.name, initial: l.id === env.TRELLO_LIST })),
    members: board.members.map((m: any) => ({
      id: m.id,
      name: m.fullName,
      defaultReviewer: m.id === env.TRELLO_MEMBER,
    })),
  }
}
