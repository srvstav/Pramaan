import type { ScoreResult } from './score'
import { scoreTownship } from './score'
// Pramaan grading model. Every number on screen is computed here from the documents a township already pays for.

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E'
export const GRADES: Grade[] = ['A', 'B', 'C', 'D', 'E']
export type Key = 'water' | 'reuse' | 'energy' | 'solar' | 'waste'
export const KEYS: Key[] = ['water', 'reuse', 'energy', 'solar', 'waste']
/** Expected yearly output of rooftop solar in Indore, units per kW (installers quote 1,400 to 1,600). */
export const SOLAR_YIELD = 1450
/** Expected units per kW of panels in each month in Indore, January first. An estimate shaped like
 *  PVWatts output for central India: high from March to May, lowest in the July and August monsoon. Sums to SOLAR_YIELD. */
export const SOLAR_MONTHLY = [125, 130, 150, 150, 150, 120, 85, 85, 95, 125, 120, 115]
/** Units a township's panels should produce in a month (YYYY-MM). */
export const solarExpected = (kw: number, ym: string) => kw * SOLAR_MONTHLY[Number(ym.slice(5, 7)) - 1]

/** Sources must agree within this share; otherwise the worse reading is used and the site is flagged for inspection. */
export const TOLERANCE = 0.08

export interface IndicatorDef {
  key: Key
  name: string
  short: string
  unit: string
  lowerIsBetter: boolean
  /** Limits for A, B, C, D. Anything past the last limit is E. */
  limits: [number, number, number, number]
  primary: string
  check: string
  why: string
}

export const IND: Record<Key, IndicatorDef> = {
  water: {
    key: 'water', name: 'Water drawn', short: 'Water', unit: 'litres per person a day', lowerIsBetter: true,
    limits: [110, 125, 135, 150],
    primary: 'Municipal water bill and tanker invoices',
    check: 'Payments for the same bills in the society bank statement',
    why: 'Every family pays for the water the township draws. Leaks and overflowing tanks raise that bill, and flat-wise meters cut use by about 15% in one Bengaluru township.',
  },
  reuse: {
    key: 'reuse', name: 'Water reused', short: 'Reuse', unit: '% of water drawn', lowerIsBetter: false,
    limits: [70, 55, 40, 25],
    primary: 'Monthly report of the sewage treatment plant operator',
    check: 'Pollution board lab test of the treated water',
    why: 'Treated water used for flushing and gardens replaces fresh water that would otherwise be bought.',
  },
  energy: {
    key: 'energy', name: 'Common-area electricity', short: 'Power', unit: 'units per home a month', lowerIsBetter: true,
    limits: [30, 40, 50, 65],
    primary: 'Common-area electricity bill',
    check: 'Payment for the same bill in the society bank statement',
    why: 'Lifts, pumps and lights are paid for by every family through maintenance. The sewage plant has its own meter, so running it never lowers this grade.',
  },
  solar: {
    key: 'solar', name: 'Rooftop solar', short: 'Solar', unit: '% of expected output', lowerIsBetter: false,
    limits: [90, 80, 70, 55],
    primary: 'Solar inverter reading',
    check: 'Solar generation meter reading on the electricity bill',
    why: 'Solar panels the residents paid for lose output to dust, shade and a tripping inverter. Expected output is the panel rating times about 1,450 units per kW a year in Indore.',
  },
  waste: {
    key: 'waste', name: 'Wet waste composted', short: 'Waste', unit: '% of wet waste', lowerIsBetter: false,
    limits: [80, 65, 50, 30],
    primary: 'Composter weigh log and the collector invoice for waste sent out by weight',
    check: 'Payment for the collector invoice in the society bank statement',
    why: 'Large townships must process wet waste on site under the Solid Waste Management Rules 2016. This measure shows whether the township meets that duty.',
  },
}

export function gradeFor(key: Key, v: number | null): Grade {
  if (v === null || Number.isNaN(v)) return 'E'
  const d = IND[key]
  for (let i = 0; i < 4; i++) {
    if (d.lowerIsBetter ? v <= d.limits[i] : v >= d.limits[i]) return GRADES[i]
  }
  return 'E'
}
export const worstOf = (gs: Grade[]): Grade => gs.reduce((w, g) => (GRADES.indexOf(g) > GRADES.indexOf(w) ? g : w), 'A' as Grade)

// ---------- Documents entered each month ----------
export interface MonthDocs {
  month: string // 'YYYY-MM'
  water?: { municipalKl: number; municipalRs: number; tankerKl: number; tankerRs: number; bankRs: number }
  stp?: { reusedKl: number; labTest: 'pass' | 'fail' | 'none' }
  power?: { importKwh: number; exportKwh: number; stpKwh: number; billRs: number; bankRs: number }
  solar?: { inverterKwh: number; meterKwh: number }
  waste?: { compostedT: number; sentT: number; invoiceRs: number; bankRs: number }
}

export interface Township {
  id: string
  name: string
  city: string
  homes: number
  residents: number
  rera: string
  promised: Record<Key, Grade>
  /** Rooftop solar capacity in kW. Zero means no solar is installed. */
  solarKw: number
  months: MonthDocs[]
  faults: Fault[]
  sample: true
}

export interface Fault {
  id: string
  key: Key
  title: string
  found: string
  fix: string
  quantity: string
  rupeesPerYear: number
  /** How far the indicator moves, in its own unit, once the fault is fixed. */
  effect: number
  repairRs: number
  fixed: boolean
}

export interface Reading {
  key: Key
  value: number | null
  grade: Grade
  sourceA: number | null
  sourceB: number | null
  gap: number | null
  flagged: boolean
  missing: string[]
  note: string
  /** True when the township has no rooftop solar, so this measure does not count. */
  na?: boolean
}

export interface QuarterResult {
  quarter: string
  monthsIn: number
  readings: Record<Key, Reading>
  overall: Grade
  /** The measure that costs the most points. */
  weakest: Key[]
  score: ScoreResult
  /** Rupees spent in this period above what an A-grade township of the same size would spend, by measure. */
  loss: Loss
}

/**
 * Money spent above the A-grade level, priced at the township's own bill rates for the same months.
 * Water: litres per person a day above the A limit, times residents and days, at the average rate on the
 * water bill and tanker invoices. Electricity: units per home above the A limit, at the rate on the
 * common-area bill. Solar: units short of 90% of the expected output, which the township then buys from
 * the grid at the same rate. Reuse saves money only by lowering water drawn, which the water figure
 * already counts. Wet waste saves nothing in Indore because the city charges a flat fee per home.
 */
export interface Loss {
  byKey: Record<Key, number | null>
  total: number
  /** Measures whose document is missing, so their cost cannot be counted yet. */
  uncounted: Key[]
}
/** Used only when the electricity bill for the period is missing: MP domestic top slab, FY 2026-27. */
export const POWER_RATE_FALLBACK = 7.24

const days = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate() }
export const quarterOf = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${y}-Q${Math.ceil(m / 3)}` }
export const monthsOfQuarter = (q: string) => { const [y, qq] = q.split('-Q').map(Number); return [1, 2, 3].map(i => `${y}-${String((qq - 1) * 3 + i).padStart(2, '0')}`) }
export const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${MONTH[m - 1]} ${y}` }
export const quarterLabel = (q: string) => { const ms = monthsOfQuarter(q); return `${MONTH[+ms[0].slice(5) - 1]}–${MONTH[+ms[2].slice(5) - 1]} ${q.slice(0, 4)}` }

const gapOf = (a: number, b: number) => (a === 0 && b === 0 ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)))

/** Picks the worse of two readings when they disagree by more than the tolerance. */
function reconcile(key: Key, a: number, b: number) {
  const gap = gapOf(a, b)
  if (gap <= TOLERANCE) return { value: a, gap, flagged: false }
  const worse = IND[key].lowerIsBetter ? Math.max(a, b) : Math.min(a, b)
  return { value: worse, gap, flagged: true }
}

export function gradeQuarter(t: Township, quarter: string): QuarterResult {
  return gradePeriod(t, monthsOfQuarter(quarter), quarter)
}

/** Grades one month, for the monthly resident report. */
export const gradeMonth = (t: Township, month: string) => gradePeriod(t, [month], month)

export function gradePeriod(t: Township, ms: string[], quarter: string): QuarterResult {
  const docs = t.months.filter(m => ms.includes(m.month))
  const nDays = docs.reduce((s, d) => s + days(d.month), 0)
  const r = {} as Record<Key, Reading>
  function empty(key: Key, missing: string[], note: string): Reading { return { key, value: null, grade: 'E', sourceA: null, sourceB: null, gap: null, flagged: false, missing, note } }

  // Water drawn
  {
    const miss = docs.filter(d => !d.water).map(d => monthLabel(d.month))
    if (!docs.length || miss.length) r.water = empty('water', miss, 'A missing water bill scores E until it is uploaded.')
    else {
      const kl = docs.reduce((s, d) => s + d.water!.municipalKl + d.water!.tankerKl, 0)
      const billed = docs.reduce((s, d) => s + d.water!.municipalRs + d.water!.tankerRs, 0)
      const paid = docs.reduce((s, d) => s + d.water!.bankRs, 0)
      const a = (kl * 1000) / (t.residents * nDays)
      const b = a * (paid / billed) // payments imply this much water at the same rates
      const x = reconcile('water', a, b)
      r.water = { key: 'water', value: x.value, grade: gradeFor('water', x.value), sourceA: a, sourceB: b, gap: x.gap, flagged: x.flagged, missing: [],
        note: x.flagged ? 'The society paid for more water than the bills show, which usually means unrecorded tanker loads. The higher figure is used.' : 'Bills and bank payments agree.' }
    }
  }
  // Water reused
  {
    const miss = docs.filter(d => !d.stp || d.stp.labTest === 'none').map(d => monthLabel(d.month))
    if (!docs.length || miss.length || docs.some(d => !d.water)) r.reuse = empty('reuse', miss, 'Reuse counts only with the operator report, a lab test and the water bill for the same month.')
    else {
      const drawn = docs.reduce((s, d) => s + d.water!.municipalKl + d.water!.tankerKl, 0)
      const reported = docs.reduce((s, d) => s + d.stp!.reusedKl, 0)
      const passed = docs.reduce((s, d) => s + (d.stp!.labTest === 'pass' ? d.stp!.reusedKl : 0), 0)
      const a = (reported / drawn) * 100
      const b = (passed / drawn) * 100
      const x = reconcile('reuse', a, b)
      r.reuse = { key: 'reuse', value: x.value, grade: gradeFor('reuse', x.value), sourceA: a, sourceB: b, gap: x.gap, flagged: x.flagged, missing: [],
        note: x.flagged ? 'Treated water from months that failed the lab test is not counted, because it is unsafe to reuse.' : 'Operator report and lab tests agree.' }
    }
  }
  // Energy
  {
    const miss = docs.filter(d => !d.power).map(d => monthLabel(d.month))
    if (!docs.length || miss.length) r.energy = empty('energy', miss, 'A missing electricity bill scores E until it is uploaded.')
    else {
      const net = docs.reduce((s, d) => s + Math.max(0, d.power!.importKwh - d.power!.exportKwh - d.power!.stpKwh), 0)
      const billed = docs.reduce((s, d) => s + d.power!.billRs, 0)
      const paid = docs.reduce((s, d) => s + d.power!.bankRs, 0)
      const a = net / t.homes / docs.length
      const b = a * (paid / billed)
      const x = reconcile('energy', a, b)
      r.energy = { key: 'energy', value: x.value, grade: gradeFor('energy', x.value), sourceA: a, sourceB: b, gap: x.gap, flagged: x.flagged, missing: [],
        note: x.flagged ? 'Bank payments do not match the bills uploaded. The higher consumption is used.' : 'Bills and bank payments agree. Sewage plant energy is excluded.' }
    }
  }
  // Wet waste
  {
    const miss = docs.filter(d => !d.waste).map(d => monthLabel(d.month))
    if (!docs.length || miss.length) r.waste = empty('waste', miss, 'A missing waste log or invoice scores E until it is uploaded.')
    else {
      const comp = docs.reduce((s, d) => s + d.waste!.compostedT, 0)
      const sent = docs.reduce((s, d) => s + d.waste!.sentT, 0)
      const billed = docs.reduce((s, d) => s + d.waste!.invoiceRs, 0)
      const paid = docs.reduce((s, d) => s + d.waste!.bankRs, 0)
      const a = (comp / (comp + sent)) * 100
      const sentPaid = sent * (paid / billed)
      const b = (comp / (comp + sentPaid)) * 100
      const x = reconcile('waste', a, b)
      r.waste = { key: 'waste', value: x.value, grade: gradeFor('waste', x.value), sourceA: a, sourceB: b, gap: x.gap, flagged: x.flagged, missing: [],
        note: x.flagged ? 'The collector was paid for more waste than the invoices show. The lower composting share is used.' : 'Weigh log, invoices and payments agree.' }
    }
  }
  // Rooftop solar
  {
    if (!t.solarKw) r.solar = { ...empty('solar', [], 'No rooftop solar is installed, so this measure is left out of the grade.'), grade: 'A', na: true }
    else {
      const miss = docs.filter(d => !d.solar).map(d => monthLabel(d.month))
      if (!docs.length || miss.length) r.solar = empty('solar', miss, 'A missing solar reading scores E until it is uploaded.')
      else {
        const expected = docs.reduce((s, d) => s + solarExpected(t.solarKw, d.month), 0)
        const a = docs.reduce((s, d) => s + d.solar!.inverterKwh, 0) / expected * 100
        const b = docs.reduce((s, d) => s + d.solar!.meterKwh, 0) / expected * 100
        const x = reconcile('solar', a, b)
        r.solar = { key: 'solar', value: x.value, grade: gradeFor('solar', x.value), sourceA: a, sourceB: b, gap: x.gap, flagged: x.flagged, missing: [],
          note: x.flagged ? 'The inverter shows more output than the generation meter. The lower figure is used.' : 'Inverter and generation meter agree.' }
      }
    }
  }
  const counted = KEYS.filter(k => !r[k].na)
  const s = scoreTownship(r, counted, docs.some(d => d.stp?.labTest === 'fail'))
  return { quarter, monthsIn: docs.length, readings: r, overall: s.grade, weakest: s.drags.slice(0, 1), score: s, loss: lossOf(t, docs, nDays, r) }
}

function lossOf(t: Township, docs: MonthDocs[], nDays: number, r: Record<Key, Reading>): Loss {
  const byKey = { water: null, reuse: 0, energy: null, solar: null, waste: 0 } as Record<Key, number | null>
  const withPower = docs.filter(d => d.power)
  const units = withPower.reduce((s, d) => s + d.power!.importKwh - d.power!.exportKwh, 0)
  const powerRate = units > 0 ? withPower.reduce((s, d) => s + d.power!.billRs, 0) / units : POWER_RATE_FALLBACK
  if (r.water.value !== null) {
    const kl = docs.reduce((s, d) => s + d.water!.municipalKl + d.water!.tankerKl, 0)
    const rate = docs.reduce((s, d) => s + d.water!.municipalRs + d.water!.tankerRs, 0) / kl
    byKey.water = Math.max(0, r.water.value - IND.water.limits[0]) * t.residents * nDays / 1000 * rate
  }
  if (r.energy.value !== null) byKey.energy = Math.max(0, r.energy.value - IND.energy.limits[0]) * t.homes * docs.length * powerRate
  if (r.solar.na) byKey.solar = 0
  else if (r.solar.value !== null) {
    const expected = docs.reduce((s, d) => s + solarExpected(t.solarKw, d.month), 0)
    byKey.solar = Math.max(0, IND.solar.limits[0] - r.solar.value) / 100 * expected * powerRate
  }
  const uncounted = KEYS.filter(k => byKey[k] === null)
  return { byKey, total: KEYS.reduce((s, k) => s + (byKey[k] ?? 0), 0), uncounted }
}

/** Why a measure's money figure is what it is, in one sentence. */
export const LOSS_BASIS: Record<Key, string> = {
  water: 'Water above 110 litres a person a day, priced at this township’s own water bill and tanker invoices.',
  reuse: 'Reuse saves money by lowering the water drawn, so that saving is already counted under water drawn.',
  energy: 'Units above 30 a home, priced at the rate on this township’s common-area electricity bill.',
  solar: 'Units short of 90% of the expected output, which the township then buys from the grid at its bill rate.',
  waste: 'Indore charges a flat waste fee per home, so composting more saves no money. It is a legal duty and a health measure.',
}

export const quartersOf = (t: Township) => [...new Set(t.months.map(m => quarterOf(m.month)))].sort()

// ---------- Money (estimates for a 1,000-home township on Indore municipal water; see the assumption register) ----------
/** Pramaan's fee: a small base for every home, plus a share of the savings an inspection proves.
 *  Pramaan earns more only when it finds real waste, and families keep 80% of every rupee it finds. */
export const FEE_BASE = 300
export const FEE_SHARE = 0.2
export const feeFor = (homes: number, provenRs: number) => homes * FEE_BASE + FEE_SHARE * provenRs
export const BANK_FEE_PER_LOAN = 1200 // proposed price, still to be agreed with a partner bank
export const SAVINGS_PER_HOME = 1150 // ₹7.3 lakh water + ₹3.1 lakh electricity + ₹1.05 lakh solar, per 1,000 homes

export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
export const lakh = (n: number) => '₹' + (n / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' lakh'
export const fmt = (n: number | null, d = 0) => (n === null ? '—' : n.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }))
