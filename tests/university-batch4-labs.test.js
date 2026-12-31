import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import {
  IP_PRESETS,
  solveBranchAndBound2D,
  SIR_PRESETS,
  compareSirSolvers,
  sweepSirStepSizes,
  DES_PRESETS,
  simulateTandemEvents,
  runTandemEnsemble,
  TREE_DATASETS,
  generateTreeDataset,
  computeImpurity,
  trainDecisionTree2D,
  evaluateTreeAccuracy,
  computeDepthComplexityCurve,
} from '../web/src/university/batch4LabsMath.js'

test('卡片目录完整性：4 张目标卡片均存在于 catalog.js 且 76 张目录未被破坏', () => {
  assert.equal(CARD_BY_ID.size, 76)
  for (const id of [
    'integer-programming',
    'differential-equation',
    'discrete-events',
    'decision-tree',
  ]) {
    assert.ok(CARD_BY_ID.has(id), '缺少卡片 ID: ' + id)
  }
})

test('Lab 1 整数规划：卡片同源案例与 LP 四舍五入不可行/次优反例', () => {
  assert.equal(IP_PRESETS.length, 4)

  // 卡片同源案例：max 3x+2y, 2x+y<=8, x+2y<=8 -> LP=(8/3,8/3), 四舍五入 (3,3) 违约, 整数最优 (3,2)=13
  const coreRes = solveBranchAndBound2D(IP_PRESETS[0])
  assert.equal(IP_PRESETS[0].id, 'card-core-rounding')
  assert.equal(coreRes.rootLp.feasible, true)
  assert.ok(Math.abs(coreRes.rootLp.x1 - 8 / 3) < 1e-6)
  assert.ok(Math.abs(coreRes.rootLp.x2 - 8 / 3) < 1e-6)
  assert.equal(coreRes.roundingAudit.nearest.feasible, false)
  assert.deepEqual(
    { x1: coreRes.incumbent.x1, x2: coreRes.incumbent.x2, obj: coreRes.incumbent.obj },
    { x1: 3, x2: 2, obj: 13 },
  )

  // 经典取整不可行反例（预设 2）：LP=(2.8,2.8) -> 四舍五入 (3,3) 违约，全局整数最优 (1,4) 目标 29
  const res1 = solveBranchAndBound2D(IP_PRESETS[1])
  assert.equal(res1.rootLp.feasible, true)
  assert.ok(Math.abs(res1.rootLp.x1 - 2.8) < 1e-6)
  assert.ok(Math.abs(res1.rootLp.x2 - 2.8) < 1e-6)
  assert.equal(res1.roundingAudit.nearest.feasible, false)
  assert.equal(res1.roundingAudit.trapType, 'infeasible-nearest')
  assert.equal(res1.roundingAudit.bestCornerMissesOpt, true)
  assert.deepEqual(
    { x1: res1.incumbent.x1, x2: res1.incumbent.x2, obj: res1.incumbent.obj },
    { x1: 1, x2: 4, obj: 29 },
  )
  assert.ok(res1.prunedCount >= 1)

  // 与穷举全部可行整数格点对比，确认分支定界对所有预设均求得精确全局最优
  for (const preset of IP_PRESETS) {
    const res = solveBranchAndBound2D(preset)
    const feasibleLattice = res.lattice.filter((pt) => pt.feasible)
    const bruteMax = Math.max(...feasibleLattice.map((pt) => pt.obj))
    assert.equal(res.incumbent.obj, bruteMax, preset.id + ' 分支定界结果与穷举最优不一致')
    assert.ok(res.rootLp.obj >= res.incumbent.obj - 1e-9, 'LP 上界必须不低于 IP 最优')
  }
})

test('Lab 2 微分方程 SIR：卡片同源校园流感 + 显式欧拉发散 vs RK4 守恒', () => {
  assert.equal(SIR_PRESETS.length, 5)

  // 卡片同源案例：N=10000, I0=10, gamma=0.2, beta=0.48 (R0=2.4) -> 第 26 天前后峰值约 2190 人
  const campus = compareSirSolvers(SIR_PRESETS[0])
  assert.equal(SIR_PRESETS[0].id, 'campus-flu-uncontrolled')
  assert.ok(Math.abs(campus.r0 - 2.4) < 1e-9)
  assert.ok(campus.ref.maxI > 2150 && campus.ref.maxI < 2230, '峰值应在 2190 附近: ' + campus.ref.maxI)
  assert.ok(campus.ref.peakTime >= 24 && campus.ref.peakTime <= 28, '达峰应在 26 天附近: ' + campus.ref.peakTime)
  assert.ok(campus.rk4.maxConservationErr < 1e-8)

  // 卡片同源隔离对照：R0=0.85 < 1 单调衰减
  const isolated = compareSirSolvers(SIR_PRESETS[1])
  assert.ok(Math.abs(isolated.r0 - 0.85) < 1e-9)
  assert.equal(isolated.ref.peakTime, 0)

  // 大步长显式欧拉崩溃反例（预设 3）
  const blowup = compareSirSolvers(SIR_PRESETS[2])
  assert.equal(blowup.euler.diverged, true)
  assert.ok(blowup.euler.minS < 0, '大步长显式欧拉应出现负人数 S < 0')
  assert.ok(blowup.euler.firstNegativeTime !== null)
  assert.equal(blowup.rk4.diverged, false)
  assert.ok(blowup.rk4.minS >= 0)
  assert.ok(blowup.rk4.maxConservationErr < 1e-9)
  assert.ok(blowup.rk4MaxErrI < blowup.eulerMaxErrI * 0.1)

  // 步长扫描验证：减小步长后误差单调下降且 RK4 远优于欧拉
  const sweep = sweepSirStepSizes(SIR_PRESETS[3], [0.25, 0.5, 1.0, 2.0])
  assert.equal(sweep.length, 4)
  assert.ok(sweep[0].eulerMaxErrI < sweep[2].eulerMaxErrI)
  assert.ok(sweep[2].rk4MaxErrI < sweep[2].eulerMaxErrI * 0.01)

  // R0 < 1 时参考解感染人数应单调下降（峰值即初值）
  const decay = compareSirSolvers(SIR_PRESETS[4])
  assert.ok(decay.r0 < 1)
  assert.equal(decay.ref.peakTime, 0)
})

test('Lab 3 离散事件仿真：卡片同源检验科换班急单 + 串联瓶颈转移与守恒', () => {
  assert.equal(DES_PRESETS.length, 6)

  // 卡片同源案例：检验科 3 窗同时换班 vs 错峰逐一换班（含 15% 急单插队）
  const ensSimul = runTandemEnsemble(DES_PRESETS[0])
  const ensStag = runTandemEnsemble(DES_PRESETS[1])
  assert.equal(DES_PRESETS[0].id, 'hospital-simultaneous')
  assert.equal(DES_PRESETS[1].id, 'hospital-staggered')
  assert.equal(ensSimul.allConserved, true)
  assert.equal(ensStag.allConserved, true)
  assert.ok(ensSimul.maxQ1Stats.mean > ensStag.maxQ1Stats.mean, '同时换班应比错峰换班产生更高峰值队列')
  assert.ok(ensSimul.normalP90Stats.mean > ensStag.normalP90Stats.mean, '同时换班应使普通患者 P90 等待更高')

  // 同种子可复现、换种子不同
  const a = simulateTandemEvents(DES_PRESETS[2])
  const b = simulateTandemEvents(DES_PRESETS[2])
  assert.equal(a.arrived, b.arrived)
  assert.equal(a.completed, b.completed)
  assert.equal(a.avgTotalWaitMin, b.avgTotalWaitMin)
  assert.equal(a.conservationOk, true)

  const diffSeed = simulateTandemEvents({ ...DES_PRESETS[2], seed: 999 })
  assert.notEqual(a.avgTotalWaitMin, diffSeed.avgTotalWaitMin)

  // 前站瓶颈 vs 扩容后瓶颈转移至后站
  const ensStage1 = runTandemEnsemble(DES_PRESETS[2])
  const ensStage2 = runTandemEnsemble(DES_PRESETS[3])
  assert.equal(ensStage1.allConserved, true)
  assert.equal(ensStage2.allConserved, true)
  assert.equal(ensStage1.primary.bottleneck, 'stage1')
  assert.equal(ensStage2.primary.bottleneck, 'stage2')
  assert.ok(ensStage1.maxQ1Stats.mean > ensStage1.maxQ2Stats.mean)
  assert.ok(ensStage2.maxQ2Stats.mean > ensStage2.maxQ1Stats.mean)
})

test('Lab 4 决策树：Gini/Entropy 准则、深度过拟合剪枝与斜边界阶梯近似', () => {
  assert.equal(TREE_DATASETS.length, 3)

  // 纯度边界校验
  assert.equal(computeImpurity([{ y: 1 }, { y: 1 }], 'gini'), 0)
  assert.equal(computeImpurity([{ y: 0 }, { y: 1 }], 'gini'), 0.5)
  assert.equal(computeImpurity([{ y: 0 }, { y: 1 }], 'entropy'), 1)

  // 含噪象限数据集：训练准确率随深度单调上升，但深树出现验证集过拟合（训练 > 验证且深树不如浅中层）
  const noisyCurve = computeDepthComplexityCurve('noisy-quadrants', {
    minSamplesLeaf: 1,
    criterion: 'gini',
  })
  assert.equal(noisyCurve.rows.length, 6)
  for (let i = 1; i < noisyCurve.rows.length; i++) {
    assert.ok(
      noisyCurve.rows[i].trainAcc >= noisyCurve.rows[i - 1].trainAcc - 1e-12,
      '训练集准确率应随深度非递减',
    )
  }
  const d6 = noisyCurve.rows[5]
  const bestVal = Math.max(...noisyCurve.rows.slice(0, 4).map((r) => r.valAcc))
  assert.ok(d6.trainAcc > d6.valAcc + 0.05, '深树在含噪数据上应呈现明显泛化差距')
  assert.ok(bestVal > d6.valAcc, '浅/中层验证准确率应高于深度 6 的过拟合树')

  // Entropy 准则同样可正常训练并剪枝
  const ds = generateTreeDataset('oblique-boundary')
  const shallow = trainDecisionTree2D(ds.train, { maxDepth: 1, minSamplesLeaf: 2, criterion: 'entropy' })
  const deep = trainDecisionTree2D(ds.train, { maxDepth: 4, minSamplesLeaf: 2, criterion: 'entropy' })
  assert.ok(deep.leafCount > shallow.leafCount)
  assert.ok(evaluateTreeAccuracy(deep.root, ds.val) > evaluateTreeAccuracy(shallow.root, ds.val))
})

test('总纲红线与工程边界：零禁用语、支持 prefers-reduced-motion 且未触碰模拟退火', () => {
  const forbidden = [/猜一猜/, /你真聪明/, /是不是很神奇/, /真棒/, /太棒了/, /必须选/, /一定要用/]
  const files = [
    'web/src/university/Batch4UniversityLabs.jsx',
    'web/src/university/batch4LabsMath.js',
    'web/src/university/batch4-labs.css',
  ]
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    for (const pat of forbidden) {
      assert.doesNotMatch(src, pat, file + ' 出现禁用语 ' + pat)
    }
    assert.doesNotMatch(src, /simulated-annealing/, file + ' 不得触碰 simulated-annealing')
  }
  const css = readFileSync('web/src/university/batch4-labs.css', 'utf8')
  assert.match(css, /prefers-reduced-motion/)
})
