import test from 'node:test'
import assert from 'node:assert/strict'
import {
  standardizePoints,
  runKMeansTrace,
} from '../web/src/university/batch2LabsMath.js'
import {
  computePca2D,
  evaluateProjectionAngle,
  computeAngleVarianceCurve,
  computeMMcSteadyState,
} from '../web/src/university/batch3LabsMath.js'
import {
  IP_PRESETS,
  solveLP2D,
  solveBranchAndBound2D,
  simulateTandemEvents,
  runTandemEnsemble,
  DES_PRESETS,
} from '../web/src/university/batch4LabsMath.js'

const assertClose = (actual, expected, tol = 1e-10, label = '') => {
  assert.ok(Number.isFinite(actual), `${label}: 实际值非有限数 (${actual})`)
  assert.ok(Number.isFinite(expected), `${label}: 期望值非有限数 (${expected})`)
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: actual=${actual}, expected=${expected}`)
}

test('batch2LabsMath: standardizePoints 与 runKMeansTrace 过滤非法坐标并给出 warning', () => {
  const dirtyPts = [
    { id: 'v1', x: 1, y: 2 },
    { id: 'nan', x: NaN, y: 3 },
    { id: 'inf', x: Infinity, y: 4 },
    { id: 'ninf', x: 1, y: -Infinity },
    { id: 'nullx', x: null, y: 2 },
    { id: 'nully', x: 2, y: null },
    { id: 'empty', x: '', y: 2 },
    { id: 'space', x: '   ', y: 2 },
    { id: 'boolT', x: true, y: 2 },
    { id: 'boolF', x: 2, y: false },
    { id: 'undef', x: undefined, y: 2 },
    { id: 'obj', x: {}, y: 2 },
    { id: 'arr', x: [], y: 2 },
    null,
    { id: 'v2', x: 5, y: 6 },
    { id: 'v3', x: '9', y: '10' },
  ]

  const std = standardizePoints(dirtyPts)
  assert.equal(std.points.length, 3)
  assert.deepEqual(std.points.map((p) => p.id), ['v1', 'v2', 'v3'])
  assertClose(std.meanX, 5, 1e-12, 'meanX')
  assertClose(std.meanY, 6, 1e-12, 'meanY')
  assert.ok(Number.isFinite(std.stdX) && std.stdX > 0)
  assert.ok(Number.isFinite(std.stdY) && std.stdY > 0)
  assert.ok(Array.isArray(std.warnings) && std.warnings.some((w) => w.includes('13')))

  const km = runKMeansTrace({ points: dirtyPts, k: 2, seed: 42, standardize: false })
  assert.equal(km.valid, true)
  assert.equal(km.clusterCounts.reduce((a, b) => a + b, 0), 3)
  assert.ok(Number.isFinite(km.finalSSE))
  assert.ok(km.warnings.some((w) => w.includes('13') && w.includes('NaN/Infinity')))

  const kmStd = runKMeansTrace({ points: dirtyPts, k: 2, seed: 42, standardize: true })
  assert.equal(kmStd.valid, true)
  assert.equal(kmStd.clusterCounts.reduce((a, b) => a + b, 0), 3)
  assert.ok(Number.isFinite(kmStd.finalSSE))
  assert.ok(kmStd.warnings.some((w) => w.includes('13')))

  const allDirty = runKMeansTrace({
    points: [{ x: NaN, y: 1 }, { x: null, y: '' }, { x: true, y: false }, { x: Infinity, y: 0 }],
    k: 2,
  })
  assert.equal(allDirty.valid, false)
  assert.ok(allDirty.warnings.some((w) => w.includes('NaN/Infinity')))
  assert.ok(allDirty.warnings.some((w) => w.includes('样本点为空')))

  const allDirtyStd = standardizePoints([{ x: null, y: '' }, { x: false, y: true }])
  assert.deepEqual(allDirtyStd.points, [])
  assert.ok(allDirtyStd.warnings.length >= 1)
})

test('batch3LabsMath: computePca2D 与 evaluateProjectionAngle 均去均值中心化且平移不变', () => {
  const constPts = [
    { x: 5, y: 5 },
    { x: 5, y: 5 },
    { x: 5, y: 5 },
  ]
  const constPca = computePca2D(constPts)
  assert.deepEqual(constPca.cov, [[0, 0], [0, 0]])
  assert.equal(constPca.lambda1, 0)
  assert.equal(constPca.lambda2, 0)
  assert.equal(constPca.totalVariance, 0)
  const constProj = evaluateProjectionAngle(constPts, 37)
  assert.equal(constProj.projectedVariance, 0)
  assert.equal(constProj.reconstructionMse, 0)
  assert.equal(constProj.totalVariance, 0)
  assert.equal(constProj.explainedRatio, 1)

  const constDec = [
    { x: 0.1, y: 0.2 },
    { x: 0.1, y: 0.2 },
    { x: 0.1, y: 0.2 },
  ]
  assert.deepEqual(computePca2D(constDec).cov, [[0, 0], [0, 0]])
  assert.equal(evaluateProjectionAngle(constDec, 22).totalVariance, 0)

  const base = [
    { index: 0, group: 0, x: 0, y: 1 },
    { index: 1, group: 0, x: 2, y: 2 },
    { index: 2, group: 1, x: 4, y: 6 },
  ]
  const shiftX = 1000
  const shiftY = -750
  const shifted = base.map((p) => ({ ...p, x: p.x + shiftX, y: p.y + shiftY }))

  const pcaA = computePca2D(base)
  const pcaB = computePca2D(shifted)
  // Centered: x=[-2,0,2], y=[-2,-1,3] => sxx=4, sxy=5, syy=7
  assertClose(pcaA.cov[0][0], 4, 1e-12, 'sxx')
  assertClose(pcaA.cov[0][1], 5, 1e-12, 'sxy')
  assertClose(pcaA.cov[1][1], 7, 1e-12, 'syy')
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      assertClose(pcaA.cov[i][j], pcaB.cov[i][j], 1e-9, `cov[${i}][${j}]`)
    }
  }
  assertClose(pcaA.lambda1, pcaB.lambda1, 1e-9, 'lambda1')
  assertClose(pcaA.lambda2, pcaB.lambda2, 1e-9, 'lambda2')
  assertClose(pcaA.pc1AngleDeg, pcaB.pc1AngleDeg, 1e-9, 'pc1AngleDeg')

  for (const angle of [0, 30, pcaA.pc1AngleDeg, 90, 145]) {
    const projA = evaluateProjectionAngle(base, angle)
    const projB = evaluateProjectionAngle(shifted, angle)
    assertClose(projA.projectedVariance, projB.projectedVariance, 1e-9, `projVar@${angle}`)
    assertClose(projA.reconstructionMse, projB.reconstructionMse, 1e-9, `reconMse@${angle}`)
    assertClose(projA.totalVariance, pcaA.totalVariance, 1e-9, `totalVar@${angle}`)
    assertClose(projB.totalVariance, pcaB.totalVariance, 1e-9, `shiftedTotalVar@${angle}`)
    assertClose(projA.explainedRatio, projB.explainedRatio, 1e-9, `evr@${angle}`)
    for (let i = 0; i < base.length; i++) {
      assertClose(projA.projected[i].t, projB.projected[i].t, 1e-9, `t[${i}]@${angle}`)
      assertClose(projA.projected[i].rx + shiftX, projB.projected[i].rx, 1e-9, `rx[${i}]@${angle}`)
      assertClose(projA.projected[i].ry + shiftY, projB.projected[i].ry, 1e-9, `ry[${i}]@${angle}`)
      assertClose(
        projA.projected[i].residualDist,
        projB.projected[i].residualDist,
        1e-9,
        `residual[${i}]@${angle}`,
      )
    }
  }
  const atPc1Shifted = evaluateProjectionAngle(shifted, pcaB.pc1AngleDeg)
  assertClose(atPc1Shifted.projectedVariance, pcaB.lambda1, 1e-9, 'atPc1Shifted var')
  assertClose(atPc1Shifted.reconstructionMse, pcaB.lambda2, 1e-9, 'atPc1Shifted mse')

  const curveA = computeAngleVarianceCurve(base, 30)
  const curveB = computeAngleVarianceCurve(shifted, 30)
  assert.equal(curveA.length, curveB.length)
  for (let i = 0; i < curveA.length; i++) {
    assertClose(curveA[i].projectedVariance, curveB[i].projectedVariance, 1e-9, `curve[${i}]`)
  }
})

test('batch3LabsMath: computeMMcSteadyState 严格校验 λ/μ 与整数 c >= 1 并保留 λ=0', () => {
  for (const badC of [NaN, Infinity, -Infinity, 0, -1, 0.5, 1.5, 2.9, null, '2', true]) {
    const res = computeMMcSteadyState(10, 20, badC)
    assert.equal(res.stable, false, `c=${String(badC)} 不得为 stable`)
    assert.equal(res.diverged, true, `c=${String(badC)} 应为 diverged`)
    assert.equal(res.c, null, `c=${String(badC)} 应返回 c: null`)
  }
  for (const [lambda, mu] of [
    [NaN, 20],
    [Infinity, 20],
    [-Infinity, 20],
    [-0.1, 20],
    [null, 20],
    ['10', 20],
    [10, NaN],
    [10, Infinity],
    [10, -Infinity],
    [10, 0],
    [10, -2],
    [10, null],
    [10, '20'],
  ]) {
    const res = computeMMcSteadyState(lambda, mu, 2)
    assert.equal(res.stable, false, `lambda=${String(lambda)}, mu=${String(mu)}`)
    assert.equal(res.diverged, true)
  }

  const zeroArr = computeMMcSteadyState(0, 20, 2)
  assert.equal(zeroArr.stable, true)
  assert.equal(zeroArr.diverged, false)
  assert.equal(zeroArr.rho, 0)
  assert.equal(zeroArr.Lq, 0)
  assertClose(zeroArr.W, 0.05, 1e-12, 'zero arrival W=1/mu')

  const ok = computeMMcSteadyState(16, 20, 1)
  assert.equal(ok.stable, true)
  assertClose(ok.rho, 0.8, 1e-12, 'ok rho')
})

test('batch4LabsMath: solveLP2D 与 solveBranchAndBound2D 全部不可行分支统一返回 null 字段', () => {
  const emptyInfeas = solveLP2D(1, 1, [])
  assert.deepEqual(emptyInfeas, {
    feasible: false,
    x1: null,
    x2: null,
    obj: null,
    polygon: [],
  })

  const rootInfeas = solveBranchAndBound2D({
    ...IP_PRESETS[0],
    a11: 1,
    a12: 1,
    b1: -1,
    xMax: 5,
    yMax: 5,
  })
  assert.deepEqual(rootInfeas.rootLp, {
    feasible: false,
    x1: null,
    x2: null,
    obj: null,
    polygon: [],
  })
  assert.equal(rootInfeas.incumbent, null)

  // 正常预设的分支定界树中，所有被判不可行的子节点均应使用统一 null 结构（无 NaN / -Infinity）
  const treeChecks = IP_PRESETS.map((p) => solveBranchAndBound2D(p))
  let infeasibleChildCount = 0
  for (const res of treeChecks) {
    for (const node of res.nodes) {
      if (!node.lp.feasible) {
        infeasibleChildCount += 1
        assert.deepEqual(node.lp, {
          feasible: false,
          x1: null,
          x2: null,
          obj: null,
          polygon: [],
        })
      }
    }
  }
  assert.ok(infeasibleChildCount >= 1, '至少应覆盖一个分支定界不可行子节点')

  // 刻意构造 x1 与 x2 两个方向上 bounds 交叉变空的子问题，覆盖全部 4 处手写分支
  const xTight = solveBranchAndBound2D({
    c1: 3,
    c2: 1,
    a11: 2,
    a12: 1,
    b1: 5,
    a21: 1,
    a22: 2,
    b2: 5,
    xMax: 3,
    yMax: 3,
  })
  const yTight = solveBranchAndBound2D({
    c1: 1,
    c2: 3,
    a11: 1,
    a12: 2,
    b1: 5,
    a21: 2,
    a22: 1,
    b2: 5,
    xMax: 3,
    yMax: 3,
  })
  for (const node of [...xTight.nodes, ...yTight.nodes]) {
    if (!node.lp.feasible) {
      assert.deepEqual(node.lp, {
        feasible: false,
        x1: null,
        x2: null,
        obj: null,
        polygon: [],
      })
    }
  }
})

test('batch4LabsMath: simulateTandemEvents 防死循环 DoS、严格校验参数并保留 lambda=0 零到达', () => {
  const t0 = Date.now()
  const infLambda = simulateTandemEvents({ lambda: Infinity })
  const elapsedInf = Date.now() - t0
  assert.ok(elapsedInf < 500, `lambda: Infinity 应立即返回，耗时 ${elapsedInf}ms`)
  assert.equal(infLambda.valid, false)
  assert.equal(infLambda.conservationOk, false)
  assert.ok(infLambda.invalidParams.includes('lambda'))
  assert.ok(!Number.isNaN(infLambda.avgTotalWaitMin) && !Number.isNaN(infLambda.avgSystemMin))

  // 合法极大 lambda 也必须被 MAX_TANDEM_EVENTS 硬上限安全截断，不挂死
  const t1 = Date.now()
  const hugeLambda = simulateTandemEvents({
    lambda: 1e6,
    mu1: 1e6,
    mu2: 1e6,
    c1: 1,
    c2: 1,
    horizon: 10,
    seed: 42,
  })
  const elapsedHuge = Date.now() - t1
  assert.ok(elapsedHuge < 3000, `极大有限 lambda 应在硬上限处及时截断，耗时 ${elapsedHuge}ms`)
  assert.equal(hugeLambda.valid, true)
  assert.equal(hugeLambda.truncated, true)
  assert.equal(hugeLambda.conservationOk, true)
  assert.ok(Number.isFinite(hugeLambda.avgTotalWaitMin))

  // 合法 lambda === 0 零到达
  const zeroArr = simulateTandemEvents({
    lambda: 0,
    mu1: 20,
    c1: 2,
    mu2: 30,
    c2: 1,
    horizon: 8,
    seed: 42,
  })
  assert.equal(zeroArr.valid, true)
  assert.equal(zeroArr.truncated, false)
  assert.equal(zeroArr.conservationOk, true)
  assert.equal(zeroArr.arrived, 0)
  assert.equal(zeroArr.completed, 0)
  assert.equal(zeroArr.inSystemEnd, 0)
  assert.equal(zeroArr.rho1, 0)
  assert.equal(zeroArr.rho2, 0)
  assert.equal(zeroArr.avgTotalWaitMin, 0)

  // 非法参数逐项校验：不得产出假守恒 conservationOk: true 或 NaN
  const invalidCases = [
    { lambda: -1 },
    { lambda: NaN },
    { lambda: null },
    { mu1: 0 },
    { mu1: -5 },
    { mu1: NaN },
    { mu1: Infinity },
    { mu2: 0 },
    { mu2: -5 },
    { mu2: NaN },
    { mu2: Infinity },
    { c1: 0 },
    { c1: -1 },
    { c1: 1.5 },
    { c1: NaN },
    { c1: Infinity },
    { c1: null },
    { c2: 0 },
    { c2: 2.5 },
    { c2: NaN },
    { c2: Infinity },
    { horizon: 0 },
    { horizon: -2 },
    { horizon: NaN },
    { horizon: Infinity },
    { urgentRatio: -0.01 },
    { urgentRatio: 1.01 },
    { urgentRatio: NaN },
    { urgentRatio: Infinity },
    { shiftMode: 'simultaneous', shiftStartHour: NaN, shiftDurationMin: 10 },
    { shiftMode: 'staggered', shiftStartHour: 2, shiftDurationMin: 0 },
  ]
  for (const overrides of invalidCases) {
    const res = simulateTandemEvents(overrides)
    assert.equal(res.valid, false, JSON.stringify(overrides))
    assert.equal(res.conservationOk, false, `非法输入不得返回假守恒: ${JSON.stringify(overrides)}`)
    assert.ok(res.invalidParams.length >= 1, JSON.stringify(overrides))
    for (const key of [
      'arrived',
      'completed',
      'inSystemEnd',
      'empiricalUtil1',
      'empiricalUtil2',
      'avgQ1',
      'avgQ2',
      'avgWait1Min',
      'avgWait2Min',
      'avgTotalWaitMin',
      'avgSystemMin',
      'normalP90WaitMin',
      'urgentAvgWaitMin',
      'throughputPerHour',
    ]) {
      assert.ok(Number.isFinite(res[key]), `${JSON.stringify(overrides)} -> ${key}=${res[key]}`)
    }
  }

  // runTandemEnsemble 在非法输入下显式透传 valid: false 与 allConserved: false
  const badEns = runTandemEnsemble({ ...DES_PRESETS[0], lambda: Infinity, numRuns: 4 })
  assert.equal(badEns.valid, false)
  assert.equal(badEns.allConserved, false)
  assert.equal(badEns.primary.valid, false)
  assert.equal(badEns.primary.conservationOk, false)
})
