import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import {
  MC_SCENARIOS,
  getMcTrueValue,
  runMonteCarloTrial,
  runMonteCarloEnsemble,
  QUEUE_PRESETS,
  computeMMcSteadyState,
  compareFastVsDualSlow,
  simulateQueueEvents,
  runQueueEnsemble,
  buildCriticalExplosionTable,
  PCA_DATASETS,
  preparePcaData,
  computePca2D,
  evaluateProjectionAngle,
  computeAngleVarianceCurve,
} from '../web/src/university/batch3LabsMath.js'

test('卡片目录完整性：3 张目标卡片均存在且 76 张现有卡片未被破坏', () => {
  assert.equal(CARD_BY_ID.size, 76)
  assert.ok(CARD_BY_ID.has('monte-carlo'))
  assert.ok(CARD_BY_ID.has('queuing-theory'))
  assert.ok(CARD_BY_ID.has('pca'))
})

test('Lab 1 蒙特卡洛：可复现性、1/sqrt(N) 收敛规律与多组运行稳定性', () => {
  assert.equal(MC_SCENARIOS.length, 3)

  const runA = runMonteCarloTrial('quarter-circle', 500, 123, 1.0)
  const runB = runMonteCarloTrial('quarter-circle', 500, 123, 1.0)
  assert.equal(runA.estimate, runB.estimate)
  assert.equal(runA.hits, runB.hits)

  const runC = runMonteCarloTrial('quarter-circle', 500, 456, 1.0)
  assert.notEqual(runA.hits, runC.hits)

  const smallEns = runMonteCarloEnsemble('quarter-circle', 100, 16, 101, 1.0)
  const largeEns = runMonteCarloEnsemble('quarter-circle', 1600, 16, 101, 1.0)
  assert.ok(Math.abs(smallEns.theoreticalSd / largeEns.theoreticalSd - 4) < 1e-9)
  assert.ok(largeEns.sd < smallEns.sd * 0.5)
  assert.ok(Math.abs(largeEns.mean - Math.PI / 4) < 0.03)

  const pNeg = getMcTrueValue('engineering-risk', -0.5)
  const pZero = getMcTrueValue('engineering-risk', 0.0)
  const pPos = getMcTrueValue('engineering-risk', 0.6)
  assert.ok(pNeg > pZero && pZero > pPos)
})

test('Lab 2 排队论：M/M/1 与 M/M/c 精确解析、Little 定律、ρ>=1 发散边界与单快/双慢对照', () => {
  assert.equal(QUEUE_PRESETS.length, 4)

  const mm1 = computeMMcSteadyState(16, 20, 1)
  assert.equal(mm1.stable, true)
  assert.equal(mm1.diverged, false)
  assert.ok(Math.abs(mm1.rho - 0.8) < 1e-12)
  assert.ok(Math.abs(mm1.Lq - 3.2) < 1e-9)
  assert.ok(Math.abs(mm1.L - 4.0) < 1e-9)
  assert.ok(Math.abs(mm1.Wq - 0.2) < 1e-9)
  assert.ok(Math.abs(mm1.W - 0.25) < 1e-9)
  assert.ok(Math.abs(mm1.L - mm1.littleCheckL) < 1e-9)
  assert.ok(Math.abs(mm1.Lq - mm1.littleCheckLq) < 1e-9)

  const atBoundary = computeMMcSteadyState(20, 20, 1)
  assert.equal(atBoundary.stable, false)
  assert.equal(atBoundary.diverged, true)
  assert.equal(atBoundary.Lq, Infinity)

  const overloaded = computeMMcSteadyState(24, 20, 1)
  assert.equal(overloaded.stable, false)
  assert.equal(overloaded.diverged, true)
  assert.ok(overloaded.growthRatePerUnitTime > 0)

  const sim1 = simulateQueueEvents(24, 20, 1, 20, 202)
  const sim2 = simulateQueueEvents(24, 20, 1, 20, 202)
  assert.equal(sim1.finalQueue, sim2.finalQueue)
  const ensOver = runQueueEnsemble(24, 20, 1, 20, 8, 202)
  assert.ok(ensOver.meanFinalQueue > 30)

  const cmp = compareFastVsDualSlow(16, 10)
  assert.equal(cmp.singleFast.stable, true)
  assert.equal(cmp.dualSlow.stable, true)
  assert.ok(cmp.singleFast.W < cmp.dualSlow.W)

  const table = buildCriticalExplosionTable(20, 1)
  assert.equal(table.length, 7)
  for (let i = 1; i < table.length - 1; i++) {
    assert.ok(table[i].Lq > table[i - 1].Lq)
  }
  assert.equal(table[table.length - 1].stable, false)
})

test('Lab 3 主成分分析 PCA：特征分解、方差守恒、量纲绑架反例与非线性失效边界', () => {
  assert.equal(PCA_DATASETS.length, 3)

  const body = preparePcaData('correlated-body', false)
  const bodyPca = computePca2D(body.points)
  assert.ok(bodyPca.evr1 > 0.9)
  assert.ok(Math.abs(bodyPca.lambda1 + bodyPca.lambda2 - bodyPca.totalVariance) < 1e-9)

  const atPc1 = evaluateProjectionAngle(body.points, bodyPca.pc1AngleDeg)
  assert.ok(Math.abs(atPc1.projectedVariance - bodyPca.lambda1) < 1e-6)
  assert.ok(Math.abs(atPc1.reconstructionMse - bodyPca.lambda2) < 1e-6)
  assert.ok(Math.abs(atPc1.projectedVariance + atPc1.reconstructionMse - bodyPca.totalVariance) < 1e-6)

  const atOther = evaluateProjectionAngle(body.points, (bodyPca.pc1AngleDeg + 55) % 180)
  assert.ok(atOther.projectedVariance < atPc1.projectedVariance)
  assert.ok(Math.abs(atOther.projectedVariance + atOther.reconstructionMse - bodyPca.totalVariance) < 1e-6)

  const rawHijack = preparePcaData('scale-hijack', false)
  const rawPca = computePca2D(rawHijack.points)
  assert.ok(rawHijack.scaleRatio > 100)
  assert.ok(Math.abs(rawPca.v1[0]) > 0.999)
  assert.ok(Math.abs(rawPca.v1[1]) < 0.01)

  const stdHijack = preparePcaData('scale-hijack', true)
  const stdPca = computePca2D(stdHijack.points)
  assert.ok(Math.abs(stdPca.v1[0]) > 0.65 && Math.abs(stdPca.v1[0]) < 0.76)
  assert.ok(Math.abs(stdPca.v1[1]) > 0.65 && Math.abs(stdPca.v1[1]) < 0.76)

  const ring = preparePcaData('nonlinear-ring', false)
  const ringPca = computePca2D(ring.points)
  assert.ok(ringPca.evr1 < 0.58)
  const curve = computeAngleVarianceCurve(ring.points, 10)
  assert.equal(curve.length, 19)
  for (const pt of curve) {
    assert.ok(pt.explainedRatio > 0.42 && pt.explainedRatio < 0.58)
  }
})

test('总纲红线与工程边界：零禁用语、支持 prefers-reduced-motion 且未触碰模拟退火', () => {
  const forbidden = [/猜一猜/, /你真聪明/, /是不是很神奇/, /真棒/, /太棒了/, /必须选/, /一定要用/]
  const files = [
    'web/src/university/Batch3UniversityLabs.jsx',
    'web/src/university/batch3LabsMath.js',
    'web/src/university/batch3-labs.css',
  ]
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    for (const pat of forbidden) {
      assert.doesNotMatch(src, pat, file + ' 出现禁用语 ' + pat)
    }
    assert.doesNotMatch(src, /simulated-annealing/, file + ' 不得触碰 simulated-annealing')
  }
  const css = readFileSync('web/src/university/batch3-labs.css', 'utf8')
  assert.match(css, /prefers-reduced-motion/)
})
