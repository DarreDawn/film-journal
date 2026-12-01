import {createClient} from '@supabase/supabase-js'
import type {Archive} from './archive'
import type {JournalStore} from './App'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://pdbjlikjltdhmtcfivfr.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_4AwikwrAZRPF5LWLl8cVew_JJX2f0hH'
export const supabase = createClient(url,key,{auth:{detectSessionInUrl:false}})

export function cloudStore(userId:string):JournalStore {
  return {
    scope:'fj-cloud-'+new URL(url).hostname+'-'+userId,
    async read(){
      const {data,error}=await supabase.rpc('read_journal')
      if(error) throw error
      return data as Archive
    },
    async save(base,edit){
      const draft=structuredClone(base)
      edit(draft)
      const changes=[]
      const deletions=[]
      for(const collection of ['films','viewings','posts'] as const){
        const previous=new Map(base[collection].map(row=>[row.id,row] as const))
        for(const row of draft[collection]){
          const before=previous.get(row.id)
          previous.delete(row.id)
          if(JSON.stringify(before)!==JSON.stringify(row)) changes.push({collection,before:before??null,after:row})
        }
        for(const row of previous.values()) deletions.push({collection,before:row,after:null})
      }
      const {data,error}=await supabase.rpc('save_journal',{changes:[...changes,...deletions.reverse()]})
      if(error) throw new Error(error.message)
      return data as Archive
    }
  }
}
