import { boardClient } from './board.ts'
import { readCard, syncLabel } from './sync.ts'

export async function hookPath(env: any) {
  const bytes = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    bytes.encode(env.TRELLO_TOKEN.trim()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, bytes.encode('novalex/trello/' + env.TRELLO_BOARD))
  return '/events/trello/' + Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}
export async function connectBoard(env: any, origin: string) {
  if (!env.PILOT_USERS || origin !== 'https://novastack-ucab.pages.dev')
    throw Error('Usa la dirección principal del piloto.')
  const client = boardClient(env)
  const callbackURL = origin + (await hookPath(env))
  const hook = await client('webhooks', {
    description: 'NovaLex · Seguimiento de revisiones',
    idModel: env.TRELLO_BOARD,
    callbackURL,
  })
  return { active: hook.active, id: hook.id }
}
export async function receiveBoardEvent(request: Request, env: any, profiles: any[]) {
  if (!env.TRELLO_TOKEN || new URL(request.url).pathname !== (await hookPath(env)))
    return new Response(null, { status: 404 })
  if (request.method === 'HEAD') return new Response(null, { status: 200 })
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const event: any = await request.json()
  const id = event.action?.data?.card?.id
  if (event.model?.id !== env.TRELLO_BOARD || !id || !/^[a-f0-9]{24}$/i.test(id))
    return new Response(null, { status: 204 })
  const college = 'Colegio piloto'
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await env.DB.prepare(
      "SELECT body FROM dossiers WHERE college=? AND json_extract(body,'$.versions[#-1].cardId')=?",
    )
      .bind(college, id)
      .first()
    if (!row) return new Response(null, { status: 204 })
    const study = JSON.parse(row.body)
    const v = study.versions.at(-1)
    if (v.outbound || v.state !== 'review') return new Response(null, { status: 204 })
    const before = JSON.stringify(v)
    try {
      await readCard(env, v, profiles)
    } catch (error: any) {
      if (!/404|no corresponde/.test(error.message)) return new Response(null, { status: 503 })
      v.syncError = 'La tarjeta ya no está disponible en el tablero.'
    }
    if (before === JSON.stringify(v)) return new Response(null, { status: 204 })
    v.synced = new Date().toISOString()
    study.log.push({
      name: 'Trello',
      role: 'integration',
      at: v.synced,
      n: study.versions.length,
      label: syncLabel(v),
    })
    const rev = study.rev++
    const result = await env.DB.prepare(
      'UPDATE dossiers SET body=?,revision=? WHERE id=? AND college=? AND revision=?',
    )
      .bind(JSON.stringify(study), study.rev, study.id, college, rev)
      .run()
    if (result.meta.changes === 1) return new Response(null, { status: 204 })
  }
  return new Response(null, { status: 503 })
}
