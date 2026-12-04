// The website's full analytics view: every township, every month, every measure, the grading model
// and its sources, laid out so a judge can check each figure.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Key, QuarterResult, Township } from '../lib/model'
import { FEE_BASE, FEE_SHARE, IND, feeFor, KEYS, MONTH, fmt, gradeMonth, lakh, monthLabel, rupees } from '../lib/model'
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

const W = weightsFor(KEYS)
const MONEY_KEYS: Key[] = ['water', 'energy', 'solar']
const SERIES: Record<string, string> = { water: 'var(--s1)', energy: 'var(--s2)', solar: 'var(--s3)' }
const short = (ym: string) => MONTH[+ym.slice(5) - 1]
/** True when every record for the period is in, so its grade is final. */
const complete = (r: QuarterResult) => KEYS.every(k => r.readings[k].na || r.readings[k].value !== null)

/** Rupees, switching to lakh from ₹1 lakh up. */
const money = (v: number) => (v >= 1e5 ? lakh(v) : roundRs(v))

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
      <h2 className="h2" data-r>Every number, township by township.</h2>
      <p className="lead" data-r>This is the full view that a committee, a bank or a judge would use. Pick a township to see each month’s grade, where its money went and every reading behind it.</p>

      <nav className="an-jump" aria-label="Analytics sections">
        {[['an-trend', 'Grade and money'], ['an-read', 'Every reading'], ['an-faults', 'Faults'], ['an-ladder', 'Savings and fee'], ['an-compare', 'Compare'], ['an-model', 'Grading model'], ['sources', 'Sources']].map(([h, l]) => <a key={h} href={'#' + h}>{l}</a>)}
      </nav>

      <div className="an-pick" role="tablist" aria-label="Township">
        {all.map(x => <button key={x.id} role="tab" aria-selected={x.id === t.id} className={x.id === t.id ? 'on' : ''} onClick={() => setId(x.id)}>{x.name}<small>{x.homes.toLocaleString('en-IN')} homes</small></button>)}
      </div>

      <div className="an-kpis">
        <div className="kpi kpi-dark"><span>Grade, {monthLabel(lastFull.m)}</span><b className="kpi-g">{lastFull.r.overall}</b><small>{Math.round(lastFull.r.score.score)} out of 100</small></div>
        <div className="kpi"><span>Above the A level, {monthLabel(lastFull.m)}</span><b className="num">{roundRs(lastFull.r.loss.total)}</b><small>{rupees(lastFull.r.loss.total / t.homes)} for each home</small></div>
        <div className="kpi"><span>Above the A level, a year</span><b className="num">{money(gap)}</b><small>{rupees(gap / t.homes)} for each home</small></div>
        <div className="kpi"><span>Faults found</span><b className="num">{t.faults.length + toVisit.length}</b><small>{t.faults.length + toVisit.length === 0 ? 'Nothing unusual in twelve months' : `${t.faults.length} confirmed on site, ${toVisit.length} waiting for an inspector`}</small></div>
      </div>

      <div className="an-grid" id="an-trend">
        <figure className="an-card">
          <figcaption><b>Score each month</b><span>The line is the weighted score and the shaded bands are the grades. The dashed end leads to a month whose records are still coming in.</span></figcaption>
          <ScoreChart data={graded} />
        </figure>
        <figure className="an-card">
          <figcaption><b>Money spent above the A level</b><span>Each bar is one month, split by measure and priced at this township’s own water and power rates.</span></figcaption>
          <MoneyChart data={graded} name={t.name} />
          <ul className="an-legend">{MONEY_KEYS.filter(k => !graded[0]?.r.readings[k].na).map(k => <li key={k}><i style={{ background: SERIES[k] }} />{IND[k].name}</li>)}</ul>
        </figure>
      </div>

      <figure className="an-card an-wide" id="an-read">
        <figcaption><b>Every reading</b><span>The last six months for each measure, with its grade. A dash means the record has not come in yet.</span></figcaption>
        <ReadingsTable t={t} data={graded.slice(-6)} />
      </figure>

      <figure className="an-card an-wide" id="an-faults">
        <figcaption><b>Faults, from flag to fix</b><span>The finder compares each month with the township’s own last six months and checks each pair of records. A flag sends an inspector, and only what the inspector confirms reaches the residents’ Fixes list with its cost.</span></figcaption>
        {t.faults.length + toVisit.length ? <ul className="an-faults">
          {t.faults.map(f => { const g = flagOf(f.key); return <li key={f.id}><span className="mc-i"><Ind3D k={f.key} /></span><div><b>{f.title}</b><p>{f.found}</p><small>{g ? `Flagged by the finder: ${g.a.title.toLowerCase()}. ` : ''}Fix: {f.fix} Worth {lakh(f.rupeesPerYear)} a year, repair {lakh(f.repairRs)} once.</small></div><span className={`an-lv ${f.fixed ? 'medium' : 'high'}`}>{f.fixed ? 'Fixed' : 'Confirmed'}</span></li> })}
          {toVisit.map(({ a, also }) => <li key={a.id}><span className="mc-i"><Ind3D k={a.key} /></span><div><b>{a.title}</b><p>{a.detail}</p><small>{monthLabel(a.month)}{also.length ? `, also ${also.map(monthLabel).join(', ')}` : ''} · {a.cause}</small></div><span className="an-lv medium">Inspector to visit</span></li>)}
        </ul>
          : <p className="an-note">Nothing unusual in {t.name}’s last twelve months.</p>}
        {waiting.length > 0 && <p className="an-wait"><b>Waiting for records.</b> {waiting.map(waitName).join(' and ').replace(/^t/, 'T')} for {monthLabel(waiting[0].month)} {waiting.length > 1 || waitName(waiting[0]).endsWith('records') ? 'are' : 'is'} still to come. These are not faults, but the month stays provisional until they arrive.</p>}
      </figure>

      <Ladder t={t} gap={gap} />
      <Compare all={all} onPick={pick} />
      <Model />
      <Sources />
    </section>
  )
}

/** The chain from money wasted to what each family keeps, for one township, so every rupee claim can be traced. */
function Ladder({ t, gap }: { t: Township; gap: number }) {
  const confirmed = t.faults.reduce((s, f) => s + f.rupeesPerYear, 0)
  const repair = t.faults.reduce((s, f) => s + f.repairRs, 0)
  const inspected = t.faults.length > 0
  // Before an inspection nothing is counted as saved, so the outcome is shown as an estimate: half the gap,
  // which is what the Narmada Greens inspection confirmed.
  const basis = inspected ? confirmed : gap / 2
  const fee = feeFor(t.homes, basis)
  const net1 = basis - repair - fee, net2 = basis - fee
  const est = inspected ? '' : ', if half is confirmed'
  const rows: [string, number, string][] = [
    ['Spent above the A level', gap, 'What this township spends in a year beyond what an A-grade township of its size would, at its own rates.'],
    ['Confirmed by inspection', confirmed, inspected ? `${t.faults.length} faults an inspector found, each priced at the township’s rates.` : 'No inspection yet. The first inspection sets this number.'],
    ['Still to explain', Math.max(0, gap - confirmed), 'The part of the gap no fault explains yet. The fault finder keeps watching it each month.'],
  ]
  const Net = ({ label, v }: { label: string; v: number }) => v >= 0
    ? <div className="pos"><small>{label}{est}</small><b className="num">{money(v)}</b><em>{rupees(v / t.homes)} a home</em></div>
    : <div className="cost"><small>Cost of a verified grade{est}</small><b className="num">{money(-v)}</b><em>{rupees(-v / t.homes)} a home a year, for proof buyers and banks can rely on</em></div>
  return (
    <figure className="an-card an-wide" id="an-ladder">
      <figcaption><b>From money wasted to what families keep</b><span>Every rupee figure on this site comes from this chain. The fee is {rupees(FEE_BASE)} a home a year plus {FEE_SHARE * 100}% of the savings the inspection confirms, paid by the residents’ association.</span></figcaption>
      <div className="lad">
        <ol className="lad-rows">{rows.map(([h, v, p]) => <li key={h}><div><b>{h}</b><p>{p}</p></div><span className="num">{money(v)}</span></li>)}</ol>
        <div className="lad-net">
          <div><small>Repairs, once</small><b className="num">{inspected ? `−${money(repair)}` : 'After inspection'}</b></div>
          <div><small>Pramaan fee, a year{est}</small><b className="num">−{money(fee)}</b><em>{money(FEE_BASE * t.homes)} base + {money(FEE_SHARE * basis)} share</em></div>
          {inspected ? <Net label="Left with residents, first year" v={net1} /> : <Net label="Left with residents, a year" v={net2} />}
          {inspected && <Net label="Left with residents, each year after" v={net2} />}
        </div>
      </div>
      <p className="an-note">{net2 < 0
        ? `${t.name} already runs close to the A level, so there is little waste to recover. Here the fee buys proof rather than savings: a measured grade that buyers and banks can rely on.`
        : !inspected
          ? `${t.name} has not been inspected yet, so nothing is counted as saved. The figures on the right assume the inspection confirms half the gap, as it did at Narmada Greens.`
          : `Fixing what the inspector confirmed recovers ${Math.round((confirmed / gap) * 100)}% of the gap. The repairs pay for themselves in about ${Math.max(1, Math.round((repair / confirmed) * 12))} months.`}</p>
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
      {hi !== null && <div className="an-tip" style={{ left: Math.min(w - 170, Math.max(0, x(hi) - 80)) }}><b>{monthLabel(data[hi].m)}</b><span>Score {Math.round(data[hi].r.score.score)}, grade {data[hi].r.overall}</span>{!complete(data[hi].r) && <small>Provisional: some records are still to come in, and missing ones score zero.</small>}{data[hi].r.score.caps[0] && data[hi].r.overall !== data[hi].r.score.averageGrade && <small>Held at {data[hi].r.overall} because {data[hi].r.score.caps.find(c => c.grade === data[hi].r.overall)?.reason}</small>}</div>}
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
      {data.every(p => p.r.loss.total < 500) && <p className="an-empty"><b>Nothing spent above the A level.</b> {name} used no more water or power than an A-grade township of its size in any month.</p>}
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
      <figcaption><b>The three townships side by side</b><span>Each township’s latest month with every record in. Pick a row to open it above.</span></figcaption>
      <div className="scroll"><table className="an-t">
        <thead><tr><th>Township</th><th className="r">Homes</th><th>Month</th><th className="r">Score</th><th className="r">Grade</th><th className="r">Above A level, a year</th><th className="r">Per home</th><th>Pulls the grade down most</th></tr></thead>
        <tbody>{rows.map(({ t, r, worst }) => (
          <tr key={t.id} className="an-row" tabIndex={0} onClick={() => onPick(t.id)} onKeyDown={e => e.key === 'Enter' && onPick(t.id)}><td><b>{t.name}</b></td><td className="r num">{t.homes.toLocaleString('en-IN')}</td><td>{monthLabel(r.quarter)}</td><td className="r num">{Math.round(r.score.score)}</td><td className="r"><G g={r.overall} /></td><td className="r num">{money(yearGap(t))}</td><td className="r num">{rupees(yearGap(t) / t.homes)}</td><td>{IND[worst].name}</td></tr>))}
        </tbody>
      </table></div>
    </figure>
  )
}

function Model() {
  return (
    <figure className="an-card an-wide" id="an-model">
      <figcaption><b>How the five measures are weighted</b><span>Weight = 0.4 × money + 0.3 × health and legal risk + 0.3 × environmental harm, scaled so the five add up to 100%. Money comes from the sourced savings; health and environment are our judgement, shown here so anyone can challenge them.</span></figcaption>
      <div className="scroll"><table className="an-t">
        <thead><tr><th>Measure</th><th className="r">Money</th><th className="r">Health and legal</th><th className="r">Environment</th><th className="r">Weight</th><th>Why</th></tr></thead>
        <tbody>{KEYS.map(k => (
          <tr key={k}><td><span className="an-m"><Ind3D k={k} /><span>{IND[k].name}</span></span></td><td className="r num">{fmt(FACTORS[k].money, 2)}</td><td className="r num">{fmt(FACTORS[k].health, 1)}</td><td className="r num">{fmt(FACTORS[k].env, 1)}</td><td className="r num"><b>{Math.round(W[k] * 100)}%</b></td><td className="an-why">{FACTORS[k].why}</td></tr>))}
        </tbody>
      </table></div>
      <ul className="an-caps">
        <li><b>Failed lab test</b><span>holds the grade at D at most</span></li>
        <li><b>Wet waste below 30%</b><span>holds it at C</span></li>
        <li><b>A record missing</b><span>holds it at C</span></li>
        <li><b>Any measure at D or E</b><span>holds it at B</span></li>
      </ul>
    </figure>
  )
}

function Sources() {
  return (
    <figure className="an-card an-wide" id="sources">
      <figcaption><b>Rates, assumptions and where they come from</b><span>Every rupee on this site is worked out from these.</span></figcaption>
      <div className="scroll"><table className="an-t an-src">
        <thead><tr><th>What</th><th>Value</th><th>Source</th></tr></thead>
        <tbody>{ASSUMPTIONS.map(a => <tr key={a.k}><td><b>{a.k}</b></td><td className="num nowrap">{a.v}</td><td>{a.src}</td></tr>)}
          {KEYS.map(k => <tr key={k}><td><b>{IND[k].name}</b></td><td>{IND[k].primary}</td><td>Checked against {IND[k].check.charAt(0).toLowerCase() + IND[k].check.slice(1)}.</td></tr>)}
        </tbody>
      </table></div>
    </figure>
  )
}

export function Built() {
  const items: [PicName, string, string][] = [
    ['receipt', 'Bill reader', 'Reads PDFs with pdf.js and photos with Tesseract OCR.'],
    ['check', 'Second-record check', 'Matches every bill with a payment, lab test or meter, within 8%.'],
    ['chart', 'Weighted grade', 'Scores 0 to 100, weighted by money, health and environment, with four caps.'],
    ['money', 'Money model', 'Prices each month’s gap to the A level at the township’s own rates.'],
    ['search', 'Fault finder', 'Robust z-scores and a Theil-Sen drift test on each township’s own history.'],
    ['phone', 'Resident app', 'One report for every home, WhatsApp sharing and “I doubt this”.'],
    ['clipboard', 'Committee app', 'Monthly uploads, missing records, faults with repair costs, a QR label.'],
    ['hammer', 'Android build', 'Built with Capacitor on every change, ready to install.'],
  ]
  return (
    <figure className="an-card an-wide">
      <figcaption><b>What we built</b><span>Everything on this page runs on working code.</span></figcaption>
      <ol className="an-built">{items.map(([n, h, p]) => <li key={h}><Pic n={n} size={52} /><b>{h}</b><p>{p}</p></li>)}</ol>
    </figure>
  )
}
