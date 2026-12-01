export interface Film {
  id: string; title: string; chinese: string; year: string; director: string;
  genres: string; poster: string; favorite: boolean
}
export interface Viewing {id: string; filmId: string; date: string; cinema: boolean; review: string}
export interface Postscript {id: string; viewingId: string; date: string; content: string}
export interface Archive {films: Film[]; viewings: Viewing[]; posts: Postscript[]}
export const emptyArchive = (): Archive => ({films: [], viewings: [], posts: []})
export const uid = () => crypto.randomUUID()
export function today() {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
export const monthName = (date: string) => new Date(date+'-01T12:00:00').toLocaleString('en-GB',{month:'long'})
export const shortDate = (date: string) => new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+'.'
export function timeline(a: Archive, year: string) {
  const months = new Map<string, Viewing[]>()
  const records = a.viewings.filter(v => v.date.startsWith(year+'-')).reverse().sort((x,y)=>y.date.localeCompare(x.date))
  for (const v of records) {
    const month = v.date.slice(0,7)
    if (!months.has(month)) months.set(month, [])
    months.get(month)!.push(v)
  }
  return {months, count: records.length}
}
const database = new Promise<IDBDatabase>((resolve,reject)=>{
  const request = indexedDB.open('film-journal-local-demo-v1',1)
  request.onupgradeneeded = () => request.result.createObjectStore('records')
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
export async function readArchive(): Promise<Archive> {
  const db = await database
  return new Promise((resolve,reject)=>{
    const req=db.transaction('records').objectStore('records').get('archive')
    req.onsuccess=()=>resolve(req.result ?? emptyArchive())
    req.onerror=()=>reject(req.error)
  })
}
// Read and mutate in one transaction so tabs cannot discard each other's additions.
export async function updateArchive(edit:(a:Archive)=>void):Promise<Archive> {
  const db = await database
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('records','readwrite')
    const store=tx.objectStore('records'), req=store.get('archive')
    let archive:Archive
    req.onsuccess=()=>{
      archive=req.result ?? emptyArchive()
      try { edit(archive); store.put(archive,'archive') } catch { tx.abort() }
    }
    tx.oncomplete=()=>resolve(archive)
    tx.onabort=()=>reject(tx.error ?? new Error('保存失败'))
    tx.onerror=()=>reject(tx.error)
  })
}
