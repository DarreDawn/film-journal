import React,{useState} from 'react'
import {Archive, today, uid} from './archive'
import Review from './Review'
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
  const initial={filmId:original?.id??'', title:original?.title??'',chinese:original?.chinese??'',year:original?.year??'',director:original?.director??'',genres:original?.genres??'',poster:original?.poster??'', date:mode==='edit-note'?post!.date:mode==='edit'?viewing!.date:today(),cinema:mode==='edit'?!!viewing?.cinema:false,review:mode==='edit-note'?post!.content:mode==='edit'?viewing!.review:''}
  const [d,set]=useState<typeof initial>(()=>{try{return {...initial,...JSON.parse(localStorage.getItem(key)??'{}')}}catch{return initial}})
  const [status,setStatus]=useState(''),[preview,show]=useState(false),[busy,lock]=useState(false)
  const change=(changes:Partial<typeof d>)=>{
    const next={...d,...changes}; set(next)
    try{localStorage.setItem(key,JSON.stringify(next));setStatus('草稿已保存至本机')}catch{setStatus('草稿保存失败，请保留此页面')}
  }
  const picked=archive.films.find(f=>f.id===d.filmId)
  const field=(k:'title'|'chinese'|'year'|'director'|'genres'|'poster',name:string)=><label>{name}<input required={k==='title'} type={k==='poster'?'url':'text'} pattern={k==='year'?'[0-9]{4}':k==='poster'?'https?://.+':undefined} value={d[k]} onChange={e=>change({[k]:e.target.value})}/></label>
  async function submit(e:React.FormEvent){
    e.preventDefault(); if(busy)return
    if(!note&&!picked&&!d.title.trim()||editFilm&&!d.title.trim()||note&&!d.review.trim()){setStatus('请填写片名或后记正文');return}
    lock(true)
    const filmId=d.filmId||uid(), viewId=mode==='edit'?id:note?parent!.id:uid()
    try{
      await save(a=>{
        const info={title:d.title.trim(),chinese:d.chinese.trim(),year:d.year,director:d.director,genres:d.genres,poster:d.poster}
        if(editFilm){const film=a.films.find(f=>f.id===id);if(!film)throw Error();Object.assign(film,info);return}
        if(note){
          if(!a.viewings.some(v=>v.id===parent!.id))throw Error()
          if(mode==='edit-note'){const p=a.posts.find(p=>p.id===id);if(!p)throw Error();Object.assign(p,{date:d.date,content:d.review})}
          else a.posts.push({id:uid(),viewingId:parent!.id,date:d.date,content:d.review})
          return
        }
        if(!d.filmId)a.films.push({id:filmId,...info,favorite:false})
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
      {mode==='new'&&archive.films.length>0&&<label>从档案选择电影<select value={d.filmId} onChange={e=>change({filmId:e.target.value})}><option value="">手动新增电影</option>{archive.films.map(f=><option key={f.id} value={f.id}>{f.title} {f.year}</option>)}</select></label>}
      {!picked||editFilm?<div className="fields">{field('title','电影原名 *')}{field('chinese','中文译名')}{field('year','上映年份')}{field('director','导演')}{field('genres','题材')}{field('poster','海报图片网址')}</div>:<h2>{picked.title}</h2>}
    </fieldset>}
    {!editFilm&&<fieldset><legend>{note?original?.title:'Viewing'}</legend>
      <label>{note?'后记日期':'观影日期'}<input type="date" required value={d.date} onChange={e=>change({date:e.target.value})}/></label>
      {!note&&<label className="check"><input type="checkbox" checked={d.cinema} onChange={e=>change({cinema:e.target.checked})}/>在电影院观看</label>}
      <div className="editorbar"><label htmlFor="body">{note?'后记正文':'影评正文'}</label><button type="button" onClick={()=>show(!preview)}>{preview?'继续写作':'预览排版'}</button></div>
      {preview?<Review text={d.review||'暂无正文'}/>:<textarea id="body" value={d.review} onChange={e=>change({review:e.target.value})} placeholder="写下此刻的想法……"/>}
    </fieldset>}
    <div className="actions"><button className="primary" disabled={busy}>{busy?'正在保存…':'保存'+(editFilm?'资料':note?'后记':'观影记录')}</button><a href="#journal">返回 Journal</a><small role="status">{status}</small></div></form></section>
}
