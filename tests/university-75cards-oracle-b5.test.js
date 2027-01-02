import test from 'node:test'
import assert from 'node:assert/strict'

import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'
import {
  SP_NODES,
  SP_PRESETS,
  DP_PRESETS,
  compareShortestPath,
  compareDPvsGreedy,
} from '../web/src/university/batch2LabsMath.js'

const B5_IDS = [
  'ahp',
  'topsis',
  'entropy-weight',
  'integer-programming',
  'convex',
  'shortest-path',
  'dynamic-programming',
  'dimension',
  'differential-equation',
  'markov-chain',
  'monte-carlo',
  'queuing-theory',
]

const EXPECTED_HAS_LAB = new Set([
  'integer-programming',
  'shortest-path',
  'dynamic-programming',
  'differential-equation',
  'markov-chain',
  'monte-carlo',
  'queuing-theory',
])

function cardText(id) {
  const card = RICH_CARD_BY_ID[id]
  assert.ok(card, `RICH_CARD_BY_ID missing card: ${id}`)
  return JSON.stringify(card)
}

function assertApprox(actual, expected, tol, label) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  )
}

/* -------------------------------------------------------------------------- *
 * 独立纯 JS 数值工具（不复用业务源码实现）
 * -------------------------------------------------------------------------- */

function solveLinearSystem(A, b) {
  const n = A.length
  const M = A.map((row, i) => [...row, b[i]])

  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r
    }
    assert.ok(Math.abs(M[pivot][col]) > 1e-12, `singular matrix at col ${col}`)
    if (pivot !== col) [M[col], M[pivot]] = [M[pivot], M[col]]

    const div = M[col][col]
    for (let c = col; c <= n; c++) M[col][c] /= div

    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = M[r][col]
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c]
    }
  }
  return M.map((row) => row[n])
}

function matrixRank(mat, eps = 1e-12) {
  const m = mat.length
  const n = mat[0].length
  const M = mat.map((row) => [...row])
  let rank = 0
  const pivotCols = []

  for (let col = 0; col < n && rank < m; col++) {
    let pivot = rank
    for (let r = rank + 1; r < m; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r
    }
    if (Math.abs(M[pivot][col]) <= eps) continue
    if (pivot !== rank) [M[rank], M[pivot]] = [M[pivot], M[rank]]
    const div = M[rank][col]
    for (let c = col; c < n; c++) M[rank][c] /= div
    for (let r = 0; r < m; r++) {
      if (r === rank) continue
      const factor = M[r][col]
      for (let c = col; c < n; c++) M[r][c] -= factor * M[rank][c]
    }
    pivotCols.push(col)
    rank++
  }
  return { rank, rref: M, pivotCols }
}

function nullspaceBasis(mat, eps = 1e-12) {
  const n = mat[0].length
  const { rank, rref, pivotCols } = matrixRank(mat, eps)
  const pivotSet = new Set(pivotCols)
  const freeCols = []
  for (let c = 0; c < n; c++) if (!pivotSet.has(c)) freeCols.push(c)

  return freeCols.map((freeCol) => {
    const v = new Array(n).fill(0)
    v[freeCol] = 1
    for (let r = 0; r < rank; r++) {
      v[pivotCols[r]] = -rref[r][freeCol]
    }
    return v
  })
}

function normalCdf(z) {
  // 高精度自适应/复合 Simpson 数值积分 Φ(z) = 0.5 + ∫_0^z φ(t) dt（完全独立实现）
  if (z === 0) return 0.5
  const sign = z < 0 ? -1 : 1
  const x = Math.abs(z)
  if (x >= 10) return sign > 0 ? 1 : 0
  const n = 2000 // 偶数段，步长 ≤ 0.005，误差远低于 1e-11
  const h = x / n
  const phi = (t) => Math.exp(-0.5 * t * t) / Math.sqrt(2 * Math.PI)
  let sum = phi(0) + phi(x)
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * phi(i * h)
  }
  return 0.5 + sign * (h / 3) * sum
}

function ahpPowerIteration(A, ri = 0.58) {
  const n = A.length
  let w = new Array(n).fill(1 / n)
  for (let iter = 0; iter < 500; iter++) {
    const Aw = A.map((row) => row.reduce((s, v, j) => s + v * w[j], 0))
    const s = Aw.reduce((a, b) => a + b, 0)
    const next = Aw.map((v) => v / s)
    const diff = next.reduce((acc, v, i) => acc + Math.abs(v - w[i]), 0)
    w = next
    if (diff < 1e-14) break
  }
  const Aw = A.map((row) => row.reduce((s, v, j) => s + v * w[j], 0))
  const lambdaMax = Aw.reduce((s, v, i) => s + v / w[i], 0) / n
  const ci = (lambdaMax - n) / (n - 1)
  const cr = ri > 0 ? ci / ri : 0
  return { lambdaMax, ci, cr, w }
}

function ahpExact3x3(A, ri = 0.58) {
  // 3×3 正互反矩阵特征多项式精确闭式解：λ_max = 1 + k^(1/3) + k^(-1/3)，其中 k = a12·a23 / a13
  const k = (A[0][1] * A[1][2]) / A[0][2]
  const lambdaMax = 1 + Math.cbrt(k) + 1 / Math.cbrt(k)
  // 3×3 正互反矩阵 Perron 特征向量等价于按行几何平均归一化
  const geom = A.map((row) => Math.cbrt(row[0] * row[1] * row[2]))
  const sumG = geom.reduce((a, b) => a + b, 0)
  const w = geom.map((g) => g / sumG)
  const ci = (lambdaMax - 3) / 2
  const cr = ci / ri
  return { lambdaMax, ci, cr, w }
}

function topsisVector(matrix, weights) {
  const m = matrix[0].length
  const colNorms = Array.from({ length: m }, (_, j) =>
    Math.sqrt(matrix.reduce((s, row) => s + row[j] ** 2, 0))
  )
  const Z = matrix.map((row) => row.map((v, j) => v / colNorms[j]))
  const zPlus = Array.from({ length: m }, (_, j) => Math.max(...Z.map((r) => r[j])))
  const zMinus = Array.from({ length: m }, (_, j) => Math.min(...Z.map((r) => r[j])))

  return Z.map((row) => {
    const dPlus = Math.sqrt(row.reduce((s, v, j) => s + weights[j] * (v - zPlus[j]) ** 2, 0))
    const dMinus = Math.sqrt(row.reduce((s, v, j) => s + weights[j] * (v - zMinus[j]) ** 2, 0))
    return {
      dPlus,
      dMinus,
      closeness: dPlus + dMinus === 0 ? NaN : dMinus / (dPlus + dMinus),
    }
  })
}

function entropyWeights(columns) {
  const n = columns[0].length
  const e = columns.map((col) => {
    const total = col.reduce((s, v) => s + v, 0)
    const p = col.map((v) => v / total)
    const h = -p.reduce((s, pi) => s + (pi > 0 ? pi * Math.log(pi) : 0), 0)
    return h / Math.log(n)
  })
  const d = e.map((ei) => 1 - ei)
  const dSum = d.reduce((s, di) => s + di, 0)
  const w = Math.abs(dSum) < 1e-12 ? d.map(() => NaN) : d.map((di) => di / dSum)
  return { e, d, w, dSum }
}

function oracleDijkstra(nodes, edges, source, target) {
  const ids = nodes.map((n) => n.id)
  const dist = Object.fromEntries(ids.map((id) => [id, id === source ? 0 : Infinity]))
  const prev = Object.fromEntries(ids.map((id) => [id, null]))
  const visited = new Set()

  while (visited.size < ids.length) {
    let u = null
    let best = Infinity
    for (const id of ids) {
      if (!visited.has(id) && dist[id] < best) {
        best = dist[id]
        u = id
      }
    }
    if (u === null) break
    visited.add(u)
    for (const e of edges) {
      if (e.from !== u || visited.has(e.to)) continue
      if (dist[u] + e.weight < dist[e.to]) {
        dist[e.to] = dist[u] + e.weight
        prev[e.to] = u
      }
    }
  }
  const path = []
  let cur = target
  const seen = new Set()
  while (cur !== null && !seen.has(cur)) {
    seen.add(cur)
    path.push(cur)
    if (cur === source) break
    cur = prev[cur]
  }
  return { dist: dist[target], path: path[path.length - 1] === source ? path.reverse() : [] }
}

function oracleBellmanFord(nodes, edges, source, target) {
  const ids = nodes.map((n) => n.id)
  const dist = Object.fromEntries(ids.map((id) => [id, id === source ? 0 : Infinity]))
  const prev = Object.fromEntries(ids.map((id) => [id, null]))

  for (let i = 0; i < ids.length - 1; i++) {
    let changed = false
    for (const e of edges) {
      if (Number.isFinite(dist[e.from]) && dist[e.from] + e.weight < dist[e.to]) {
        dist[e.to] = dist[e.from] + e.weight
        prev[e.to] = e.from
        changed = true
      }
    }
    if (!changed) break
  }
  const hasNegativeCycle = edges.some(
    (e) => Number.isFinite(dist[e.from]) && dist[e.from] + e.weight < dist[e.to]
  )
  const path = []
  if (!hasNegativeCycle && Number.isFinite(dist[target])) {
    let cur = target
    const seen = new Set()
    while (cur !== null && !seen.has(cur)) {
      seen.add(cur)
      path.push(cur)
      if (cur === source) break
      cur = prev[cur]
    }
  }
  return {
    dist: hasNegativeCycle ? -Infinity : dist[target],
    hasNegativeCycle,
    path: path[path.length - 1] === source ? path.reverse() : [],
  }
}

function sirEuler(beta, gamma, N, I0, dt, T) {
  let S = N - I0
  let I = I0
  let R = 0
  let maxI = I
  let maxT = 0
  let maxConservationErr = 0
  const steps = Math.round(T / dt)
  let prevI = I
  let strictlyDecreasing = true

  for (let k = 1; k <= steps; k++) {
    const inf = (beta * S * I) / N
    const rec = gamma * I
    S += dt * -inf
    I += dt * (inf - rec)
    R += dt * rec
    if (I >= prevI) strictlyDecreasing = false
    prevI = I
    maxConservationErr = Math.max(maxConservationErr, Math.abs(S + I + R - N))
    if (I > maxI) {
      maxI = I
      maxT = k * dt
    }
  }
  return { maxI, maxT, maxConservationErr, strictlyDecreasing, final: { S, I, R } }
}

function sirRK4(beta, gamma, N, I0, dt, T) {
  const f = ([S, I]) => {
    const inf = (beta * S * I) / N
    const rec = gamma * I
    return [-inf, inf - rec, rec]
  }
  let y = [N - I0, I0, 0]
  let maxI = I0
  let maxT = 0
  let maxConservationErr = 0
  let prevI = I0
  let strictlyDecreasing = true
  const steps = Math.round(T / dt)

  for (let k = 1; k <= steps; k++) {
    const k1 = f(y)
    const k2 = f(y.map((v, i) => v + 0.5 * dt * k1[i]))
    const k3 = f(y.map((v, i) => v + 0.5 * dt * k2[i]))
    const k4 = f(y.map((v, i) => v + dt * k3[i]))
    y = y.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]))
    if (y[1] >= prevI) strictlyDecreasing = false
    prevI = y[1]
    maxConservationErr = Math.max(maxConservationErr, Math.abs(y[0] + y[1] + y[2] - N))
    if (y[1] > maxI) {
      maxI = y[1]
      maxT = k * dt
    }
  }
  return { maxI, maxT, maxConservationErr, strictlyDecreasing, final: { S: y[0], I: y[1], R: y[2] } }
}

function rowVecMatMul(v, P) {
  return P[0].map((_, j) => v.reduce((s, vi, i) => s + vi * P[i][j], 0))
}

function seededMulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* -------------------------------------------------------------------------- *
 * 注册表基线
 * -------------------------------------------------------------------------- */

test('B5 registry: all 12 opt-sim cards resolve via RICH_CARD_BY_ID with synced hasLab', () => {
  assert.equal(B5_IDS.length, 12)
  for (const id of B5_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card, `missing RICH_CARD_BY_ID['${id}']`)
    assert.equal(card.id, id)
    assert.equal(card.hasLab, EXPECTED_HAS_LAB.has(id), `${id}: hasLab mismatch`)
  }
})

/* -------------------------------------------------------------------------- *
 * 1. AHP（层次分析法）
 * -------------------------------------------------------------------------- */

test('oracle [ahp]: power iteration & exact 3x3 eigenvalue match initial and revised matrices', () => {
  const card = RICH_CARD_BY_ID['ahp']
  const text = cardText('ahp')
  assert.match(text, /3\.257/)
  assert.match(text, /0\.128/)
  assert.match(text, /0\.221/)
  assert.match(text, /3\.039/)
  assert.match(text, /0\.033/)
  assert.match(text, /0\.637,\s*0\.258,\s*0\.105/)
  assert.match(card.formula.symbols[2].meaning, /0\.58/)

  // 正互反检验 & 初版冲突矩阵：a12=3, a23=3, a13=2
  const A1 = [
    [1, 3, 2],
    [1 / 3, 1, 3],
    [1 / 2, 1 / 3, 1],
  ]
  for (let i = 0; i < 3; i++) {
    assert.equal(A1[i][i], 1)
    for (let j = 0; j < 3; j++) assertApprox(A1[i][j] * A1[j][i], 1, 1e-12, `A1 reciprocal (${i},${j})`)
  }
  const p1 = ahpPowerIteration(A1, 0.58)
  const e1 = ahpExact3x3(A1, 0.58)
  assertApprox(p1.lambdaMax, e1.lambdaMax, 1e-10, 'AHP1 power vs exact λ_max')
  assertApprox(p1.lambdaMax, 3.257, 5e-4, 'AHP1 λ_max')
  assertApprox(p1.ci, 0.128, 5e-4, 'AHP1 CI')
  assertApprox(p1.cr, 0.221, 5e-4, 'AHP1 CR')
  assert.ok(p1.cr >= 0.1, 'AHP1 must fail CR < 0.10')

  // 修正矩阵：a13=5
  const A2 = [
    [1, 3, 5],
    [1 / 3, 1, 3],
    [1 / 5, 1 / 3, 1],
  ]
  const p2 = ahpPowerIteration(A2, 0.58)
  const e2 = ahpExact3x3(A2, 0.58)
  assertApprox(p2.lambdaMax, e2.lambdaMax, 1e-10, 'AHP2 power vs exact λ_max')
  assertApprox(p2.lambdaMax, 3.039, 5e-4, 'AHP2 λ_max')
  assertApprox(p2.cr, 0.033, 5e-4, 'AHP2 CR')
  assert.ok(p2.cr < 0.1, 'AHP2 must pass CR < 0.10')
  assertApprox(p2.w[0], 0.637, 5e-4, 'AHP2 w0')
  assertApprox(p2.w[1], 0.258, 5e-4, 'AHP2 w1')
  assertApprox(p2.w[2], 0.105, 5e-4, 'AHP2 w2')
  assertApprox(p2.w.reduce((a, b) => a + b, 0), 1, 1e-12, 'AHP2 weights sum to 1')
  assertApprox(e2.w[0], p2.w[0], 1e-10, 'AHP2 exact vs power w0')
  assertApprox(e2.w[1], p2.w[1], 1e-10, 'AHP2 exact vs power w1')
  assertApprox(e2.w[2], p2.w[2], 1e-10, 'AHP2 exact vs power w2')

  // 选做题：单矩阵 CR=0 仍可能出现群体权重严重冲突（算术平均掩盖分歧）
  const A3 = [
    [1, 7, 1],
    [1 / 7, 1, 1 / 7],
    [1, 7, 1],
  ]
  assertApprox(ahpPowerIteration(A3, 0.58).cr, 0, 1e-12, 'consistent matrix CR=0')
})

/* -------------------------------------------------------------------------- *
 * 2. TOPSIS（优劣解距离法）
 * -------------------------------------------------------------------------- */

test('oracle [topsis]: vector normalization reproduces exact closeness scores and rank reversal', () => {
  const setup = RICH_CARD_BY_ID['topsis'].coreCase.setup
  assert.match(setup, /甲\(10,\s*2\)/)
  assert.match(setup, /乙\(3,\s*7\)/)
  assert.match(setup, /丙\(1,\s*1\)/)
  assert.match(setup, /0\.494/)
  assert.match(setup, /0\.506/)
  assert.match(setup, /0\.561/)
  assert.match(setup, /0\.557/)

  const w = [0.5, 0.5]
  const res2 = topsisVector(
    [
      [10, 2],
      [3, 7],
    ],
    w
  )
  assertApprox(res2[0].closeness, 0.494, 5e-4, 'TOPSIS 2-alt C_甲')
  assertApprox(res2[1].closeness, 0.506, 5e-4, 'TOPSIS 2-alt C_乙')
  assert.ok(res2[0].closeness < res2[1].closeness, '2-alt: 乙 must lead 甲')

  const res3 = topsisVector(
    [
      [10, 2],
      [3, 7],
      [1, 1],
    ],
    w
  )
  assertApprox(res3[0].closeness, 0.561, 5e-4, 'TOPSIS 3-alt C_甲')
  assertApprox(res3[1].closeness, 0.557, 5e-4, 'TOPSIS 3-alt C_乙')
  assertApprox(res3[2].closeness, 0, 1e-12, 'TOPSIS 3-alt C_丙')
  assert.ok(
    res3[0].closeness > res3[1].closeness && res3[1].closeness > res3[2].closeness,
    '3-alt: rank reversal 甲 > 乙 > 丙'
  )
})

/* -------------------------------------------------------------------------- *
 * 3. 熵权法（entropy-weight）
 * -------------------------------------------------------------------------- */

test('oracle [entropy-weight]: Shannon entropy weights match 12-supplier case and constant-column boundary', () => {
  const text = cardText('entropy-weight')
  assert.match(text, /98\.5%–99\.2%/)
  assert.match(text, /40–95/)
  assert.match(text, /0\.999999/)
  assert.match(text, /9\.9×10⁻⁷/)
  assert.match(text, /0\.9866/)
  assert.match(text, /0\.0134/)
  assert.match(text, /0\.007%/)
  assert.match(text, /99\.993%/)

  const n = 12
  const passRate = Array.from({ length: n }, (_, i) => 98.5 + (99.2 - 98.5) * (i / (n - 1)))
  const appearance = Array.from({ length: n }, (_, i) => 40 + (95 - 40) * (i / (n - 1)))
  const res = entropyWeights([passRate, appearance])

  assertApprox(res.e[0], 0.999999, 5e-7, 'entropy e1 (pass rate)')
  assertApprox(res.d[0], 9.9e-7, 1e-8, 'divergence d1 = 1 - e1')
  assertApprox(res.e[1], 0.9866, 5e-5, 'entropy e2 (appearance)')
  assertApprox(res.d[1], 0.0134, 5e-5, 'divergence d2 = 1 - e2')
  assertApprox(res.w[0] * 100, 0.007, 5e-4, 'entropy w1 (%)')
  assertApprox(res.w[1] * 100, 99.993, 5e-4, 'entropy w2 (%)')
  assertApprox(res.w[0] + res.w[1], 1, 1e-12, 'entropy weights sum to 1')

  // 常数列 100%：e_j = 1, 1 - e_j = 0, w_j = 0；全常数列分母为 0 未定义
  const constCol = new Array(12).fill(100)
  const mixed = entropyWeights([constCol, appearance])
  assertApprox(mixed.e[0], 1, 1e-12, 'constant column e = 1')
  assertApprox(mixed.d[0], 0, 1e-12, 'constant column d = 0')
  assertApprox(mixed.w[0], 0, 1e-12, 'constant column w = 0')

  const allConst = entropyWeights([constCol, constCol])
  assertApprox(allConst.dSum, 0, 1e-12, 'all-constant dSum ≈ 0')
  assert.ok(Number.isNaN(allConst.w[0]), 'all-constant columns yield undefined weight')
})

/* -------------------------------------------------------------------------- *
 * 4. 整数规划（integer-programming）
 * -------------------------------------------------------------------------- */

test('oracle [integer-programming]: LP intersections, rounding failure, branch enumeration, and infeasibility', () => {
  const card = RICH_CARD_BY_ID['integer-programming']
  const text = cardText('integer-programming')
  assert.match(text, /2x \+ y ≤ 8/)
  assert.match(text, /x \+ 2y ≤ 8/)
  assert.match(text, /3x \+ 2y/)
  assert.match(text, /8\/3/)
  assert.match(text, /40\/3/)
  assert.match(text, /13\.33/)
  assert.match(text, /\(3,\s*2\)/)
  assert.match(text, /x \+ y ≥ 6/)
  assert.match(text, /5\.333/)
  assert.match(text, /0\.003%/)

  // 连续松弛交点求解：2x+y=8 与 x+2y=8
  const [lpX, lpY] = solveLinearSystem(
    [
      [2, 1],
      [1, 2],
    ],
    [8, 8]
  )
  const obj = (x, y) => 3 * x + 2 * y
  const feasibleLP = (x, y) => x >= -1e-12 && y >= -1e-12 && 2 * x + y <= 8 + 1e-12 && x + 2 * y <= 8 + 1e-12
  assertApprox(lpX, 8 / 3, 1e-12, 'LP vertex x')
  assertApprox(lpY, 8 / 3, 1e-12, 'LP vertex y')
  const vertices = [
    [0, 0],
    [4, 0],
    [0, 4],
    [lpX, lpY],
  ].filter(([x, y]) => feasibleLP(x, y))
  const lpOpt = vertices.reduce((best, [x, y]) => (obj(x, y) > best.val ? { x, y, val: obj(x, y) } : best), {
    x: 0,
    y: 0,
    val: -Infinity,
  })
  assertApprox(lpOpt.val, 40 / 3, 1e-12, 'LP optimal value 40/3')
  assertApprox(lpOpt.val, 13.33, 5e-3, 'LP optimal value ≈ 13.33')

  // 四舍五入 (3, 3) 违约
  assert.equal(feasibleLP(Math.round(lpX), Math.round(lpY)), false)
  assert.equal(2 * 3 + 3, 9)

  // 整数点全枚举 + x≤2 / x≥3 分支校验
  const intFeasible = []
  for (let x = 0; x <= 4; x++) {
    for (let y = 0; y <= 4; y++) {
      if (feasibleLP(x, y)) intFeasible.push({ x, y, val: obj(x, y) })
    }
  }
  const bestLeft = intFeasible.filter((p) => p.x <= 2).reduce((a, b) => (b.val > a.val ? b : a))
  const bestRight = intFeasible.filter((p) => p.x >= 3).reduce((a, b) => (b.val > a.val ? b : a))
  const bestGlobal = intFeasible.reduce((a, b) => (b.val > a.val ? b : a))
  assert.deepEqual(bestLeft, { x: 2, y: 3, val: 12 })
  assert.deepEqual(bestRight, { x: 3, y: 2, val: 13 })
  assert.deepEqual(bestGlobal, { x: 3, y: 2, val: 13 })
  assert.equal(bestGlobal.val, Math.floor(lpOpt.val))

  // 新增 x + y >= 6：上界 16/3 ≈ 5.333 < 6，连连续松弛也不可行
  assertApprox(16 / 3, 5.333, 5e-4, 'sum constraint x+y <= 16/3')
  assert.ok(16 / 3 < 6, 'new constraint contradicts sum of resource bounds')
  assert.equal(intFeasible.filter((p) => p.x + p.y >= 6).length, 0)

  // avoidWhen 示例：10,000.3 vs 10,000 相对差 0.003%
  assertApprox(((10000.3 - 10000) / 10000) * 100, 0.003, 1e-6, 'rounding relative error (%)')
  assert.match(card.formula.expr, /\\text\{Gap\}/)
})

/* -------------------------------------------------------------------------- *
 * 5. 凸优化与 KKT（convex）
 * -------------------------------------------------------------------------- */

test('oracle [convex]: Hessian positive definiteness vs non-convex multi-start local minima', () => {
  const setup = RICH_CARD_BY_ID['convex'].coreCase.setup
  assert.match(setup, /\(4,\s*3\)/)
  assert.match(setup, /3\.27,\s*3/)
  assert.match(setup, /2\.63/)
  assert.match(setup, /5\.93,\s*3/)
  assert.match(setup, /6\.44/)

  // 凸函数 f(x1, x2) = (x1 - 4)^2 + 2(x2 - 3)^2，Hessian = diag(2, 4) ≻ 0
  const fConvex = (x1, x2) => (x1 - 4) ** 2 + 2 * (x2 - 3) ** 2
  const gradConvex = (x1, x2) => [2 * (x1 - 4), 4 * (x2 - 3)]
  for (const [s1, s2] of [
    [0, 0],
    [1, 1],
    [7, 1],
    [9, 0.5],
  ]) {
    let x1 = s1
    let x2 = s2
    for (let i = 0; i < 4000; i++) {
      const [g1, g2] = gradConvex(x1, x2)
      x1 -= 0.01 * g1
      x2 -= 0.01 * g2
      // 投影到单纯形 {x1,x2>=0, x1+x2<=10}（此处内部最优，约束均不紧绷）
      if (x1 < 0) x1 = 0
      if (x2 < 0) x2 = 0
      if (x1 + x2 > 10) {
        const shift = (x1 + x2 - 10) / 2
        x1 = Math.max(0, x1 - shift)
        x2 = Math.max(0, x2 - shift)
      }
    }
    assertApprox(x1, 4, 1e-6, `convex x1 from (${s1},${s2})`)
    assertApprox(x2, 3, 1e-6, `convex x2 from (${s1},${s2})`)
    assertApprox(fConvex(x1, x2), 0, 1e-10, `convex min value from (${s1},${s2})`)
    assert.ok(x1 + x2 < 10, 'budget constraint inactive => λ = 0')
  }

  // 非凸函数 g(x1, x2) = (x1 - 4)^2 + 2(x2 - 3)^2 - 3 cos(2x1) + 5
  const gNonConvex = (x1, x2) => fConvex(x1, x2) - 3 * Math.cos(2 * x1) + 5
  const gradNonConvex = (x1, x2) => [2 * (x1 - 4) + 6 * Math.sin(2 * x1), 4 * (x2 - 3)]
  const d2x1 = (x1) => 2 + 12 * Math.cos(2 * x1)

  const descend = (x10, x20) => {
    let x1 = x10
    let x2 = x20
    for (let i = 0; i < 6000; i++) {
      const [g1, g2] = gradNonConvex(x1, x2)
      x1 -= 0.005 * g1
      x2 -= 0.005 * g2
    }
    return { x1, x2, val: gNonConvex(x1, x2), grad: gradNonConvex(x1, x2), h11: d2x1(x1) }
  }

  const m1 = descend(1, 1)
  const m2 = descend(7, 1)
  assertApprox(m1.x1, 3.27, 5e-3, 'non-convex local min 1 x1')
  assertApprox(m1.x2, 3, 1e-6, 'non-convex local min 1 x2')
  assertApprox(m1.val, 2.63, 5e-3, 'non-convex local min 1 value')
  assertApprox(m1.grad[0], 0, 1e-6, 'non-convex m1 satisfies KKT stationarity')
  assert.ok(m1.h11 > 0 && m1.x1 + m1.x2 < 10, 'm1 is strict interior local min')

  assertApprox(m2.x1, 5.93, 5e-3, 'non-convex local min 2 x1')
  assertApprox(m2.x2, 3, 1e-6, 'non-convex local min 2 x2')
  assertApprox(m2.val, 6.44, 5e-3, 'non-convex local min 2 value')
  assertApprox(m2.grad[0], 0, 1e-6, 'non-convex m2 satisfies KKT stationarity')
  assert.ok(m2.h11 > 0 && m2.x1 + m2.x2 < 10, 'm2 is strict interior local min')

  assert.ok(m2.val > m1.val + 3, 'two distinct KKT basins with huge value gap')
})

/* -------------------------------------------------------------------------- *
 * 6. 最短路（shortest-path）+ 交叉对照 batch2LabsMath.js
 * -------------------------------------------------------------------------- */

test('oracle [shortest-path]: independent Dijkstra/Bellman-Ford cross-check batch2LabsMath 5-node preset', () => {
  const setup = RICH_CARD_BY_ID['shortest-path'].coreCase.setup
  assert.match(setup, /5 节点/)
  assert.match(setup, /B→A\(−3\)/)
  assert.match(setup, /S→A→T = 6/)
  assert.match(setup, /S→B→A→T = 4/)
  assert.match(setup, /少 2/)

  const trap = SP_PRESETS.negativeTrap
  assert.equal(SP_NODES.length, 5)
  assert.ok(
    trap.edges.some((e) => e.from === 'B' && e.to === 'A' && e.weight === -3),
    'batch2LabsMath negativeTrap must contain B->A(-3)'
  )

  // 独立实现 vs 实验室源码交叉验证
  const indDij = oracleDijkstra(SP_NODES, trap.edges, trap.source, trap.target)
  const indBF = oracleBellmanFord(SP_NODES, trap.edges, trap.source, trap.target)
  const labCmp = compareShortestPath(SP_NODES, trap.edges, trap.source, trap.target)

  assert.equal(indDij.dist, 6)
  assert.deepEqual(indDij.path, ['S', 'A', 'T'])
  assert.equal(indBF.dist, 4)
  assert.deepEqual(indBF.path, ['S', 'B', 'A', 'T'])
  assert.equal(indBF.hasNegativeCycle, false)

  assert.equal(labCmp.dijkstra.targetDist, indDij.dist)
  assert.deepEqual(labCmp.dijkstra.path, indDij.path)
  assert.equal(labCmp.bellmanFord.targetDist, indBF.dist)
  assert.deepEqual(labCmp.bellmanFord.path, indBF.path)
  assert.equal(labCmp.discrepancy, 2)
  assert.equal(labCmp.status, 'dijkstra-suboptimal')
  assert.equal(labCmp.dijkstraFailed, true)

  // 顺便核查同文件其他 3 个预设（positive / negativeCycle / unreachable）
  const pos = SP_PRESETS.positive
  const posCmp = compareShortestPath(SP_NODES, pos.edges, pos.source, pos.target)
  assert.equal(posCmp.status, 'optimal')
  assert.equal(posCmp.dijkstra.targetDist, oracleBellmanFord(SP_NODES, pos.edges, pos.source, pos.target).dist)

  const cyc = SP_PRESETS.negativeCycle
  const cycCmp = compareShortestPath(SP_NODES, cyc.edges, cyc.source, cyc.target)
  assert.equal(oracleBellmanFord(SP_NODES, cyc.edges, cyc.source, cyc.target).hasNegativeCycle, true)
  assert.equal(cycCmp.status, 'negative-cycle')

  const unr = SP_PRESETS.unreachable
  const unrCmp = compareShortestPath(SP_NODES, unr.edges, unr.source, unr.target)
  assert.equal(oracleBellmanFord(SP_NODES, unr.edges, unr.source, unr.target).dist, Infinity)
  assert.equal(unrCmp.status, 'unreachable')
})

/* -------------------------------------------------------------------------- *
 * 7. 动态规划（dynamic-programming）：0-1 背包枚举 + 交叉对照 DP_PRESETS
 * -------------------------------------------------------------------------- */

test('oracle [dynamic-programming]: brute-force 0-1 knapsack enumeration confirms greedy 7 vs DP 10', () => {
  const setup = RICH_CARD_BY_ID['dynamic-programming'].coreCase.setup
  assert.match(setup, /W = 6/)
  assert.match(setup, /性价比 1\.75/)
  assert.match(setup, /1\.67/)
  assert.match(setup, /停在 7/)
  assert.match(setup, /总价值 10/)
  assert.match(setup, /击败贪心 3 分/)

  const items = [
    { id: 'A', weight: 4, value: 7 },
    { id: 'B', weight: 3, value: 5 },
    { id: 'C', weight: 3, value: 5 },
  ]
  const capacity = 6

  assertApprox(items[0].value / items[0].weight, 1.75, 1e-12, 'ratio A')
  assertApprox(items[1].value / items[1].weight, 1.67, 5e-3, 'ratio B')
  assertApprox(items[2].value / items[2].weight, 1.67, 5e-3, 'ratio C')

  // 全子集 2^3 枚举作为独立真值
  let best = { value: -1, weight: 0, picked: [] }
  for (let mask = 0; mask < 1 << items.length; mask++) {
    let wSum = 0
    let vSum = 0
    const picked = []
    for (let i = 0; i < items.length; i++) {
      if (mask & (1 << i)) {
        wSum += items[i].weight
        vSum += items[i].value
        picked.push(items[i].id)
      }
    }
    if (wSum <= capacity && vSum > best.value) {
      best = { value: vSum, weight: wSum, picked }
    }
  }
  assert.deepEqual(best, { value: 10, weight: 6, picked: ['B', 'C'] })

  // 独立性价比贪心
  const sorted = [...items].sort((a, b) => b.value / b.weight - a.value / a.weight)
  let rem = capacity
  let greedyVal = 0
  const greedyPicked = []
  for (const it of sorted) {
    if (it.weight <= rem) {
      rem -= it.weight
      greedyVal += it.value
      greedyPicked.push(it.id)
    }
  }
  assert.deepEqual(greedyPicked, ['A'])
  assert.equal(greedyVal, 7)
  assert.equal(best.value - greedyVal, 3)

  // 与实验室同源预设交叉对照
  const preset = DP_PRESETS.greedyTrap
  const labCmp = compareDPvsGreedy(preset.items, preset.capacity, 'ratio')
  assert.equal(labCmp.dpResult.totalValue, best.value)
  assert.equal(labCmp.greedyResult.totalValue, greedyVal)
  assert.equal(labCmp.gap, 3)
  assert.deepEqual(
    labCmp.dpResult.selectedItems.map((x) => x.id),
    best.picked
  )
})

/* -------------------------------------------------------------------------- *
 * 8. 量纲分析（dimension）：Buckingham Π 矩阵秩与零空间求解
 * -------------------------------------------------------------------------- */

test('oracle [dimension]: Buckingham Pi matrix rank and nullspace yield T = C*sqrt(l/g) independent of mass', () => {
  const card = RICH_CARD_BY_ID['dimension']
  const text = cardText('dimension')
  assert.match(text, /n=4、r=3、k=1/)
  assert.match(text, /sqrt\(l\/g\)/)
  assert.match(text, /5 vs 0\.05/)
  assert.match(text, /100 倍/)

  // 基本量纲行：[L, M, T]，变量列：[τ(T), l(L), g(L·T^-2), m(M)]
  const dimMatrix = [
    [0, 1, 1, 0], // L
    [0, 0, 0, 1], // M
    [1, 0, -2, 0], // T
  ]
  const n = dimMatrix[0].length
  const { rank } = matrixRank(dimMatrix)
  const k = n - rank
  assert.equal(n, 4)
  assert.equal(rank, 3)
  assert.equal(k, 1)

  const basis = nullspaceBasis(dimMatrix)
  assert.equal(basis.length, 1)
  // 归一化令 τ 的指数为 1：Π = τ^1 · l^(-1/2) · g^(1/2) · m^0
  const pi = basis[0].map((v) => v / basis[0][0])
  assertApprox(pi[0], 1, 1e-12, 'Pi exp(τ)')
  assertApprox(pi[1], -0.5, 1e-12, 'Pi exp(l)')
  assertApprox(pi[2], 0.5, 1e-12, 'Pi exp(g)')
  assertApprox(pi[3], 0, 1e-12, 'Pi exp(m) must be 0')

  // 验证 D · pi = 0（严格无量纲）
  for (let r = 0; r < 3; r++) {
    const expSum = dimMatrix[r].reduce((s, d, c) => s + d * pi[c], 0)
    assertApprox(expSum, 0, 1e-12, `dimensionless check row ${r}`)
  }

  // 百分比与小数混用倍数
  assertApprox(5 / 0.05, 100, 1e-12, '5 vs 0.05 factor')
})

/* -------------------------------------------------------------------------- *
 * 9. 微分方程 SIR（differential-equation）：Euler Δt=5 vs RK4 + 解析峰值
 * -------------------------------------------------------------------------- */

test('oracle [differential-equation]: SIR Euler dt=5 vs RK4 peak/day, exact peak formula, and R0<1 decay', () => {
  const text = cardText('differential-equation')
  assert.match(text, /10,000/)
  assert.match(text, /10 例/)
  assert.match(text, /γ = 0\.2/)
  assert.match(text, /β = 0\.48/)
  assert.match(text, /R_0 = 2\.4/)
  assert.match(text, /41\.7%/)
  assert.match(text, /β 压至 0\.17/)
  assert.match(text, /R_0 = 0\.85/)
  assert.match(text, /Δt = 5/)
  assert.match(text, /2,888/)
  assert.doesNotMatch(text, /2,889/)
  assert.match(text, /第 40 天/)
  assert.match(text, /25\.8 天/)
  assert.match(text, /2,190/)

  const N = 10000
  const I0 = 10
  const S0 = N - I0
  const gamma = 0.2
  const beta = 0.48
  const R0 = beta / gamma
  assertApprox(R0, 2.4, 1e-12, 'R0 unmitigated')
  assertApprox((1 / R0) * 100, 41.7, 0.05, 'threshold 1/R0 (%)')
  assertApprox(1 / gamma, 5, 1e-12, 'average infectious period (days)')

  // 显式欧拉 Δt = 5（γ·Δt = 1）：精确值 t=40 时 I=2888.4633，卡片取整表述为“约 2,888 人”
  assertApprox(gamma * 5, 1, 1e-12, 'Euler stability boundary γ·Δt = 1')
  const euler5 = sirEuler(beta, gamma, N, I0, 5, 80)
  assert.equal(euler5.maxT, 40)
  assert.equal(Math.round(euler5.maxI), 2888, 'SIR Euler dt=5 peak rounds to 2,888 (exact 2888.4633)')
  assertApprox(euler5.maxI, 2888, 0.5, 'SIR Euler dt=5 peak ≈ 2,888 (exact 2888.4633)')
  assert.ok(euler5.maxConservationErr < 1e-9, 'Euler conserves S+I+R=N')

  // RK4 步长 Δt = 0.05 与步长减半 Δt = 0.025 收敛复核
  const rk05 = sirRK4(beta, gamma, N, I0, 0.05, 80)
  const rk025 = sirRK4(beta, gamma, N, I0, 0.025, 80)
  assertApprox(rk05.maxI, rk025.maxI, 0.05, 'RK4 step-halving peak convergence')
  assertApprox(rk05.maxT, rk025.maxT, 0.05, 'RK4 step-halving peak-day convergence')
  assertApprox(rk05.maxT, 25.8, 0.05, 'RK4 peak day ≈ 25.8')
  assertApprox(rk05.maxI, 2190, 0.5, 'RK4 peak infected ≈ 2190')
  assert.ok(rk05.maxConservationErr < 1e-9, 'RK4 conserves S+I+R=N')

  // Kermack-McKendrick 解析峰值公式交叉验证：I_max = I0 + S0 - (N/R0)(1 + ln(R0·S0/N))
  const exactPeak = I0 + S0 - (N / R0) * (1 + Math.log((R0 * S0) / N))
  assertApprox(rk025.maxI, exactPeak, 0.05, 'RK4 matches exact analytical SIR peak')

  // 干预场景 β = 0.17 => R0 = 0.85 < 1，自 t=0 起严格单调衰减
  const betaInt = 0.17
  assertApprox(betaInt / gamma, 0.85, 1e-12, 'R0 intervention')
  const rkInt = sirRK4(betaInt, gamma, N, I0, 0.05, 80)
  assert.equal(rkInt.strictlyDecreasing, true)
  assert.equal(rkInt.maxT, 0)
  assert.equal(rkInt.maxI, I0)
})

/* -------------------------------------------------------------------------- *
 * 10. 马尔可夫链（markov-chain）：线性方程组稳态解 + 吸收态收敛
 * -------------------------------------------------------------------------- */

test('oracle [markov-chain]: linear-system steady state matches power iteration and absorbing convergence', () => {
  const text = cardText('markov-chain')
  assert.match(text, /\[0\.72,\s*0\.22,\s*0\.06\]/)
  assert.match(text, /\[0\.30,\s*0\.50,\s*0\.20\]/)
  assert.match(text, /\[0\.08,\s*0\.22,\s*0\.70\]/)
  assert.match(text, /40\.9%/)
  assert.match(text, /30\.6%/)
  assert.match(text, /28\.5%/)
  assert.match(text, /\[0,\s*0,\s*1\]/)

  const P = [
    [0.72, 0.22, 0.06],
    [0.3, 0.5, 0.2],
    [0.08, 0.22, 0.7],
  ]
  for (let i = 0; i < 3; i++) {
    assertApprox(P[i].reduce((a, b) => a + b, 0), 1, 1e-12, `P row ${i} stochastic`)
  }

  // 解 (P^T - I) π^T = 0，替换末方程为 ∑π_i = 1
  const A = [
    [P[0][0] - 1, P[1][0], P[2][0]],
    [P[0][1], P[1][1] - 1, P[2][1]],
    [1, 1, 1],
  ]
  const piStar = solveLinearSystem(A, [0, 0, 1])
  assertApprox(piStar[0] * 100, 40.9, 0.05, 'Markov π*_0 (%)')
  assertApprox(piStar[1] * 100, 30.6, 0.05, 'Markov π*_1 (%)')
  assertApprox(piStar[2] * 100, 28.5, 0.05, 'Markov π*_2 (%)')
  const residual = rowVecMatMul(piStar, P)
  for (let j = 0; j < 3; j++) assertApprox(residual[j], piStar[j], 1e-12, `π*P = π* col ${j}`)

  // 多初值迭代 25 期与 100 期收敛核查
  for (const init of [
    [1, 0, 0],
    [0.1, 0.2, 0.7],
    [0.34, 0.33, 0.33],
  ]) {
    let v = [...init]
    for (let t = 1; t <= 25; t++) v = rowVecMatMul(v, P)
    const l1At25 = v.reduce((s, x, i) => s + Math.abs(x - piStar[i]), 0)
    assert.ok(l1At25 < 1e-4, `init ${init} should converge within 25 steps, got L1=${l1At25}`)
    for (let t = 26; t <= 100; t++) v = rowVecMatMul(v, P)
    const l1At100 = v.reduce((s, x, i) => s + Math.abs(x - piStar[i]), 0)
    assert.ok(l1At100 < 1e-12, `init ${init} exact steady state at t=100`)
  }

  // 吸收态矩阵：关闭召回，第 3 行改为 [0, 0, 1]
  const Pabs = [
    [0.72, 0.22, 0.06],
    [0.3, 0.5, 0.2],
    [0, 0, 1],
  ]
  let vAbs = [1, 0, 0]
  for (let t = 0; t < 200; t++) vAbs = rowVecMatMul(vAbs, Pabs)
  assertApprox(vAbs[0], 0, 1e-8, 'absorbing state π_0 -> 0')
  assertApprox(vAbs[1], 0, 1e-8, 'absorbing state π_1 -> 0')
  assertApprox(vAbs[2], 1, 1e-8, 'absorbing state π_2 -> 1')

  // 基本矩阵 (I - Q) t = 1，核查从高活跃出发的期望吸收步数为有限正数
  const tMean = solveLinearSystem(
    [
      [1 - 0.72, -0.22],
      [-0.3, 1 - 0.5],
    ],
    [1, 1]
  )
  assert.ok(tMean[0] > 0 && Number.isFinite(tMean[0]), 'finite expected steps to churn from high-active')
  assert.ok(tMean[1] > 0 && Number.isFinite(tMean[1]), 'finite expected steps to churn from low-active')
})

/* -------------------------------------------------------------------------- *
 * 11. 蒙特卡洛（monte-carlo）：双正态解析失效概率 + 抽样交叉核验
 * -------------------------------------------------------------------------- */

test('oracle [monte-carlo]: exact bivariate normal failure probability for r=0, 0.55, -0.50 and SE scaling', () => {
  const text = cardText('monte-carlo')
  assert.match(text, /N\(100,\s*12²\)/)
  assert.match(text, /N\(80,\s*10²\)/)
  assert.match(text, /10\.02%/)
  assert.match(text, /2\.94%/)
  assert.match(text, /14\.73%/)

  const muR = 100
  const sdR = 12
  const muS = 80
  const sdS = 10
  const cases = [
    { r: 0, expectedPct: 10.02 },
    { r: 0.55, expectedPct: 2.94 },
    { r: -0.5, expectedPct: 14.73 },
  ]

  for (const { r, expectedPct } of cases) {
    const muD = muR - muS
    const sdD = Math.sqrt(sdR ** 2 + sdS ** 2 - 2 * r * sdR * sdS)
    const pFailPct = normalCdf(-muD / sdD) * 100
    assertApprox(pFailPct, expectedPct, 0.005, `P(R<S) at r=${r}`)
  }

  // 独立 Cholesky 相关联合抽样（确定性种子）交叉验证 r = -0.50
  const rng = seededMulberry32(20270102)
  const r = -0.5
  const N = 40000
  let failCount = 0
  for (let i = 0; i < N; i += 2) {
    const u1 = Math.max(rng(), 1e-12)
    const u2 = rng()
    const z1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    const z2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2)
    const R = muR + sdR * z1
    const S = muS + sdS * (r * z1 + Math.sqrt(1 - r * r) * z2)
    if (R < S) failCount++

    const u3 = Math.max(rng(), 1e-12)
    const u4 = rng()
    const z3 = Math.sqrt(-2 * Math.log(u3)) * Math.cos(2 * Math.PI * u4)
    const z4 = Math.sqrt(-2 * Math.log(u3)) * Math.sin(2 * Math.PI * u4)
    const R2 = muR + sdR * z3
    const S2 = muS + sdS * (r * z3 + Math.sqrt(1 - r * r) * z4)
    if (R2 < S2) failCount++
  }
  const pHat = failCount / N
  const se = Math.sqrt((pHat * (1 - pHat)) / N)
  assert.ok(Math.abs(pHat - 0.147254) < 4 * se, `MC estimate ${pHat} consistent with exact 0.147254`)

  // 误差收敛阶 1/√N
  assertApprox(1 / Math.sqrt(4), 0.5, 1e-12, '4x N halves SE')
  assertApprox(1 / Math.sqrt(100), 0.1, 1e-12, '100x N shrinks SE by 10x')
})

/* -------------------------------------------------------------------------- *
 * 12. 排队论（queuing-theory）：M/M/1 Wq, Lq, Little 定律与 ρ>1 误代负数
 * -------------------------------------------------------------------------- */

test('oracle [queuing-theory]: M/M/1 Wq, Lq, spike ratio, and rho>1 negative nonsense substitution', () => {
  const text = cardText('queuing-theory')
  assert.match(text, /μ = 20/)
  assert.match(text, /λ = 14/)
  assert.match(text, /0\.70/)
  assert.match(text, /0\.1167/)
  assert.match(text, /7\.0 分钟/)
  assert.match(text, /1\.63/)
  assert.match(text, /18\.4/)
  assert.match(text, /0\.92/)
  assert.match(text, /0\.575/)
  assert.match(text, /34\.5 分钟/)
  assert.match(text, /4\.93 倍/)
  assert.match(text, /10\.58/)
  assert.match(text, /λ = 21/)
  assert.match(text, /1\.05/)
  assert.match(text, /−1\.05/)
  assert.match(text, /−63 分钟/)

  const mm1 = (lambda, mu) => {
    const rho = lambda / mu
    const Wq = rho / (mu * (1 - rho))
    const Lq = lambda * Wq
    const W = Wq + 1 / mu
    const L = lambda * W
    return { rho, Wq, WqMin: Wq * 60, Lq, W, L, valid: rho < 1 }
  }

  const normal = mm1(14, 20)
  assert.equal(normal.valid, true)
  assertApprox(normal.rho, 0.7, 1e-12, 'normal ρ')
  assertApprox(normal.Wq, 0.1167, 5e-5, 'normal Wq (hours)')
  assertApprox(normal.WqMin, 7.0, 1e-9, 'normal Wq (min)')
  assertApprox(normal.Lq, 1.63, 5e-3, 'normal Lq')
  assertApprox(normal.L, normal.Lq + normal.rho, 1e-12, 'Little identity L = Lq + ρ')

  const peak = mm1(18.4, 20)
  assert.equal(peak.valid, true)
  assertApprox(peak.rho, 0.92, 1e-12, 'peak ρ')
  assertApprox(peak.Wq, 0.575, 1e-12, 'peak Wq (hours)')
  assertApprox(peak.WqMin, 34.5, 1e-9, 'peak Wq (min)')
  assertApprox(peak.Lq, 10.58, 1e-12, 'peak Lq')
  assertApprox(peak.L, peak.Lq + peak.rho, 1e-12, 'peak Little identity')
  assertApprox(peak.Wq / normal.Wq, 4.93, 5e-3, 'peak / normal Wq ratio')

  // 过载误代：ρ = 1.05 与 ρ = 1.10
  const overload = mm1(21, 20)
  assert.equal(overload.valid, false)
  assertApprox(overload.rho, 1.05, 1e-12, 'overload ρ')
  assertApprox(overload.Wq, -1.05, 1e-12, 'overload invalid Wq (hours)')
  assertApprox(overload.WqMin, -63, 1e-9, 'overload invalid Wq (min)')
  assert.equal(mm1(22, 20).valid, false)
  assert.ok(mm1(22, 20).Wq < 0, 'ρ=1.10 also yields invalid negative Wq')
})
