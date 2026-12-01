import {Archive,emptyArchive} from './archive'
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
