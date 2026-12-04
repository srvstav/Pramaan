// Fault finder. For each township it learns what a normal month looks like from the township's own
// history, then flags months that break that pattern and names the likely cause.
//
// The method is deliberately simple so that every flag can be explained to a committee:
//  1. Baseline: the median of the previous six months. Solar is already season-adjusted, because its
//     value is output as a share of the expected output for that month in Indore.
//  2. Spread: the median absolute deviation of those months, scaled to match a standard deviation,
//     with a floor of 3% of the baseline so that a very steady history still allows normal variation.
//  3. Score: how many spreads the month sits from the baseline, in the direction that is worse for
//     residents. A score above 3 is a strong signal and above 2 is worth a look.
//  4. Drift: a slow slide over six months (Theil-Sen slope) is flagged even when no single month jumps,
//     which is how dusty panels, weak modules and slowly failing pumps show up.
//  5. Record checks: two records that disagree by more than the tolerance, a failed or missing lab
//     test, or a missing document are flagged directly.
import type { Key, Township } from './model'
import { IND, TOLERANCE, fmt, gradeMonth, monthLabel } from './model'

export interface Anomaly {
  id: string
  key: Key
  month: string
  title: string
  detail: string
  cause: string
  level: 'high' | 'medium'
  score: number
  /** A fault is something going wrong on site; waiting means a record has not come in yet. */
  kind?: 'fault' | 'waiting'
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }
function theilSen(ys: number[]) {
  const sl: number[] = []
  for (let i = 0; i < ys.length; i++) for (let j = i + 1; j < ys.length; j++) sl.push((ys[j] - ys[i]) / (j - i))
  return sl.length ? median(sl) : 0
}

const CAUSE: Record<Key, { jump: string; drift: string }> = {
  water: { jump: 'A sudden rise points to overflowing overhead tanks, a burst line or a new tanker supplier. Check float valves and night flow first.', drift: 'A slow rise points to leaking flush valves and taps across many flats. Flat-wise meters show which towers.' },
  reuse: { jump: 'A sudden fall points to a stopped sewage plant pump or blower, or treated water being drained instead of reused.', drift: 'A slow fall points to clogged filters or a flushing line that has been switched back to fresh water.' },
  energy: { jump: 'A sudden rise points to a pump running continuously, a faulty lift motor or lights left on by a failed timer.', drift: 'A slow rise points to ageing pump motors or timers that drift from the schedule.' },
  solar: { jump: 'A sudden fall points to an inverter failure, a tripped string or a disconnected panel group.', drift: 'A slow fall points to dust on the panels, shade from new growth or weak modules. Cleaning and a string test separate the causes.' },
  waste: { jump: 'A sudden fall points to a composter or shredder breakdown. Zero-input days in the weigh log confirm it.', drift: 'A slow fall points to poorer segregation at source, so more mixed waste goes to the collector.' },
}

export function findAnomalies(t: Township): Anomaly[] {
  const months = t.months.map(m => m.month)
  const graded = months.map(m => gradeMonth(t, m))
  const out: Anomaly[] = []
  for (const k of (Object.keys(IND) as Key[])) {
    const d = IND[k]
    if (graded[0]?.readings[k].na) continue
    const worse = d.lowerIsBetter ? 1 : -1
    const series = graded.map(g => g.readings[k].value)
    months.forEach((m, i) => {
      const r = graded[i].readings[k]
      const rec = t.months[i]
      if (r.flagged && r.gap !== null) out.push({ id: `${k}-${m}-gap`, key: k, month: m, level: 'high', score: 10 + r.gap * 10,
        title: `${d.name}: two records disagree`, detail: `The two records differ by ${fmt(r.gap * 100, 1)}%, above the ${TOLERANCE * 100}% limit. The worse figure is used.`, cause: 'An inspector compares the original bill with the bank payment or meter.' })
      if (k === 'reuse' && rec.stp && rec.stp.labTest !== 'pass') out.push({ id: `${k}-${m}-lab`, key: k, month: m, level: 'high', score: 60, kind: rec.stp.labTest === 'fail' ? 'fault' : 'waiting',
        title: rec.stp.labTest === 'fail' ? 'Treated water failed the lab test' : 'Lab test of treated water still to come',
        detail: rec.stp.labTest === 'fail' ? 'The pollution board lab test is outside the discharge limits, so reuse counts as zero for this month.' : 'Reuse is counted once the pollution board lab test confirms the water meets the limits.',
        cause: 'Check the plant’s blowers, sludge removal and chlorination.' })
      const v = series[i]
      if (v === null) return
      const hist = series.slice(Math.max(0, i - 6), i).filter((x): x is number => x !== null)
      if (hist.length < 3) return
      const base = median(hist)
      const spread = Math.max(1.4826 * median(hist.map(x => Math.abs(x - base))), Math.abs(base) * 0.03)
      const z = ((v - base) / spread) * worse
      if (z > 2) out.push({ id: `${k}-${m}-jump`, key: k, month: m, level: z > 3 ? 'high' : 'medium', score: z,
        title: `${d.name} ${worse > 0 ? 'jumped' : 'dropped'} to ${fmt(v, 0)}`, detail: `The usual level for this township is about ${fmt(base, 0)}${d.unit.startsWith('%') ? '' : ' '}${d.unit}. This month sits ${fmt(z, 1)} times the normal spread away.`, cause: CAUSE[k].jump })
    })
    // Drift over the last six months with readings.
    const tail = series.slice(-6).filter((x): x is number => x !== null)
    if (tail.length >= 5) {
      const slope = theilSen(tail) * worse
      const drift = (slope * (tail.length - 1)) / Math.abs(median(tail))
      if (drift > 0.06) {
        const last = months[series.lastIndexOf(tail[tail.length - 1])]
        out.push({ id: `${k}-drift`, key: k, month: last, level: drift > 0.1 ? 'high' : 'medium', score: 2 + drift * 20,
          title: `${d.name} has been sliding for ${tail.length} months`, detail: `It has moved about ${fmt(drift * 100, 0)}% in the worse direction since ${monthLabel(months[series.indexOf(tail[0])])}, with no single month standing out.`, cause: CAUSE[k].drift })
      }
    }
  }
  // Missing documents in the latest month.
  const last = graded[graded.length - 1]
  if (last) for (const k of Object.keys(IND) as Key[]) if (!last.readings[k].na && last.readings[k].value === null)
    out.push({ id: `${k}-missing`, key: k, month: months[months.length - 1], level: 'medium', score: 2.5, kind: 'waiting', title: `${IND[k].name}: document still to be uploaded`, detail: 'The measure scores E until the document arrives.', cause: 'A reminder goes to the facility manager.' })
  // One finding per measure and month, keeping the strongest. A record failure explains the jump that
  // comes with it, and a drift is dropped when a sharper finding already explains the same measure.
  const best = new Map<string, Anomaly>()
  for (const a of out.sort((x, y) => y.score - x.score)) { const id = a.id.endsWith('-drift') ? a.id : `${a.key}|${a.month}`; if (!best.has(id)) best.set(id, a) }
  const kept = [...best.values()].filter(a => !a.id.endsWith('-drift') || !out.some(o => o.key === a.key && o.level === 'high' && !o.id.endsWith('-drift')))
  return kept.sort((a, b) => b.score - a.score)
}

/** The strongest finding for each measure, for a short summary. */
export function topByMeasure(list: Anomaly[]) {
  const seen = new Set<Key>()
  return list.filter(a => (seen.has(a.key) ? false : (seen.add(a.key), true)))
}
