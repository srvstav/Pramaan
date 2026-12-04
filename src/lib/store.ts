import { useSyncExternalStore } from 'react'
import type { MonthDocs, Township } from './model'
import { sampleTownships } from './sample'

const KEY = 'pramaan.v4'
let state: Township[] = load()
const subs = new Set<() => void>()

function load(): Township[] {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* storage unavailable */ }
  return sampleTownships()
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage unavailable */ } subs.forEach(f => f()) }

export const store = {
  all: () => state,
  get: (id: string) => state.find(t => t.id === id),
  setMonth(id: string, m: MonthDocs) {
    state = state.map(t => t.id !== id ? t : { ...t, months: [...t.months.filter(x => x.month !== m.month), m].sort((a, b) => a.month.localeCompare(b.month)) })
    save()
  },
  toggleFault(id: string, fid: string) {
    state = state.map(t => t.id !== id ? t : { ...t, faults: t.faults.map(f => f.id === fid ? { ...f, fixed: !f.fixed } : f) })
    save()
  },
  reset() { state = sampleTownships(); save() },
}
export function useTownships() { return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb) }, () => state) }
export function useTownship(id: string) { useTownships(); return store.get(id) }
