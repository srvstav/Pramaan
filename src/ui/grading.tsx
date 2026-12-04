// The grading view shared by the resident app, the committee app, the public label and the website.
//
// The overall grade sits alone at the top, centred. The five measures follow as one deck of cards that
// the reader swipes through, so the screen shows one measure at a time instead of five coloured panes.
// The deck's motion is adapted from the Stack component of React Bits (reactbits.dev, "deck" layout and
// its spring values), rebuilt on the same Motion library so the deck can be driven from the tabs below it.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import type { Grade, Key, QuarterResult } from '../lib/model'
import { GRADES, IND, LOSS_BASIS, TOLERANCE, fmt, rupees } from '../lib/model'
import { BANDS } from '../lib/score'
import { roundRs } from '../lib/report'
import { G, IndIcon } from './bits'
import { tap } from '../native'
import './grading.css'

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

/** The overall grade, centred, with the score on the A-to-E scale beneath it. */
export function GradeHero({ grade, score, why, caption, promised, dark }: { grade: Grade; score: number; why: string; caption: ReactNode; promised?: Grade; dark?: boolean }) {
  const shown = useCount(Math.round(score))
  // Bands from E on the left to A on the right, each as wide as its share of 0 to 100.
  const edges = [0, ...[...BANDS].reverse(), 100]
  return (
    <section className={`gh ${dark ? 'gh-dark' : ''}`} aria-label={`Overall grade ${grade}, score ${Math.round(score)} out of 100`}>
      <p className="gh-cap">{caption}</p>
      <div className="gh-row">
        {promised && <div className="gh-side"><span className={`gh-mini gh-ghost`}>{promised}</span><small>Promised</small></div>}
        <motion.div key={grade + score.toFixed(1)} className={`gh-letter gl-${grade}`}
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 0.42, ease }}>{grade}</motion.div>
        {promised && <div className="gh-side"><span className="gh-mini gh-sc mono">{Math.round(shown)}</span><small>Score</small></div>}
      </div>
      {!promised && <p className="gh-score"><b className="mono">{Math.round(shown)}</b> out of 100</p>}
      <div className="gh-bar" aria-hidden>
        <div className="gh-track">
          {edges.slice(0, -1).map((e, i) => <span key={i} style={{ flexGrow: edges[i + 1] - e }} className={score >= e && (score < edges[i + 1] || edges[i + 1] === 100) ? 'on' : ''} />)}
          <motion.i className="gh-pin" initial={{ left: '0%' }} animate={{ left: `${Math.min(99, Math.max(1, score))}%` }} transition={{ duration: 0.9, ease }} />
        </div>
        <div className="gh-labels">{edges.slice(0, -1).map((e, i) => <span key={i} style={{ flexGrow: edges[i + 1] - e }}>{GRADES[4 - i]}</span>)}</div>
      </div>
      <p className="gh-why">{why}</p>
    </section>
  )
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
    </div>
  )
}

function StackCard({ pos, reduce, onSwipe, children }: { pos: number; reduce: boolean; onSwipe: (d: number) => void; children: ReactNode }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-240, 240], [-7, 7])
  const top = pos === 0
  const ref = useRef<HTMLDivElement>(null)
  // Cards behind the top one peek out below it, smaller and slightly lower, and only three show.
  const target = { y: pos * 14, scale: 1 - pos * 0.05, opacity: pos < 3 ? 1 : 0 }
  return (
    <motion.div ref={ref} className={`stk-card ${top ? 'top' : ''}`} style={{ x, rotate, zIndex: 10 - pos }}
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
  return (
    <article className="mc">
      <header className="mc-head">
        <span className="mc-i"><IndIcon k={k} /></span>
        <div className="mc-t"><b>{d.name}</b><span>{d.unit}</span></div>
        <G g={x.grade} />
      </header>
      <div className="mc-v">
        {x.value === null ? <span className="mc-miss">Document still to be uploaded</span> : <><b className="mono">{fmt(x.value, 0)}</b>{delta !== null && Math.abs(delta) >= 0.5 && <span className={`mc-d ${better ? 'good' : ''}`}>{delta < 0 ? '↓' : '↑'} {fmt(Math.abs(delta), 0)} {delta < 0 ? 'lower' : 'higher'} than the {periodWord} before</span>}</>}
      </div>
      <MiniScale k={k} v={x.value} />
      <dl className="mc-rows">
        <div><dt>Money this {periodWord}</dt><dd>{money === null ? 'Counted once the bill is in' : k === 'reuse' ? 'Counted under water drawn' : k === 'waste' ? 'None: Indore’s waste fee is flat' : money < 500 ? 'At the A-grade level' : <><b className="mono">{roundRs(money)}</b> above the A level</>}</dd></div>
        <div><dt>Share of the grade</dt><dd><b className="mono">{Math.round(r.score.weights[k] * 100)}%</b> weight · <b className="mono">{Math.round(r.score.parts[k])}</b>/100</dd></div>
        <div><dt>Second record</dt><dd>{x.value === null ? 'Waiting for the document' : x.gap === null ? 'Not needed' : x.flagged ? `${fmt(x.gap * 100, 1)}% apart, above the ${TOLERANCE * 100}% limit` : 'Agrees within the limit'}</dd></div>
      </dl>
      <p className="mc-basis">{LOSS_BASIS[k]}</p>
      {onEvidence && <button className="mc-ev" onClick={onEvidence} aria-expanded={evidenceOpen}>{evidenceOpen ? 'Hide the bills behind it' : 'See the bills behind it'}</button>}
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
export const MeasureTab = ({ k, g }: { k: Key; g: Grade }) => <><span>{IND[k].short}</span><small className={`tg-${g}`}>{g}</small></>

/** The month's money in one line under the grade. */
export function MoneyLine({ lost, homes, uncounted, periodWord }: { lost: number; homes: number; uncounted: Key[]; periodWord: string }) {
  return (
    <section className="ml">
      {lost < 500
        ? <p><b>No money lost this {periodWord}.</b> The township spent no more than an A-grade township of its size would.</p>
        : <p><b className="mono ml-n">{roundRs(lost)}</b> more than an A-grade township of the same size would spend this {periodWord}, about <b>{rupees(lost / homes)}</b> for each home.</p>}
      {uncounted.length > 0 && <p className="ml-note">{uncounted.map(k => IND[k].name).join(' and ')} {uncounted.length === 1 ? 'is' : 'are'} left out until {uncounted.length === 1 ? 'its document is' : 'their documents are'} uploaded.</p>}
    </section>
  )
}
