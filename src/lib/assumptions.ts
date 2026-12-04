// Rates and assumptions behind every money figure, each with its source. Shown in the app's Learn more tab and on the website.
export const ASSUMPTIONS = [
  { k: 'Municipal water', v: '₹24.70 per kL', src: 'Indore domestic top slab with 30% sewerage charge. Source: billcalc, September 2026.' },
  { k: 'Tanker water', v: 'from invoices', src: 'No published Indore tanker price was found, so each township’s own invoices are used. The sample townships use ₹80 per kL.' },
  { k: 'Electricity', v: '₹7.24 per unit', src: 'MP domestic top slab, FY 2026-27, MPERC order of 26 March 2026. The common-area tariff category is still to be confirmed.' },
  { k: 'Solar output', v: '1,450 units per kW a year', src: 'Indore installers quote 1,400 to 1,600. Expected output is split by month, highest from March to May and lowest in the monsoon.' },
  { k: 'Grid emissions', v: '0.727 kg CO₂ per unit', src: 'Central Electricity Authority CO₂ baseline database, version 20.' },
  { k: 'Waste fee', v: '₹60–150 per home a month', src: 'Indore charges a flat fee, so composting more saves no money.' },
  { k: 'Pramaan fee', v: '₹300 per home a year + 20% of proven savings', src: 'Paid by the residents’ association. The share applies only to savings an inspection has confirmed, so a township with little waste pays mostly the base.' },
  { k: 'Saving estimate', v: '₹11.5 lakh a year', src: 'For 1,000 homes on Indore municipal water: 15% less water (₹7.3 lakh), 10% less common-area electricity (₹3.1 lakh) and 10% more solar output (₹1.05 lakh).' },
]
