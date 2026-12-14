const names={author:'Investigador',coordinator:'Coordinador',reviewer:'Revisor',approver:'Responsable'}
export default {async fetch(request,env){
 const url=new URL(request.url)
 if(url.pathname==='/health'){
  try{await env.DB.prepare('SELECT id FROM dossiers LIMIT 1').all();return Response.json({database:'ready',pilot:!!env.PILOT_PASSWORD})}
  catch{return Response.json({database:'unavailable'},{status:503})}
 }
 if(url.pathname==='/api'||url.pathname==='/pilot'){
  if(!env.PILOT_PASSWORD||!env.DB)return new Response('Piloto pendiente de configuración',{status:503})
  const digest=async t=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))
  const expected='Basic '+btoa('nova:'+env.PILOT_PASSWORD)
  if(!crypto.subtle.timingSafeEqual(await digest(expected),await digest(request.headers.get('Authorization')||'')))return new Response('Acceso al piloto',{status:401,headers:{'WWW-Authenticate':'Basic realm="NovaStack"'}})
  if(url.pathname==='/pilot')return env.ASSETS.fetch(new Request(url.origin+'/'))
  const role=request.headers.get('X-Role')||'author'
  return api(request,{...env,REVIEWER:'Revisor'},{college:'Colegio piloto',name:names[role],role,local:true})
 }
 if(url.pathname==='/'||url.pathname==='/index.html')return Response.redirect(url.origin+(env.PILOT_PASSWORD&&env.DB?'/pilot':'/demo'),302)
 return env.ASSETS.fetch(request)
}}
