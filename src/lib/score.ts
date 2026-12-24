// The Pramaan score: how one township's five measures combine into its overall grade.
//
// Each measure is first turned into a 0–100 score on the same scale as the grades (A from 80, B from 65,
// C from 50, D from 35, E below 35). The overall score is a weighted average of those, where the weight
// of each measure reflects how much it affects the lives of the families who live there. A short list
// of serious failures then caps the grade, whatever the average says.
//
// So a township that does well on water, reuse, power and solar but composts little of its wet waste
// lands on a B or C, while a township whose treated water fails the lab test can reach at most a D.
import type { Grade, Key, Reading } from './model'
import { GRADES, IND } from './model'

/**
 * Weight of a measure = 0.4 × money + 0.3 × health and legal + 0.3 × environment, then normalised.
 *
 * Money: the measure's share of the ₹11.5 lakh a year a 1,000-home township in Indore can recover
 *   (water ₹7.3 lakh, electricity ₹3.1 lakh, solar ₹1.05 lakh; reuse savings are already inside the
 *   water bill and wet waste saves nothing under Indore's flat fee).
 * Health and legal: 1 when a failure harms residents' health or breaks a law with penalties, lower when
 *   the harm is indirect. Untreated sewage reused for flushing is the highest; wet waste is a legal duty
 *   for bulk generators under the SWM Rules 2016 and breeds flies and rats when it piles up.
 * Environment: the size of the measure's effect on Indore's water stress and on CO₂.
 *
 * The three factor scores below are our judgement, stated so that judges and committees can challenge
 * them. Once real townships report, the weights can be re-fitted against the faults that were actually
 * fixed and the rupees recovered.
 */
export const FACTORS: Record<Key, { money: number; health: number; env: number; why: string }> = {
  water: { money: 7.3 / 11.45, health: 0.6, env: 0.9, why: 'The largest bill families pay, and Indore draws on stressed groundwater and the distant Narmada supply.' },
  reuse: { money: 0, health: 1.0, env: 0.8, why: 'Poorly treated sewage used for flushing and gardens is a direct health risk, and good reuse cuts fresh water drawn.' },
  energy: { money: 3.1 / 11.45, health: 0.2, env: 0.6, why: 'The second largest bill, and every unit adds 0.727 kg of CO₂ on the Indian grid.' },
  solar: { money: 1.05 / 11.45, health: 0.1, env: 0.5, why: 'Lost solar output already raises the common-area electricity bill, which the power measure counts, so this measure mainly shows whether the panels are the cause.' },
  waste: { money: 0, health: 0.8, env: 0.5, why: 'A legal duty for large townships, and rotting waste brings flies, rats and methane.' },
}
const raw = (k: Key) => 0.4 * FACTORS[k].money + 0.3 * FACTORS[k].health + 0.3 * FACTORS[k].env
export function weightsFor(keys: Key[]) {
  const total = keys.reduce((s, k) => s + raw(k), 0)
  return Object.fromEntries(keys.map(k => [k, raw(k) / total])) as Record<Key, number>
}

/**
 * A weight as a whole percentage for display. Rounds by largest remainder, so the shown weights always
 * add up to exactly 100. The score itself always uses the exact weights.
 */
export function weightPct(w: Partial<Record<Key, number>>, k: Key): number {
  const ks = Object.keys(w) as Key[]
  const exact = ks.map(x => (w[x] ?? 0) * 100)
  const out = exact.map(Math.floor)
  const order = ks.map((_, i) => i).sort((a, b) => (exact[b] - out[b]) - (exact[a] - out[a]))
  const short = 100 - out.reduce((s, x) => s + x, 0)
  for (let i = 0; i < short; i++) out[order[i]]++
  return out[ks.indexOf(k)]
}

/** Score boundaries for A, B, C and D. Below the last is E. */
export const BANDS = [80, 65, 50, 35]
export const gradeOfScore = (s: number): Grade => GRADES[BANDS.findIndex(b => s >= b)] ?? 'E'

/**
 * Turns a measure's value into 0–100. Each grade limit maps to its band boundary, and values in between
 * move smoothly, so 111 litres and 124 litres both give a B but different scores.
 */
export function measureScore(k: Key, v: number | null): number {
  if (v === null || Number.isNaN(v)) return 0
  const { limits: l, lowerIsBetter } = IND[k]
  const dir = lowerIsBetter ? -1 : 1
  const best = l[0] + dir * Math.abs(l[1] - l[0]) * 1.33
  const worst = l[3] - dir * Math.abs(l[3] - l[2]) * 2.33
  const xs = [best, ...l, worst], ys = [100, ...BANDS, 0]
  const pos = (x: number) => x * dir
  if (pos(v) >= pos(xs[0])) return 100
  if (pos(v) <= pos(xs[5])) return 0
  for (let i = 0; i < 5; i++) {
    const a = xs[i], b = xs[i + 1]
    if (pos(v) <= pos(a) && pos(v) >= pos(b)) return ys[i] + ((v - a) / (b - a)) * (ys[i + 1] - ys[i])
  }
  return 0
}

export interface Cap { grade: Grade; reason: string }
export interface ScoreResult {
  score: number
  grade: Grade
  /** The grade the weighted average alone would give. */
  averageGrade: Grade
  caps: Cap[]
  weights: Record<Key, number>
  parts: Record<Key, number>
  /** Measures that cost the most points, largest loss first. */
  drags: Key[]
}

export function scoreTownship(r: Record<Key, Reading>, keys: Key[], labFailed: boolean): ScoreResult {
  const weights = weightsFor(keys)
  const parts = Object.fromEntries(keys.map(k => [k, measureScore(k, r[k].value)])) as Record<Key, number>
  const score = keys.reduce((s, k) => s + weights[k] * parts[k], 0)
  const caps: Cap[] = []
  if (labFailed) caps.push({ grade: 'D', reason: 'treated sewage water failed its pollution board lab test, which puts residents’ health at risk.' })
  if (r.waste && !r.waste.na && r.waste.value !== null && r.waste.value < IND.waste.limits[3]) caps.push({ grade: 'C', reason: 'less than 30% of wet waste is composted on site, which falls short of the legal duty.' })
  const missing = keys.filter(k => r[k].value === null)
  if (missing.length) caps.push({ grade: 'C', reason: `some records are still to come in (${missing.map(k => IND[k].name.toLowerCase()).join(', ')}).` })
  const weak = keys.filter(k => GRADES.indexOf(r[k].grade) >= 3 && r[k].value !== null)
  if (weak.length) caps.push({ grade: 'B', reason: `an A needs every measure at C or better, and ${weak.map(k => IND[k].name.toLowerCase()).join(' and ')} ${weak.length === 1 ? 'is' : 'are'} below that.` })
  const averageGrade = gradeOfScore(score)
  let grade = averageGrade
  for (const c of caps) if (GRADES.indexOf(c.grade) > GRADES.indexOf(grade)) grade = c.grade
  const drags = [...keys].sort((a, b) => weights[b] * (100 - parts[b]) - weights[a] * (100 - parts[a]))
  // Keep only the caps that actually lowered the grade.
  return { score, grade, averageGrade, caps: caps.filter(c => GRADES.indexOf(c.grade) > GRADES.indexOf(averageGrade)), weights, parts, drags }
}
