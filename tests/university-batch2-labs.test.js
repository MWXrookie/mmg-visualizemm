import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  KMEANS_DATASETS,
  standardizePoints,
  runKMeansTrace,
  runKMeansMultiTrial,
  DP_PRESETS,
  solveKnapsackDP,
  solveKnapsackGreedy,
  compareDPvsGreedy,
  SP_NODES,
  SP_PRESETS,
  runDijkstraTrace,
  runBellmanFordCheck,
  compareShortestPath,
} from '../web/src/university/batch2LabsMath.js'
import { entries as guideEntries } from '../web/src/university/guide.js'

const ROOT = resolve(import.meta.dirname, '..')

/* 1. K-Means 聚类实验室内核测试 */
test('kmeans: 紧凑三群在 K-Means++ 下可分离分配步与更新步并单调收敛', () => {
  const trace = runKMeansTrace({
    points: KMEANS_DATASETS.compact.points,
    k: 3,
    initMethod: 'kmeans++',
    seed: 42,
    standardize: false,
  })
  assert.equal(trace.valid, true)
  assert.equal(trace.converged, true)
  assert.ok(trace.steps.some((s) => s.phase === 'init'))
  assert.ok(trace.steps.some((s) => s.phase === 'assign'))
  assert.ok(trace.steps.some((s) => s.phase === 'update'))
  assert.equal(trace.clusterCounts.reduce((a, b) => a + b, 0), KMEANS_DATASETS.compact.points.length)

  const sses = trace.steps.filter((s) => typeof s.sse === 'number').map((s) => s.sse)
  assert.ok(sses.length >= 2)
  for (let i = 1; i < sses.length; i++) {
    assert.ok(sses[i] <= sses[i - 1] + 1e-4, 'SSE 不应上升: ' + sses[i] + ' > ' + sses[i - 1])
  }
})

test('kmeans: 多组随机种子试验可复现，且 K-Means++ 稳定性不低于局部挤堆反例', () => {
  const multiA = runKMeansMultiTrial({
    points: KMEANS_DATASETS.compact.points,
    k: 3,
    initMethod: 'kmeans++',
    baseSeed: 11,
    trials: 8,
  })
  const multiB = runKMeansMultiTrial({
    points: KMEANS_DATASETS.compact.points,
    k: 3,
    initMethod: 'kmeans++',
    baseSeed: 11,
    trials: 8,
  })
  assert.deepEqual(multiA.runs.map((r) => r.finalSSE), multiB.runs.map((r) => r.finalSSE))
  assert.equal(multiA.runs.length, 8)
  assert.ok(multiA.bestSSE <= multiA.medianSSE && multiA.medianSSE <= multiA.worstSSE)

  const trap = runKMeansTrace({
    points: KMEANS_DATASETS.compact.points,
    k: 3,
    initMethod: 'trap',
    seed: 11,
  })
  assert.ok(multiA.bestSSE <= trap.finalSSE + 1e-4)
})

test('kmeans: 量纲未标准化反例在未标准化时按纵轴横切，Z-Score 标准化后能恢复真实横向三群', () => {
  const pts = KMEANS_DATASETS.unscaled.points
  const rawTrace = runKMeansTrace({ points: pts, k: 3, initMethod: 'kmeans++', seed: 7, standardize: false })
  const stdTrace = runKMeansTrace({ points: pts, k: 3, initMethod: 'kmeans++', seed: 7, standardize: true })

  const purity = (assignments) => {
    const byCluster = new Map()
    assignments.forEach((c, idx) => {
      if (!byCluster.has(c)) byCluster.set(c, new Map())
      const g = pts[idx].group
      byCluster.get(c).set(g, (byCluster.get(c).get(g) || 0) + 1)
    })
    let correct = 0
    for (const counts of byCluster.values()) {
      correct += Math.max(...counts.values())
    }
    return correct / pts.length
  }

  const rawPurity = purity(rawTrace.finalAssignments)
  const stdPurity = purity(stdTrace.finalAssignments)
  assert.ok(rawPurity <= 0.67, '未标准化反例应被纵轴垄断（低支出两群混淆），实际纯度=' + rawPurity)
  assert.ok(stdPurity >= 0.9, 'Z-Score 标准化后应恢复横向三群，实际纯度=' + stdPurity)

  const std = standardizePoints(pts)
  const mx = std.points.reduce((s, p) => s + p.x, 0) / std.points.length
  const my = std.points.reduce((s, p) => s + p.y, 0) / std.points.length
  assert.ok(Math.abs(mx) < 1e-9 && Math.abs(my) < 1e-9)
})

test('kmeans: 边界输入（空点集、K<=0、K>N、自定义初始质心）安全处理', () => {
  const empty = runKMeansTrace({ points: [], k: 3 })
  assert.equal(empty.valid, false)
  assert.ok(empty.warnings.length > 0)

  const kZero = runKMeansTrace({ points: KMEANS_DATASETS.compact.points, k: 0 })
  assert.equal(kZero.valid, true)
  assert.equal(kZero.k, 1)
  assert.ok(kZero.warnings.length > 0)

  const kHuge = runKMeansTrace({ points: KMEANS_DATASETS.compact.points.slice(0, 4), k: 10 })
  assert.equal(kHuge.k, 4)
  assert.ok(kHuge.warnings.length > 0)

  const custom = runKMeansTrace({
    points: KMEANS_DATASETS.compact.points,
    k: 2,
    customCentroids: [{ x: 2, y: 2 }, { x: 8, y: 7 }],
  })
  assert.equal(custom.valid, true)
  assert.equal(custom.steps[0].rawCentroids[0].x, 2)
})

/* 2. 动态规划实验室内核测试 */
test('dynamic-programming: 贪心必败反例中 DP 全局最优 (10) 严格击败性价比贪心可行解 (7)', () => {
  const preset = DP_PRESETS.greedyTrap
  const cmp = compareDPvsGreedy(preset.items, preset.capacity, 'ratio')
  assert.equal(cmp.dpResult.totalValue, 10)
  assert.deepEqual(cmp.dpResult.selectedItems.map((i) => i.id), ['B', 'C'])
  assert.equal(cmp.greedyResult.totalValue, 7)
  assert.deepEqual(cmp.greedyResult.selectedItems.map((i) => i.id), ['A'])
  assert.equal(cmp.gap, 3)
  assert.equal(cmp.isGreedySuboptimal, true)
})

test('dynamic-programming: 上游参数变更可精准定位受影响的 DP 转移格', () => {
  const preset = DP_PRESETS.greedyTrap
  const base = solveKnapsackDP(preset.items, preset.capacity)
  const modifiedItems = preset.items.map((it) => (it.id === 'B' ? { ...it, value: 8 } : it))
  const cmp = compareDPvsGreedy(modifiedItems, preset.capacity, 'ratio', base.dp)
  assert.ok(cmp.changedCells.length > 0)
  assert.equal(cmp.dpResult.totalValue, 13)
})

test('dynamic-programming: 零容量、负容量与全不可行约束边界安全处理', () => {
  const zero = solveKnapsackDP(DP_PRESETS.zeroCapacity.items, DP_PRESETS.zeroCapacity.capacity)
  assert.equal(zero.totalValue, 0)
  assert.equal(zero.selectedItems.length, 0)
  assert.ok(zero.warnings.length > 0)

  const neg = solveKnapsackDP(DP_PRESETS.standard.items, -5)
  assert.equal(neg.capacity, 0)
  assert.equal(neg.totalValue, 0)
  assert.ok(neg.warnings.length > 0)

  const inf = solveKnapsackDP(DP_PRESETS.infeasible.items, DP_PRESETS.infeasible.capacity)
  assert.equal(inf.totalValue, 0)
  assert.equal(inf.anyItemFits, false)
  assert.equal(inf.selectedItems.length, 0)
  assert.ok(inf.warnings.length > 0)

  const gInf = solveKnapsackGreedy(DP_PRESETS.infeasible.items, DP_PRESETS.infeasible.capacity)
  assert.equal(gInf.totalValue, 0)
})

/* 3. 最短路 Dijkstra 与负权反例实验室内核测试 */
test('shortest-path: 正权路网下 Dijkstra 与 Bellman-Ford 完全一致', () => {
  const p = SP_PRESETS.positive
  const res = compareShortestPath(SP_NODES, p.edges, p.source, p.target)
  assert.equal(res.status, 'optimal')
  assert.equal(res.dijkstraFailed, false)
  assert.equal(res.dijkstra.targetDist, 6)
  assert.equal(res.bellmanFord.targetDist, 6)
  assert.deepEqual(res.dijkstra.path, ['S', 'B', 'A', 'T'])
  assert.deepEqual(res.bellmanFord.path, ['S', 'B', 'A', 'T'])
})

test('shortest-path: 负权边反例准确复现 Dijkstra 贪心锁死失误 (6 vs 真实最优 4)', () => {
  const p = SP_PRESETS.negativeTrap
  const res = compareShortestPath(SP_NODES, p.edges, p.source, p.target)
  assert.equal(res.status, 'dijkstra-suboptimal')
  assert.equal(res.dijkstraFailed, true)
  assert.equal(res.dijkstra.targetDist, 6)
  assert.deepEqual(res.dijkstra.path, ['S', 'A', 'T'])
  assert.equal(res.bellmanFord.targetDist, 4)
  assert.deepEqual(res.bellmanFord.path, ['S', 'B', 'A', 'T'])
  assert.equal(res.discrepancy, 2)
  assert.ok(res.dijkstra.missedUpdates.length >= 1)
  assert.equal(res.dijkstra.missedUpdates[0].to, 'A')
})

test('shortest-path: 负权环不可解边界与目标不可达边界准确诊断', () => {
  const cyc = SP_PRESETS.negativeCycle
  const cycRes = compareShortestPath(SP_NODES, cyc.edges, cyc.source, cyc.target)
  assert.equal(cycRes.status, 'negative-cycle')
  assert.equal(cycRes.bellmanFord.hasNegativeCycle, true)
  assert.equal(cycRes.dijkstraFailed, true)

  const unr = SP_PRESETS.unreachable
  const unrRes = compareShortestPath(SP_NODES, unr.edges, unr.source, unr.target)
  assert.equal(unrRes.status, 'unreachable')
  assert.equal(unrRes.dijkstra.reachable, false)
  assert.equal(unrRes.bellmanFord.reachable, false)
  assert.equal(unrRes.dijkstra.targetDist, Infinity)

  const same = runDijkstraTrace(SP_NODES, SP_PRESETS.positive.edges, 'S', 'S')
  assert.equal(same.targetDist, 0)
  assert.deepEqual(same.path, ['S'])
  const bfSame = runBellmanFordCheck(SP_NODES, SP_PRESETS.positive.edges, 'S', 'S')
  assert.equal(bfSame.targetDist, 0)
})

/* 4. 总纲红线合规校验 */
test('governance: 3 个实验室 ID 全部匹配 guide.js 且代码与文案中零禁用词', () => {
  const guideIds = new Set(guideEntries.map((row) => row[0]))
  for (const id of ['kmeans', 'dynamic-programming', 'shortest-path']) {
    assert.ok(guideIds.has(id), 'guide.js 应包含卡片 ID: ' + id)
  }

  const forbidden = ['猜一猜', '你真聪明', '是不是很神奇']
  const files = [
    'web/src/university/batch2LabsMath.js',
    'web/src/university/Batch2UniversityLabs.jsx',
    'web/src/university/batch2-labs.css',
  ]
  for (const rel of files) {
    const content = readFileSync(resolve(ROOT, rel), 'utf8')
    for (const word of forbidden) {
      assert.equal(content.includes(word), false, rel + ' 不得包含总纲禁用词: ' + word)
    }
  }
})
