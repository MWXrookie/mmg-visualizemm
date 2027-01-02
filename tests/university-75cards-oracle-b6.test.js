/**
 * 大学 75 卡独立纯 JS 数学对拍测试（W9 / 批次 B6，13 张卡）
 *
 * 从 ../web/src/university/cards-rich/index.js 导入现役 RICH_CARD_BY_ID：
 *   - batch2-cards.js（7）：weighted, sensitivity, linear-programming,
 *     genetic-algorithm, routing, robust, indicator-system
 *   - batch3-cards.js（6）：balance-equations, roots, finite-difference,
 *     interpolation, scenarios, discrete-events
 *
 * 原则：全部数学复算使用独立纯 JS 算法，严禁复用前端被测卡片实现；
 * discrete-events 交叉调用 batch4LabsMath.js 验证 12/50 组 CRN 与无换班基线。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'
import {
  DES_PRESETS,
  simulateTandemEvents,
  runTandemEnsemble,
} from '../web/src/university/batch4LabsMath.js'

const BATCH2_TARGET_IDS = [
  'weighted',
  'sensitivity',
  'linear-programming',
  'genetic-algorithm',
  'routing',
  'robust',
  'indicator-system',
]

const BATCH3_TARGET_IDS = [
  'balance-equations',
  'roots',
  'finite-difference',
  'interpolation',
  'scenarios',
  'discrete-events',
]

const ALL_TARGET_IDS = [...BATCH2_TARGET_IDS, ...BATCH3_TARGET_IDS]

function assertClose(actual, expected, tol, label) {
  assert.ok(Number.isFinite(actual), `${label}: 实际值非有限数 (${actual})`)
  assert.ok(Number.isFinite(expected), `${label}: 期望值非有限数 (${expected})`)
  const diff = Math.abs(actual - expected)
  assert.ok(diff <= tol, `${label}: 实际=${actual} 期望=${expected} 偏差=${diff} > 容差=${tol}`)
}

function mean(arr) {
  return arr.reduce((s, v) => s + v, 0) / arr.length
}

function collectText(node) {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(collectText).join('\n')
  if (node && typeof node === 'object') return Object.values(node).map(collectText).join('\n')
  return ''
}

function factorialBigInt(n) {
  let acc = 1n
  for (let i = 2n; i <= BigInt(n); i++) acc *= i
  return acc
}

function enumerateHalfSpaceVertices2D(inequalities, eps = 1e-9) {
  // 不等式形式：a*x + b*y <= c
  const pts = []
  for (let i = 0; i < inequalities.length; i++) {
    for (let j = i + 1; j < inequalities.length; j++) {
      const [a1, b1, c1] = inequalities[i]
      const [a2, b2, c2] = inequalities[j]
      const det = a1 * b2 - a2 * b1
      if (Math.abs(det) < 1e-12) continue
      const x = (c1 * b2 - c2 * b1) / det
      const y = (a1 * c2 - a2 * c1) / det
      const feasible = inequalities.every(([a, b, c]) => a * x + b * y <= c + eps)
      if (!feasible) continue
      if (!pts.some((p) => Math.hypot(p.x - x, p.y - y) < 1e-7)) {
        pts.push({ x, y })
      }
    }
  }
  return pts
}

function lagrangeEval(xs, ys, x) {
  let sum = 0
  for (let i = 0; i < xs.length; i++) {
    let basis = 1
    for (let j = 0; j < xs.length; j++) {
      if (i !== j) basis *= (x - xs[j]) / (xs[i] - xs[j])
    }
    sum += ys[i] * basis
  }
  return sum
}

function piecewiseLinearEval(xs, ys, x) {
  if (x <= xs[0]) return ys[0]
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1]
  for (let i = 0; i < xs.length - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const t = (x - xs[i]) / (xs[i + 1] - xs[i])
      return ys[i] + t * (ys[i + 1] - ys[i])
    }
  }
  return ys[ys.length - 1]
}

function simpsonIntegrate(fn, a, b, nEven = 6000) {
  const n = nEven % 2 === 0 ? nEven : nEven + 1
  const h = (b - a) / n
  let s = fn(a) + fn(b)
  for (let i = 1; i < n; i++) {
    s += (i % 2 === 0 ? 2 : 4) * fn(a + i * h)
  }
  return (s * h) / 3
}

function minMaxWeightedScores(rows, weights, isBenefit) {
  const p = weights.length
  const mins = Array.from({ length: p }, (_, j) => Math.min(...rows.map((r) => r[j])))
  const maxs = Array.from({ length: p }, (_, j) => Math.max(...rows.map((r) => r[j])))
  return rows.map((row) => {
    let score = 0
    for (let j = 0; j < p; j++) {
      const span = maxs[j] - mins[j]
      assert.ok(span > 0, `指标 ${j} 极差必须大于 0`)
      const norm = isBenefit[j]
        ? (row[j] - mins[j]) / span
        : (maxs[j] - row[j]) / span
      assert.ok(norm >= -1e-12 && norm <= 1 + 1e-12)
      score += weights[j] * norm
    }
    return score
  })
}

function mstPrimLength(coords) {
  const n = coords.length
  const visited = new Array(n).fill(false)
  const minDist = new Array(n).fill(Infinity)
  minDist[0] = 0
  let total = 0
  for (let iter = 0; iter < n; iter++) {
    let u = -1
    for (let i = 0; i < n; i++) {
      if (!visited[i] && (u === -1 || minDist[i] < minDist[u])) u = i
    }
    visited[u] = true
    total += minDist[u]
    for (let v = 0; v < n; v++) {
      if (!visited[v]) {
        const d = Math.hypot(coords[u][0] - coords[v][0], coords[u][1] - coords[v][1])
        if (d < minDist[v]) minDist[v] = d
      }
    }
  }
  return total
}

function tourLength(coords, tour) {
  let len = 0
  for (let i = 0; i < tour.length; i++) {
    const a = coords[tour[i]]
    const b = coords[tour[(i + 1) % tour.length]]
    len += Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  return len
}

function twoOptImprove(coords, initTour) {
  let tour = [...initTour]
  let improved = true
  while (improved) {
    improved = false
    const best = tourLength(coords, tour)
    outer: for (let i = 0; i < tour.length - 1; i++) {
      for (let k = i + 2; k < tour.length; k++) {
        if (i === 0 && k === tour.length - 1) continue
        const cand = [
          ...tour.slice(0, i + 1),
          ...tour.slice(i + 1, k + 1).reverse(),
          ...tour.slice(k + 1),
        ]
        if (tourLength(coords, cand) < best - 1e-12) {
          tour = cand
          improved = true
          break outer
        }
      }
    }
  }
  return tour
}

function cond2Of2x2(A) {
  // 计算 A^T A 的特征值 σ_max^2, σ_min^2
  const [[a, b], [c, d]] = A
  const g11 = a * a + c * c
  const g12 = a * b + c * d
  const g22 = b * b + d * d
  const tr = g11 + g22
  const det = g11 * g22 - g12 * g12
  const disc = Math.sqrt(Math.max(0, tr * tr - 4 * det))
  const lamMax = (tr + disc) / 2
  const lamMin = (tr - disc) / 2
  return {
    sigmaMax: Math.sqrt(lamMax),
    sigmaMin: Math.sqrt(lamMin),
    cond2: Math.sqrt(lamMax / lamMin),
  }
}

test('注册表核验：13 张目标卡均存在于 RICH_CARD_BY_ID 且来源批次 schema 正确', () => {
  for (const id of ALL_TARGET_IDS) {
    assert.ok(RICH_CARD_BY_ID[id], `RICH_CARD_BY_ID 缺少卡片: ${id}`)
    assert.equal(RICH_CARD_BY_ID[id].id, id)
  }
  for (const id of BATCH2_TARGET_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card.transferPractice, `${id} 应命中 batch2-cards.js（含 transferPractice）`)
    assert.equal(typeof card.origin?.summary, 'string', `${id} 应含 batch2 origin.summary`)
    assert.equal(typeof card.formula, 'string', `${id} 应含 batch2 字符串 formula`)
  }
  for (const id of BATCH3_TARGET_IDS) {
    const card = RICH_CARD_BY_ID[id]
    assert.ok(card.practice, `${id} 应命中 batch3-cards.js（含 practice）`)
    assert.equal(typeof card.origin?.body, 'string', `${id} 应含 batch3 origin.body`)
    assert.equal(typeof card.formula?.expr, 'string', `${id} 应含 batch3 formula.expr`)
  }
})

test('weighted：极差归一化秩反转与区间型指标正向化', () => {
  const card = RICH_CARD_BY_ID['weighted']
  const text = collectText(card)

  const twoScores = minMaxWeightedScores([[90, 60], [80, 75]], [0.5, 0.5], [true, true])
  assertClose(twoScores[0], 0.5, 1e-12, '两方案甲得分')
  assertClose(twoScores[1], 0.5, 1e-12, '两方案乙得分')

  const threeScores = minMaxWeightedScores(
    [[90, 60], [80, 75], [10, 58]],
    [0.5, 0.5],
    [true, true],
  )
  assertClose(threeScores[0], 0.5 * 1 + 0.5 * (2 / 17), 1e-12, '三方案甲得分')
  assertClose(threeScores[1], 0.5 * (70 / 80) + 0.5 * 1, 1e-12, '三方案乙得分')
  assertClose(threeScores[2], 0, 1e-12, '三方案丙得分')
  assertClose(Number(threeScores[0].toFixed(3)), 0.559, 1e-12, '甲三位小数')
  assertClose(Number(threeScores[1].toFixed(3)), 0.938, 1e-12, '乙三位小数')
  assert.ok(threeScores[1] > threeScores[0], '新增垫底丙后乙必须反超甲（秩反转）')

  // 极小型正向化验证：成本越低得分越高
  const costScores = minMaxWeightedScores([[10], [20], [50]], [1], [false])
  assert.deepEqual(costScores, [1, 0.75, 0])

  // 迁移练习：区间型 [22, 26], 允许界 [16, 32] (M = 6)
  const intervalScore = (x, lo = 22, hi = 26, a = 16, b = 32) => {
    const M = Math.max(lo - a, b - hi)
    if (x >= lo && x <= hi) return 1
    if (x < lo && x >= a) return 1 - (lo - x) / M
    if (x > hi && x <= b) return 1 - (x - hi) / M
    return 0
  }
  assertClose(intervalScore(24), 1.0, 1e-12, 'A(24℃)')
  assertClose(intervalScore(19), 0.5, 1e-12, 'B(19℃)')
  assertClose(intervalScore(30), 1 / 3, 1e-12, 'C(30℃)')

  for (const token of ['0.50', '0.559', '0.938', '1.00', '0.33']) {
    assert.ok(text.includes(token), `weighted 卡片文本应含关键数值 ${token}`)
  }
})

test('sensitivity：临界权重 w*=0.50、翻转区间与帕累托支配筛选', () => {
  const card = RICH_CARD_BY_ID['sensitivity']
  const text = collectText(card)

  const A = [90, 60]
  const B = [70, 80]
  const C = [85, 75]
  const D = [65, 78]

  const score = (pt, w) => w * pt[0] + (1 - w) * pt[1]
  const wStar = (B[1] - A[1]) / ((A[0] - B[0]) + (B[1] - A[1]))
  assertClose(wStar, 0.5, 1e-12, '甲乙临界权重 w*')
  assertClose(score(A, wStar), 75, 1e-12, 'S_甲(0.50)')
  assertClose(score(B, wStar), 75, 1e-12, 'S_乙(0.50)')

  assert.ok(score(B, 0.4) > score(A, 0.4), 'w=0.40 应选乙')
  assert.ok(score(A, 0.6) > score(B, 0.6), 'w=0.60 应选甲')
  for (let w = 0.55; w <= 0.650001; w += 0.01) {
    assert.ok(score(A, w) > score(B, w), `w=${w.toFixed(2)} 应恒选甲`)
  }

  // 帕累托支配检测：a 支配 b 当且仅当两项不劣且至少一项严格更优
  const dominates = (p, q) => p[0] >= q[0] && p[1] >= q[1] && (p[0] > q[0] || p[1] > q[1])
  const pool = [
    { name: '甲', v: A },
    { name: '乙', v: B },
    { name: '丙', v: C },
    { name: '丁', v: D },
  ]
  const dominated = pool.filter((q) => pool.some((p) => p !== q && dominates(p.v, q.v)))
  const frontier = pool.filter((q) => !dominated.includes(q))
  assert.deepEqual(dominated.map((x) => x.name), ['丁'], '仅有丁被帕累托支配')
  assert.ok(dominates(B, D), '乙(70,80) 严格支配 丁(65,78)')
  assert.deepEqual(frontier.map((x) => x.name), ['甲', '乙', '丙'])
  assertClose(score(C, 0.5), 80, 1e-12, 'w=0.50 时丙得分 80')
  assert.ok(score(C, 0.5) > score(A, 0.5) && score(C, 0.5) > score(B, 0.5))
  assert.equal(Math.min(...pool.map((x) => x.v[0])), 65, '保留丁会拉低便利维度最小值到 65')

  for (const token of ['0.50', '0.40', '0.60', 'S_丙=80']) {
    assert.ok(text.includes(token), `sensitivity 卡片文本应含 ${token}`)
  }
})

test('linear-programming：5 顶点枚举、a=3/a=2 最优解、对偶影子价格与整数点计数', () => {
  const card = RICH_CARD_BY_ID['linear-programming']
  const text = collectText(card)

  const baseConstraints = (bSum = 8, bX = 5, bY = 6) => [
    [1, 1, bSum],
    [1, 0, bX],
    [0, 1, bY],
    [-1, 0, 0],
    [0, -1, 0],
  ]
  const solve = (a, bSum = 8, bX = 5, bY = 6) => {
    const verts = enumerateHalfSpaceVertices2D(baseConstraints(bSum, bX, bY))
    const scored = verts.map((p) => ({ ...p, z: a * p.x + 2 * p.y }))
    const maxZ = Math.max(...scored.map((p) => p.z))
    const optVerts = scored.filter((p) => Math.abs(p.z - maxZ) < 1e-9)
    return { verts, maxZ, optVerts }
  }

  // 1) 恰好 5 个顶点
  const res3 = solve(3)
  assert.equal(res3.verts.length, 5, '可行域必须恰好有 5 个顶点')
  const expectedVerts = [[0, 0], [5, 0], [5, 3], [2, 6], [0, 6]]
  for (const [ex, ey] of expectedVerts) {
    assert.ok(
      res3.verts.some((v) => Math.hypot(v.x - ex, v.y - ey) < 1e-9),
      `缺少顶点 (${ex}, ${ey})`,
    )
  }

  // 2) a=3 唯一最优 (5,3), Z=21, y<=6 松弛 3
  assert.equal(res3.optVerts.length, 1, 'a=3 时最优顶点唯一')
  assertClose(res3.optVerts[0].x, 5, 1e-9, 'a=3 x*')
  assertClose(res3.optVerts[0].y, 3, 1e-9, 'a=3 y*')
  assertClose(res3.maxZ, 21, 1e-9, 'a=3 Z*')
  assertClose(6 - res3.optVerts[0].y, 3, 1e-9, 'y<=6 松弛量')

  // 3) a=2 最优线段 (2,6)-(5,3), Z=16, 4 组整数解
  const res2 = solve(2)
  assertClose(res2.maxZ, 16, 1e-9, 'a=2 Z*')
  assert.equal(res2.optVerts.length, 2, 'a=2 时有两个最优端点')
  const intPts = []
  for (let x = 0; x <= 5; x++) {
    for (let y = 0; y <= 6; y++) {
      if (x + y <= 8 && Math.abs(2 * x + 2 * y - 16) < 1e-9) intPts.push([x, y])
    }
  }
  assert.deepEqual(intPts, [[2, 6], [3, 5], [4, 4], [5, 3]], 'a=2 最优线段上恰有 4 组整数解')

  // 4) 影子价格与强对偶：y* = (2, 1, 0)
  const dualY = [2, 1, 0]
  assert.ok(dualY[0] + dualY[1] >= 3 - 1e-12 && dualY[0] >= 2 - 1e-12)
  assertClose(8 * dualY[0] + 5 * dualY[1] + 6 * dualY[2], res3.maxZ, 1e-9, '强对偶 b^T y* = Z*')
  for (const d of [1, 2, 3]) {
    assertClose(solve(3, 8 + d, 5, 6).maxZ - res3.maxZ, 2 * d, 1e-9, `总配额 +${d} 增量`)
    assertClose(solve(3, 8, 5, 6 + d).maxZ - res3.maxZ, 0, 1e-9, `乙上限 +${d} 增量`)
  }
  // Δ = 5 时撞上 y<=6 上界，最后 2 吨浪费、净亏 3 万元
  const resD5 = solve(3, 13, 5, 6)
  assertClose(resD5.optVerts[0].x, 5, 1e-9, 'Δ=5 x*')
  assertClose(resD5.optVerts[0].y, 6, 1e-9, 'Δ=5 y*')
  assertClose(resD5.maxZ, 27, 1e-9, 'Δ=5 Z*')
  assertClose((resD5.maxZ - res3.maxZ) - 5 * 1.5, -1.5, 1e-9, '总买 5 吨收益 +6 成本 7.5 净亏 1.5 万元（其中最后 2 吨净亏 3 万元）')
  assertClose(0 - 2 * 1.5, -3, 1e-9, '最后 2 吨净亏 3 万元')

  for (const token of ['(5, 3)', '(2, 6)', 'Z = 21', 'Z = 16', '4 组整数解', '净亏 3 万元']) {
    assert.ok(text.includes(token), `linear-programming 卡片文本应含 ${token}`)
  }
})

test('genetic-algorithm：6 件物品 2^6=64 全穷举与 0-1 背包 DP 对账', () => {
  const card = RICH_CARD_BY_ID['genetic-algorithm']
  const text = collectText(card)

  const weights = [2, 3, 4, 5, 6, 7]
  const values = [4, 5, 8, 9, 12, 13]
  const cap = 12
  const n = weights.length
  const total = 1 << n
  assert.equal(total, 64)

  let bestV = -Infinity
  let optimalMasks = []
  let hasFeasible22 = false
  let feasibleCount = 0

  for (let mask = 0; mask < total; mask++) {
    let w = 0
    let v = 0
    const bits = []
    for (let i = 0; i < n; i++) {
      const bit = (mask >> (n - 1 - i)) & 1
      bits.push(bit)
      if (bit) {
        w += weights[i]
        v += values[i]
      }
    }
    if (w <= cap) {
      feasibleCount++
      if (v === 22) hasFeasible22 = true
      if (v > bestV) {
        bestV = v
        optimalMasks = [{ bits, w, v }]
      } else if (v === bestV) {
        optimalMasks.push({ bits, w, v })
      }
    }
  }

  assert.ok(feasibleCount > 0 && feasibleCount < total)
  assert.equal(bestV, 24, '全局最优价值应为 24')
  assert.equal(optimalMasks.length, 1, '最优解必须唯一')
  assert.deepEqual(optimalMasks[0].bits, [1, 0, 1, 0, 1, 0], '唯一最优组合应为 [1,0,1,0,1,0]')
  assert.equal(optimalMasks[0].w, 12, '最优组合重量应为 12')
  assert.ok(hasFeasible22, '应存在价值 22 的可行次优解')

  // 独立 DP 复核
  const dp = new Array(cap + 1).fill(0)
  for (let i = 0; i < n; i++) {
    for (let c = cap; c >= weights[i]; c--) {
      dp[c] = Math.max(dp[c], dp[c - weights[i]] + values[i])
    }
  }
  assert.equal(dp[cap], 24, 'DP 结果应与穷举一致')

  for (const token of ['64', '[1, 0, 1, 0, 1, 0]', '2+4+6=12', '4+8+12=24']) {
    assert.ok(text.includes(token), `genetic-algorithm 卡片文本应含 ${token}`)
  }
})

test('routing：回路组合爆炸、节约率、MST 间隙、装箱上取整与 2-opt 几何不增性', () => {
  const card = RICH_CARD_BY_ID['routing']
  const text = collectText(card)

  const tours10 = factorialBigInt(9) / 2n
  const tours30 = factorialBigInt(29) / 2n
  assert.equal(tours10, 181440n)
  assert.ok(tours30 >= 10n ** 30n && tours30 < 10n ** 31n, 'n=30 对称 TSP 回路数应为 10^30 量级')

  const greedy = 4.6
  const twoOpt = 3.8
  const mstLb = 3.4
  const savingPct = ((greedy - twoOpt) / greedy) * 100
  const gapOverLbPct = ((twoOpt - mstLb) / mstLb) * 100
  const gapOverSolPct = ((twoOpt - mstLb) / twoOpt) * 100
  assertClose(savingPct, 17.3913043478, 1e-6, '2-opt 节距百分比')
  assertClose(Number(savingPct.toFixed(1)), 17.4, 1e-12, '节距保留一位小数')
  assertClose(gapOverLbPct, 11.7647058824, 1e-6, '相对 MST 下界间隙 (Z-LB)/LB')
  assertClose(Number(gapOverLbPct.toFixed(1)), 11.8, 1e-12, '间隙保留一位小数')
  assert.ok(gapOverSolPct <= gapOverLbPct, '(Z-LB)/Z <= (Z-LB)/LB')

  // 装箱容量下界与单点不可行检查
  assert.equal(Math.ceil(21 / 8), 3, '21 吨 / 8 吨上取整应为 3 辆')
  assert.ok(4 > Math.ceil(21 / 8))
  assert.ok(9 > 8, '单点需求 9 吨超单车限重 8 吨则不可行')

  // 独立 6 点带 X 交叉回路：2-opt 必严格缩短且长度 >= MST 下界
  const coords = [[0, 0], [3, 0], [3, 2], [2, 3], [0, 3], [1, 1]]
  const crossingTour = [0, 2, 1, 4, 3, 5]
  const lBefore = tourLength(coords, crossingTour)
  const improvedTour = twoOptImprove(coords, crossingTour)
  const lAfter = tourLength(coords, improvedTour)
  const lMst = mstPrimLength(coords)
  assert.ok(lAfter < lBefore, '2-opt 应严格缩短带交叉路径')
  assert.ok(lAfter >= lMst - 1e-12, '可行回路长度必须 >= MST 下界')

  for (const token of ['4.6 km', '3.8 km', '17.4%', '3.4 km', '11.8%', 'ceil(21/8) = 3']) {
    assert.ok(text.includes(token), `routing 卡片文本应含 ${token}`)
  }
})

test('robust：报童分位 0.80、数值积分期望最优、稳健溢价与极小化极大遗憾', () => {
  const card = RICH_CARD_BY_ID['robust']
  const text = collectText(card)

  const a = 80
  const b = 140
  const meanD = (a + b) / 2
  const c = 5000 // 提前采购单价（残值 0 => Co = 5000）
  const e = 25000 // 紧急调运单价（Cu = e - c = 20000）
  const co = c
  const cu = e - c

  assertClose(meanD, 110, 1e-12, '均匀分布均值')
  assertClose(cu / co, 4, 1e-12, '净错配代价比 4:1')
  const critQ = cu / (cu + co)
  assertClose(critQ, 0.8, 1e-12, '报童临界分位')
  const qStar = a + critQ * (b - a)
  assertClose(qStar, 128, 1e-12, '最优备货量 Q*')

  const expectedCostAnalytic = (Q) => c * Q + e * ((b - Q) ** 2) / (2 * (b - a))
  const expectedCostNumeric = (Q) =>
    simpsonIntegrate((d) => (c * Q + e * Math.max(0, d - Q)) / (b - a), a, b, 6000)

  for (const Q of [110, 127, 128, 129, 140]) {
    assertClose(expectedCostNumeric(Q), expectedCostAnalytic(Q), 1e-2, `Q=${Q} 数值积分 vs 解析式`)
  }
  assert.ok(expectedCostNumeric(128) < expectedCostNumeric(110), 'Q=128 期望成本应低于名义 Q=110')
  assert.ok(expectedCostNumeric(128) < expectedCostNumeric(127), 'Q=128 期望成本应低于 Q=127')
  assert.ok(expectedCostNumeric(128) < expectedCostNumeric(129), 'Q=128 期望成本应低于 Q=129')
  assert.ok(expectedCostNumeric(128) < expectedCostNumeric(140), 'Q=128 期望成本应低于稳健 Q=140')

  // 名义与稳健成本对照
  const nomProcure = 110 * c
  const nomExpedite = (135 - 110) * e
  assertClose(nomProcure, 550000, 1e-9, '名义采购 55 万')
  assertClose(nomExpedite, 625000, 1e-9, '缺油紧急调运 62.5 万')
  assertClose(nomProcure + nomExpedite, 1175000, 1e-9, '名义遭遇 135 吨总计 117.5 万')

  const robProcure = 140 * c
  assertClose(robProcure, 700000, 1e-9, '稳健采购 70 万')
  assertClose(robProcure - nomProcure, 150000, 1e-9, '稳健溢价 15 万')

  // 遗憾值核算（相对事后完全信息成本 c*D）
  const maxRegret = (Q) => Math.max(co * (Q - a), cu * (b - Q))
  assertClose(maxRegret(110), 600000, 1e-9, 'Q=110 最大遗憾')
  assertClose(maxRegret(140), 300000, 1e-9, 'Q=140 最大遗憾')
  assertClose(maxRegret(128), 240000, 1e-9, 'Q=128 最大遗憾（两端相等 = 24 万）')
  assertClose(co * (128 - a), cu * (b - 128), 1e-9, 'Q=128 时多囤/少囤极值遗憾平衡')

  for (const token of ['0.80', '128 吨', '55 万', '62.5 万', '117.5 万', '70 万', '15 万']) {
    assert.ok(text.includes(token), `robust 卡片文本应含 ${token}`)
  }
})

test('indicator-system：结构、引用与候选淘汰计数不变量', () => {
  const card = RICH_CARD_BY_ID['indicator-system']
  assert.equal(card.depth, 'light')
  assert.equal(card.hasLab, false)
  assert.ok(Array.isArray(card.premises) && card.premises.length >= 1)
  assert.ok(Array.isArray(card.symbols) && card.symbols.length === 3)
  assert.equal(new Set(card.symbols.map((s) => s.sym)).size, card.symbols.length, 'symbols 不可重复')
  assert.ok(Array.isArray(card.boundaries?.useWhen) && card.boundaries.useWhen.length >= 2)
  assert.ok(Array.isArray(card.boundaries?.avoidWhen) && card.boundaries.avoidWhen.length >= 2)
  assert.ok(Array.isArray(card.boundaries?.compareWith) && card.boundaries.compareWith.length === 2)
  for (const cmp of card.boundaries.compareWith) {
    assert.ok(RICH_CARD_BY_ID[cmp.id], `compareWith 目标卡 ${cmp.id} 必须存在于注册表`)
  }
  assert.ok(Array.isArray(card.pitfalls) && card.pitfalls.length >= 2)
  assert.equal(card.transferPractice?.skippable, true)
  assert.equal(card.transferPractice?.reasoningCollapsedByDefault, true)

  // 案例计数不变量：12 个备选淘汰 3 个违约点剩 9 个，选 3 个可行
  const total = 12
  const disqualified = 3
  const feasible = total - disqualified
  const pick = 3
  assert.equal(feasible, 9)
  assert.ok(pick >= 1 && pick <= feasible && feasible <= total)
  const text = collectText(card)
  assert.ok(text.includes('12 个备选点') && text.includes('淘汰 3 处') && text.includes('余下 9 处'))
})

test('balance-equations：存量守恒差值、稳态等价与水库流率换算', () => {
  const card = RICH_CARD_BY_ID['balance-equations']
  const text = collectText(card)

  const S0 = 50
  const I0 = 20
  const O0 = 9
  const G0 = 0
  const L0 = 2
  const S1Theory = S0 + I0 - O0 + G0 - L0
  const S1Actual = 57
  assert.equal(S1Theory, 59, '理论期末存量应为 59')
  assert.equal(S1Theory - S1Actual, 2, '守恒缺口（漏记损耗）应为 2 件')

  // 稳态检验
  const LSteady = I0 + G0 - O0
  assert.equal(LSteady, 11)
  assert.equal(S0 + I0 - O0 + G0 - LSteady, S0, '当 I+G = O+L 时 ΔS=0')

  // 水库 10 小时流量-存量单位换算
  const dtSec = 10 * 3600
  assert.equal(dtSec, 36000)
  const deltaM3 = (20 - 30) * dtSec
  assert.equal(deltaM3, -360000)
  assertClose(400 + deltaM3 / 1e4, 364, 1e-12, '10 小时后水库蓄水 364 万 m³')

  for (const token of ['59 件', '57 件', '2 件', '36000 s', '364 万 m³']) {
    assert.ok(text.includes(token), `balance-equations 卡片文本应含 ${token}`)
  }
})

test('roots：2×2 病态矩阵条件数、残差 vs 解误差及三重根放大效应', () => {
  const card = RICH_CARD_BY_ID['roots']
  const text = collectText(card)

  const A = [[1, 1], [1, 1.0001]]
  const b = [2, 2.0001]
  const xTrue = [1, 1]
  const xHat = [2, 0]

  const AxTrue = [A[0][0] * xTrue[0] + A[0][1] * xTrue[1], A[1][0] * xTrue[0] + A[1][1] * xTrue[1]]
  assertClose(AxTrue[0], b[0], 1e-12, '精确解方程 1')
  assertClose(AxTrue[1], b[1], 1e-12, '精确解方程 2')

  const r = [
    b[0] - (A[0][0] * xHat[0] + A[0][1] * xHat[1]),
    b[1] - (A[1][0] * xHat[0] + A[1][1] * xHat[1]),
  ]
  const e = [xTrue[0] - xHat[0], xTrue[1] - xHat[1]]
  const normR = Math.hypot(r[0], r[1])
  const normB = Math.hypot(b[0], b[1])
  const normE = Math.hypot(e[0], e[1])
  const normX = Math.hypot(xTrue[0], xTrue[1])
  const relRes = normR / normB
  const relErr = normE / normX

  const { cond2 } = cond2Of2x2(A)
  assertClose(normR, 1e-4, 1e-12, '残差 2-范数')
  assertClose(relErr, 1.0, 1e-12, '相对解误差 100%')
  assert.ok(cond2 > 39990 && cond2 < 40010, `κ₂(A) 应约等于 4×10⁴，实际 ${cond2}`)
  assert.ok(relErr <= cond2 * relRes + 1e-12, '必须满足 ||Δx||/||x|| <= κ(A) ||Δb||/||b||')
  assert.ok(relErr / relRes > 2e4, '误差相对残差放大倍数应超 2×10⁴')

  // 三重根 (x-2)^3 = 0
  const f = (x) => (x - 2) ** 3
  assertClose(Math.abs(f(2.01)), 1e-6, 1e-12, '|f(2.01)|')
  assertClose(Math.abs(2.01 - 2), 1e-2, 1e-12, '|x̂ - x*|')
  assertClose(Math.abs(2.01 - 2) / Math.abs(f(2.01)), 1e4, 1e-6, '三重根放大倍数')

  for (const token of ['0.0001', '100%', '4×10⁴', '10⁻⁶', '10⁻²']) {
    assert.ok(text.includes(token), `roots 卡片文本应含 ${token}`)
  }
})

test('finite-difference：不等距梯形积分 740 vs 660、二阶收敛与噪声放大因子', () => {
  const card = RICH_CARD_BY_ID['finite-difference']
  const text = collectText(card)

  const t = [0, 10, 40, 60]
  const q = [10, 14, 14, 6]
  const segs = []
  for (let i = 0; i < t.length - 1; i++) {
    segs.push(((q[i] + q[i + 1]) / 2) * (t[i + 1] - t[i]))
  }
  assert.deepEqual(segs, [120, 420, 200], '各段梯形面积')
  const trapTotal = segs.reduce((s, v) => s + v, 0)
  const naiveTotal = mean(q) * (t[t.length - 1] - t[0])
  assert.equal(trapTotal, 740, '不等距梯形积分应为 740 升')
  assert.equal(naiveTotal, 660, '等权平均错算应为 660 升')
  assert.equal(trapTotal - naiveTotal, 80, '低估量应为 80 升')

  // 无噪光滑函数中心差分 O(h^2)：步长减半误差缩小至约 1/4
  const cd = (fn, x, h) => (fn(x + h) - fn(x - h)) / (2 * h)
  const err1 = Math.abs(cd(Math.sin, 1.0, 0.1) - Math.cos(1.0))
  const err2 = Math.abs(cd(Math.sin, 1.0, 0.05) - Math.cos(1.0))
  assertClose(err1 / err2, 4.0, 0.02, '中心差分步长减半误差比应 ≈ 4')

  // 含噪最坏放大因子 1/h
  assertClose(0.5 / 1.0, 0.5, 1e-12, 'ε=0.5, h=1 噪声上界')
  assertClose(0.02 / 0.001, 20, 1e-12, 'ε=0.02, h=0.001 噪声上界')
  assertClose((0.02 / 0.001) / 0.02, 1000, 1e-9, 'h=0.001 放大因子为 1000×')

  for (const token of ['120 升', '420 升', '200 升', '740 升', '660 升', '80 升', '±20']) {
    assert.ok(text.includes(token), `finite-difference 卡片文本应含 ${token}`)
  }
})

test('interpolation：Runge 函数 10 次等距插值端点震荡 > 1 与 Chebyshev/分段对照', () => {
  const card = RICH_CARD_BY_ID['interpolation']
  const text = collectText(card)

  const runge = (x) => 1 / (1 + 25 * x * x)
  const nDeg = 10
  const eqXs = Array.from({ length: nDeg + 1 }, (_, k) => -1 + (2 * k) / nDeg)
  const eqYs = eqXs.map(runge)

  // 节点精确穿点
  for (let k = 0; k < eqXs.length; k++) {
    assertClose(lagrangeEval(eqXs, eqYs, eqXs[k]), eqYs[k], 1e-12, `节点 ${eqXs[k]} 精确插值`)
  }

  let maxEndpointErr = 0
  let maxInteriorErr = 0
  let maxPwLinearErr = 0
  const chebXs = Array.from(
    { length: nDeg + 1 },
    (_, k) => Math.cos(((2 * k + 1) * Math.PI) / (2 * (nDeg + 1))),
  )
  const chebYs = chebXs.map(runge)
  let maxChebErr = 0

  for (let i = 0; i <= 1000; i++) {
    const x = -1 + (2 * i) / 1000
    const yTrue = runge(x)
    const errEq = Math.abs(lagrangeEval(eqXs, eqYs, x) - yTrue)
    if (Math.abs(x) >= 0.85) maxEndpointErr = Math.max(maxEndpointErr, errEq)
    if (Math.abs(x) <= 0.5) maxInteriorErr = Math.max(maxInteriorErr, errEq)
    maxPwLinearErr = Math.max(maxPwLinearErr, Math.abs(piecewiseLinearEval(eqXs, eqYs, x) - yTrue))
    maxChebErr = Math.max(maxChebErr, Math.abs(lagrangeEval(chebXs, chebYs, x) - yTrue))
  }

  assert.ok(maxEndpointErr > 1.0, `Runge 10 次等距插值端点最大误差必须 > 1，实际 ${maxEndpointErr}`)
  assert.ok(maxEndpointErr > maxInteriorErr * 10, '端点震荡应远高于区间内部误差')
  assert.ok(Math.abs(lagrangeEval(eqXs, eqYs, 1.2) - runge(1.2)) > 10, 'x=1.2 外推应剧烈发散')
  assert.ok(maxPwLinearErr < 0.3, `分段线性最大误差应受控 (<0.3)，实际 ${maxPwLinearErr}`)
  assert.ok(maxChebErr < 0.15, `Chebyshev 10 次最大误差应远小于等距 (<0.15)，实际 ${maxChebErr}`)

  assert.ok(text.includes('1/(1 + 25x²)') && text.includes('龙格现象'))
})

test('scenarios：乘积面积 A=L×W 一阶方差传播（正相关 vs 正交 vs 负相关）', () => {
  const card = RICH_CARD_BY_ID['scenarios']
  const text = collectText(card)

  const L = 20.0
  const W = 10.0
  const sL = 0.4
  const sW = 0.2
  const dAdL = W
  const dAdW = L

  const varProduct = (rho) =>
    dAdL ** 2 * sL ** 2 + dAdW ** 2 * sW ** 2 + 2 * dAdL * dAdW * (rho * sL * sW)

  const varOrtho = varProduct(0)
  const varPos = varProduct(1)
  const varNeg = varProduct(-1)

  assertClose(varOrtho, 32, 1e-12, '正交独立方差')
  assertClose(varPos, 64, 1e-12, '完全正相关方差')
  assertClose(varNeg, 0, 1e-12, '完全负相关方差')
  assertClose(Math.sqrt(varPos), 8.0, 1e-12, '正相关标准差 8.0 m²')
  assertClose(varPos, 2 * varOrtho, 1e-12, '正相关方差为正交方差的 2 倍')
  assert.ok(Math.sqrt(varOrtho) < Math.sqrt(varPos), '忽略正相关会低估真实不确定度')

  // 同一把偏长 2% 卷尺的精确乘积一阶核验
  const delta = 0.02
  const exactDeltaA = L * (1 + delta) * (W * (1 + delta)) - L * W
  assertClose(exactDeltaA, 8.08, 1e-12, '精确增量 (含 0.08 二阶项)')
  assertClose(2 * delta * (L * W), Math.sqrt(varPos), 1e-12, '一阶项与正相关公式严格一致')

  // 独立 10 个 1% 极值同时发生的概率
  assertClose(0.01 ** 10, 1e-20, 1e-32, '10 项独立 1% 事件联合概率')
  assert.ok(text.includes('10⁻²⁰') && text.includes('Cov'))
})

test('discrete-events：交叉调用 batch4LabsMath.js 核验 12/50 组 CRN 与无换班基线', () => {
  const card = RICH_CARD_BY_ID['discrete-events']
  const text = collectText(card)

  const simPreset = DES_PRESETS.find((p) => p.id === 'hospital-simultaneous')
  const stagPreset = DES_PRESETS.find((p) => p.id === 'hospital-staggered')
  assert.ok(simPreset && stagPreset, 'DES_PRESETS 应包含检验科同时/错峰换班预设')

  // 1) 12 组 CRN（runTandemEnsemble 默认）
  const ens12Sim = runTandemEnsemble({ ...simPreset, numRuns: 12 })
  const ens12Stag = runTandemEnsemble({ ...stagPreset, numRuns: 12 })
  assert.equal(ens12Sim.allConserved, true, '12 组同时换班必须全守恒')
  assert.equal(ens12Stag.allConserved, true, '12 组错峰换班必须全守恒')
  assertClose(ens12Sim.normalP90Stats.mean, 16.89, 0.01, '12 组同时换班 P90 等待均值')
  assertClose(ens12Stag.normalP90Stats.mean, 15.04, 0.01, '12 组错峰换班 P90 等待均值')
  assert.ok(
    ens12Sim.normalP90Stats.mean > ens12Stag.normalP90Stats.mean,
    '12 组同时换班 P90 应高于错峰换班',
  )

  // 独立时间加权队长积分复核（取 primary 运行时间轴）
  const p0 = ens12Sim.primary
  let integQ1 = 0
  for (let i = 1; i < p0.timeline.length; i++) {
    integQ1 += p0.timeline[i - 1].q1 * (p0.timeline[i].t - p0.timeline[i - 1].t)
  }
  const last = p0.timeline[p0.timeline.length - 1]
  integQ1 += last.q1 * Math.max(0, p0.horizon - last.t)
  assertClose(integQ1 / p0.horizon, p0.avgQ1, 1e-10, '独立时间加权队长积分应与 avgQ1 一致')

  // 2) 50 组 CRN（绕过 runTandemEnsemble 的 30 组上限，直接循环调用 simulateTandemEvents）
  const baseSeed = simPreset.seed
  const p90Sim50 = []
  const p90Stag50 = []
  const p90Base50 = []
  for (let i = 0; i < 50; i++) {
    const seed = baseSeed + i * 17
    const rSim = simulateTandemEvents({ ...simPreset, seed })
    const rStag = simulateTandemEvents({ ...stagPreset, seed })
    const rBase = simulateTandemEvents({
      ...simPreset,
      seed,
      shiftMode: 'none',
      urgentRatio: 0,
    })
    assert.equal(rSim.conservationOk && rStag.conservationOk && rBase.conservationOk, true)
    p90Sim50.push(rSim.normalP90WaitMin)
    p90Stag50.push(rStag.normalP90WaitMin)
    p90Base50.push(rBase.normalP90WaitMin)
  }

  const mSim50 = mean(p90Sim50)
  const mStag50 = mean(p90Stag50)
  const mBase50 = mean(p90Base50)
  assertClose(mSim50, 13.76, 0.01, '50 组同时换班 P90 等待均值')
  assertClose(mStag50, 12.39, 0.01, '50 组错峰换班 P90 等待均值')
  assertClose(mBase50, 8.66, 0.01, '50 组无换班无急单基线 P90 等待均值')
  assert.ok(mSim50 > mStag50 && mStag50 > mBase50, '50 组应满足 同时换班 > 错峰换班 > 基线')

  for (const token of ['16.89', '15.04', '13.76', '12.39', '8.66']) {
    assert.ok(text.includes(token), `discrete-events 卡片文本应含 ${token}`)
  }
})
