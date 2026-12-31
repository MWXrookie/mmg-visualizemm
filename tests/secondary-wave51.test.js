import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyTailHoldoutSplit,
  computeHoldoutSplitInfo,
  findDataset,
  fitModelToTrainingRows,
  getMaxTailHoldout,
} from '../web/src/secondary/explorer/explorerMath.js'
import { evaluateQueueingState } from '../web/src/secondary/labs/labsMathExtra.js'
import { CLASSROOM_DEMO_PACKS_BY_CASE } from '../web/src/secondary/compare/compareDemoPacks.js'
import { findSecondaryCase, newtonCooling, tideHeight } from '../web/src/secondary/workbench/cases.js'

test('Wave 5.1: exponential and power fits report excluded training points', () => {
  const rows = [
    { x: 0, y: 2 },
    { x: 1, y: 0 },
    { x: 2, y: 4 },
    { x: 3, y: 6 },
    { x: -1, y: -3 },
    { x: 0, y: -1, holdout: true },
  ]
  const exp = fitModelToTrainingRows('exponential', rows)
  // 仅统计调参区；x=0,y=2 在指数拟合中仍可使用。
  assert.equal(exp.ok, true)
  assert.equal(exp.usedCount, 3)
  assert.equal(exp.excludedCount, 2)

  const power = fitModelToTrainingRows('power', rows)
  assert.equal(power.ok, true)
  assert.equal(power.usedCount, 2)
  assert.equal(power.excludedCount, 3)

  const failed = fitModelToTrainingRows('power', rows.slice(0, 2))
  assert.equal(failed.ok, false)
  assert.equal(failed.usedCount, 0)
  assert.equal(failed.excludedCount, 2)

  const temperature = findDataset('temperature').rows
  const tempPower = fitModelToTrainingRows('power', temperature)
  assert.equal(tempPower.usedCount, 9)
  assert.equal(tempPower.excludedCount, 1)
  assert.equal(fitModelToTrainingRows('exponential', temperature).excludedCount, 0)
})

test('Wave 5.1: tail holdout preserves the minimum training points of selected models', () => {
  for (let n = 0; n <= 12; n++) {
    const rows = Array.from({ length: n }, (_, i) => ({ x: i + 1, y: 2 * i + 1, holdout: false }))
    for (const [models, minimum] of [
      [[], 2], ['linear', 2], ['exponential', 2], ['power', 2],
      ['quadratic', 3], ['piecewise', 4], [['quadratic', 'piecewise'], 4],
    ]) {
      const max = getMaxTailHoldout(rows, models)
      assert.equal(max, Math.max(0, Math.min(4, n - minimum)))
      const split = applyTailHoldoutSplit(rows, 4, models)
      const info = computeHoldoutSplitInfo(split, models)
      assert.equal(info.maxTailHoldout, max)
      assert.equal(info.holdoutCount, max)
      if (max > 0) assert.ok(info.trainingCount >= minimum)
    }
  }
})

test('Wave 5.1: critical queue distinguishes rho = 1 from overload', () => {
  const critical = evaluateQueueingState({ lambda: 7.5, mu: 2.5, c: 3 })
  assert.equal(critical.rho, 1)
  assert.equal(critical.stable, false)
  assert.match(critical.status.label, /长期无稳定平均队长，队列会随机起伏/)
  assert.doesNotMatch(critical.status.label, /持续积压|净积压/)

  const overload = evaluateQueueingState({ lambda: 8.2, mu: 2.5, c: 3 })
  assert.equal(overload.status.code, 'overload')
  assert.match(overload.status.label, /持续积压/)

  const stable = evaluateQueueingState({ lambda: 7.4, mu: 2.5, c: 3 })
  assert.equal(stable.stable, true)
  assert.doesNotMatch(stable.status.label, /持续积压/)
})

test('Wave 5.1: comparison demo commentary matches computed thresholds and residuals', () => {
  const get = (caseId, n) => CLASSROOM_DEMO_PACKS_BY_CASE[caseId][n - 1]
  const signed = (v, digits = 0) => {
    const value = Number(v.toFixed(digits))
    return value < 0 ? '−' + Math.abs(value) : (value > 0 ? '+' : '') + value
  }

  const tide = get('senior-tide', 1)
  assert.ok(tideHeight(tide.params, 19 + 59 / 60) > 2)
  assert.ok(tideHeight(tide.params, 20) < 2)
  assert.match(tide.conclusion, /约 20:00 后潮高低于 2.0 m/)

  const cool = get('senior-cooling', 1)
  assert.ok(newtonCooling(cool.params, 28.8) > 55 && newtonCooling(cool.params, 29) < 55)
  assert.ok(newtonCooling(cool.params, 43) > 45 && newtonCooling(cool.params, 43.4) < 45)
  assert.match(cool.conclusion, /约在 29–43 min/)

  for (const n of [1, 4]) {
    const pack = get('senior-growth', n)
    const rows = findSecondaryCase('senior-growth').compute(pack.params).rows.filter((r) => r.holdout)
    for (const row of rows) {
      assert.ok(pack.evidence.includes(signed(row.exponentialDiff)), pack.id + ': ' + row.exponentialDiff)
      if (n === 1) assert.ok(pack.evidence.includes(signed(row.linearDiff)))
    }
    assert.doesNotMatch(pack.evidence, /残差极小/)
  }
  for (const pack of CLASSROOM_DEMO_PACKS_BY_CASE['senior-cooling']) {
    assert.match(pack.evidence, /30、38、45 min/)
    assert.doesNotMatch(pack.evidence, /30–40 min|30、40 min/)
  }
})
