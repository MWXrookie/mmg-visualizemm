/**
 * 中学微实验 & 开放工作台拟合引擎 · 确定性数学不变量与边界模糊测试门禁
 * （借鉴 Mafs / PhET Aqua Property-Based & Fuzz Testing 工程实践）
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  evaluateParetoState,
  dominatesPlan,
  evaluateSimpsonState,
  evaluateWaveState,
  evaluateLogisticState,
} from '../web/src/secondary/labs/labsMath.js'

import {
  createSeededRng,
  evaluateMonteCarloState,
  evaluateQueueingState,
  evaluateNetworkState,
} from '../web/src/secondary/labs/labsMathExtra.js'

import {
  MODEL_FAMILIES,
  evaluateModel,
  fitModelToTrainingRows,
  computeModelEvaluation,
  parseDelimitedData,
} from '../web/src/secondary/explorer/explorerMath.js'

describe('中学微实验 & 拟合引擎 · 数学不变量与边界模糊测试', () => {
  it('帕累托前沿：100 组随机配置前沿两两互不支配、被支配集均有支配者且零 NaN', () => {
    const rng = createSeededRng(202711)
    for (let i = 0; i < 100; i++) {
      const state = evaluateParetoState({
        waterStations: Math.floor(rng() * 16),
        shadeTents: Math.floor(rng() * 14),
        volunteerTeams: Math.floor(rng() * 12),
        budgetLimit: 1000 + Math.floor(rng() * 4000),
        minCoverage: 200 + Math.floor(rng() * 800),
      })
      assert.ok(Number.isFinite(state.custom.cost) && state.custom.cost > 0)
      assert.ok(Number.isFinite(state.custom.coverage) && state.custom.coverage > 0)
      const f = state.combinedFrontier
      for (let a = 0; a < f.length; a++) {
        for (let b = 0; b < f.length; b++) {
          if (a !== b) {
            assert.equal(dominatesPlan(f[a], f[b]), false, '帕累托前沿内不得出现支配关系')
          }
        }
      }
      for (const dom of state.baseDominated) {
        assert.ok(dom.dominatedBy.length >= 1, '被支配方案必须记录至少一个支配者')
      }
    }
  })

  it('辛普森悖论引擎：100 组随机占比与达标率，总达标率严格落在两组达标率闭区间内', () => {
    const rng = createSeededRng(202712)
    for (let i = 0; i < 100; i++) {
      const st = evaluateSimpsonState({
        shareA2: Math.floor(rng() * 100),
        shareB2: Math.floor(rng() * 100),
        rateBaseA: 10 + Math.floor(rng() * 75),
        rateBaseB: 10 + Math.floor(rng() * 75),
        rateAdvA: 25 + Math.floor(rng() * 73),
        rateAdvB: 25 + Math.floor(rng() * 73),
      })
      const loA = Math.min(st.rates.baseA, st.rates.advA)
      const hiA = Math.max(st.rates.baseA, st.rates.advA)
      const loB = Math.min(st.rates.baseB, st.rates.advB)
      const hiB = Math.max(st.rates.baseB, st.rates.advB)
      assert.ok(st.rates.combinedAExact >= loA - 1e-9 && st.rates.combinedAExact <= hiA + 1e-9)
      assert.ok(st.rates.combinedBExact >= loB - 1e-9 && st.rates.combinedBExact <= hiB + 1e-9)
      assert.equal(st.counts.nA1 + st.counts.nA2, st.counts.total)
      assert.equal(st.counts.nB1 + st.counts.nB2, st.counts.total)
    }
  })

  it('双波叠加与 Logistic 增长：合成波幅严格受包络上限约束，Logistic 全区间有界无 NaN', () => {
    const rng = createSeededRng(202713)
    for (let i = 0; i < 60; i++) {
      const w = evaluateWaveState({
        amp1: 0.2 + rng() * 2.0,
        period1: 3 + rng() * 16,
        amp2: 0.2 + rng() * 2.0,
        period2: 3 + rng() * 16,
        phaseDeg: Math.floor(rng() * 360),
      })
      assert.ok(w.summary.peakAmp <= w.summary.envelopeMax + 0.02, '合成波峰不得突破 A₁ + A₂ 包络上限')
      for (const pt of w.points) {
        assert.ok(Number.isFinite(pt.y1) && Number.isFinite(pt.y2) && Number.isFinite(pt.ySum))
      }

      const lg = evaluateLogisticState({
        r: 0.05 + rng() * 3.0,
        K: 150 + Math.floor(rng() * 1200),
        n0: 10 + Math.floor(rng() * 400),
        steps: 16 + Math.floor(rng() * 25),
      })
      for (const pt of lg.series) {
        assert.ok(Number.isFinite(pt.logistic) && pt.logistic >= 0)
        assert.ok(Number.isFinite(pt.exponential) && pt.exponential >= 0)
      }
    }
  })

  it('随机模拟（Monte Carlo）：样本量 4 倍放大时 95% 理论误差半宽精确减半，同种子比特级复现', () => {
    const s400 = evaluateMonteCarloState({ mode: 'pi', n: 400, seed: 2026 })
    const s1600 = evaluateMonteCarloState({ mode: 'pi', n: 1600, seed: 2026 })
    const s1600b = evaluateMonteCarloState({ mode: 'pi', n: 1600, seed: 2026 })
    assert.equal(s1600.primary.estimateExact, s1600b.primary.estimateExact)
    assert.ok(Number.isFinite(s400.ciHalfWidthExact) && s400.ciHalfWidthExact > 0)
    const ratio = s400.ciHalfWidthExact / s1600.ciHalfWidthExact
    assert.ok(Math.abs(ratio - 2.0) < 1e-9, `N 放大 4 倍时 1/√N 半宽比应精确等于 2，实得 ${ratio}`)

    // 额外确认排队与路网底层引擎边界安全
    const q = evaluateQueueingState({ lambda: 20, mu: 2, servers: 2 })
    assert.ok(Number.isFinite(q.rho))
    const net = evaluateNetworkState({ origin: 'gate', destination: 'depot', edgeStates: {} })
    assert.ok(net.shortest && Number.isFinite(net.shortest.totalTime))
  })

  it('中学拟合与留出检验引擎：对退化/极端/全同/负值小数据集零崩溃且满足 RMSE ≥ MAE ≥ 0', () => {
    const edgeDatasets = [
      [{ x: 1, y: 3, holdout: false }, { x: 2, y: 5, holdout: false }, { x: 3, y: 7, holdout: false }, { x: 4, y: 9, holdout: true }],
      [{ x: 1, y: 5, holdout: false }, { x: 2, y: 5, holdout: false }, { x: 3, y: 5, holdout: false }, { x: 4, y: 5, holdout: true }],
      [{ x: 2, y: 4, holdout: false }, { x: 2, y: 6, holdout: false }, { x: 5, y: 10, holdout: false }],
      [{ x: -3, y: -10, holdout: false }, { x: 0, y: 0, holdout: false }, { x: 3, y: 12, holdout: false }, { x: 6, y: 20, holdout: true }],
      [{ x: 0, y: 1, holdout: false }, { x: 10, y: 21, holdout: false }],
      [{ x: 1000, y: 50000, holdout: false }, { x: 2000, y: 80000, holdout: false }, { x: 3000, y: 110000, holdout: false }],
    ]

    const familyIds = MODEL_FAMILIES.map((m) => m.id)
    for (const rows of edgeDatasets) {
      const fittedParams = {}
      for (const fid of familyIds) {
        const res = fitModelToTrainingRows(fid, rows)
        assert.ok(res && typeof res === 'object', `${fid} 拟合返回非法对象`)
        if (res.ok && res.params) {
          for (const [k, v] of Object.entries(res.params)) {
            if (typeof v === 'number') {
              assert.ok(Number.isFinite(v), `${fid}.${k} 在极端数据集上产生非有限数: ${v}`)
            }
          }
          fittedParams[fid] = res.params
          for (const row of rows) {
            const pred = evaluateModel(fid, res.params, row.x)
            assert.ok(pred === null || Number.isFinite(pred), `${fid} 在 x=${row.x} 上预测出非法 NaN/Infinity: ${pred}`)
          }
        }
      }

      const activeIds = Object.keys(fittedParams)
      const evalRes = computeModelEvaluation(rows, activeIds, fittedParams)
      for (const fid of activeIds) {
        const m = evalRes.summary?.[fid]
        assert.ok(m, `${fid} 评估摘要缺失`)
        if (Number.isFinite(m.calibrationMad) && Number.isFinite(m.calibrationRmse)) {
          assert.ok(m.calibrationMad >= 0, `${fid} calibrationMad 不得为负`)
          assert.ok(m.calibrationRmse + 1e-6 >= m.calibrationMad, `${fid} 必须满足 Cauchy-Schwarz 不等式 RMSE ≥ MAE`)
        }
        if (Number.isFinite(m.holdoutMad) && Number.isFinite(m.holdoutRmse)) {
          assert.ok(m.holdoutMad >= 0)
          assert.ok(m.holdoutRmse + 1e-6 >= m.holdoutMad)
        }
      }
    }

    const dirtyCsv = parseDelimitedData('时间,温度\n0,85\nbad,row\n5,65\n10,NaN\n15,48\n')
    assert.ok(Array.isArray(dirtyCsv.rows) && dirtyCsv.rows.length === 3)
  })
})
