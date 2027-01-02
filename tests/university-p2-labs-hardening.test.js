import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clamp,
  computeRegularizationPath,
  computeRidgeMseAxisBounds,
  computeSteadyState,
} from '../web/src/university/extraLabsMath.js'
import {
  standardizePoints,
  runKMeansTrace,
  solveKnapsackDP,
  solveKnapsackGreedy,
  runDijkstraTrace,
  runBellmanFordCheck,
} from '../web/src/university/batch2LabsMath.js'
import {
  solveSirEuler,
  solveSirRK4,
  computeAccuracyAxisBounds,
} from '../web/src/university/batch4LabsMath.js'

test('P2-1: Ridge ill-conditioned preset (rho=0.95, sigma=2.0) explicitly flags MSE truncation instead of silent clipping', () => {
  const pathData = computeRegularizationPath(0.95, 10, 40, 2.0)
  const bounds = computeRidgeMseAxisBounds(pathData.points, 12)
  assert.ok(bounds.rawMax > 50, `expected rawMax > 50, got ${bounds.rawMax}`)
  assert.equal(bounds.truncated, true)
  assert.equal(bounds.displayMax, 12)

  // Normal preset should NOT be truncated
  const normalPath = computeRegularizationPath(0.5, 10, 40, 0.8)
  const normalBounds = computeRidgeMseAxisBounds(normalPath.points, 12)
  assert.equal(normalBounds.truncated, false)
  assert.ok(normalBounds.displayMax >= normalBounds.rawMax)
})

test('P2-2a: DecisionTree accuracy y-axis adapts below 40% to prevent silent clipping', () => {
  const high = computeAccuracyAxisBounds([{ trainAcc: 0.75, valAcc: 0.68 }])
  assert.equal(high.yMin, 0.4)
  assert.deepEqual(high.ticks, [0.4, 0.6, 0.8, 1.0])

  const midLow = computeAccuracyAxisBounds([{ trainAcc: 0.6, valAcc: 0.32 }])
  assert.equal(midLow.yMin, 0.2)
  assert.deepEqual(midLow.ticks, [0.2, 0.4, 0.6, 0.8, 1.0])

  const veryLow = computeAccuracyAxisBounds([{ trainAcc: 0.45, valAcc: 0.12 }])
  assert.equal(veryLow.yMin, 0.0)
  assert.deepEqual(veryLow.ticks, [0.0, 0.25, 0.5, 0.75, 1.0])
})

test('P2-2b: solveSirEuler and solveSirRK4 stay finite under extreme parameters (N=0, gamma=0, dt=NaN/Infinity)', () => {
  const extremeCases = [
    { N: 0, I0: 0, beta: 0.5, gamma: 0.15, dt: 1.0, horizon: 30 },
    { N: 1000, I0: 20, beta: 0.5, gamma: 0, dt: 1.0, horizon: 30 },
    { N: 1000, I0: 20, beta: 0.5, gamma: 0.15, dt: Number.NaN, horizon: 30 },
    { N: 1000, I0: 20, beta: 0.5, gamma: 0.15, dt: Number.POSITIVE_INFINITY, horizon: 30 },
    { N: Number.NaN, I0: Number.POSITIVE_INFINITY, beta: Number.NaN, gamma: Number.NaN, dt: -5, horizon: Number.NaN },
  ]
  for (const params of extremeCases) {
    for (const solver of [solveSirEuler, solveSirRK4]) {
      const res = solver(params)
      assert.ok(res.points.length >= 2)
      assert.ok(Number.isFinite(res.dt) && res.dt > 0)
      assert.ok(res.r0 === null || Number.isFinite(res.r0))
      for (const pt of res.points) {
        assert.ok(Number.isFinite(pt.t) && Number.isFinite(pt.S) && Number.isFinite(pt.I) && Number.isFinite(pt.R))
      }
    }
  }
})

test('P2-3a: extraLabsMath clamp handles +Infinity, -Infinity, and NaN accurately', () => {
  assert.equal(clamp(Infinity, 0, 1), 1)
  assert.equal(clamp(-Infinity, 0, 1), 0)
  assert.equal(clamp(NaN, 0.2, 0.8), 0.2)
  assert.equal(clamp(0.5, 0, 1), 0.5)
})

test('P2-3b: computeSteadyState detects slow-mixing chains instead of false convergence', () => {
  // Nearly reducible / ultra-slow mixing chain
  const slowP = [
    [0.9999996, 0.0000004, 0],
    [0.0000004, 0.9999992, 0.0000004],
    [0, 0.0000004, 0.9999996],
  ]
  const slowRes = computeSteadyState(slowP, 400, 1e-6)
  assert.equal(slowRes.slowMixing, true)
  assert.equal(slowRes.converged, false)
  assert.equal(slowRes.isInitialIndependent, false)

  // Moderately slow mixing that hits maxIter while monotonically shrinking
  const slowP2 = [
    [0.998, 0.002, 0],
    [0.002, 0.996, 0.002],
    [0, 0.002, 0.998],
  ]
  const slowRes2 = computeSteadyState(slowP2, 100, 1e-6)
  assert.equal(slowRes2.slowMixing, true)
  assert.equal(slowRes2.converged, false)

  // Well-mixing ergodic chain should NOT be flagged slowMixing
  const fastP = [
    [0.7, 0.2, 0.1],
    [0.3, 0.5, 0.2],
    [0.1, 0.3, 0.6],
  ]
  const fastRes = computeSteadyState(fastP)
  assert.equal(fastRes.slowMixing, false)
  assert.equal(fastRes.converged, true)
  assert.equal(fastRes.isInitialIndependent, true)
})

test('P2-3c: batch2LabsMath guards K-Means, Knapsack DP/Greedy, Dijkstra and Bellman-Ford against NaN/Infinity', () => {
  const dirtyPts = [
    { x: 1, y: 2 },
    { x: NaN, y: 3 },
    { x: Infinity, y: 4 },
    { x: 5, y: 6 },
    { x: 8, y: 9 },
  ]
  const std = standardizePoints(dirtyPts)
  assert.equal(std.points.length, 3)
  assert.ok(Number.isFinite(std.meanX) && Number.isFinite(std.stdX))

  const km = runKMeansTrace({ points: dirtyPts, k: 2, seed: 42 })
  assert.ok(Number.isFinite(km.finalSSE ?? km.steps.at(-1)?.sse))
  assert.ok(km.warnings.some((w) => w.includes('NaN/Infinity')))

  const dirtyItems = [
    { id: 'A', weight: 2, value: 10 },
    { id: 'B', weight: Infinity, value: Infinity },
    { id: 'C', weight: NaN, value: NaN },
  ]
  const dpRes = solveKnapsackDP(dirtyItems, 5)
  assert.ok(Number.isFinite(dpRes.totalValue))
  const grRes = solveKnapsackGreedy(dirtyItems, 5, 'ratio')
  assert.ok(Number.isFinite(grRes.totalValue))

  const nodes = [{ id: 'S' }, { id: 'A' }, { id: 'T' }]
  const dirtyEdges = [
    { id: 'e1', from: 'S', to: 'A', weight: 2 },
    { id: 'e2', from: 'A', to: 'T', weight: 3 },
    { id: 'e3', from: 'S', to: 'T', weight: NaN },
    { id: 'e4', from: 'S', to: 'T', weight: Infinity },
  ]
  const dj = runDijkstraTrace(nodes, dirtyEdges, 'S', 'T')
  assert.equal(dj.targetDist, 5)
  const bf = runBellmanFordCheck(nodes, dirtyEdges, 'S', 'T')
  assert.equal(bf.targetDist, 5)
})
