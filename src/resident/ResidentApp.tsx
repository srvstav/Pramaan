import { useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { Grade, Key, Township } from '../lib/model'
import { GRADES, IND, monthLabel, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, monthReport, roundRs, sentOn, whatsappLink, whatsappText } from '../lib/report'
import { G, Icon, IndIcon } from '../ui/bits'
import { Body } from './Report'
import { tap } from '../native'
import '../app/app.css'
import './report.css'
import './resident.css'

const HOME = 'pramaan.home'
function useHome() {
  const all = useTownships()
  const [id, setId] = useState(() => { try { return localStorage.getItem(HOME) || all[0].id } catch { return all[0].id } })
  const pick = (v: string) => { setId(v); try { localStorage.setItem(HOME, v) } catch { /* ignore */ } }
  return [all.find(t => t.id === id) ?? all[0], pick, all] as const
}

export default function ResidentApp() {
  const [t, pick, all] = useHome()
  return (
    <div className="app ra">
      <div className="app-col">
        <Routes>
          <Route index element={<Home t={t} pick={pick} all={all} />} />
          <Route path="fixes" element={<Fixes t={t} />} />
          <Route path="about" element={<About />} />
        </Routes>
        <nav className="tabs tabs-3">
          <NavLink end to="/home" onClick={tap}><Icon.report /><span>Report</span></NavLink>
          <NavLink to="/home/fixes" onClick={tap}><Icon.tool /><span>Fixes</span></NavLink>
          <NavLink to="/home/about" onClick={tap}><Icon.label /><span>How it works</span></NavLink>
        </nav>
      </div>
    </div>
  )
}

function Home({ t, pick, all }: { t: Township; pick: (id: string) => void; all: Township[] }) {
  const months = t.months.map(m => m.month)
  const [m, setM] = useState(latestCompleteMonth(t)!)
  const month = months.includes(m) ? m : latestCompleteMonth(t)!
  const x = monthReport(t, month)
  const share = whatsappLink(whatsappText(t, month))
  return (
    <main className="ra-home">
      <section className="ra-hero">
        <Aerial seed={t.homes} />
        <div className="ra-hero-top">
          <label className="glass ra-pick">
            <select value={t.id} onChange={e => pick(e.target.value)} aria-label="Your township">{all.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            <span>{t.name}</span><Icon.chev />
          </label>
          <span className="glass ra-tag">Sample data</span>
        </div>
        <p className="glass ra-meta">{t.city} · {t.homes.toLocaleString('en-IN')} homes</p>
      </section>

      <section className="ra-sheet">
        <div className="ra-grab" />
        <div className="chips ra-months" role="tablist" aria-label="Month">
          {months.slice(-6).map(v => <button key={v} role="tab" aria-selected={v === month} className={v === month ? 'on' : ''}
            ref={v === month ? (el => el?.scrollIntoView({ inline: 'center', block: 'nearest' })) : undefined}
            onClick={() => { tap(); setM(v) }}>{monthLabel(v)}</button>)}
        </div>

        <div className="ra-summary">
          <Ring keys={x.keys} grades={x.keys.map(k => x.readings[k].grade)} overall={x.overall} />
          <div className="ra-sum-t">
            <span className="muted small">Sent to every home on {sentOn(month)}</span>
            <b>Overall grade {x.overall}</b>
            <span className="ra-score">Score {Math.round(x.score.score)} out of 100</span>
            {x.openFaults > 0
              ? <span><span className="mono ra-loss">{roundRs(x.lostMonth)}</span> estimated loss this month, about {rupees(x.lostPerHome)} for your home</span>
              : <span>No open faults this month.</span>}
          </div>
        </div>

        <a className="btn btn-wa btn-block" href={share} target="_blank" rel="noreferrer"><Icon.wa />Share this report on WhatsApp</a>

        <div className="ra-body"><Body t={t} m={month} /></div>
      </section>
    </main>
  )
}

/** Five arcs, one per measure, coloured by grade. The letter in the middle is the overall grade. */
export function Ring({ keys, grades, overall }: { keys: Key[]; grades: Grade[]; overall: Grade }) {
  const n = keys.length, r = 46, c = 2 * Math.PI * r, gap = 6
  const seg = c / n - gap
  return (
    <div className="ra-ring" role="img" aria-label={`Overall grade ${overall}. ${keys.map((k, i) => `${IND[k].name} ${grades[i]}`).join(', ')}`}>
      <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
        {grades.map((g, i) => (
          <circle key={i} cx="60" cy="60" r={r} fill="none" strokeWidth="12" strokeLinecap="round"
            className={`ring-${g}`} strokeDasharray={`${seg} ${c - seg}`}
            strokeDashoffset={-(i * (c / n) + gap / 2)}
            style={{ animationDelay: `${i * 70}ms` }} />
        ))}
      </svg>
      <span className={`ra-ring-g t-${overall}`}>{overall}</span>
    </div>
  )
}

/** A drawn aerial view of a township: roads, building roofs and trees. */
function Aerial({ seed }: { seed: number }) {
  const shapes = useMemo(() => {
    let s = seed || 7
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const blocks: { x: number; y: number; w: number; h: number }[] = []
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
      if (r() < 0.12) continue
      const w = 54 + r() * 18, h = 30 + r() * 14
      blocks.push({ x: 18 + col * 98 + r() * 10, y: 34 + row * 92 + r() * 10, w, h })
    }
    const trees = Array.from({ length: 70 }, () => ({ x: r() * 420, y: r() * 320, rr: 5 + r() * 9, d: r() }))
    return { blocks, trees }
  }, [seed])
  return (
    <svg className="ra-aerial" viewBox="0 0 420 320" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="ae-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9fbf7a" /><stop offset="1" stopColor="#6f9858" /></linearGradient>
        <linearGradient id="ae-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stopColor="#173825" stopOpacity="0" /><stop offset="1" stopColor="#173825" stopOpacity="0.35" /></linearGradient>
      </defs>
      <rect width="420" height="320" fill="url(#ae-g)" />
      <path d="M0 118 H420 M0 210 H420 M110 0 V320 M308 0 V320" stroke="#e8e2d2" strokeWidth="14" />
      <path d="M0 118 H420 M0 210 H420 M110 0 V320 M308 0 V320" stroke="#d9d1bd" strokeWidth="1" strokeDasharray="6 8" />
      <ellipse cx="212" cy="164" rx="34" ry="22" fill="#a8c7d6" stroke="#e8e2d2" strokeWidth="4" />
      {shapes.trees.map((t, i) => <circle key={i} cx={t.x} cy={t.y} r={t.rr} fill={t.d > 0.5 ? '#3f6b3a' : '#52824a'} opacity="0.9" />)}
      {shapes.blocks.map((b, i) => (
        <g key={i}>
          <rect x={b.x + 4} y={b.y + 5} width={b.w} height={b.h} rx="3" fill="#2f4a2a" opacity="0.35" />
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="3" fill="#f2ede2" />
          <rect x={b.x + 6} y={b.y + 6} width={b.w * 0.3} height={b.h - 12} rx="2" fill="#bcd0dc" opacity="0.8" />
        </g>
      ))}
      <rect width="420" height="320" fill="url(#ae-sh)" />
    </svg>
  )
}

function Fixes({ t }: { t: Township }) {
  return (
    <main className="screen">
      <header className="top"><h1>Fixes</h1><span className="tag">Sample data</span></header>
      <p className="muted">Faults found in {t.name}’s bills and confirmed by an inspection. The committee marks each one fixed, and next month’s bill shows whether it worked.</p>
      {t.faults.length === 0 ? <p className="empty-s">The first inspection of {t.name} is due. Faults it finds will appear here.</p> : (
        <ul className="faults">
          {t.faults.map(f => (
            <li key={f.id} className={f.fixed ? 'fixed' : ''}>
              <div className="f-head"><span className="li-i"><IndIcon k={f.key} /></span><b>{f.title}</b></div>
              <p>{f.fix}</p>
              <dl className="f-nums">
                <div><dt>Status</dt><dd>{f.fixed ? 'Fixed' : 'Open'}</dd></div>
                <div><dt>Wasted</dt><dd>{f.quantity}</dd></div>
                <div><dt>Cost a year</dt><dd className="mono">{f.rupeesPerYear ? rupees(f.rupeesPerYear) : 'Legal duty'}</dd></div>
              </dl>
            </li>))}
        </ul>)}
    </main>
  )
}

function About() {
  return (
    <main className="screen ra-about">
      <header className="top"><h1>How it works</h1></header>
      <ol className="ra-steps">
        <li><b>The township uploads its bills.</b><span>Every month the facility manager uploads the water, electricity and waste bills, the sewage plant report and the solar readings.</span></li>
        <li><b>Each figure is checked against a second record.</b><span>Bills are matched with payments in the society bank statement. Sewage plant figures are matched with the pollution board lab test, and solar figures with the generation meter.</span></li>
        <li><b>Each measure gets a grade from A to E.</b><span>The overall grade is a weighted score. Water drawn and water reused count most, because they affect families’ money and health the most. Serious failures hold the grade down: treated water that fails its lab test keeps a township at D, and an A needs every measure at C or better. A document that is still to be uploaded scores zero.</span></li>
        <li><b>Every home receives the same report.</b><span>Pramaan sends it directly to all homes at once, in this app and on WhatsApp. Tap any number to see where it came from, and tap “I doubt this” to have Pramaan recheck it against the bill. An inspector visits if the question stays open.</span></li>
      </ol>
      <h2 className="sec">The grade limits</h2>
      <ul className="list ra-limits">
        {(Object.keys(IND) as Key[]).map(k => (
          <li key={k}><div className="ra-lim"><span className="li-i"><IndIcon k={k} /></span><span className="li-t"><b>{IND[k].name}</b><span>{IND[k].unit}</span></span>
            <span className="ra-lim-g">{GRADES.slice(0, 4).map((g, i) => <span key={g}><G g={g} /><small className="mono">{IND[k].lowerIsBetter ? '≤' : '≥'}{IND[k].limits[i]}</small></span>)}</span></div></li>))}
      </ul>
      <Link className="btn btn-line btn-block" to="/app">Committee and facility manager login</Link>
    </main>
  )
}
