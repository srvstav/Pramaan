import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import type { Key, MonthDocs, Township } from '../lib/model'
import { IND, KEYS, TOLERANCE, feeFor, fmt, gradeFor, gradeQuarter, lakh, monthLabel, monthsOfQuarter, quarterLabel, quarterOf, quartersOf, rupees, worstOf } from '../lib/model'
import { store, useTownship, useTownships } from '../lib/store'
import { G, Icon, Scale } from '../ui/bits'
import { CardStack, GradeHero, MeasureCard, MeasureTab, MoneyLine } from '../ui/grading'
import '../resident/report.css'
import { publicUrl } from '../site/Label'
import { explainGrade, latestMonth, reportUrl, whatsappLink, whatsappText } from '../lib/report'
import { Sheet, DocForm, DOCS, docDone, docsFor } from './Docs'
import './app.css'
import { Ind3D } from '../ui/three'

const CUR = 'pramaan.current'
function useCurrent() {
  const all = useTownships()
  const [id, setId] = useState(() => { try { return localStorage.getItem(CUR) || all[0].id } catch { return all[0].id } })
  const pick = (v: string) => { setId(v); try { localStorage.setItem(CUR, v) } catch { /* ignore */ } }
  return [all.find(t => t.id === id) ?? all[0], pick] as const
}

/** The month whose bills arrive now, and every month of its quarter up to it. */
function openMonths() {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1)
  const last = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  return { last, quarter: quarterOf(last), months: monthsOfQuarter(quarterOf(last)).filter(m => m <= last) }
}
const published = (t: Township) => { const qs = quartersOf(t).filter(q => gradeQuarter(t, q).monthsIn === 3); return qs[qs.length - 1] }

export default function CommitteeApp() {
  const [t, pick] = useCurrent()
  return (
    <div className="app">
      <div className="app-col">
        <Routes>
          <Route index element={<Home t={t} pick={pick} />} />
          <Route path="bills" element={<Bills t={t} />} />
          <Route path="faults" element={<Faults t={t} />} />
          <Route path="share" element={<Share t={t} />} />
          <Route path="i/:key" element={<Detail t={t} />} />
        </Routes>
        <nav className="tabs">
          <NavLink end to="/app" aria-label="Home"><Icon.home /><span>Home</span></NavLink>
          <NavLink to="/app/bills" aria-label="Bills"><Icon.bills /><span>Bills</span></NavLink>
          <NavLink to="/app/faults" aria-label="Faults"><Icon.tool /><span>Faults</span></NavLink>
          <NavLink to="/app/share" aria-label="Report"><Icon.report /><span>Report</span></NavLink>
        </nav>
      </div>
    </div>
  )
}

function Top({ title, back }: { title: string; back?: boolean | string }) {
  const nav = useNavigate()
  return <header className="top">{back && <button className="icon-btn" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Back"><Icon.back /></button>}<h1>{title}</h1><span className="tag">Sample data</span></header>
}

function Home({ t, pick }: { t: Township; pick: (id: string) => void }) {
  const all = useTownships()
  const open = openMonths()
  const pq = published(t)
  const pr = gradeQuarter(t, pq)
  const cur = gradeQuarter(t, open.quarter)
  const todo = open.months.flatMap(m => docsFor(t).filter(d => !docDone(t.months.find(x => x.month === m), d.key)).map(d => ({ m, d })))
  const promised = worstOf(KEYS.filter(k => !pr.readings[k].na).map(k => t.promised[k]))
  const openFaults = t.faults.filter(f => !f.fixed)
  const weak = pr.weakest[0]
  const fixGain = openFaults.filter(f => f.key === weak).reduce((s, f) => s + f.effect, 0)
  const v = pr.readings[weak].value
  const nav = useNavigate()
  const [i, setI] = useState(0)
  const keys = KEYS.filter(k => !pr.readings[k].na)
  const qs = quartersOf(t).filter(q => q < pq)
  const prevQ = qs.length ? gradeQuarter(t, qs[qs.length - 1]) : null
  const after = v === null ? null : IND[weak].lowerIsBetter ? v - fixGain : v + fixGain
  return (
    <main className="screen">
      <header className="home-top">
        <Link to="/" className="icon-btn" aria-label="Back to the Pramaan website"><Icon.back /></Link>
        <label className="picker">
          <select value={t.id} onChange={e => pick(e.target.value)} aria-label="Township">{all.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <span>{t.name}</span><Icon.chev />
        </label>
        <span className="tag">Sample data</span>
      </header>
      <p className="muted small home-sub">{t.city} · {t.homes.toLocaleString('en-IN')} homes · {t.residents.toLocaleString('en-IN')} residents</p>

      {todo.length > 0 ? (
        <Link to="/app/bills" className="task">
          <div><b>{todo.length} {todo.length === 1 ? 'document' : 'documents'} to upload for {[...new Set(todo.map(x => monthLabel(x.m)))].join(' and ')}</b>
            <span>{todo.map(x => x.d.title).slice(0, 3).join(', ')}{todo.length > 3 ? ` and ${todo.length - 3} more` : ''}. Missing documents score E.</span></div>
          <span className="task-go"><Icon.up /></span>
        </Link>
      ) : <div className="task task-done"><Icon.check /><b>All bills for {quarterLabel(open.quarter)} so far are uploaded.</b></div>}

      <GradeHero grade={pr.overall} score={pr.score.score} promised={promised}
        caption={<>Published grade · {quarterLabel(pq)}</>}
        money={<MoneyLine lost={pr.loss.total} homes={t.homes} uncounted={pr.loss.uncounted} periodWord="quarter" />}
        why={explainGrade(pr) + (after !== null && fixGain > 0 ? ` Fixing its open faults would bring ${IND[weak].name.toLowerCase()} to about ${fmt(after, 0)}, which is grade ${gradeFor(weak, after)}.` : '')} />
      <Link to="/app/bills" className="hc-now cm-now"><span><b>{quarterLabel(open.quarter)} so far</b><small>{cur.monthsIn} of 3 months in, score {Math.round(cur.score.score)}. Provisional until every record is uploaded.</small></span><G g={cur.overall} /></Link>

      <div className="sec-row"><h2 className="sec">{quarterLabel(pq)}, measure by measure</h2><span className="small muted">Published</span></div>
      <CardStack label="Measures" active={i} onActive={setI}
        items={keys.map(k => ({ id: k, tab: <MeasureTab k={k} g={pr.readings[k].grade} />,
          node: <MeasureCard r={pr} k={k} prev={prevQ ? prevQ.readings[k].value : null} periodWord="quarter" onEvidence={() => nav(`/app/i/${k}`)} /> }))} />

      {openFaults.length > 0 && (
        <Link to="/app/faults" className="money">
          <span className="mono money-n">{lakh(openFaults.reduce((s, f) => s + f.rupeesPerYear, 0))}</span>
          <span>a year is saved by fixing the {openFaults.length} open {openFaults.length === 1 ? 'fault' : 'faults'} the inspection confirmed. Repairs cost {lakh(openFaults.reduce((s, f) => s + f.repairRs, 0))} once, and Pramaan's fee comes to {lakh(feeFor(t.homes, openFaults.reduce((s, f) => s + f.rupeesPerYear, 0)))} a year: ₹300 a home plus 20% of these savings.</span>
        </Link>
      )}
    </main>
  )
}

function Bills({ t }: { t: Township }) {
  const open = openMonths()
  const prevQ = quartersOf(t).filter(q => q < open.quarter).slice(-1)
  const months = [...(prevQ.length ? monthsOfQuarter(prevQ[0]) : []), ...open.months]
  const firstTodo = open.months.find(m => docsFor(t).some(d => !docDone(t.months.find(x => x.month === m), d.key)))
  const [m, setM] = useState(firstTodo ?? open.last)
  const [edit, setEdit] = useState<typeof DOCS[number]['key'] | null>(null)
  const rec = t.months.find(x => x.month === m)
  const list = docsFor(t)
  const done = list.filter(d => docDone(rec, d.key)).length
  return (
    <main className="screen">
      <Top title="Bills" back="/app" />
      <div className="chips" role="tablist">
        {months.map(x => { const r = t.months.find(y => y.month === x); const n = list.filter(d => docDone(r, d.key)).length; return (
          <button key={x} role="tab" aria-selected={x === m} className={x === m ? 'on' : ''} ref={x === m ? (el => el?.scrollIntoView({ inline: 'center', block: 'nearest' })) : undefined} onClick={() => setM(x)}>{monthLabel(x)}<span className={`dot ${n === list.length ? 'ok' : ''}`} /></button>) })}
      </div>
      <div className="progress" aria-label={`${done} of ${list.length} uploaded`}><span style={{ transform: `scaleX(${done / list.length})` }} /></div>
      <p className="muted small">{done} of {list.length} documents uploaded for {monthLabel(m)}. Each one is matched with a second record from another party.</p>
      <ul className="docs">
        {list.map(d => { const ok = docDone(rec, d.key); const chk = ok ? d.check(rec!) : null; return (
          <li key={d.key}><button onClick={() => setEdit(d.key)}>
            <span className="li-i"><Ind3D k={d.ind} /></span>
            <span className="li-t"><b>{d.title}</b><span>{ok ? d.summary(rec!) : d.needs}</span>
              {chk && <span className={`tag ${chk.ok ? 'tag-ok' : 'tag-warn'}`}>{chk.text}</span>}</span>
            {ok ? <span className={`done ${chk && !chk.ok ? 'warn' : ''}`} aria-label={chk && !chk.ok ? 'Uploaded, needs attention' : 'Uploaded and matched'}>{chk && !chk.ok ? '!' : <Icon.check />}</span> : <span className="btn btn-lime btn-sm">Upload</span>}
          </button></li>) })}
      </ul>
      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={edit ? `${DOCS.find(d => d.key === edit)!.title}, ${monthLabel(m)}` : ''}>
        {edit && <DocForm kind={edit} rec={rec} onSave={(patch: Partial<MonthDocs>) => { store.setMonth(t.id, { ...(rec ?? { month: m }), ...patch, month: m }); setEdit(null) }} />}
      </Sheet>
    </main>
  )
}

function Faults({ t }: { t: Township }) {
  const open = t.faults.filter(f => !f.fixed)
  const total = open.reduce((s, f) => s + f.rupeesPerYear, 0)
  return (
    <main className="screen">
      <Top title="Faults" back="/app" />
      {t.faults.length === 0 ? <p className="empty-s">No faults have been found yet. Faults appear here after the first inspection of {t.name}.</p> : <>
        <div className="fault-sum"><span className="mono money-n">{lakh(total)}</span><span className="muted">a year is saved by fixing the {open.length} open {open.length === 1 ? 'fault' : 'faults'}. Each was found from the bills and confirmed by an inspection. The wet waste fault saves no money because Indore’s waste fee is flat.</span></div>
        <ul className="faults">
          {t.faults.map(f => { const months = Math.max(1, Math.round((f.repairRs / f.rupeesPerYear) * 12)); return (
            <li key={f.id} className={f.fixed ? 'fixed' : ''}>
              <div className="f-head"><span className="li-i"><Ind3D k={f.key} /></span><b>{f.title}</b></div>
              <p>{f.found}</p>
              <p><b className="f-fix">Fix:</b> {f.fix}</p>
              <dl className="f-nums">
                <div><dt>Lost each year</dt><dd className="mono">{rupees(f.rupeesPerYear)}</dd></div>
                <div><dt>Repair cost</dt><dd className="mono">{rupees(f.repairRs)}</dd></div>
                <div><dt>Pays back in</dt><dd className="mono">{months} {months === 1 ? 'month' : 'months'}</dd></div>
              </dl>
              <span className="muted small">{f.quantity} wasted · moves {IND[f.key].name.toLowerCase()} by {f.effect} {IND[f.key].unit.split(' ')[0] === '%' ? 'points' : IND[f.key].unit}</span>
              <button className={`btn btn-sm ${f.fixed ? 'btn-line' : 'btn-ink'}`} onClick={() => store.toggleFault(t.id, f.id)}>{f.fixed ? 'Reopen' : 'Mark as fixed'}</button>
            </li>) })}
        </ul></>}
    </main>
  )
}

function Share({ t }: { t: Township }) {
  const url = publicUrl(t.id)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#14301f', light: '#ffffff' } }).then(setQr) }, [url])
  const pq = published(t); const r = gradeQuarter(t, pq)
  const share = async () => {
    const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* clipboard refused */ } }
    if (navigator.share) { try { await navigator.share({ title: `${t.name} Pramaan label`, url }) } catch (e) { if ((e as Error).name !== 'AbortError') await copy() } }
    else await copy()
  }
  return (
    <main className="screen">
      <Top title="Resident report" back="/app" />
      <p className="muted">Pramaan sends this report to every home on the 5th of each month. Share it in the society WhatsApp group as well.</p>
      <div className="rp-preview">
        <div className="wa-bubble">{whatsappText(t, latestMonth(t)!)}</div>
        <a className="btn btn-wa btn-block" href={whatsappLink(whatsappText(t, latestMonth(t)!))} target="_blank" rel="noreferrer"><Icon.wa />Send on WhatsApp</a>
        <Link className="btn btn-line btn-block" to={reportUrl(t.id, latestMonth(t)!).split('#')[1]}>Open the resident report</Link>
      </div>
      <h2 className="sec">Public label for buyers</h2>
      <p className="muted">Print the QR code for the society notice board and the sales office.</p>
      <div className="share-card">
        <div className="sc-top"><b>{t.name}</b><span className="muted small">{quarterLabel(pq)}</span></div>
        <div className="sc-g"><G g={worstOf(KEYS.map(k => t.promised[k]))} size="lg" ghost /><G g={r.overall} size="lg" /></div>
        {qr && <img src={qr} alt="QR code for the public label" width={200} height={200} />}
      </div>
      <div className="share-act">
        <button className="btn btn-ink btn-block" onClick={share}><Icon.share />{copied ? 'Link copied' : 'Share the label'}</button>
        <Link className="btn btn-line btn-block" to={`/t/${t.id}`}>Open the public label</Link>
        <button className="btn btn-line btn-block" onClick={() => { store.reset() }}>Reset sample data</button>
      </div>
    </main>
  )
}

function Detail({ t }: { t: Township }) {
  const { key = 'water' } = useParams() as { key: Key }
  const d = IND[key]
  const qs = quartersOf(t).filter(q => gradeQuarter(t, q).monthsIn === 3)
  const hist = useMemo(() => qs.map(q => ({ q, r: gradeQuarter(t, q).readings[key] })), [t, key, qs.join()])
  const x = hist[hist.length - 1]?.r
  const tm = useTownship(t.id)!
  const faults = tm.faults.filter(f => f.key === key)
  if (!x) return null
  const vs = [...hist.map(h => h.r.value ?? 0), ...d.limits]; const lo = Math.min(...vs) * 0.85, hi = Math.max(...vs)
  const srcA = key === 'solar' ? 'Inverter' : key === 'reuse' ? 'Operator report' : 'Bills uploaded'
  const srcB = key === 'solar' ? 'Generation meter' : key === 'reuse' ? 'Months that passed the lab test' : 'Bank statement payments'
  return (
    <main className="screen">
      <Top title={d.name} back />
      <section className="det-head">
        <G g={x.grade} size="lg" />
        <div><span className="mono det-v">{fmt(x.value, 1)}</span><span className="muted">{d.unit}, {quarterLabel(hist[hist.length - 1].q)}</span></div>
      </section>
      <Scale k={key} g={x.grade} />
      <h2 className="sec">Two sources</h2>
      <div className="srcs">
        <div><span className="muted small">{srcA}</span><span className="mono">{fmt(x.sourceA, 1)}</span><span className="small">{d.primary}</span></div>
        <div><span className="muted small">{srcB}</span><span className="mono">{fmt(x.sourceB, 1)}</span><span className="small">{d.check}</span></div>
      </div>
      <p className={`tag ${x.flagged ? 'tag-warn' : 'tag-ok'} det-gap`}>{x.gap === null ? 'No reading' : `${fmt(x.gap * 100, 1)}% apart, limit ${TOLERANCE * 100}%`}</p>
      <p className="det-note">{x.note}</p>
      <h2 className="sec">Each quarter</h2>
      <div className="bars">
        {hist.map(h => <div key={h.q}><span className="mono small">{fmt(h.r.value, 0)}</span><i className={`g-${h.r.grade}`} style={{ height: `${Math.max(4, (((h.r.value ?? lo) - lo) / (hi - lo)) * 100)}%` }} /><span className="small muted">{quarterLabel(h.q).replace(/ \d{4}$/, '')}</span></div>)}
      </div>
      <h2 className="sec">Why it counts</h2>
      <p className="muted">{d.why}</p>{/* spacer for tab bar */}
      {faults.length > 0 && <><h2 className="sec">Faults affecting it</h2>
        <ul className="list">{faults.map(f => <li key={f.id}><Link to="/app/faults"><span className="li-t"><b>{f.title}</b><span>{rupees(f.rupeesPerYear)} a year{f.fixed ? ', fixed' : ''}</span></span><Icon.chev /></Link></li>)}</ul></>}
    </main>
  )
}
