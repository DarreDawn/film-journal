import React,{useState} from 'react'
import {Archive, today, uid} from './archive'
import Review from './Review'
import TmdbPicker,{type Details} from './TmdbPicker'
export type Save=(edit:(a:Archive)=>void,base?:Archive)=>Promise<void>
type Props={scope:string; archive:Archive; mode:string; id:string; save:Save; finish:(id:string,date:string)=>void}
export default function Editor({scope,archive,mode,id,save,finish}:Props){
  const viewing=archive.viewings.find(v=>v.id===id)
  const post=archive.posts.find(p=>p.id===id)
  const parent=mode==='edit-note'?archive.viewings.find(v=>v.id===post?.viewingId):viewing
  const note=mode==='note'||mode==='edit-note'
  const editFilm=mode==='film'
  const original=archive.films.find(f=>f.id===(mode==='rewatch'||editFilm?id:parent?.filmId))
  const [base]=useState(archive)
  const key=scope+'-draft-v1:'+mode+':'+id
  const initial={tmdbId:original?.tmdbId??null as number|null,english:original?.english??'',releaseDate:original?.releaseDate??'',language:original?.language??'',runtime:original?.runtime??'',countries:original?.countries??'',posters:[] as string[],linkId:'',filmId:original?.id??'', title:original?.title??'',chinese:original?.chinese??'',year:original?.year??'',director:original?.director??'',genres:original?.genres??'',poster:original?.poster??'', date:mode==='edit-note'?post!.date:mode==='edit'?viewing!.date:today(),cinema:mode==='edit'?!!viewing?.cinema:false,review:mode==='edit-note'?post!.content:mode==='edit'?viewing!.review:''}
  const [d,set]=useState<typeof initial>(()=>{try{return {...initial,...JSON.parse(localStorage.getItem(key)??'{}')}}catch{return initial}})
  const [status,setStatus]=useState(''),[preview,show]=useState(false),[busy,lock]=useState(false)
  const latestDraft=React.useRef(d)
  const change=(changes:Partial<typeof d>)=>{
    const next={...latestDraft.current,...changes}; latestDraft.current=next; set(next)
    try{localStorage.setItem(key,JSON.stringify(next));setStatus('草稿已保存至本机')}catch{setStatus('草稿保存失败，请保留此页面')}
  }
  const picked=archive.films.find(f=>f.id===d.filmId)
  function selectDetail(detail:Details){
    change({...detail,filmId:'',linkId:''})
  }
  const linkable=archive.films.filter(f=>!f.tmdbId)
  const field=(k:'title'|'chinese'|'year'|'director'|'genres'|'poster'|'english'|'releaseDate'|'language'|'runtime'|'countries',name:string)=><label>{name}<input required={k==='title'} type={k==='poster'?'url':k==='releaseDate'?'date':'text'} pattern={k==='runtime'?'[0-9]+':k==='year'?'[0-9]{4}':k==='poster'?'https?://.+':undefined} value={d[k]} onChange={e=>change({[k]:e.target.value})}/></label>
  async function submit(e:React.FormEvent){
    e.preventDefault(); if(busy)return
    if(!note&&!picked&&!d.title.trim()||editFilm&&!d.title.trim()||note&&!d.review.trim()){setStatus('请填写片名或后记正文');return}
    lock(true)
    const filmId=d.filmId||d.linkId||uid(), viewId=mode==='edit'?id:note?parent!.id:uid()
    try{
      await save(a=>{
        const info={tmdbId:d.tmdbId,english:d.english,releaseDate:d.releaseDate,language:d.language,runtime:d.runtime,countries:d.countries,title:d.title.trim(),chinese:d.chinese.trim(),year:d.year,director:d.director,genres:d.genres,poster:d.poster}
        if(editFilm){const film=a.films.find(f=>f.id===id);if(!film)throw Error();Object.assign(film,info);return}
        if(note){
          if(!a.viewings.some(v=>v.id===parent!.id))throw Error()
          if(mode==='edit-note'){const p=a.posts.find(p=>p.id===id);if(!p)throw Error();Object.assign(p,{date:d.date,content:d.review})}
          else a.posts.push({id:uid(),viewingId:parent!.id,date:d.date,content:d.review})
          return
        }
        if(d.linkId&&!d.filmId){
          const existing=a.films.find(f=>f.id===d.linkId)
          if(!existing||existing.tmdbId)throw Error('journal_conflict')
          const merged={...info}
          for(const k of ['title','chinese','year','director','genres','poster','english','releaseDate','runtime','language','countries'] as const){
            if(existing[k])merged[k]=existing[k]!
          }
          Object.assign(existing,merged)
        }else if(!d.filmId)a.films.push({id:filmId,...info,favorite:false})
        if(!a.films.some(f=>f.id===filmId))throw Error()
        const values={date:d.date,filmId,review:d.review,cinema:d.cinema}
        if(mode==='edit'){const v=a.viewings.find(v=>v.id===id);if(!v)throw Error();Object.assign(v,values)}
        else a.viewings.push({id:viewId,...values})
      },base)
    }catch(error){lock(false);setStatus(error instanceof Error&&error.message==='journal_conflict'?'另一台设备修改了这条记录。草稿已保留，请重新打开并核对后保存。':'保存失败，输入仍保留在页面中');return}
    try{localStorage.removeItem(key)}catch{}
    const target=editFilm?archive.viewings.find(v=>v.filmId===id):null
    finish(target?.id??viewId,target?.date??(note?parent!.date:d.date))
  }
  return <section className="editor"><h1>{editFilm?'Film Information.':note?'Postscript.':mode==='rewatch'?'Rewatch.':mode==='edit'?'Edit Entry.':'New Entry.'}</h1>
    <form onSubmit={submit}>
    {!note&&<fieldset><legend>Film</legend>
      {mode==='new'&&scope.startsWith('fj-cloud-')&&<TmdbPicker films={archive.films} onPick={selectDetail} onReuse={f=>change({filmId:f.id,linkId:'',tmdbId:f.tmdbId??null})}/>}
      {mode==='new'&&archive.films.length>0&&<label>从档案选择电影<select value={d.filmId} onChange={e=>change({...initial,date:d.date,review:d.review,cinema:d.cinema,filmId:e.target.value})}><option value="">手动新增电影</option>{archive.films.map(f=><option key={f.id} value={f.id}>{f.title} {f.year}</option>)}</select></label>}
      {mode==='new'&&d.tmdbId&&!picked&&linkable.length>0&&<label>关联以前手动录入的电影（保留已有资料）<select value={d.linkId} onChange={e=>change({linkId:e.target.value})}><option value="">作为新电影保存</option>{linkable.map(f=><option key={f.id} value={f.id}>{f.title} · {f.year} · {f.director}</option>)}</select></label>}
      {!picked||editFilm?<div className="fields">{field('title','电影原名 *')}{field('chinese','中文译名')}{field('year','上映年份')}{field('director','导演')}{field('genres','题材')}{field('poster','海报图片网址')}{(d.tmdbId||editFilm)&&<>{field('english','英文片名')}{field('releaseDate','上映日期')}{field('language','原始语言')}{field('runtime','时长（分钟）')}{field('countries','制作国家或地区')}</>}
      {d.posters.length>0&&<label>备选海报<select value={d.posters.includes(d.poster)?d.poster:''} onChange={e=>change({poster:e.target.value})}><option value="">选择海报</option>{d.posters.map((url,i)=><option key={url} value={url}>海报 {i+1}</option>)}</select>{d.poster&&<img width="90" src={d.poster} alt="已选海报"/>}</label>}</div>:<h2>{picked.title}</h2>}
    </fieldset>}
    {!editFilm&&<fieldset><legend>{note?original?.title:'Viewing'}</legend>
      <label>{note?'后记日期':'观影日期'}<input type="date" required value={d.date} onChange={e=>change({date:e.target.value})}/></label>
      {!note&&<label className="check"><input type="checkbox" checked={d.cinema} onChange={e=>change({cinema:e.target.checked})}/>在电影院观看</label>}
      <div className="editorbar"><label htmlFor="body">{note?'后记正文':'影评正文'}</label><button type="button" onClick={()=>show(!preview)}>{preview?'继续写作':'预览排版'}</button></div>
      {preview?<Review text={d.review||'暂无正文'}/>:<textarea id="body" value={d.review} onChange={e=>change({review:e.target.value})} placeholder="写下此刻的想法……"/>}
    </fieldset>}
    <div className="actions"><button className="primary" disabled={busy}>{busy?'正在保存…':'保存'+(editFilm?'资料':note?'后记':'观影记录')}</button><a href="#journal">返回 Journal</a><small role="status">{status}</small></div></form></section>
}
