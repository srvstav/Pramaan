// The monthly resident report. Pramaan sends the same report to every home, in the app and on WhatsApp.
import { Capacitor } from '@capacitor/core'
import type { Key, QuarterResult, Township } from './model'
import { greenChange, greenGrade, greenOf } from './green'
import { IND, KEYS, fmt, gradeMonth, monthLabel, rupees } from './model'

/** The document behind each measure, as stored in a month's record. */
export const DOC_OF: Record<Key, 'water' | 'stp' | 'power' | 'solar' | 'waste'> = { water: 'water', reuse: 'stp', energy: 'power', solar: 'solar', waste: 'waste' }

const SHORT_UNIT: Record<Key, string> = {
  water: 'L per person a day',
  reuse: '% reused',
  energy: 'units per home',
  solar: '% of expected output',
  waste: '% composted on site',
}
const MISSING: Record<Key, string> = {
  water: 'water bill missing',
  reuse: 'lab test missing',
  energy: 'electricity bill missing',
  solar: 'solar reading missing',
  waste: 'waste records missing',
}

export const latestMonth = (t: Township) => t.months[t.months.length - 1]?.month
/** The latest month with every document in, for showcase views. */
export function latestCompleteMonth(t: Township) {
  for (let i = t.months.length - 1; i >= 0; i--) { const m = t.months[i].month; if (!monthReport(t, m).missing.length) return m }
  return latestMonth(t)
}
export function prevMonth(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
/** Reports go out on the 5th of the following month. */
export function sentOn(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m, 5)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/** One plain sentence on why a period got its grade. */
export function explainGrade(r: QuarterResult) {
  const sc = Math.round(r.score.score)
  const cap = r.score.caps.find(c => c.grade === r.overall)
  if (cap) return `The township scored ${sc} out of 100, which corresponds to grade ${r.score.averageGrade}. The grade is capped at ${r.overall} because ${cap.reason}`
  const k = r.score.drags[0]
  const miss = r.readings[k].value === null
  return `The township scored ${sc} out of 100. ${IND[k].name} ${miss ? 'has no record yet, so it' : ''} lowers the grade the most.`.replace('  ', ' ')
}

export function monthReport(t: Township, month: string) {
  const r = gradeMonth(t, month)
  const rec = t.months.find(m => m.month === month)
  const keys = KEYS.filter(k => !r.readings[k].na)
  const missing = keys.filter(k => r.readings[k].value === null)
  const openFaults = t.faults.filter(f => !f.fixed)
  // Money is read from this month's own bills, so it changes with each month and each township.
  const lostMonth = r.loss.total
  return {
    month, rec, readings: r.readings, overall: r.overall, weakest: r.weakest, keys, missing, score: r.score, why: explainGrade(r),
    openFaults: openFaults.length, fixedFaults: t.faults.length - openFaults.length,
    loss: r.loss, lostMonth, lostPerHome: lostMonth / t.homes,
  }
}

/** The month's money in one sentence, for the app and WhatsApp. */
export function lossSentence(t: Township, lost: number, uncounted: Key[]) {
  const tail = uncounted.length ? ` ${uncounted.map(k => IND[k].name).join(' and ')} cannot be counted until ${uncounted.length === 1 ? 'its document is' : 'their documents are'} uploaded.` : ''
  if (lost < 500) return `Your township spent no more this month than an efficient township would.${tail}`
  return `Your township spent ${rupees(lost / t.homes)} more per home this month than an efficient township would, ${roundRs(lost)} in total.${tail}`
}

export const lineFor = (k: Key, value: number | null) =>
  value === null ? MISSING[k] : `${fmt(value, 0)}${SHORT_UNIT[k].startsWith('%') ? '' : ' '}${SHORT_UNIT[k]}`

/** Rounds a monthly rupee figure the way it is read aloud: ₹61,967 becomes ₹62,000. */
export const roundRs = (n: number) => rupees(n >= 10000 ? Math.round(n / 1000) * 1000 : Math.round(n / 10) * 10)

export function reportUrl(id: string, month: string) {
  return `${location.origin}${location.pathname}#/r/${id}/${month}`
}

export function whatsappText(t: Township, month: string) {
  const x = monthReport(t, month)
  const lines = [
    `*${t.name} · ${monthLabel(month)}*`,
    `Monthly report for all ${t.homes.toLocaleString('en-IN')} homes, from Pramaan.`,
    '',
    ...x.keys.map(k => `${IND[k].name}: ${lineFor(k, x.readings[k].value)} (${x.readings[k].grade})`),
    '',
    `Overall grade: ${x.overall}`,
  ]
  const g = greenOf(t.id)
  if (g) { const c = greenChange(g); lines.splice(lines.length - 2, 0, `Green cover: ${fmt(g.after.coverPct, 1)}% of the land, ${c >= 0 ? 'up' : 'down'} ${fmt(Math.abs(c), 1)} points in a year (${greenGrade(c)}), graded on its own`) }
  lines.push(lossSentence(t, x.lostMonth, x.loss.uncounted))
  if (x.missing.length) lines.push(`${x.missing.length} ${x.missing.length === 1 ? 'document is' : 'documents are'} still to be uploaded.`)
  lines.push('', Capacitor.isNativePlatform()
    ? 'Open the Pramaan app to see every figure and its second record.'
    : `Each figure and its second record: ${reportUrl(t.id, month)}`)
  return lines.join('\n')
}
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`

// ---------- "I doubt this" ----------
/** Doubts from enough residents on one number trigger an inspection. */
export const DOUBTS_FOR_INSPECTION = 5
const DKEY = 'pramaan.doubts.v1'
type Doubts = Record<string, { n: number; mine: boolean }>
function readDoubts(): Doubts { try { return JSON.parse(localStorage.getItem(DKEY) || '{}') } catch { return {} } }
export const doubtId = (id: string, month: string, k: Key) => `${id}|${month}|${k}`
export function getDoubt(id: string): { n: number; mine: boolean } { return readDoubts()[id] ?? { n: 0, mine: false } }
export function toggleDoubt(id: string) {
  const all = readDoubts(); const cur = all[id] ?? { n: 0, mine: false }
  all[id] = cur.mine ? { n: Math.max(0, cur.n - 1), mine: false } : { n: cur.n + 1, mine: true }
  try { localStorage.setItem(DKEY, JSON.stringify(all)) } catch { /* storage unavailable */ }
  return all[id]
}
