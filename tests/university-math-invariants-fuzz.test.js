/**
 * 大学 13 个深度建模实验室 · 确定性数学不变量与边界模糊测试门禁
 * （借鉴 Mafs / PhET Aqua Property-Based & Fuzz Testing 工程实践）
 *
 * 目标：无需真人验收，通过数学定理不变量 + 数百组边界/随机种子压力测试，
 * 自动拦截 NaN、Infinity、除零、概率不守恒、单调性破坏与解可行性违约。
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  createSeededRng,
  computeBayesUpdate,
  computeBayesSequence,
  computeNaturalFrequencies,
  computeRegularizationPoint,
  normalizeMatrix,
  simulateMarkov,
  computeSteadyState,
} from '../web/src/university/extraLabsMath.js'

import {
  KMEANS_DATASETS,
  runKMeansTrace,
  DP_PRESETS,
  solveKnapsackDP,
  solveKnapsackGreedy,
  SP_NODES,
  SP_PRESETS,
  runDijkstraTrace,
  runBellmanFordCheck,
} from '../web/src/university/batch2LabsMath.js'

import {
  MC_SCENARIOS,
  runMonteCarloTrial,
  computeMMcSteadyState,
  simulateQueueEvents,
  PCA_DATASETS,
  preparePcaData,
  computePca2D,
  evaluateProjectionAngle,
} from '../web/src/university/batch3LabsMath.js'

import {
  IP_PRESETS,
  buildIpConstraints,
  isPointFeasible2D,
  solveBranchAndBound2D,
  SIR_PRESETS,
  solveSirEuler,
  solveSirRK4,
  DES_PRESETS,
  simulateTandemEvents,
  TREE_DATASETS,
  generateTreeDataset,
  computeImpurity,
  trainDecisionTree2D,
  evaluateTreeAccuracy,
} from '../web/src/university/batch4LabsMath.js'

function assertAllFinite(obj, label) {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${label} 出现非有限数值: ${obj}`)
    return
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertAllFinite(v, `${label}[${i}]`))
    return
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (v === null || v === undefined || typeof v === 'string' || typeof v === 'boolean') continue
      assertAllFinite(v, `${label}.${k}`)
    }
  }
}

describe('大学 13 个深度建模实验室 · 数学不变量与边界模糊测试', () => {
  it('贝叶斯更新：100 组边界/随机参数后验 ∈ [0,1]、似然方向正确且自然频数严格守恒', () => {
    const rng = createSeededRng(202701)
    const cases = [
      [0.0001, 0.999, 0.0001],
      [0.9999, 0.5, 0.5],
      [0.01, 0.99, 0.05],
      [0.5, 0.01, 0.99],
    ]
    for (let i = 0; i < 96; i++) {
      cases.push([
        0.001 + rng() * 0.998,
        0.01 + rng() * 0.989,
        0.001 + rng() * 0.989,
      ])
    }
    for (const [prior, tpr, fpr] of cases) {
      const u = computeBayesUpdate(prior, tpr, fpr)
      assert.ok(Number.isFinite(u.posteriorPos) && u.posteriorPos >= 0 && u.posteriorPos <= 1)
      assert.ok(Number.isFinite(u.posteriorNeg) && u.posteriorNeg >= 0 && u.posteriorNeg <= 1)
      if (tpr > fpr + 1e-6 && prior > 0 && prior < 1) {
        assert.ok(u.posteriorPos >= prior - 1e-9, 'TPR > FPR 时阳性证据不应拉低后验')
        assert.ok(u.posteriorNeg <= prior + 1e-9, 'TPR > FPR 时阴性证据不应拉高后验')
      }
      const seq = computeBayesSequence(prior, tpr, fpr, 4)
      assert.ok(Array.isArray(seq.positiveChain) && seq.positiveChain.length >= 4)
      const nf = computeNaturalFrequencies(prior, tpr, fpr, 1000)
      assert.ok(Math.abs(nf.tp + nf.fn + nf.fp + nf.tn - 1000) < 1e-9, '自然频数四格之和必须等于 1000')
      assert.ok(nf.tp >= 0 && nf.fn >= 0 && nf.fp >= 0 && nf.tn >= 0)
    }
  })

  it('正则化路径：岭回归 L2 范数随 λ 单调不增，λ = 0 严格退化为 OLS，全区间无 NaN', () => {
    const rhos = [-0.9, -0.5, 0, 0.5, 0.85, 0.95]
    const lambdas = [0, 0.1, 0.5, 1.5, 4, 10, 25]
    for (const rho of rhos) {
      let prevRidgeNorm = Infinity
      for (const lambda of lambdas) {
        const pt = computeRegularizationPoint(lambda, rho, 1.0)
        assertAllFinite({ ols: pt.ols, l2: pt.l2, l1: pt.l1 }, `reg(rho=${rho},λ=${lambda})`)
        const ridgeNorm = Math.hypot(pt.l2[0], pt.l2[1])
        assert.ok(
          ridgeNorm <= prevRidgeNorm + 1e-6,
          `岭回归系数范数应在 λ 增大时单调不增 (rho=${rho}, λ=${lambda}: ${ridgeNorm} > ${prevRidgeNorm})`,
        )
        prevRidgeNorm = ridgeNorm
        if (lambda === 0) {
          assert.ok(Math.abs(pt.l2[0] - pt.ols[0]) < 1e-6 && Math.abs(pt.l2[1] - pt.ols[1]) < 1e-6)
          assert.ok(Math.abs(pt.l1[0] - pt.ols[0]) < 1e-4 && Math.abs(pt.l1[1] - pt.ols[1]) < 1e-4)
        }
      }
    }
  })

  it('马尔可夫链：随机矩阵规范化每行和为 1，每步分布守恒，遍历链稳态满足 πP = π', () => {
    const rng = createSeededRng(202702)
    const deg = normalizeMatrix([[0, 0, 0], [1, 0, 0], [0.2, 0.3, 0.5]])
    for (const row of deg) {
      assert.ok(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-6)
    }

    for (let t = 0; t < 40; t++) {
      const raw = Array.from({ length: 3 }, () => [0.05 + rng(), 0.05 + rng(), 0.05 + rng()])
      const P = normalizeMatrix(raw)
      const sim = simulateMarkov([0.6, 0.3, 0.1], P, 20)
      for (const dist of sim) {
        const vec = Array.isArray(dist) ? dist : dist.dist || dist.pi
        if (Array.isArray(vec)) {
          assert.ok(Math.abs(vec.reduce((a, b) => a + b, 0) - 1) < 1e-5)
          for (const p of vec) assert.ok(p >= -1e-9 && p <= 1 + 1e-9)
        }
      }
      const steady = computeSteadyState(P, 500, 1e-7)
      const pi = steady.stationary || steady.pi || steady.distribution
      if (steady.converged && Array.isArray(pi)) {
        const next = [0, 0, 0]
        for (let j = 0; j < 3; j++) {
          for (let i = 0; i < 3; i++) next[j] += pi[i] * P[i][j]
        }
        const l1 = next.reduce((acc, v, i) => acc + Math.abs(v - pi[i]), 0)
        assert.ok(l1 < 1e-3, `稳态分布应满足 ||πP - π||₁ < 1e-3，实得 ${l1}`)
      }
    }
  })

  it('K-Means 聚类：全部数据集 × 多 k/种子无 NaN，且 Lloyd 迭代 SSE 单调不增', () => {
    for (const [dsKey, ds] of Object.entries(KMEANS_DATASETS)) {
      for (const k of [2, 3, 4]) {
        const trace = runKMeansTrace({ points: ds.points, k, initMethod: 'kmeans++', seed: 17 + k })
        assert.equal(trace.valid, true, `${dsKey} k=${k} 应有效`)
        assert.ok(Array.isArray(trace.steps) && trace.steps.length >= 1)
        assert.ok(Number.isFinite(trace.finalSSE) && trace.finalSSE >= -1e-9)
        let prevSse = Infinity
        for (const step of trace.steps) {
          if (typeof step.sse === 'number') {
            assert.ok(Number.isFinite(step.sse) && step.sse >= -1e-9)
            if (step.phase === 'update' || step.phase === 'converged') {
              assert.ok(step.sse <= prevSse + 1e-3, `Lloyd 迭代 SSE 不应上升: ${step.sse} > ${prevSse}`)
              prevSse = step.sse
            }
          }
        }
      }
    }
  })

  it('动态规划 0-1 背包 vs 贪心：50 组随机实例 DP 严格满足容量约束且总价值 ≥ 任意贪心策略', () => {
    const rng = createSeededRng(202703)
    for (const preset of Object.values(DP_PRESETS)) {
      const dp = solveKnapsackDP(preset.items, preset.capacity)
      for (const strat of ['ratio', 'value', 'weight']) {
        const gr = solveKnapsackGreedy(preset.items, preset.capacity, strat)
        assert.ok(dp.totalValue >= gr.totalValue - 1e-9, `DP (${dp.totalValue}) 应不劣于 ${strat} 贪心 (${gr.totalValue})`)
        assert.ok(dp.totalWeight <= preset.capacity)
        assert.ok(gr.totalWeight <= preset.capacity)
      }
    }
    for (let t = 0; t < 50; t++) {
      const count = 3 + Math.floor(rng() * 6)
      const cap = 4 + Math.floor(rng() * 18)
      const items = Array.from({ length: count }, (_, i) => ({
        id: `I${i + 1}`,
        name: `项${i + 1}`,
        weight: 1 + Math.floor(rng() * 8),
        value: 1 + Math.floor(rng() * 20),
      }))
      const dp = solveKnapsackDP(items, cap)
      assert.ok(dp.totalWeight <= cap)
      for (const strat of ['ratio', 'value', 'weight']) {
        const gr = solveKnapsackGreedy(items, cap, strat)
        assert.ok(gr.totalWeight <= cap)
        assert.ok(dp.totalValue >= gr.totalValue, `随机实例 #${t}: DP=${dp.totalValue} < Greedy(${strat})=${gr.totalValue}`)
      }
    }
  })

  it('最短路 Dijkstra vs Bellman-Ford：非负权图严格一致并满足三角不等式', () => {
    for (const preset of Object.values(SP_PRESETS)) {
      const hasNeg = preset.edges.some((e) => e.weight < 0)
      const dj = runDijkstraTrace(SP_NODES, preset.edges, 'S', 'T')
      const bf = runBellmanFordCheck(SP_NODES, preset.edges, 'S', 'T')
      if (!hasNeg) {
        assert.equal(dj.targetDist, bf.targetDist, `非负权图 ${preset.id} Dijkstra 与 Bellman-Ford 必须完全一致`)
        for (const e of preset.edges) {
          const du = bf.dist[e.from]
          const dv = bf.dist[e.to]
          if (Number.isFinite(du) && Number.isFinite(dv)) {
            assert.ok(dv <= du + e.weight + 1e-9, `违背三角不等式: ${e.from}->${e.to}`)
          }
        }
      }
    }
  })

  it('蒙特卡洛、排队论 M/M/c 与 2D PCA：数学守恒律（Little 定律、方差解释率之和=1、过载安全）', () => {
    for (const sc of MC_SCENARIOS) {
      const a = runMonteCarloTrial(sc.id, 600, 123)
      const b = runMonteCarloTrial(sc.id, 600, 123)
      assert.equal(a.estimate, b.estimate, `${sc.id} 同种子必须比特级可复现`)
      assert.ok(Number.isFinite(a.estimate))
    }

    const rng = createSeededRng(202704)
    for (let i = 0; i < 40; i++) {
      const c = 1 + (i % 4)
      const mu = 2 + rng() * 20
      const rhoTarget = i < 30 ? 0.1 + rng() * 0.85 : 1.0 + rng() * 0.5
      const lambda = rhoTarget * c * mu
      const st = computeMMcSteadyState(lambda, mu, c)
      if (rhoTarget < 0.999) {
        assert.equal(st.stable, true)
        assert.ok(Math.abs(st.L - lambda * st.W) < 1e-3, '违背 Little 定律 L = λW')
        assert.ok(Math.abs(st.Lq - lambda * st.Wq) < 1e-3, '违背 Little 定律 Lq = λWq')
        assert.ok(Math.abs(st.W - (st.Wq + 1 / mu)) < 1e-3, '违背 W = Wq + 1/μ')
      } else {
        assert.equal(st.stable, false, `ρ=${rhoTarget} ≥ 1 必须安全标示不稳定`)
      }
    }
    const qSim = simulateQueueEvents(12, 20, 1, 15, 77)
    assert.ok(Number.isFinite(qSim.meanWait) && qSim.meanWait >= 0)

    for (const ds of PCA_DATASETS) {
      for (const standardize of [false, true]) {
        const prepared = preparePcaData(ds.id, standardize)
        const pca = computePca2D(prepared.points)
        assert.ok(pca.lambda1 >= pca.lambda2 - 1e-9 && pca.lambda2 >= -1e-9)
        assert.ok(Math.abs(pca.evr1 + pca.evr2 - 1) < 1e-9, 'PCA 解释率之和必须为 1')
        const atPc1 = evaluateProjectionAngle(prepared.points, pca.pc1AngleDeg)
        assert.ok(Math.abs(atPc1.projectedVariance - pca.lambda1) < 1e-6, '沿主轴投影方差应等于第一特征值')
        assert.ok(Math.abs(atPc1.reconstructionMse - pca.lambda2) < 1e-6, '沿主轴重构均方误差应等于第二特征值')
      }
    }
  })

  it('Batch 4（整数规划分支定界 / SIR 欧拉与 RK4 / 串联 DES / 2D 决策树）：定理守恒与极端步长安全', () => {
    for (const preset of IP_PRESETS) {
      const bnb = solveBranchAndBound2D(preset, 60)
      const constraints = buildIpConstraints(preset)
      assert.ok(bnb.incumbent, `IP 预设 ${preset.id} 必须求得整数最优解 incumbent`)
      assert.ok(Number.isInteger(bnb.incumbent.x1) && Number.isInteger(bnb.incumbent.x2))
      assert.ok(isPointFeasible2D(bnb.incumbent.x1, bnb.incumbent.x2, constraints))
      if (bnb.rootLp?.feasible && Number.isFinite(bnb.rootLp.obj)) {
        assert.ok(bnb.incumbent.obj <= bnb.rootLp.obj + 1e-5, '整数最优目标不得超过 LP 松弛上界')
      }
    }

    for (const preset of SIR_PRESETS) {
      const rk4 = solveSirRK4({ ...preset, dt: 0.25 })
      assert.ok(Number.isFinite(rk4.maxConservationErr) && rk4.maxConservationErr < 0.5, 'RK4 必须保持总人口守恒 S+I+R=N')
      for (const pt of rk4.points) {
        assert.ok(Number.isFinite(pt.S) && Number.isFinite(pt.I) && Number.isFinite(pt.R))
        assert.ok(Math.abs(pt.S + pt.I + pt.R - preset.N) < 0.5, 'RK4 每一步必须保持总人口守恒 S+I+R=N')
      }
      const extremeEuler = solveSirEuler({ ...preset, dt: 5.0 })
      for (const pt of extremeEuler.points) {
        assert.ok(Number.isFinite(pt.S) && Number.isFinite(pt.I) && Number.isFinite(pt.R))
      }
    }

    for (const preset of DES_PRESETS) {
      const res = simulateTandemEvents({ ...preset, seed: 42 })
      assert.equal(res.conservationOk, true, `DES ${preset.id} 必须满足守恒 arrived = completed + inSystemEnd`)
      assert.ok(Number.isFinite(res.avgTotalWaitMin) && res.avgTotalWaitMin >= 0)
    }

    assert.equal(computeImpurity([{ y: 1 }, { y: 1 }], 'gini'), 0)
    assert.equal(computeImpurity([{ y: 0 }, { y: 0 }], 'entropy'), 0)
    assert.ok(Math.abs(computeImpurity([{ y: 0 }, { y: 1 }], 'gini') - 0.5) < 1e-12)
    assert.ok(Math.abs(computeImpurity([{ y: 0 }, { y: 1 }], 'entropy') - 1.0) < 1e-12)
    for (const dsMeta of TREE_DATASETS) {
      const ds = generateTreeDataset(dsMeta.id, 2026)
      for (const maxDepth of [1, 2, 4]) {
        const tree = trainDecisionTree2D(ds.train, { maxDepth, minSamplesLeaf: 2, criterion: 'gini' })
        const trainAcc = evaluateTreeAccuracy(tree, ds.train)
        const valAcc = evaluateTreeAccuracy(tree, ds.val)
        assert.ok(trainAcc >= 0 && trainAcc <= 1 && valAcc >= 0 && valAcc <= 1)
      }
    }
  })
})
