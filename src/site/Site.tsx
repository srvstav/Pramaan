import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Key, Township } from '../lib/model'
import { FEE_PER_HOME, feeFor, GRADES, IND, KEYS, MONTH, SAVINGS_PER_HOME, SOLAR_MONTHLY, fmt, gradeQuarter, lakh, monthLabel, quarterLabel, quartersOf, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { latestCompleteMonth, monthReport, roundRs, whatsappText } from '../lib/report'
import { G, Icon, Logo } from '../ui/bits'
import { MiniScale, Sparkle } from '../ui/grading'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { weightsFor, weightPct } from '../lib/score'

const W = weightsFor(KEYS)
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
import '../resident/resident.css'
import './site.css'
import Analytics, { Built } from './Analytics'
import JevModel from './JevModel'
import { Ind3D, Pic } from '../ui/three'
import type { PicName } from '../ui/three'
import { GREEN, greenOf } from '../lib/green'
import { GreenMaps } from '../ui/green'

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
        <p className="ph-money"><b className="num">{roundRs(x.lostMonth)}</b> more than an efficient township would spend this month, {rupees(x.lostPerHome)} per home.</p>
        <div className="ph-deck">
          {order.slice(0, 3).reverse().map((k, j, arr) => { const pos = arr.length - 1 - j; const r = x.readings[k]; return (
            <div key={k} className="ph-card" style={{ transform: `translateY(${pos * 12}px) scale(${1 - pos * 0.05})`, zIndex: 5 - pos }}>
              <div className="ph-ch"><span className="ph-i"><Ind3D k={k} /></span><b>{IND[k].name}</b><G g={r.grade} /></div>
              <div className="ph-cv"><b className="num">{fmt(r.value, 0)}</b><span>{IND[k].unit}</span></div>
              <MiniScale k={k} v={r.value} />
              <p className="ph-cm">{x.loss.byKey[k] && x.loss.byKey[k]! >= 500 ? <><b className="num">{roundRs(x.loss.byKey[k]!)}</b> more than an efficient township would spend on this measure this month.</> : 'Spending on this measure matched an efficient township this month.'}</p>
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
        <Pic n="r-tower" className="float3d hf1" />
        <Pic n="houses" className="float3d hf2" />
        <Pic n="water" className="float3d hf3" />
        <Pic n="solar" className="float3d hf4" />
        <Pic n="energy" className="float3d hf5" />
        <Pic n="money" className="float3d hf6" />
        <Sparkle className="hero-s2" size={28} />
      </div>
      <div className="wrap hero-copy">
        <span className="hero-pill" data-r><span className="live-dot" />For housing townships in Indore</span>
        <h1 className="display" data-r>Every home sees where the maintenance <span className="ink-grad">money</span> goes.</h1>
        <p className="lead" data-r>Pramaan reads the bills your township already pays, checks each one against the payment in the society's bank statement or another independent record, and gives every family the same monthly report.</p>
        <div className="cta" data-r>
          <Link to="/home" className="btn btn-ink btn-lg">Open the resident app<Icon.chev /></Link>
          <a href="#analytics" className="btn btn-glass btn-lg">See the full analytics</a>
        </div>
      </div>

      <div className="stage wrap" ref={stage} data-r>
        <Link to="/home" className="phone-link" aria-label="Open the resident app"><Phone t={t} /></Link>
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
            <header><span className="ph-i"><Ind3D k={k} /></span><b>{IND[k].name}</b><G g={x.readings[k].grade} /></header>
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
      <p className="marq-h">Pramaan uses records your township already receives each month.</p>
      <div className="marq-track"><div className="marq-row">{row.map((s, i) => <span key={i} aria-hidden={i >= SOURCES.length}><Pic n="receipt" size={22} />{s}</span>)}</div></div>
    </section>
  )
}

/* ---------- stakes ---------- */

function Stakes() {
  return (
    <section className="stakes wrap">
      <div className="stakes-top">
        <h2 className="h2 statement" data-r>You pay for your township’s water and power through maintenance. <span>Pramaan shows each family how that money is spent.</span></h2>
        <Pic n="r-township" className="stakes-pic" alt="A housing township with five apartment towers, rooftop solar, water tanks, a sewage plant and a composter" />
      </div>
      <div className="stats">
        <div className="stat" data-r><Pic n="money" size={64} /><b><Count to={11.5} format={n => '₹' + n.toFixed(1)} /><small>lakh</small></b><span>estimated yearly saving for a 1,000-home township</span></div>
        <div className="stat" data-r><Pic n="water" size={64} /><b><Count to={29600} /><small>kL</small></b><span>of water saved a year, a 15% reduction</span></div>
        <div className="stat" data-r><Pic n="waste" size={64} /><b><Count to={42} /><small>t CO₂</small></b><span>of CO₂ emissions avoided a year</span></div>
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
      <div className="mw-bar"><i style={{ width: `${(v / max) * 100}%` }} /><em style={{ left: `${(IND.water.limits[0] / max) * 100}%` }}>Grade A limit: {IND.water.limits[0]} L</em></div>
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
      <div className="mp-l"><span>12 am</span><span className="hot-l">Pumps and lights should be switched off by timers until 5 am</span><span>11 pm</span></div>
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
      <span>{t.name}, {monthLabel(m)}. The on-site composter has capacity for all of the township's wet waste.</span>
    </div>
  )
}
const MINI: Record<Key, (p: Mini) => JSX.Element> = { water: MiniWater, reuse: MiniReuse, energy: MiniPower, solar: MiniSolar, waste: MiniWaste }

function Measures() {
  const t = useTownships()[0]
  const m = latestCompleteMonth(t)!
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const n = KEYS.length + 2
  const g = greenOf(t.id)
  return (
    <section className="measures wrap" id="measures">
      <h2 className="h2" data-r>The measures Pramaan grades</h2>
      <p className="lead" data-r>Five measures are calculated each month from a bill or log and checked against a second, independent record. The sixth, green cover, is read once a year from satellite images. The figures shown are for the sample township {t.name} in {monthLabel(m)}.</p>
      <div className="sstack" ref={ref}>
        {KEYS.map((k, i) => {
          const d = IND[k], Mini = MINI[k]
          return (
            <SCard key={k} i={i} n={n} p={scrollYProgress}>
              <div className="sc-l">
                <header><span className="tile-i"><Ind3D k={k} /></span><div><h3>{d.name}</h3><span>Measured in {d.unit}. Weight in the overall score: {weightPct(W, k)}%.</span></div></header>
                <Mini t={t} m={m} />
                <div className="tile-scale">{GRADES.map((g, j) => <span key={g}><G g={g} /><small className="num">{j < 4 ? `${d.lowerIsBetter ? '≤' : '≥'}${d.limits[j]}` : (d.lowerIsBetter ? `>${d.limits[3]}` : `<${d.limits[3]}`)}</small></span>)}</div>
              </div>
              <div className="sc-r">
                <div className="tile-src"><div><small>Source record</small><span>{d.primary}</span></div><div><small>Checked against</small><span>{d.check}</span></div></div>
              </div>
            </SCard>
          )
        })}
        {g && <SCard i={KEYS.length} n={n} p={scrollYProgress}>
          <div className="sc-l">
            <header><span className="tile-i"><Pic n="green" /></span><div><h3>{GREEN.name}</h3><span>Measured as the change in green share of the township’s land, a year apart. Graded on its own, outside the weighted score.</span></div></header>
            <GreenMaps id={t.id} g={g} />
            <div className="tile-scale">{GRADES.map((gr, j) => <span key={gr}><G g={gr} /><small className="num">{j < 4 ? `≥${GREEN.limits[j]}` : `<${GREEN.limits[3]}`}</small></span>)}</div>
          </div>
          <div className="sc-r">
            <div className="tile-src"><div><small>Source record</small><span>{GREEN.primary}</span></div><div><small>Checked against</small><span>{GREEN.check}</span></div></div>
          </div>
        </SCard>}
        <SCard i={KEYS.length + 1} n={n} p={scrollYProgress} dark>
          <div className="sc-l">
            <h3 className="sc-big">The five measures carry different weights.</h3>
            <p className="sc-p">Each weight combines three factors: the money families lose (40%), the risk to health and the law (30%) and the harm to the environment (30%). If treated sewage water fails its pollution board lab test, the overall grade is capped at D regardless of the other measures. Green cover will receive a weight after a year of satellite readings has been checked on site.</p>
          </div>
          <ul className="weights" aria-label="Weight of each measure">
            {KEYS.map(k => <li key={k}><span>{IND[k].name}</span><i style={{ width: `${W[k] * 100 / 0.33}%` }} /><b className="num">{weightPct(W, k)}%</b></li>)}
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
  const steps: [PicName, string, string][] = [
    ['receipt', 'The township uploads its records', 'Each month the society uploads its water, electricity and waste bills, the sewage plant report and its bank statement.'],
    ['search', 'Each record is checked', 'Each bill is matched with its payment in the bank statement. Solar is matched with the generation meter, and reuse with the lab test.'],
    ['chart', 'The month is graded', 'Each measure is graded A to E and combined into a weighted score. Extra spending is priced at the township’s own rates.'],
    ['chat', 'Every family receives the report', 'Every home receives the same report on the same day, in the app and on WhatsApp.'],
  ]
  const guards: [PicName, string, string][] = [
    ['check', 'Each number is checked', 'A figure is accepted only when an independent record agrees with it within 8%: the bank payment for a bill, the lab test for reused water, or the generation meter for solar.'],
    ['shield', 'Conflicting records count against the township', 'If the two records differ by more than 8%, the less favourable figure is used and the township is flagged for inspection.'],
    ['clipboard', 'Missing records lower the grade', 'A measure whose record is missing scores E, and the overall grade cannot be higher than C until the record is uploaded.'],
    ['question', 'Residents can question a number', 'Any resident can tap “I doubt this” on a number. In the next version, a number that five residents doubt will be rechecked against the original bill and then inspected on site.'],
  ]
  return (
    <section className="flow" id="how">
      <div className="wrap">
        <h2 className="h2" data-r>How a bill becomes a grade</h2>
        <ol className="flow-steps">
          {steps.map(([n, h, p], i) => <li key={h} data-r style={{ transitionDelay: `${i * 90}ms` }}><Pic n={n} size={88} className="flow-pic" /><span className="flow-n">0{i + 1}</span><h3>{h}</h3><p>{p}</p></li>)}
        </ol>
        <h3 className="flow-h" data-r>How the grade is protected from manipulation</h3>
        <ul className="guards">{guards.map(([n, h, p], i) => <li key={h} data-r style={{ transitionDelay: `${i * 70}ms` }}><Pic n={n} size={48} /><b>{h}</b><p>{p}</p></li>)}</ul>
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
          <h2 className="h2" data-r>Every home receives the same report</h2>
          <ul className="wa-points">
            <li data-r><Pic n="phone" size={40} /><span><b>Sent to every family.</b> Every home receives the same report, so the committee cannot change it for some residents.</span></li>
            <li data-r><Pic n="receipt" size={40} /><span><b>Evidence for each number.</b> Tapping a number shows the bill and the second record it came from.</span></li>
            <li data-r><Pic n="question" size={40} /><span><b>Residents can dispute a number.</b> Tapping “I doubt this” records the dispute.</span></li>
          </ul>
          <Link to={`/r/${t.id}`} className="btn btn-ink btn-lg">Open the sample report<Icon.chev /></Link>
        </div>
        <Link to={`/r/${t.id}`} className="chat" data-r aria-label="Open the sample report">
          <div className="chat-top"><span className="chat-av"><Logo /></span><div><b>Pramaan</b><small>Verified report</small></div></div>
          <div className="chat-body">
            <div className="bubble">
              {text.map((l, i) => l === '' ? <br key={i} /> : <p key={i}>{l.startsWith('*') ? <b>{l.replace(/\*/g, '')}</b> : l}</p>)}
              <span className="bubble-t">9:00 am</span>
            </div>
            <div className="bubble me">Why is solar a {x.readings.solar.grade} this month?<span className="bubble-t">9:04 am</span></div>
            <div className="bubble">Panels gave {fmt(x.readings.solar.value, 0)}% of the output expected for Indore in {MONTH_LONG[+m.slice(5) - 1]}. The inspection found dust and inverter 2 tripping daily, and the repair is scheduled.<span className="bubble-t">9:04 am</span></div>
          </div>
        </Link>
      </div>
    </section>
  )
}

/* ---------- money ---------- */

function Calculator() {
  const ref = useTownships()[0]
  const [homes, setHomes] = useState(1000)
  const save = homes * SAVINGS_PER_HOME, fee = feeFor(homes), net = save - fee
  const pct = ((homes - 200) / (3000 - 200)) * 100
  return (
    <section className="calc wrap" id="money">
      <div className="calc-card" data-r>
        <div className="calc-l">
          <h2 className="h2">Most of the saving stays with families</h2>
          <label className="calc-in">
            <span>Homes in the township <b className="num">{homes.toLocaleString('en-IN')}</b></span>
            <input type="range" min={200} max={3000} step={50} value={homes} onChange={e => setHomes(+e.target.value)} style={{ ['--p' as string]: `${pct}%` }} />
          </label>
          <p className="note">This is a planning estimate from published studies: 15% less water, 10% less common-area electricity and 10% more solar output, priced at Indore’s ₹24.70 per kL and ₹7.24 per unit. For a real township, the figure that counts is the saving its own bills show after the repairs. For the sample township {ref.name}, the faults confirmed by inspection are worth {rupees(ref.faults.reduce((a, f) => a + f.rupeesPerYear, 0) / ref.homes)} per home a year, calculated step by step in <a href="#an-ladder">Savings and fee</a>.</p>
        </div>
        <div className="calc-r">
          <div className="big num">{lakh(net).replace(' lakh', '')}<small>lakh a year</small></div>
          <p className="big-sub">a year stays with residents after Pramaan’s fee, about {rupees(net / homes)} for each home.</p>
          <dl className="ledger">
            <div><dt>Estimated saving on water, electricity and solar</dt><dd className="num">{lakh(save)}</dd></div>
            <div><dt>Pramaan fee at {rupees(FEE_PER_HOME)} per home a year</dt><dd className="num">−{lakh(fee)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  )
}

function Who() {
  const to = ['/home', '/app', '#lookup', '#an-ladder']
  const cta = ['Open the resident app', 'Open the committee app', 'Look up a township', 'See the savings chain']
  const items: [PicName, string, string, string][] = [
    ['houses', 'Residents', `${rupees(SAVINGS_PER_HOME - feeFor(1))} kept per home a year`, 'An estimated ₹1,150 saved per home, minus the ₹600 fee.'],
    ['clipboard', 'Committees', 'A ranked list of repairs', 'Each fault is listed with its yearly cost and its repair cost.'],
    ['key', 'Home buyers', 'A measured grade', 'The measured grade is shown next to the grade the builder promised.'],
    ['bank', 'Banks', 'Evidence for green loans', `RBI's 2023 green deposit framework requires independent verification. We propose a fee of ${rupees(1200)} per loan a year, not yet agreed with any bank.`],
  ]
  return (
    <section className="who wrap" id="who">
      <h2 className="h2" data-r>Who pays, and what each party receives</h2>
      <p className="lead" data-r>The residents’ association pays a flat {rupees(FEE_PER_HOME)} per home a year.</p>
      <div className="who-grid">{items.map(([n, tag, h, p], i) => { const body = <><Pic n={n} size={72} /><span className="tag">{tag}</span><h3>{h}</h3><p>{p}</p><span className="who-go">{cta[i]}<Icon.chev /></span></>
        return to[i].startsWith('#') ? <a key={tag} href={to[i]} className="who-card" data-r style={{ transitionDelay: `${i * 70}ms` }}>{body}</a> : <Link key={tag} to={to[i]} className="who-card" data-r style={{ transitionDelay: `${i * 70}ms` }}>{body}</Link> })}</div>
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
      <h2 className="h2" data-r>Look up a township</h2>
      <label className="search" data-r><Icon.search /><input placeholder="Township name, city or RERA number" value={q} onChange={e => setQ(e.target.value)} aria-label="Search townships" /></label>
      <ul className="results">
        {found.map(t => { const r = latestPublished(t); return (
          <li key={t.id}><Link to={`/t/${t.id}`}>
            <Pic n="office" size={44} /><div className="res-n"><b>{t.name}</b><span>{t.city} · RERA {t.rera} · {quarterLabel(r.quarter)}</span></div>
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

const SECTIONS: [string, string][] = [['measures', 'What we grade'], ['how', 'How it works'], ['jev', 'Grade model'], ['analytics', 'Analytics'], ['money', 'Business model'], ['built', 'What we built'], ['sources', 'Sources']]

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
      <JevModel />
      <Report />
      <Analytics />
      <Calculator />
      <Who />
      <section className="wrap built-s" id="built"><Built /></section>
      <Lookup />
      <section className="end">
        <div className="wrap end-in">
          <Pic n="r-township" className="end-pic" />
          <h2 className="display end-h" data-r>Start with last quarter’s bills</h2>
          <p className="lead" data-r>Upload them to see your township’s first grade and the yearly cost of each fault.</p>
          <div className="cta" data-r><Link to="/app" className="btn btn-pista btn-lg">Open the committee app<Icon.chev /></Link><Link to="/home" className="btn btn-ghost-l btn-lg">Resident app</Link></div>
          <footer className="foot"><Logo light /><span>Made by Team Pramaan, Manipal University Jaipur, for MFSS SUSTAIN-AI 2026 at IIT Indore. Townships shown are sample data. Township renders made by the team in three.js; icons from Microsoft Fluent Emoji, MIT licence.</span></footer>
        </div>
      </section>
      <button className={`to-top ${p > 0.08 ? 'show' : ''}`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to the top"><Icon.chev /></button>
    </div>
  )
}
