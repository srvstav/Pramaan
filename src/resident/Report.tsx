import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { IND, TOLERANCE, fmt, gradeMonth, monthLabel, rupees } from '../lib/model'
import { useTownship } from '../lib/store'
import { DOC_OF, DOUBTS_FOR_INSPECTION, doubtId, getDoubt, latestMonth, lineFor, monthReport, prevMonth, roundRs, sentOn, toggleDoubt } from '../lib/report'
import { DOCS } from '../app/Docs'
import { G, Icon, IndIcon, Logo, Scale } from '../ui/bits'
import { tap } from '../native'
import '../app/app.css'
import './report.css'

export default function Report() {
  const { id = '', month } = useParams()
  const t = useTownship(id)
  const nav = useNavigate()
  if (!t) return <div className="app"><main className="screen"><p>This township has no report yet. <Link to="/">Back to Pramaan</Link></p></main></div>
  const months = t.months.map(m => m.month)
  const m = month && months.includes(month) ? month : latestMonth(t)!
  return (
    <div className="app">
      <div className="app-col">
        <main className="screen rp">
          <header className="home-top"><Link to="/" aria-label="Pramaan home"><Logo /></Link><span className="tag">Sample data</span></header>
          <div className="chips" role="tablist" aria-label="Month">
            {months.slice(-6).map(x => <button key={x} role="tab" aria-selected={x === m} className={x === m ? 'on' : ''}
              ref={x === m ? (el => el?.scrollIntoView({ inline: 'center', block: 'nearest' })) : undefined}
              onClick={() => nav(`/r/${t.id}/${x}`, { replace: true })}>{monthLabel(x)}</button>)}
          </div>
          <Body t={t} m={m} />
        </main>
      </div>
    </div>
  )
}

export function Body({ t, m }: { t: Township; m: string }) {
  const x = monthReport(t, m)
  const prev = gradeMonth(t, prevMonth(m))
  const [open, setOpen] = useState<Key | null>(null)
  const uploaded = x.keys.length - x.missing.length
  return (
    <>
      <section className="rp-head">
        <h1>{t.name}</h1>
        <p className="muted">Report for {monthLabel(m)} · sent to all {t.homes.toLocaleString('en-IN')} homes on {sentOn(m)}</p>
      </section>

      <section className="hero-card rp-hero">
        <div className="rp-grade"><G g={x.overall} size="lg" /><div><b>Overall grade {x.overall}</b><span>The lowest of the {x.keys.length} measures sets it.</span></div></div>
        <p className="hc-why">
          {x.missing.length
            ? `${x.missing.map(k => IND[k].name).join(' and ')} ${x.missing.length === 1 ? 'scores' : 'score'} E because ${x.missing.length === 1 ? 'its document has' : 'their documents have'} yet to be uploaded. The grade rises as soon as ${x.missing.length === 1 ? 'it arrives' : 'they arrive'}.`
            : `${x.weakest.map(k => IND[k].name).join(' and ')} ${x.weakest.length === 1 ? 'sets' : 'set'} the grade this month.`}
        </p>
        <div className="hc-now"><span>Documents uploaded</span><b className="mono">{uploaded} of {x.keys.length}</b></div>
      </section>

      {x.openFaults > 0 && (
        <section className="money">
          <span className="mono money-n">{roundRs(x.lostMonth)}</span>
          <span>is the estimated loss this month from {x.openFaults} open {x.openFaults === 1 ? 'fault' : 'faults'}, about <b>{rupees(x.lostPerHome)} per home</b>. {x.fixedFaults} fixed so far.</span>
        </section>
      )}

      <h2 className="sec">Your five numbers</h2>
      <ul className="list rp-list">
        {x.keys.map(k => {
          const r = x.readings[k]; const p = prev.readings[k].value
          const isOpen = open === k
          return (
            <li key={k} className={isOpen ? 'open' : ''}>
              <button className="rp-row" aria-expanded={isOpen} onClick={() => { tap(); setOpen(isOpen ? null : k) }}>
                <span className="li-i"><IndIcon k={k} /></span>
                <span className="li-t"><b>{IND[k].name}</b>
                  <span>{r.value === null ? <span className="rp-miss">{lineFor(k, null)}</span> : <><span className="mono">{fmt(r.value, 0)}</span> {lineFor(k, r.value).replace(/^[\d,.]+ ?/, '')}</>}
                    {r.value !== null && p !== null && <span className="muted"> · last month {fmt(p, 0)}</span>}</span>
                </span>
                {(r.flagged || r.value === null) && <span className="li-flag" aria-label="Needs attention"><Icon.flag /></span>}
                <G g={r.grade} />
                <span className="rp-chev"><Icon.chev /></span>
              </button>
              {isOpen && <Evidence t={t} m={m} k={k} />}
            </li>)
        })}
      </ul>

      <section className="rp-how">
        <h2 className="sec">How these numbers are made</h2>
        <p className="muted">Each number comes from a bill or log the township already keeps. A second record from another party confirms it: the bank statement, the pollution board lab test or the solar generation meter. When the two differ by more than {TOLERANCE * 100}%, the worse figure is used and an inspector visits. Pramaan sends this same report to every home at the same time, and every change is logged and sent again.</p>
      </section>
    </>
  )
}

function Evidence({ t, m, k }: { t: Township; m: string; k: Key }) {
  const x = monthReport(t, m)
  const r = x.readings[k]
  const doc = DOCS.find(d => d.key === DOC_OF[k])!
  const done = !!x.rec?.[DOC_OF[k]] && r.value !== null
  const did = doubtId(t.id, m, k)
  const [d, setD] = useState(() => getDoubt(did))
  return (
    <div className="rp-ev">
      <Scale k={k} g={r.grade} />
      {done ? (
        <div className="srcs">
          <div><span className="muted small">{doc.sources[0].label}</span><span className="small">{doc.summary(x.rec!)}</span></div>
          <div><span className="muted small">Second record</span><span className="small">{doc.check(x.rec!).text}</span></div>
        </div>
      ) : <p className="rp-wait small">Waiting for: {doc.needs.toLowerCase()}. Until it is uploaded, this measure scores E.</p>}
      {r.gap !== null && <p className={`tag ${r.flagged ? 'tag-warn' : 'tag-ok'}`}>{fmt(r.gap * 100, 1)}% apart, limit {TOLERANCE * 100}%</p>}
      <p className="small">{r.note}</p>
      <p className="small muted">{IND[k].why}</p>
      <button className={`btn btn-sm ${d.mine ? 'btn-ink' : 'btn-line'} rp-doubt`} onClick={() => { tap(); setD(toggleDoubt(did)) }}>
        <Icon.doubt />{d.mine ? 'You doubt this number' : 'I doubt this'}
      </button>
      {d.n > 0 && <p className="small muted">{d.n} {d.n === 1 ? 'resident doubts' : 'residents doubt'} this number. At {DOUBTS_FOR_INSPECTION}, Pramaan sends an inspector{d.n >= DOUBTS_FOR_INSPECTION ? ', and one is now scheduled' : ''}.</p>}
    </div>
  )
}
