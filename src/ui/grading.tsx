// The grading view shared by the resident app, the committee app, the public label and the website.
//
// The overall grade sits alone at the top, centred. The five measures follow as one deck of cards that
// the reader swipes through, so the screen shows one measure at a time instead of five coloured panes.
// The deck's motion is adapted from the Stack component of React Bits (reactbits.dev, "deck" layout and
// its spring values), rebuilt on the same Motion library so the deck can be driven from the tabs below it.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import type { Grade, Key, QuarterResult } from '../lib/model'
import { GRADES, IND, fmt, rupees } from '../lib/model'
import { BANDS, weightPct } from '../lib/score'
import { roundRs } from '../lib/report'
import { G } from './bits'
import { tap } from '../native'
import './grading.css'
import { Ind3D, Pic } from './three'

const ease = [0.23, 1, 0.32, 1] as const

/** Counts from zero to the value once, on mount. */
function useCount(to: number, ms = 900) {
  const reduce = useReducedMotion()
  const [v, setV] = useState(reduce ? to : 0)
  useEffect(() => {
    if (reduce) { setV(to); return }
    const c = animate(0, to, { duration: ms / 1000, ease, onUpdate: setV })
    return () => c.stop()
  }, [to, ms, reduce])
  return v
}

/**
 * The overall grade on a dark card, centred at the top. Its motion follows two recipes from the
 * video-shotcraft shot library, scaled down from film to interface: "spotlight-hero-card" (the card rises
 * with a small overshoot, floats with a slow bob, and a light beam runs twice around its outline) and a
 * pointer or phone tilt that gives the card depth. The frosted top edge follows the "glass-product" style
 * of Lemo-Opuscar: one accent colour, used only for light.
 */
export function GradeHero({ grade, score, why, caption, promised, money, action }: { grade: Grade; score: number; why: string; caption: ReactNode; promised?: Grade; money?: ReactNode; action?: ReactNode }) {
  const shown = useCount(Math.round(score))
  const reduce = useReducedMotion()
  const rx = useMotionValue(0), ry = useMotionValue(0)
  const srx = useSpring(rx, { stiffness: 160, damping: 18 }), sry = useSpring(ry, { stiffness: 160, damping: 18 })
  const glareX = useTransform(sry, [-8, 8], ['20%', '80%'])
  const glare = useMotionTemplate`radial-gradient(120% 80% at ${glareX} 0%, rgba(255,255,255,.16), transparent 60%)`
  useEffect(() => {
    if (reduce || !('DeviceOrientationEvent' in window)) return
    const f = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; ry.set(Math.max(-8, Math.min(8, e.gamma / 4))); rx.set(Math.max(-8, Math.min(8, (45 - e.beta) / 6))) }
    window.addEventListener('deviceorientation', f)
    return () => window.removeEventListener('deviceorientation', f)
  }, [reduce, rx, ry])
  const edges = [0, ...[...BANDS].reverse(), 100]
  return (
    <section className="gh" aria-label={`Overall grade ${grade}, score ${Math.round(score)} out of 100`}>
      <div className="gc-stage"
        onPointerMove={e => { if (reduce || e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); ry.set(((e.clientX - r.left) / r.width - 0.5) * 14); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 12) }}
        onPointerLeave={() => { rx.set(0); ry.set(0) }}>
        <motion.div className="gc" style={{ rotateX: srx, rotateY: sry }}
          initial={reduce ? false : { y: 36, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.2, 1.25, 0.3, 1] }}>
          <div className="gc-bob">
            <motion.i className="gc-glare" style={{ background: glare }} />
            {!reduce && <svg className="gc-beam" aria-hidden preserveAspectRatio="none"><rect x="1" y="1" rx="27" pathLength={1} /></svg>}
            <Sparkle />
            <div className="gc-top"><span>{caption}</span>{action}</div>
            <div className="gh-row">
              {promised && <div className="gh-side"><span className="gh-mini gh-ghost">{promised}</span><small>Promised</small></div>}
              <motion.div key={grade + score.toFixed(1)} className={`gh-letter gl-${grade}`}
                initial={reduce ? false : { opacity: 0, scale: 0.85, filter: 'blur(8px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.5, delay: 0.12, ease }}>{grade}</motion.div>
              {promised && <div className="gh-side"><span className="gh-mini gh-sc mono">{Math.round(shown)}</span><small>Score</small></div>}
            </div>
            {!promised && <p className="gh-score"><b className="mono">{Math.round(shown)}</b> out of 100</p>}
            <div className="gh-bar" aria-hidden>
              <div className="gh-track">
                {edges.slice(0, -1).map((e, i) => <span key={i} style={{ flexGrow: edges[i + 1] - e }} className={score >= e && (score < edges[i + 1] || edges[i + 1] === 100) ? 'on' : ''} />)}
                <motion.i className="gh-pin" initial={{ left: '0%' }} animate={{ left: `${Math.min(99, Math.max(1, score))}%` }} transition={{ duration: 0.9, delay: 0.2, ease }} />
              </div>
              <div className="gh-labels">{edges.slice(0, -1).map((e, i) => <span key={i} style={{ flexGrow: edges[i + 1] - e }}>{GRADES[4 - i]}</span>)}</div>
            </div>
            {money && <div className="gc-money"><Pic n="money" className="gc-mpic" /><div>{money}</div></div>}
          </div>
        </motion.div>
      </div>
      <p className="gh-why">{why}</p>
    </section>
  )
}

/** A glossy 3D ball carrying a measure's icon, used as illustration on the website hero. */
export function Orb({ k, tone = 'lime', size = 88, style }: { k: Key; tone?: 'lime' | 'white' | 'ink'; size?: number; style?: CSSProperties }) {
  return <span className={`orb orb-${tone}`} style={{ width: size, height: size, ...style }} aria-hidden><Ind3D k={k} /></span>
}

/** A four-point star in the accent colour, turning slowly. */
export function Sparkle({ className = 'gc-spark', size = 26 }: { className?: string; size?: number }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0z" fill="currentColor" /></svg>
}

/** A deck of cards. The top card can be swiped left or right; the tabs below jump to any card. */
export function CardStack({ items, active, onActive, label }: { items: { id: string; tab: ReactNode; node: ReactNode }[]; active: number; onActive: (i: number) => void; label: string }) {
  const n = items.length
  const reduce = useReducedMotion()
  const go = (d: number) => { tap(); onActive((active + d + n) % n) }
  return (
    <div className="stk" role="region" aria-roledescription="card stack" aria-label={label}
      tabIndex={0} onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
      <div className="stk-deck">
        {items.map((it, i) => {
          const pos = (i - active + n) % n
          return <StackCard key={it.id} pos={pos} reduce={!!reduce} onSwipe={go}>{it.node}</StackCard>
        })}
      </div>
      <div className="stk-tabs" role="tablist" aria-label={label} style={{ ['--n' as string]: n }}>
        {items.map((it, i) => (
          <button key={it.id} role="tab" aria-selected={i === active} className={i === active ? 'on' : ''} onClick={() => { tap(); onActive(i) }}>
            {it.tab}
            {i === active && <motion.span layoutId={`stk-ul-${label}`} className="stk-ul" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          </button>
        ))}
      </div>
      <p className="stk-hint" aria-live="polite"><span className="mono">{active + 1} / {n}</span> Tap the card to see its records, or swipe</p>
    </div>
  )
}

function StackCard({ pos, reduce, onSwipe, children }: { pos: number; reduce: boolean; onSwipe: (d: number) => void; children: ReactNode }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 240], [-7, 7])
  const top = pos === 0
  const ref = useRef<HTMLDivElement>(null)
  // Cards behind the top one peek out below it, smaller and slightly lower, and only three show.
  const target = { y: pos * 12, scale: 1 - pos * 0.045, opacity: pos < 3 ? 1 : 0 }
  return (
    <motion.div ref={ref} data-pos={Math.min(pos, 3)} className={`stk-card ${top ? 'is-top' : ''}`} style={{ x, rotate, zIndex: 10 - pos }}
      aria-hidden={!top} {...(top ? {} : { inert: '' } as Record<string, string>)}
      initial={false} animate={target}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
      drag={top ? 'x' : false} dragSnapToOrigin dragElastic={0.6}
      onDragEnd={(_, info) => {
        const v = info.velocity.x, o = info.offset.x
        if (o < -80 || v < -500) onSwipe(1)
        else if (o > 80 || v > 500) onSwipe(-1)
      }}
      whileTap={top ? { scale: 0.985 } : undefined}>
      {children}
    </motion.div>
  )
}

/** One measure on its card: value, grade, change, money, weight and whether the second record agrees. */
export function MeasureCard({ r, k, prev, periodWord, onEvidence, evidenceOpen }: { r: QuarterResult; k: Key; prev?: number | null; periodWord: string; onEvidence?: () => void; evidenceOpen?: boolean }) {
  const x = r.readings[k], d = IND[k]
  const money = r.loss.byKey[k]
  const delta = x.value !== null && prev != null ? x.value - prev : null
  const better = delta !== null && (d.lowerIsBetter ? delta < 0 : delta > 0)
  // Tapping anywhere on the card opens its records, unless the finger moved: then it was a swipe.
  const down = useRef<{ x: number; y: number } | null>(null)
  return (
    <article className={`mc ${onEvidence ? 'mc-tap' : ''}`}
      onPointerDown={e => { down.current = { x: e.clientX, y: e.clientY } }}
      onClick={e => {
        if (!onEvidence || (e.target as HTMLElement).closest('button')) return
        const s = down.current; if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) return
        onEvidence()
      }}>
      <header className="mc-head">
        <span className="mc-i"><Ind3D k={k} /></span>
        <div className="mc-t"><b>{d.name}</b><span>{d.unit}</span></div>
        <G g={x.grade} />
      </header>
      <div className="mc-v">
        {x.value === null ? <span className="mc-miss">The record for this period has not been uploaded.</span> : <><b className="mono">{fmt(x.value, 0)}</b>{delta !== null && Math.abs(delta) >= 0.5 && <span className={`mc-d ${better ? 'good' : ''}`}>{delta < 0 ? '↓' : '↑'} {fmt(Math.abs(delta), 0)} {delta < 0 ? 'lower' : 'higher'} than the {periodWord} before</span>}</>}
      </div>
      <MiniScale k={k} v={x.value} />
      <dl className="mc-rows">
        <div><dt>Extra spending this period</dt><dd>{money === null ? 'Not calculated until the bill is uploaded' : k === 'reuse' ? 'Included in water drawn' : k === 'waste' ? '₹0, because Indore charges a flat waste fee' : money < 500 ? '₹0' : <b className="mono">{roundRs(money)}</b>}</dd></div>
        <div><dt>Weight and score</dt><dd>Weight <b className="mono">{weightPct(r.score.weights, k)}%</b>, score <b className="mono">{Math.round(r.score.parts[k])}</b> out of 100</dd></div>
        <div><dt>Second record</dt><dd>{x.value === null ? 'Not yet uploaded' : x.gap === null ? 'Not required' : x.flagged ? `Differs by ${fmt(x.gap * 100, 1)}%, so the less favourable figure is used` : 'Agrees within 8%'}</dd></div>
      </dl>
      {onEvidence && <button type="button" className="mc-ev" onClick={onEvidence} aria-expanded={evidenceOpen}><Pic n="receipt" size={22} />{evidenceOpen ? 'Hide the source records' : 'Show the source records'}</button>}
    </article>
  )
}

/** A quiet A-to-E scale with a marker at the value. Only the marker is dark. */
export function MiniScale({ k, v }: { k: Key; v: number | null }) {
  const d = IND[k]
  return (
    <div className="ms2" aria-hidden>
      <div className="ms2-t">{GRADES.map((g, i) => <span key={g} className={v !== null && GRADES.indexOf(gradeOf(k, v)) === i ? 'on' : ''}>{g}</span>)}</div>
      <div className="ms2-l">{d.limits.map((l, i) => <span key={i}>{d.lowerIsBetter ? '≤' : '≥'}{l}</span>)}<span>{d.lowerIsBetter ? '>' : '<'}{d.limits[3]}</span></div>
    </div>
  )
}
function gradeOf(k: Key, v: number): Grade {
  const d = IND[k]
  for (let i = 0; i < 4; i++) if (d.lowerIsBetter ? v <= d.limits[i] : v >= d.limits[i]) return GRADES[i]
  return 'E'
}

/** The tab label under the deck: short name and grade letter. */
export const MeasureTab = ({ k, g }: { k: Key; g: Grade }) => <><span className="tb-ic"><Ind3D k={k} /><small className={`tg-${g}`}>{g}</small></span><span>{IND[k].short}</span></>

/** The period's money, short, for the grade card. */
export function MoneyLine({ lost, homes, uncounted, periodWord }: { lost: number; homes: number; uncounted: Key[]; periodWord: string }) {
  return (
    <>
      {lost < 500
        ? <p>Your township spent no more this {periodWord} than an efficient township would.</p>
        : <p>Your township spent <b className="mono">{rupees(lost / homes)}</b> more per home this {periodWord} than an efficient township would, <b className="mono">{roundRs(lost)}</b> in total.</p>}
      {uncounted.length > 0 && <small>{uncounted.map(k => IND[k].short).join(' and ')} will be included once {uncounted.length === 1 ? 'its bill is' : 'their bills are'} uploaded.</small>}
    </>
  )
}
