// Sample townships. All names and figures are invented for demonstration and are labelled as sample data in the interface.
import type { Fault, Grade, Key, MonthDocs, Township } from './model'
import { solarExpected } from './model'

interface Target { water: number; reuse: number; energy: number; solar: number; waste: number; labFail?: string[]; skipWaste?: string[] }

function rand(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }

function build(homes: number, residents: number, solarKw: number, plan: Record<string, Target>, upto: string, seed: number, partial?: { month: string; keep: (keyof MonthDocs)[]; noLab?: boolean }): MonthDocs[] {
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
      const municipalRs = Math.round(municipalKl * 24.7), tankerRs = tankerKl * 80 // ₹24.70 per kL municipal top slab; ₹80 per kL is a sample tanker invoice price
      const net = Math.round(t.energy * j() * homes)
      const exportKwh = Math.round(homes * 6 * j()), stpKwh = Math.round(homes * 9 * j())
      const importKwh = net + exportKwh + stpKwh
      const billRs = Math.round((importKwh - exportKwh) * 7.24)
      const wet = residents * 0.25 * d / 1000
      const comp = +(wet * (t.waste / 100) * j()).toFixed(1)
      const sent = +(wet - comp).toFixed(1)
      const inverterKwh = Math.round(solarExpected(solarKw, month) * (t.solar / 100) * j())
      const m: MonthDocs = {
        month,
        water: { municipalKl, municipalRs, tankerKl, tankerRs, bankRs: municipalRs + tankerRs },
        stp: { reusedKl: Math.round(kl * (t.reuse / 100) * j()), labTest: t.labFail?.includes(month) ? 'fail' : 'pass' },
        power: { importKwh, exportKwh, stpKwh, billRs, bankRs: billRs },
        solar: solarKw ? { inverterKwh, meterKwh: Math.round(inverterKwh * 0.99) } : undefined,
        waste: t.skipWaste?.includes(month) ? undefined : { compostedT: comp, sentT: sent, invoiceRs: Math.round(sent * 1500), bankRs: Math.round(sent * 1500) },
      }
      if (partial && partial.month === month) for (const k of ['water', 'stp', 'power', 'solar', 'waste'] as const) if (!partial.keep.includes(k)) delete m[k]
      if (partial && partial.month === month && partial.noLab && m.stp) m.stp.labTest = 'none'
      out.push(m)
    }
  }
  return out
}

const allA: Record<Key, Grade> = { water: 'A', reuse: 'A', energy: 'A', solar: 'A', waste: 'A' }

// Rupee values use Indore municipal water at ₹24.70 per kL and electricity at ₹7.24 per unit.
const narmadaFaults: Fault[] = [
  { id: 'f1', key: 'water', title: 'Overhead tanks overflow at night', found: 'Water drawn ran above similar townships while occupancy was flat. The inspection found float valves stuck open in 9 of 24 tanks.', fix: 'Replace float valves and add an overflow alarm.', quantity: '14,600 kL a year', effect: 11.1, rupeesPerYear: 360600, repairRs: 120000, fixed: false },
  { id: 'f2', key: 'solar', title: 'Rooftop solar gives about 72% of its expected output', found: 'The inverter and the generation meter both fell for three months. The inspection found dust on the panels and inverter 2 tripping daily.', fix: 'Monthly panel cleaning and an inverter repair.', quantity: '14,500 units a year', effect: 10, rupeesPerYear: 105000, repairRs: 60000, fixed: false },
  { id: 'f3', key: 'energy', title: 'Pumps and corridor lights run on fixed timers', found: 'Common-area use stays high between midnight and 5 am in the monthly bill pattern.', fix: 'Reset timers to occupancy and tank level.', quantity: '38,400 units a year', effect: 3.2, rupeesPerYear: 278000, repairRs: 40000, fixed: false },
  { id: 'f4', key: 'waste', title: 'Composter handles only about 60% of wet waste', found: 'The weigh log shows about 40% of the wet waste going to the collector, while the composter is rated for all of it.', fix: 'Train housekeeping to separate waste at source and service the shredder.', quantity: '51 tonnes a year', effect: 15.5, rupeesPerYear: 0, repairRs: 50000, fixed: false },
]

const malwaFaults: Fault[] = [
  { id: 'm1', key: 'reuse', title: 'Sewage plant fails its lab test', found: 'The pollution board lab test failed in August, September and October. The inspection found one aeration blower out of service, so the sewage is not fully treated.', fix: 'Repair the aeration blower and retest the treated water.', quantity: '3 failed tests', effect: 0, rupeesPerYear: 0, repairRs: 180000, fixed: false },
  { id: 'm2', key: 'water', title: 'An underground pipe leaks between the sump and tower C', found: 'Water drawn rose every month at a flat occupancy. The night flow test showed the bulk meter moving between midnight and 4 am.', fix: 'Repair the leaking section of the pipe.', quantity: '12,600 kL a year', effect: 15, rupeesPerYear: 360000, repairRs: 150000, fixed: false },
  { id: 'm3', key: 'energy', title: 'Lift and corridor lights run all night', found: 'Common-area electricity is 49 units per home a month, well above similar townships. The inspection found no timers on corridor lights and two lifts that never enter standby.', fix: 'Fit timers on corridor lights and enable lift standby mode.', quantity: '58,000 units a year', effect: 7.5, rupeesPerYear: 420000, repairRs: 90000, fixed: false },
]

// Shipra Vihar fixed its overflowing tanks in July 2026, so its bills show the saving before and after the repair.
const shipraFaults: Fault[] = [
  { id: 's1', key: 'water', title: 'Overhead tanks overflowed at night', found: 'Water drawn was about 128 litres per person a day from January to June 2026. The inspection found float valves stuck open in 7 of 20 tanks.', fix: 'The float valves were replaced in July 2026 and an overflow alarm was fitted.', quantity: '18,500 kL a year', effect: 17, rupeesPerYear: 592000, repairRs: 90000, fixed: true, fixedMonth: '2026-07' },
]

export function sampleTownships(): Township[] {
  return [
    {
      id: 'narmada-greens', name: 'Narmada Greens', city: 'Indore', homes: 1000, residents: 3600, rera: 'P-IND-21-3184', promised: allA, sample: true,
      solarKw: 100,
      months: build(1000, 3600, 100, {
        '2026-Q1': { water: 134, reuse: 58, energy: 41, solar: 86, waste: 55 },
        '2026-Q2': { water: 129, reuse: 64, energy: 38, solar: 80, waste: 58 },
        '2026-Q3': { water: 124, reuse: 70, energy: 36, solar: 76, waste: 61 },
        '2026-Q4': { water: 120, reuse: 72, energy: 34, solar: 72, waste: 62 },
      }, '2026-11', 7, { month: '2026-11', keep: ['water', 'stp', 'power', 'solar'], noLab: true }),
      faults: narmadaFaults,
    },
    {
      id: 'malwa-heights', name: 'Malwa Heights', city: 'Indore', homes: 640, residents: 2300, rera: 'P-IND-19-2207', promised: allA, sample: true,
      solarKw: 60,
      months: build(640, 2300, 60, {
        '2026-Q1': { water: 141, reuse: 48, energy: 47, solar: 74, waste: 46 },
        '2026-Q2': { water: 143, reuse: 46, energy: 48, solar: 70, waste: 45 },
        '2026-Q3': { water: 145, reuse: 44, energy: 49, solar: 68, waste: 44, labFail: ['2026-08', '2026-09'] },
        '2026-Q4': { water: 146, reuse: 43, energy: 49, solar: 66, waste: 44, labFail: ['2026-10'] },
      }, '2026-11', 11),
      faults: malwaFaults,
    },
    {
      id: 'shipra-vihar', name: 'Shipra Vihar', city: 'Indore', homes: 800, residents: 2900, rera: 'P-IND-20-2861', promised: allA, sample: true,
      solarKw: 80,
      months: build(800, 2900, 80, {
        '2026-Q1': { water: 128, reuse: 66, energy: 29, solar: 91, waste: 72 },
        '2026-Q2': { water: 128, reuse: 66, energy: 29, solar: 91, waste: 73 },
        '2026-Q3': { water: 111, reuse: 72, energy: 29, solar: 92, waste: 82 },
        '2026-Q4': { water: 111, reuse: 73, energy: 29, solar: 92, waste: 83 },
      }, '2026-11', 31),
      faults: shipraFaults,
    },
    {
      id: 'rau-lake', name: 'Rau Lake Residency', city: 'Indore', homes: 420, residents: 1500, rera: 'P-IND-22-4410', sample: true,
      promised: allA,
      solarKw: 0,
      months: build(420, 1500, 0, {
        '2026-Q1': { water: 107, reuse: 72, energy: 28, solar: 0, waste: 84 },
        '2026-Q2': { water: 106, reuse: 73, energy: 28, solar: 0, waste: 85 },
        '2026-Q3': { water: 105, reuse: 74, energy: 27, solar: 0, waste: 85 },
        '2026-Q4': { water: 105, reuse: 74, energy: 27, solar: 0, waste: 86 },
      }, '2026-11', 23),
      faults: [],
    },
  ]
}
