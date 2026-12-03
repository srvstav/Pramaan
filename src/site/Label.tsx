import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { IND, KEYS, fmt, gradeQuarter, quarterLabel, quartersOf, worstOf } from '../lib/model'
import { useTownship } from '../lib/store'
import { G, Icon, IndIcon, Logo, Scale } from '../ui/bits'
import './label.css'

export function publicUrl(id: string) {
  return `${location.origin}${location.pathname}#/t/${id}`
}

export default function Label() {
  const { id = '' } = useParams()
  const t = useTownship(id)
  const qs = t ? quartersOf(t).filter(q => gradeQuarter(t, q).monthsIn === 3) : []
  const [q, setQ] = useState(qs[qs.length - 1])
  const [qr, setQr] = useState('')
  useEffect(() => { QRCode.toDataURL(publicUrl(id), { margin: 0, width: 240, color: { dark: '#14301f', light: '#fffdf8' } }).then(setQr) }, [id])
  if (!t) return <div className="lbl-wrap"><p>This township has no published grade yet. <Link to="/">Back to Pramaan</Link></p></div>
  const r = gradeQuarter(t, q ?? qs[qs.length - 1])
  const promised = worstOf(KEYS.filter(k => !r.readings[k].na).map(k => t.promised[k]))
  const shown = KEYS.filter(k => !r.readings[k].na)
  const flagged = shown.filter(k => r.readings[k].flagged || r.readings[k].missing.length || r.readings[k].value === null)
  return (
    <div className="lbl-wrap">
      <header className="lbl-nav"><Link to="/" aria-label="Pramaan home"><Logo /></Link><span className="tag">Sample data</span></header>
      <main className="lbl">
        <div className="lbl-head">
          <div>
            <h1>{t.name}</h1>
            <p className="muted">{t.city} · {t.homes.toLocaleString('en-IN')} homes · RERA <span className="mono">{t.rera}</span></p>
          </div>
          <div className="qtabs" role="tablist">
            {qs.map(x => <button key={x} role="tab" aria-selected={x === r.quarter} className={x === r.quarter ? 'on' : ''} onClick={() => setQ(x)}>{quarterLabel(x)}</button>)}
          </div>
        </div>

        <section className="lbl-pair">
          <div><span>Builder promised at RERA registration</span><G g={promised} size="xl" ghost /></div>
          <div><span>Measured in {quarterLabel(r.quarter)}</span><G g={r.overall} size="xl" /></div>
          <p className="lbl-why">
            {r.overall === promised ? `${t.name} meets the grade its builder promised.` : `The grade is ${r.overall} because ${r.weakest.map(k => IND[k].name.toLowerCase()).join(' and ')} ${r.weakest.length > 1 ? 'score' : 'scores'} ${r.overall}, and the lowest indicator sets the grade.`}
          </p>
        </section>

        {flagged.length > 0 && <div className="lbl-flag"><Icon.flag /><p>{flagged.map(k => `${IND[k].name}: ${r.readings[k].note}`).join(' ')} An inspection is scheduled.</p></div>}

        <ul className="lbl-list">
          {shown.map(k => { const x = r.readings[k]; return (
            <li key={k}>
              <span className="lbl-i"><IndIcon k={k} /></span>
              <div className="lbl-name"><b>{IND[k].name}</b><span className="muted small">{x.value === null ? 'Document missing' : <><span className="mono">{fmt(x.value, 1)}</span> {IND[k].unit}</>}</span></div>
              <div className="lbl-scale"><Scale k={k} g={x.grade} /></div>
              <G g={x.grade} />
            </li>) })}
        </ul>

        <section className="lbl-foot">
          <div>
            <h2>How this grade was checked</h2>
            <p className="muted">Each figure comes from the township’s own bills and logs, and a second record from another party confirms it: the bank statement, the pollution board lab test or the solar generation meter. When two records differ by more than 8%, the worse figure is used. A document still to be uploaded scores E.</p>
          </div>
          {qr && <figure><img src={qr} width={120} height={120} alt="QR code linking to this label" /><figcaption className="small muted">Scan to open this label</figcaption></figure>}
        </section>
      </main>
    </div>
  )
}
