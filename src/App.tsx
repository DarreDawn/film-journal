import React,{useEffect,useState} from 'react'
import {Archive,Film,Viewing,today,timeline,journalPage,journalPageSize,filmCount,monthName,shortDate} from './archive'
import Editor from './Editor'
import Review from './Review'
import './style.css'

const pages=[['journal','Journal'],['gallery','Gallery'],['search','Search'],['settings','Settings']]
function route(){return decodeURI(location.hash.slice(1)||'journal').split('/')}
function Poster({film}:{film:Film}){
  const [failed,setFailed]=useState(false)
  useEffect(()=>setFailed(false),[film.poster])
  return film.poster&&!failed?<img className="poster" loading="lazy" src={film.poster} alt={film.title+' 海报'} onError={()=>setFailed(true)}/>:<div className="placeholder poster" aria-label="暂无海报"><span>{film.title}</span></div>
}
function GalleryGrid({films, archive}:{films:Film[]; archive:Archive}) {
  const [selectedId, selectFilm] = useState('')
  const cinemaIds = new Set(archive.viewings.filter(v => v.cinema).map(v => v.filmId))
  const selected = films.find(film => film.id === selectedId)
  return <>
    <div className="grid">
      {films.map(film => <button key={film.id} className="gallery-film" type="button"
        aria-haspopup="dialog" aria-label={'查看影评：'+film.title+' '+film.year+(cinemaIds.has(film.id) ? '，院线观影' : '')}
        onClick={() => selectFilm(film.id)}>
        <Poster film={film}/>
        {cinemaIds.has(film.id) && <span className="cinema-flag" title="In Cinema · 院线观影" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
            <path d="M2 5h20v4.5a2.5 2.5 0 0 0 0 5V19H2v-4.5a2.5 2.5 0 0 0 0-5Z"/>
            <path d="M15.5 5v14" strokeDasharray="2 2"/>
          </svg>
        </span>}
        <strong>{film.title}</strong>
        <small>{film.year}</small>
      </button>)}
    </div>
    {selected && <GalleryReader key={selected.id} film={selected} archive={archive} onClose={() => selectFilm('')}/>}
  </>
}

function GalleryReader({film, archive, onClose}:{film:Film; archive:Archive; onClose:()=>void}) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const records = archive.viewings.filter(v => v.filmId === film.id)
    .reverse().sort((a,b) => b.date.localeCompare(a.date))
  const [viewingId, selectViewing] = useState(records[0].id)
  const viewing = records.find(v => v.id === viewingId) ?? records[0]
  const notes = archive.posts.filter(p => p.viewingId === viewing.id)
    .sort((a,b) => a.date.localeCompare(b.date))

  React.useLayoutEffect(() => {
    const reader = dialog.current!
    const trigger = document.activeElement
    reader.showModal()
    return () => {
      reader.close()
      if (trigger instanceof HTMLElement) trigger.focus({preventScroll:true})
    }
  }, [])

  return <dialog ref={dialog} className="gallery-reader" aria-labelledby="reader-title"
    onClose={onClose} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
    <div className="reader-bar">
      {records.length > 1
        ? <select aria-label="选择观影记录" value={viewing.id} onChange={event => selectViewing(event.target.value)}>
            {records.map((record,index) => <option key={record.id} value={record.id}>
              {record.date} · 第 {records.length-index} 次观影
            </option>)}
          </select>
        : <time dateTime={viewing.date}>{viewing.date}</time>}
      <button type="button" aria-label="关闭影评" onClick={() => dialog.current?.close()}>关闭 ×</button>
    </div>
    <article key={viewing.id} className="reader-content" tabIndex={0}>
      <h2 id="reader-title">{film.title}</h2>
      {film.chinese && <div>{film.chinese}</div>}
      <p className="meta">{[film.director,film.genres,viewing.cinema?'In Cinema':film.year].filter(Boolean).join(' · ')}</p>
      {viewing.review.trim() ? <Review text={viewing.review}/> : <p className="meta">这次观影还没有写影评。</p>}
      {notes.map((note,index) => <section key={note.id} className="note">
        <div className="row"><small>Postscript {String(index+1).padStart(2,'0')}　{note.date.replaceAll('-','.')}</small></div>
        <Review text={note.content}/>
      </section>)}
    </article>
  </dialog>
}

const defaults={size:18,leading:1.8,width:40,indent:2,gap:0.8}
export interface JournalStore {
  scope: string
  read(): Promise<Archive>
  save(base:Archive, edit:(draft:Archive)=>void):Promise<Archive>
}
export default function App({store, logout}:{store:JournalStore; logout?:()=>Promise<void>}){
 const settingsKey=store.scope+'-settings'
 const loadGeneration=React.useRef(0)
 const [path,setPath]=useState(route),[a,setArchive]=useState<Archive|null>(null),[error,fail]=useState('')
 const [page,id]=path
 const current=today().slice(0,4)
 const [year,setYear]=useState(current),[query,search]=useState(''),[only,setOnly]=useState('all')
 const [oldestFirst,setOldestFirst]=useState(false)
 const [requestedPage,setRequestedPage]=useState(1)
 const group=React.useMemo(()=>a?timeline(a,year,oldestFirst):null,[a,year,oldestFirst])
 const visible=journalPage(group?.records??[],requestedPage)
 function clearAnchor(){
   if(id){history.replaceState(null,'','#journal');setPath(['journal'])}
 }
 function changePage(number:number){
   clearAnchor()
   setRequestedPage(number)
   document.getElementById('journal-index')?.scrollIntoView()
 }
 const [sort,setSort]=useState('watched')
 const [prefs,setPrefs]=useState<typeof defaults>(()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(settingsKey)||'{}')}}catch{return defaults}})
 useEffect(()=>{
   const load=async()=>{
     const generation=++loadGeneration.current
     try {
       const data=await store.read()
       if(generation===loadGeneration.current){setArchive(data);fail('')}
     } catch {if(generation===loadGeneration.current) fail('无法读取档案。请检查网络连接及数据库初始化状态。')}
   }
   const nav=()=>{setPath(route());window.scrollTo(0,0)}
   load();window.addEventListener('hashchange',nav);window.addEventListener('focus',load)
   return ()=>{loadGeneration.current++;window.removeEventListener('hashchange',nav);window.removeEventListener('focus',load)}
 },[])
 useEffect(()=>{
   if(page==='journal'&&id&&a){
     const viewing=a.viewings.find(v=>v.id===id)
     if(viewing&&viewing.date.slice(0,4)!==year){setYear(viewing.date.slice(0,4));return}
     const index=group?.records.findIndex(v=>v.id===id)??-1
     if(index<0)return
     const targetPage=Math.floor(index/journalPageSize)+1
     if(targetPage!==requestedPage){setRequestedPage(targetPage);return}
     document.getElementById('v-'+id)?.scrollIntoView()
   }
 },[page,id,a,year,group,requestedPage])
 const save=async(edit:(draft:Archive)=>void,base=a)=>{
   if(!base) throw new Error('档案尚未加载')
   ++loadGeneration.current
   const result=await store.save(base,edit)
   ++loadGeneration.current
   setArchive(result)
   fail('')
 }
 function action(edit:(a:Archive)=>void){save(edit).catch(()=>fail('修改未能保存，请重试。'))}
 const go=(id:string,date:string)=>{setYear(date.slice(0,4));location.hash='journal/'+id}
 const props={'--size':prefs.size+'px','--leading':prefs.leading,'--width':prefs.width+'em','--indent':prefs.indent+'em','--gap':prefs.gap+'em'} as React.CSSProperties
 const all=a?.viewings??[], years=Array.from(new Set([current,...all.map(v=>v.date.slice(0,4))])).sort().reverse()
 const watchedIds=new Set(all.map(v=>v.filmId))
 const galleryFilms=a?.films.filter(f=>watchedIds.has(f.id))??[]
 const latest=(f:Film)=>all.filter(v=>v.filmId===f.id).sort((a,b)=>b.date.localeCompare(a.date))
 function entry(v:Viewing){
   if(!a)return null
   const f=a.films.find(f=>f.id===v.filmId)!
   const notes=a.posts.filter(p=>p.viewingId===v.id).sort((a,b)=>a.date.localeCompare(b.date))
   const times=latest(f).reverse()
   return <article id={'v-'+v.id} key={v.id} className="entry"><Poster film={f}/><div className="copy">
     <div className="row"><time>{shortDate(v.date)}</time><details><summary aria-label="观影记录操作">···</summary><div className="menu">
       <a href={'#edit/'+v.id}>编辑观影记录</a><a href={'#film/'+f.id}>编辑电影资料</a><a href={'#rewatch/'+f.id}>添加重看</a>
       <button onClick={()=>action(a=>{const film=a.films.find(x=>x.id===f.id)!;film.favorite=!film.favorite})}>{f.favorite?'取消收藏':'收藏电影'}</button>
       <button onClick={()=>{if(confirm(times.length===1?'删除《'+f.title+'》最后一次观影？该片资料、收藏状态及这次观影的 '+notes.length+' 篇后记也会删除。':'删除这次观影及其 '+notes.length+' 篇后记？该片其他观影记录会保留。'))action(a=>{a.viewings=a.viewings.filter(x=>x.id!==v.id);a.posts=a.posts.filter(x=>x.viewingId!==v.id)})}}>删除观影记录</button></div></details></div>
     <h3>{f.title}</h3>{f.chinese&&<div>{f.chinese}</div>}
     <p className="meta">{[f.director,f.genres,v.cinema?'In Cinema':f.year,times[0]?.id!==v.id?'Rewatch':'',f.favorite?'已收藏':''].filter(Boolean).join(' · ')}</p>
     <Review text={v.review}/>
     {notes.map((p,i)=><section className="note" key={p.id}><div className="row"><small>Postscript {String(i+1).padStart(2,'0')}　{p.date.replaceAll('-','.')}</small><details><summary aria-label="后记操作">···</summary><div className="menu"><a href={'#edit-note/'+p.id}>编辑后记</a><button onClick={()=>{if(confirm('删除这篇后记？'))action(a=>{a.posts=a.posts.filter(x=>x.id!==p.id)})}}>删除后记</button></div></details></div><Review text={p.content}/></section>)}
     <a className="subaction" href={'#note/'+v.id}>＋ Add Postscript</a>
   </div></article>
 }
 const matched=all.filter(v=>{
   const f=a!.films.find(f=>f.id===v.filmId)!
   const content=[f.title,f.english,f.chinese,f.year,f.director,f.genres,v.date,v.review,...a!.posts.filter(p=>p.viewingId===v.id).map(p=>p.content)].join('\n').toLowerCase()
   return content.includes(query.trim().toLowerCase())&&(only==='all'||(only==='fav'?f.favorite:only==='cinema'?v.cinema:!v.cinema))
 }).sort((a,b)=>b.date.localeCompare(a.date))
 const editModes=['new','rewatch','edit','film','note','edit-note']
 const validEditor=page==='new'||(page==='edit-note'?a?.posts:page==='film'||page==='rewatch'?a?.films:all)?.some(x=>x.id===id)
 return <div className="shell" style={props}><header><a className="brand" href="#journal">Film Journal<span>.</span></a><nav aria-label="主导航">{pages.map(([slug,label])=><a key={slug} href={'#'+slug} aria-current={page===slug?'page':undefined}>{label}</a>)}<a className="primary" href="#new">＋ New Entry</a></nav></header>
 <div className="modebar">{logout?<><span>Personal Archive</span>　<button onClick={()=>logout().catch(()=>fail('退出失败，请重试。'))}>退出登录</button></>:<>本机演示档案 <span>仅存于此浏览器</span></>}</div>
 {error&&<p role="alert">{error}</p>}
 {!a?<p role="status">{error?'读取失败':'正在读取档案…'}</p>:page==='journal'&&group?<section><div className="mast"><div><div className="eyebrow">Viewing journal</div><h1>{year}<span>.</span></h1></div><div className="counter">{String(group.count).padStart(2,'0')} <span>films watched</span></div></div>
 <div className="index" id="journal-index"><div><label>年份 <select value={year} onChange={e=>{clearAnchor();setRequestedPage(1);setYear(e.target.value)}}>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>排序 <select value={oldestFirst?'asc':'desc'} onChange={e=>{clearAnchor();setRequestedPage(1);setOldestFirst(e.target.value==='asc')}}><option value="desc">最新在前</option><option value="asc">最早在前</option></select></label></div><div>{Array.from(group.months.keys()).map(m=><button key={m} onClick={()=>{const target=group.months.get(m)![0].id;if(id===target)document.getElementById('v-'+target)?.scrollIntoView();else location.hash='journal/'+target}}>{monthName(m)}</button>)}</div></div>
 {group.count===0&&<div className="empty"><h2>{all.length?'这一年还没有观影记录':'还没有观影记录'}</h2><p>从一部电影和它的观影日期开始，影评可以稍后补上。</p><a className="textlink" href="#new">写下观影记录</a></div>}
 {Array.from(visible.months,([m,items])=><section key={m} id={'m-'+m}><div className="month"><h2>{monthName(m)}.</h2><span>{String(filmCount(group.months.get(m)!)).padStart(2,'0')} films / {year}</span></div>{items.map(entry)}</section>)}
 {visible.total>1&&<div className="pagination" role="navigation" aria-label="档案分页"><button disabled={visible.number===1} onClick={()=>changePage(visible.number-1)}>上一页</button><span aria-live="polite">第 {visible.number} / {visible.total} 页</span><button disabled={visible.number===visible.total} onClick={()=>changePage(visible.number+1)}>下一页</button></div>}</section>:
 editModes.includes(page)&&validEditor?<Editor scope={store.scope} key={page+id} mode={page} id={id??''} archive={a} finish={go} save={save}/>:
 page==='search'?<section><h1>Search Archive.</h1><label className="searchbox">关键词<input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="搜索片名、导演、影评或后记…"/></label>
 <div className="filters">{[['all','全部'],['cinema','院线'],['home','非院线'],['fav','收藏']].map(([s,l])=><button key={s} aria-pressed={only===s} onClick={()=>setOnly(s)}>{l}</button>)}</div><p className="meta">{matched.length} 条观影记录</p>
 {matched.map(v=>{const f=a.films.find(f=>f.id===v.filmId)!;return <a className="result" key={v.id} href={'#journal/'+v.id}><div><strong>{f.title}</strong><p>{[f.chinese,f.director,f.year].filter(Boolean).join(' · ')}</p></div><time>{v.date}</time></a>})}</section>:
 page==='gallery'?<section><div className="row"><h1>Gallery.</h1><label>排序 <select value={sort} onChange={e=>setSort(e.target.value)}><option value="watched">观影日期</option><option value="year">上映年份</option><option value="title">片名</option></select></label></div>
 {galleryFilms.length===0&&<p className="empty">保存第一条观影记录后，电影海报会出现在这里。</p>}<GalleryGrid archive={a} films={galleryFilms.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='year'?b.year.localeCompare(a.year):(latest(b)[0]?.date??'').localeCompare(latest(a)[0]?.date??''))}/></section>:
 page==='settings'?<section className="editor"><h1>Settings.</h1><p className="meta"><a href="https://www.themoviedb.org/" rel="noreferrer" target="_blank">TMDB</a> · This product uses the TMDB API but is not endorsed or certified by TMDB.</p><h2>阅读排版</h2>{([['size','正文字号',14,26,1,'px'],['leading','行高',1.3,2.4,.1,''],['width','正文最大宽度',24,60,1,'em'],['indent','首行缩进',0,3,.5,'em'],['gap','段落间距',0,2,.1,'em']] as const).map(([k,label,min,max,step,unit])=><label className="range" key={k}>{label}<input type="range" min={min} max={max} step={step} value={prefs[k]} onChange={e=>{const next={...prefs,[k]:+e.target.value};setPrefs(next);try{localStorage.setItem(settingsKey,JSON.stringify(next))}catch{fail('阅读偏好未能保存。')}}}/><output>{prefs[k]}{unit}</output></label>)}<Review text={'测试内容'.repeat(18)+'\n\n'+'测试内容'.repeat(14)}/></section>:<p>未找到该记录。 <a href="#journal">返回 Journal</a></p>}
 <footer>Film Journal<span>私人观影档案</span></footer></div>
}
