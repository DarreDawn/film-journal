export interface Film {
  tmdbId?:number|null; english?:string; releaseDate?:string; language?:string; runtime?:string; countries?:string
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
export function filmCount(viewings: Viewing[]) {
  return new Set(viewings.map(viewing => viewing.filmId)).size
}
function groupMonths(records: Viewing[]) {
  const months = new Map<string, Viewing[]>()
  for (const v of records) {
    const month = v.date.slice(0,7)
    if (!months.has(month)) months.set(month, [])
    months.get(month)!.push(v)
  }
  return months
}

export const journalPageSize = 10
export function timeline(a: Archive, year: string, oldestFirst = false) {
  const records = a.viewings.filter(v => v.date.startsWith(year+'-')).reverse().sort((x,y)=>y.date.localeCompare(x.date))
  if (oldestFirst) records.reverse()
  return {months: groupMonths(records), records, count: filmCount(records)}
}

export function journalPage(records: Viewing[], requested: number) {
  const total = Math.max(1, Math.ceil(records.length / journalPageSize))
  const number = Math.min(Math.max(1, requested), total)
  const start = (number - 1) * journalPageSize
  return {number, total, months: groupMonths(records.slice(start, start + journalPageSize))}
}
