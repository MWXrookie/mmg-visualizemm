import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  LAB_DEFINITIONS,
  LAB_IDS,
  PARETO_BASE_PLANS,
  computeParetoMetrics,
  dominatesPlan,
  computeParetoFrontier,
  evaluateParetoState,
  evaluateSimpsonState,
  evaluateWaveState,
  evaluateLogisticState,
  classifyLogisticRegime,
  evaluateMonteCarloState,
  computeMMcMetrics,
  evaluateQueueingState,
  evaluateNetworkState,
  cycleEdgeState,
} from '../web/src/secondary/labs/labsMath.js'
import { STUDENT_LAB_IDS, parseSecondaryHash } from '../web/src/secondary/routes.js'

describe('中学原理微实验室 · 路由与纯数学引擎（区分课标内 3 项与高阶拓展）', () => {
  it('路由正确解析 #/secondary/labs 及微实验子地址，并标记超课标实验', () => {
    assert.deepEqual(parseSecondaryHash('#/secondary/labs'), { kind: 'labs', labId: null })
    assert.equal(LAB_IDS.length, 6)
    for (const id of LAB_IDS) {
      assert.deepEqual(parseSecondaryHash('#/secondary/labs/' + id), {
        kind: 'labs',
        labId: id,
        beyondCurriculum: !STUDENT_LAB_IDS.includes(id),
      })
    }
    assert.deepEqual(parseSecondaryHash('#/secondary/labs/non-existent'), { kind: 'labs', labId: null, unknown: true })
  })

  it('帕累托前沿支配计算严格自洽，且 10 个基准方案与滑块公式 100% 重合', () => {
    for (const plan of PARETO_BASE_PLANS) {
      const m = computeParetoMetrics(plan.waterStations, plan.shadeTents, plan.volunteerTeams)
      assert.equal(plan.cost, m.cost)
      assert.equal(plan.coverage, m.coverage)
    }

    const { frontier, dominated } = computeParetoFrontier(PARETO_BASE_PLANS)
    assert.ok(frontier.length >= 5)
    assert.ok(dominated.length >= 3)

    for (let i = 1; i < frontier.length; i++) {
      assert.ok(frontier[i].cost > frontier[i - 1].cost)
      assert.ok(frontier[i].coverage > frontier[i - 1].coverage)
    }

    for (const a of frontier) {
      for (const b of frontier) {
        if (a.id !== b.id) assert.equal(dominatesPlan(a, b), false)
      }
    }

    for (const d of dominated) {
      assert.ok(d.dominatedBy.length >= 1)
      assert.ok(frontier.some((f) => dominatesPlan(f, d)))
    }

    const domState = evaluateParetoState({ waterStations: 2, shadeTents: 10, volunteerTeams: 8 })
    assert.equal(domState.onFrontier, false)
    assert.ok(domState.dominatedBy.length >= 1)

    const frontState = evaluateParetoState({ waterStations: 11, shadeTents: 8, volunteerTeams: 5 })
    assert.equal(frontState.onFrontier, true)
  })

  it('辛普森悖论引擎满足加权平均恒等式，并准确识别反转与消解', () => {
    const paradox = evaluateSimpsonState()
    assert.equal(paradox.isParadox, true)
    assert.equal(paradox.paradoxDirection, 'B-in-groups-A-overall')
    assert.ok(paradox.diffs.base > 0 && paradox.diffs.adv > 0 && paradox.diffs.combined < 0)

    const exactA = paradox.shares.wA1 * paradox.rates.baseA + paradox.shares.wA2 * paradox.rates.advA
    const exactB = paradox.shares.wB1 * paradox.rates.baseB + paradox.shares.wB2 * paradox.rates.advB
    assert.ok(Math.abs(paradox.rates.combinedAExact - exactA) < 1e-12)
    assert.ok(Math.abs(paradox.rates.combinedBExact - exactB) < 1e-12)
    assert.equal(paradox.counts.nA1 + paradox.counts.nA2, 200)
    assert.equal(paradox.counts.nB1 + paradox.counts.nB2, 200)

    const balanced = evaluateSimpsonState({ shareA2: 50, shareB2: 50 })
    assert.equal(balanced.isParadox, false)
    assert.equal(balanced.paradoxDirection, 'none')
    assert.ok(balanced.diffs.combined > 0)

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

    const beat = evaluateWaveState({ amp1: 1.2, period1: 12, amp2: 0.9, period2: 13.5, phaseDeg: 45 })
    assert.equal(beat.summary.samePeriod, false)
    assert.equal(beat.points.length, 241)
  })

  it('容量受限 Logistic 增长严格确定性，采用精确倍周期分叉临界值', () => {
    const sCurve = evaluateLogisticState({ r: 0.55, K: 800, n0: 60, steps: 30 })
    assert.equal(sCurve.regime.code, 'monotonic')
    assert.ok(Math.abs(sCurve.summary.finalValue - 800) < 5)
    assert.ok(sCurve.summary.tailSwing < 5)

    assert.equal(classifyLogisticRegime(1.5).code, 'damped')
    assert.equal(classifyLogisticRegime(2.44).code, 'period-2')
    assert.equal(classifyLogisticRegime(2.45).code, 'multi-period')
    assert.equal(classifyLogisticRegime(2.57).code, 'chaotic')

    const period2 = evaluateLogisticState({ r: 2.25, K: 800, n0: 60, steps: 36 })
    assert.equal(period2.regime.code, 'period-2')
    assert.ok(period2.summary.tailSwing > 100)

    const repeat = evaluateLogisticState({ r: 2.25, K: 800, n0: 60, steps: 36 })
    assert.deepEqual(period2.series, repeat.series)
  })

  it('微实验 4（蒙特卡洛）：确定性种子完全可复现，理论误差半宽严格遵循 1/√N，点渲染上限 ≤800', () => {
    const s1 = evaluateMonteCarloState({ mode: 'pi', n: 400, seed: 2 })
    const s1Repeat = evaluateMonteCarloState({ mode: 'pi', n: 400, seed: 2 })
    assert.deepEqual(s1.primary.trace, s1Repeat.primary.trace)
    assert.equal(s1.primary.estimate, s1Repeat.primary.estimate)

    // 样本量 4 倍 -> 理论 95% 误差半宽严格减半
    const s4 = evaluateMonteCarloState({ mode: 'pi', n: 1600, seed: 2 })
    assert.ok(Math.abs(s1.ciHalfWidthExact / s4.ciHalfWidthExact - 2.0) < 1e-12)
    assert.ok(s4.primary.displayDots.length <= 800)
    assert.equal(s4.primary.n, 1600)

    // 大样本 N=4000 估算值贴近 π
    const bigPi = evaluateMonteCarloState({ mode: 'pi', n: 4000, seed: 1 })
    assert.ok(Math.abs(bigPi.primary.estimateExact - Math.PI) < 0.12)

    // 池塘模式解析真值与估算合理
    const pond = evaluateMonteCarloState({ mode: 'pond', n: 3000, seed: 1 })
    assert.ok(pond.trueValueExact > 3700 && pond.trueValueExact < 3900)
    assert.ok(Math.abs(pond.primary.estimateExact - pond.trueValueExact) < 300)
  })

  it('微实验 5（食堂排队论）：M/M/c Erlang-C 严格单调凸增，ρ≥1 准确判定过载失稳', () => {
    // M/M/1 闭式验证：Wq = ρ / (μ * (1 - ρ))
    const mm1 = computeMMcMetrics(2.0, 2.5, 1)
    assert.equal(mm1.stable, true)
    assert.ok(Math.abs(mm1.rho - 0.8) < 1e-12)
    assert.ok(Math.abs(mm1.wq - 0.8 / (2.5 * 0.2)) < 1e-12)

    // 曲棍球棒单调性：curve 中 Wq 随 ρ 严格递增
    const knee = evaluateQueueingState({ lambda: 6.6, mu: 2.5, c: 3 })
    assert.equal(knee.stable, true)
    assert.equal(knee.status.code, 'knee')
    for (let i = 1; i < knee.curve.length; i++) {
      assert.ok(knee.curve[i].wq >= knee.curve[i - 1].wq)
    }
    assert.ok(knee.curve[knee.curve.length - 1].wq > knee.curve[0].wq * 10 + 1)
    assert.ok(knee.kneeCompare.ratio >= 4.0)
    assert.equal(knee.timeline.length, 61)

    // 增开 1 窗显著降等待
    assert.ok(knee.plusOneWq < knee.wq * 0.3)

    // 过载失稳
    const overload = evaluateQueueingState({ lambda: 8.2, mu: 2.5, c: 3 })
    assert.equal(overload.stable, false)
    assert.equal(overload.status.code, 'overload')
    assert.equal(overload.wq, null)
    assert.ok(overload.driftPerMin > 0)
    assert.ok(overload.simSummary.endQueue > 10)
  })

  it('微实验 6（校园应急路网）：Dijkstra 最短路、拥堵重算、断路绕行与断联告警严格正确', () => {
    assert.equal(cycleEdgeState('normal'), 'congested')
    assert.equal(cycleEdgeState('congested'), 'blocked')
    assert.equal(cycleEdgeState('blocked'), 'normal')

    // 正常畅通：校门 -> 食堂(4) -> 医务室(3) -> 应急仓库(2) = 9 分钟
    const baseNet = evaluateNetworkState({ origin: 'gate', destination: 'depot', edgeStates: {} })
    assert.equal(baseNet.shortest.reachable, true)
    assert.equal(baseNet.shortest.totalTime, 9)
    assert.equal(baseNet.timeDelta, 0)
    assert.ok(baseNet.alternate && baseNet.alternate.totalTime >= 9)
    assert.ok(baseNet.bottleneck && baseNet.bottleneck.edgeId)

    // 封闭中心主干道 e2 与医务捷径 e11 -> 自动绕行且耗时增加
    const reroute = evaluateNetworkState({
      origin: 'gate',
      destination: 'depot',
      edgeStates: { e2: 'blocked', e11: 'blocked' },
    })
    assert.equal(reroute.shortest.reachable, true)
    assert.ok(reroute.shortest.totalTime > 9)
    assert.equal(reroute.timeDelta, reroute.shortest.totalTime - 9)
    assert.equal(reroute.shortest.edgeIds.includes('e2'), false)
    assert.equal(reroute.shortest.edgeIds.includes('e11'), false)

    // 封闭连向应急仓库的全部 2 条边（e13, e14）-> 触发全网断联
    const cut = evaluateNetworkState({
      origin: 'gate',
      destination: 'depot',
      edgeStates: { e13: 'blocked', e14: 'blocked' },
    })
    assert.equal(cut.shortest.reachable, false)
    assert.equal(cut.timeDelta, null)
    assert.equal(cut.blockedCount, 2)
  })

  it('严守总纲红线：微实验室全部源码中零「猜一猜」与「猜测」措辞', () => {
    const files = [
      'web/src/secondary/labs/labsMath.js',
      'web/src/secondary/labs/labsMathExtra.js',
      'web/src/secondary/labs/MicroLabs.jsx',
      'web/src/secondary/labs/ExtraMicroLabs.jsx',
    ]
    for (const rel of files) {
      const content = readFileSync(path.resolve(rel), 'utf8')
      assert.equal(content.includes('猜一猜'), false, rel + ' 不得包含「猜一猜」')
      assert.equal(content.includes('猜测'), false, rel + ' 不得包含「猜测」')
    }
    assert.equal(LAB_DEFINITIONS.length, 6)
  })
})
