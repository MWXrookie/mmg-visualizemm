import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BASE_SECONDARY_CARDS,
  BASE_SECONDARY_LESSONS,
  SECONDARY_CARDS,
  SECONDARY_CARD_IDS,
  LEVEL_LABELS,
  lessons as ALL_LESSONS,
  levelLabel,
} from '../web/src/secondary/catalog.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import {
  DEMO_KEYS,
  QUADRATIC_PRESETS,
  quadraticArea,
  quadraticLength,
  normalizeQuadraticRange,
  quadraticRangeReading,
  RESIDUAL_POINTS,
  RESIDUAL_PRESETS,
  residualReading,
  baseRateReading,
  READING_BASE_9,
  centralTendencyReading,
  COIN_MAX_TRIALS,
  COIN_SERIES,
  buildIndependentCoinSeries,
  evaluateCoinSeries,
  coinTrialReading,
  heightLinear,
  heightReference,
  heightReading,
  SHOOTING_A,
  SHOOTING_B,
  shootingC,
  rangeStats,
  unitSpeedReading,
  enumerateCoins,
  unorderedDemoMissing,
  EXPECTED_BREAK_EVEN_P,
  expectedRiskReading,
  correlationSimReading,
  roundingConstraintReading,
} from '../web/src/secondary/demos.js'
import {
  SECONDARY_BANNED_WORDING,
  UNIVERSITY_FORBIDDEN_JARGON,
  JUNIOR_FORBIDDEN_JARGON,
  CARD_SHAPES,
  SECONDARY_EXTENDED_CARDS,
  SECONDARY_EXTENDED_LESSONS,
  SECONDARY_EXTENDED_CARD_IDS,
  findExtendedSecondaryCard,
  getExtendedCardsByLevel,
  mergeExtendedSecondaryCatalog,
} from '../web/src/secondary/cards-extended/index.js'

const REQUIRED_BASE_TEXT = [
  'id', 'demo', 'level', 'title', 'topic',
  'definition', 'applications', 'boundary',
  'example', 'activity', 'context',
]
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

test('扩展中学卡 id 唯一、格式合法，且与现有 12 张中学卡零重复', () => {
  assert.equal(SECONDARY_EXTENDED_CARDS.length, 12)
  assert.equal(new Set(SECONDARY_EXTENDED_CARD_IDS).size, SECONDARY_EXTENDED_CARD_IDS.length)
  const baseIdSet = new Set(BASE_SECONDARY_CARDS.map((c) => c.id))
  const mergedIdSet = new Set(SECONDARY_CARD_IDS)
  assert.equal(BASE_SECONDARY_CARDS.length, 12)
  assert.equal(SECONDARY_CARDS.length, 24)
  for (const id of SECONDARY_EXTENDED_CARD_IDS) {
    assert.match(id, ID_PATTERN, 'id 格式非法：' + id)
    assert.ok(!baseIdSet.has(id), '与基础 12 张中学卡 id 冲突：' + id)
    assert.ok(mergedIdSet.has(id), '未正式并入 SECONDARY_CARDS：' + id)
    assert.ok(findExtendedSecondaryCard(id), 'findExtendedSecondaryCard 找不到：' + id)
  }
  assert.equal(findExtendedSecondaryCard('non-existent-id'), null)
})

test('扩展中学卡学段分布均衡（初中 6 张、高中 6 张），且三维形态合法', () => {
  const junior = getExtendedCardsByLevel('junior')
  const senior = getExtendedCardsByLevel('senior')
  assert.equal(junior.length, 6)
  assert.equal(senior.length, 6)
  for (const card of SECONDARY_EXTENDED_CARDS) {
    assert.ok(card.level in LEVEL_LABELS, card.id + ' 学段非法：' + card.level)
    assert.ok(CARD_SHAPES.includes(card.cardShape), card.id + ' 形态非法：' + card.cardShape)
    assert.equal(card.usageScope, 'general', card.id + ' 应标注通用知识卡 usageScope')
  }
  // 三维自由区分：至少覆盖轻概念、对照反例、建模工具三种形态
  const shapesUsed = new Set(SECONDARY_EXTENDED_CARDS.map((c) => c.cardShape))
  for (const shape of CARD_SHAPES) {
    assert.ok(shapesUsed.has(shape), '缺少形态覆盖：' + shape)
  }
})

test('扩展中学卡满足 catalog.js 基础 schema 与互动示例契约', () => {
  for (const card of SECONDARY_EXTENDED_CARDS) {
    for (const field of REQUIRED_BASE_TEXT) {
      assert.equal(typeof card[field], 'string', card.id + ' 缺少字符串字段 ' + field)
      assert.ok(card[field].trim().length > 0, card.id + ' 的 ' + field + ' 为空')
    }
    assert.ok(DEMO_KEYS.includes(card.demo), card.id + ' 引用了未登记的 demo：' + card.demo)
    assert.ok(Array.isArray(card.options) && card.options.length >= 2, card.id + ' 至少需要 2 个选项')
    assert.ok(Array.isArray(card.results) && card.results.length === card.options.length, card.id + ' 的 results 数量与 options 不一致')
    for (const item of card.results) {
      assert.ok(Array.isArray(item.labels) && item.labels.length >= 2, card.id + ' result.labels 至少 2 项')
      assert.equal(item.values?.length, item.labels.length, card.id + ' result.values 与 labels 数量不一致')
      for (const v of item.values) assert.ok(Number.isFinite(v), card.id + ' 存在非有限数值：' + v)
      assert.equal(typeof item.unit, 'string', card.id + ' 缺少 unit')
      assert.ok(item.unit.trim().length > 0, card.id + ' 的 unit 为空')
      assert.ok(typeof item.answer === 'string' && item.answer.trim().length > 0, card.id + ' 缺少 result.answer')
    }
  }
})

test('扩展中学卡公式符号、量纲与适用范围显式标明，且配带单位算例与反例', () => {
  for (const card of SECONDARY_EXTENDED_CARDS) {
    assert.ok(Array.isArray(card.formulaSpecs) && card.formulaSpecs.length >= 1, card.id + ' 缺少 formulaSpecs')
    for (const spec of card.formulaSpecs) {
      assert.ok(typeof spec.expression === 'string' && spec.expression.trim().length > 0, card.id + ' 公式表达式为空')
      assert.ok(typeof spec.domain === 'string' && spec.domain.trim().length > 0, card.id + ' 缺少公式适用范围 domain')
      assert.ok(Array.isArray(spec.symbols) && spec.symbols.length >= 2, card.id + ' 公式符号说明不足')
      for (const sym of spec.symbols) {
        assert.ok(sym.symbol?.trim().length > 0, card.id + ' 符号名为空')
        assert.ok(sym.meaning?.trim().length > 0, card.id + ' 符号含义为空')
        assert.ok(sym.unit?.trim().length > 0, card.id + ' 符号量纲/单位为空')
      }
    }
    assert.ok(card.workedExample?.scenario?.trim().length > 0, card.id + ' 缺少算例情境')
    assert.ok(Array.isArray(card.workedExample?.givens) && card.workedExample.givens.length >= 1, card.id + ' 缺少算例已知条件')
    assert.ok(card.workedExample?.calculation?.trim().length > 0, card.id + ' 缺少算例演算')
    assert.ok(card.workedExample?.conclusion?.trim().length > 0, card.id + ' 缺少算例结论')
    assert.ok(card.counterexample?.wrongMove?.trim().length > 0, card.id + ' 缺少反例误操作')
    assert.ok(card.counterexample?.whyItFails?.trim().length > 0, card.id + ' 缺少反例失效原因')
    assert.ok(card.counterexample?.correction?.trim().length > 0, card.id + ' 缺少反例修正方法')
    assert.ok(card.modelChoiceBoundary?.whenToUse?.trim().length > 0, card.id + ' 缺少适用条件')
    assert.ok(card.modelChoiceBoundary?.whenNotToUse?.trim().length > 0, card.id + ' 缺少不适用边界')
    assert.ok(card.modelChoiceBoundary?.alternative?.trim().length > 0, card.id + ' 缺少替代方向')
  }
})

test('扩展中学卡严守学段课标先备门槛，不越级塞入大学方法', () => {
  for (const card of SECONDARY_EXTENDED_CARDS) {
    assert.equal(card.curriculum?.stage, levelLabel(card.level), card.id + ' curriculum.stage 与 level 不一致')
    assert.ok(Array.isArray(card.curriculum?.prerequisites) && card.curriculum.prerequisites.length >= 2, card.id + ' 缺少先备知识清单')
    assert.equal(card.curriculum?.avoidsUniversityMethods, true, card.id + ' 未声明避开大学方法')

    const serialized = JSON.stringify(card) + JSON.stringify(SECONDARY_EXTENDED_LESSONS[card.id])
    for (const term of UNIVERSITY_FORBIDDEN_JARGON) {
      assert.ok(!serialized.includes(term), card.id + ' 越级出现大学术语：' + term)
    }
    if (card.level === 'junior') {
      for (const term of JUNIOR_FORBIDDEN_JARGON) {
        assert.ok(!serialized.includes(term), card.id + ' 初中卡越级出现高中术语：' + term)
      }
    }
  }
})

test('扩展中学卡与换情境练习严禁幼稚化夸奖与空洞套话', () => {
  const fullText = JSON.stringify(SECONDARY_EXTENDED_CARDS) + JSON.stringify(SECONDARY_EXTENDED_LESSONS)
  for (const word of SECONDARY_BANNED_WORDING) {
    assert.ok(!fullText.includes(word), '扩展中学卡出现禁用词：' + word)
  }
})

test('每张扩展中学卡配有一道可跳过、默认折叠的换情境练习', () => {
  assert.deepEqual(Object.keys(SECONDARY_EXTENDED_LESSONS).sort(), [...SECONDARY_EXTENDED_CARD_IDS].sort())
  for (const card of SECONDARY_EXTENDED_CARDS) {
    const lesson = SECONDARY_EXTENDED_LESSONS[card.id]
    assert.ok(lesson, card.id + ' 缺少换情境练习')
    assert.equal(lesson.task, levelLabel(card.level), card.id + ' 练习学段标注不匹配')
    assert.ok(lesson.prompt?.trim().length > 0, card.id + ' 缺少引导问题 prompt')
    assert.ok(lesson.question?.trim().length > 0, card.id + ' 缺少换情境题目 question')
    assert.ok(lesson.answer?.trim().length > 0, card.id + ' 缺少推理过程 answer')
    assert.equal(lesson.skippable, true, card.id + ' 练习必须可跳过')
    assert.equal(lesson.defaultCollapsed, true, card.id + ' 练习推理过程必须默认折叠')
  }
})

test('扩展中学卡核心数值算例独立验算全部准确', () => {
  // 1. 平均数与中位数抗异常值
  const base9 = [3, 4, 4, 4, 5, 5, 6, 6, 8]
  const withOutlier = [...base9, 25]
  assert.equal(base9.reduce((a, b) => a + b, 0) / base9.length, 5)
  assert.equal(withOutlier.reduce((a, b) => a + b, 0) / withOutlier.length, 7)
  assert.equal((withOutlier[4] + withOutlier[5]) / 2, 5)

  // 2. 极差与波动
  const teamA = [8, 8, 8, 9, 7]
  const teamB = [5, 10, 6, 9, 10]
  assert.equal(teamA.reduce((a, b) => a + b, 0) / 5, 8)
  assert.equal(teamB.reduce((a, b) => a + b, 0) / 5, 8)
  assert.equal(Math.max(...teamA) - Math.min(...teamA), 2)
  assert.equal(Math.max(...teamB) - Math.min(...teamB), 5)

  // 3. 单位换算：6 km / (20/60 h) = 18 km/h
  assert.equal(6 / (20 / 60), 18)

  // 4. 有序枚举：5a + 2b + c = 7 非负整数解个数 = 6
  let enumCount = 0
  for (let a = 0; a <= 1; a++) {
    for (let b = 0; b <= Math.floor((7 - 5 * a) / 2); b++) {
      const c = 7 - 5 * a - 2 * b
      if (c >= 0) enumCount++
    }
  }
  assert.equal(enumCount, 6)

  // 5. 频率稳定性
  assert.equal((7 / 10) * 100, 70)
  assert.equal((246 / 500) * 100, 49.2)

  // 6. 二次函数区间最值
  const S = (x) => x * (20 - 2 * x)
  assert.equal(S(5), 50)
  assert.equal(S(3), 42)

  // 7. 残差平方和对照
  const pts = [[1, 6], [2, 10], [3, 13], [4, 15], [5, 21]]
  const sseA = pts.reduce((acc, [x, y]) => acc + (y - (3.75 * x + 2.25)) ** 2, 0)
  const sseB = pts.reduce((acc, [x, y]) => acc + (y - (3.5 * x + 2.5)) ** 2, 0)
  assert.ok(Math.abs(sseA - 5.375) < 1e-12)
  assert.ok(Math.abs(sseB - 3.5) < 1e-12)

  // 8. 内插与外推
  assert.equal(6 * 13 + 80, 158)
  assert.equal(6 * 30 + 80, 260)

  // 9. 条件概率与基率效应
  const truePos = 20 * 0.9
  const falsePos = 980 * 0.05
  assert.equal(truePos, 18)
  assert.equal(falsePos, 49)
  assert.equal(Number(((truePos / (truePos + falsePos)) * 100).toFixed(1)), 26.9)

  // 10. 数学期望与风险
  assert.equal(0.7 * 120 + 0.3 * 40, 96)
  assert.equal(0.7 * 200 + 0.3 * -140, 98)

  // 12. 离散取整检验
  assert.equal(4 * 32, 128)
  assert.equal(5 * 32, 160)
  assert.equal(Math.ceil(135 / 32), 5)
  assert.equal(Math.floor(100 / 18), 5)
})

test('mergeExtendedSecondaryCatalog 纯函数合并返回 24 张卡且不修改原数组', () => {
  const beforeLen = BASE_SECONDARY_CARDS.length
  const merged = mergeExtendedSecondaryCatalog(BASE_SECONDARY_CARDS, BASE_SECONDARY_LESSONS)
  assert.equal(BASE_SECONDARY_CARDS.length, beforeLen)
  assert.equal(merged.cards.length, 24)
  assert.equal(Object.keys(merged.lessons).length, 24)
  assert.equal(SECONDARY_CARDS.length, 24)
  assert.equal(Object.keys(ALL_LESSONS).length, 24)
  // 重复合并幂等
  const mergedTwice = mergeExtendedSecondaryCatalog(SECONDARY_CARDS, ALL_LESSONS)
  assert.equal(mergedTwice.cards.length, 24)
})

const UPGRADED_DEMO_IDS = [
  'quadratic-domain-extremum',
  'linear-trend-and-residual',
  'conditional-probability-base-rate',
  'central-tendency-outliers',
  'frequency-probability-estimate',
  'extrapolation-boundary',
  'range-and-spread',
  'unit-dimensional-check',
  'ordered-enumeration',
  'expected-value-vs-risk',
  'correlation-not-causation',
  'discrete-vs-continuous-rounding',
]

test('全部 12 张扩展卡均已切换为专属交互 demo 键且均已在 DEMO_KEYS 登记', () => {
  for (const id of UPGRADED_DEMO_IDS) {
    const card = findExtendedSecondaryCard(id)
    assert.ok(card, '找不到扩展卡：' + id)
    assert.equal(card.demo, id, id + ' 应绑定专属 demo 键')
    assert.ok(DEMO_KEYS.includes(id), 'DEMO_KEYS 缺少：' + id)
  }
})

test('quadratic-domain-extremum 纯函数验算与范围归一化边界', () => {
  assert.equal(quadraticArea(5), 50)
  assert.equal(quadraticArea(3), 42)
  assert.equal(quadraticLength(5), 10)
  assert.equal(quadraticLength(3), 14)

  // option 0: [1, 8] 含对称轴 x = 5
  const r0 = quadraticRangeReading(QUADRATIC_PRESETS[0].xMin, QUADRATIC_PRESETS[0].xMax)
  assert.equal(r0.includesAxis, true)
  assert.equal(r0.bestX, 5)
  assert.equal(r0.bestArea, 50)
  assert.equal(r0.gapToVertex, 0)

  // option 1: [1, 3] 不含对称轴，右端点最大
  const r1 = quadraticRangeReading(QUADRATIC_PRESETS[1].xMin, QUADRATIC_PRESETS[1].xMax)
  assert.equal(r1.includesAxis, false)
  assert.equal(r1.bestX, 3)
  assert.equal(r1.bestArea, 42)
  assert.equal(r1.bestLength, 14)
  assert.equal(r1.gapToVertex, 8)

  // 对称轴左侧区间 -> 左端点最大
  const rRight = quadraticRangeReading(6, 9)
  assert.equal(rRight.includesAxis, false)
  assert.equal(rRight.bestX, 6)
  assert.equal(rRight.bestArea, 48)

  // 自动保持 xMax - xMin >= 0.5
  const pushedUp = normalizeQuadraticRange(5, 4, 'min')
  assert.ok(pushedUp.xMax - pushedUp.xMin >= 0.5)
  const pushedDown = normalizeQuadraticRange(6, 5, 'max')
  assert.ok(pushedDown.xMax - pushedDown.xMin >= 0.5)
  const clampedHigh = normalizeQuadraticRange(9, 9.5, 'min')
  assert.equal(clampedHigh.xMin, 8.5)
  assert.equal(clampedHigh.xMax, 9.5)
})

test('linear-trend-and-residual 预设直线与残差指标验算', () => {
  assert.equal(RESIDUAL_POINTS.length, 5)
  const a = residualReading(RESIDUAL_PRESETS[0].k, RESIDUAL_PRESETS[0].b)
  assert.ok(Math.abs(a.sse - 5.375) < 1e-9)
  assert.ok(Math.abs(a.maxAbsE - 2.25) < 1e-9)
  assert.deepEqual(a.rows.map((r) => r.e), [0, 0.25, -0.5, -2.25, 0])

  const b = residualReading(RESIDUAL_PRESETS[1].k, RESIDUAL_PRESETS[1].b)
  assert.ok(Math.abs(b.sse - 3.5) < 1e-9)
  assert.ok(Math.abs(b.maxAbsE - 1.5) < 1e-9)
  assert.deepEqual(b.rows.map((r) => r.e), [0, 0.5, 0, -1.5, 1])

  // linear-trend-and-residual 的 options 与预设一致
  const card = findExtendedSecondaryCard('linear-trend-and-residual')
  assert.deepEqual(card.options, [
    '首尾连线 A（y = 3.75x + 2.25）',
    '整体经验直线 B（y = 3.5x + 2.5）',
  ])
})

test('conditional-probability-base-rate 整数频数守恒与基率变化', () => {
  const def = baseRateReading()
  assert.equal(def.sick, 20)
  assert.equal(def.healthy, 980)
  assert.equal(def.tp, 18)
  assert.equal(def.fn, 2)
  assert.equal(def.fp, 49)
  assert.equal(def.tn, 931)
  assert.equal(def.tp + def.fn + def.fp + def.tn, 1000)
  assert.equal(def.totalPos, 67)
  assert.equal(def.pPosGivenSickPct, 90)
  assert.equal(def.pSickGivenPosPct, 26.9)

  // 默认 2% 基率可整除，理论概率与 1000 人整数频数比一致
  assert.equal(def.isRoundedApprox, false)
  assert.equal(def.exactPosGivenSickPct, 90)
  assert.equal(def.exactSickGivenPosPct, 26.9)

  // 低基率 0.5% 边界：明确区分 1000 人四舍五入取整与精确理论条件概率
  const low = baseRateReading({ prevalencePct: 0.5, falsePositivePct: 5 })
  assert.equal(low.sick, 5)
  assert.equal(low.tp, 5)
  assert.equal(low.fp, 50)
  assert.equal(low.isRoundedApprox, true)
  assert.equal(low.pPosGivenSickPct, 100)
  assert.equal(low.exactPosGivenSickPct, 90)
  assert.equal(low.pSickGivenPosPct, 9.1)
  assert.equal(low.exactSickGivenPosPct, 8.3)

  // 扫掠全范围基率与误报率，确保四格整数频数严格合计 1000 且非负
  for (let prev = 0.5; prev <= 30; prev += 0.5) {
    for (const fp of [1, 5, 10, 15]) {
      const r = baseRateReading({ prevalencePct: prev, falsePositivePct: fp })
      assert.equal(r.tp + r.fn + r.fp + r.tn, 1000, `prev=${prev}, fp=${fp} 合计不为 1000`)
      assert.ok(r.tp >= 0 && r.fn >= 0 && r.fp >= 0 && r.tn >= 0)
      assert.ok(Number.isInteger(r.tp) && Number.isInteger(r.fn) && Number.isInteger(r.fp) && Number.isInteger(r.tn))
    }
  }
})

test('central-tendency-outliers 基准 9 人与加入第 10 人验算', () => {
  assert.equal(READING_BASE_9.length, 9)
  const r0 = centralTendencyReading(false)
  assert.equal(r0.n, 9)
  assert.equal(r0.mean, 5)
  assert.equal(r0.median, 5)
  assert.deepEqual(r0.modes, [4])

  const r1 = centralTendencyReading(true, 25)
  assert.equal(r1.n, 10)
  assert.equal(r1.mean, 7)
  assert.equal(r1.median, 5)
  assert.deepEqual(r1.modes, [4])
  assert.equal(r1.belowMean, 8)

  // 第 10 人取 5 时双众数 [4, 5] 正常处理
  const rTie = centralTendencyReading(true, 5)
  assert.deepEqual(rTie.modes, [4, 5])
  assert.equal(rTie.modeFreq, 3)

  // 越界值钳位在 [1, 30]
  assert.equal(centralTendencyReading(true, 99).tenthValue, 30)
  assert.equal(centralTendencyReading(true, -5).tenthValue, 1)
})

test('frequency-probability-estimate 确定性序列与第 1 组算例严格一致', () => {
  assert.equal(COIN_SERIES.length, 3)
  for (const s of COIN_SERIES) {
    assert.equal(s.flips.length, COIN_MAX_TRIALS)
    assert.equal(s.prefixHeads.length, COIN_MAX_TRIALS + 1)
    assert.equal(s.prefixHeads[0], 0)
    for (let i = 0; i < COIN_MAX_TRIALS; i++) {
      assert.ok(s.flips[i] === 0 || s.flips[i] === 1)
      assert.equal(s.prefixHeads[i + 1], s.prefixHeads[i] + s.flips[i])
    }
  }

  // 第 1 组必须标记为教学示例，且严格满足 n=10 -> 7 (70%), n=500 -> 246 (49.2%)
  assert.equal(COIN_SERIES[0].kind, 'example')
  const s1n10 = coinTrialReading(0, 10)
  assert.equal(s1n10.heads, 7)
  assert.equal(s1n10.freqPct, 70)
  assert.equal(s1n10.diffPp, 20)

  const s1n500 = coinTrialReading(0, 500)
  assert.equal(s1n500.heads, 246)
  assert.equal(s1n500.freqPct, 49.2)
  assert.equal(s1n500.diffPp, -0.8)

  // 独立随机序列：无终点约束，允许增加 n 后暂时离 50% 略远
  assert.equal(COIN_SERIES[1].kind, 'random')
  assert.equal(COIN_SERIES[2].kind, 'random')
  const ind101 = buildIndependentCoinSeries(1, '随机组 #101', 101)
  assert.equal(ind101.kind, 'random')
  const r100 = evaluateCoinSeries(ind101, 100)
  const r500 = evaluateCoinSeries(ind101, 500)
  assert.ok(r500.absDiffPp > r100.absDiffPp, '独立随机组 #101 在 n=500 的绝对偏差应允许大于 n=100')
})

test('extrapolation-boundary 内插与外推参考曲线验算', () => {
  assert.equal(heightLinear(13), 158)
  assert.equal(heightReference(13), 159)
  assert.equal(heightLinear(30), 260)
  assert.equal(heightReference(30), 178)

  const r13 = heightReading(13)
  assert.equal(r13.isExtrapolation, false)
  assert.equal(r13.diff, -1)

  const r30 = heightReading(30)
  assert.equal(r30.isExtrapolation, true)
  assert.equal(r30.diff, 82)

  // 参考曲线在 10..30 岁内非递减且成年趋稳于 178 cm
  for (let t = 10; t < 30; t++) {
    assert.ok(heightReference(t + 1) >= heightReference(t), `参考曲线在 ${t} -> ${t + 1} 下降`)
  }
})

test('demos-extended.js/jsx 严禁禁用词与越级术语，3 张初中组件严禁高中术语', () => {
  const testDir = dirname(fileURLToPath(import.meta.url))
  const jsSrc = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended.js'), 'utf8')
  const jsxSrc = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended.jsx'), 'utf8')
  const combined = jsSrc + '\n' + jsxSrc

  for (const word of SECONDARY_BANNED_WORDING) {
    assert.ok(!combined.includes(word), 'demos-extended 出现禁用词：' + word)
  }
  for (const term of UNIVERSITY_FORBIDDEN_JARGON) {
    assert.ok(!combined.includes(term), 'demos-extended 越级出现大学术语：' + term)
  }

  // 逐段截取 3 张初中组件源码检查 JUNIOR_FORBIDDEN_JARGON
  const juniorMarkers = [
    ['export function QuadraticDomainExtremumDemo', 'function round2'],
    ['export function CentralTendencyOutliersDemo', 'export function FrequencyProbabilityEstimateDemo'],
    ['export function FrequencyProbabilityEstimateDemo', 'export function ExtrapolationBoundaryDemo'],
  ]
  for (const [startMark, endMark] of juniorMarkers) {
    const start = jsxSrc.indexOf(startMark)
    const end = jsxSrc.indexOf(endMark, start + 1)
    assert.ok(start >= 0 && end > start, '未找到初中组件源码段：' + startMark)
    const slice = jsxSrc.slice(start, end)
    for (const term of JUNIOR_FORBIDDEN_JARGON) {
      assert.ok(!slice.includes(term), startMark + ' 越级出现高中术语：' + term)
    }
  }
})

test('后 6 张扩展专属交互纯函数确定性验算与边界保护', () => {
  // 1. range-and-spread
  const aStats = rangeStats(SHOOTING_A)
  const bStats = rangeStats(SHOOTING_B)
  const cStats = rangeStats(shootingC(4))
  assert.equal(aStats.mean, 8)
  assert.equal(aStats.range, 2)
  assert.equal(bStats.mean, 8)
  assert.equal(bStats.range, 5)
  assert.equal(cStats.mean, 8)
  assert.equal(cStats.range, 5)

  // 2. unit-dimensional-check
  const u = unitSpeedReading(6, 20)
  assert.equal(u.wrongDisplay, 0.3)
  assert.equal(u.correctSpeed, 18)
  assert.equal(u.ratio, 60)

  // 3. ordered-enumeration
  const e7 = enumerateCoins(7)
  assert.equal(e7.total, 6)
  for (const sol of e7.solutions) {
    assert.equal(5 * sol.a + 2 * sol.b + sol.c, 7)
    assert.ok(sol.a >= 0 && sol.b >= 0 && sol.c >= 0)
  }
  const miss7 = unorderedDemoMissing(7)
  assert.equal(miss7.total, 6)

  // 4. expected-value-vs-risk
  const er07 = expectedRiskReading(0.7)
  assert.equal(er07.expectedA, 96)
  assert.equal(er07.expectedB, 98)
  assert.ok(Math.abs(EXPECTED_BREAK_EVEN_P - 9 / 13) < 1e-12)

  // 5. correlation-not-causation
  const corrCtrl = correlationSimReading(1, 180)
  assert.ok(corrCtrl.limitedRescues >= 12 && corrCtrl.limitedRescues <= 15)

  // 6. discrete-vs-continuous-rounding
  const lowR = roundingConstraintReading(0, 135)
  assert.equal(lowR.floorVal, 4)
  assert.equal(lowR.ceilVal, 5)
  assert.equal(lowR.roundedViolates, true)
  const upR = roundingConstraintReading(1, 100)
  assert.equal(upR.floorVal, 5)
  assert.equal(upR.ceilVal, 6)
  assert.equal(upR.roundedViolates, true)
})

test('demos-extended-junior2/senior2 严禁禁用词与越级术语', () => {
  const testDir = dirname(fileURLToPath(import.meta.url))
  const jrJs = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended-junior2.js'), 'utf8')
  const jrJsx = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended-junior2.jsx'), 'utf8')
  const srJs = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended-senior2.js'), 'utf8')
  const srJsx = readFileSync(resolve(testDir, '../web/src/secondary/demos-extended-senior2.jsx'), 'utf8')

  for (const [name, content] of [['junior2', jrJs + '\n' + jrJsx], ['senior2', srJs + '\n' + srJsx]]) {
    for (const word of SECONDARY_BANNED_WORDING) {
      assert.ok(!content.includes(word), `${name} 出现禁用词：${word}`)
    }
    for (const term of UNIVERSITY_FORBIDDEN_JARGON) {
      assert.ok(!content.includes(term), `${name} 越级出现大学术语：${term}`)
    }
  }
  const jrAll = jrJs + '\n' + jrJsx
  for (const term of JUNIOR_FORBIDDEN_JARGON) {
    assert.ok(!jrAll.includes(term), `junior2 越级出现高中术语：${term}`)
  }
})
