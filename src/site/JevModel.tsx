// JEV: the model inside Pramaan that checks each record and turns the five measures into one grade.
// This panel runs the same code as the app (src/lib/score.ts and the cross-check rule in model.ts),
// so every change the presenter makes here gives exactly the grade the app would give.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Grade, Key, Reading, Township } from '../lib/model'
import { GRADES, IND, KEYS, TOLERANCE, fmt, gradeFor, gradeMonth, monthLabel } from '../lib/model'
import { sampleTownships } from '../lib/sample'
import { BANDS, FACTORS, scoreTownship, weightsFor } from '../lib/score'
import { Ind3D } from '../ui/three'
import './jev.css'

const MONTH = '2026-10'
/** Slider range and step for each measure. */
const RANGE: Record<Key, [number, number, number]> = {
  water: [90, 170, 0.5], reuse: [0, 100, 1], energy: [15, 80, 0.5], solar: [30, 110, 1], waste: [0, 100, 1],
}
const UNIT: Record<Key, string> = { water: 'L', reuse: '%', energy: 'units', solar: '%', waste: '%' }

interface Preset { id: string; label: string; t: Township; v: Record<Key, number>; lab: boolean; bank: number; grade: Grade; score: number }

function presets(): Preset[] {
  return sampleTownships().map(t => {
    const q = gradeMonth(t, MONTH)
    const v = {} as Record<Key, number>
    for (const k of KEYS) v[k] = +(q.readings[k].sourceA ?? q.readings[k].value ?? RANGE[k][0]).toFixed(1)
    const lab = t.months.find(m => m.month === MONTH)?.stp?.labTest === 'fail'
    const w = q.readings.water
    const bank = w.sourceA && w.sourceB ? w.sourceB / w.sourceA - 1 : 0
    return { id: t.id, label: t.name, t, v, lab, bank, grade: q.overall, score: q.score.score }
  })
}

interface State { v: Record<Key, number>; missing: Record<Key, boolean>; lab: boolean; bank: number }
const fromPreset = (p: Preset): State => ({ v: { ...p.v }, missing: { water: false, reuse: false, energy: false, solar: false, waste: false }, lab: p.lab, bank: p.bank })

/** The value JEV counts for a measure after its second record is checked. */
function counted(k: Key, s: State): number | null {
  if (s.missing[k]) return null
  if (k === 'reuse' && s.lab) return 0
  if (k === 'water' && s.bank > TOLERANCE) return s.v.water * (1 + s.bank)
  return s.v[k]
}

function bandsOf(k: Key): { g: Grade; from: number; to: number }[] {
  const [lo, hi] = RANGE[k], l = IND[k].limits
  const edges = IND[k].lowerIsBetter ? [lo, ...l, hi] : [lo, ...[...l].reverse(), hi]
  const gs: Grade[] = IND[k].lowerIsBetter ? GRADES : [...GRADES].reverse()
  return gs.map((g, i) => ({ g, from: (edges[i] - lo) / (hi - lo), to: (edges[i + 1] - lo) / (hi - lo) }))
}

export default function JevModel({ standalone }: { standalone?: boolean }) {
  const ps = useMemo(presets, [])
  const [pid, setPid] = useState(ps[0].id)
  const p = ps.find(x => x.id === pid)!
  const [s, setS] = useState<State>(() => fromPreset(ps[0]))
  const keys = useMemo(() => KEYS.filter(k => k !== 'solar' || p.t.solarKw > 0), [p])

  const r = useMemo(() => {
    const rd = {} as Record<Key, Reading>
    for (const k of KEYS) {
      const v = counted(k, s)
      rd[k] = { key: k, value: v, grade: gradeFor(k, v), sourceA: s.v[k], sourceB: v, gap: null, flagged: false, missing: [], note: '' }
    }
    return { rd, res: scoreTownship(rd, keys, s.lab) }
  }, [s, keys])
  const { rd, res } = r
  const capped = res.grade !== res.averageGrade

  const pick = (x: Preset) => { setPid(x.id); setS(fromPreset(x)) }
  const set = (k: Key, v: number) => setS(o => ({ ...o, v: { ...o.v, [k]: v } }))
  const miss = (k: Key) => setS(o => ({ ...o, missing: { ...o.missing, [k]: !o.missing[k] } }))
  const changed = JSON.stringify(s) !== JSON.stringify(fromPreset(p))

  const tankFix = s.v.water <= p.v.water - 11
  const steps: { label: string; on: boolean; go: () => void }[] = [
    { label: 'Repair the overflowing tanks (11 L less water per person)', on: tankFix, go: () => set('water', tankFix ? p.v.water : Math.max(RANGE.water[0], +(p.v.water - 11.1).toFixed(1))) },
    { label: 'Treated water fails its lab test', on: s.lab, go: () => setS(o => ({ ...o, lab: !o.lab })) },
    { label: 'Bank statement shows 12% more paid for water', on: s.bank > TOLERANCE, go: () => setS(o => ({ ...o, bank: o.bank > TOLERANCE ? p.bank : 0.12 })) },
    { label: 'Wet waste record is missing', on: s.missing.waste, go: () => miss('waste') },
    { label: 'Composting falls to 25%', on: s.v.waste === 25, go: () => set('waste', s.v.waste === 25 ? p.v.waste : 25) },
  ]

  const W = weightsFor(KEYS)
  const raw = (k: Key) => 0.4 * FACTORS[k].money + 0.3 * FACTORS[k].health + 0.3 * FACTORS[k].env
  const maxRaw = Math.max(...KEYS.map(raw))

  return (
    <section className={`jev ${standalone ? 'jev-solo' : ''}`} id="jev">
      <div className="wrap">
        <div className="jev-head">
          <div>
            <h2 className="h2 jev-h">How JEV calculates a grade</h2>
            <p className="lead">JEV is the model inside Pramaan that checks each bill against a second record and turns the five measures into one grade. Move any reading below and the grade is recalculated with the same code the app uses.</p>
          </div>
          {!standalone && <Link to="/jev" className="btn btn-ink">Open full screen</Link>}
          {standalone && <Link to="/" className="btn btn-line">Back to the website</Link>}
        </div>

        <div className="jev-pick" role="group" aria-label="Sample township">
          {ps.map(x => (
            <button key={x.id} className={x.id === pid ? 'on' : ''} onClick={() => pick(x)}>
              {x.label}<small>{monthLabel(MONTH)}, grade {x.grade} {Math.round(x.score)}</small>
            </button>
          ))}
          <span className="jev-sample">Sample townships with invented figures</span>
        </div>

        <div className="jev-steps" role="group" aria-label="Try a change">
          <span>Try a change:</span>
          {steps.map(st => <button key={st.label} className={st.on ? 'on' : ''} aria-pressed={st.on} onClick={st.go}>{st.label}</button>)}
          {changed && <button className="jev-reset" onClick={() => setS(fromPreset(p))}>Reset to {p.label}</button>}
        </div>

        <div className="jev-grid">
          <ol className="jev-rows">
            {KEYS.map(k => {
              const off = !keys.includes(k)
              const d = IND[k], c = rd[k], [lo, hi, step] = RANGE[k]
              const pos = (Math.min(hi, Math.max(lo, s.v[k])) - lo) / (hi - lo)
              const pts = off ? 0 : res.weights[k] * res.parts[k]
              return (
                <li key={k} className={`jev-row ${off ? 'off' : ''}`}>
                  <div className="jev-name"><Ind3D k={k} size={34} /><div><b>{d.name}</b><small>{d.unit}</small></div></div>
                  {off ? <p className="jev-note">{p.label} has no rooftop solar, so this measure is left out and the other four weights are scaled up to 100%.</p> : <>
                    <div className="jev-slide">
                      <div className="jev-bands" aria-hidden>
                        {bandsOf(k).map(b => <i key={b.g} className={`jb-${b.g}`} style={{ left: `${b.from * 100}%`, width: `${(b.to - b.from) * 100}%` }}><span>{b.g}</span></i>)}
                      </div>
                      <input type="range" min={lo} max={hi} step={step} value={s.v[k]} disabled={s.missing[k]}
                        aria-label={`${d.name}, ${d.unit}`} onChange={e => set(k, +e.target.value)} style={{ ['--p' as string]: pos }} />
                    </div>
                    <div className="jev-val">
                      <b className="num">{s.missing[k] ? '—' : fmt(s.v[k], k === 'water' || k === 'energy' ? 1 : 0)}</b><small>{UNIT[k]}</small>
                    </div>
                    <span className={`g g-${c.grade}`}>{c.grade}</span>
                    <div className="jev-pts"><b className="num">{fmt(res.parts[k], 0)}</b><small>score</small></div>
                    <div className="jev-pts"><b className="num">{Math.round(res.weights[k] * 100)}%</b><small>weight</small></div>
                    <div className="jev-pts jev-pts-k"><b className="num">{fmt(pts, 1)}</b><small>points</small></div>
                    <label className="jev-miss"><input type="checkbox" checked={s.missing[k]} onChange={() => miss(k)} /> Record missing</label>
                    {(s.missing[k] || (k === 'reuse' && s.lab) || (k === 'water' && s.bank > TOLERANCE)) && (
                      <p className="jev-check">
                        {s.missing[k] ? `Without this month’s ${d.primary.toLowerCase()}, the measure scores 0 and the grade can be at most C.`
                          : k === 'reuse' ? 'The lab test failed, so none of the treated water is counted as reused, and the grade can be at most D.'
                          : `The bank statement shows ${Math.round(s.bank * 100)}% more paid for water than the bills record, which is more than the 8% tolerance. JEV counts the higher figure, ${fmt(c.value, 1)} L, and sends the township for inspection.`}
                      </p>
                    )}
                  </>}
                </li>
              )
            })}
          </ol>

          <aside className="jev-side">
            <div className="jev-card" aria-live="polite">
              <div className="jev-top"><span>{p.label}, {monthLabel(MONTH)}</span>{changed && <em>Changed</em>}</div>
              <div className={`jev-letter jl-${res.grade}`}>{res.grade}</div>
              <div className="jev-score"><b className="num">{fmt(res.score, 1)}</b> out of 100</div>
              <div className="jev-scale" aria-hidden>
                {[...GRADES].reverse().map((g, i) => { const lo = [0, ...[...BANDS].reverse()][i], hi = [...[...BANDS].reverse(), 100][i]; return <i key={g} className={g === res.averageGrade ? 'on' : ''} style={{ flexGrow: hi - lo }}><span>{g}</span></i> })}
                <b style={{ left: `${Math.min(100, res.score)}%` }} />
              </div>
              <div className="jev-cap">
                {capped ? <>
                  <p>The weighted score alone gives <b>{res.averageGrade}</b>. The grade is held at <b>{res.grade}</b> because</p>
                  <ul>{res.caps.map(c => <li key={c.reason}>{c.reason}</li>)}</ul>
                </> : <p>The weighted score gives <b>{res.averageGrade}</b>, and no serious failure caps it.</p>}
              </div>
            </div>

            <div className="jev-sum">
              <b>Score = the sum of weight × measure score</b>
              <div className="jev-stack" aria-hidden>
                {keys.map(k => <i key={k} className={`js-${k}`} style={{ width: `${res.weights[k] * res.parts[k]}%` }} title={IND[k].name} />)}
              </div>
              <ul>
                {keys.map(k => <li key={k}><i className={`js-${k}`} />{IND[k].short} <span className="num">{Math.round(res.weights[k] * 100)}% × {fmt(res.parts[k], 0)} = {fmt(res.weights[k] * res.parts[k], 1)}</span></li>)}
              </ul>
              <p>Grade bands: A from 80, B from 65, C from 50, D from 35, and E below 35.</p>
            </div>
          </aside>
        </div>

        <div className="jev-wt">
          <h3>Where each weight comes from</h3>
          <p>Each weight is 0.4 × money + 0.3 × health and legal risk + 0.3 × environmental harm, and the five results are scaled to add up to 100%. The money factor is each measure’s share of the ₹11.5 lakh a year that a 1,000-home Indore township can recover. The health and environment factors are the team’s judgement and are listed so that anyone can question them.</p>
          <ul className="jev-wbars">
            {KEYS.map(k => (
              <li key={k}>
                <span className="jev-wn"><Ind3D k={k} size={26} />{IND[k].name}</span>
                <span className="jev-wbar" style={{ width: `${(raw(k) / maxRaw) * 100}%` }}>
                  {([['f-m', 0.4, FACTORS[k].money, 2, '0.4'], ['f-h', 0.3, FACTORS[k].health, 1, '0.3'], ['f-e', 0.3, FACTORS[k].env, 1, '0.3']] as const).map(([c, f, x, dp, fl]) => {
                    const part = f * x
                    return part > 0 && <i key={c} className={c} style={{ width: `${(part / raw(k)) * 100}%` }} title={`${fl} × ${fmt(x, dp)}`}>{part / maxRaw > 0.13 ? `${fl} × ${fmt(x, dp)}` : ''}</i>
                  })}
                </span>
                <b className="num">{Math.round(W[k] * 100)}%</b>
              </li>
            ))}
          </ul>
          <div className="jev-legend"><span><i className="f-m" />Money</span><span><i className="f-h" />Health and legal risk</span><span><i className="f-e" />Environment</span></div>
          <p className="jev-honest">These weights are set by rule, because no township has yet published graded bills to learn from. Once Pramaan has graded one Indore township on its real bills for three months, the weights will be re-fitted against the faults that inspections confirmed and the rupees that repairs recovered, and the new weights will be published here.</p>
        </div>
      </div>
    </section>
  )
}
