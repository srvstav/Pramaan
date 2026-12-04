const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  for (const [mode, w, h] of [['township', 2800, 2340], ['tower', 1440, 1600]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } })
    p.on('console', m => console.log(mode, m.text())); p.on('pageerror', e => console.log(mode, 'ERR', e.message))
    await p.goto(`http://localhost:8765/scene.html?mode=${mode}&w=${w}&h=${h}`)
    await p.waitForFunction(() => window.done, null, { timeout: 120000 })
    const data = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))
    require('fs').writeFileSync(`/tmp/claude-0/render/${mode}.png`, Buffer.from(data.split(',')[1], 'base64'))
    console.log(mode, 'ok')
  }
  await b.close()
})()
