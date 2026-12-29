// Node 24: node --test tools/green.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import {registerHooks} from 'node:module'

// Resolve Vite's extensionless local TypeScript imports in Node 24.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('./') && !specifier.endsWith('.ts') && context.parentURL?.endsWith('.ts')) {
      return next(specifier + '.ts', context)
    }
    return next(specifier, context)
  }
})
const {greenGrade,greenHa,greenChange} = await import('../src/lib/green.ts')
hooks.deregister()

test('limits are inclusive and use percentage points', () => {
  for (const [change,grade] of [[0,'A'],[-0.1,'B'],[-2,'B'],[-2.1,'C'],[-5,'C'],[-5.1,'D'],[-10,'D'],[-10.1,'E']]) {
    assert.equal(greenGrade(change),grade)
  }
  const g = {areaHa:80, before:{coverPct:32.1}, after:{coverPct:30.1}}
  assert.equal(greenChange(g),-2)
  assert.equal(greenHa(g,{coverPct:25}),20)
})
