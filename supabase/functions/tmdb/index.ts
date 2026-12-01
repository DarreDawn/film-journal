// Deploy as "tmdb". The function checks the caller with Supabase Auth before calling TMDB.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
}
function reply(status: number, data: unknown) {
  return new Response(JSON.stringify(data), {status,headers})
}
const poster = (path: string|null, size: string) => path ? 'https://image.tmdb.org/t/p/'+size+path : ''
interface Movie {id:number; original_title:string; title:string; release_date:string; poster_path:string|null}
function summary(m:Movie) {
  return {tmdbId:m.id,title:m.original_title,chinese:m.title===m.original_title?'':m.title,
    year:(m.release_date||'').slice(0,4),poster:poster(m.poster_path,'w342')}
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='POST')return reply(405,{error:'请使用 POST'})
  const auth=req.headers.get('Authorization')
  if(!auth?.startsWith('Bearer '))return reply(401,{error:'请先登录'})
  try {
    const user=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{
      headers:{Authorization:auth,apikey:Deno.env.get('SUPABASE_ANON_KEY')!},
      signal:AbortSignal.timeout(8000)
    })
    if(!user.ok||!(await user.json()).id)return reply(401,{error:'请重新登录'})
    const body=await req.json().catch(()=>null)
    let path:string
    if(body?.action==='search'&&typeof body.query==='string'&&body.query.trim()&&body.query.length<=200){
      path='/search/movie?language=zh-CN&query='+encodeURIComponent(body.query.trim())
    }else if(body?.action==='detail'&&Number.isSafeInteger(body.id)&&body.id>0){
      path='/movie/'+body.id+'?language=zh-CN&append_to_response=credits,translations,images&include_image_language=zh,en,null'
    }else return reply(400,{error:'无效的搜索条件'})
    const token=Deno.env.get('TMDB_READ_ACCESS_TOKEN')
    if(!token)return reply(503,{error:'TMDB 尚未配置，可以手动录入'})
    const response=await fetch('https://api.themoviedb.org/3'+path,{
      headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)
    })
    if(!response.ok)return reply(response.status===429?429:502,{error:response.status===429?'搜索过于频繁，请稍后重试':'电影资料暂时不可用'})
    const m=await response.json()
    if(body.action==='search')return reply(200,{results:m.results.map(summary)})
    const en=m.translations?.translations.find((t:{iso_639_1:string;data:{title:string}})=>t.iso_639_1==='en'&&t.data.title)
    const paths:string[]=(m.images?.posters||[]).slice(0,25).map((p:{file_path:string})=>poster(p.file_path,'w500'))
    return reply(200,{...summary(m),poster:poster(m.poster_path,'w500'),posters:paths,
      english:en?.data.title||(m.original_language==='en'?m.original_title:''),
      releaseDate:m.release_date||'',language:m.original_language||'',runtime:m.runtime?String(m.runtime):'',
      countries:m.production_countries.map((c:{name:string})=>c.name).join('、'),
      director:m.credits.crew.filter((p:{job:string})=>p.job==='Director').map((p:{name:string})=>p.name).join('、'),
      genres:m.genres.map((g:{name:string})=>g.name).join('、')})
  }catch{return reply(502,{error:'网络请求失败，请稍后重试或手动录入'})}
})
