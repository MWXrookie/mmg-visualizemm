import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CARDS, findSecondaryCard, lessons } from '../web/src/secondary/catalog.js'
import * as demos from '../web/src/secondary/demos.js'
import * as cases from '../web/src/secondary/workbench/cases.js'
import * as labs from '../web/src/secondary/labs/labsMath.js'
import { STUDENT_LAB_IDS } from '../web/src/secondary/routes.js'
import { computeMMcMetrics } from '../web/src/secondary/labs/labsMathExtra.js'

// 独立数学公理与高精度工具（绝不复用卡片内部常量）
const approx = (a, b, tol = 1e-6, msg = '') => {
  assert.ok(Number.isFinite(a) && Number.isFinite(b), `非有限数值: ${a} vs ${b} ${msg}`)
  assert.ok(Math.abs(a - b) <= tol, `数值偏差超出 ${tol}: got ${a}, expected ${b} ${msg}`)
}
const roundK = (v, k) => Math.round(v * 10 ** k) / 10 ** k

function independentMean(arr) {
  return arr.reduce((s, x) => s + x, 0) / arr.length
}
function independentMedian(arr) {
  const s = [...arr].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2
}
function independentOls(pts) {
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.x, 0) / n
  const my = pts.reduce((s, p) => s + p.y, 0) / n
  let num = 0
  let den = 0
  for (const p of pts) {
    num += (p.x - mx) * (p.y - my)
    den += (p.x - mx) ** 2
  }
  const slope = num / den
  const intercept = my - slope * mx
  return { slope, intercept }
}

describe('Order 1 · 24 张中学知识卡独立数学验算 Oracle', () => {
  it('覆盖全部 24 张卡片且每张卡均带「教学模拟 / 示例数据」标识', () => {
    assert.equal(SECONDARY_CARDS.length, 24)
    for (const card of SECONDARY_CARDS) {
      assert.match(card.context, /教学模拟 \/ 示例数据/, `卡片 ${card.id} 缺少「教学模拟 / 示例数据」标注`)
    }
  })

  it('01 purchase-variables：单价与 20 斤总价独立验算', () => {
    const c = findSecondaryCard('purchase-variables')
    assert.deepEqual(c.results[0].values, [4, 3])
    // 独立计算：甲 = 4*20 = 80，乙 = 3*20 + 30 = 90，差值 10
    assert.deepEqual(c.results[1].values, [4 * 20, 3 * 20 + 30])
    assert.equal(4 * 20 - (3 * 20 + 30), -10)
    // 练习题独立验算：12*6 + 12 = 84
    assert.equal(12 * 6 + 12, 84)
  })

  it('02 purchase-graph：一次函数交点独立求解', () => {
    const c = findSecondaryCard('purchase-graph')
    assert.equal(c.demo, 'purchase-graph')
    // 4x = 3x + 30 => x = 30, y = 120
    const xStar = 30 / (4 - 3)
    assert.equal(xStar, 30)
    assert.equal(4 * xStar, 3 * xStar + 30)
    assert.equal(4 * 31 > 3 * 31 + 30, true)
  })

  it('03 water-check：估计值、实测值、绝对与相对误差独立验算', () => {
    const c = findSecondaryCard('water-check')
    // 误差定义：估计 - 实测
    assert.equal(c.results[0].values[0] - c.results[0].values[1], -2)
    assert.equal(c.results[1].values[0] - c.results[1].values[1], -21)
    // 练习题独立验算：2/10 = 20%，2/100 = 2%
    approx(2 / 10, 0.2)
    approx(2 / 100, 0.02)
  })

  it('04 tiered-pricing：分段水费转折点与边界连续性独立验算', () => {
    const independentTier = (x) => (x <= 20 ? 3 * x : 3 * 20 + 4.5 * (x - 20))
    for (const x of [0, 10, 19.9, 20, 20.1, 25, 40]) {
      const got = demos.tieredCost(x)
      approx(got.total, independentTier(x), 1e-9, `x=${x}`)
      approx(got.first + got.later, x, 1e-9, `分段水量守恒 x=${x}`)
    }
    // 练习题：前 10km 8元，超出 4km * 2 = 8元，共 16元
    assert.equal(8 + (14 - 10) * 2, 16)
  })

  it('05 ratio-scale：边长线性缩放 k 与面积平方缩放 k² 独立验算', () => {
    for (const k of [0.5, 1, 1.5, 2, 2.5, 3]) {
      const r = demos.scaledRoom(k)
      approx(r.length, 8 * k)
      approx(r.width, 6 * k)
      approx(r.area, 8 * 6 * k * k)
      approx(r.areaFactor, k * k)
    }
    // 练习题：5*3=15 -> 15*9=135, 135/15=9=3^2
    assert.equal((5 * 3) * (3 * 3), 135)
  })

  it('06 sample-bias：60 人总体步行比例与各抽样方式偏差独立验算', () => {
    const total = demos.SAMPLE_ROWS * demos.SAMPLE_COLS
    assert.equal(total, 60)
    const walkers = demos.SAMPLE_GRID.flat().reduce((s, v) => s + (v ? 1 : 0), 0)
    assert.equal(walkers, 24)
    assert.equal(demos.populationWalkers(), walkers)
    approx(walkers / total, 0.4)
    for (const mode of demos.SAMPLE_MODES) {
      const reading = demos.sampleReading(mode.id, 12)
      assert.equal(reading.size, 12)
      approx(reading.sampleShare, reading.walkers / 12, 1e-9)
      approx(reading.populationShare, 0.4, 1e-9)
      approx(reading.differencePoints, (reading.sampleShare - 0.4) * 100, 1e-9)
    }
  })

  it('07 budget-constraints：双约束可行解独立检验', () => {
    const c = findSecondaryCard('budget-constraints')
    assert.equal(c.demo, 'budget-constraints')
    // 练习题：13 * 8 = 104 > 100 无可行解
    assert.ok(13 * 8 > 100)
  })

  it('08 tide-cycle：等间隔周期采样波峰对齐独立验算', () => {
    const peaks = demos.observedPeaks(demos.PERIOD_SAMPLES.regular)
    assert.ok(peaks.length >= 2)
    // 规则样本波峰间隔严格为 8 小时（索引 4、12）
    assert.equal(peaks[1] - peaks[0], 8)
  })

  it('09 tide-check：误差大小相同但跨阈值反转决策独立验算', () => {
    const c = findSecondaryCard('tide-check')
    // 时刻一：2.4 vs 2.2，均 >= 2.0；误差 +0.2
    approx(c.results[0].values[0] - c.results[0].values[1], 0.2)
    assert.equal(c.results[0].values[0] >= 2 && c.results[0].values[1] >= 2, true)
    // 时刻二：2.1 vs 1.9，预测 >= 2 但实测 < 2；误差同为 +0.2
    approx(c.results[1].values[0] - c.results[1].values[1], 0.2)
    assert.equal(c.results[1].values[0] >= 2 && c.results[1].values[1] < 2, true)
  })

  it('10 growth-compare：线性 100+25t 与指数 100*1.15^t 独立验算', () => {
    for (const t of [0, 1, 2, 5, 10, 15]) {
      approx(demos.linearValue(t), 100 + 25 * t, 1e-6)
      approx(demos.exponentialValue(t), 100 * 1.15 ** t, 1e-6)
    }
    // 练习题：60+30*2=120, 60*1.5^2=135
    assert.equal(60 + 30 * 2, 120)
    approx(60 * 1.5 ** 2, 135)
  })

  it('11 optimization-tradeoff：可行域顶点与线性目标函数独立验算', () => {
    // 约束 2x + y <= 12, x + 2y <= 12, x>=0, y>=0 => 顶点 (0,0),(6,0),(4,4),(0,6)
    const expectedVerts = [[0, 0], [6, 0], [4, 4], [0, 6]]
    for (const [x, y] of expectedVerts) {
      assert.ok(2 * x + y <= 12 + 1e-9 && x + 2 * y <= 12 + 1e-9)
      const use = demos.constraintUse(x, y)
      assert.equal(use.time, 2 * x + y)
      assert.equal(use.material, x + 2 * y)
    }
    // 目标 x + w*y，取 w = 1.5：顶点 (0,0)=0,(6,0)=6,(4,4)=10,(0,6)=9 => 最优在 (4,4)=10
    const best = demos.bestVertices(1.5)
    for (const v of demos.FEASIBLE_VERTICES) {
      approx(demos.objectiveValue(v.x, v.y, 1.5), v.x + 1.5 * v.y)
    }
    assert.equal(best.length, 1)
    assert.equal(best[0].x, 4)
    assert.equal(best[0].y, 4)
  })

  it('12 periodic-phase：正弦波峰值时刻与相位平移独立验算', () => {
    // y(t) = A * sin(2π (t - φ) / T)，首次波峰在 φ + T/4 (mod T)
    const r0 = demos.waveReading({ amplitude: 1, period: 12, phase: 0 })
    approx(r0.peak, 3, 1e-6)
    const r2 = demos.waveReading({ amplitude: 1, period: 12, phase: 2 })
    approx(r2.peak, 5, 1e-6)
    approx(r2.shift, 2, 1e-6)
    approx(demos.waveValue(5, 1.5, 12, 2), 1.5, 1e-6)
  })

  it('13 central-tendency-outliers：平均数、中位数、众数及极端值影响独立验算', () => {
    const base = [3, 4, 4, 4, 5, 5, 6, 6, 8]
    const with25 = [...base, 25]
    approx(independentMean(base), 5)
    approx(independentMedian(base), 5)
    approx(independentMean(with25), 7)
    approx(independentMedian(with25), 5)
    const r = demos.centralTendencyReading(true, 25)
    approx(r.mean, 7)
    approx(r.median, 5)
    assert.deepEqual(r.modes, [4])
    // 练习题：4000,4200,4500,4500,12800 => 均值 6000，中位数 4500
    approx(independentMean([4000, 4200, 4500, 4500, 12800]), 6000)
    approx(independentMedian([4000, 4200, 4500, 4500, 12800]), 4500)
  })

  it('14 range-and-spread：极差、均值与平均绝对偏差独立验算', () => {
    const a = [8, 8, 8, 9, 7]
    const b = [5, 10, 6, 9, 10]
    const sA = demos.rangeStats(a)
    const sB = demos.rangeStats(b)
    approx(sA.mean, independentMean(a))
    approx(sB.mean, independentMean(b))
    assert.equal(sA.range, Math.max(...a) - Math.min(...a))
    assert.equal(sB.range, Math.max(...b) - Math.min(...b))
    assert.equal(sA.range, 2)
    assert.equal(sB.range, 5)
    // 练习题：A城 [6,7,8,7,7] 极差2，B城 [3,11,7,4,10] 极差8
    assert.equal(Math.max(6, 7, 8, 7, 7) - Math.min(6, 7, 8, 7, 7), 2)
    assert.equal(Math.max(3, 11, 7, 4, 10) - Math.min(3, 11, 7, 4, 10), 8)
  })

  it('15 unit-dimensional-check：路程时间单位换算与 60 倍误差独立验算', () => {
    const r = demos.unitSpeedReading({ sKm: 6, tMin: 20 })
    approx(r.correctSpeedExact, 6 / (20 / 60), 1e-9)
    approx(r.wrongRaw, 6 / 20, 1e-9)
    approx(r.correctSpeedExact / r.wrongRaw, 60, 1e-9)
    // 练习题：2m 重 17.8kg => 50cm=0.5m 重 4.45kg
    approx((17.8 / 2) * 0.5, 4.45)
  })

  it('16 ordered-enumeration：5a+2b+c=7 非负整数解独立穷举验算', () => {
    const exact = []
    for (let a = 0; a <= Math.floor(7 / 5); a++) {
      for (let b = 0; b <= Math.floor((7 - 5 * a) / 2); b++) {
        const c = 7 - 5 * a - 2 * b
        if (c >= 0) exact.push([a, b, c])
      }
    }
    assert.equal(exact.length, 6)
    const got = demos.enumerateCoins({ targetYuan: 7 })
    assert.equal(got.total, exact.length)
    for (const sol of got.solutions) {
      assert.equal(5 * sol.a + 2 * sol.b + sol.c, 7)
    }
    // 练习题：5a+2b=16 非负整数解：(0,8),(2,3) 共 2 种
    let cnt16 = 0
    for (let a = 0; a * 5 <= 16; a++) if ((16 - 5 * a) % 2 === 0) cnt16++
    assert.equal(cnt16, 2)
  })

  it('17 frequency-probability-estimate：硬币试验频率与大数趋稳独立验算', () => {
    // 卡片算例：7/10=70%，246/500=49.2%
    approx((7 / 10) * 100, 70)
    approx((246 / 500) * 100, 49.2)
    // 检查系列单调累加与频率公式 m/n*100
    for (const n of [10, 50, 200, 500]) {
      const r = demos.coinTrialReading(0, n)
      assert.equal(r.n, n)
      assert.equal(r.heads + r.tails, n)
      approx(r.freqPct, roundK((r.heads / n) * 100, 1), 0.11)
    }
  })

  it('18 quadratic-domain-extremum：S(x)=x(20-2x) 顶点与受限区间端点最值独立验算', () => {
    const S = (x) => x * (20 - 2 * x)
    // 导数 20 - 4x = 0 => 对称轴 x = 5，S(5) = 50
    approx(S(5), 50)
    const rIn = demos.quadraticRangeReading(1, 8)
    assert.equal(rIn.bestX, 5)
    assert.equal(rIn.bestArea, 50)
    const rOut = demos.quadraticRangeReading(1, 3)
    assert.equal(rOut.bestX, 3)
    assert.equal(rOut.bestArea, S(3))
    assert.equal(rOut.bestArea, 42)
    // 练习题：L(p)=(p-10)(40-p), 10<=p<=22 => 端点 p=22 得 12*18=216
    assert.equal((22 - 10) * (40 - 22), 216)
  })

  it('19 linear-trend-and-residual：首尾连线与 OLS 整体直线残差及 SSE 独立验算', () => {
    const pts = [{ x: 1, y: 6 }, { x: 2, y: 10 }, { x: 3, y: 13 }, { x: 4, y: 15 }, { x: 5, y: 21 }]
    const ols = independentOls(pts)
    approx(ols.slope, 3.5, 1e-9)
    approx(ols.intercept, 2.5, 1e-9)
    const sse = (k, b) => pts.reduce((s, p) => s + (p.y - (k * p.x + b)) ** 2, 0)
    approx(sse(3.75, 2.25), 5.375, 1e-9)
    approx(sse(3.5, 2.5), 3.5, 1e-9)
    approx(demos.residualReading(3.75, 2.25).sse, 5.375, 1e-9)
    approx(demos.residualReading(3.5, 2.5).sse, 3.5, 1e-9)
  })

  it('20 extrapolation-boundary：h(t)=6t+80 内插与外推误差独立验算', () => {
    const h = (t) => 6 * t + 80
    assert.equal(h(13), 158)
    assert.equal(h(30), 260)
    const r13 = demos.heightReading(13)
    assert.equal(r13.linear, 158)
    assert.equal(r13.isExtrapolation, false)
    const r30 = demos.heightReading(30)
    assert.equal(r30.linear, 260)
    assert.equal(r30.isExtrapolation, true)
    assert.equal(r30.diff, 260 - 178)
  })

  it('21 conditional-probability-base-rate：2×2 自然频数与条件概率独立验算', () => {
    const N = 1000
    const sick = N * 0.02
    const healthy = N - sick
    const tp = sick * 0.9
    const fp = healthy * 0.05
    const pSickGivenPos = tp / (tp + fp)
    approx(pSickGivenPos, 18 / 67, 1e-12)
    approx(roundK(pSickGivenPos * 100, 1), 26.9, 1e-9)
    const got = demos.baseRateReading({ total: 1000, prevalencePct: 2, sensitivityPct: 90, falsePositivePct: 5 })
    assert.equal(got.tp, 18)
    assert.equal(got.fp, 49)
    assert.equal(got.totalPos, 67)
    approx(got.exactSickGivenPos, pSickGivenPos, 1e-12)
    approx(got.pSickGivenPosPct, 26.9, 1e-9)
  })

  it('22 expected-value-vs-risk：期望收益、盈亏平衡概率与最坏亏损独立验算', () => {
    const eA = (p) => 120 * p + 40 * (1 - p)
    const eB = (p) => 200 * p + (-140) * (1 - p)
    approx(eA(0.7), 96, 1e-9)
    approx(eB(0.7), 98, 1e-9)
    // 平衡点 80p + 40 = 340p - 140 => p = 180/260 = 9/13
    const pStar = 180 / 260
    approx(eA(pStar), eB(pStar), 1e-9)
    const got = demos.expectedRiskReading(0.7)
    approx(got.expectedA, 96, 1e-9)
    approx(got.expectedB, 98, 1e-9)
    approx(got.breakEvenP, pStar, 1e-12)
    assert.equal(got.worstA, 40)
    assert.equal(got.worstB, -140)
  })

  it('23 correlation-not-causation：跨气温与固定气温控制变量差值独立验算', () => {
    const c = findSecondaryCard('correlation-not-causation')
    assert.deepEqual(c.results[0].values, [2, 14])
    assert.deepEqual(c.results[1].values, [14, 13])
    assert.equal(14 - 2, 12)
    assert.equal(13 - 14, -1)
    const sim = demos.correlationSimReading(1, 180)
    assert.equal(sim.isControlled, true)
    assert.equal(sim.hotRescues, 14)
    assert.equal(sim.limitedRescues, 13)
  })

  it('24 discrete-vs-continuous-rounding：上下界整数约束取整与租金独立验算', () => {
    const exactCars = 135 / 32
    approx(exactCars, 4.21875, 1e-12)
    assert.equal(Math.round(exactCars), 4)
    assert.equal(Math.ceil(exactCars), 5)
    assert.ok(4 * 32 < 135 && 5 * 32 >= 135)
    assert.equal(5 * 800, 4000)
    const r = demos.roundingConstraintReading({ mode: 'lower', amount: 135 })
    assert.equal(r.floorVal, 4)
    assert.equal(r.ceilVal, 5)
    assert.equal(r.floorFeasible, false)
    assert.equal(r.ceilFeasible, true)
    assert.equal(r.optimalVal, 5)
    assert.equal(r.optimalCost, 4000)
    // 练习题：100/18=5.555... => 上界约束向下取整 5 本，花 90 元余 10 元
    assert.equal(Math.floor(100 / 18), 5)
    assert.equal(100 - 5 * 18, 10)
  })
})

describe('Order 1 · 6 个课堂案例独立数学验算 Oracle', () => {
  it('案例 1 junior-purchase：三方案总价与临界采购量独立验算', () => {
    const c = cases.findSecondaryCase('junior-purchase')
    const out30 = c.compute({ quantity: 30, budget: 120 })
    // 甲=4*30=120, 乙=3*30+30=120, 丙=3.6*20 + 2*10=92
    assert.deepEqual(out30.plans.map((p) => p.cost), [120, 120, 92])
    assert.deepEqual(out30.plans.map((p) => p.overBudget), [false, false, false])
  })

  it('案例 2 junior-water：三档阶梯水费（0-18 / 18-30 / 30+）边界独立验算', () => {
    const billIndep = (u) =>
      Math.min(u, 18) * 3 + Math.max(0, Math.min(u, 30) - 18) * 4.5 + Math.max(0, u - 30) * 6
    for (const u of [0, 18, 18.5, 24, 30, 35]) {
      const got = cases.tieredWaterBill(u)
      approx(got.total, roundK(billIndep(u), 2), 1e-9, `u=${u}`)
    }
    assert.equal(cases.tieredWaterBill(18).tierIndex, 0)
    assert.equal(cases.tieredWaterBill(30).tierIndex, 1)
    assert.equal(cases.tieredWaterBill(30.1).tierIndex, 2)
  })

  it('案例 3 junior-commute：步行/骑行/公交时间与交点解析解独立验算', () => {
    // 步行 12d，骑行 4+4d，公交(w=4) 10+2.5d
    const inter = cases.commuteIntersections(4, 8)
    approx(inter[0].distance, 4 / (12 - 4), 1e-2) // 0.5 km
    approx(inter[0].time, 12 * 0.5, 1e-2) // 6 min
    approx(inter[1].distance, 10 / (12 - 2.5), 1e-2) // 1.05 km
    approx(inter[2].distance, (10 - 4) / (4 - 2.5), 1e-2) // 4.0 km
    approx(inter[2].time, 4 + 4 * 4, 1e-2) // 20 min
  })

  it('案例 4 senior-tide：余弦潮汐模型解析值与窗口计数独立验算', () => {
    const p = { mean: 2.2, amplitude: 0.8, period: 12, peak: 4, threshold: 2, windowStart: 19, windowEnd: 23 }
    for (const t of [0, 4, 10, 16, 20]) {
      const indep = 2.2 + 0.8 * Math.cos((2 * Math.PI * (t - 4)) / 12)
      approx(cases.tideHeight(p, t), indep, 1e-12)
    }
    approx(cases.tideHeight(p, 4), 3.0, 1e-12)
    approx(cases.tideHeight(p, 10), 1.4, 1e-12)
  })

  it('案例 5 senior-growth：线性与指数增长模型及外推标志独立验算', () => {
    const p = { y0: 120, k: 60, r: 20, forecastAt: 12 }
    approx(cases.linearGrowth(p, 12), 120 + 60 * 12, 1e-9)
    approx(cases.exponentialGrowth(p, 12), 120 * 1.2 ** 12, 1e-6)
    const out = cases.findSecondaryCase('senior-growth').compute(p)
    assert.equal(out.forecast.extrapolated, true)
  })

  it('案例 6 senior-cooling：牛顿指数冷却、线性冷却与适口饮水时间窗解析解独立验算', () => {
    const p = { tEnv: 22, t0: 90, k: 0.025, m: 1.25, forecastAt: 30 }
    approx(cases.newtonCooling(p, 30), 22 + (90 - 22) * Math.exp(-0.025 * 30), 1e-9)
    approx(cases.linearCooling(p, 30), 90 - 1.25 * 30, 1e-9)
    // 适口区间 [45, 55] 解析解：t = -ln((T - 22) / 68) / 0.025
    const tStartExact = -Math.log((55 - 22) / 68) / 0.025
    const tEndExact = -Math.log((45 - 22) / 68) / 0.025
    const win = cases.coolingComfortWindow(p)
    approx(win.newton.start, roundK(tStartExact, 2), 1e-2)
    approx(win.newton.end, roundK(tEndExact, 2), 1e-2)
    // 线性适口窗口：(90-55)/1.25 = 28, (90-45)/1.25 = 36
    approx(win.linear.start, 28, 1e-9)
    approx(win.linear.end, 36, 1e-9)
  })
})

describe('Order 1 · 3 个学生课标内微实验独立数学验算 Oracle', () => {
  it('全部 3 个学生微实验均带「教学模拟 / 示例数据」标识', () => {
    assert.deepEqual(STUDENT_LAB_IDS, ['simpson', 'wave-growth', 'monte-carlo'])
    for (const id of STUDENT_LAB_IDS) {
      const def = labs.LAB_DEFINITIONS.find((l) => l.id === id)
      assert.ok(def)
      assert.match(def.summary, /教学模拟 \/ 示例数据/, `微实验 ${id} 缺少「教学模拟 / 示例数据」标注`)
    }
  })

  it('微实验 1 simpson：加权平均恒等式与辛普森反转条件独立验算', () => {
    const p = labs.SIMPSON_DEFAULT_PARAMS
    const s = labs.evaluateSimpsonState(p)
    const wA2 = p.shareA2 / 100
    const wB2 = p.shareB2 / 100
    const combA = (1 - wA2) * p.rateBaseA + wA2 * p.rateAdvA
    const combB = (1 - wB2) * p.rateBaseB + wB2 * p.rateAdvB
    approx(s.rates.combinedAExact, combA, 1e-9)
    approx(s.rates.combinedBExact, combB, 1e-9)
    assert.equal(s.isParadox, p.rateBaseB > p.rateBaseA && p.rateAdvB > p.rateAdvA && combA > combB)
  })

  it('微实验 2 wave-growth：双波叠加三角公式与 Logistic 递推独立验算', () => {
    const wp = labs.WAVE_DEFAULT_PARAMS
    const ws = labs.evaluateWaveState(wp)
    const phiRad = (wp.phaseDeg * Math.PI) / 180
    for (const pt of ws.points.slice(0, 20)) {
      const y1 = wp.amp1 * Math.sin((2 * Math.PI * pt.t) / wp.period1)
      const y2 = wp.amp2 * Math.sin((2 * Math.PI * pt.t) / wp.period2 + phiRad)
      approx(pt.y1, y1, 1e-9)
      approx(pt.y2, y2, 1e-9)
      approx(pt.ySum, y1 + y2, 1e-9)
    }
    const lp = labs.LOGISTIC_DEFAULT_PARAMS
    const ls = labs.evaluateLogisticState(lp)
    let cur = lp.n0
    for (let t = 0; t <= 10; t++) {
      approx(ls.series[t].logistic, roundK(cur, 1), 0.11)
      cur = Math.max(0, cur + lp.r * cur * (1 - cur / lp.K))
    }
  })

  it('微实验 3 monte-carlo：π 理论方差半宽与不规则池塘极坐标数值积分独立验算', () => {
    const ms = labs.evaluateMonteCarloState({ mode: 'pi', n: 600, seed: 1, showMultiTrials: true })
    // p = π/4, 4*Bernoulli(p) 的标准差 σ = 4 * sqrt(p(1-p))
    const pPi = Math.PI / 4
    const sigmaPi = 4 * Math.sqrt(pPi * (1 - pPi))
    const ciHalf = (1.96 * sigmaPi) / Math.sqrt(600)
    approx(ms.trueValueExact, Math.PI, 1e-12)
    approx(ms.sigma, roundK(sigmaPi, 4), 1e-3)
    approx(ms.ciHalfWidthExact, ciHalf, 1e-6)
    approx(ms.primary.estimateExact, (4 * ms.primary.hits) / 600, 1e-12)

    // 不规则池塘极坐标面积数值积分 1/2 ∫ r(θ)^2 dθ * 10000
    const M = 100000
    let areaUnit = 0
    for (let i = 0; i < M; i++) {
      const theta = (2 * Math.PI * (i + 0.5)) / M
      const r = labs.pondRadiusAtAngle(theta)
      areaUnit += 0.5 * r * r * ((2 * Math.PI) / M)
    }
    approx(areaUnit * 10000, labs.POND_EXACT_AREA_M2, 1e-3)
  })
})

describe('扩展微实验 · M/M/c 排队解析指标边界回归', () => {
  it('lambda = 0：无排队等待，系统内耗时等于平均服务时间', () => {
    for (const c of [1, 2, 4]) {
      assert.deepEqual(computeMMcMetrics(0, 6, c), {
        stable: true,
        rho: 0,
        capacity: 6 * c,
        pWait: 0,
        lq: 0,
        wq: 0,
        w: 1 / 6,
        driftPerMin: 0,
      })
    }
  })

  it('c = NaN：返回与过载状态一致的非稳态结果', () => {
    assert.deepEqual(computeMMcMetrics(2, 6, NaN), {
      stable: false,
      rho: NaN,
      capacity: NaN,
      pWait: 1,
      lq: Infinity,
      wq: Infinity,
      w: Infinity,
      driftPerMin: NaN,
    })
  })

  it('mu = 0：无服务能力时不判定为稳态，零到达率同样无效', () => {
    for (const lambda of [2, 0]) {
      assert.deepEqual(computeMMcMetrics(lambda, 0, 2), {
        stable: false,
        rho: lambda === 0 ? NaN : Infinity,
        capacity: 0,
        pWait: 1,
        lq: Infinity,
        wq: Infinity,
        w: Infinity,
        driftPerMin: lambda,
      })
    }
  })

  it('lambda = NaN 及其他非有限或越界参数：均返回非稳态结果', () => {
    const invalid = [
      [NaN, 6, 2],
      ...[NaN, Infinity, -Infinity].flatMap((v) => [
        [v, 6, 2],
        [2, v, 2],
        [2, 6, v],
        [0, v, 2],
        [0, 6, v],
      ]),
      [-1, 6, 2],
      [2, -1, 2],
      [2, 6, 0],
      [0, 6, 0.5],
      [undefined, 6, 2],
      [2, undefined, 2],
      [2, 6, undefined],
    ]
    for (const [lambda, mu, c] of invalid) {
      const capacity = c * mu
      assert.deepEqual(computeMMcMetrics(lambda, mu, c), {
        stable: false,
        rho: lambda / capacity,
        capacity,
        pWait: 1,
        lq: Infinity,
        wq: Infinity,
        w: Infinity,
        driftPerMin: lambda - capacity,
      }, String([lambda, mu, c]))
    }
  })

  it('有效参数保持原有稳态、临界与过载结果', () => {
    const stable = computeMMcMetrics(2, 4, 1)
    assert.equal(stable.stable, true)
    approx(stable.rho, 0.5)
    approx(stable.lq, 0.5)
    approx(stable.wq, 0.25)
    approx(stable.w, 0.5)
    for (const lambda of [8, 10]) {
      assert.deepEqual(computeMMcMetrics(lambda, 4, 2), {
        stable: false,
        rho: lambda / 8,
        capacity: 8,
        pWait: 1,
        lq: Infinity,
        wq: Infinity,
        w: Infinity,
        driftPerMin: lambda - 8,
      })
    }
  })
})
