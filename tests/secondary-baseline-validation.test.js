import test from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CASES, initialParams } from '../web/src/secondary/workbench/cases.js'
import { draftKey, emptyDraft, loadCaseDraft, normalizeDraft } from '../web/src/secondary/workbench/draft.js'
import { PORTFOLIO_SCHEMA, PORTFOLIO_VERSION, validatePortfolioPayload } from '../web/src/secondary/portfolio/portfolioData.js'
import { MAX_AXIS_TICKS, axisTicks } from '../web/src/secondary/workbench/axisTicks.js'

test('valid baseline values at both control boundaries are preserved', () => {
  for (const c of SECONDARY_CASES) {
    for (const baseline of [
      initialParams(c),
      Object.fromEntries(c.controls.map((x) => [x.id, x.min])),
      Object.fromEntries(c.controls.map((x) => [x.id, x.max])),
    ]) {
      const d = normalizeDraft(c, { ...emptyDraft(c), baseline })
      assert.deepEqual(d.baseline, { ...initialParams(c), ...baseline })
    }
  }
})

test('out-of-range stored and imported baseline values are discarded while text remains', () => {
  for (const c of SECONDARY_CASES) {
    for (const control of c.controls) {
      for (const value of [control.min - 1, control.max + 1]) {
        const raw = { ...emptyDraft(c), problem: '示例题目', baseline: { ...initialParams(c), [control.id]: value } }
        const imported = validatePortfolioPayload({
          schema: PORTFOLIO_SCHEMA,
          version: PORTFOLIO_VERSION,
          cases: { [c.id]: raw },
        })
        assert.equal(imported.ok, true)
        const d = imported.data.cases[c.id]
        assert.equal(d.baseline, null)
        assert.equal(d.problem, '示例题目')
        const storage = { getItem: (key) => key === draftKey(c.id) ? JSON.stringify(raw) : null }
        assert.equal(loadCaseDraft(c, storage).baseline, null)
      }
    }
  }
})

test('chart axes preserve normal ticks and stay bounded for large ranges', () => {
  assert.deepEqual(axisTicks(1, 3.5, 0.5), [1, 1.5, 2, 2.5, 3, 3.5])
  assert.deepEqual(axisTicks(0, 100, 20), [0, 20, 40, 60, 80, 100])
  assert.deepEqual(axisTicks(-20, 100, 20), [-20, 0, 20, 40, 60, 80, 100])
  assert.deepEqual(axisTicks(0, 180, 30), [0, 30, 60, 90, 120, 150, 180])
  assert.deepEqual(axisTicks(0, 2500, 250), [0,250,500,750,1000,1250,1500,1750,2000,2250,2500])
  for (const [start, end, step] of [[0, 20000000, 0.5], [-5000, 5000, 20], [1e20, 2e20, 1], [-1e308, 1e308, 1]]) {
    const ticks = axisTicks(start, end, step)
    assert.ok(ticks.length > 1 && ticks.length <= MAX_AXIS_TICKS)
    assert.equal(ticks[0], start)
    assert.ok(ticks.every((v, i) => Number.isFinite(v) && v >= start && v <= end && (i === 0 || v > ticks[i - 1])))
    assert.ok(ticks.at(-1) >= start + (end - start) * 0.8 || end === 1e308)
  }
  assert.deepEqual(axisTicks(0, Infinity, 1), [])
  assert.deepEqual(axisTicks(0, 10, 0), [])
})
