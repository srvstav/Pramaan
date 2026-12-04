import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { FEE_BASE, FEE_SHARE, feeFor, GRADES, IND, KEYS, MONTH, SAVINGS_PER_HOME, SOLAR_MONTHLY, fmt, gradeQuarter, lakh, monthLabel, quarterLabel, quartersOf, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, monthReport, roundRs, whatsappText } from '../lib/report'
import { G, Icon, IndIcon, Logo } from '../ui/bits'
import { MiniScale, Orb, Sparkle } from '../ui/grading'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { weightsFor } from '../lib/score'

const W = weightsFor(KEYS)
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
import '../resident/resident.css'
import './site.css'
import Analytics, { Built } from './Analytics'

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



/* ---------- hero ---------- */

function Phone({ t }: { t: Township }) {
  const m = latestCompleteMonth(t)!
  const x = monthReport(t, m)
  const order = [...x.keys].sort((a, b) => x.score.drags.indexOf(a) - x.score.drags.indexOf(b))
  return (
    <div className="phone" aria-label={`The resident app showing ${t.name}'s report for ${monthLabel(m)}`} role="img">
      <div className="phone-in">
        <div className="ph-status"><span>9:41</span><span className="ph-island" /><span className="ph-bat" /></div>
        <div className="ph-top"><b>{t.name}</b><span>{monthLabel(m)} report</span></div>
        <div className="ph-grade">
          <span className={`ph-letter gl-${x.overall}`}>{x.overall}</span>
          <span className="ph-score"><b className="num">{Math.round(x.score.score)}</b> out of 100</span>
        </div>
        <p className="ph-money"><b className="num">{roundRs(x.lostMonth)}</b> above the A-grade level this month, {rupees(x.lostPerHome)} for each home</p>
        <div className="ph-deck">
          {order.slice(0, 3).reverse().map((k, j, arr) => { const pos = arr.length - 1 - j; const r = x.readings[k]; return (
            <div key={k} className="ph-card" style={{ transform: `translateY(${pos * 12}px) scale(${1 - pos * 0.05})`, zIndex: 5 - pos }}>
              <div className="ph-ch"><span className="ph-i"><IndIcon k={k} /></span><b>{IND[k].name}</b><G g={r.grade} /></div>
              <div className="ph-cv"><b className="num">{fmt(r.value, 0)}</b><span>{IND[k].unit}</span></div>
              <MiniScale k={k} v={r.value} />
              <p className="ph-cm">{x.loss.byKey[k] && x.loss.byKey[k]! >= 500 ? <><b className="num">{roundRs(x.loss.byKey[k]!)}</b> above the A level this month</> : 'At the A-grade level this month'}</p>
            </div>) })}
        </div>
        <div className="ph-tabs">{x.keys.map(k => <span key={k} className={k === order[0] ? 'on' : ''}>{IND[k].short}<small>{x.readings[k].grade}</small></span>)}</div>
      </div>
    </div>
  )
}

function Hero() {
  const t = useTownships()[0]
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
  return (
    <section className="hero">
      <div className="hero-bg" aria-hidden>
        <Orb k="water" tone="white" size={104} style={{ left: '7%', top: 210 }} />
        <Orb k="solar" tone="lime" size={78} style={{ right: '9%', top: 180, animationDelay: '-1.5s' }} />
        <Orb k="waste" tone="ink" size={64} style={{ left: '14%', top: 470, animationDelay: '-3s' }} />
        <Orb k="energy" tone="white" size={70} style={{ right: '14%', top: 450, animationDelay: '-2.2s' }} />
        <Sparkle className="hero-s2" size={28} />
      </div>
      <div className="wrap hero-copy">
        <span className="hero-pill" data-r><span className="live-dot" />For housing townships in Indore</span>
        <h1 className="display" data-r>Every home sees where the maintenance <span className="ink-grad">money</span> goes.</h1>
        <p className="lead" data-r>Pramaan reads the bills your township already pays, checks each one against a record kept by someone else, and sends every family the same short report each month.</p>
        <div className="cta" data-r>
          <Link to="/home" className="btn btn-ink btn-lg">Open the resident app<Icon.chev /></Link>
          <a href="#analytics" className="btn btn-glass btn-lg">See the full analytics</a>
        </div>
      </div>

      <div className="stage wrap" ref={stage} data-r>
        <Phone t={t} />
        <Fan t={t} />
        <Sparkle className="hero-spark" size={34} />
      </div>
    </section>
  )
}

/** Five measure cards spring in one after another, settle as a stack, then fan out behind the phone.
 *  Timing follows the "card-stack" shot of video-shotcraft: accelerating stagger, spring damping 13 and
 *  stiffness 150 for the entrance, a single shared spring (damping 20, stiffness 95) for the fan, and the
 *  pivot placed below the cards so they open like a hand of cards. */
function Fan({ t }: { t: Township }) {
  const m = latestCompleteMonth(t)!
  const x = monthReport(t, m)
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(!!reduce)
  useEffect(() => { if (reduce) return; const id = setTimeout(() => setOpen(true), 1400); return () => clearTimeout(id) }, [reduce])
  const n = x.keys.length
  return (
    <div className="fan" aria-hidden>
      {x.keys.map((k, i) => {
        const kk = i - (n - 1) / 2
        const delay = 0.15 + 0.9 * (1 - Math.pow(1 - i / n, 2)) // gaps shrink: thud, thud, thud-thud
        return (
          <motion.div key={k} className={`fan-c ${i === Math.floor(n / 2) ? 'dark' : ''}`} style={{ zIndex: i }}
            initial={reduce ? false : { y: 520, rotate: (i % 2 ? 9 : -9), opacity: 0 }}
            animate={open ? { y: 90 + Math.abs(kk) * 26, x: kk * 215, rotate: kk * 7, opacity: 1 } : { y: 0, x: (i % 2 ? 6 : -6), rotate: (i % 2 ? 2.5 : -2.5), opacity: 1 }}
            transition={open ? { type: 'spring', damping: 20, stiffness: 95 } : { type: 'spring', damping: 13, stiffness: 150, delay }}>
            <header><span className="ph-i"><IndIcon k={k} /></span><b>{IND[k].name}</b><G g={x.readings[k].grade} /></header>
            <span className="fan-v num">{fmt(x.readings[k].value, 0)}</span>
            <small>{IND[k].unit}</small>
          </motion.div>
        )
      })}
    </div>
  )
}

/* ---------- sources marquee ---------- */

const SOURCES = ['Municipal water bill', 'Tanker invoices', 'Common-area electricity bill', 'Sewage plant operator report', 'Pollution board lab test', 'Solar inverter log', 'Generation meter reading', 'Composter weigh log', 'Waste collector invoice', 'Society bank statement']
function Marquee() {
  const row = [...SOURCES, ...SOURCES]
  return (
    <section className="marq" aria-label="Records Pramaan reads">
      <p className="marq-h">It works from records your township already keeps</p>
      <div className="marq-track"><div className="marq-row">{row.map((s, i) => <span key={i} aria-hidden={i >= SOURCES.length}><Icon.bills />{s}</span>)}</div></div>
    </section>
  )
}

/* ---------- stakes ---------- */

function Stakes() {
  return (
    <section className="stakes wrap">
      <h2 className="h2 statement" data-r>You pay for your township’s water and power through maintenance. <span>Most families never see where that money goes.</span></h2>
      <div className="stats">
        <div className="stat" data-r><b><Count to={11.5} format={n => '₹' + n.toFixed(1)} /><small>lakh</small></b><span>a year that a 1,000-home township can save by fixing leaks and faults.</span></div>
        <div className="stat" data-r><b><Count to={29600} /><small>kL</small></b><span>of water saved a year, about 15% of what such a township draws.</span></div>
        <div className="stat" data-r><b><Count to={42} /><small>t CO₂</small></b><span>a year avoided, from electricity that is no longer wasted.</span></div>
      </div>
    </section>
  )
}

/* ---------- five measures bento ---------- */

type Mini = { t: Township; m: string }
function MiniWater({ t, m }: Mini) {
  const v = Math.round(monthReport(t, m).readings.water.value ?? 0), max = 160
  return (
    <div className="mini mw" aria-hidden>
      <div className="mw-bar"><i style={{ width: `${(v / max) * 100}%` }} /><em style={{ left: `${(IND.water.limits[0] / max) * 100}%` }}>A limit {IND.water.limits[0]} L</em></div>
      <div className="mw-l"><span>0</span><span className="num">{t.name}: {v} L per person a day in {monthLabel(m)}</span><span>{max}</span></div>
    </div>
  )
}
function MiniReuse({ t, m }: Mini) {
  const p = Math.round(monthReport(t, m).readings.reuse.value ?? 0), r = 34, c = 2 * Math.PI * r
  return (
    <div className="mini mr" aria-hidden>
      <svg viewBox="0 0 84 84" width="96" height="96"><circle cx="42" cy="42" r={r} stroke="var(--mint)" strokeWidth="10" fill="none" /><circle cx="42" cy="42" r={r} stroke="var(--ink)" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 42 42)" className="draw" /></svg>
      <div><b className="num">{p}%</b><span>of the water {t.name} drew in {monthLabel(m)} was treated and used again, in a month that passed its lab test</span></div>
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
function MiniSolar({ t }: Mini) {
  const yr = t.months.filter(x => x.solar)
  const max = Math.max(...SOLAR_MONTHLY)
  return (
    <div className="mini ms" aria-hidden>
      <div className="ms-bars">{SOLAR_MONTHLY.map((e, i) => { const rec = yr.find(x => +x.month.slice(5) === i + 1); const got = rec ? rec.solar!.meterKwh / t.solarKw : 0; return (
        <span key={i}><i className="exp" style={{ height: `${(e / max) * 100}%` }} />{rec && <i className="got" style={{ height: `${(got / max) * 100}%` }} />}<small>{MONTH[i][0]}</small></span>) })}</div>
      <div className="ms-k"><span><i className="exp" />Expected for Indore that month</span><span><i className="got" />Produced at {t.name}</span></div>
    </div>
  )
}
function MiniWaste({ t, m }: Mini) {
  const v = Math.round(monthReport(t, m).readings.waste.value ?? 0)
  return (
    <div className="mini mws" aria-hidden>
      <div className="mws-bar"><i style={{ width: `${v}%` }}>Composted {v}%</i><i style={{ width: `${100 - v}%` }}>Sent out {100 - v}%</i></div>
      <span>{t.name} in {monthLabel(m)}. The composter is rated for all of it.</span>
    </div>
  )
}
const MINI: Record<Key, (p: Mini) => JSX.Element> = { water: MiniWater, reuse: MiniReuse, energy: MiniPower, solar: MiniSolar, waste: MiniWaste }

function Measures() {
  const t = useTownships()[0]
  const m = latestCompleteMonth(t)!
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const n = KEYS.length + 1
  return (
    <section className="measures wrap" id="measures">
      <h2 className="h2" data-r>Five numbers, each one checked twice.</h2>
      <p className="lead" data-r>Every number comes from a bill or log, and a record kept by someone else confirms it. These cards show {t.name}, a sample township, in {monthLabel(m)}.</p>
      <div className="sstack" ref={ref}>
        {KEYS.map((k, i) => {
          const d = IND[k], Mini = MINI[k]
          return (
            <SCard key={k} i={i} n={n} p={scrollYProgress}>
              <div className="sc-l">
                <header><span className="tile-i"><IndIcon k={k} /></span><div><h3>{d.name}</h3><span>{d.unit} · {Math.round(W[k] * 100)}% of the grade</span></div></header>
                <Mini t={t} m={m} />
                <div className="tile-scale">{GRADES.map((g, j) => <span key={g}><G g={g} /><small className="num">{j < 4 ? `${d.lowerIsBetter ? '≤' : '≥'}${d.limits[j]}` : 'else'}</small></span>)}</div>
              </div>
              <div className="sc-r">
                <div className="tile-src"><div><small>Read from</small><span>{d.primary}</span></div><div><small>Checked against</small><span>{d.check}</span></div></div>
              </div>
            </SCard>
          )
        })}
        <SCard i={KEYS.length} n={n} p={scrollYProgress} dark>
          <div className="sc-l">
            <h3 className="sc-big">The five don’t count equally.</h3>
            <p className="sc-p">A measure counts more when it costs families more money, puts their health at risk or harms the environment. If treated water fails its lab test, the grade stays at D however well the rest is going.</p>
          </div>
          <ul className="weights" aria-label="Weight of each measure">
            {KEYS.map(k => <li key={k}><span>{IND[k].name}</span><i style={{ width: `${W[k] * 100 / 0.33}%` }} /><b className="num">{Math.round(W[k] * 100)}%</b></li>)}
          </ul>
        </SCard>
      </div>
    </section>
  )
}

/** A card that pins near the top of the screen while the next one slides over it, then shrinks back a little. */
function SCard({ i, n, p, dark, children }: { i: number; n: number; p: MotionValue<number>; dark?: boolean; children: ReactNode }) {
  const scale = useTransform(p, [i / n, 1], [1, 1 - (n - 1 - i) * 0.035])
  return (
    <div className="sc-pin" style={{ top: `calc(96px + ${i * 16}px)` }}>
      <motion.article className={`sc ${dark ? 'sc-dark' : ''}`} style={{ scale }}>{children}</motion.article>
    </div>
  )
}

/* ---------- flow ---------- */

function Flow() {
  const steps = [
    { n: '01', h: 'Records come in', p: 'The facility manager uploads the month’s bills, plant reports and the society bank statement.', sys: 'Bill reader: pdf.js for PDFs, Tesseract for photos. The manager confirms each figure.' },
    { n: '02', h: 'Each one is checked', p: 'Every figure is matched with a record kept by a different party: the bank, the pollution board lab or the solar meter.', sys: 'Within 8% they agree. Beyond that, the worse figure counts and an inspector is sent.' },
    { n: '03', h: 'The month is graded', p: 'Each measure scores 0 to 100, the scores are weighted, and the waste is priced at the township’s own rates.', sys: 'Weighted score, four caps, and a fault finder that compares the month with the township’s own past.' },
    { n: '04', h: 'Every home hears', p: 'Every family gets the same report on the same day, in the app and on WhatsApp.', sys: 'Sent straight from the records, so nobody can edit it on the way.' },
  ]
  const guards = [
    { h: 'Two records for every number', p: 'A bill is only believed when a payment, a lab test or a meter kept by someone else agrees with it.' },
    { h: 'A gap counts against the township', p: 'When the two records disagree, the grade uses the worse one, so hiding a bill never helps.' },
    { h: 'A missing record scores E', p: 'And the grade is held at C until it arrives, so skipping an upload never helps either.' },
    { h: 'Any resident can question a number', p: '“I doubt this” sends the number back to its original bill. If the doubt stays, an inspector visits.' },
  ]
  return (
    <section className="flow" id="how">
      <div className="wrap">
        <h2 className="h2" data-r>How a bill becomes a grade.</h2>
        <ol className="flow-steps">
          {steps.map((s, i) => <li key={s.n} data-r style={{ transitionDelay: `${i * 90}ms` }}><span className="flow-n">{s.n}</span><h3>{s.h}</h3><p>{s.p}</p><small className="flow-sys">{s.sys}</small></li>)}
        </ol>
        <h3 className="flow-h" data-r>Why the grade is hard to fake</h3>
        <ul className="guards">{guards.map((g, i) => <li key={g.h} data-r style={{ transitionDelay: `${i * 70}ms` }}><b>{g.h}</b><p>{g.p}</p></li>)}</ul>
      </div>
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
          <h2 className="h2" data-r>Every home gets the same report.</h2>
          <ul className="wa-points">
            <li data-r><b>Sent to everyone at once.</b> The report goes straight to each family, so nobody can change the numbers along the way.</li>
            <li data-r><b>Every number has its proof.</b> Tap a number to see the bill behind it.</li>
            <li data-r><b>Anyone can ask.</b> Tap “I doubt this” and the bill is checked again. If the doubt stays, an inspector visits.</li>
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
  const ref = useTownships()[0]
  const [homes, setHomes] = useState(1000)
  const save = homes * SAVINGS_PER_HOME, fee = feeFor(homes, save), net = save - fee
  const pct = ((homes - 200) / (3000 - 200)) * 100
  return (
    <section className="calc wrap" id="money">
      <div className="calc-card" data-r>
        <div className="calc-l">
          <h2 className="h2">The savings stay with families.</h2>
          <label className="calc-in">
            <span>Homes in the township <b className="num">{homes.toLocaleString('en-IN')}</b></span>
            <input type="range" min={200} max={3000} step={50} value={homes} onChange={e => setHomes(+e.target.value)} style={{ ['--p' as string]: `${pct}%` }} />
          </label>
          <p className="note">This is the planning estimate: 15% less water, 10% less common-area electricity and 10% more solar output, priced at Indore’s ₹24.70 per kL and ₹7.24 per unit. A real township’s figure is what its inspection confirms. For {ref.name} that is {rupees(ref.faults.reduce((a, f) => a + f.rupeesPerYear, 0) / ref.homes)} a home a year, shown step by step in <a href="#an-ladder">Savings and fee</a>.</p>
        </div>
        <div className="calc-r">
          <div className="big num">{lakh(net).replace(' lakh', '')}<small>lakh a year</small></div>
          <p className="big-sub">a year stays with residents after Pramaan’s fee, about {rupees(net / homes)} for each home.</p>
          <dl className="ledger">
            <div><dt>Water, electricity and solar saved</dt><dd className="num">{lakh(save)}</dd></div>
            <div><dt>Pramaan fee: {rupees(FEE_BASE)} a home + {FEE_SHARE * 100}% of savings</dt><dd className="num">−{lakh(fee)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function Who() {
  const items = [
    { tag: 'Residents', h: `${rupees(SAVINGS_PER_HOME - feeFor(1, SAVINGS_PER_HOME))} a year back for each home`, p: 'Families keep 80% of every rupee Pramaan proves, and see each month where the maintenance money goes.' },
    { tag: 'Committees', h: 'A list of what to fix first', p: 'Each fault shows what it costs a year and what the repair costs, so the money goes where it saves most.' },
    { tag: 'Home buyers', h: 'A measured grade before buying', p: 'Shown next to the grade the builder promised.' },
    { tag: 'Banks', h: 'Proof that green loans are used well', p: `RBI’s 2023 green deposit rules ask for independent checks. We propose to do them for ${rupees(1200)} per loan a year.` },
  ]
  return (
    <section className="who wrap" id="who">
      <h2 className="h2" data-r>Who pays, and what they get.</h2>
      <p className="lead" data-r>Residents pay {rupees(FEE_BASE)} a home a year, plus {FEE_SHARE * 100}% of the savings an inspection proves. Pramaan earns more only when it finds real waste, and a township with little to fix pays only the base.</p>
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
      <p className="note">These three townships are samples made for this demo.</p>
    </section>
  )
}

/* ---------- page ---------- */

/** The router owns the URL hash, so in-page links scroll by script instead. */
function jump(e: React.MouseEvent) {
  const a = (e.target as HTMLElement).closest('a')
  const h = a?.getAttribute('href')
  if (!h || !h.startsWith('#') || h.startsWith('#/')) return
  e.preventDefault()
  document.getElementById(h.slice(1))?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

const SECTIONS: [string, string][] = [['measures', 'What we grade'], ['how', 'How it works'], ['analytics', 'Analytics'], ['money', 'Business model'], ['built', 'What we built'], ['sources', 'Sources']]

/** Which section is on screen, for the nav, plus how far down the page the reader is. */
function useSpy() {
  const [on, setOn] = useState('')
  const [p, setP] = useState(0)
  useEffect(() => {
    const f = () => {
      const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight
      setP(h > 0 ? y / h : 0)
      let cur = ''
      for (const [id] of SECTIONS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * 0.35) cur = id }
      setOn(cur)
    }
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f)
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f) }
  }, [])
  return [on, p] as const
}

export default function Site() {
  useReveal()
  const [on, p] = useSpy()
  const scrolled = p > 0.002
  return (
    <div className="site" onClick={jump}>
      <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="nav-in">
          <Link to="/" aria-label="Pramaan home"><Logo /></Link>
          <nav className="nav-links" aria-label="Sections">
            {SECTIONS.map(([id, l]) => <a key={id} href={'#' + id} className={on === id ? 'on' : ''} aria-current={on === id ? 'location' : undefined}>{l}</a>)}
          </nav>
          <Link to="/app" className="btn btn-ink btn-sm">Committee app</Link>
        </div>
        <nav className="nav-strip" aria-label="Sections">
          {SECTIONS.map(([id, l]) => <a key={id} href={'#' + id} className={on === id ? 'on' : ''}>{l}</a>)}
        </nav>
        <i className="nav-prog" style={{ transform: `scaleX(${p})` }} aria-hidden />
      </header>
      <Hero />
      <Marquee />
      <Stakes />
      <Measures />
      <Flow />
      <Report />
      <Analytics />
      <Calculator />
      <Who />
      <section className="wrap built-s" id="built"><Built /></section>
      <Lookup />
      <section className="end">
        <div className="wrap end-in">
          <h2 className="display end-h" data-r>Start with last quarter’s bills.</h2>
          <p className="lead" data-r>Upload them and see your township’s first grade, the faults behind it and what each one costs.</p>
          <div className="cta" data-r><Link to="/app" className="btn btn-pista btn-lg">Open the committee app<Icon.chev /></Link><Link to="/home" className="btn btn-ghost-l btn-lg">Resident app</Link></div>
          <footer className="foot"><Logo light /><span>Made by Team Pramaan, Manipal University Jaipur, for MFSS SUSTAIN-AI 2026 at IIT Indore. Townships shown are sample data.</span></footer>
        </div>
      </section>
      <button className={`to-top ${p > 0.08 ? 'show' : ''}`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to the top"><Icon.chev /></button>
    </div>
  )
}
