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
import { computePca2D, computeMMcSteadyState } from '../web/src/university/batch3LabsMath.js'
import {
  compareSirSolvers,
  simulateTandemEvents,
  solveLP2D,
  solveBranchAndBound2D,
  IP_PRESETS,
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
      if (!(Number.isFinite(Number(params.N)) && Number(params.N) > 0)) {
        assert.equal(res.valid, false)
        assert.equal(res.diverged, true)
        assert.deepEqual(res.points, [])
        continue
      }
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

const boundaryClose = (actual, expected, tol = 1e-10) => {
  assert.ok(Math.abs(actual - expected) < tol, 'expected ' + actual + ' to be within ' + tol + ' of ' + expected)
}

test('Boundary 1: computePca2D centers data before computing sample covariance', () => {
  const same = computePca2D([{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }])
  assert.deepEqual(same.cov, [[0, 0], [0, 0]])
  assert.equal(same.lambda1, 0)
  assert.equal(same.lambda2, 0)

  const base = [{ x: 0, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 6 }]
  const a = computePca2D(base)
  const b = computePca2D(base.map((p) => ({ x: p.x + 100, y: p.y - 70 })))
  // Centered x = [-2, 0, 2], y = [-2, -1, 3]
  boundaryClose(a.cov[0][0], 4)
  boundaryClose(a.cov[0][1], 5)
  boundaryClose(a.cov[1][1], 7)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) boundaryClose(a.cov[i][j], b.cov[i][j])
})

test('Boundary 2: computeSteadyState analytically solves slow-mixing 3-state chains', () => {
  for (const stay of [0.999, 0.999999, 0.9999999]) {
    const q = 1 - stay
    const P = [
      [stay, q, 0],
      [q / 2, stay, q / 2],
      [0, q, stay],
    ]
    const res = computeSteadyState(P)
    const expected = [0.25, 0.5, 0.25]
    const err = res.steadyState.reduce((s, v, i) => s + Math.abs(v - expected[i]), 0)
    assert.ok(err < 1e-10, 'stay=' + stay + ', got ' + JSON.stringify(res))
    assert.deepEqual(res.absorbingStates, [])
    assert.equal(res.converged, false)
    assert.equal(res.slowMixing, true)
  }

  // Middle-start differences must be detected together with the other trajectories.
  const partlyFast = [
    [0.1, 0.8, 0.1],
    [0.001, 0.998, 0.001],
    [0.1, 0.8, 0.1],
  ]
  assert.equal(computeSteadyState(partlyFast, 5, 1e-8).converged, false)

  const absorbing = computeSteadyState([
    [0.5, 0.5, 0],
    [0, 0.5, 0.5],
    [0, 0, 1],
  ])
  assert.deepEqual(absorbing.absorbingStates, [2])
  assert.equal(absorbing.converged, true)
  boundaryClose(absorbing.steadyState[2], 1, 1e-5)

  const multiple = computeSteadyState([
    [1, 0, 0],
    [0.5, 0, 0.5],
    [0, 0, 1],
  ])
  assert.deepEqual(multiple.absorbingStates, [0, 2])
  assert.equal(multiple.isInitialIndependent, false)

  const periodic = computeSteadyState([
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ])
  assert.equal(periodic.converged, false)
  assert.equal(periodic.slowMixing, false)
  periodic.steadyState.forEach((v) => boundaryClose(v, 1 / 3))
})

test('Boundary 3: SIR solvers reject non-positive or non-finite population', () => {
  for (const N of [0, -10, NaN, Infinity, -Infinity]) {
    for (const solver of [solveSirEuler, solveSirRK4]) {
      const res = solver({ N, I0: 20, beta: 0.5, gamma: 0.15, dt: 1, horizon: 10 })
      assert.equal(res.valid, false)
      assert.equal(res.diverged, true)
      assert.deepEqual(res.points, [])
    }
    const comp = compareSirSolvers({ N, I0: 20, beta: 0.5, gamma: 0.15, dt: 1, horizon: 10 })
    assert.equal(comp.valid, false)
    assert.ok(Number.isFinite(comp.eulerMaxErrI) && Number.isFinite(comp.rk4MaxErrI))
  }
  assert.equal(solveSirEuler({}).valid, true)
  assert.equal(solveSirRK4({}).valid, true)
})

test('Boundary 4: SIR basic reproduction number is null when gamma is zero', () => {
  for (const beta of [0, 0.5]) {
    const params = { N: 1000, I0: 20, beta, gamma: 0, dt: 1, horizon: 10 }
    assert.equal(solveSirEuler(params).r0, null)
    assert.equal(solveSirRK4(params).r0, null)
    assert.equal(compareSirSolvers(params).r0, null)
  }
  const normal = { N: 1000, I0: 20, beta: 0.6, gamma: 0.2, dt: 1, horizon: 10 }
  for (const fn of [solveSirEuler, solveSirRK4, compareSirSolvers]) boundaryClose(fn(normal).r0, 3)
})

test('Boundary 5: SIR solvers clamp time steps, handle invalid time settings, and detect RK4 divergence', () => {
  for (const solver of [solveSirEuler, solveSirRK4]) {
    assert.equal(solver({ dt: 0.001, horizon: 1 }).dt, 0.02)
    assert.equal(solver({ dt: 5, horizon: 2 }).dt, 2)
    assert.equal(solver({ dt: 1, horizon: 0.01 }).dt, 0.01)
    for (const bad of [0, -1, NaN, Infinity, -Infinity]) {
      for (const params of [{ dt: bad, horizon: 2 }, { dt: 1, horizon: bad }]) {
        const res = solver(params)
        assert.ok(Number.isFinite(res.dt) && res.dt >= 0.02)
        assert.ok(res.points.length >= 2)
        for (const p of res.points) assert.ok([p.t, p.S, p.I, p.R].every(Number.isFinite))
      }
    }
  }

  // A large recovery step makes I exceed 50 * N while S remains bounded.
  const blown = solveSirRK4({ N: 1000, I0: 10, beta: 0, gamma: 8, dt: 3, horizon: 3 })
  assert.equal(blown.points.length, 1)
  assert.equal(blown.diverged, true)
  for (const p of blown.points) assert.ok(Math.abs(p.I) <= 1000 * 50)

  const normal = solveSirRK4({ N: 1000, I0: 20, beta: 0.45, gamma: 0.15, dt: 0.25, horizon: 30 })
  assert.equal(normal.diverged, false)
})

test('Boundary 6: computeMMcSteadyState rejects invalid server counts and rates', () => {
  for (const c of [NaN, Infinity, -Infinity, 0, -1, 0.5, null]) {
    const res = computeMMcSteadyState(10, 20, c)
    assert.equal(res.stable, false)
    assert.equal(res.diverged, true)
  }
  for (const [lambda, mu] of [
    [NaN, 20], [Infinity, 20], [-1, 20],
    [10, NaN], [10, Infinity], [10, 0], [10, -2],
  ]) {
    const res = computeMMcSteadyState(lambda, mu, 2)
    assert.equal(res.stable, false)
    assert.equal(res.diverged, true)
  }
  assert.equal(computeMMcSteadyState(10, 20).stable, true)
  assert.equal(computeMMcSteadyState(0, 20, 1).stable, true)
  boundaryClose(computeMMcSteadyState(10, 20, 1).rho, 0.5)
})

test('Boundary 7: simulateTandemEvents falls back to defaults for invalid parameters', () => {
  const baseline = simulateTandemEvents({})
  assert.equal(baseline.fallbackParams, undefined)
  for (const key of ['horizon', 'c1', 'c2', 'lambda', 'mu1', 'mu2']) {
    for (const bad of [NaN, Infinity, -Infinity, 0, -3, null]) {
      const res = simulateTandemEvents({ [key]: bad })
      assert.equal(res.valid, false, key + '=' + bad)
      assert.deepEqual(res.fallbackParams, [key])
      const { valid, fallbackParams, ...rest } = res
      assert.deepEqual(rest, baseline)
      assert.equal(res.conservationOk, true)
    }
  }
})

test('Boundary 8: solveLP2D returns null values and an empty polygon when infeasible', () => {
  const constraints = [
    { a: 1, b: 0, rhs: 1 },
    { a: -1, b: 0, rhs: -2 },
    { a: 0, b: 1, rhs: 1 },
    { a: 0, b: -1, rhs: 0 },
  ]
  assert.deepEqual(solveLP2D(1, 1, constraints), {
    feasible: false, x1: null, x2: null, obj: null, polygon: [],
  })
  assert.deepEqual(solveLP2D(1, 1, []), {
    feasible: false, x1: null, x2: null, obj: null, polygon: [],
  })

  const lp = solveLP2D(1, 2, [
    { a: -1, b: 0, rhs: 0 },
    { a: 0, b: -1, rhs: 0 },
    { a: 1, b: 0, rhs: 2 },
    { a: 0, b: 1, rhs: 3 },
  ])
  assert.equal(lp.feasible, true)
  assert.deepEqual([lp.x1, lp.x2, lp.obj], [2, 3, 8])

  const preset = IP_PRESETS[0]
  const rootInfeasible = solveBranchAndBound2D({ ...preset, b1: -1, a11: 1, a12: 1, xMax: 6, yMax: 6 })
  assert.equal(rootInfeasible.rootLp.feasible, false)
  assert.equal(rootInfeasible.rootLp.obj, null)
  assert.equal(rootInfeasible.incumbent, null)
})
