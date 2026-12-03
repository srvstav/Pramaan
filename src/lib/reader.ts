// Reads figures from an uploaded bill. PDFs are read with Mozilla pdf.js; photos are read with Tesseract.js OCR.
// The result only pre-fills the form. The accounts person checks every figure before saving.

export type BillKind = 'water' | 'tanker' | 'stp' | 'power' | 'solar' | 'waste' | 'bank'

export async function extractText(file: File, onProgress?: (p: number) => void): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist')
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    pdfjs.GlobalWorkerOptions.workerSrc = worker
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    let text = ''
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const c = await page.getTextContent()
      text += c.items.map(it => ('str' in it ? it.str : '')).join(' ') + '\n'
      onProgress?.(i / doc.numPages)
    }
    return text
  }
  if (file.type.startsWith('image/')) {
    const { createWorker } = await import('tesseract.js')
    const w = await createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') onProgress?.(m.progress) } })
    const { data } = await w.recognize(file)
    await w.terminate()
    return data.text
  }
  return await file.text()
}

const num = (s: string) => Number(s.replace(/,/g, ''))
function near(text: string, words: string, unit = ''): number | undefined {
  const re = new RegExp(`(?:${words})[^\\d\\n]{0,40}([\\d,]+(?:\\.\\d+)?)\\s*${unit}`, 'i')
  const m = text.match(re)
  return m ? num(m[1]) : undefined
}
function withUnit(text: string, unit: string): number | undefined {
  const m = [...text.matchAll(new RegExp(`([\\d,]+(?:\\.\\d+)?)\\s*(?:${unit})\\b`, 'gi'))].map(x => num(x[1]))
  return m.length ? Math.max(...m) : undefined
}
function amount(text: string): number | undefined {
  const m = [...text.matchAll(/(?:total|amount|payable|net payable|grand total|paid|debit)[^\d\n]{0,30}(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/gi)].map(x => num(x[1]))
  return m.length ? Math.max(...m) : undefined
}

/** Returns whichever figures could be found. Missing figures stay empty for the person to type. */
export function parseBill(kind: BillKind, text: string): Record<string, number> {
  const out: Record<string, number | undefined> = {}
  switch (kind) {
    case 'water': out.kl = withUnit(text, 'kl|kilo ?litres?|kilolitres?|m3|cubic metres?') ?? near(text, 'consumption|quantity'); out.rs = amount(text); break
    case 'tanker': out.kl = withUnit(text, 'kl|kilo ?litres?|kilolitres?'); out.rs = amount(text); break
    case 'stp': out.kl = near(text, 'treated water (?:reused|supplied)|reused|recycled', '(?:kl)?') ?? withUnit(text, 'kl'); break
    case 'solar': out.kwh = near(text, 'generation|generated|solar|total yield|e-total|energy', '(?:kwh|units)?'); break
    case 'power': out.import = near(text, 'import|units consumed|consumption|energy consumed', '(?:kwh)?'); out.export = near(text, 'export|exported|solar export', '(?:kwh)?'); out.rs = amount(text); break
    case 'waste': out.t = withUnit(text, 't|tonnes?|tons?|mt'); out.rs = amount(text); break
    case 'bank': out.rs = amount(text); break
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && !Number.isNaN(v))) as Record<string, number>
}
