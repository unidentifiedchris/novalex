export function boardClient(env:any){
  return async (path:string,params?:any,method=params?'POST':'GET')=>{
    const url=new URL('https://api.trello.com/1/'+path)
    const response=await fetch(url,{
      method,redirect:'error',headers:{
        Authorization:'OAuth oauth_consumer_key="'+env.TRELLO_KEY+'", oauth_token="'+env.TRELLO_TOKEN+'"'
      },
      body:params?new URLSearchParams(params):undefined,
      signal:AbortSignal.timeout(10000)
    })
    if(!response.ok)throw Error('Trello respondió con código '+response.status)
    return response.json() as Promise<any>
  }
}
export async function boardInfo(env:any){
 const board=await boardClient(env)('boards/'+env.TRELLO_BOARD+'?fields=name,url,prefs&lists=open&list_fields=name&members=all&member_fields=fullName')
 return {name:board.name,url:board.url,private:board.prefs.permissionLevel==='private',lists:board.lists.map((l:any)=>({name:l.name,initial:l.id===env.TRELLO_LIST})),members:board.members.map((m:any)=>({name:m.fullName,defaultReviewer:m.id===env.TRELLO_MEMBER}))}
}
