import { createPortal } from 'react-dom'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Key, MonthDocs } from '../lib/model'
import { TOLERANCE, fmt, rupees } from '../lib/model'
import { extractText, parseBill, type BillKind } from '../lib/reader'
import { Icon } from '../ui/bits'

type DocKey = 'water' | 'stp' | 'power' | 'solar' | 'waste'
interface Field { name: string; label: string; unit: string }
interface Source { label: string; kind: BillKind; map: Record<string, string>; fields: Field[] }

const gap = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b, 1)
const agree = (bill: number, bank: number) => { const g = gap(bill, bank); return { ok: g <= TOLERANCE, text: g <= TOLERANCE ? 'Bank payment matches' : `Bank paid ${rupees(bank)} for ${rupees(bill)} billed` } }

export const DOCS: { key: DocKey; ind: Key; title: string; needs: string; sources: Source[]; summary: (m: MonthDocs) => string; check: (m: MonthDocs) => { ok: boolean; text: string } }[] = [
  {
    key: 'water', ind: 'water', title: 'Water bills', needs: 'Municipal water bill, tanker invoices and the bank statement',
    sources: [
      { label: 'Municipal water bill', kind: 'water', map: { kl: 'municipalKl', rs: 'municipalRs' }, fields: [{ name: 'municipalKl', label: 'Water supplied', unit: 'kL' }, { name: 'municipalRs', label: 'Bill amount', unit: '₹' }] },
      { label: 'Tanker invoices', kind: 'tanker', map: { kl: 'tankerKl', rs: 'tankerRs' }, fields: [{ name: 'tankerKl', label: 'Water delivered', unit: 'kL' }, { name: 'tankerRs', label: 'Invoice total', unit: '₹' }] },
      { label: 'Bank statement', kind: 'bank', map: { rs: 'bankRs' }, fields: [{ name: 'bankRs', label: 'Paid for water and tankers', unit: '₹' }] },
    ],
    summary: m => `${fmt(m.water!.municipalKl + m.water!.tankerKl)} kL for ${rupees(m.water!.municipalRs + m.water!.tankerRs)}`,
    check: m => agree(m.water!.municipalRs + m.water!.tankerRs, m.water!.bankRs),
  },
  {
    key: 'stp', ind: 'reuse', title: 'Sewage plant report', needs: 'Operator report and the pollution board lab test',
    sources: [{ label: 'Operator report', kind: 'stp', map: { kl: 'reusedKl' }, fields: [{ name: 'reusedKl', label: 'Treated water reused', unit: 'kL' }] }],
    summary: m => `${fmt(m.stp!.reusedKl)} kL reused`,
    check: m => (m.stp!.labTest === 'pass' ? { ok: true, text: 'Lab test passed' } : { ok: false, text: m.stp!.labTest === 'fail' ? 'Lab test failed, reuse not counted' : 'Lab test missing' }),
  },
  {
    key: 'power', ind: 'energy', title: 'Electricity bill', needs: 'Common-area bill, sewage plant sub-meter and the bank statement',
    sources: [
      { label: 'Common-area electricity bill', kind: 'power', map: { import: 'importKwh', export: 'exportKwh', rs: 'billRs' }, fields: [{ name: 'importKwh', label: 'Imported from grid', unit: 'kWh' }, { name: 'exportKwh', label: 'Solar exported', unit: 'kWh' }, { name: 'billRs', label: 'Bill amount', unit: '₹' }] },
      { label: 'Sewage plant sub-meter', kind: 'power', map: { import: 'stpKwh' }, fields: [{ name: 'stpKwh', label: 'Sewage plant use', unit: 'kWh' }] },
      { label: 'Bank statement', kind: 'bank', map: { rs: 'bankRs' }, fields: [{ name: 'bankRs', label: 'Paid for electricity', unit: '₹' }] },
    ],
    summary: m => `${fmt(m.power!.importKwh - m.power!.exportKwh - m.power!.stpKwh)} kWh after solar and the sewage plant`,
    check: m => agree(m.power!.billRs, m.power!.bankRs),
  },
  {
    key: 'solar', ind: 'solar', title: 'Solar readings', needs: 'Inverter reading and the solar generation meter reading',
    sources: [
      { label: 'Solar inverter', kind: 'solar', map: { kwh: 'inverterKwh' }, fields: [{ name: 'inverterKwh', label: 'Units produced this month', unit: 'kWh' }] },
      { label: 'Solar generation meter', kind: 'solar', map: { kwh: 'meterKwh' }, fields: [{ name: 'meterKwh', label: 'Units on the generation meter', unit: 'kWh' }] },
    ],
    summary: m => `${fmt(m.solar!.inverterKwh)} units produced`,
    check: m => { const g = gap(m.solar!.inverterKwh, m.solar!.meterKwh); return { ok: g <= TOLERANCE, text: g <= TOLERANCE ? 'Meter matches the inverter' : `Meter shows ${fmt(m.solar!.meterKwh)} units` } },
  },
  {
    key: 'waste', ind: 'waste', title: 'Wet waste records', needs: 'Composter weigh log, collector invoice and the bank statement',
    sources: [
      { label: 'Composter weigh log', kind: 'waste', map: { t: 'compostedT' }, fields: [{ name: 'compostedT', label: 'Wet waste composted', unit: 't' }] },
      { label: 'Collector invoice', kind: 'waste', map: { t: 'sentT', rs: 'invoiceRs' }, fields: [{ name: 'sentT', label: 'Wet waste sent out', unit: 't' }, { name: 'invoiceRs', label: 'Invoice total', unit: '₹' }] },
      { label: 'Bank statement', kind: 'bank', map: { rs: 'bankRs' }, fields: [{ name: 'bankRs', label: 'Paid to the collector', unit: '₹' }] },
    ],
    summary: m => `${fmt(m.waste!.compostedT, 1)} t composted, ${fmt(m.waste!.sentT, 1)} t sent out`,
    check: m => agree(m.waste!.invoiceRs, m.waste!.bankRs),
  },
]
export const docsFor = (t: { solarKw: number }) => DOCS.filter(d => d.key !== 'solar' || t.solarKw > 0)
export const docDone = (m: MonthDocs | undefined, k: DocKey) => !!m?.[k]

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [open, onClose])
  // Rendered into <body> so no animated ancestor can become its containing block and leave it on screen.
  return createPortal(
    <div className={`sheet-wrap ${open ? 'open' : ''}`} aria-hidden={!open} {...(open ? {} : { inert: '' } as Record<string, string>)}>
      <div className="sheet-scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="sheet-grab" />
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function DocForm({ kind, rec, onSave }: { kind: DocKey; rec?: MonthDocs; onSave: (p: Partial<MonthDocs>) => void }) {
  const def = DOCS.find(d => d.key === kind)!
  const existing = (rec?.[kind] ?? {}) as Record<string, number | string>
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(existing).map(([k, v]) => [k, String(v)])))
  const [lab, setLab] = useState<string>((existing.labTest as string) ?? 'pass')
  const [busy, setBusy] = useState<string | null>(null)
  const [read, setRead] = useState<Record<string, string>>({})
  const set = (k: string, v: string) => setVals(s => ({ ...s, [k]: v }))
  const fields = def.sources.flatMap(s => s.fields)
  const ready = fields.every(f => vals[f.name] !== undefined && vals[f.name] !== '' && !Number.isNaN(Number(vals[f.name])))

  async function onFile(src: Source, file: File) {
    setBusy(src.label)
    try {
      const text = await extractText(file, p => setBusy(`${src.label} ${Math.round(p * 100)}%`))
      const got = parseBill(src.kind, text)
      const filled = Object.entries(src.map).filter(([from]) => got[from] !== undefined)
      filled.forEach(([from, to]) => set(to, String(got[from])))
      setRead(r => ({ ...r, [src.label]: filled.length ? `Read ${filled.length} of ${Object.keys(src.map).length} figures from ${file.name}. Check them against the document.` : `No figures could be read from ${file.name}. Type them from the document.` }))
    } catch {
      setRead(r => ({ ...r, [src.label]: `${file.name} could not be read. Type the figures from the document.` }))
    } finally { setBusy(null) }
  }

  function save() {
    const o: Record<string, number | string> = Object.fromEntries(fields.map(f => [f.name, Number(vals[f.name])]))
    if (kind === 'stp') o.labTest = lab
    onSave({ [kind]: o } as Partial<MonthDocs>)
  }

  return (
    <form className="docform" onSubmit={e => { e.preventDefault(); if (ready) save() }}>
      {def.sources.map(src => (
        <fieldset key={src.label}>
          <div className="src-h">
            <legend>{src.label}</legend>
            <label className="btn btn-line btn-sm file-btn">
              <Icon.up />{busy?.startsWith(src.label) ? (busy.replace(src.label, '').trim() || 'Reading') : 'PDF or photo'}
              <input type="file" accept="application/pdf,image/*" capture="environment" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(src, f); e.target.value = '' }} />
            </label>
          </div>
          {read[src.label] && <p className="read-note small">{read[src.label]}</p>}
          {src.fields.map(f => (
            <label key={f.name} className="field">
              <span>{f.label}</span>
              <span className="field-in">{f.unit === '₹' && <i>₹</i>}<input inputMode="decimal" className="mono" value={vals[f.name] ?? ''} onChange={e => set(f.name, e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" />{f.unit !== '₹' && <i>{f.unit}</i>}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {kind === 'stp' && (
        <fieldset>
          <legend>Pollution board lab test</legend>
          <div className="seg" role="radiogroup">
            {[['pass', 'Passed'], ['fail', 'Failed'], ['none', 'Not tested']].map(([v, l]) => <button type="button" key={v} role="radio" aria-checked={lab === v} className={lab === v ? 'on' : ''} onClick={() => setLab(v)}>{l}</button>)}
          </div>
          <p className="small muted">Reused water counts only in months whose lab test passed, because untested water may be unsafe to reuse.</p>
        </fieldset>
      )}
      <button className="btn btn-ink btn-block" disabled={!ready}>Save</button>
    </form>
  )
}
