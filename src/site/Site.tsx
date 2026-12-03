import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FEE_PER_HOME, REPAIR_PER_HOME, SAVINGS_PER_HOME, gradeQuarter, quartersOf, quarterLabel, KEYS, IND, lakh, rupees } from '../lib/model'
import { useTownships } from '../lib/store'
import { G, Icon, IndIcon, Logo } from '../ui/bits'
import './site.css'

function latestPublished(t: ReturnType<typeof useTownships>[number]) {
  const qs = quartersOf(t).filter(q => gradeQuarter(t, q).monthsIn === 3)
  return gradeQuarter(t, qs[qs.length - 1])
}

function HeroLabel() {
  const t = useTownships()[0]
  const r = latestPublished(t)
  return (
    <Link to={`/t/${t.id}`} className="hl">
      <div className="hl-top">
        <div><b>{t.name}</b><span className="muted small">{quarterLabel(r.quarter)} · {t.homes.toLocaleString('en-IN')} homes</span></div>
        <span className="tag">Sample</span>
      </div>
      <div className="hl-pair">
        <div><span className="muted small">Promised</span><G g="A" size="lg" ghost /></div>
        <div><span className="muted small">Measured</span><G g={r.overall} size="lg" /></div>
      </div>
      <ul className="hl-row">{KEYS.map(k => <li key={k}><IndIcon k={k} /><G g={r.readings[k].grade} /></li>)}</ul>
    </Link>
  )
}

function Calculator() {
  const [homes, setHomes] = useState(1000)
  const save = homes * SAVINGS_PER_HOME, fee = homes * FEE_PER_HOME, net = save - fee, rep = homes * REPAIR_PER_HOME
  return (
    <section className="calc wrap" id="money">
      <div className="calc-l">
        <h2 className="h2">What a township saves</h2>
        <p className="lead">Most townships pay for water and electricity they lose to faults in equipment they already own. Pramaan finds those faults from the monthly bills, and the inspection locates them.</p>
        <label className="calc-in">
          <span>Homes in the township <b className="mono">{homes.toLocaleString('en-IN')}</b></span>
          <input type="range" min={200} max={3000} step={50} value={homes} onChange={e => setHomes(+e.target.value)} />
        </label>
      </div>
      <div className="calc-r">
        <div className="big mono">{lakh(net).replace(' lakh', '')}<small>lakh</small></div>
        <p className="big-sub">a year left with the residents after Pramaan's fee, which is {rupees(net / homes)} for each home.</p>
        <dl className="ledger">
          <div><dt>Saved by fixing faults</dt><dd className="mono">{lakh(save)}</dd></div>
          <div><dt>Pramaan fee at {rupees(FEE_PER_HOME)} a home</dt><dd className="mono">−{lakh(fee)}</dd></div>
          <div><dt>One-time repairs in the first year</dt><dd className="mono">−{lakh(rep)}</dd></div>
        </dl>
        <p className="note">This is an illustrative estimate from typical fault rates. A real township's figure comes from its own bills in the first quarter.</p>
      </div>
    </section>
  )
}

export default function Site() {
  const all = useTownships()
  const [q, setQ] = useState('')
  const found = useMemo(() => all.filter(t => (t.name + t.city + t.rera).toLowerCase().includes(q.trim().toLowerCase())), [all, q])
  return (
    <div className="site">
      <header className="nav wrap">
        <Link to="/" aria-label="Pramaan home"><Logo /></Link>
        <nav className="nav-links">
          <a href="#how">How a grade is made</a><a href="#who">Who gains</a><a href="#lookup">Look up a township</a>
        </nav>
        <Link to="/app" className="btn btn-ink btn-sm">Committee app</Link>
      </header>

      <section className="hero wrap">
        <div className="hero-copy">
          <h1 className="h1">Know whether your township keeps its <mark>green promises</mark>.</h1>
          <p className="lead">Pramaan grades housing townships every quarter on water, energy, waste and green cover. The grade comes from bills the township already pays, checked against its bank statement and a satellite image, and it is shown next to the grade the builder promised.</p>
          <div className="row">
            <a href="#lookup" className="btn btn-lime">Look up a township</a>
            <a href="#how" className="btn btn-line">How a grade is made</a>
          </div>
        </div>
        <div className="collage" aria-hidden={false}>
          <div className="c-sun" /><div className="c-sky" />
          <svg className="c-town" viewBox="0 0 400 300" aria-hidden>
            <path d="M0 300V140a200 140 0 0 1 400 0v160z" fill="var(--forest-2)" />
            {[[40, 150, 50, 150], [100, 110, 60, 190], [170, 130, 50, 170], [230, 90, 64, 210], [304, 140, 56, 160]].map(([x, y, w, h], i) => (
              <g key={i}><rect x={x} y={y} width={w} height={h} fill="var(--forest)" />
                {Array.from({ length: Math.floor(h / 24) }).map((_, r) => [0, 1].map(c => <rect key={`${r}${c}`} x={x + 10 + c * (w / 2 - 4)} y={y + 12 + r * 24} width={w / 2 - 16} height={9} rx={2} fill={(r + c + i) % 3 ? '#2c5c3f' : 'var(--lime)'} opacity={(r + c + i) % 3 ? 1 : .85} />))}
              </g>))}
            {[20, 70, 150, 220, 300, 370].map((x, i) => <g key={x} transform={`translate(${x} ${262 + (i % 2) * 6})`}><circle r={16 + (i % 3) * 3} fill="#5fa544" /><circle r={10} cx={8} cy={-8} fill="#7bbd5a" /></g>)}
          </svg>
          <HeroLabel />
        </div>
      </section>

      <Calculator />

      <section className="how wrap" id="how">
        <h2 className="h2">How a grade is made</h2>
        <ol className="steps">
          <li><span className="step-n mono">1</span><h3>The township uploads its bills</h3><p>Each month the accounts person uploads the water bill, tanker invoices, electricity bill, sewage plant report and waste invoices, along with the bank statement. It takes about ten minutes, and the app reads the figures from each file.</p></li>
          <li><span className="step-n mono">2</span><h3>Every figure is checked twice</h3><p>Each bill is matched to its payment in the bank statement, and green cover is read from two satellite images. When two sources differ by more than 8%, the worse figure counts and the site is inspected.</p></li>
          <li><span className="step-n mono">3</span><h3>The weakest indicator sets the grade</h3><p>Each of the five indicators gets a grade from A to E, and the township's grade is the lowest of the five. A missing document scores E, so hiding a bad month never helps.</p></li>
        </ol>
        <div className="inds">
          {KEYS.map(k => <div key={k} className="ind"><span className="ind-i"><IndIcon k={k} /></span><div><b>{IND[k].name}</b><p className="small muted">{IND[k].primary}. Checked against {IND[k].check.charAt(0).toLowerCase() + IND[k].check.slice(1)}.</p></div></div>)}
        </div>
      </section>

      <section className="who wrap" id="who">
        <h2 className="h2">Who gains what</h2>
        <div className="who-grid">
          <article><span className="tag tag-ok">Money</span><h3>Residents</h3><p>Maintenance costs fall by about {rupees(SAVINGS_PER_HOME - FEE_PER_HOME)} per home a year after the fee, because faults found in the bills get fixed.</p></article>
          <article><span className="tag">Information</span><h3>Home buyers</h3><p>Buyers see the measured grade beside the promised grade before they pay. Where a bank offers a lower green home loan rate, an 8.30% rate instead of 8.50% on an ₹80 lakh, 20-year loan saves about ₹1,010 a month.</p></article>
          <article><span className="tag tag-ok">Money</span><h3>Banks</h3><p>RBI's 2023 green-deposit framework requires independent verification of how green funds are used. Pramaan's grade provides it for {rupees(1200)} per loan a year.</p></article>
          <article><span className="tag tag-ok">Environment</span><h3>The city</h3><p>A 1,000-home township that fixes its faults avoids about 92 tonnes of CO₂e a year and draws about 14,600 kilolitres less water. Both figures are illustrative.</p></article>
        </div>
      </section>

      <section className="lookup wrap" id="lookup">
        <h2 className="h2">Look up a township</h2>
        <label className="search"><Icon.search /><input placeholder="Township name, city or RERA number" value={q} onChange={e => setQ(e.target.value)} /></label>
        <ul className="results">
          {found.map(t => { const r = latestPublished(t); return (
            <li key={t.id}><Link to={`/t/${t.id}`}>
              <div><b>{t.name}</b><span className="muted small">{t.city} · RERA {t.rera} · {quarterLabel(r.quarter)}</span></div>
              <div className="res-g"><span className="small muted">Promised</span><G g={worstPromised(t)} ghost /><span className="small muted">Measured</span><G g={r.overall} /><Icon.chev /></div>
            </Link></li>) })}
          {!found.length && <li className="empty">No township matches “{q}”. Try a city or a RERA number.</li>}
        </ul>
        <p className="note">These three townships are sample data made up for this demonstration.</p>
      </section>

      <section className="forest">
        <svg className="treeline" viewBox="0 0 1200 90" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <g fill="var(--forest)"><circle cx="-10" cy="62" r="22" /><circle cx="17.73338595596433" cy="54" r="30" /><circle cx="45.73111239115818" cy="47" r="30" /><circle cx="77.07174865201624" cy="68" r="18" /><circle cx="98.10186872558955" cy="49" r="26" /><circle cx="132.25120055290512" cy="58" r="26" /><circle cx="167.70838376146992" cy="49" r="26" /><circle cx="193.62304679572003" cy="57" r="26" /><circle cx="228.29822828675697" cy="60" r="26" /><circle cx="259.5743027751154" cy="48" r="30" /><circle cx="289.2411553887272" cy="52" r="30" /><circle cx="330.40982224336824" cy="35" r="34" /><circle cx="361.13241492688314" cy="52" r="26" /><circle cx="396.0025390453074" cy="49" r="34" /><circle cx="433.80596737469705" cy="55" r="26" /><circle cx="459.30313525427795" cy="57" r="26" /><circle cx="493.06921628764263" cy="70" r="18" /><circle cx="514.9063729975018" cy="53" r="26" /><circle cx="546.7303480786932" cy="59" r="26" /><circle cx="578.8894726225274" cy="66" r="18" /><circle cx="596.9135081680789" cy="52" r="30" /><circle cx="629.2509694871892" cy="46" r="34" /><circle cx="669.3459622081068" cy="60" r="26" /><circle cx="693.5468953546291" cy="62" r="22" /><circle cx="719.751100466563" cy="64" r="22" /><circle cx="749.8314887395111" cy="54" r="26" /><circle cx="773.7880341806773" cy="61" r="18" /><circle cx="798.5806725657584" cy="61" r="26" /><circle cx="825.7376266484694" cy="56" r="22" /><circle cx="850.052331140227" cy="39" r="34" /><circle cx="881.9741880337365" cy="49" r="34" /><circle cx="920.1246061049164" cy="62" r="22" /><circle cx="946.5115124380347" cy="61" r="22" /><circle cx="966.41487356777" cy="65" r="18" /><circle cx="985.9015909904767" cy="46" r="26" /><circle cx="1016.7305158062978" cy="39" r="30" /><circle cx="1050.089803595374" cy="64" r="22" /><circle cx="1070.5741046782232" cy="58" r="22" /><circle cx="1101.0509115650605" cy="52" r="34" /><circle cx="1139.99226103199" cy="62" r="22" /><circle cx="1160.183574512911" cy="47" r="34" /><circle cx="1207.7309723407036" cy="59" r="22" /><rect x="0" y="60" width="1200" height="30" /></g>
        </svg>
        <div className="wrap forest-in">
          <h2 className="h2">Start with one quarter of bills</h2>
          <p className="lead">A housing society can upload last quarter's bills today and see its first provisional grade, the faults behind it and what each fault costs in rupees.</p>
          <Link to="/app" className="btn btn-lime">Open the committee app</Link>
          <footer className="foot"><Logo light /><span>Made by Team Pramaan for MFSS SUSTAIN-AI 2026, IIT Indore. Townships shown are sample data.</span></footer>
        </div>
      </section>
    </div>
  )
}

function worstPromised(t: { promised: Record<string, 'A' | 'B' | 'C' | 'D' | 'E'> }) {
  return Object.values(t.promised).sort().reverse()[0]
}
