// Sample townships. All names and figures are invented for demonstration and are labelled as sample data in the interface.
import type { Fault, Grade, Key, MonthDocs, Township } from './model'

interface Target { water: number; reuse: number; energy: number; waste: number; labFail?: string[]; skipWaste?: string[] }

function rand(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }

function build(homes: number, residents: number, plan: Record<string, Target>, upto: string, seed: number, partial?: { month: string; keep: (keyof MonthDocs)[] }): MonthDocs[] {
  const r = rand(seed)
  const out: MonthDocs[] = []
  for (const [q, t] of Object.entries(plan)) {
    const [y, qq] = q.split('-Q').map(Number)
    for (let i = 1; i <= 3; i++) {
      const month = `${y}-${String((qq - 1) * 3 + i).padStart(2, '0')}`
      if (month > upto) continue
      const d = new Date(y, (qq - 1) * 3 + i, 0).getDate()
      const j = () => 1 + (r() - 0.5) * 0.04
      const kl = Math.round(((t.water * j() * residents * d) / 1000))
      const tankerKl = Math.round(kl * 0.14 / 10) * 10
      const municipalKl = kl - tankerKl
      const municipalRs = municipalKl * 25, tankerRs = tankerKl * 80
      const net = Math.round(t.energy * j() * homes)
      const exportKwh = Math.round(homes * 6 * j()), stpKwh = Math.round(homes * 9 * j())
      const importKwh = net + exportKwh + stpKwh
      const billRs = (importKwh - exportKwh) * 8
      const wet = residents * 0.25 * d / 1000
      const comp = +(wet * (t.waste / 100) * j()).toFixed(1)
      const sent = +(wet - comp).toFixed(1)
      const m: MonthDocs = {
        month,
        water: { municipalKl, municipalRs, tankerKl, tankerRs, bankRs: municipalRs + tankerRs },
        stp: { reusedKl: Math.round(kl * (t.reuse / 100) * j()), labTest: t.labFail?.includes(month) ? 'fail' : 'pass' },
        power: { importKwh, exportKwh, stpKwh, billRs, bankRs: billRs },
        waste: t.skipWaste?.includes(month) ? undefined : { compostedT: comp, sentT: sent, invoiceRs: Math.round(sent * 1500), bankRs: Math.round(sent * 1500) },
      }
      if (partial && partial.month === month) for (const k of ['water', 'stp', 'power', 'waste'] as const) if (!partial.keep.includes(k)) delete m[k]
      out.push(m)
    }
  }
  return out
}

const allA: Record<Key, Grade> = { water: 'A', reuse: 'A', energy: 'A', waste: 'A', green: 'A' }

const narmadaFaults: Fault[] = [
  { id: 'f1', key: 'water', title: 'Overhead tanks overflow at night', found: 'Water drawn ran above similar townships while occupancy was flat. The inspection found float valves stuck open in 9 of 24 tanks.', fix: 'Replace float valves and add an overflow alarm.', quantity: '14,600 kL a year', effect: 11.1, rupeesPerYear: 1168000, repairRs: 120000, fixed: false },
  { id: 'f2', key: 'energy', title: 'Rooftop solar produces 30% below its rating', found: 'Solar export on the electricity bill fell for three months. The inspection found dust on the panels and one inverter tripping daily.', fix: 'Monthly panel cleaning and an inverter repair.', quantity: '54,375 kWh a year', effect: 4.5, rupeesPerYear: 435000, repairRs: 90000, fixed: false },
  { id: 'f3', key: 'energy', title: 'Pumps and corridor lights run on fixed timers', found: 'Common-area use stays high between midnight and 5 am in the monthly bill pattern.', fix: 'Reset timers to occupancy and tank level.', quantity: '38,400 kWh a year', effect: 3.2, rupeesPerYear: 307000, repairRs: 40000, fixed: false },
  { id: 'f4', key: 'waste', title: 'Composter runs at half its capacity', found: 'The weigh log shows half of wet waste going to the collector although the composter is rated for all of it.', fix: 'Train housekeeping to segregate at source and service the shredder.', quantity: '51 tonnes a year', effect: 15.5, rupeesPerYear: 77000, repairRs: 50000, fixed: false },
]

export function sampleTownships(): Township[] {
  return [
    {
      id: 'narmada-greens', name: 'Narmada Greens', city: 'Indore', homes: 1000, residents: 3600, rera: 'P-IND-21-3184', promised: allA, sample: true,
      satellite: { '2026-Q1': [29.1, 28.8], '2026-Q2': [30.2, 30.6], '2026-Q3': [31.2, 30.7] },
      months: build(1000, 3600, {
        '2026-Q1': { water: 131, reuse: 58, energy: 36, waste: 71 },
        '2026-Q2': { water: 127, reuse: 66, energy: 33, waste: 78 },
        '2026-Q3': { water: 122, reuse: 72, energy: 29, waste: 84 },
        '2026-Q4': { water: 119, reuse: 73, energy: 28, waste: 85 },
      }, '2026-11', 7, { month: '2026-11', keep: ['water', 'power'] }),
      faults: narmadaFaults,
    },
    {
      id: 'malwa-heights', name: 'Malwa Heights', city: 'Indore', homes: 640, residents: 2300, rera: 'P-IND-19-2207', promised: allA, sample: true,
      satellite: { '2026-Q1': [22.4, 22.9], '2026-Q2': [21.8, 22.1], '2026-Q3': [22.0, 21.6] },
      months: build(640, 2300, {
        '2026-Q1': { water: 121, reuse: 61, energy: 39, waste: 68 },
        '2026-Q2': { water: 119, reuse: 63, energy: 38, waste: 70 },
        '2026-Q3': { water: 118, reuse: 64, energy: 38, waste: 70, labFail: ['2026-08', '2026-09'] },
      }, '2026-09', 11),
      faults: [],
    },
    {
      id: 'rau-lake', name: 'Rau Lake Residency', city: 'Indore', homes: 420, residents: 1500, rera: 'P-IND-22-4410', sample: true,
      promised: { water: 'B', reuse: 'B', energy: 'A', waste: 'B', green: 'A' },
      satellite: { '2026-Q1': [33.0, 33.5], '2026-Q2': [33.8, 34.1], '2026-Q3': [34.2, 33.9] },
      months: build(420, 1500, {
        '2026-Q1': { water: 109, reuse: 56, energy: 28, waste: 66 },
        '2026-Q2': { water: 108, reuse: 57, energy: 27, waste: 67 },
        '2026-Q3': { water: 108, reuse: 58, energy: 27, waste: 66, skipWaste: ['2026-09'] },
      }, '2026-09', 23),
      faults: [],
    },
  ]
}
