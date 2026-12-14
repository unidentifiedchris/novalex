// Local-only aggregate store for the offline presentation.
const names={author:'Investigador',reviewer:'Revisor',approver:'Responsable',coordinator:'Coordinador'}
return async options=>{
 const key='nova.studies.v1',role=options.headers['X-Role']
 const rows=()=>JSON.parse(localStorage.getItem(key)||'[]')
 const DB={prepare:sql=>({bind:(...p)=>({
  all:()=>({results:rows().map(body=>({body:JSON.stringify(body)}))}),
  first:()=>({body:JSON.stringify(rows().find(s=>s.id===p[0]))}),
  run:()=>{
   const list=rows()
   if(sql.startsWith('INSERT'))list.unshift(JSON.parse(p[3]))
   else{
    const i=list.findIndex(s=>s.id===p[2]&&s.rev===p[4])
    if(i<0)return {meta:{changes:0}}
    list[i]=JSON.parse(p[0])
   }
   localStorage.setItem(key,JSON.stringify(list))
   return {meta:{changes:1}}
  }
 })})}
 return api(new Request('https://offline.invalid/api',{...options,headers:{...options.headers}}),{DB,offline:true,REVIEWER:'Revisor'},{college:'Colegio piloto',role,name:names[role],local:true})
}
