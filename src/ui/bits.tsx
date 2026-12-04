import type { Grade, Key } from '../lib/model'
import { GRADES, IND } from '../lib/model'

export function G({ g, size, ghost }: { g: Grade; size?: 'lg' | 'xl'; ghost?: boolean }) {
  return <span className={`g ${ghost ? 'g-ghost' : 'g-' + g} ${size ? 'g-' + size : ''}`} aria-label={`Grade ${g}`}>{g}</span>
}

export function Scale({ k, g }: { k: Key; g: Grade }) {
  const d = IND[k]
  return (
    <div>
      <div className="scale" aria-hidden>{GRADES.map(x => <span key={x} className={`g-${x} ${x === g ? 'on' : ''}`} />)}</div>
      <div className="scale-l" aria-hidden>
        {d.limits.map((l, i) => <span key={i}>{d.lowerIsBetter ? '≤' : '≥'}{l}</span>)}<span>{d.lowerIsBetter ? '>' : '<'}{d.limits[3]}</span>
      </div>
    </div>
  )
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="logo" style={{ color: light ? 'var(--paper)' : 'var(--ink)' }}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden><rect x="1" y="1" width="24" height="24" rx="8" fill="currentColor" /><path d="M8 13.5l3.2 3.2L18 9.8" stroke={light ? 'var(--forest)' : 'var(--lime)'} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span>Pramaan</span><span className="deva logo-d">प्रमाण</span>
    </span>
  )
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const Icon = {
  water: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></svg>,
  reuse: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></svg>,
  energy: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z" /></svg>,
  waste: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M5 20c0-8 5-14 14-15-1 9-6 14-14 15zM5 20l7-7" /></svg>,
  solar: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>,
  report: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>,
  doubt: () => <svg width="18" height="18" viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7M12 17.2v.1" /></svg>,
  wa: () => <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z" /></svg>,
  home: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M4 10.5L12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" /></svg>,
  bills: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>,
  tool: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5zM14.5 6.5L17 4" /></svg>,
  label: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8 12l2.5 2.5L16 9" /></svg>,
  back: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M15 5l-7 7 7 7" /></svg>,
  chev: () => <svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M9 5l7 7-7 7" /></svg>,
  up: () => <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>,
  check: () => <svg width="16" height="16" viewBox="0 0 24 24" {...P} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  flag: () => <svg width="16" height="16" viewBox="0 0 24 24" {...P} strokeWidth={2}><path d="M5 21V4h11l-2 4 2 4H5" /></svg>,
  search: () => <svg width="20" height="20" viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>,
  book: () => <svg width="22" height="22" viewBox="0 0 24 24" {...P}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /><path d="M9 8h7M9 11.5h5" /></svg>,
  share: () => <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" /></svg>,
}
export const IndIcon = ({ k }: { k: Key }) => Icon[k]()
