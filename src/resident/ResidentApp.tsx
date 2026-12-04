import { useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { Township } from '../lib/model'
import { GRADES, IND, KEYS, LOSS_BASIS, TOLERANCE, monthLabel, rupees } from '../lib/model'
import { weightsFor } from '../lib/score'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, whatsappLink, whatsappText } from '../lib/report'
import { Icon, IndIcon } from '../ui/bits'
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
          <Route path="learn" element={<Learn />} />
        </Routes>
        <nav className="tabs">
          <NavLink end to="/home" onClick={tap} aria-label="Report"><Icon.report /><span>Report</span></NavLink>
          <NavLink to="/home/fixes" onClick={tap} aria-label="Fixes"><Icon.tool /><span>Fixes</span></NavLink>
          <NavLink to="/home/about" onClick={tap} aria-label="How it works"><Icon.label /><span>How it works</span></NavLink>
          <NavLink to="/home/learn" onClick={tap} aria-label="Learn more"><Icon.book /><span>Learn more</span></NavLink>
        </nav>
      </div>
    </div>
  )
}

function Home({ t, pick, all }: { t: Township; pick: (id: string) => void; all: Township[] }) {
  const months = t.months.map(m => m.month)
  const [m, setM] = useState(latestCompleteMonth(t)!)
  const month = months.includes(m) ? m : latestCompleteMonth(t)!
  const share = whatsappLink(whatsappText(t, month))
  return (
    <main className="screen ra-home">
      <header className="home-top">
        <div className="rw">
          <span className="rw-av" aria-hidden>{t.name.split(' ').map(w => w[0]).join('').slice(0, 2)}</span>
          <div><small>{t.city} · {t.homes.toLocaleString('en-IN')} homes</small>
            <label className="picker">
              <select value={t.id} onChange={e => pick(e.target.value)} aria-label="Your township">{all.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
              <span>{t.name}</span><Icon.chev />
            </label></div>
        </div>
        <span className="tag">Sample data</span>
      </header>
      <div className="chips ra-months" role="tablist" aria-label="Month">
        {months.slice(-6).map(v => <button key={v} role="tab" aria-selected={v === month} className={v === month ? 'on' : ''}
          ref={v === month ? (el => el?.scrollIntoView({ inline: 'center', block: 'nearest' })) : undefined}
          onClick={() => { tap(); setM(v) }}>{monthLabel(v)}</button>)}
      </div>
      <Body key={t.id + month} t={t} m={month}
        action={<a className="gc-act" href={share} target="_blank" rel="noreferrer" aria-label="Share this report on WhatsApp"><Icon.wa />Share</a>} />
    </main>
  )
}

function Fixes({ t }: { t: Township }) {
  const open = t.faults.filter(f => !f.fixed)
  const save = open.reduce((s, f) => s + f.rupeesPerYear, 0)
  return (
    <main className="screen">
      <header className="top"><h1>Fixes</h1><span className="tag">Sample data</span></header>
      {t.faults.length === 0 ? <p className="empty-s">No faults found at {t.name} yet.</p> : <>
        <section className="fx-sum"><b className="mono">{rupees(save / t.homes)}</b><span>a year saved for your home once the {open.length} open {open.length === 1 ? 'fault is' : 'faults are'} fixed</span></section>
        <ul className="faults">
          {t.faults.map(f => (
            <li key={f.id} className={f.fixed ? 'fixed' : ''}>
              <div className="f-head"><span className="mc-i"><IndIcon k={f.key} /></span><b>{f.title}</b><span className={`tag ${f.fixed ? 'tag-ok' : ''}`}>{f.fixed ? 'Fixed' : 'Open'}</span></div>
              <p>{f.fix}</p>
              <dl className="f-nums">
                <div><dt>Wasted</dt><dd>{f.quantity}</dd></div>
                <div><dt>Your home, a year</dt><dd className="mono">{f.rupeesPerYear ? rupees(f.rupeesPerYear / t.homes) : '₹0, legal duty'}</dd></div>
              </dl>
            </li>))}
        </ul></>}
    </main>
  )
}

function About() {
  return (
    <main className="screen ra-about">
      <header className="top"><h1>How it works</h1></header>
      <ol className="ra-steps">
        <li><b>Bills go in</b><span>Each month your facility manager uploads the township’s bills and plant reports.</span></li>
        <li><b>Each one is checked</b><span>Against the bank statement, the lab test or the solar meter. If they disagree, the worse figure counts.</span></li>
        <li><b>You get a grade</b><span>Each measure gets A to E, and together they make the overall grade.</span></li>
        <li><b>Everyone sees the same report</b><span>Here and on WhatsApp. If a number looks wrong, tap “I doubt this”.</span></li>
      </ol>
      <Link className="btn btn-line btn-block" to="/app">Committee login</Link>
    </main>
  )
}

function Learn() {
  const W = weightsFor(KEYS)
  return (
    <main className="screen lm">
      <header className="top"><h1>Learn more</h1></header>
      <p className="muted small">Everything behind your report: where each number comes from, the rates we use and how the grade is worked out. The townships here are samples.</p>

      <h2 className="sec">Where each number comes from</h2>
      <ul className="lm-list">
        {KEYS.map(k => (
          <li key={k}>
            <div className="lm-h"><span className="mc-i"><IndIcon k={k} /></span><b>{IND[k].name}</b><span className="muted small">{IND[k].unit}</span></div>
            <dl>
              <div><dt>Read from</dt><dd>{IND[k].primary}</dd></div>
              <div><dt>Checked against</dt><dd>{IND[k].check}</dd></div>
              <div><dt>Grade limits</dt><dd className="mono">{GRADES.slice(0, 4).map((g, i) => `${g} ${IND[k].lowerIsBetter ? '≤' : '≥'}${IND[k].limits[i]}`).join(' · ')}</dd></div>
              <div><dt>Weight</dt><dd className="mono">{Math.round(W[k] * 100)}%</dd></div>
              <div><dt>Money</dt><dd>{LOSS_BASIS[k]}</dd></div>
            </dl>
          </li>))}
      </ul>

      <h2 className="sec">Rates and assumptions</h2>
      <ul className="lm-list lm-rows">
        {ASSUMPTIONS.map(a => <li key={a.k}><div><b>{a.k}</b><span className="mono">{a.v}</span></div><small>{a.src}</small></li>)}
      </ul>

      <h2 className="sec">How the grade is worked out</h2>
      <ul className="lm-list lm-rows">
        <li><div><b>Weight of a measure</b><span className="mono">0.4 M + 0.3 H + 0.3 E</span></div><small>M is its share of the money a township can recover, H its health and legal risk, E its environmental harm. H and E are the team’s judgement, open to challenge.</small></li>
        <li><div><b>Score to grade</b><span className="mono">A ≥80 · B ≥65 · C ≥50 · D ≥35</span></div><small>Each measure scores 0 to 100, and the overall score is the weighted average.</small></li>
        <li><div><b>Failed lab test</b><span className="mono">at most D</span></div><small>Treated sewage water outside the discharge limits is a health risk.</small></li>
        <li><div><b>Wet waste below 30%</b><span className="mono">at most C</span></div><small>Below the on-site processing duty of the Solid Waste Management Rules 2016.</small></li>
        <li><div><b>Any record missing</b><span className="mono">at most C</span></div><small>The grade stays provisional until every record is in.</small></li>
        <li><div><b>Any measure at D or E</b><span className="mono">at most B</span></div><small>An A needs every measure at C or better.</small></li>
        <li><div><b>Two records disagree</b><span className="mono">over {TOLERANCE * 100}%</span></div><small>The worse figure counts and an inspector visits.</small></li>
      </ul>
    </main>
  )
}

const ASSUMPTIONS = [
  { k: 'Municipal water', v: '₹24.70 per kL', src: 'Indore domestic top slab with 30% sewerage charge. Source: billcalc, September 2026.' },
  { k: 'Tanker water', v: 'from invoices', src: 'No published Indore tanker price was found, so each township’s own invoices are used. The sample townships use ₹80 per kL.' },
  { k: 'Electricity', v: '₹7.24 per unit', src: 'MP domestic top slab, FY 2026-27, MPERC order of 26 March 2026. The common-area tariff category is still to be confirmed.' },
  { k: 'Solar output', v: '1,450 units per kW a year', src: 'Indore installers quote 1,400 to 1,600. Expected output is split by month, highest from March to May and lowest in the monsoon.' },
  { k: 'Grid emissions', v: '0.727 kg CO₂ per unit', src: 'Central Electricity Authority CO₂ baseline database, version 20.' },
  { k: 'Waste fee', v: '₹60–150 per home a month', src: 'Indore charges a flat fee, so composting more saves no money.' },
  { k: 'Pramaan fee', v: '₹600 per home a year', src: 'Paid by the residents’ association.' },
  { k: 'Saving estimate', v: '₹11.5 lakh a year', src: 'For 1,000 homes on Indore municipal water: 15% less water (₹7.3 lakh), 10% less common-area electricity (₹3.1 lakh) and 10% more solar output (₹1.05 lakh).' },
]
