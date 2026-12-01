import React,{useEffect,useMemo,useState} from 'react'
import ReactDOM from 'react-dom'
import App from './App'
import {cloudStore,supabase} from './cloud'

function CloudJournal(){
  const [user,setUser]=useState<string|null|undefined>(undefined)
  const [email,setEmail]=useState(''), [password,setPassword]=useState('')
  const [busy,setBusy]=useState(false), [error,setError]=useState('')
  useEffect(()=>{
    const {data}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user.id??null))
    return ()=>data.subscription.unsubscribe()
  },[])
  const store=useMemo(()=>user?cloudStore(user):null,[user])
  async function login(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('')
    try{
      const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password})
      if(error) throw error
      setPassword('')
    } catch {setError('登录失败，请检查网络、邮箱和密码。')}
    finally{setBusy(false)}
  }
  async function logout(){
    const {error}=await supabase.auth.signOut({scope:'local'})
    if(error) throw error
    location.hash='journal'
  }
  if(store)return <App key={store.scope} store={store} logout={logout}/>
  return <div className="shell"><header><span className="brand">Film Journal.</span></header>
    {user===undefined?<p role="status">正在读取登录状态…</p>:
    <section className="editor"><h1>Sign in.</h1><form onSubmit={login}>
      <fieldset><legend>私人观影档案</legend><div className="fields">
        <label>邮箱<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
        <label>密码<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      </div></fieldset><button className="primary" disabled={busy}>{busy?'正在登录…':'登录'}</button>
      {error&&<p role="alert">{error}</p>}</form></section>}</div>
}
ReactDOM.render(<CloudJournal/>,document.getElementById('root'))
