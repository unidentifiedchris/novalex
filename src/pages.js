async function matchesSecret(value, expected) {
  const digest = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))
  const [a, b] = await Promise.all([digest(value), digest(expected)])
  return a.reduce((diff, x, i) => diff | (x ^ b[i]), 0) === 0
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const configured = !!(env.PILOT_PASSWORD && env.DB && env.PILOT_USERS && env.REVIEWER)
    if (url.pathname === '/health') {
      try {
        await env.DB.prepare('SELECT id FROM dossiers LIMIT 1').all()
        return Response.json({ database: 'ready', pilot: configured })
      } catch {
        return Response.json({ database: 'unavailable' }, { status: 503 })
      }
    }
    if (['/api', '/pilot', '/profiles'].includes(url.pathname)) {
      const unavailable = () => new Response('Configura los usuarios y el revisor del piloto.', { status: 503 })
      if (!configured) return unavailable()
      if (
        !(await matchesSecret(
          request.headers.get('Authorization') || '',
          'Basic ' + btoa('nova:' + env.PILOT_PASSWORD),
        ))
      )
        return new Response('Acceso al piloto', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="NovaLex"' },
        })
      let users
      try {
        users = pilotDirectory(env)
      } catch {
        return unavailable()
      }
      if (url.pathname === '/pilot') return env.ASSETS.fetch(new Request(url.origin + '/'))
      if (url.pathname === '/profiles')
        return Response.json(
          { mode: 'shared', profiles: users.map(({ id, name, role }) => ({ id, name, role })) },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      const user = users.find((u) => u.id === request.headers.get('X-User'))
      if (
        !user ||
        !(await matchesSecret(request.headers.get('X-Profile-Key') || '', encodeURIComponent(user.password)))
      )
        return Response.json({ error: 'Clave personal incorrecta.' }, { status: 403 })
      return api(request, env, { college: 'Colegio piloto', name: user.name, role: user.role, local: false })
    }
    if (url.pathname === '/' || url.pathname === '/index.html')
      return Response.redirect(url.origin + (env.PILOT_PASSWORD ? '/pilot' : '/demo'), 302)
    return env.ASSETS.fetch(request)
  },
}
