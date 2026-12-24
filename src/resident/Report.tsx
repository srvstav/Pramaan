import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { IND, TOLERANCE, fmt, gradeMonth, monthLabel } from '../lib/model'
import { useTownship } from '../lib/store'
import { GreenResident } from '../ui/green'
import { DOC_OF, doubtId, getDoubt, latestCompleteMonth, monthReport, prevMonth, sentOn, toggleDoubt } from '../lib/report'
import { CardStack, GradeHero, MeasureCard, MeasureTab, MoneyLine } from '../ui/grading'
import { DOCS } from '../app/Docs'
import { Icon, Logo } from '../ui/bits'
import { tap } from '../native'
import '../app/app.css'
import './report.css'
import { Back } from '../ui/back'

export default function Report() {
  const { id = '', month } = useParams()
  const t = useTownship(id)
  const nav = useNavigate()
  if (!t) return <div className="app"><main className="screen"><p>This township has no report yet. <Link to="/">Back to Pramaan</Link></p></main></div>
  const months = t.months.map(m => m.month)
  const m = month && months.includes(month) ? month : latestCompleteMonth(t)!
  return (
    <div className="app">
      <div className="app-col">
        <main className="screen rp">
          <header className="home-top"><Back to="/" /><Link to="/" aria-label="Pramaan home" className="rp-logo"><Logo /></Link><span className="tag">Sample data</span></header>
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

// Defined once: an inline ref would run, and scroll the page, on every render.
const scrollToPanel = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: 'smooth', block: 'start' })

export function Body({ t, m, action }: { t: Township; m: string; action?: ReactNode }) {
  const x = monthReport(t, m)
  const r = gradeMonth(t, m)
  const prev = gradeMonth(t, prevMonth(m))
  const [i, setI] = useState(0)
  const [ev, setEv] = useState(false)
  const k = x.keys[Math.min(i, x.keys.length - 1)]
  const uploaded = x.keys.length - x.missing.length
  return (
    <>
      <GradeHero grade={x.overall} score={x.score.score} why={x.why} action={action}
        caption={<>{monthLabel(m)} · sent {sentOn(m)}</>}
        money={<MoneyLine lost={x.lostMonth} homes={t.homes} uncounted={x.loss.uncounted} periodWord="month" />} />

      <div className="sec-row"><h2 className="sec">Your township's {x.keys.length} measures</h2><span className="small muted">{uploaded} of {x.keys.length} records uploaded</span></div>
      <CardStack label="Measures" active={i} onActive={v => { setI(v); setEv(false) }}
        items={x.keys.map(kk => ({ id: kk, tab: <MeasureTab k={kk} g={x.readings[kk].grade} />,
          node: <MeasureCard r={r} k={kk} prev={prev.monthsIn ? prev.readings[kk].value : null} periodWord="month" evidenceOpen={ev && kk === k} onEvidence={() => { tap(); setEv(o => !o) }} /> }))} />
      {ev && <section className="ev-panel" key={k} ref={scrollToPanel}><h3>Records for {IND[k].name.toLowerCase()}</h3><Evidence t={t} m={m} k={k} /></section>}
      <GreenResident id={t.id} name={t.name} />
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
      {done ? (
        <div className="srcs">
          <div><span className="muted small">{doc.sources[0].label}</span><span className="small">{doc.summary(x.rec!)}</span></div>
          <div><span className="muted small">Second record</span><span className="small">{doc.check(x.rec!).text}</span></div>
        </div>
      ) : <p className="rp-wait small">Waiting for: {doc.needs.toLowerCase()}. Until it is uploaded, this measure scores E.</p>}
      {r.gap !== null && <p className={`tag ${r.flagged ? 'tag-warn' : 'tag-ok'}`}>{fmt(r.gap * 100, 1)}% apart, limit {TOLERANCE * 100}%</p>}
      <p className="small">{r.note}</p>
      <button className={`btn btn-sm ${d.mine ? 'btn-ink' : 'btn-line'} rp-doubt`} onClick={() => { tap(); setD(toggleDoubt(did)) }}>
        <Icon.doubt />{d.mine ? 'You doubt this number' : 'I doubt this'}
      </button>
      {d.mine && <p className="small muted">Pramaan rechecks this number against its original bill and answers here. If the question stays open, an inspector visits.</p>}
    </div>
  )
}
