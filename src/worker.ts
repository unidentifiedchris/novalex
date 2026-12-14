import { api } from './api.ts'
import { createRemoteJWKSet, jwtVerify } from 'jose'
export default {
  async fetch(req: Request, env: any) {
    try {
      const token = req.headers.get('Cf-Access-Jwt-Assertion')
      if (!token || !env.ACCESS_ISSUER || !env.ACCESS_AUD)
        return new Response('Acceso restringido', { status: 403 })
      const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', env.ACCESS_ISSUER))
      const { payload } = await jwtVerify(token, keys, {
        issuer: env.ACCESS_ISSUER,
        audience: env.ACCESS_AUD,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'email'],
      })
      const members = JSON.parse(env.MEMBERS)
      const email = String(payload.email)
      if (!Object.hasOwn(members, email)) return new Response('Sin permisos', { status: 403 })
      if (new URL(req.url).pathname === '/profiles')
        return Response.json(
          { mode: 'access', profiles: [{ id: 'access', name: email, role: members[email] }] },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      if (new URL(req.url).pathname !== '/api') return env.ASSETS.fetch(req)
      return api(req, env, { name: email, role: members[email], college: env.COLLEGE, local: false })
    } catch {
      return new Response('Verifica la configuración de acceso', { status: 403 })
    }
  },
}
