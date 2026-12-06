// The website's full analytics view: every township, every month, every measure, the grading model
// and its sources, laid out so a judge can check each figure.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Key, QuarterResult, Township } from '../lib/model'
import { FEE_PER_HOME, IND, feeFor, KEYS, MONTH, fmt, gradeMonth, lakh, monthLabel, rupees } from '../lib/model'
import { FACTORS, weightsFor } from '../lib/score'
import { ASSUMPTIONS } from '../lib/assumptions'
import { findAnomalies } from '../lib/anomaly'
import type { Anomaly } from '../lib/anomaly'
import { roundRs } from '../lib/report'
import { useTownships } from '../lib/store'
import { G } from '../ui/bits'
import './analytics.css'
import { Ind3D, Pic } from '../ui/three'
import type { PicName } from '../ui/three'
import { GREEN, greenChange, greenGrade, greenOf } from '../lib/green'
import { GreenLegend, GreenMaps, greenSentence } from '../ui/green'

const W = weightsFor(KEYS)
const MONEY_KEYS: Key[] = ['water', 'energy', 'solar']
const SERIES: Record<string, string> = { water: 'var(--s1)', energy: 'var(--s2)', solar: 'var(--s3)' }
const short = (ym: string) => MONTH[+ym.slice(5) - 1]
/** True when every record for the period is in, so its grade is final. */
const complete = (r: QuarterResult) => KEYS.every(k => r.readings[k].na || r.readings[k].value !== null)

/** Rupees, switching to lakh from ₹1 lakh up. */
const money = (v: number) => (v >= 1e5 ? lakh(v) : roundRs(v))

/** The months whose bills are all in, which the yearly figure averages. */
export function gapMonths(t: Township) {
  return t.months.filter(m => gradeMonth(t, m.month).loss.uncounted.length === 0).map(m => m.month)
}

/** Spend above the A level for a year, from the months whose bills are all in. */
export function yearGap(t: Township) {
  const ms = t.months.map(m => gradeMonth(t, m.month)).filter(r => r.loss.uncounted.length === 0)
  return ms.length ? (ms.reduce((s, r) => s + r.loss.total, 0) / ms.length) * 12 : 0
}

/** Findings grouped by measure: the strongest one, plus the other months that showed the same thing. */
function groupFaults(list: Anomaly[]) {
  const by = new Map<Key, { a: Anomaly; also: string[] }>()
  for (const a of list) { const g = by.get(a.key); if (!g) by.set(a.key, { a, also: [] }); else if (a.month !== g.a.month) g.also.push(a.month) }
  return [...by.values()]
}

/** Width of an element, kept current as it resizes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(640)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export default function Analytics() {
  const all = useTownships()
  const [id, setId] = useState(all[0].id)
  const t = all.find(x => x.id === id) ?? all[0]
  const months = t.months.map(m => m.month)
  const graded = useMemo(() => months.map(m => ({ m, r: gradeMonth(t, m) })), [t])
  const last = graded[graded.length - 1]
  const lastFull = [...graded].reverse().find(g => complete(g.r)) ?? last
  const gap = yearGap(t)
  const found = useMemo(() => findAnomalies(t), [t])
  const faults = groupFaults(found.filter(a => a.kind !== 'waiting'))
  const waiting = found.filter(a => a.kind === 'waiting')
  const flagOf = (k: Key) => faults.find(g => g.a.key === k)
  const toVisit = faults.filter(g => !t.faults.some(f => f.key === g.a.key))
  const waitName = (a: Anomaly) => a.id.endsWith('-lab') ? 'the pollution board lab test' : `the ${IND[a.key].name.toLowerCase()} records`
  const pick = (v: string) => { setId(v); document.getElementById('analytics')?.scrollIntoView({ behavior: 'smooth' }) }
  return (
    <section className="an wrap" id="analytics">
      <h2 className="h2" data-r>Analytics for each township</h2>
      <p className="lead" data-r>This view shows every figure behind a township’s grade: the monthly score, the extra money spent, each reading and the faults found. Select a township to see its figures. All four townships are sample data.</p>

      <nav className="an-jump" aria-label="Analytics sections">
        {[['an-trend', 'Grade and money'], ['an-saving', 'Repair saving'], ['an-read', 'Every reading'], ['an-faults', 'Faults'], ['an-green', 'Green cover'], ['an-ladder', 'Savings and fee'], ['an-compare', 'Compare'], ['an-model', 'Grading model'], ['sources', 'Sources']].map(([h, l]) => <a key={h} href={'#' + h}>{l}</a>)}
      </nav>

      <div className="an-pick" role="tablist" aria-label="Township">
        {all.map(x => <button key={x.id} role="tab" aria-selected={x.id === t.id} className={x.id === t.id ? 'on' : ''} onClick={() => setId(x.id)}>{x.name}<small>{x.homes.toLocaleString('en-IN')} homes</small></button>)}
      </div>

      <div className="an-kpis">
        <div className="kpi kpi-dark"><span>Overall grade for {monthLabel(lastFull.m)}</span><b className="kpi-g">{lastFull.r.overall}</b><small>Weighted score of {Math.round(lastFull.r.score.score)} out of 100</small></div>
        <div className="kpi"><span>Extra spending in {monthLabel(lastFull.m)}</span><b className="num">{roundRs(lastFull.r.loss.total)}</b><small>{lastFull.r.loss.total < 500 ? 'This township spends about what an efficient township would.' : `${rupees(lastFull.r.loss.total / t.homes)} per home more than an efficient township would spend.`}</small></div>
        <div className="kpi"><span>Extra spending over a year</span><b className="num">{money(gap)}</b><small>{rupees(gap / t.homes)} per home: the average month from {monthLabel(gapMonths(t)[0])} to {monthLabel(gapMonths(t)[gapMonths(t).length - 1])}, times 12.</small></div>
        <div className="kpi"><span>Faults identified</span><b className="num">{t.faults.length + toVisit.length}</b><small>{t.faults.length + toVisit.length === 0 ? 'No unusual month was found in the last twelve months.' : `${t.faults.length} confirmed by an inspection on site, and ${toVisit.length} flagged and awaiting an inspection.`}</small></div>
      </div>

      <div className="an-grid" id="an-trend">
        <figure className="an-card">
          <figcaption><b>Score each month</b><span>The line shows the weighted score out of 100, and the shaded bands show the grade each score falls in. The dashed segment ends at a month whose records are not all uploaded yet.</span></figcaption>
          <ScoreChart data={graded} />
        </figure>
        <figure className="an-card">
          <figcaption><b>Extra spending each month</b><span>Each bar is one month, divided by measure. Water above 110 litres per person per day, electricity above 30 units per home and solar output below 90% of the expected output are priced at this township’s own water and electricity rates.</span></figcaption>
          <MoneyChart data={graded} name={t.name} />
          <ul className="an-legend">{MONEY_KEYS.filter(k => !graded[0]?.r.readings[k].na).map(k => <li key={k}><i style={{ background: SERIES[k] }} />{IND[k].name}</li>)}</ul>
        </figure>
      </div>

      <figure className="an-card an-wide" id="an-read">
        <figcaption><b>Readings for the last six months</b><span>Each cell shows a measure’s value and its grade for one month. A dash means the record for that month has not been uploaded yet.</span></figcaption>
        <ReadingsTable t={t} data={graded.slice(-6)} />
      </figure>

      <figure className="an-card an-wide" id="an-faults">
        <figcaption><b>Faults, from detection to repair</b><span>The fault finder compares each month with the township’s own previous six months and checks whether each pair of records agrees. A flagged month leads to an inspection, and only faults the inspector confirms appear in the residents’ list of repairs, each with its yearly cost.</span></figcaption>
        {t.faults.length + toVisit.length ? <ul className="an-faults">
          {t.faults.map(f => { const g = flagOf(f.key); return <li key={f.id}><span className="mc-i"><Ind3D k={f.key} /></span><div><b>{f.title}</b><p>{f.found}</p><small>{g ? `Flagged by the finder: ${g.a.title.toLowerCase()}. ` : ''}Repair: {f.fix} Fixing it saves {lakh(f.rupeesPerYear)} a year, and the repair costs {lakh(f.repairRs)} once.</small></div><span className={`an-lv ${f.fixed ? 'medium' : 'high'}`}>{f.fixed ? 'Fixed' : 'Confirmed'}</span></li> })}
          {toVisit.map(({ a, also }) => <li key={a.id}><span className="mc-i"><Ind3D k={a.key} /></span><div><b>{a.title}</b><p>{a.detail}</p><small>{monthLabel(a.month)}{also.length ? `, also ${also.map(monthLabel).join(', ')}` : ''} · {a.cause}</small></div><span className="an-lv medium">Awaiting inspection</span></li>)}
        </ul>
          : <p className="an-note">No unusual month was found in {t.name}’s last twelve months.</p>}
        {waiting.length > 0 && <p className="an-wait"><b>Records not yet uploaded.</b> {waiting.map(waitName).join(' and ').replace(/^t/, 'T')} for {monthLabel(waiting[0].month)} {waiting.length > 1 || waitName(waiting[0]).endsWith('records') ? 'are' : 'is'} still to come. A missing record is not a fault, but the month’s grade remains provisional until the record is uploaded.</p>}
      </figure>

      <Green t={t} />
      <BeforeAfter t={t} />
      <Ladder t={t} gap={gap} />
      <Compare all={all} onPick={pick} />
      <Model />
      <Sources />
    </section>
  )
}

/** Green cover from two satellite images a year apart, graded on the change. */
function Green({ t }: { t: Township }) {
  const g = greenOf(t.id)
  if (!g) return null
  const c = greenChange(g)
  return (
    <figure className="an-card an-wide" id="an-green">
      <figcaption><b>Green cover</b><span>Green cover is read from two cloud-free Sentinel-2 satellite images of the township taken in the same season a year apart. A 10 m square counts as green when its vegetation index (NDVI) is 0.4 or more. The grade follows the change: A if the cover held or grew, B for a fall of up to 2 points, C up to 5, D up to 10 and E beyond. It is graded on its own and will join the weighted score after a year of readings has been checked on site.</span></figcaption>
      <GreenMaps id={t.id} g={g} />
      <GreenLegend />
      <div className="gc-nums">
        <div className="kpi"><span>Green cover now</span><b className="num">{fmt(g.after.coverPct, 1)}%</b><small>of {fmt(g.areaHa, 1)} hectares inside the boundary</small></div>
        <div className="kpi"><span>Change in a year</span><b className="num">{c > 0 ? '+' : ''}{fmt(c, 1)} points</b><small>{greenSentence(t.name, g)}</small></div>
        <div className="kpi"><span>Grade</span><b className="num">{greenGrade(c)}</b><small>Graded on the change, separately from the overall grade.</small></div>
      </div>
      <p className="gc-note">The maps are drawn from the sample readings to show how the result is presented. They are not real satellite images.</p>
    </figure>
  )
}

/** Shifts a YYYY-MM month by n months. */
const addMonths = (ym: string, n: number) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

/** Litres per person a day and the average price per kL over a set of months, from the water bills. */
function waterOver(t: Township, months: string[]) {
  const docs = t.months.filter(m => months.includes(m.month) && m.water)
  if (docs.length !== months.length) return null
  const kl = docs.reduce((s, m) => s + m.water!.municipalKl + m.water!.tankerKl, 0)
  const rs = docs.reduce((s, m) => s + m.water!.municipalRs + m.water!.tankerRs, 0)
  const days = docs.reduce((s, m) => s + new Date(+m.month.slice(0, 4), +m.month.slice(5), 0).getDate(), 0)
  return { lpd: (kl * 1000) / (t.residents * days), rate: rs / kl }
}

/** For a repaired water fault: the bills for the three months before and after the repair, and the saving they show. */
function BeforeAfter({ t }: { t: Township }) {
  const f = t.faults.find(x => x.fixed && x.fixedMonth && x.key === 'water')
  if (!f) return null
  const before = [-3, -2, -1].map(n => addMonths(f.fixedMonth!, n)), after = [0, 1, 2].map(n => addMonths(f.fixedMonth!, n))
  const b = waterOver(t, before), a = waterOver(t, after)
  if (!b || !a) return null
  const litres = b.lpd - a.lpd
  const klMonth = (litres * t.residents * 30) / 1000
  const month = klMonth * a.rate, year = month * 12
  const kept = year / t.homes - FEE_PER_HOME
  const range = (ms: string[]) => `${monthLabel(ms[0])} to ${monthLabel(ms[2])}`
  return (
    <figure className="an-card an-wide" id="an-saving">
      <figcaption><b>What the repair saved</b><span>{t.name} replaced its overflowing tank valves in {monthLabel(f.fixedMonth!)}. The saving is worked out from its water bills for the three months before and the three months after the repair, per person, so a change in the number of residents does not affect it.</span></figcaption>
      <div className="an-ba">
        <div className="kpi"><span>Before the repair, {range(before)}</span><b className="num">{fmt(b.lpd, 0)} L</b><small>per person per day</small></div>
        <div className="kpi"><span>After the repair, {range(after)}</span><b className="num">{fmt(a.lpd, 0)} L</b><small>per person per day</small></div>
        <div className="kpi kpi-dark"><span>Saved per home</span><b className="num kpi-g">{rupees(month / t.homes)}</b><small>a month, which is {rupees(year / t.homes)} a year</small></div>
      </div>
      <p className="an-note">The drop is {fmt(litres, 0)} litres per person per day. For {t.residents.toLocaleString('en-IN')} residents over 30 days, that is {fmt(klMonth, 0)} kL a month, which at this township’s average water price of ₹{fmt(a.rate, 2)} per kL is {roundRs(month)} a month and {money(year)} a year. The repair cost {money(f.repairRs)} once, so it paid for itself within {Math.max(1, Math.ceil(f.repairRs / month))} {Math.ceil(f.repairRs / month) === 1 ? 'month' : 'months'}. After Pramaan’s fee of {rupees(FEE_PER_HOME)} per home a year, each home keeps {rupees(kept)} a year from this repair alone.</p>
    </figure>
  )
}

/** The chain from money wasted to what each family keeps, for one township, so every rupee claim can be traced. */
function Ladder({ t, gap: gapAll }: { t: Township; gap: number }) {
  // For a township that has already repaired a fault, the gap is taken from the months before the repair.
  const fixedF = t.faults.find(f => f.fixed && f.fixedMonth)
  const pre = fixedF ? t.months.filter(m => m.month < fixedF.fixedMonth!).map(m => gradeMonth(t, m.month)).filter(r => r.loss.uncounted.length === 0) : []
  const gap = pre.length ? (pre.reduce((s, r) => s + r.loss.total, 0) / pre.length) * 12 : gapAll
  const confirmed = t.faults.reduce((s, f) => s + f.rupeesPerYear, 0)
  const repair = t.faults.reduce((s, f) => s + f.repairRs, 0)
  const inspected = t.faults.length > 0
  // Before an inspection nothing is counted as saved, so the outcome is shown as an estimate: half the gap,
  // which is what the Narmada Greens inspection confirmed.
  const basis = inspected ? confirmed : gap / 2
  const fee = feeFor(t.homes)
  const net1 = basis - repair - fee, net2 = basis - fee
  const est = inspected ? '' : ', if half is confirmed'
  const rows: [string, number, string][] = [
    [pre.length ? 'Extra spending over a year, before the repair' : 'Extra spending over a year', gap, 'What this township spends in a year beyond what an efficient (grade A) township of the same size would pay, at its own rates.'],
    ['Confirmed by inspection', confirmed, inspected ? `The yearly cost of the ${t.faults.length} ${t.faults.length === 1 ? 'fault' : 'faults'} an inspector confirmed, each priced at the township’s rates. This is the part that repairs can recover.` : 'This township has not been inspected yet. The first inspection will set this figure.'],
    ['Not yet explained', Math.max(0, gap - confirmed), 'The part of the extra spending that no confirmed fault explains yet. The fault finder continues to check it every month.'],
  ]
  const Net = ({ label, v }: { label: string; v: number }) => v >= 0
    ? <div className="pos"><small>{label}{est}</small><b className="num">{money(v)}</b><em>{rupees(v / t.homes)} a home</em></div>
    : <div className="cost"><small>Cost of a verified grade{est}</small><b className="num">{money(-v)}</b><em>{rupees(-v / t.homes)} per home a year, paid for a verified grade that buyers and banks can rely on</em></div>
  return (
    <figure className="an-card an-wide" id="an-ladder">
      <figcaption><b>How much families keep</b><span>This chain shows how each rupee figure for this township is calculated. The ₹11.5 lakh on the home page is a planning estimate for a typical 1,000-home township; the figures here are calculated from this township’s own bills. The fee is a flat {rupees(FEE_PER_HOME)} per home a year, paid by the residents’ association.</span></figcaption>
      <div className="lad">
        <ol className="lad-rows">{rows.map(([h, v, p]) => <li key={h}><div><b>{h}</b><p>{p}</p></div><span className="num">{money(v)}</span></li>)}</ol>
        <div className="lad-net">
          <div><small>One-time repair cost</small><b className="num">{inspected ? `−${money(repair)}` : 'After inspection'}</b></div>
          <div><small>Pramaan fee per year</small><b className="num">−{money(fee)}</b><em>{rupees(FEE_PER_HOME)} per home</em></div>
          {inspected ? <Net label="Saving kept by residents in the first year" v={net1} /> : <Net label="Saving kept by residents per year" v={net2} />}
          {inspected && <Net label="Saving kept by residents in each later year" v={net2} />}
        </div>
      </div>
      <p className="an-note">{net2 < 0
        ? `${t.name} already spends close to what an efficient township would, so there is little waste to recover. For this township, the fee pays for a verified grade that buyers and banks can rely on, and it saves little money.`
        : !inspected
          ? `${t.name} has not been inspected yet, so nothing is counted as saved. The figures on the right assume the inspection confirms half the gap, as it did at Narmada Greens.`
          : `Fixing what the inspector confirmed recovers ${Math.min(100, Math.round((confirmed / gap) * 100))}% of the extra spending. The repairs pay for themselves in about ${Math.max(1, Math.round((repair / confirmed) * 12))} months.`}</p>
    </figure>
  )
}

/* ---------- charts ---------- */

type Row = { m: string; r: QuarterResult }

function ScoreChart({ data }: { data: Row[] }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hi, setHi] = useState<number | null>(null)
  const h = 240, pl = 34, pr = 14, pt = 12, pb = 28
  const x = (i: number) => pl + (i * (w - pl - pr)) / Math.max(1, data.length - 1)
  const y = (v: number) => pt + (1 - v / 100) * (h - pt - pb)
  const bands = [[80, 100, 'A'], [65, 80, 'B'], [50, 65, 'C'], [35, 50, 'D'], [0, 35, 'E']] as const
  const lastDone = data.reduce((j, p, i) => (complete(p.r) ? i : j), 0)
  const d = data.slice(0, lastDone + 1).map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.r.score.score)}`).join('')
  const dTail = data.slice(lastDone).map((p, i) => `${i ? 'L' : 'M'}${x(lastDone + i)},${y(p.r.score.score)}`).join('')
  return (
    <div ref={ref} className="an-fig" onPointerLeave={() => setHi(null)}
      onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - pl) / (w - pl - pr)) * (data.length - 1)); setHi(Math.max(0, Math.min(data.length - 1, i))) }}>
      <svg width={w} height={h} role="img" aria-label={`Monthly score from ${monthLabel(data[0].m)} to ${monthLabel(data[data.length - 1].m)}`}>
        {bands.map(([a, b, g], i) => <g key={g}><rect x={pl} y={y(b)} width={w - pl - pr} height={y(a) - y(b)} fill={i % 2 ? 'var(--band-2)' : 'var(--band-1)'} /><text x={pl - 10} y={(y(a) + y(b)) / 2 + 4} className="an-ax" textAnchor="end">{g}</text></g>)}
        {data.map((p, i) => (w > 520 || i % 2 === 0) && <text key={p.m} x={x(i)} y={h - 8} className="an-ax" textAnchor="middle">{short(p.m)}</text>)}
        <path d={d} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {lastDone < data.length - 1 && <path d={dTail} fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />}
        {data.map((p, i) => <circle key={p.m} cx={x(i)} cy={y(p.r.score.score)} r={hi === i ? 6 : 4} fill={complete(p.r) ? 'var(--ink)' : '#fff'} stroke={complete(p.r) ? '#fff' : 'var(--ink)'} strokeWidth="2" />)}
        {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={pt} y2={h - pb} stroke="var(--ink-3)" strokeDasharray="3 3" />}
      </svg>
      {hi !== null && <div className="an-tip" style={{ left: Math.min(w - 170, Math.max(0, x(hi) - 80)) }}><b>{monthLabel(data[hi].m)}</b><span>Score {Math.round(data[hi].r.score.score)}, grade {data[hi].r.overall}</span>{!complete(data[hi].r) && <small>Provisional: some records are not uploaded yet, and a missing record scores zero.</small>}{data[hi].r.score.caps[0] && data[hi].r.overall !== data[hi].r.score.averageGrade && <small>Held at {data[hi].r.overall} because {data[hi].r.score.caps.find(c => c.grade === data[hi].r.overall)?.reason}</small>}</div>}
    </div>
  )
}

function MoneyChart({ data, name }: { data: Row[]; name: string }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hi, setHi] = useState<number | null>(null)
  const h = 240, pl = 48, pr = 8, pt = 12, pb = 28
  const top = Math.max(1000, ...data.map(p => p.r.loss.total)); const unit = top > 100000 ? 50000 : top > 20000 ? 20000 : 5000; const max = Math.ceil(top / unit) * unit
  const step = (w - pl - pr) / data.length, bw = Math.max(8, Math.min(34, step - 10))
  const y = (v: number) => pt + (1 - v / max) * (h - pt - pb)
  const ticks = Array.from({ length: max / unit + 1 }, (_, i) => i * unit)
  return (
    <div ref={ref} className="an-fig" onPointerLeave={() => setHi(null)}>
      {data.every(p => p.r.loss.total < 500) && <p className="an-empty"><b>This township had no extra spending in any month.</b> In every month, {name} used no more water or electricity than an efficient (grade A) township of the same size.</p>}
      <svg width={w} height={h} role="img" aria-label="Money spent above the A-grade level each month">
        {ticks.map(v => <g key={v}><line x1={pl} x2={w - pr} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={pl - 8} y={y(v) + 4} className="an-ax" textAnchor="end">{v ? `₹${v / 1000}k` : '₹0'}</text></g>)}
        {data.map((p, i) => {
          let base = 0
          const cx = pl + step * i + step / 2
          return (
            <g key={p.m} onPointerEnter={() => setHi(i)}>
              <rect x={pl + step * i} y={pt} width={step} height={h - pt - pb} fill="transparent" />
              {MONEY_KEYS.map(k => { const v = p.r.loss.byKey[k] ?? 0; if (v < 1) return null; const y0 = y(base), y1 = y(base + v); base += v
                return <rect key={k} x={cx - bw / 2} y={y1} width={bw} height={Math.max(0, y0 - y1 - 2)} rx="3" fill={SERIES[k]} opacity={hi === null || hi === i ? 1 : 0.45} /> })}
              {(w > 520 || i % 2 === 0) && <text x={cx} y={h - 8} className="an-ax" textAnchor="middle">{short(p.m)}</text>}
            </g>
          )
        })}
      </svg>
      {hi !== null && <div className="an-tip" style={{ left: Math.min(w - 190, Math.max(0, pl + step * hi + step / 2 - 90)) }}>
        <b>{monthLabel(data[hi].m)} · {roundRs(data[hi].r.loss.total)}</b>
        {MONEY_KEYS.map(k => <span key={k}><i style={{ background: SERIES[k] }} />{IND[k].short} {data[hi].r.loss.byKey[k] === null ? 'not in yet' : roundRs(data[hi].r.loss.byKey[k]!)}</span>)}
      </div>}
    </div>
  )
}

function ReadingsTable({ t, data }: { t: Township; data: Row[] }) {
  const keys = KEYS.filter(k => !data[0]?.r.readings[k].na)
  return (
    <div className="scroll">
      <table className="an-t">
        <thead><tr><th>Measure</th>{data.map(p => <th key={p.m} className="r">{short(p.m)}</th>)}<th className="r">Weight</th></tr></thead>
        <tbody>
          {keys.map(k => (
            <tr key={k}>
              <td><span className="an-m"><Ind3D k={k} /><span>{IND[k].name}<small>{IND[k].unit}</small></span></span></td>
              {data.map(p => { const r = p.r.readings[k]; return <td key={p.m} className="r"><span className="an-v"><span className="num">{r.value === null ? '–' : fmt(r.value, 0)}</span><G g={r.grade} /></span></td> })}
              <td className="r num">{Math.round(W[k] * 100)}%</td>
            </tr>))}
          <tr className="an-tot"><td>Overall</td>{data.map(p => <td key={p.m} className="r"><span className="an-v"><span className="num">{Math.round(p.r.score.score)}</span><G g={p.r.overall} /></span></td>)}<td className="r" /></tr>
        </tbody>
      </table>
      {t.solarKw === 0 && <p className="an-note">{t.name} has no rooftop solar, so solar is left out and the other four weights are scaled up.</p>}
    </div>
  )
}

/* ---------- comparison, model, sources ---------- */

function Compare({ all, onPick }: { all: Township[]; onPick: (id: string) => void }) {
  const rows = all.map(t => {
    const ms = t.months.map(m => gradeMonth(t, m.month))
    const r = [...ms].reverse().find(complete) ?? ms[ms.length - 1]
    return { t, r, worst: r.score.drags[0] }
  })
  return (
    <figure className="an-card an-wide" id="an-compare">
      <figcaption><b>The sample townships compared</b><span>Each row shows a township’s latest month for which every record is uploaded. Select a row to open that township above.</span></figcaption>
      <div className="scroll"><table className="an-t">
        <thead><tr><th>Township</th><th className="r">Homes</th><th>Month</th><th className="r">Score</th><th className="r">Grade</th><th className="r">Extra spending a year</th><th className="r">Per home</th><th>Measure that lowers the grade most</th><th className="r">Green cover</th></tr></thead>
        <tbody>{rows.map(({ t, r, worst }) => (
          <tr key={t.id} className="an-row" tabIndex={0} onClick={() => onPick(t.id)} onKeyDown={e => e.key === 'Enter' && onPick(t.id)}><td><b>{t.name}</b></td><td className="r num">{t.homes.toLocaleString('en-IN')}</td><td>{monthLabel(r.quarter)}</td><td className="r num">{Math.round(r.score.score)}</td><td className="r"><G g={r.overall} /></td><td className="r num">{money(yearGap(t))}</td><td className="r num">{rupees(yearGap(t) / t.homes)}</td><td>{IND[worst].name}</td><td className="r">{greenOf(t.id) ? <G g={greenGrade(greenChange(greenOf(t.id)!))} /> : '–'}</td></tr>))}
        </tbody>
      </table></div>
    </figure>
  )
}

function Model() {
  return (
    <figure className="an-card an-wide" id="an-model">
      <figcaption><b>How the five measures are weighted</b><span>Weight = 0.4 × money + 0.3 × health and legal risk + 0.3 × environmental harm, scaled so the five add up to 100%. The money factor comes from the sourced saving estimates. The health and environment factors are the team’s judgement, and they are shown here so that anyone can question them.</span></figcaption>
      <div className="scroll"><table className="an-t">
        <thead><tr><th>Measure</th><th className="r">Money</th><th className="r">Health and legal</th><th className="r">Environment</th><th className="r">Weight</th><th>Why</th></tr></thead>
        <tbody>{KEYS.map(k => (
          <tr key={k}><td><span className="an-m"><Ind3D k={k} /><span>{IND[k].name}</span></span></td><td className="r num">{fmt(FACTORS[k].money, 2)}</td><td className="r num">{fmt(FACTORS[k].health, 1)}</td><td className="r num">{fmt(FACTORS[k].env, 1)}</td><td className="r num"><b>{Math.round(W[k] * 100)}%</b></td><td className="an-why">{FACTORS[k].why}</td></tr>))}
        </tbody>
      </table></div>
      <ul className="an-caps">
        <li><b>A failed sewage lab test</b><span>caps the overall grade at D.</span></li>
        <li><b>Less than 30% of wet waste composted</b><span>caps the overall grade at C.</span></li>
        <li><b>A missing record</b><span>caps the overall grade at C.</span></li>
        <li><b>Any measure graded D or E</b><span>caps the overall grade at B.</span></li>
      </ul>
    </figure>
  )
}

function Sources() {
  return (
    <figure className="an-card an-wide" id="sources">
      <figcaption><b>Rates, assumptions and their sources</b><span>Every rupee figure on this site is calculated from these values.</span></figcaption>
      <div className="scroll"><table className="an-t an-src">
        <thead><tr><th>What</th><th>Value</th><th>Source</th></tr></thead>
        <tbody>{ASSUMPTIONS.map(a => <tr key={a.k}><td><b>{a.k}</b></td><td className="num nowrap">{a.v}</td><td>{a.src}</td></tr>)}
          {KEYS.map(k => <tr key={k}><td><b>{IND[k].name}</b></td><td>{IND[k].primary}</td><td>Checked against {IND[k].check.charAt(0).toLowerCase() + IND[k].check.slice(1)}.</td></tr>)}
          <tr><td><b>{GREEN.name}</b></td><td>{GREEN.primary}</td><td>Checked against {GREEN.check.charAt(0).toLowerCase() + GREEN.check.slice(1)}. Images are free from the European Space Agency’s Copernicus programme.</td></tr>
        </tbody>
      </table></div>
    </figure>
  )
}

export function Built() {
  const items: [PicName, string, string][] = [
    ['receipt', 'Bill reader', 'Reads figures from PDF bills with pdf.js and from photographed bills with Tesseract OCR. The uploader confirms each figure.'],
    ['check', 'Second-record check', 'Checks each figure against its second record and flags the month when they differ by more than 8%.'],
    ['chart', 'Weighted grade', 'Combines the five measures into a score out of 100, weighted by money, health and environment, with four caps for serious failures.'],
    ['money', 'Money model', 'Prices each month’s extra spending beyond the grade A level at the township’s own rates.'],
    ['search', 'Fault finder', 'Flags months that differ sharply from the township’s own six-month history (robust z-score) and slow declines over six months (Theil-Sen slope).'],
    ['phone', 'Resident app', 'Shows each family the monthly report, the evidence behind each number, a WhatsApp share button and an “I doubt this” button.'],
    ['clipboard', 'Committee app', 'Lets the committee upload monthly records, see which are missing, list faults with repair costs and print a QR label.'],
    ['hammer', 'Android build', 'An installable Android app, built automatically with Capacitor after every change.'],
  ]
  return (
    <figure className="an-card an-wide">
      <figcaption><b>What we built</b><span>Every part listed here runs in the working prototype, on sample data stored on the device.</span></figcaption>
      <ol className="an-built">{items.map(([n, h, p]) => <li key={h}><Pic n={n} size={52} /><b>{h}</b><p>{p}</p></li>)}</ol>
    </figure>
  )
}
