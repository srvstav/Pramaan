import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { FEE_PER_HOME, GRADES, IND, KEYS, MONTH, SAVINGS_PER_HOME, SOLAR_MONTHLY, TOLERANCE, fmt, gradeQuarter, lakh, monthLabel, quarterLabel, quartersOf, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, lineFor, monthReport, roundRs, whatsappText } from '../lib/report'
import { G, Icon, IndIcon, Logo } from '../ui/bits'
import { Ring } from '../resident/ResidentApp'
import { findAnomalies, topByMeasure } from '../lib/anomaly'
import { weightsFor } from '../lib/score'

const W = weightsFor(KEYS)
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
import '../resident/resident.css'
import './site.css'

/* ---------- small motion helpers ---------- */

/** Adds the class `in` to every [data-r] element once it scrolls into view. */
function useReveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-r]')]
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    els.forEach(e => io.observe(e))
    return () => io.disconnect()
  }, [])
}

/** Counts a number up from zero when it first appears. */
function Count({ to, format = (n: number) => fmt(n, 0) }: { to: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [v, setV] = useState(to)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    setV(0)
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now(), dur = 1400
      const step = (t: number) => { const p = Math.min(1, (t - t0) / dur); setV(to * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step) }
      requestAnimationFrame(step)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [to])
  return <span ref={ref} className="num">{format(v)}</span>
}

function Eyebrow({ children }: { children: ReactNode }) { return <span className="eyebrow">{children}</span> }

/* ---------- hero ---------- */

function Phone({ t }: { t: Township }) {
  const m = latestCompleteMonth(t)!
  const x = monthReport(t, m)
  return (
    <div className="phone" aria-label={`The resident app showing ${t.name}'s report for ${monthLabel(m)}`} role="img">
      <div className="phone-in">
        <div className="ph-status"><span>9:41</span><span className="ph-island" /><span className="ph-bat" /></div>
        <div className="ph-hero">
          <span className="ph-pill">{t.name}</span>
          <span className="ph-meta">{t.city} · {t.homes.toLocaleString('en-IN')} homes</span>
        </div>
        <div className="ph-sheet">
          <div className="ph-months">{t.months.slice(-4).map(v => <span key={v.month} className={v.month === m ? 'on' : ''}>{MONTH[+v.month.slice(5) - 1]}</span>)}</div>
          <div className="ph-sum">
            <Ring keys={x.keys} grades={x.keys.map(k => x.readings[k].grade)} overall={x.overall} />
            <div>
              <small>{monthLabel(m)} report</small>
              <b>Overall grade {x.overall}</b>
              <span><b className="num">{roundRs(x.lostMonth)}</b> lost this month, about {rupees(x.lostPerHome)} per home</span>
            </div>
          </div>
          <ul className="ph-list">
            {x.keys.map(k => (
              <li key={k}>
                <span className="ph-i"><IndIcon k={k} /></span>
                <span className="ph-t"><b>{IND[k].name}</b><span>{lineFor(k, x.readings[k].value)}</span></span>
                <G g={x.readings[k].grade} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function Hero() {
  const t = useTownships()[0]
  const m = latestCompleteMonth(t)!
  const rec = t.months.find(v => v.month === m)!
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = stage.current
    if (!el || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', String((e.clientX - r.left) / r.width - 0.5))
      el.style.setProperty('--my', String((e.clientY - r.top) / r.height - 0.5))
    }
    el.addEventListener('pointermove', move)
    return () => el.removeEventListener('pointermove', move)
  }, [])
  const solarDays = [62, 64, 61, 63, 60, 0, 0, 58, 63, 61, 64, 0, 62, 60]
  return (
    <section className="hero">
      <div className="hero-bg" aria-hidden><span className="blob b1" /><span className="blob b2" /><span className="blob b3" /><span className="grid" /></div>
      <div className="wrap hero-copy">
        <span className="hero-pill" data-r><span className="live-dot" />Built for housing townships in Indore</span>
        <h1 className="display" data-r>Every home sees where the <span className="ink-grad">maintenance money</span> goes.</h1>
        <p className="lead" data-r>Pramaan reads the bills a township already pays, checks each figure against a second record, and sends every family the same monthly report on water, electricity, solar and waste, in the app and on WhatsApp.</p>
        <div className="cta" data-r>
          <Link to="/home" className="btn btn-ink btn-lg">Open the resident app<Icon.chev /></Link>
          <a href="#measures" className="btn btn-glass btn-lg">See what we check</a>
        </div>
      </div>

      <div className="stage wrap" ref={stage} data-r>
        <Phone t={t} />
        <div className="float f1">
          <span className="f-k">Water bill · {MONTH[+m.slice(5) - 1]}</span>
          <b className="num">{rupees(rec.water!.municipalRs + rec.water!.tankerRs)}</b>
          <span className="f-ok"><Icon.check />Matches the bank statement</span>
        </div>
        <div className="float f2">
          <span className="f-k">Inverter 2 · daily units</span>
          <span className="spark" aria-hidden>{solarDays.map((v, i) => <i key={i} style={{ height: `${v ? (v / 64) * 100 : 6}%` }} className={v ? '' : 'z'} />)}</span>
          <span className="f-warn"><Icon.flag />3 days at zero output</span>
        </div>
        <div className="float f3 wa">
          <span className="f-k">WhatsApp · Pramaan</span>
          <p><b>{t.name}</b>, {monthLabel(m)}. Overall grade {monthReport(t, m).overall}. Tap any number to see where it came from.</p>
        </div>
        <div className="float f4">
          <span className="f-k">Second record</span>
          <b>Pollution board lab test</b>
          <span className="muted">checks the sewage plant report</span>
        </div>
      </div>
    </section>
  )
}

/* ---------- sources marquee ---------- */

const SOURCES = ['Municipal water bill', 'Tanker invoices', 'Common-area electricity bill', 'Sewage plant operator report', 'Pollution board lab test', 'Solar inverter log', 'Generation meter reading', 'Composter weigh log', 'Waste collector invoice', 'Society bank statement']
function Marquee() {
  const row = [...SOURCES, ...SOURCES]
  return (
    <section className="marq" aria-label="Records Pramaan reads">
      <p className="marq-h">Built on the records a township already keeps</p>
      <div className="marq-track"><div className="marq-row">{row.map((s, i) => <span key={i} aria-hidden={i >= SOURCES.length}><Icon.bills />{s}</span>)}</div></div>
    </section>
  )
}

/* ---------- stakes ---------- */

function Stakes() {
  return (
    <section className="stakes wrap">
      <Eyebrow>Why it matters</Eyebrow>
      <h2 className="h2 statement" data-r>Each family pays for the township’s water, power and upkeep through maintenance. <span>Pramaan shows them, every month, how much of that money is lost and to what.</span></h2>
      <div className="stats">
        <div className="stat" data-r><b><Count to={11.5} format={n => '₹' + n.toFixed(1)} /><small>lakh</small></b><span>lost a year in a 1,000-home township, which fixing can recover. This is our estimate from Indore tariffs.</span></div>
        <div className="stat" data-r><b><Count to={29600} /><small>kL</small></b><span>of water a year saved by flat-wise meters and tank repairs, about 15% of what such a township draws.</span></div>
        <div className="stat" data-r><b><Count to={42} /><small>t CO₂</small></b><span>a year avoided, using the Central Electricity Authority’s grid factor of 0.727 kg per unit.</span></div>
      </div>
    </section>
  )
}

/* ---------- five measures bento ---------- */

function MiniWater() {
  const v = 122, max = 160
  return (
    <div className="mini mw" aria-hidden>
      <div className="mw-bar"><i style={{ width: `${(v / max) * 100}%` }} /><em style={{ left: `${(135 / max) * 100}%` }}>135 L norm</em></div>
      <div className="mw-l"><span>0</span><span className="num">{v} L per person a day</span><span>{max}</span></div>
    </div>
  )
}
function MiniReuse() {
  const p = 72, r = 34, c = 2 * Math.PI * r
  return (
    <div className="mini mr" aria-hidden>
      <svg viewBox="0 0 84 84" width="96" height="96"><circle cx="42" cy="42" r={r} stroke="var(--mint)" strokeWidth="10" fill="none" /><circle cx="42" cy="42" r={r} stroke="var(--gA)" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 42 42)" className="draw" /></svg>
      <div><b className="num">{p}%</b><span>of water drawn is treated and used again for flushing and gardens</span></div>
    </div>
  )
}
function MiniPower() {
  const h = [62, 58, 57, 56, 58, 40, 34, 30, 26, 24, 22, 22, 23, 24, 26, 28, 32, 46, 60, 64, 66, 64, 63, 62]
  return (
    <div className="mini mp" aria-hidden>
      <div className="mp-bars">{h.map((v, i) => <i key={i} style={{ height: `${v}%` }} className={i < 5 ? 'hot' : ''} />)}</div>
      <div className="mp-l"><span>12 am</span><span className="hot-l">Pumps and lights on timers until 5 am</span><span>11 pm</span></div>
    </div>
  )
}
function MiniSolar() {
  const got = [0.86, 0.84, 0.8, 0.79, 0.78, 0.76, 0.75, 0.74, 0.74, 0.73, 0.71, 0.72]
  const max = Math.max(...SOLAR_MONTHLY)
  return (
    <div className="mini ms" aria-hidden>
      <div className="ms-bars">{SOLAR_MONTHLY.map((e, i) => (
        <span key={i}><i className="exp" style={{ height: `${(e / max) * 100}%` }} /><i className="got" style={{ height: `${(e * got[i] / max) * 100}%` }} /><small>{MONTH[i][0]}</small></span>
      ))}</div>
      <div className="ms-k"><span><i className="exp" />Expected for Indore that month</span><span><i className="got" />Produced</span></div>
    </div>
  )
}
function MiniWaste() {
  return (
    <div className="mini mws" aria-hidden>
      <div className="mws-bar"><i style={{ width: '50%' }}>Composted on site</i><i style={{ width: '50%' }}>Sent to collector</i></div>
      <span>Composter rated for all of it, running at half</span>
    </div>
  )
}
const MINI: Record<Key, () => JSX.Element> = { water: MiniWater, reuse: MiniReuse, energy: MiniPower, solar: MiniSolar, waste: MiniWaste }
const CHECKS: Record<Key, string[]> = {
  water: ['Municipal bill against the bank payment', 'Tanker invoices and gate log', 'Litres per person against the 135 L norm', 'Night flow that points to overflowing tanks'],
  reuse: ['Operator report against the lab test', 'Treated water against fresh water saved', 'Plant power use against volume treated', 'Discharge limits of CPCB 2017 and NGT 2019'],
  energy: ['Bill against the bank payment', 'Units per home against similar townships', 'Night use from pumps and corridor lights', 'Sewage plant on its own sub-meter'],
  solar: ['Inverter against the generation meter', 'Days at zero output and inverter trips', 'One string producing less than the others', 'Yearly ageing of about 0.5%'],
  waste: ['Weigh log against the collector invoice', 'Segregation spot check of 20 bins', 'Composter load against its rated capacity', 'Compost quality under the Fertiliser Control Order'],
}

function Measures() {
  return (
    <section className="measures wrap" id="measures">
      <Eyebrow>What we grade</Eyebrow>
      <h2 className="h2" data-r>Five numbers, each checked against a second record.</h2>
      <p className="lead" data-r>Each measure is read from a bill or log and confirmed by a record kept by another party. When the two differ by more than {TOLERANCE * 100}%, the worse figure counts and an inspector visits.</p>
      <div className="bento">
        {KEYS.map((k, i) => {
          const d = IND[k], Mini = MINI[k]
          return (
            <article key={k} className={`tile tile-${k}`} data-r style={{ transitionDelay: `${(i % 3) * 70}ms` }}>
              <header><span className="tile-i"><IndIcon k={k} /></span><div><h3>{d.name}</h3><span>{d.unit}</span></div></header>
              <Mini />
              <div className="tile-src"><div><small>Read from</small><span>{d.primary}</span></div><div><small>Checked against</small><span>{d.check}</span></div></div>
              <ul className="tile-checks">{CHECKS[k].map(c => <li key={c}><Icon.check />{c}</li>)}</ul>
              <div className="tile-scale">{GRADES.map((g, j) => <span key={g}><G g={g} /><small className="num">{j < 4 ? `${d.lowerIsBetter ? '≤' : '≥'}${d.limits[j]}` : 'else'}</small></span>)}</div>
            </article>
          )
        })}
        <article className="tile tile-rule" data-r>
          <h3>One grade, weighted by what matters most to families.</h3>
          <p>Each measure counts in proportion to its effect on residents’ money, health and environment. Serious failures set a ceiling: treated water that fails the lab test holds a township at D, and an A needs every measure at C or better.</p>
          <ul className="weights" aria-label="Weight of each measure">
            {KEYS.map(k => <li key={k}><span>{IND[k].name}</span><i style={{ width: `${W[k] * 100 / 0.33}%` }} /><b className="num">{Math.round(W[k] * 100)}%</b></li>)}
          </ul>
        </article>
      </div>
    </section>
  )
}

/* ---------- flow ---------- */

function Flow() {
  const steps = [
    { n: '01', h: 'Bills are uploaded', p: 'The facility manager uploads the month’s bills, reports and the bank statement. The app reads each figure from the file.' },
    { n: '02', h: 'Each figure is matched', p: 'Every bill is matched with its bank payment, the sewage plant report with the lab test, and the inverter with the generation meter.' },
    { n: '03', h: 'Patterns are checked', p: 'The fault finder compares this month with the township’s own history and with linked measures, such as water drawn against sewage inflow.' },
    { n: '04', h: 'Every home gets the report', p: 'Every family receives the same report at the same moment. Any resident can open the evidence behind a number or question it.' },
  ]
  return (
    <section className="flow" id="how">
      <div className="wrap">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="h2" data-r>From a paper bill to a grade every family can read.</h2>
        <ol className="flow-steps">
          {steps.map((s, i) => <li key={s.n} data-r style={{ transitionDelay: `${i * 90}ms` }}><span className="flow-n">{s.n}</span><h3>{s.h}</h3><p>{s.p}</p></li>)}
        </ol>
      </div>
    </section>
  )
}

/* ---------- fault finder ---------- */

function Faults() {
  const t = useTownships()[0]
  const found = useMemo(() => topByMeasure(findAnomalies(t)), [t])
  const total = t.faults.filter(f => !f.fixed).reduce((s, f) => s + f.rupeesPerYear, 0)
  return (
    <section className="faults-s wrap" id="faults">
      <div className="fs-l">
        <Eyebrow>Fault finder</Eyebrow>
        <h2 className="h2" data-r>It points the inspector to the right tank, pump or inverter.</h2>
        <p className="lead" data-r>The fault finder learns what a normal month looks like from each township’s own history, adjusted for the season. It flags a sudden jump, a slow slide over months, or two records that disagree, and names the likely cause, so an inspection starts in the right place.</p>
        <div className="fs-total" data-r><span>Open faults at {t.name}</span><b className="num">{lakh(total)}</b><span>a year, about {rupees(total / t.homes)} per home</span></div>
      </div>
      <ul className="fs-list">
        {found.slice(0, 4).map((a, i) => (
          <li key={a.id} data-r style={{ transitionDelay: `${i * 80}ms` }}>
            <span className="fs-i"><IndIcon k={a.key} /></span>
            <div>
              <div className="fs-top"><b>{a.title}</b><span className={`fs-score s-${a.level}`}>{a.level === 'high' ? 'Strong signal' : 'Worth a look'}</span></div>
              <p>{a.detail}</p>
              <span className="fs-m">{monthLabel(a.month)} · {a.cause}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- WhatsApp report ---------- */

function Report() {
  const t = useTownships()[0]
  const m = latestCompleteMonth(t)!
  const x = monthReport(t, m)
  const text = whatsappText(t, m).split('\n').filter(l => !l.startsWith('See every'))
  return (
    <section className="wa-s">
      <div className="wrap wa-in">
        <div className="wa-copy">
          <Eyebrow>The resident report</Eyebrow>
          <h2 className="h2" data-r>The same report reaches every home at the same moment.</h2>
          <ul className="wa-points">
            <li data-r><b>Directly to families.</b> Pramaan sends the report itself, in the app and on WhatsApp, so every home reads the same figures.</li>
            <li data-r><b>Evidence behind every number.</b> Tap a measure to see the bill it came from and the second record that confirms it.</li>
            <li data-r><b>“I doubt this.”</b> Pramaan rechecks a questioned number against its original bill, and an inspector visits if the question stays open.</li>
            <li data-r><b>Every change is logged.</b> A corrected figure is sent again to every home with the reason.</li>
          </ul>
          <Link to={`/r/${t.id}`} className="btn btn-ink btn-lg">Open the sample report<Icon.chev /></Link>
        </div>
        <div className="chat" data-r aria-label="A sample WhatsApp report">
          <div className="chat-top"><span className="chat-av"><Logo /></span><div><b>Pramaan</b><small>Verified report</small></div></div>
          <div className="chat-body">
            <div className="bubble">
              {text.map((l, i) => l === '' ? <br key={i} /> : <p key={i}>{l.startsWith('*') ? <b>{l.replace(/\*/g, '')}</b> : l}</p>)}
              <span className="bubble-t">9:00 am</span>
            </div>
            <div className="bubble me">Why is solar a {x.readings.solar.grade} this month?<span className="bubble-t">9:04 am</span></div>
            <div className="bubble">Panels gave {fmt(x.readings.solar.value, 0)}% of the output expected for Indore in {MONTH_LONG[+m.slice(5) - 1]}. The inspection found dust and inverter 2 tripping daily, and the repair is scheduled.<span className="bubble-t">9:04 am</span></div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- money ---------- */

function Calculator() {
  const [homes, setHomes] = useState(1000)
  const save = homes * SAVINGS_PER_HOME, fee = homes * FEE_PER_HOME, net = save - fee
  const pct = ((homes - 200) / (3000 - 200)) * 100
  return (
    <section className="calc wrap" id="money">
      <div className="calc-card" data-r>
        <div className="calc-l">
          <Eyebrow>What a township keeps</Eyebrow>
          <h2 className="h2">Savings stay with the families who pay.</h2>
          <label className="calc-in">
            <span>Homes in the township <b className="num">{homes.toLocaleString('en-IN')}</b></span>
            <input type="range" min={200} max={3000} step={50} value={homes} onChange={e => setHomes(+e.target.value)} style={{ ['--p' as string]: `${pct}%` }} />
          </label>
          <p className="note">This is an estimate for a township on Indore municipal water: 15% less water with flat-wise meters at ₹24.70 per kL, 10% less common-area electricity at ₹7.24 per unit, and 10% more solar output from cleaning and repairs. A township’s real figure comes from its own bills.</p>
        </div>
        <div className="calc-r">
          <div className="big num">{lakh(net).replace(' lakh', '')}<small>lakh a year</small></div>
          <p className="big-sub">stays with the residents after Pramaan’s fee, which is {rupees(net / homes)} for each home.</p>
          <dl className="ledger">
            <div><dt>Water, electricity and solar saved</dt><dd className="num">{lakh(save)}</dd></div>
            <div><dt>Pramaan fee at {rupees(FEE_PER_HOME)} a home</dt><dd className="num">−{lakh(fee)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function Who() {
  const items = [
    { tag: 'Residents', h: `${rupees(SAVINGS_PER_HOME - FEE_PER_HOME)} a year for each home`, p: 'Families keep the money that leaks and faults were costing them, and see each month where their maintenance goes.' },
    { tag: 'Committees', h: 'A list of what to fix first', p: 'Each fault comes with its cost in rupees a year and a vendor quote, so the committee spends where it saves the most.' },
    { tag: 'Home buyers', h: 'A measured grade before they pay', p: 'Buyers see a township’s grade and its history next to the grade the builder promised.' },
    { tag: 'Banks', h: 'Verified use of green loans', p: `RBI’s 2023 green deposit framework asks for third-party checks on green funds. Pramaan proposes to provide them for ${rupees(1200)} per green home loan a year.` },
  ]
  return (
    <section className="who wrap" id="who">
      <Eyebrow>Who gains</Eyebrow>
      <h2 className="h2" data-r>Four groups gain from one honest number.</h2>
      <div className="who-grid">{items.map((x, i) => <article key={x.tag} data-r style={{ transitionDelay: `${i * 70}ms` }}><span className="tag">{x.tag}</span><h3>{x.h}</h3><p>{x.p}</p></article>)}</div>
    </section>
  )
}

function latestPublished(t: Township) {
  const qs = quartersOf(t).filter(q => gradeQuarter(t, q).monthsIn === 3)
  return gradeQuarter(t, qs[qs.length - 1])
}
function worstPromised(t: Township) { return Object.values(t.promised).sort().reverse()[0] }

function Lookup() {
  const all = useTownships()
  const [q, setQ] = useState('')
  const found = useMemo(() => all.filter(t => (t.name + t.city + t.rera).toLowerCase().includes(q.trim().toLowerCase())), [all, q])
  return (
    <section className="lookup wrap" id="lookup">
      <Eyebrow>Public grades</Eyebrow>
      <h2 className="h2" data-r>Look up a township.</h2>
      <label className="search" data-r><Icon.search /><input placeholder="Township name, city or RERA number" value={q} onChange={e => setQ(e.target.value)} aria-label="Search townships" /></label>
      <ul className="results">
        {found.map(t => { const r = latestPublished(t); return (
          <li key={t.id}><Link to={`/t/${t.id}`}>
            <div><b>{t.name}</b><span>{t.city} · RERA {t.rera} · {quarterLabel(r.quarter)}</span></div>
            <div className="res-g"><span className="small muted">Promised</span><G g={worstPromised(t)} ghost /><span className="small muted">Measured</span><G g={r.overall} /><Icon.chev /></div>
          </Link></li>) })}
        {!found.length && <li className="empty">Try a city or a RERA number. “{q}” matches none of the sample townships.</li>}
      </ul>
      <p className="note">These three townships are sample data made for this demonstration.</p>
    </section>
  )
}

/* ---------- page ---------- */

export default function Site() {
  useReveal()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => { const f = () => setScrolled(window.scrollY > 12); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [])
  return (
    <div className="site">
      <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="nav-in">
          <Link to="/" aria-label="Pramaan home"><Logo /></Link>
          <nav className="nav-links">
            <a href="#measures">What we grade</a><a href="#how">How it works</a><a href="#faults">Fault finder</a><a href="#money">Savings</a><a href="#lookup">Townships</a>
          </nav>
          <Link to="/app" className="btn btn-ink btn-sm">Committee login</Link>
        </div>
      </header>
      <Hero />
      <Marquee />
      <Stakes />
      <Measures />
      <Flow />
      <Faults />
      <Report />
      <Calculator />
      <Who />
      <Lookup />
      <section className="end">
        <div className="wrap end-in">
          <h2 className="display end-h" data-r>Start with one quarter of bills.</h2>
          <p className="lead" data-r>A housing society can upload last quarter’s bills today and see its first provisional grade, the faults behind it and what each fault costs in rupees.</p>
          <div className="cta" data-r><Link to="/app" className="btn btn-pista btn-lg">Open the committee app<Icon.chev /></Link><Link to="/home" className="btn btn-ghost-l btn-lg">Resident app</Link></div>
          <footer className="foot"><Logo light /><span>Made by Team Pramaan, Manipal University Jaipur, for MFSS SUSTAIN-AI 2026 at IIT Indore. Townships shown are sample data.</span></footer>
        </div>
      </section>
    </div>
  )
}
