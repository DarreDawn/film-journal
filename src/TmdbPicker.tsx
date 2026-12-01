import React,{useEffect,useRef,useState} from 'react'
import type {Film} from './archive'
export interface Hit {tmdbId:number;title:string;chinese:string;year:string;poster:string}
export interface Details extends Hit {english:string;director:string;genres:string;releaseDate:string;language:string;runtime:string;countries:string;posters:string[]}
async function request<T>(body:object):Promise<T>{
  const {supabase}=await import('./cloud')
  const {data,error}=await supabase.functions.invoke('tmdb',{body})
  if(error){
    const failure=await error.context?.json?.().catch(()=>null)
    throw new Error(failure?.error||'暂时无法访问 TMDB，可以继续手动录入。')
  }
  return data as T
}
export default function TmdbPicker({films,onPick,onReuse}:{films:Film[];onPick:(film:Details)=>void;onReuse:(film:Film)=>void}){
  const [query,setQuery]=useState(''),[hits,setHits]=useState<Hit[]>([])
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  const generation=useRef(0)
  useEffect(()=>()=>{generation.current++},[])
  async function run(work:(active:()=>boolean)=>Promise<void>){
    const serial=++generation.current, active=()=>serial===generation.current
    setBusy(true);setStatus('')
    try{await work(active)}catch(e){if(active())setStatus(e instanceof Error?e.message:'搜索失败')}
    finally{if(active())setBusy(false)}
  }
  function search(){
    if(!query.trim())return
    setHits([])
    run(async active=>{
      const {results}=await request<{results:Hit[]}>({action:'search',query:query.trim()})
      if(active()){setHits(results);if(!results.length)setStatus('没有找到匹配电影，可以手动录入。')}
    })
  }
  function choose(hit:Hit){
    const known=films.find(f=>f.tmdbId===hit.tmdbId)
    if(known){onReuse(known);setHits([]);setStatus('已选择档案中的同一部电影。');return}
    run(async active=>{
      const detail=await request<Details>({action:'detail',id:hit.tmdbId})
      if(active()){onPick(detail);setHits([]);setStatus('资料已填入，可修改后保存。')}
    })
  }
  return <section><label>在 TMDB 查找电影<input value={query} maxLength={200} onChange={e=>{generation.current++;setBusy(false);setHits([]);setStatus('');setQuery(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();search()}}}/></label>
    <button type="button" disabled={!query.trim()||busy} onClick={search}>搜索电影</button>
    <small role="status">{busy?'正在读取电影资料…':status}</small>
    {hits.map(hit=><button type="button" className="tmdb-result" key={hit.tmdbId} disabled={busy} onClick={()=>choose(hit)}>
      {hit.poster&&<img src={hit.poster} alt="" loading="lazy"/>}<span><strong>{hit.title}</strong><br/>{[hit.chinese,hit.year].filter(Boolean).join(' · ')}</span></button>)}</section>
}
