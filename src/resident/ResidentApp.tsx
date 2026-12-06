import { useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { Township } from '../lib/model'
import { GRADES, IND, KEYS, LOSS_BASIS, TOLERANCE, monthLabel, rupees } from '../lib/model'
import { weightsFor, weightPct } from '../lib/score'
import { ASSUMPTIONS } from '../lib/assumptions'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, whatsappLink, whatsappText } from '../lib/report'
import { Icon } from '../ui/bits'
import { Body } from './Report'
import { tap } from '../native'
import '../app/app.css'
import './report.css'
import './resident.css'
import { Ind3D, Pic } from '../ui/three'
import type { PicName } from '../ui/three'
import { Back } from '../ui/back'
import { GREEN } from '../lib/green'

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
        <Back to="/" label="Back to the Pramaan website" />
        <div className="rw">
          <span className="rw-av" aria-hidden><Pic n="r-tower" /></span>
          <div><small>{t.city} · {t.homes.toLocaleString("en-IN")} homes · sample data</small>
            <label className="picker">
              <select value={t.id} onChange={e => pick(e.target.value)} aria-label="Your township">{all.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
              <span>{t.name}</span><Icon.chev />
            </label></div>
        </div>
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
  const repair = open.reduce((s, f) => s + f.repairRs, 0)
  const list = [...t.faults].sort((a, b) => Number(a.fixed) - Number(b.fixed) || b.rupeesPerYear - a.rupeesPerYear)
  return (
    <main className="screen">
      <header className="top"><Back to="/home" /><h1>Fixes</h1><span className="tag">Sample data</span></header>
      {t.faults.length === 0 ? <section className="fx-none"><Pic n="check" size={72} /><b>No faults have been confirmed at {t.name}.</b><span>When the monthly check flags an unusual month, an inspector visits the township. Each fault the inspector confirms is listed here with its yearly cost to your home.</span></section> : <>
        <section className="fx-sum">
          <Pic n="hammer" className="fx-pic" />
          <b className="mono">{rupees(save / t.homes)}</b>
          <span>saved per home each year once the {open.length} open {open.length === 1 ? 'fault is' : 'faults are'} repaired.</span>
          {repair > 0 && <small>The repairs cost {rupees(repair / t.homes)} per home once, so the saving repays them in about {Math.max(1, Math.round((repair / save) * 12))} months.</small>}
        </section>
        <ul className="faults">
          {list.map(f => (
            <li key={f.id} className={f.fixed ? 'fixed' : ''}>
              <div className="f-head"><span className="mc-i"><Ind3D k={f.key} /></span><b>{f.title}</b><span className={`tag ${f.fixed ? 'tag-ok' : ''}`}>{f.fixed ? 'Fixed' : 'Open'}</span></div>
              <p>{f.fix}</p>
              <dl className="f-nums f3">
                <div><dt>Wasted per year</dt><dd>{f.quantity.replace(/ a year$/, '')}</dd></div>
                <div><dt>Cost to your home per year</dt><dd className="mono">{f.rupeesPerYear ? rupees(f.rupeesPerYear / t.homes) : '₹0'}</dd></div>
                <div><dt>Your home's share of the repair</dt><dd className="mono">{f.repairRs ? rupees(f.repairRs / t.homes) : '–'}</dd></div>
              </dl>
              {!f.rupeesPerYear && <small className="muted">Saves no money because Indore charges waste collection at a flat fee, but on-site composting is a legal duty for large townships.</small>}
            </li>))}
        </ul></>}
    </main>
  )
}

function About() {
  const steps: [PicName, string, string][] = [
    ['receipt', 'The society uploads its records', 'Each month the society manager uploads the water, electricity and waste bills, the sewage plant report and the bank statement.'],
    ['search', 'Each record is checked', 'Each bill is matched with its payment in the bank statement. Reused water is matched with the lab test, and solar with the generation meter.'],
    ['chart', 'The township is graded', 'Each of the five measures from the bills gets a grade from A to E, and the five combine into one overall grade. Green cover is read from satellite images once a year and graded on its own.'],
    ['chat', 'Every home receives the report', 'Every home receives the same report on the same day, in this app and on WhatsApp.'],
  ]
  return (
    <main className="screen ra-about">
      <header className="top"><Back to="/home" /><h1>How it works</h1></header>
      <ol className="ra-steps3">
        {steps.map(([n, h, p], i) => <li key={h}><Pic n={n} size={64} /><div><small className="mono">0{i + 1}</small><b>{h}</b><span>{p}</span></div></li>)}
      </ol>
      <div className="ra-doubt"><Pic n="question" size={48} /><span>If you believe a number is wrong, open it and tap <b>I doubt this</b>. Your doubt is recorded against that number.</span></div>
      <Link className="btn btn-line btn-block" to="/app">Committee login</Link>
    </main>
  )
}

function Learn() {
  const W = weightsFor(KEYS)
  return (
    <main className="screen lm">
      <header className="top"><Back to="/home" /><h1>Learn more</h1></header>
      <div className="lm-hero"><Pic n="books" size={64} /><span>This page lists the source of each number, the rates used and how the grade is calculated.</span></div>

      <h2 className="sec">Where each number comes from</h2>
      <ul className="lm-list">
        {KEYS.map(k => (
          <li key={k}><details>
            <summary className="lm-h"><span className="mc-i"><Ind3D k={k} /></span><span><b>{IND[k].name}</b><small>Measured in {IND[k].unit}. Weight in the overall score: {weightPct(W, k)}%.</small></span><Icon.chev /></summary>
            <dl>
              <div><dt>Source record</dt><dd>{IND[k].primary}</dd></div>
              <div><dt>Checked against</dt><dd>{IND[k].check}</dd></div>
              <div><dt>Grade limits</dt><dd className="mono">{GRADES.slice(0, 4).map((g, i) => `${g} ${IND[k].lowerIsBetter ? '≤' : '≥'}${IND[k].limits[i]}`).join(' · ')}</dd></div>
              <div><dt>How the money is counted</dt><dd>{LOSS_BASIS[k]}</dd></div>
            </dl>
          </details></li>))}
        <li><details>
          <summary className="lm-h"><span className="mc-i"><Pic n="green" /></span><span><b>{GREEN.name}</b><small>Measured as the change in green share of the land, a year apart. Graded on its own, outside the overall score.</small></span><Icon.chev /></summary>
          <dl>
            <div><dt>Source record</dt><dd>{GREEN.primary}</dd></div>
            <div><dt>Checked against</dt><dd>{GREEN.check}</dd></div>
            <div><dt>Grade limits</dt><dd className="mono">A ≥0 · B ≥−2 · C ≥−5 · D ≥−10 points</dd></div>
            <div><dt>How the money is counted</dt><dd>Green cover saves no money directly, so it adds nothing to the extra spending figure. It matters for cooling and rainwater.</dd></div>
          </dl>
        </details></li>
      </ul>

      <h2 className="sec">Rates and assumptions</h2>
      <ul className="lm-list lm-rows">
        {ASSUMPTIONS.map(a => <li key={a.k}><div><b>{a.k}</b><span className="mono">{a.v}</span></div><small>{a.src}</small></li>)}
      </ul>

      <h2 className="sec">How the grade is calculated</h2>
      <ul className="lm-list lm-rows">
        <li><div><b>Weight of a measure</b><span className="mono">0.4 M + 0.3 H + 0.3 E</span></div><small>M is the measure’s share of the money a township can recover, H is its health and legal risk, and E is its environmental harm. H and E are the team’s judgement and are stated so that anyone can question them.</small></li>
        <li><div><b>Score to grade</b><span className="mono">A ≥80 · B ≥65 · C ≥50 · D ≥35</span></div><small>Each measure scores 0 to 100, and the overall score is the weighted average.</small></li>
        <li><div><b>A failed sewage lab test</b><span className="mono">at most D</span></div><small>Treated sewage water outside the discharge limits is a risk to residents’ health.</small></li>
        <li><div><b>Less than 30% of wet waste composted</b><span className="mono">at most C</span></div><small>The Solid Waste Management Rules require large townships to process their wet waste.</small></li>
        <li><div><b>A missing record</b><span className="mono">at most C</span></div><small>The missing measure scores E, and the grade remains provisional until every record is uploaded.</small></li>
        <li><div><b>Any measure graded D or E</b><span className="mono">at most B</span></div><small>An overall A requires every measure to be graded C or better.</small></li>
        <li><div><b>Two records differ</b><span className="mono">by more than {TOLERANCE * 100}%</span></div><small>The less favourable figure is used, and the township is flagged for inspection.</small></li>
      </ul>
    </main>
  )
}

