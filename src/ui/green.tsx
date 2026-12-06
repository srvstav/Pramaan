// Green cover views shared by the website and the resident app.
import { useMemo } from 'react'
import { G } from './bits'
import { Pic } from './three'
import { GREEN, dateLabel, greenChange, greenGrade, greenHa, greenOf } from '../lib/green'
import type { GreenCover } from '../lib/green'
import { fmt } from '../lib/model'
import './green.css'

const COLS = 30, ROWS = 18

/** A fixed pseudo-random order of grid cells for one township, so its map looks the same on every visit. */
function order(seed: string) {
  let h = 2166136261
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296 }
  // Cells near a few garden centres come first, so green appears in patches like real gardens.
  const centres = Array.from({ length: 5 }, () => [rnd() * COLS, rnd() * ROWS])
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
    const x = i % COLS, y = Math.floor(i / COLS)
    const d = Math.min(...centres.map(([cx, cy]) => Math.hypot(x - cx, y - cy)))
    return { i, v: d + rnd() * 3 }
  })
  return cells.sort((a, b) => a.v - b.v).map(c => c.i)
}

/** Two schematic maps of the same township a year apart. Lost green is marked in orange. */
export function GreenMaps({ id, g }: { id: string; g: GreenCover }) {
  const ord = useMemo(() => order(id), [id])
  const n = COLS * ROWS
  const before = new Set(ord.slice(0, Math.round((g.before.coverPct / 100) * n)))
  const after = new Set(ord.slice(0, Math.round((g.after.coverPct / 100) * n)))
  const map = (which: 'before' | 'after') => (
    <svg viewBox={`0 0 ${COLS} ${ROWS}`} className="gc-map" role="img"
      aria-label={`${which === 'before' ? dateLabel(g.before.date) : dateLabel(g.after.date)}: ${fmt(which === 'before' ? g.before.coverPct : g.after.coverPct, 1)}% green`}>
      {Array.from({ length: n }, (_, i) => {
        const x = i % COLS, y = Math.floor(i / COLS)
        const cls = which === 'before' ? (before.has(i) ? 'gc-g' : 'gc-o')
          : after.has(i) ? (before.has(i) ? 'gc-g' : 'gc-new') : before.has(i) ? 'gc-lost' : 'gc-o'
        return <rect key={i} x={x + 0.06} y={y + 0.06} width={0.88} height={0.88} rx={0.18} className={cls} />
      })}
    </svg>
  )
  return (
    <div className="gc-maps">
      <figure><figcaption>{dateLabel(g.before.date)}<b className="num">{fmt(g.before.coverPct, 1)}%</b></figcaption>{map('before')}</figure>
      <figure><figcaption>{dateLabel(g.after.date)}<b className="num">{fmt(g.after.coverPct, 1)}%</b></figcaption>{map('after')}</figure>
    </div>
  )
}

export function GreenLegend() {
  return <ul className="gc-legend"><li><i className="gc-g" />Green both years</li><li><i className="gc-lost" />Green lost</li><li><i className="gc-new" />Green gained</li></ul>
}

/** Plain sentence describing the change. */
export function greenSentence(name: string, g: GreenCover) {
  const of = name.endsWith('s') ? `${name}’` : `${name}’s`
  const c = greenChange(g)
  const ha = Math.abs(greenHa(g, g.after) - greenHa(g, g.before))
  if (c >= 0) return `${of} green cover rose from ${fmt(g.before.coverPct, 1)}% to ${fmt(g.after.coverPct, 1)}% of its land in a year, a gain of about ${fmt(ha, 1)} hectares.`
  return `${of} green cover fell from ${fmt(g.before.coverPct, 1)}% to ${fmt(g.after.coverPct, 1)}% of its land in a year, a loss of about ${fmt(ha, 1)} hectares.`
}

/** Compact green cover card for the resident report. */
export function GreenResident({ id, name }: { id: string; name: string }) {
  const g = greenOf(id)
  if (!g) return null
  const c = greenChange(g)
  return (
    <section className="gc-res">
      <header><Pic n="green" size={40} /><div><h3>{GREEN.name}</h3><small>Read once a year from satellite images</small></div><G g={greenGrade(c)} /></header>
      <GreenMaps id={id} g={g} />
      <GreenLegend />
      <p className="small">{greenSentence(name, g)} It is graded on its own and is not yet part of the overall grade.</p>
    </section>
  )
}
