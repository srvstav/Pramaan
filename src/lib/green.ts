// Green cover: the sixth measure. It comes from satellite images rather than bills, so it is read once a
// year and graded on its own. It is not part of the weighted score until a year of readings has been checked.
import type { Grade } from './model'
import { GRADES } from './model'

export interface GreenReading {
  /** Date of the cloud-free Sentinel-2 image, YYYY-MM-DD. */
  date: string
  /** Share of the township's land whose pixels have NDVI of 0.4 or more, in %. */
  coverPct: number
}

export interface GreenCover {
  /** Area inside the township boundary, in hectares. */
  areaHa: number
  before: GreenReading
  after: GreenReading
}

export const GREEN = {
  name: 'Green cover',
  unit: 'change in % of land, same season a year apart',
  primary: 'Sentinel-2 satellite image of the township, 10 m pixels, counted as green where NDVI is 0.4 or more',
  check: 'A second cloud-free image from the same season a year earlier, so that the monsoon does not change the result',
  why: 'Trees and lawns cool the buildings and soak up rain. Cover that falls year on year shows that the gardens are being lost or left to dry.',
  /** Limits on the change in percentage points for A, B, C and D. Anything lower is E. */
  limits: [0, -2, -5, -10] as [number, number, number, number],
}

/** Sample readings for the four sample townships. These are illustrative figures, not processed images. */
export const GREEN_SAMPLE: Record<string, GreenCover> = {
  'narmada-greens': { areaHa: 14.2, before: { date: '2025-10-28', coverPct: 24.1 }, after: { date: '2026-10-23', coverPct: 22.8 } },
  'malwa-heights': { areaHa: 9.6, before: { date: '2025-10-28', coverPct: 18.5 }, after: { date: '2026-10-23', coverPct: 12.9 } },
  'shipra-vihar': { areaHa: 11.8, before: { date: '2025-10-28', coverPct: 21.0 }, after: { date: '2026-10-23', coverPct: 20.4 } },
  'rau-lake': { areaHa: 7.1, before: { date: '2025-10-28', coverPct: 31.0 }, after: { date: '2026-10-23', coverPct: 31.6 } },
}

export const greenOf = (id: string): GreenCover | undefined => GREEN_SAMPLE[id]
export const greenChange = (g: GreenCover) => Math.round((g.after.coverPct - g.before.coverPct) * 10) / 10

export function greenGrade(change: number): Grade {
  for (let i = 0; i < 4; i++) if (change >= GREEN.limits[i]) return GRADES[i]
  return 'E'
}

/** Green area in hectares for a reading. */
export const greenHa = (g: GreenCover, r: GreenReading) => (g.areaHa * r.coverPct) / 100

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const dateLabel = (d: string) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`
