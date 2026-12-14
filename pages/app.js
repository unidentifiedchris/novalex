const $=q=>document.querySelector(q),root=$('#root'),modal=$('#modal')
let data,s,v,n,tab=0,role=sessionStorage.role||'author',busy=false,timer
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const roles={author:'Investigador',coordinator:'Coordinador',reviewer:'Revisor',approver:'Responsable'}
const states={draft:'Borrador',review:'En revisión',returned:'Devuelto',accepted:'Revisado',authorized:'Autorizado'}
const date=x=>new Date(x).toLocaleString('es-VE',{dateStyle:'short',timeStyle:'short',timeZone:'America/Caracas'})
const duration=(a,b)=>b?Math.round((Date.parse(b)-Date.parse(a))/1000)+' s':'—'
const btn=(k,t,c='')=>`<button type="button" class="${c}" data-k="${esc(k)}">${esc(t)}</button>`
const sec=(k,t)=>btn(k,t,'secondary')
const tag=(t,p=false)=>`<span class="tag ${p?'pending':''}">${esc(t)}</span>`
const anchor=(url,t)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`
const field=(key,label,val='',type='text')=>`<label>${label}${type==='area'?`<textarea required name="${key}">${esc(val)}</textarea>`:`<input required type="${type}" name="${key}" value="${esc(val)}">`}</label>`
const notify=t=>{clearTimeout(timer);$('#notice').textContent=t;timer=setTimeout(()=>$('#notice').textContent='',4000)}
async function call(body){
 const r=await fetch('/api',{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Role':role},body:body&&JSON.stringify(body)})
 const x=await r.json();if(!r.ok)throw Error(x.error);return x
}
async function load(){
 data=await call();role=data.user.role;s=data.studies.find(x=>x.id===location.hash.slice(1))||data.studies[0]
 render()
}
const src=f=>s.sources.find(x=>x.id===f.source)
const prompt=()=>`Pregunta: ${s.question}\nFecha de corte: ${s.date}\nUsa solo los documentos seleccionados:\n${s.sources.filter(x=>!x.reserved).map(x=>x.title+' · '+x.edition+' '+x.url).join('\n')}\nPara cada fuente, indica artículo o página, pasaje literal y qué permite concluir. Distingue inferencias. Señala contradicciones y evidencia insuficiente. No inventes referencias.`
function render(){
 v=s?.versions.at(-1);n=s?.versions.length
 root.innerHTML=`<aside><strong class="logo"><svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M2 10L18 2L34 10L18 18Z M2 17L18 25L34 17 M2 24L18 32L34 24"/></svg>NovaStack</strong>${btn('create','＋  Nuevo estudio','active')}<small>Mis estudios · ${data.studies.length}</small>${data.studies.map(x=>btn('open:'+x.id,x.title,x.id===s?.id?'active':'')).join('')}<footer>${esc(data.user.college)}<br>${data.user.local?`Perfil de demostración<select aria-label="Perfil">${Object.entries(roles).map(([k,t])=>`<option value="${k}" ${role===k?'selected':''}>${t}</option>`).join('')}</select>`:esc(data.user.name+' · '+roles[role])}</footer></aside><main><header>Investigación jurídica &nbsp; / &nbsp; Estudios<span>Harvey · Manual &nbsp; · &nbsp; Trello · ${data.live?'API configurada':'Manual'}</span></header><section>${s?study():welcome()}</section></main>`
}
function welcome(){return `<div class="welcome"><svg viewBox="0 0 720 165" fill="none" stroke="#28776e" stroke-width="1.4"><rect width="720" height="165" rx="14" fill="#e3efeb" stroke="none"/><g transform="translate(233 14)"><path d="M0 40L127 0L254 40Z M17 48H237M17 125H237M0 135H254"/>${Array.from({length:7},(_,i)=>`<path d="M${28+i*31} 55v62h12V55Z"/>`).join('')}<circle cx="127" cy="24" r="7"/></g></svg><div class="eyebrow">Comisión de estudios jurídicos</div><h1>Del texto legal al informe revisado</h1><p>Organiza fuentes, contrasta las respuestas de Harvey y sigue cada corrección hasta su autorización.</p><div class="row">${btn('create','Crear primer estudio')}${sec('example','Preparar caso de la defensa')}</div></div>`}
function study(){
 const count=v.findings.filter(f=>f.checked).length
 return `<div class="row between"><span class="eyebrow">EST-${s.id.slice(0,8)} · Versión ${n}</span>${tag(states[v.state],v.state!=='authorized')}</div><h1>${esc(s.title)}</h1><p>${esc(s.question)} · Corte ${esc(s.date)}</p><div class="stats"><div><small>Fuentes admitidas</small><b>${s.sources.filter(x=>!x.reserved).length}</b></div><div><small>Hallazgos cotejados</small><b>${count} / ${v.findings.length}</b></div><div><small>Tiempo de revisión</small><b>${duration(v.sent,v.decided)}</b></div></div><nav>${['Fuentes','Investigación','Revisión','Informe e historial'].map((t,i)=>btn('tab:'+i,t,i===tab?'active':'')).join('')}</nav>${v.state==='returned'?`<div class="box"><b>Corrección solicitada</b><p>${esc(v.reason)}</p>${role==='author'?btn('revise','Crear versión '+(n+1)):'El investigador debe crear otra versión.'}</div>`:''}${[sources,research,review,historyView][tab]()}`
}
function sources(){return `<div class="row between"><h2>Corpus documental</h2>${role==='author'&&v.state==='draft'?btn('source','＋ Añadir fuente'):''}</div>${s.sources.map(x=>`<article>${tag(x.reserved?'Reservada':'Admitida',x.reserved)}<h3>${esc(x.title)}</h3>${esc(x.edition)} · ${anchor(x.url,'Abrir original')}</article>`).join('')||'<p>Registra una fuente pública con su edición y enlace HTTPS como investigador.</p>'}${s.sources.some(x=>!x.reserved)?sec('tab:1','Continuar a investigación →'):''}`}
function finding(f,i,controls=''){return `<article><div class="row between"><span class="eyebrow">H-${i+1}</span>${tag(f.checked?'Cotejado':'Pendiente',!f.checked)}</div><h3>${esc(f.claim)}</h3><blockquote>${esc(f.passage)}</blockquote>${anchor(src(f).url,src(f).title)} · ${esc(f.locator)}<details><summary>Consulta y respuesta de Harvey</summary>${esc(f.prompt+'\n\n'+f.response)}</details>${controls}</article>`}
function research(){const edit=role==='author'&&v.state==='draft'
 return `<h2>Investigación con Harvey</h2>${s.sources.some(x=>!x.reserved)?`<div class="box">Copia la consulta, selecciona las fuentes en Harvey y registra su respuesta junto al pasaje original.<details><summary>Ver consulta</summary>${esc(prompt())}</details><div class="row">${sec('copy','Copiar consulta')}${anchor('https://app.harvey.ai','Abrir Harvey')}</div></div>${edit?btn('finding','＋ Registrar hallazgo'):''}`:sec('tab:0','Registrar fuentes')}${v.findings.map((f,i)=>finding(f,i,edit?sec('finding:'+i,'Editar hallazgo'):'')).join('')}${v.findings.length?sec('tab:2','Ir a revisión →'):''}`}
function review(){
 const r=role==='reviewer'&&v.state==='review', c=role==='coordinator'
 return `<h2>Revisión de la versión ${n}</h2>${v.state==='draft'?(v.findings.length?c?btn('submit','Solicitar revisión'):'El coordinador puede solicitar la revisión.':'Registra un hallazgo antes de solicitar revisión.'):''}
 ${v.code?`<div class="box"><b>${esc(v.code)} · Trello</b><p>${esc(v.reviewer)} · Vence ${esc(v.due)} · ${esc(v.sync)} ${v.synced?date(v.synced):''}</p><div class="row">${v.card?anchor(v.card,'Abrir tarjeta')+(data.live&&v.state==='review'?sec('refresh','Actualizar estado'):''):'Busca el código en el tablero antes de crear una tarjeta manual. '+anchor('https://trello.com','Abrir Trello')+(c&&v.state==='review'?sec('link','Vincular tarjeta'):'')}</div></div>`:''}
 ${v.findings.map((f,i)=>finding(f,i,r?sec('check:'+i,f.checked?'Retirar cotejo':'Confirmar cotejo'):'')).join('')}
 <div class="row">${r?sec('return','Solicitar cambios')+(v.findings.every(f=>f.checked)?btn('accept','Aceptar versión'):'Coteja todos los pasajes para aceptar.'):v.state==='review'?'El revisor debe cotejar las citas.':''}
 ${v.state==='accepted'?role==='approver'?btn('authorize','Autorizar emisión'):'Pendiente de autorización del responsable.':''}${v.state==='authorized'?btn('tab:3','Ver informe'):''}</div>`
}
function historyView(){return `<div class="row between"><h2>Informe e historial</h2>${v.state==='authorized'?btn('print','Imprimir / Guardar PDF'):'Emisión pendiente de autorización'}</div><p>Preparación inicial · ${duration(s.log[0].at,s.versions[0].sent)}</p>${s.versions.map((x,i)=>`<article><b>Versión ${i+1} · ${states[x.state]}</b> · ${duration(x.sent,x.decided)}<p>${esc(x.reason||x.method)}</p>${x.card?anchor(x.card,x.code):''}<details><summary>Consultar hallazgos</summary>${x.findings.map((f,j)=>finding(f,j)).join('')}</details></article>`).join('')}${[...s.log].reverse().map(x=>`<div class="log"><small>${date(x.at)} · v${x.n} · ${esc(x.name)}</small><b>${esc(x.label)}</b></div>`).join('')}`}
function form(action,title,body,extra={}){
 modal.innerHTML=`<form><h2>${title}</h2>${body}<p id="err" role="alert"></p><div class="row">${sec('cancel','Cancelar')}<button>Confirmar</button></div></form>`
 modal.showModal()
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();mutate(action,{...Object.fromEntries(new FormData(e.target)),...extra})}
}
async function mutate(action,fields={}){
 if(busy)return;busy=true
 try{
 const x=await call({id:s?.id,rev:s?.rev,action,...fields})
 modal.close();s=x;data.studies=[s,...data.studies.filter(z=>z.id!==x.id)]
 history.replaceState(null,'','#'+s.id)
 if(action==='create')tab=0
 if(action==='revise')tab=1
 if(action==='authorize')tab=3
 render();notify('Cambios guardados')
 }catch(e){if(modal.open)$('#err').textContent=e.message;else notify(e.message)}finally{busy=false}
}
document.onchange=e=>{if(e.target.matches('aside select')){sessionStorage.role=e.target.value;role=e.target.value;load()}}
document.onclick=async e=>{
 const k=e.target.closest('[data-k]')?.dataset.k;if(!k||busy)return
 const [a,i]=k.split(':')
 if(a==='cancel')return modal.close()
 if(a==='open'){s=data.studies.find(x=>x.id===i);tab=0;history.replaceState(null,'','#'+i);return render()}
 if(a==='tab'){tab=+i;return render()}
 if(a==='create'||a==='example'){
 if(role!=='author')return notify('Selecciona el perfil Investigador.')
 const ex=a==='example'
 return form('create','Nuevo estudio',field('title','Título',ex?'Otorgamiento de actos a distancia':'')+field('question','Pregunta de investigación',ex?'¿Puede cualquier acto otorgarse a distancia?':'','area')+field('date','Fecha de corte',new Date().toISOString().slice(0,10),'date'))
 }
 if(a==='source')return form(a,'Añadir fuente',field('title','Documento y emisor')+field('edition','Edición o fecha')+field('url','Enlace HTTPS','','url')+'<label><input type="checkbox" name="reserved"> Reservada · excluir de la consulta</label>')
 if(a==='copy'){try{await navigator.clipboard.writeText(prompt());notify('Consulta copiada')}catch{notify('Selecciona el texto en Ver consulta')};return}
 if(a==='finding'){
 const f=v.findings[i]||{}
 return form(a,'Hallazgo documental',field('prompt','Consulta enviada',f.prompt||prompt(),'area')+field('response','Respuesta original de Harvey',f.response,'area')+field('claim','Conclusión propuesta',f.claim,'area')+`<label>Fuente<select name="source">${s.sources.filter(x=>!x.reserved).map(x=>`<option value="${x.id}" ${x.id===f.source?'selected':''}>${esc(x.title)}</option>`).join('')}</select></label>`+field('locator','Artículo o página',f.locator)+field('passage','Pasaje literal',f.passage,'area'),{finding:f.id})
 }
 if(a==='submit')return form(a,'Solicitar revisión',field('due','Vencimiento','','date')+field('method','Método de investigación')+field('limits','Limitaciones')+'<p>Se congelará esta versión y se asignará al revisor configurado.</p>')
 if(a==='link')return form(a,'Vincular tarjeta',field('card','URL de la tarjeta de Trello','','url'))
 if(a==='return')return form(a,'Solicitar cambios',field('reason','Objeción y corrección requerida','','area'))
 if(a==='check')return mutate(a,{finding:v.findings[i].id})
 if(a==='print'&&v.state==='authorized'){
 $('.report')?.remove()
 document.body.insertAdjacentHTML('beforeend',`<div class="report"><b>NovaStack · EST-${s.id.slice(0,8)} · v${n}</b><h1>${esc(s.title)}</h1><p>${esc(s.question)} · Corte ${esc(s.date)}</p><p>Método · ${esc(v.method)}<br>Limitaciones · ${esc(v.limits)}</p>${v.findings.map((f,j)=>`<article><h3>H-${j+1} · ${esc(f.claim)}</h3><blockquote>${esc(f.passage)}</blockquote>${esc(src(f).title)} · ${esc(src(f).edition)} · ${esc(f.locator)}<br>${anchor(src(f).url,src(f).url)}<br>Cotejado por ${esc(f.checker)} · ${date(f.at)}</article>`).join('')}<h2>Decisiones</h2>${s.versions.map((x,j)=>`<p>v${j+1} · ${esc(x.code)} · ${esc(x.reviewer)} · ${esc(x.reason||'Aceptada')} · ${date(x.decided)}</p>`).join('')}Autorizado por ${esc(v.by)} · ${date(v.authorized)}</div>`)
 window.print();$('.report')?.remove();return
 }
 if(['authorize','accept'].includes(a))return form(a,a==='accept'?'Aceptar versión':'Autorizar emisión','<p>La decisión quedará registrada para la versión '+n+'.</p>'+(a==='accept'?'<label><input type="checkbox" required> Las citas respaldan las conclusiones.</label>':''),{supported:a==='accept'})
 await mutate(a)
}
load().catch(e=>root.textContent=e.message)
