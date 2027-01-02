/**
 * MMG_VisualizeMM 中学 24 张知识卡、6 个课堂案例与 3 个微实验独立数学对拍测试（W13）
 *
 * 设计约束：
 * 1. 严格按各纯函数真实位置参数签名调用，绝不误传对象依赖默认参数回退。
 * 2. 使用多组非默认输入验证全部计算导出函数，消除默认值蒙混过关。
 * 3. 真实读取 catalog（findSecondaryCard / SECONDARY_CARDS / lessons）的 context、results[].answer、
 *    formulaSpecs、workedExample 与换情境练习答案数值，杜绝纯常量循环论证。
 * 4. 容差收紧至 <= 0.05（四舍五入函数直接按同位精度精确比对）。
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  SECONDARY_CARDS,
  BASE_SECONDARY_CARDS,
  BASE_SECONDARY_LESSONS,
  lessons,
  findSecondaryCard,
} from '../web/src/secondary/catalog.js'
import {
  SECONDARY_EXTENDED_CARDS,
  SECONDARY_EXTENDED_LESSONS,
} from '../web/src/secondary/cards-extended/index.js'
import { computeMMcMetrics } from '../web/src/secondary/labs/labsMathExtra.js'

import {
  PERIOD_SAMPLES,
  PERIOD_STEP_HOURS,
  PERIOD_FIRST_MARK,
  observedPeaks,
  describeSecondMark,
  TIERED,
  tieredCost,
  GROWTH,
  linearValue,
  exponentialValue,
} from '../web/src/secondary/demos.js'

import {
  RATIO_ROOM,
  scaledRoom,
  SAMPLE_ROWS,
  SAMPLE_COLS,
  SAMPLE_GRID,
  populationWalkers,
  sampleSelection,
  spreadSelection,
  sampleReading,
  TRADEOFF,
  FEASIBLE_VERTICES,
  TRADEOFF_MARKS,
  constraintUse,
  objectiveValue,
  bestVertices,
  REFERENCE_WAVE,
  waveValue,
  firstPeakTime,
  waveReading,
} from '../web/src/secondary/demos-v5.js'

import {
  QUADRATIC_FENCE,
  quadraticLength,
  quadraticArea,
  normalizeQuadraticRange,
  quadraticRangeReading,
  RESIDUAL_POINTS,
  RESIDUAL_PRESETS,
  residualReading,
  BASE_RATE_DEFAULT,
  baseRateReading,
  READING_BASE_9,
  centralTendencyReading,
  COIN_SERIES,
  buildIndependentCoinSeries,
  evaluateCoinSeries,
  coinTrialReading,
  HEIGHT_MODEL,
  heightLinear,
  heightReference,
  heightReading,
} from '../web/src/secondary/demos-extended.js'

import {
  SHOOTING_A,
  SHOOTING_B,
  shootingC,
  rangeStats,
  unitSpeedReading,
  enumerateCoins,
  unorderedDemoMissing,
} from '../web/src/secondary/demos-extended-junior2.js'

import {
  EXPECTED_PLANS,
  EXPECTED_BREAK_EVEN_P,
  expectedRiskReading,
  CORRELATION_SCENARIOS,
  correlationSimReading,
  roundingConstraintReading,
} from '../web/src/secondary/demos-extended-senior2.js'

import {
  SECONDARY_CASES,
  findSecondaryCase,
  initialParams,
  tieredWaterBill,
  COMMUTE_OPTIONS,
  COMMUTE_OBSERVATIONS,
  commuteOptionTime,
  commuteIntersections,
  tideHeight,
  linearGrowth,
  exponentialGrowth,
  COOLING_ENV_TEMP,
  COOLING_COMFORT_BAND,
  newtonCooling,
  linearCooling,
  coolingComfortWindow,
} from '../web/src/secondary/workbench/cases.js'

import {
  SIMPSON_DEFAULT_PARAMS,
  SIMPSON_PRESETS,
  evaluateSimpsonState,
  WAVE_PRESETS,
  evaluateWaveState,
  LOGISTIC_PRESETS,
  classifyLogisticRegime,
  evaluateLogisticState,
} from '../web/src/secondary/labs/labsMath.js'

import {
  pondRadiusAtAngle,
  POND_EXACT_AREA_RATIO,
  POND_SQUARE_M2,
  POND_EXACT_AREA_M2,
  evaluateMonteCarloState,
} from '../web/src/secondary/labs/labsMathExtra.js'

const PREFIX = '教学模拟 / 示例数据：'

const roundDigits = (value, digits = 2) => {
  const factor = 10 ** digits
  const result = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(result, -0) ? 0 : result
}

const round2 = (value) => Math.round(value * 100) / 100

function assertClose(actual, expected, tol = 0.05, label = '') {
  assert.ok(
    Number.isFinite(actual) && Number.isFinite(expected),
    `${label} 含非有限数: actual=${actual}, expected=${expected}`,
  )
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label} 超出容差 ${tol}: actual=${actual}, expected=${expected}, diff=${Math.abs(actual - expected)}`,
  )
}

function getCardAndLesson(id) {
  const card = findSecondaryCard(id)
  assert.ok(card, `缺少卡片: ${id}`)
  const lesson = lessons[id]
  assert.ok(lesson, `缺少 lessons[${id}]`)
  assert.ok(typeof lesson.question === 'string' && lesson.question.trim().length > 0, `${id} lesson.question 为空`)
  assert.ok(typeof lesson.answer === 'string' && lesson.answer.trim().length > 0, `${id} lesson.answer 为空`)
  return { card, lesson }
}

function bruteForceCoins(targetYuan) {
  const set = new Set()
  for (let a = 0; a <= Math.floor(targetYuan / 5); a++) {
    for (let b = 0; b <= Math.floor(targetYuan / 2); b++) {
      const c = targetYuan - 5 * a - 2 * b
      if (c >= 0) set.add(`(${a}, ${b}, ${c})`)
    }
  }
  return set
}

function numericPondAreaRatio(samples = 16000) {
  let acc = 0
  const dTheta = (2 * Math.PI) / samples
  for (let i = 0; i < samples; i++) {
    const t0 = i * dTheta
    const t1 = (i + 1) * dTheta
    acc += 0.5 * (pondRadiusAtAngle(t0) ** 2 + pondRadiusAtAngle(t1) ** 2) * dTheta
  }
  return 0.5 * acc
}

// ============================================================================
// 一、W10 全局口径校验（24/24 张卡）
// ============================================================================
describe('W10 全局口径校验（24 张中学知识卡）', () => {
  it('基础 12 + 扩展 12 共 24 张唯一卡片，初中/高中各 12 张，且 lessons 完备', () => {
    assert.equal(BASE_SECONDARY_CARDS.length, 12)
    assert.equal(SECONDARY_EXTENDED_CARDS.length, 12)
    assert.equal(SECONDARY_CARDS.length, 24)
    const ids = SECONDARY_CARDS.map((c) => c.id)
    assert.equal(new Set(ids).size, 24, '卡片 id 存在重复')
    assert.equal(SECONDARY_CARDS.filter((c) => c.level === 'junior').length, 12)
    assert.equal(SECONDARY_CARDS.filter((c) => c.level === 'senior').length, 12)
    for (const id of ids) {
      assert.ok(id in lessons, `lessons 缺失 ${id}`)
      assert.ok((id in BASE_SECONDARY_LESSONS) || (id in SECONDARY_EXTENDED_LESSONS))
    }
  })

  it('24/24 张卡 context 均带「教学模拟 / 示例数据：」前缀且无重复前缀', () => {
    for (const card of SECONDARY_CARDS) {
      assert.ok(card.context.startsWith(PREFIX), `${card.id} context 缺少规范前缀`)
      const count = card.context.split(PREFIX).length - 1
      assert.equal(count, 1, `${card.id} context 出现重复前缀（${count} 次）`)
    }
  })

  it('linear-trend-and-residual 与 expected-value-vs-risk 的 formulaSpecs[0].symbols 均含 Σ 解释', () => {
    for (const id of ['linear-trend-and-residual', 'expected-value-vs-risk']) {
      const { card } = getCardAndLesson(id)
      const symbols = card.formulaSpecs?.[0]?.symbols
      assert.ok(Array.isArray(symbols) && symbols.length > 0, `${id} formulaSpecs[0].symbols 为空`)
      const sigma = symbols.find((item) => item.symbol === 'Σ')
      assert.ok(sigma, `${id} formulaSpecs[0].symbols 缺少 Σ 项`)
      assert.ok(sigma.meaning.includes('求和'), `${id} 的 Σ 说明应解释为求和`)
    }
  })

  it('periodic-phase 卡片与 demos-v5.jsx 统一使用 φ', () => {
    const { card, lesson } = getCardAndLesson('periodic-phase')
    const jsxSrc = readFileSync(new URL('../web/src/secondary/demos-v5.jsx', import.meta.url), 'utf8')
    assert.ok(card.definition.includes('y = A·sin(2π(t − φ) / T)'))
    assert.ok(card.control.label.includes('φ'))
    assert.ok(!card.control.label.includes('t₀'))
    assert.ok(lesson.answer.includes('φ = 2 小时'))
    assert.ok(jsxSrc.includes('φ = 0'))
    assert.ok(jsxSrc.includes('sin(2π(t − '))
  })
})

// ============================================================================
// 二、基础 12 张知识卡独立数学对拍
// ============================================================================
describe('基础 12 张知识卡 · 卡片数据、lessons 与纯函数对拍', () => {
  it('1. purchase-variables：单价/总价与采购案例 20 斤一致，lesson 12×6+12=84', () => {
    const { card, lesson } = getCardAndLesson('purchase-variables')
    const purchase = findSecondaryCase('junior-purchase')
    const at20 = purchase.compute({ quantity: 20, budget: 120 })
    const a20 = at20.plans.find((p) => p.id === 'a').cost
    const b20 = at20.plans.find((p) => p.id === 'b').cost
    assert.deepEqual(card.results[0].values, [4, 3])
    assert.ok(card.results[0].answer.includes('少 1 元'))
    assert.deepEqual(card.results[1].values, [a20, b20])
    assert.equal(b20 - a20, 10)
    assert.ok(card.results[1].answer.includes('少付 10 元'))

    const pencils = 12 * 6 + 12
    assert.equal(pencils, 84)
    assert.ok(lesson.answer.includes(String(pencils)))
  })

  it('2. purchase-graph：y=4x 与 y=3x+30 交点 (30,120) 与两侧排序反转', () => {
    const { card, lesson } = getCardAndLesson('purchase-graph')
    assert.ok(card.context.includes('y = 4x') && card.context.includes('y = 3x + 30'))
    const purchase = findSecondaryCase('junior-purchase')
    const at29 = purchase.compute({ quantity: 29, budget: 200 }).plans
    const at30 = purchase.compute({ quantity: 30, budget: 200 }).plans
    const at31 = purchase.compute({ quantity: 31, budget: 200 }).plans
    assert.ok(at29[0].cost < at29[1].cost)
    assert.equal(at30[0].cost, 120)
    assert.equal(at30[1].cost, 120)
    assert.ok(at31[1].cost < at31[0].cost)
    assert.ok(lesson.question.includes('30 斤') && lesson.question.includes('第 31 斤'))
    assert.ok(lesson.answer.includes('变化率') && lesson.answer.includes('斜率'))
  })

  it('3. water-check：估计−实测误差及 lesson 相对误差 20% vs 2%', () => {
    const { card, lesson } = getCardAndLesson('water-check')
    assert.equal(card.results[0].values[0] - card.results[0].values[1], -2)
    assert.ok(card.results[0].answer.includes('−2 升'))
    assert.equal(card.results[1].values[0] - card.results[1].values[1], -21)
    assert.ok(card.results[1].answer.includes('−21 升'))

    const rel10 = (2 / 10) * 100
    const rel100 = (2 / 100) * 100
    assert.ok(lesson.answer.includes(`${rel10}%`) && lesson.answer.includes(`${rel100}%`))
  })

  it('4. tiered-pricing：tieredCost 多组非默认输入与 lesson 14 千米计费 16 元', () => {
    const { card, lesson } = getCardAndLesson('tiered-pricing')
    assert.equal(TIERED.breakPoint, 20)
    assert.ok(card.context.includes('y = 3x') && card.context.includes('60 + 4.5'))
    for (const u of [0, 12, 20, 21, 27.5, 40]) {
      const res = tieredCost(u)
      const expFirst = Math.min(u, 20)
      const expLater = Math.max(u - 20, 0)
      assertClose(res.first, expFirst, 1e-9, `tieredCost(${u}).first`)
      assertClose(res.later, expLater, 1e-9, `tieredCost(${u}).later`)
      assertClose(res.firstCost, expFirst * 3, 1e-9, `tieredCost(${u}).firstCost`)
      assertClose(res.laterCost, expLater * 4.5, 1e-9, `tieredCost(${u}).laterCost`)
      assertClose(res.total, expFirst * 3 + expLater * 4.5, 1e-9, `tieredCost(${u}).total`)
    }
    const taxi = 8 + (14 - 10) * 2
    assert.equal(taxi, 16)
    assert.ok(lesson.answer.includes('16 元'))
  })

  it('5. ratio-scale：scaledRoom 多组非默认 k 与 lesson 3 倍放大面积 9 倍', () => {
    const { card, lesson } = getCardAndLesson('ratio-scale')
    assert.equal(RATIO_ROOM.length * RATIO_ROOM.width, 48)
    assert.ok(card.context.includes('长 8 米、宽 6 米') && card.context.includes('48 平方米'))
    for (const k of [0.5, 1, 1.5, 2, 2.5, 3]) {
      const res = scaledRoom(k)
      assertClose(res.length, 8 * k, 1e-9, `scaledRoom(${k}).length`)
      assertClose(res.width, 6 * k, 1e-9, `scaledRoom(${k}).width`)
      assertClose(res.area, 48 * k * k, 1e-9, `scaledRoom(${k}).area`)
      assertClose(res.lengthFactor, k, 1e-9, `scaledRoom(${k}).lengthFactor`)
      assertClose(res.areaFactor, k * k, 1e-9, `scaledRoom(${k}).areaFactor`)
    }
    assert.ok(lesson.answer.includes('15 米') && lesson.answer.includes('9 米') && lesson.answer.includes('135') && lesson.answer.includes('3 × 3 = 9'))
  })

  it('6. sample-bias：位置参数 sampleReading(mode, size) 与 spreadSelection 去重验证', () => {
    const { card, lesson } = getCardAndLesson('sample-bias')
    assert.equal(SAMPLE_ROWS * SAMPLE_COLS, 60)
    assert.equal(populationWalkers(), 24)
    assert.ok(card.context.includes('60 名') && card.context.includes('24 人'))

    const rFront10 = sampleReading('front', 10)
    assert.equal(rFront10.size, 10)
    assert.equal(rFront10.walkers, 8)
    assertClose(rFront10.differencePoints, 40, 1e-9, 'front(10)')

    const rPeriod6 = sampleReading('period', 6)
    assert.equal(rPeriod6.walkers, 6)
    assertClose(rPeriod6.sampleShare, 1, 1e-9, 'period(6)')
    assertClose(rPeriod6.differencePoints, 60, 1e-9, 'period(6) diff')

    for (const n of [4, 12, 18, 24]) {
      const spreadIdx = spreadSelection(n)
      assert.equal(spreadIdx.length, n)
      assert.equal(new Set(spreadIdx).size, n, `spreadSelection(${n}) 存在重复座位`)
      assert.deepEqual(sampleSelection('spread', n), spreadIdx)
      const rSpread = sampleReading('spread', n)
      const manualWalkers = spreadIdx.reduce(
        (sum, idx) => sum + SAMPLE_GRID[Math.floor(idx / SAMPLE_COLS)][idx % SAMPLE_COLS],
        0,
      )
      assert.equal(rSpread.walkers, manualWalkers)
      assertClose(rSpread.sampleShare, manualWalkers / n, 1e-9, `spread(${n}) share`)
      assertClose(rSpread.differencePoints, (manualWalkers / n - 24 / 60) * 100, 1e-9, `spread(${n}) diff`)
    }
    const rSpread24 = sampleReading('spread', 24)
    const rPeriod24 = sampleReading('period', 24)
    assert.ok(Math.abs(rSpread24.differencePoints) < Math.abs(rPeriod24.differencePoints))
    assert.ok(lesson.question.includes('30 名') && lesson.answer.includes('最早到校'))
  })

  it('7. budget-constraints：双约束与 demos.jsx 数据核对，lesson 13×8=104 超预算', () => {
    const { card, lesson } = getCardAndLesson('budget-constraints')
    const demosJsx = readFileSync(new URL('../web/src/secondary/demos.jsx', import.meta.url), 'utf8')
    assert.ok(card.context.includes('30 份'))
    const plans = [
      { name: '甲', quantity: 26, price: 95 },
      { name: '乙', quantity: 30, price: 110 },
      { name: '丙', quantity: 36, price: 135 },
    ]
    for (const p of plans) {
      assert.ok(
        demosJsx.includes(`{ name: '${p.name}', quantity: ${p.quantity}, price: ${p.price} }`),
        `demos.jsx 中未找到方案${p.name}`,
      )
    }
    const feasAt = (budget) => plans.filter((p) => p.quantity >= 30 && p.price <= budget).map((p) => p.name)
    assert.deepEqual(feasAt(109), [])
    assert.deepEqual(feasAt(110), ['乙'])
    assert.deepEqual(feasAt(134), ['乙'])
    assert.deepEqual(feasAt(135), ['乙', '丙'])
    assert.equal(13 * 8, 104)
    assert.ok(lesson.answer.includes('104 元'))
  })

  it('8. tide-cycle：observedPeaks 与 describeSecondMark 三分支及非默认步长', () => {
    const { lesson } = getCardAndLesson('tide-cycle')
    assert.equal(PERIOD_STEP_HOURS, 2)
    assert.equal(PERIOD_FIRST_MARK, 4)
    assert.deepEqual(observedPeaks(PERIOD_SAMPLES.regular), [4, 12])
    assert.deepEqual(observedPeaks(PERIOD_SAMPLES.irregular), [4, 8, 14])
    assert.deepEqual(observedPeaks([1, 3, 2, 4, 1, 5, 0], 3), [3, 9, 15])

    assert.ok(describeSecondMark(PERIOD_SAMPLES.irregular, 8).includes('观测峰上'))
    assert.ok(describeSecondMark(PERIOD_SAMPLES.irregular, 10).includes('不是观测峰'))
    assert.ok(describeSecondMark(PERIOD_SAMPLES.irregular, 9).includes('第 8 小时和第 10 小时的两个观测点之间'))
    assert.ok(lesson.answer.includes('变化方向') && lesson.answer.includes('波峰对齐'))
  })

  it('9. tide-check：阈值 2 米方向翻转与 lesson 5 米阈值判断', () => {
    const { card, lesson } = getCardAndLesson('tide-check')
    assert.ok(card.context.includes('不低于 2 米') && card.context.includes('方向相反'))
    const [p0, o0] = card.results[0].values
    const [p1, o1] = card.results[1].values
    assertClose(p0 - o0, 0.2, 1e-9)
    assertClose(p1 - o1, 0.2, 1e-9)
    assert.ok(p0 >= 2 && o0 >= 2)
    assert.ok(p1 >= 2 && o1 < 2)
    assert.ok(lesson.answer.includes('0.2 米') && lesson.answer.includes('相反'))
  })

  it('10. growth-compare：linearValue/exponentialValue 多点及翻盘区间，lesson 120 vs 135', () => {
    const { card, lesson } = getCardAndLesson('growth-compare')
    assert.equal(GROWTH.start, 100)
    assert.ok(card.context.includes('100 + 25t') && card.context.includes('1.15'))
    for (const m of [0, 1, 6, 7, 8, 12, 24]) {
      assertClose(linearValue(m), 100 + 25 * m, 1e-9, `linear(${m})`)
      assertClose(exponentialValue(m), 100 * 1.15 ** m, 1e-6, `exp(${m})`)
    }
    // 非默认参数 g 检验
    assertClose(linearValue(4, { start: 50, linearStep: 10, ratio: 1.2 }), 90, 1e-9)
    assertClose(exponentialValue(4, { start: 50, linearStep: 10, ratio: 1.2 }), 50 * 1.2 ** 4, 1e-6)
    // 指数在 m=7..8 之间反超线性
    assert.ok(exponentialValue(7) < linearValue(7))
    assert.ok(exponentialValue(8) > linearValue(8))

    assert.equal(60 + 30 * 2, 120)
    assertClose(60 * 1.5 * 1.5, 135, 1e-9)
    assert.ok(lesson.answer.includes('120') && lesson.answer.includes('135'))
  })

  it('11. optimization-tradeoff：可行域、内/外部点与含并列最优的 bestVertices(w)', () => {
    const { lesson } = getCardAndLesson('optimization-tradeoff')
    assert.equal(TRADEOFF.time.limit, 12)
    assert.equal(TRADEOFF.material.limit, 12)
    for (const v of FEASIBLE_VERTICES) {
      assert.equal(constraintUse(v.x, v.y).feasible, true, `顶点 ${v.name} 应可行`)
    }
    const inside = TRADEOFF_MARKS.find((m) => m.id === 'inside')
    const outside = TRADEOFF_MARKS.find((m) => m.id === 'outside')
    assert.equal(constraintUse(inside.x, inside.y).feasible, true)
    assert.equal(constraintUse(outside.x, outside.y).feasible, false)
    assert.equal(constraintUse(outside.x, outside.y).timeOk, false)
    assert.equal(constraintUse(outside.x, outside.y).materialOk, false)

    // 唯一最优与并列最优全覆盖
    const bv025 = bestVertices(0.25)
    assert.deepEqual(bv025.map((v) => [v.x, v.y]), [[6, 0]])
    assertClose(bv025[0].value, objectiveValue(6, 0, 0.25), 1e-9)

    const bv05 = bestVertices(0.5) // 与 2x + y = 12 平行 -> 并列最优！
    assert.deepEqual(bv05.map((v) => [v.x, v.y]), [[6, 0], [4, 4]])
    assertClose(bv05[0].value, 6, 1e-9)
    assertClose(bv05[1].value, 6, 1e-9)

    const bv1 = bestVertices(1)
    assert.deepEqual(bv1.map((v) => [v.x, v.y]), [[4, 4]])
    assertClose(bv1[0].value, 8, 1e-9)

    const bv2 = bestVertices(2) // 与 x + 2y = 12 平行 -> 并列最优！
    assert.deepEqual(bv2.map((v) => [v.x, v.y]), [[4, 4], [0, 6]])
    assertClose(bv2[0].value, 12, 1e-9)
    assertClose(bv2[1].value, 12, 1e-9)

    const bv4 = bestVertices(4)
    assert.deepEqual(bv4.map((v) => [v.x, v.y]), [[0, 6]])
    assertClose(bv4[0].value, 24, 1e-9)

    // lesson: 甲 (3,3) 支配乙 (2,2)
    assert.equal(constraintUse(3, 3).feasible, true)
    assert.equal(constraintUse(2, 2).feasible, true)
    assert.ok(lesson.answer.includes('支配'))
  })

  it('12. periodic-phase：waveValue/firstPeakTime/waveReading（含负相移与异周期）', () => {
    const { lesson } = getCardAndLesson('periodic-phase')
    assert.equal(REFERENCE_WAVE.period, 12)
    assert.equal(firstPeakTime(12, 0), 3)
    assert.equal(firstPeakTime(12, 2), 5)

    // 负相移：小幅与跨周期折叠
    const negSmall = waveReading({ amplitude: 1, period: 12, phase: -2 })
    assert.equal(negSmall.peak, 1)
    assert.equal(negSmall.shift, -2)
    assert.equal(negSmall.samePeriod, true)
    assertClose(waveValue(negSmall.peak, 1, 12, -2), 1, 1e-9)

    const negWrap = waveReading({ amplitude: 1.5, period: 12, phase: -5 })
    assert.equal(negWrap.peak, 10)
    assert.equal(negWrap.shift, 7)
    assertClose(waveValue(10, 1.5, 12, -5), 1.5, 1e-9)

    // 反相叠加抵消
    for (const t of [0, 1.5, 3, 6.2, 9.8, 12]) {
      assertClose(waveValue(t, 1, 12, 0) + waveValue(t, 1, 12, 6), 0, 1e-9, `反相抵消 t=${t}`)
    }

    // 异周期非默认输入
    const diffP = waveReading({ amplitude: 1.6, period: 8, phase: -1 })
    assert.equal(diffP.peak, 1)
    assert.equal(diffP.shift, -2)
    assert.equal(diffP.samePeriod, false)
    assertClose(waveValue(1, 1.6, 8, -1), 1.6, 1e-9)

    assert.ok(lesson.answer.includes('5 − 3 = 2') && lesson.answer.includes('φ = 2 小时'))
  })
})

// ============================================================================
// 三、扩展 12 张知识卡独立数学对拍
// ============================================================================
describe('扩展 12 张知识卡 · 严格位置参数、非默认多组输入与 W10 口径', () => {
  it('13. central-tendency-outliers：含双众数非默认输入与 lesson 员工薪资', () => {
    const { card, lesson } = getCardAndLesson('central-tendency-outliers')
    assert.equal(READING_BASE_9.length, 9)

    const r0 = centralTendencyReading(false)
    assert.equal(r0.sum, 45)
    assert.equal(r0.mean, 5)
    assert.equal(r0.median, 5)
    assert.deepEqual(r0.modes, [4])
    assert.deepEqual(card.results[0].values, [r0.mean, r0.median])

    const r1 = centralTendencyReading(true, 25)
    assert.equal(r1.sum, 70)
    assert.equal(r1.mean, 7)
    assert.equal(r1.median, 5)
    assert.equal(r1.belowMean, 8)
    assert.equal(r1.aboveMean, 2)
    assert.equal(r1.meanMedianGap, 2)
    assert.deepEqual(card.results[1].values, [r1.mean, r1.median])

    // 非默认输入：双众数 [4, 6]
    const rBi = centralTendencyReading(true, 6)
    assert.equal(rBi.sum, 51)
    assert.equal(rBi.mean, 5.1)
    assert.equal(rBi.median, 5)
    assert.deepEqual(rBi.modes, [4, 6])
    assert.equal(rBi.modeFreq, 3)

    // 边界裁剪
    assert.equal(centralTendencyReading(true, 99).tenthValue, 30)

    const salaries = [4000, 4200, 4500, 4500, 12800]
    const salSum = salaries.reduce((a, b) => a + b, 0)
    assert.equal(salSum, 30000)
    assert.equal(salSum / 5, 6000)
    assert.ok(lesson.answer.includes('30000') && lesson.answer.includes('6000') && lesson.answer.includes('4500'))
  })

  it('14. range-and-spread：真实断言 meanAbsDev 与 shootingC 及 lesson 两城温差', () => {
    const { card, lesson } = getCardAndLesson('range-and-spread')
    const sA = rangeStats(SHOOTING_A)
    const sB = rangeStats(SHOOTING_B)
    const sC4 = rangeStats(shootingC(4))

    assert.equal(sA.mean, 8)
    assert.equal(sA.range, 2)
    assertClose(sA.meanAbsDev, 0.4, 1e-9, 'SHOOTING_A meanAbsDev')
    assert.equal(sB.mean, 8)
    assert.equal(sB.range, 5)
    assertClose(sB.meanAbsDev, 2.0, 1e-9, 'SHOOTING_B meanAbsDev')

    assert.deepEqual(card.results[0].values, [sA.mean, sB.mean])
    assert.deepEqual(card.results[1].values, [sA.range, sB.range])

    // 反例丙：极差与乙相同均为 5，但平均绝对偏差 1.6 < 2.0
    assert.deepEqual(shootingC(4), [9, 9, 9, 9, 4])
    assert.equal(sC4.mean, 8)
    assert.equal(sC4.range, 5)
    assertClose(sC4.meanAbsDev, 1.6, 1e-9, 'shootingC(4) meanAbsDev')
    assert.ok(sC4.meanAbsDev < sB.meanAbsDev)

    // 非默认 shootingC 输入与越界裁剪
    const sC6 = rangeStats(shootingC(6))
    assert.equal(sC6.mean, 8.4)
    assert.equal(sC6.range, 3)
    assertClose(sC6.meanAbsDev, 0.96, 1e-9, 'shootingC(6) meanAbsDev')

    const sC9 = rangeStats(shootingC(9))
    assert.equal(sC9.range, 0)
    assert.equal(sC9.meanAbsDev, 0)

    assert.deepEqual(shootingC(1), [9, 9, 9, 9, 3])
    const sC3 = rangeStats(shootingC(1))
    assert.equal(sC3.range, 6)
    assertClose(sC3.meanAbsDev, 1.92, 1e-9, 'shootingC(3) meanAbsDev')

    assert.equal(rangeStats([]).n, 0)
    assert.equal(rangeStats([]).modeValue, null)

    const cityA = rangeStats([6, 7, 8, 7, 7])
    const cityB = rangeStats([3, 11, 7, 4, 10])
    assert.equal(cityA.mean, 7)
    assert.equal(cityB.mean, 7)
    assert.equal(cityA.range, 2)
    assert.equal(cityB.range, 8)
    assert.ok(lesson.answer.includes('2 ℃') && lesson.answer.includes('8 ℃'))
  })

  it('15. unit-dimensional-check：严格位置参数 unitSpeedReading(sKm, tMin) 多组非默认校验', () => {
    const { card, lesson } = getCardAndLesson('unit-dimensional-check')
    // 卡片算例 (6, 20)
    const rDefault = unitSpeedReading(6, 20)
    assert.equal(rDefault.tHoursFraction, '1/3')
    assert.equal(rDefault.wrongDisplay, 0.3)
    assert.equal(rDefault.wrongMetersPerHour, 300)
    assert.equal(rDefault.correctSpeed, 18)
    assert.deepEqual(card.results[0].values, [rDefault.wrongDisplay, rDefault.correctSpeed])
    assert.deepEqual(card.results[1].values, [rDefault.correctSpeed, rDefault.correctSpeed])

    // 多组非默认输入（包含任务点名的 (10, 30)）
    const cases = [
      [10, 30, '1/2', 0.5, 0.33, 333, 20],
      [15, 45, '3/4', 0.75, 0.33, 333, 20],
      [12, 15, '1/4', 0.25, 0.8, 800, 48],
      [9, 60, '1', 1, 0.15, 150, 9],
      [7, 25, '5/12', roundDigits(25 / 60, 4), 0.28, 280, 16.8],
    ]
    for (const [s, t, frac, hours, wDisp, wMph, cSpeed] of cases) {
      const r = unitSpeedReading(s, t)
      assert.equal(r.sKm, s)
      assert.equal(r.tMin, t)
      assert.equal(r.tHoursFraction, frac, `(${s},${t}) fraction`)
      assertClose(r.tHours, hours, 1e-4, `(${s},${t}) tHours`)
      assertClose(r.wrongDisplay, wDisp, 0.01, `(${s},${t}) wrongDisplay`)
      assert.equal(r.wrongMetersPerHour, wMph, `(${s},${t}) wrongMetersPerHour`)
      assertClose(r.correctSpeed, cSpeed, 0.01, `(${s},${t}) correctSpeed`)
      assertClose(r.correctSpeedExact / r.wrongRaw, 60, 0.05, `(${s},${t}) 60倍关系`)
    }

    const perMeter = 17.8 / 2
    assertClose(perMeter, 8.9, 1e-9)
    assertClose(perMeter * 0.5, 4.45, 1e-9)
    assert.ok(lesson.answer.includes('8.9') && lesson.answer.includes('4.45'))
  })

  it('16. ordered-enumeration：严格位置参数 enumerateCoins(N)、去重无重复解并与穷举全集一致', () => {
    const { card, lesson } = getCardAndLesson('ordered-enumeration')
    for (let n = 5; n <= 12; n++) {
      const res = enumerateCoins(n)
      assert.equal(res.targetYuan, n)
      const labels = res.solutions.map((s) => s.tupleLabel)
      // 严查无重复解
      assert.equal(new Set(labels).size, labels.length, `N=${n} 枚举存在重复解`)
      // 与独立三重穷举全集严格一致（不重不漏）
      const expectedSet = bruteForceCoins(n)
      assert.deepEqual(new Set(labels), expectedSet, `N=${n} 枚举集合与穷举全集不一致`)
      assert.equal(res.total, expectedSet.size)

      let groupedTotal = 0
      for (const g of res.groups) {
        groupedTotal += g.count
        for (let i = 1; i < g.items.length; i++) {
          assert.ok(g.items[i].b < g.items[i - 1].b, `N=${n} 组内 b 未严格递减`)
        }
      }
      assert.equal(groupedTotal, res.total)
      for (const sol of res.solutions) {
        assert.equal(5 * sol.a + 2 * sol.b + sol.c, n)
        assert.ok(Number.isInteger(sol.a) && sol.a >= 0)
        assert.ok(Number.isInteger(sol.b) && sol.b >= 0)
        assert.ok(Number.isInteger(sol.c) && sol.c >= 0)
      }
    }

    // 卡片算例 N=7 与非默认 N=11 重点验证
    const r7 = enumerateCoins(7)
    assert.deepEqual(r7.groups.map((g) => g.count), card.results[1].values)
    assert.equal(r7.total, 6)
    const m7 = unorderedDemoMissing(7)
    assert.equal(m7.total, 6)
    assert.equal(m7.exampleCount, 5)
    assert.equal(m7.omittedTuple.tupleLabel, '(0, 0, 7)')
    assert.equal(m7.isCanonicalSeven, true)
    assert.equal(card.results[0].values[0] + card.results[0].values[1], m7.exampleCount)

    const r11 = enumerateCoins(11)
    assert.equal(r11.total, 11)
    assert.deepEqual(r11.groups.map((g) => g.count), [1, 4, 6])
    const m11 = unorderedDemoMissing(11)
    assert.equal(m11.exampleCount, 10)
    assert.equal(m11.missingCount, 1)
    assert.equal(m11.omittedTuple.tupleLabel, '(0, 0, 11)')
    assert.equal(m11.isCanonicalSeven, false)

    // lesson: 5a + 2b = 16
    const sols16 = []
    for (let a = 0; a <= Math.floor(16 / 5); a++) {
      if ((16 - 5 * a) % 2 === 0) sols16.push([a, (16 - 5 * a) / 2])
    }
    assert.deepEqual(sols16, [[0, 8], [2, 3]])
    assert.ok(lesson.answer.includes('8 张') && lesson.answer.includes('3 张') && lesson.answer.includes('2 种'))
  })

  it('17. frequency-probability-estimate：coinTrialReading(0,10)/(0,500) 与卡片精确对齐', () => {
    const { card, lesson } = getCardAndLesson('frequency-probability-estimate')
    const t10 = coinTrialReading(0, 10)
    const t500 = coinTrialReading(0, 500)
    assert.equal(t10.heads, 7)
    assert.equal(t10.tails, 3)
    assert.equal(t10.freqPct, 70)
    assert.equal(t10.diffPp, 20)
    assert.deepEqual(card.results[0].values, [t10.freqPct, t10.theoryPct])

    assert.equal(t500.heads, 246)
    assert.equal(t500.tails, 254)
    assert.equal(t500.freqPct, 49.2)
    assert.equal(t500.diffPp, -0.8)
    assert.deepEqual(card.results[1].values, [t500.freqPct, t500.theoryPct])

    // 独立伪随机组前缀和与可复现性检查
    for (const idx of [1, 2]) {
      const series = COIN_SERIES[idx]
      assert.equal(series.kind, 'random')
      for (const n of [10, 120, 500]) {
        const manualHeads = series.flips.slice(0, n).reduce((a, b) => a + b, 0)
        const ev = evaluateCoinSeries(series, n)
        assert.equal(ev.heads, manualHeads)
        assert.equal(ev.tails, n - manualHeads)
        assertClose(ev.freqPct, roundDigits((manualHeads / n) * 100, 1), 1e-9)
      }
    }
    const replay = buildIndependentCoinSeries(1, 'replay', 101)
    assert.deepEqual(replay.flips, COIN_SERIES[1].flips)

    assertClose((1 / 5) * 100, 20, 1e-9)
    assertClose((8 / 200) * 100, 4, 1e-9)
    assert.ok(lesson.question.includes('20%') && lesson.question.includes('4%'))
    assert.ok(lesson.answer.includes('4%') && lesson.answer.includes('20 个百分点'))
  })

  it('18. quadratic-domain-extremum：含左端点、右端点、顶点与边界归一化', () => {
    const { card, lesson } = getCardAndLesson('quadratic-domain-extremum')
    assert.equal(QUADRATIC_FENCE.axis, 5)
    assert.equal(quadraticLength(5), 10)
    assert.equal(quadraticArea(5), 50)

    const rVertex = quadraticRangeReading(1, 8)
    assert.equal(rVertex.includesAxis, true)
    assert.equal(rVertex.bestKind, 'vertex')
    assert.equal(rVertex.bestX, 5)
    assert.equal(rVertex.bestArea, 50)
    assert.equal(rVertex.gapToVertex, 0)
    assert.deepEqual(card.results[0].values, [50, rVertex.bestArea])

    const rRight = quadraticRangeReading(1, 3)
    assert.equal(rRight.includesAxis, false)
    assert.equal(rRight.bestKind, 'right')
    assert.equal(rRight.bestX, 3)
    assert.equal(rRight.bestLength, 14)
    assert.equal(rRight.bestArea, 42)
    assert.equal(rRight.gapToVertex, 8)
    assert.deepEqual(card.results[1].values, [50, rRight.bestArea])

    // 左端点最优（必测！）
    const rLeft1 = quadraticRangeReading(6, 9)
    assert.equal(rLeft1.includesAxis, false)
    assert.equal(rLeft1.bestKind, 'left')
    assert.equal(rLeft1.bestX, 6)
    assert.equal(rLeft1.bestLength, 8)
    assert.equal(rLeft1.bestArea, 48)
    assert.equal(rLeft1.rightArea, 18)
    assert.equal(rLeft1.gapToVertex, 2)

    const rLeft2 = quadraticRangeReading(7, 9.5)
    assert.equal(rLeft2.bestKind, 'left')
    assert.equal(rLeft2.bestX, 7)
    assert.equal(rLeft2.bestArea, 42)
    assertClose(rLeft2.rightArea, 9.5, 1e-9)

    // 边界归一化最小间距 >= 0.5
    assert.deepEqual(normalizeQuadraticRange(4, 3, 'min'), { xMin: 4, xMax: 4.5 })
    assert.deepEqual(normalizeQuadraticRange(6, 5, 'max'), { xMin: 4.5, xMax: 5 })

    // lesson: L(p) = (p-10)(40-p) 在 [10,22] 的右端点最大值 216
    assert.equal((22 - 10) * (40 - 22), 216)
    assert.ok(lesson.answer.includes('p = 25') && lesson.answer.includes('p = 22') && lesson.answer.includes('216 元'))
  })

  it('19. linear-trend-and-residual：逐点 e、sumE、maxAbsE、sse 与 OLS 对拍', () => {
    const { card, lesson } = getCardAndLesson('linear-trend-and-residual')
    const [preA, preB] = RESIDUAL_PRESETS
    const resA = residualReading(preA.k, preA.b)
    assert.deepEqual(resA.rows.map((r) => r.e), [0, 0.25, -0.5, -2.25, 0])
    assertClose(resA.sse, 5.375, 1e-4, 'A.sse')
    assertClose(resA.maxAbsE, 2.25, 1e-4, 'A.maxAbsE')
    assertClose(resA.sumE, -2.5, 1e-4, 'A.sumE')

    const resB = residualReading(preB.k, preB.b)
    assert.deepEqual(resB.rows.map((r) => r.e), [0, 0.5, 0, -1.5, 1])
    assertClose(resB.sse, 3.5, 1e-4, 'B.sse')
    assertClose(resB.maxAbsE, 1.5, 1e-4, 'B.maxAbsE')
    assertClose(resB.sumE, 0, 1e-4, 'B.sumE')
    assert.deepEqual(card.results[0].values, [resA.sse, resB.sse])

    // 独立验证 B 恰好等于最小二乘最优解
    const meanX = RESIDUAL_POINTS.reduce((s, p) => s + p.x, 0) / RESIDUAL_POINTS.length
    const meanY = RESIDUAL_POINTS.reduce((s, p) => s + p.y, 0) / RESIDUAL_POINTS.length
    const sxx = RESIDUAL_POINTS.reduce((s, p) => s + (p.x - meanX) ** 2, 0)
    const sxy = RESIDUAL_POINTS.reduce((s, p) => s + (p.x - meanX) * (p.y - meanY), 0)
    assertClose(sxy / sxx, preB.k, 1e-9, 'OLS slope')
    assertClose(meanY - (sxy / sxx) * meanX, preB.b, 1e-9, 'OLS intercept')

    // 非默认直线 (4, 1) 全字段校验
    const resC = residualReading(4, 1)
    assert.deepEqual(resC.rows.map((r) => r.yHat), [5, 9, 13, 17, 21])
    assert.deepEqual(resC.rows.map((r) => r.e), [1, 1, 0, -2, 0])
    assertClose(resC.sumE, 0, 1e-4)
    assertClose(resC.maxAbsE, 2, 1e-4)
    assertClose(resC.sse, 6, 1e-4)

    // lesson: y=(8/3)x+1/3 在 x=2, 3 的残差
    const e2 = 5 - ((8 / 3) * 2 + 1 / 3)
    const e3 = 7 - ((8 / 3) * 3 + 1 / 3)
    assertClose(e2, -2 / 3, 1e-9)
    assertClose(e3, -4 / 3, 1e-9)
    assert.ok(lesson.answer.includes('5.67') && lesson.answer.includes('−0.67') && lesson.answer.includes('8.33') && lesson.answer.includes('−1.33'))
  })

  it('20. extrapolation-boundary：heightLinear/Reference/Reading 内插、外推与插值边界', () => {
    const { card, lesson } = getCardAndLesson('extrapolation-boundary')
    assert.equal(HEIGHT_MODEL.fitMax, 16)
    const r13 = heightReading(13)
    assert.equal(r13.linear, 158)
    assert.equal(r13.reference, 159)
    assert.equal(r13.diff, -1)
    assert.equal(r13.isExtrapolation, false)
    assert.deepEqual(card.results[0].values, [r13.linear, r13.reference])

    const r30 = heightReading(30)
    assert.equal(r30.linear, 260)
    assert.equal(r30.reference, 178)
    assert.equal(r30.diff, 82)
    assert.equal(r30.isExtrapolation, true)
    assert.deepEqual(card.results[1].values, [r30.linear, r30.reference])

    // 边界 16 vs 17 及小数线性插值
    assert.equal(heightReading(16).isExtrapolation, false)
    const r17 = heightReading(17)
    assert.equal(r17.isExtrapolation, true)
    assertClose(r17.linear, heightLinear(17), 1e-9)
    assertClose(r17.reference, 176.5, 1e-9)
    assertClose(r17.diff, 5.5, 1e-9)
    assertClose(heightReference(17.5), 177, 1e-9)

    assert.equal(85 - 4 * 20, 5)
    assert.ok(lesson.answer.includes('5 ℃') && lesson.answer.includes('25 ℃') && lesson.answer.includes('20 ℃'))
  })

  it('21. conditional-probability-base-rate：自然频数、精确概率与 lesson 1% 基率', () => {
    const { card, lesson } = getCardAndLesson('conditional-probability-base-rate')
    const rDef = baseRateReading(BASE_RATE_DEFAULT)
    assert.equal(rDef.sick, 20)
    assert.equal(rDef.healthy, 980)
    assert.equal(rDef.tp, 18)
    assert.equal(rDef.fp, 49)
    assert.equal(rDef.totalPos, 67)
    assert.equal(rDef.pPosGivenSickPct, 90)
    assert.equal(rDef.pSickGivenPosPct, 26.9)
    assert.equal(rDef.pHealthyGivenPosPct, 73.1)
    assert.equal(rDef.isRoundedApprox, false)
    assert.deepEqual(card.results[0].values, [90, 10])
    assert.deepEqual(card.results[1].values, [rDef.pSickGivenPosPct, rDef.pHealthyGivenPosPct])

    // 对照 lesson 的非默认 1% 基率场景
    const rLes = baseRateReading({ total: 1000, prevalencePct: 1, sensitivityPct: 100, falsePositivePct: 2 })
    assert.equal(rLes.tp, 10)
    assert.equal(rLes.fp, 20)
    assertClose(rLes.exactFp, 19.8, 1e-9)
    assert.equal(rLes.isRoundedApprox, true)
    assert.equal(rLes.totalPos, 30)
    assertClose(rLes.pSickGivenPosPct, 33.3, 0.05)
    assert.ok(lesson.answer.includes('19.8') && lesson.answer.includes('33.3%'))

    // 非默认高基率 20%
    const rHigh = baseRateReading({ total: 1000, prevalencePct: 20, sensitivityPct: 90, falsePositivePct: 5 })
    assert.equal(rHigh.tp, 180)
    assert.equal(rHigh.fp, 40)
    assertClose(rHigh.pSickGivenPosPct, (180 / 220) * 100, 0.05)
  })

  it('22. expected-value-vs-risk：含 p < 9/13 反转与 W10 校园义卖文创盲盒净收益 0 元', () => {
    const { card, lesson } = getCardAndLesson('expected-value-vs-risk')
    assert.equal(EXPECTED_PLANS[0].sunny, 120)
    assert.equal(EXPECTED_PLANS[1].rainy, -140)
    assertClose(EXPECTED_BREAK_EVEN_P, 9 / 13, 1e-12)

    const r07 = expectedRiskReading(0.7)
    assert.equal(r07.expectedA, 96)
    assert.equal(r07.expectedB, 98)
    assert.equal(r07.diffBMinusA, 2)
    assert.equal(r07.betterByExpected, 'B')
    assert.equal(r07.hasLossRiskA, false)
    assert.equal(r07.hasLossRiskB, true)
    assertClose(r07.lossProbB, 0.3, 1e-9)
    assert.deepEqual(card.results[0].values, [r07.expectedA, r07.expectedB])
    assert.deepEqual(card.results[1].values, [r07.worstA, r07.worstB])

    // 精确盈亏平衡点 tie
    const rTie = expectedRiskReading(9 / 13)
    assertClose(rTie.expectedA, rTie.expectedB, 0.05, '盈亏平衡点期望应相等')
    assert.equal(rTie.betterByExpected, 'tie')

    // p < 9/13 反转（必测！）
    for (const p of [0.3, 0.5, 0.6, 0.68]) {
      const r = expectedRiskReading(p)
      assert.equal(r.betterByExpected, 'A', `p=${p} < 9/13 时应反转为甲期望更高`)
      assertClose(r.expectedA, 80 * p + 40, 0.02, `expectedA(${p})`)
      assertClose(r.expectedB, 340 * p - 140, 0.02, `expectedB(${p})`)
      assert.ok(r.diffBMinusA < 0)
    }
    assert.equal(expectedRiskReading(0.71).betterByExpected, 'B')

    // W10 口径：换情境练习为校园义卖文创盲盒（扣 10 元成本，期望净收益 = 0 元）
    const boxA = 0.5 * (20 - 10) + 0.5 * (0 - 10)
    const boxB = 0.01 * (1000 - 10) + 0.99 * (0 - 10)
    assertClose(boxA, 0, 1e-9)
    assertClose(boxB, 0, 1e-9)
    assert.ok(lesson.question.includes('文创盲盒') && lesson.question.includes('10 元'))
    assert.ok(
      lesson.answer.includes('+10') &&
      lesson.answer.includes('−10') &&
      lesson.answer.includes('+990') &&
      lesson.answer.includes('0 元') &&
      lesson.answer.includes('99%'),
    )
  })

  it('23. correlation-not-causation：位置参数与 W10 预设扰动/禁词/混杂边界核对', () => {
    const { card, lesson } = getCardAndLesson('correlation-not-causation')
    assert.equal(CORRELATION_SCENARIOS.length, 3)

    const rUnctl = correlationSimReading(0, 180)
    assert.equal(rUnctl.isControlled, false)
    assert.equal(rUnctl.drinkChange, 360)
    assert.equal(rUnctl.rescueChange, 12)
    assert.deepEqual(card.results[0].values, [rUnctl.coolRescues, rUnctl.hotRescues])

    const rCtl180 = correlationSimReading(1, 180)
    assert.equal(rCtl180.isControlled, true)
    assert.equal(rCtl180.limitedDrinks, 180)
    assert.equal(rCtl180.fluctuation, -1)
    assert.equal(rCtl180.limitedRescues, 13)
    assert.equal(rCtl180.drinkChange, -300)
    assert.equal(rCtl180.rescueChange, -1)
    assert.deepEqual(card.results[1].values, [rCtl180.hotRescues, rCtl180.limitedRescues])

    // 非默认限售档位扫频：仅允许 0 或 −1 扰动，480 杯归零
    for (let lim = 120; lim <= 480; lim += 20) {
      const r = correlationSimReading(1, lim)
      const stepIdx = (lim - 120) / 20
      const expFluc = lim === 480 ? 0 : (stepIdx % 2 === 1 ? -1 : 0)
      assert.equal(r.fluctuation, expFluc, `xLimit=${lim} fluctuation`)
      assert.equal(r.limitedRescues, 14 + expFluc, `xLimit=${lim} limitedRescues`)
      assert.ok(r.limitedRescues === 13 || r.limitedRescues === 14)
    }

    // W10 文案口径：预设扰动 + 混杂变量边界说明 + 严禁旧词
    const corpus = JSON.stringify({ card, lesson, note: rCtl180.formulaNote })
    assert.ok(card.context.includes('预设的 0 或 −1 次扰动'))
    assert.ok(card.results[1].answer.includes('不等于真实世界仅控制气温就已证明无因果'))
    assert.ok(rCtl180.formulaNote.includes('预设的 0 或 −1 次扰动'))
    assert.ok(rCtl180.formulaNote.includes('不等于真实世界仅控制气温就已证明无因果'))
    assert.ok(!corpus.includes('±1 次随机起伏'), '发现已废止措辞：±1 次随机起伏')
    assert.ok(!corpus.includes('基线观测值'), '发现已废止措辞：基线观测值')
    assert.ok(lesson.answer.includes('年龄/年级') && lesson.answer.includes('控制单一变量只是排查混杂变量的一步'))
  })

  it('24. discrete-vs-continuous-rounding：位置参数双模式 lower/upper（校车与笔记本）', () => {
    const { card, lesson } = getCardAndLesson('discrete-vs-continuous-rounding')
    // lower 校车向上取整（含位置参数 0 / 'lower'）
    const bus135 = roundingConstraintReading(0, 135)
    const bus135Str = roundingConstraintReading('lower', 135)
    assert.deepEqual(bus135, bus135Str)
    assert.equal(bus135.floorVal, 4)
    assert.equal(bus135.ceilVal, 5)
    assert.equal(bus135.roundedVal, 4)
    assert.equal(bus135.floorFeasible, false)
    assert.equal(bus135.ceilFeasible, true)
    assert.equal(bus135.roundedViolates, true)
    assert.equal(bus135.optimalVal, 5)
    assert.equal(bus135.optimalCost, 4000)
    assert.equal(bus135.floorDiff, -7)
    assert.equal(bus135.ceilDiff, 25)
    assert.deepEqual(card.results[0].values, [bus135.floorTotal, 135])
    assert.deepEqual(card.results[1].values, [bus135.ceilTotal, 135])

    // lower 非默认与整除边界
    const bus110 = roundingConstraintReading('lower', 110)
    assert.equal(bus110.floorTotal, 96)
    assert.equal(bus110.ceilTotal, 128)
    assert.equal(bus110.roundedViolates, true)
    assert.equal(bus110.optimalVal, 4)
    assert.equal(bus110.optimalCost, 3200)

    const bus160 = roundingConstraintReading(0, 160)
    assert.equal(bus160.isExact, true)
    assert.equal(bus160.roundedViolates, false)
    assert.equal(bus160.optimalVal, 5)
    assert.equal(bus160.ceilDiff, 0)

    // upper 笔记本向下取整 18x ≤ B（含位置参数 1 / 'upper'）
    const nb100 = roundingConstraintReading(1, 100)
    const nb100Str = roundingConstraintReading('upper', 100)
    assert.deepEqual(nb100, nb100Str)
    assert.equal(nb100.expression, '18x ≤ 100')
    assert.equal(nb100.floorVal, 5)
    assert.equal(nb100.ceilVal, 6)
    assert.equal(nb100.roundedVal, 6)
    assert.equal(nb100.floorFeasible, true)
    assert.equal(nb100.ceilFeasible, false)
    assert.equal(nb100.roundedViolates, true)
    assert.equal(nb100.optimalVal, 5)
    assert.equal(nb100.optimalCost, 90)
    assert.equal(nb100.ceilCost, 108)
    assert.equal(nb100.floorDiff, 10)
    assert.equal(nb100.ceilDiff, 8)
    assert.ok(lesson.answer.includes('108 元') && lesson.answer.includes('5 本') && lesson.answer.includes('90 元') && lesson.answer.includes('10 元'))

    // upper 非默认与整除边界
    const nb120 = roundingConstraintReading('upper', 120)
    assert.equal(nb120.optimalVal, 6)
    assert.equal(nb120.optimalCost, 108)
    assert.equal(nb120.ceilCost, 126)
    assert.equal(nb120.roundedViolates, true)
    assert.equal(nb120.floorDiff, 12)

    const nb90 = roundingConstraintReading(1, 90)
    assert.equal(nb90.isExact, true)
    assert.equal(nb90.roundedViolates, false)
    assert.equal(nb90.optimalVal, 5)
    assert.equal(nb90.floorDiff, 0)
  })
})

// ============================================================================
// 四、6 个课堂案例真实 compute 导出对拍
// ============================================================================
describe('6 个课堂案例 · 全量 compute 计算与边界条件对拍', () => {
  it('6 个案例齐备且初始参数均可执行无 NaN', () => {
    assert.equal(SECONDARY_CASES.length, 6)
    for (const c of SECONDARY_CASES) {
      const res = c.compute(initialParams(c))
      assert.ok(res && typeof res === 'object', `${c.id} compute 返回无效`)
    }
  })

  it('junior-purchase：转折点 <=20、=20、>20 及 overBudget 边界', () => {
    const c = findSecondaryCase('junior-purchase')
    for (const [q, budget, expA, expB, expC, expOver] of [
      [10, 50, 40, 60, 36, [false, true, false]],
      [20, 72, 80, 90, 72, [true, true, false]],
      [21, 90, 84, 93, 74, [false, true, false]],
      [30, 120, 120, 120, 92, [false, false, false]],
      [30, 119, 120, 120, 92, [true, true, false]],
      [40, 150, 160, 150, 112, [true, false, false]],
    ]) {
      const res = c.compute({ quantity: q, budget })
      assert.deepEqual(res.plans.map((p) => p.cost), [expA, expB, expC], `q=${q} costs`)
      assert.deepEqual(res.plans.map((p) => p.overBudget), expOver, `q=${q},b=${budget} overBudget`)
    }
  })

  it('junior-water：waterCompute 三档边界、跨阶梯节水与非法输入拦截', () => {
    const c = findSecondaryCase('junior-water')
    assert.equal(tieredWaterBill(-0.1), null)
    assert.equal(tieredWaterBill(Number.NaN), null)

    const b18 = tieredWaterBill(18)
    assert.equal(b18.total, 54)
    assert.equal(b18.tierIndex, 0)
    assert.equal(b18.marginal, 3)
    assert.equal(b18.nextTierPrice, 4.5)

    const b30 = tieredWaterBill(30)
    assert.equal(b30.total, 108)
    assert.equal(b30.tierIndex, 1)
    assert.equal(b30.nextTierPrice, 6)

    const resCross = c.compute({ usage: 20, saving: 4, budget: 60 })
    assert.equal(resCross.current.total, 63) // 18*3 + 2*4.5
    assert.equal(resCross.savedUsage, 16)
    assert.equal(resCross.saved.total, 48) // 16*3
    assert.equal(resCross.savingAmount, 15) // 2*4.5 + 2*3
    assert.equal(resCross.overBudget, true)
    assert.equal(resCross.savedOverBudget, false)
    assert.equal(resCross.months.filter((m) => m.holdout).length, 2)
  })

  it('junior-commute：commuteCompute 三方式耗时、交点与早高峰留出记录', () => {
    const c = findSecondaryCase('junior-commute')
    assert.equal(commuteOptionTime(COMMUTE_OPTIONS[0], -1, 4), null)
    assert.equal(commuteOptionTime(COMMUTE_OPTIONS[2], 4, -1), null)

    const res = c.compute({ distance: 4.5, busWait: 4, deadline: 25 })
    assert.deepEqual(res.options.map((o) => o.total), [54, 22, 21.25])
    assert.deepEqual(res.options.map((o) => o.overDeadline), [true, false, false])
    const ixById = Object.fromEntries(res.intersections.map((x) => [x.id, x.distance]))
    assertClose(ixById['walk-bike'], 0.5, 0.01)
    assertClose(ixById['walk-bus'], 10 / 9.5, 0.01)
    assertClose(ixById['bike-bus'], 4, 0.01)

    // w=10 时 bike-bus 交点恰好落在 maxDistance=8 边界
    const ix10 = commuteIntersections(10, 8).find((x) => x.id === 'bike-bus')
    assert.equal(ix10.distance, 8)
    assert.equal(res.records.length, COMMUTE_OBSERVATIONS.length)
    assert.equal(res.records.find((r) => r.t === 5).overDeadline, true)
    assert.equal(res.records.filter((r) => r.holdout).length, 2)
  })

  it('senior-tide：tideCompute 留出点残差、窗口计数与非法周期拦截', () => {
    const c = findSecondaryCase('senior-tide')
    assert.equal(tideHeight({ mean: 2.2, amplitude: 0.8, period: 0, peak: 4 }, 2), null)
    assert.equal(tideHeight({ mean: 2.2, amplitude: 0.8, period: -12, peak: 4 }, 2), null)

    const p = initialParams(c)
    const res = c.compute(p)
    const holdouts = res.rows.filter((r) => r.holdout)
    assert.deepEqual(holdouts.map((r) => r.t), [16, 18])
    for (const row of holdouts) {
      const exp = p.mean + p.amplitude * Math.cos((2 * Math.PI * (row.t - p.peak)) / p.period)
      assertClose(row.predicted, round2(exp), 0.01, `tide t=${row.t}`)
      assertClose(row.diff, round2(exp - row.h), 0.02, `tide diff t=${row.t}`)
    }
    assert.equal(res.windowCount, 9) // 19..23 步长 0.5
    const manualBelow = res.window.filter((w) => w.predicted < p.threshold).length
    assert.equal(res.belowCount, manualBelow)
  })

  it('senior-growth：growthCompute 留出点、外推标记与 r<=-100 拦截', () => {
    const c = findSecondaryCase('senior-growth')
    assert.equal(exponentialGrowth({ y0: 120, r: -100 }, 2), null)
    assert.equal(exponentialGrowth({ y0: 120, r: -150 }, 2), null)
    assert.equal(linearGrowth({ y0: 120, k: 60 }, Number.NaN), null)

    const resExt = c.compute({ y0: 120, k: 60, r: 20, forecastAt: 12 })
    assert.equal(resExt.forecast.extrapolated, true)
    assert.equal(resExt.forecast.linear, 840)
    assertClose(resExt.forecast.exponential, round2(120 * 1.2 ** 12), 0.02)

    const holdouts = resExt.rows.filter((r) => r.holdout)
    assert.deepEqual(holdouts.map((r) => r.t), [8, 10])
    for (const row of holdouts) {
      assertClose(row.linear, 120 + 60 * row.t, 0.01)
      assertClose(row.linearDiff, 120 + 60 * row.t - row.h, 0.01)
      assertClose(row.exponential, round2(120 * 1.2 ** row.t), 0.02)
      assertClose(row.exponentialDiff, round2(120 * 1.2 ** row.t - row.h), 0.02)
    }

    assert.equal(c.compute({ y0: 120, k: 60, r: 20, forecastAt: 6 }).forecast.extrapolated, false)
    assert.equal(c.compute({ y0: 120, k: 60, r: 20, forecastAt: 10 }).forecast.extrapolated, false)
    assert.equal(c.compute({ y0: 120, k: 60, r: 20, forecastAt: -1 }).forecast.extrapolated, true)
  })

  it('senior-cooling：linearBelowEnv、extrapolated、comfortWindow 与留出点检验', () => {
    const c = findSecondaryCase('senior-cooling')
    assert.equal(newtonCooling({ tEnv: 22, t0: 90, k: -0.01 }, 10), null)
    assert.equal(newtonCooling({ tEnv: 22, t0: 90, k: 0.02 }, -1), null)
    assert.equal(linearCooling({ t0: 90, m: 1.25 }, -1), null)

    const base = { tEnv: COOLING_ENV_TEMP, t0: 90, k: 0.025, m: 1.25, forecastAt: 60 }
    const res = c.compute(base)
    assert.equal(res.forecast.extrapolated, true)
    assert.equal(res.forecast.linear, 15)
    assert.equal(res.forecast.linearBelowEnv, true)
    assertClose(res.forecast.newton, round2(22 + 68 * Math.exp(-0.025 * 60)), 0.02)
    assert.ok(res.forecast.newton > COOLING_ENV_TEMP)

    // 边界 45 不外推、46 外推
    assert.equal(c.compute({ ...base, forecastAt: 45 }).forecast.extrapolated, false)
    assert.equal(c.compute({ ...base, forecastAt: 45 }).forecast.linearBelowEnv, false)
    assert.equal(c.compute({ ...base, forecastAt: 46 }).forecast.extrapolated, true)

    // 适饮窗口 45–55 °C 精确公式对拍
    const expNStart = (1 / 0.025) * Math.log((90 - 22) / (COOLING_COMFORT_BAND.high - 22))
    const expNEnd = (1 / 0.025) * Math.log((90 - 22) / (COOLING_COMFORT_BAND.low - 22))
    assert.equal(res.comfortWindow.newton.reachable, true)
    assertClose(res.comfortWindow.newton.start, expNStart, 0.02)
    assertClose(res.comfortWindow.newton.end, expNEnd, 0.02)
    assertClose(res.comfortWindow.newton.duration, expNEnd - expNStart, 0.02)

    assert.equal(res.comfortWindow.linear.reachable, true)
    assert.equal(res.comfortWindow.linear.start, 28)
    assert.equal(res.comfortWindow.linear.end, 36)
    assert.equal(res.comfortWindow.linear.duration, 8)

    // 不可达边界
    const unreach = coolingComfortWindow({ tEnv: 22, t0: 40, k: 0.025, m: 1.25 })
    assert.equal(unreach.newton.reachable, false)
    assert.equal(unreach.linear.reachable, false)

    // 3 个留出检验点 t=30, 38, 45 逐点数值与残差对拍
    const holdouts = res.rows.filter((r) => r.holdout)
    assert.deepEqual(holdouts.map((r) => r.t), [30, 38, 45])
    for (const row of holdouts) {
      const expNewton = 22 + (90 - 22) * Math.exp(-0.025 * row.t)
      const expLinear = 90 - 1.25 * row.t
      assertClose(row.newton, round2(expNewton), 0.02, `cooling newton t=${row.t}`)
      assertClose(row.newtonDiff, round2(expNewton - row.h), 0.02, `cooling newtonDiff t=${row.t}`)
      assertClose(row.linear, round2(expLinear), 0.02, `cooling linear t=${row.t}`)
      assertClose(row.linearDiff, round2(expLinear - row.h), 0.02, `cooling linearDiff t=${row.t}`)
    }
  })
})

// ============================================================================
// 五、3 个微实验引擎精确对拍
// ============================================================================
describe('3 个微实验引擎 · simpson / wave-growth / monte-carlo', () => {
  it('simpson：典型反转、均衡、反向反转与 flipThresholdB2 / paradoxDirection', () => {
    const def = evaluateSimpsonState(SIMPSON_DEFAULT_PARAMS)
    assert.equal(def.isParadox, true)
    assert.equal(def.paradoxDirection, 'B-in-groups-A-overall')
    assertClose(def.rates.combinedAExact, 0.15 * 42 + 0.85 * 84, 1e-9)
    assertClose(def.rates.combinedBExact, 0.8 * 50 + 0.2 * 90, 1e-9)
    const expThr = ((def.rates.combinedAExact - 50) / (90 - 50)) * 100
    assertClose(def.flipThresholdB2, expThr, 0.05)

    // 在翻转阈值两侧合并胜负必须真实翻转
    const below = evaluateSimpsonState({ ...SIMPSON_DEFAULT_PARAMS, shareB2: Math.floor(def.flipThresholdB2) })
    const above = evaluateSimpsonState({ ...SIMPSON_DEFAULT_PARAMS, shareB2: Math.ceil(def.flipThresholdB2) })
    assert.ok(below.diffs.combined < 0)
    assert.ok(above.diffs.combined > 0)

    const balanced = evaluateSimpsonState(SIMPSON_PRESETS.find((p) => p.id === 'balanced-sample').params)
    assert.equal(balanced.isParadox, false)
    assert.equal(balanced.paradoxDirection, 'none')

    const rev = evaluateSimpsonState(SIMPSON_PRESETS.find((p) => p.id === 'paradox-a-to-b').params)
    assert.equal(rev.isParadox, true)
    assert.equal(rev.paradoxDirection, 'A-in-groups-B-overall')
    assert.ok(rev.diffs.base < 0 && rev.diffs.adv < 0 && rev.diffs.combined > 0)

    // 不可翻转边界：两班达标率相等
    const flat = evaluateSimpsonState({ ...SIMPSON_DEFAULT_PARAMS, rateBaseB: 60, rateAdvB: 60 })
    assert.equal(flat.flipThresholdB2, null)
  })

  it('wave-growth：双波包络 envelopeMax/Min + Logistic 四态 + classifyLogisticRegime + exponential', () => {
    for (const preset of WAVE_PRESETS) {
      const st = evaluateWaveState(preset.params)
      const { amp1, amp2 } = st.params
      assertClose(st.summary.envelopeMax, amp1 + amp2, 0.01, `${preset.id} envMax`)
      assertClose(st.summary.envelopeMin, Math.abs(amp1 - amp2), 0.01, `${preset.id} envMin`)
      assert.ok(st.summary.peakAmp <= st.summary.envelopeMax + 0.02, `${preset.id} peakAmp`)
      for (const pt of st.points) {
        assertClose(pt.ySum, pt.y1 + pt.y2, 1e-9, `${preset.id} ySum@${pt.t}`)
      }
      if (preset.id === 'constructive') {
        assert.equal(st.summary.samePeriod, true)
        assertClose(st.summary.peakAmp, amp1 + amp2, 0.02, '同频相长峰值')
      }
      if (preset.id === 'destructive') {
        assert.equal(st.summary.samePeriod, true)
        assertClose(st.summary.peakAmp, Math.abs(amp1 - amp2), 0.02, '同频相消峰值')
      }
    }

    // classifyLogisticRegime 全部区间
    assert.equal(classifyLogisticRegime(0.55).code, 'monotonic')
    assert.equal(classifyLogisticRegime(1.65).code, 'damped')
    assert.equal(classifyLogisticRegime(2.25).code, 'period-2')
    assert.equal(classifyLogisticRegime(2.5).code, 'multi-period')
    assert.equal(classifyLogisticRegime(2.75).code, 'chaotic')

    // 四组预设轨迹递推与无上限 exponential 对拍
    for (const r of [0.55, 1.65, 2.25, 2.75]) {
      const preset = LOGISTIC_PRESETS.find((p) => p.params.r === r)
      assert.ok(preset, `缺少 r=${r} 预设`)
      const st = evaluateLogisticState(preset.params)
      assert.equal(st.regime.code, classifyLogisticRegime(r).code)
      const { K, n0, steps } = st.params
      let x = n0
      for (let t = 0; t <= steps; t++) {
        assertClose(st.series[t].logistic, x, 0.05, `logistic r=${r} t=${t}`)
        const rawExp = n0 * (1 + r) ** t
        const expClamped = Math.min(rawExp, K * 3)
        assertClose(st.series[t].exponential, expClamped, 0.05, `exp r=${r} t=${t}`)
        assert.equal(st.series[t].expOverflow, rawExp > K * 1.6)
        x = Math.min(K * 1.6, Math.max(0, x + r * x * (1 - x / K)))
      }
    }
    const smooth = evaluateLogisticState({ r: 0.55, K: 800, n0: 60, steps: 30 })
    assert.ok(smooth.summary.finalValue > 790 && smooth.summary.finalValue <= 800)
    const p2 = evaluateLogisticState({ r: 2.25, K: 800, n0: 60, steps: 30 })
    assert.ok(p2.summary.tailSwing > 100)
    // r=2.75 对初值高度敏感：n0 仅相差 1，末 10 步内轨迹显著发散（不依赖单步巧合）
    const ch60 = evaluateLogisticState({ r: 2.75, K: 800, n0: 60, steps: 30 })
    const ch61 = evaluateLogisticState({ r: 2.75, K: 800, n0: 61, steps: 30 })
    const tailMaxDiff = Math.max(
      ...ch60.series.slice(20).map((pt, idx) => Math.abs(pt.logistic - ch61.series[20 + idx].logistic)),
    )
    assert.ok(tailMaxDiff > 200, `r=2.75 末 10 步应显著发散，实得 tailMaxDiff=${tailMaxDiff}`)
  })

  it('monte-carlo：真实调用 pond 模式、数值积分面积对账与 1/√N 收窄比', () => {
    // 独立数值梯形积分验证解析面积常量
    const refRatio = numericPondAreaRatio(16000)
    assertClose(POND_EXACT_AREA_RATIO, refRatio, 1e-6, 'pond area ratio')
    assertClose(POND_EXACT_AREA_M2, POND_EXACT_AREA_RATIO * POND_SQUARE_M2, 1e-6)

    // 真实调用 pond 模式
    const pond100 = evaluateMonteCarloState({ mode: 'pond', n: 100, seed: 3 })
    const pond400 = evaluateMonteCarloState({ mode: 'pond', n: 400, seed: 3 })
    const pond1600 = evaluateMonteCarloState({ mode: 'pond', n: 1600, seed: 3 })
    const pond1600Replay = evaluateMonteCarloState({ mode: 'pond', n: 1600, seed: 3 })

    assert.equal(pond400.params.mode, 'pond')
    assert.equal(pond400.pondOutline.length, 96)
    assertClose(pond400.trueValueExact, POND_EXACT_AREA_M2, 1e-6)
    assertClose(pond400.primary.estimateExact, (POND_SQUARE_M2 * pond400.primary.hits) / 400, 1e-9)
    assertClose(
      pond400.primary.absError,
      Math.abs(pond400.primary.estimateExact - POND_EXACT_AREA_M2),
      0.05,
    )
    assert.equal(pond400.extraTrials.length, 2)
    assert.ok(!pond400.extraTrials.some((t) => t.seed === pond400.primary.seed))

    // 同种子可复现
    assert.equal(pond1600.primary.hits, pond1600Replay.primary.hits)
    assert.equal(pond1600.primary.estimateExact, pond1600Replay.primary.estimateExact)

    // 校验池塘轮廓首点及正交点
    for (let i = 0; i < pond400.pondOutline.length; i += 16) {
      const theta = (2 * Math.PI * i) / 96
      const rExp = pondRadiusAtAngle(theta)
      const pt = pond400.pondOutline[i]
      assertClose(Math.hypot(pt.x - 0.5, pt.y - 0.5), rExp, 1e-3, `pondOutline[${i}]`)
    }

    // 1/√N 收窄比：N 每次扩大 4 倍，理论半宽精确减半
    assertClose(pond100.ciHalfWidthExact / pond400.ciHalfWidthExact, 2.0, 1e-9, 'pond 100->400')
    assertClose(pond400.ciHalfWidthExact / pond1600.ciHalfWidthExact, 2.0, 1e-9, 'pond 400->1600')

    // pi 模式同步校验 1/√N 收窄比与漏斗包络
    const pi400 = evaluateMonteCarloState({ mode: 'pi', n: 400, seed: 1 })
    const pi1600 = evaluateMonteCarloState({ mode: 'pi', n: 1600, seed: 1 })
    assertClose(pi400.trueValueExact, Math.PI, 1e-12)
    assertClose(pi400.ciHalfWidthExact / pi1600.ciHalfWidthExact, 2.0, 1e-9, 'pi 400->1600')
    assert.ok(pi400.envelope.length > 20)
    assert.ok(pi400.envelope[0].half > pi400.envelope[pi400.envelope.length - 1].half)
    const sigmaPi = 4 * Math.sqrt((Math.PI / 4) * (1 - Math.PI / 4))
    for (const e of [pi400.envelope[0], pi400.envelope[Math.floor(pi400.envelope.length / 2)], pi400.envelope[pi400.envelope.length - 1]]) {
      const expHalf = (1.96 * sigmaPi) / Math.sqrt(e.n)
      assertClose(e.half, expHalf, 1e-3, `pi envelope n=${e.n}`)
    }
  })

  it('扩展微实验 · M/M/c 排队解析指标边界回归（吸收 GrokBot 57ce48a + 非整数 c 防护）', () => {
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
    const invalid = [
      [2, 6, NaN],
      [2, 0, 2],
      [0, 0, 2],
      [NaN, 6, 2],
      [2, Infinity, 2],
      [-1, 6, 2],
      [2, -1, 2],
      [2, 6, 0],
      [0, 6, 0.5],
      [2, 6, 1.5],
    ]
    for (const [lambda, mu, c] of invalid) {
      const r = computeMMcMetrics(lambda, mu, c)
      assert.equal(r.stable, false, String([lambda, mu, c]))
      assert.equal(r.lq, Infinity)
      assert.equal(r.wq, Infinity)
    }
    const ok = computeMMcMetrics(2, 4, 1)
    assert.equal(ok.stable, true)
    assertClose(ok.rho, 0.5, 1e-9)
    assertClose(ok.lq, 0.5, 1e-9)
    assertClose(ok.wq, 0.25, 1e-9)
    assertClose(ok.w, 0.5, 1e-9)
  })
})
