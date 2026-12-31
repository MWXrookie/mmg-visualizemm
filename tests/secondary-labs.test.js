import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  LAB_DEFINITIONS,
  LAB_IDS,
  PARETO_BASE_PLANS,
  dominatesPlan,
  computeParetoFrontier,
  evaluateParetoState,
  evaluateSimpsonState,
  evaluateWaveState,
  evaluateLogisticState,
  classifyLogisticRegime,
} from '../web/src/secondary/labs/labsMath.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'

describe('中学原理微实验室 · 路由与纯数学引擎', () => {
  it('路由正确解析 #/secondary/labs 及三个微实验子地址', () => {
    assert.deepEqual(parseSecondaryHash('#/secondary/labs'), { kind: 'labs', labId: null })
    for (const id of LAB_IDS) {
      assert.deepEqual(parseSecondaryHash('#/secondary/labs/' + id), { kind: 'labs', labId: id })
    }
    assert.deepEqual(parseSecondaryHash('#/secondary/labs/non-existent'), { kind: 'labs', labId: null, unknown: true })
  })

  it('帕累托前沿支配计算严格自洽：前沿点彼此互不支配，被支配点均存在严格支配者', () => {
    const { frontier, dominated } = computeParetoFrontier(PARETO_BASE_PLANS)
    assert.ok(frontier.length >= 5)
    assert.ok(dominated.length >= 3)

    // 前沿点按成本升序排列时，覆盖人数必须严格递增
    for (let i = 1; i < frontier.length; i++) {
      assert.ok(frontier[i].cost > frontier[i - 1].cost)
      assert.ok(frontier[i].coverage > frontier[i - 1].coverage)
    }

    // 前沿内两两互不支配
    for (const a of frontier) {
      for (const b of frontier) {
        if (a.id !== b.id) assert.equal(dominatesPlan(a, b), false)
      }
    }

    // 被支配点确实至少被一个前沿点支配
    for (const d of dominated) {
      assert.ok(d.dominatedBy.length >= 1)
      assert.ok(frontier.some((f) => dominatesPlan(f, d)))
    }

    // 偏科配置会被既有前沿支配
    const domState = evaluateParetoState({ waterStations: 2, shadeTents: 10, volunteerTeams: 8 })
    assert.equal(domState.onFrontier, false)
    assert.ok(domState.dominatedBy.length >= 1)

    // 强覆盖配置位于前沿
    const frontState = evaluateParetoState({ waterStations: 11, shadeTents: 8, volunteerTeams: 5 })
    assert.equal(frontState.onFrontier, true)
  })

  it('辛普森悖论引擎满足加权平均恒等式，并准确识别反转与消解', () => {
    // 默认参数：基础班 B>A (+8pp)，进阶班 B>A (+6pp)，合并总计 A>B
    const paradox = evaluateSimpsonState()
    assert.equal(paradox.isParadox, true)
    assert.equal(paradox.paradoxDirection, 'B-in-groups-A-overall')
    assert.ok(paradox.diffs.base > 0 && paradox.diffs.adv > 0 && paradox.diffs.combined < 0)

    // 精确验证加权平均恒等式
    const exactA = paradox.shares.wA1 * paradox.rates.baseA + paradox.shares.wA2 * paradox.rates.advA
    const exactB = paradox.shares.wB1 * paradox.rates.baseB + paradox.shares.wB2 * paradox.rates.advB
    assert.ok(Math.abs(paradox.rates.combinedAExact - exactA) < 1e-12)
    assert.ok(Math.abs(paradox.rates.combinedBExact - exactB) < 1e-12)
    assert.equal(paradox.counts.nA1 + paradox.counts.nA2, 200)
    assert.equal(paradox.counts.nB1 + paradox.counts.nB2, 200)

    // 均衡抽样时悖论消解
    const balanced = evaluateSimpsonState({ shareA2: 50, shareB2: 50 })
    assert.equal(balanced.isParadox, false)
    assert.equal(balanced.paradoxDirection, 'none')
    assert.ok(balanced.diffs.combined > 0)

    // 反向反转：组内 A 高，合并 B 高
    const rev = evaluateSimpsonState({ shareA2: 18, shareB2: 82, rateBaseA: 52, rateBaseB: 44, rateAdvA: 91, rateAdvB: 85 })
    assert.equal(rev.isParadox, true)
    assert.equal(rev.paradoxDirection, 'A-in-groups-B-overall')
  })

  it('双波相位叠加满足相长与相消干涉界限', () => {
    const constructive = evaluateWaveState({ amp1: 1.1, period1: 12, amp2: 0.9, period2: 12, phaseDeg: 0 })
    const destructive = evaluateWaveState({ amp1: 1.1, period1: 12, amp2: 0.9, period2: 12, phaseDeg: 180 })
    assert.ok(Math.abs(constructive.summary.peakAmp - 2.0) < 0.05)
    assert.ok(Math.abs(destructive.summary.peakAmp - 0.2) < 0.05)
    assert.equal(constructive.summary.samePeriod, true)

    const beat = evaluateWaveState({ amp1: 1.2, period1: 12, amp2: 0.9, period2: 12.4, phaseDeg: 45 })
    assert.equal(beat.summary.samePeriod, false)
    assert.equal(beat.points.length, 241)
  })

  it('容量受限 Logistic 增长严格确定性，能区分 S 型饱和、阻尼振荡、周期 2 分叉与非周期波动', () => {
    const sCurve = evaluateLogisticState({ r: 0.55, K: 800, n0: 60, steps: 30 })
    assert.equal(sCurve.regime.code, 'monotonic')
    assert.ok(Math.abs(sCurve.summary.finalValue - 800) < 5)
    assert.ok(sCurve.summary.tailSwing < 5)

    const period2 = evaluateLogisticState({ r: 2.25, K: 800, n0: 60, steps: 36 })
    assert.equal(period2.regime.code, 'period-2')
    assert.ok(period2.summary.tailSwing > 100)

    const chaotic = evaluateLogisticState({ r: 2.75, K: 800, n0: 60, steps: 36 })
    assert.equal(chaotic.regime.code, 'chaotic')
    assert.ok(chaotic.bifurcationDots.length > 50)
    assert.equal(classifyLogisticRegime(1.5).code, 'damped')

    // 确定性重复调用结果完全一致
    const repeat = evaluateLogisticState({ r: 2.25, K: 800, n0: 60, steps: 36 })
    assert.deepEqual(period2.series, repeat.series)
  })

  it('严守总纲红线：微实验室源码中零「猜一猜」与「猜测」措辞', () => {
    const files = [
      'web/src/secondary/labs/labsMath.js',
      'web/src/secondary/labs/MicroLabs.jsx',
    ]
    for (const rel of files) {
      const content = readFileSync(path.resolve(rel), 'utf8')
      assert.equal(content.includes('猜一猜'), false, rel + ' 不得包含「猜一猜」')
      assert.equal(content.includes('猜测'), false, rel + ' 不得包含「猜测」')
    }
    assert.equal(LAB_DEFINITIONS.length, 3)
  })
})
