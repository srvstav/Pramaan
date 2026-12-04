import { useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { GRADES, IND, monthLabel, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, whatsappLink, whatsappText } from '../lib/report'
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
  const share = whatsappLink(whatsappText(t, month))
  return (
    <main className="screen ra-home">
      <header className="home-top">
        <label className="picker">
          <select value={t.id} onChange={e => pick(e.target.value)} aria-label="Your township">{all.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <span>{t.name}</span><Icon.chev />
        </label>
        <span className="tag">Sample data</span>
      </header>
      <p className="muted small home-sub">{t.city} · {t.homes.toLocaleString('en-IN')} homes · {t.residents.toLocaleString('en-IN')} residents</p>
      <div className="chips ra-months" role="tablist" aria-label="Month">
        {months.slice(-6).map(v => <button key={v} role="tab" aria-selected={v === month} className={v === month ? 'on' : ''}
          ref={v === month ? (el => el?.scrollIntoView({ inline: 'center', block: 'nearest' })) : undefined}
          onClick={() => { tap(); setM(v) }}>{monthLabel(v)}</button>)}
      </div>
      <Body key={t.id + month} t={t} m={month}
        top={<a className="btn btn-wa btn-block" href={share} target="_blank" rel="noreferrer"><Icon.wa />Share this report on WhatsApp</a>} />
    </main>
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
