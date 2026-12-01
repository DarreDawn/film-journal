import {Archive,emptyArchive} from './archive'
function pruneUnwatched(archive:Archive) {
  const watched=new Set(archive.viewings.map(viewing=>viewing.filmId))
  archive.films=archive.films.filter(film=>watched.has(film.id))
}
const database = new Promise<IDBDatabase>((resolve,reject)=>{
  const request = indexedDB.open('film-journal-local-demo-v1',2)
  request.onupgradeneeded = event => {
    if(event.oldVersion===0){request.result.createObjectStore('records');return}
    const store=request.transaction!.objectStore('records')
    const get=store.get('archive')
    get.onsuccess=()=>{if(get.result){pruneUnwatched(get.result);store.put(get.result,'archive')}}
  }
  request.onsuccess = () => {request.result.onversionchange=()=>request.result.close();resolve(request.result)}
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
      try { edit(archive); pruneUnwatched(archive); store.put(archive,'archive') } catch { tx.abort() }
    }
    tx.oncomplete=()=>resolve(archive)
    tx.onabort=()=>reject(tx.error ?? new Error('保存失败'))
    tx.onerror=()=>reject(tx.error)
  })
}
