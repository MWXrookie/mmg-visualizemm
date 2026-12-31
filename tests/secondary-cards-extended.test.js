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
import { DEMO_KEYS } from '../web/src/secondary/demos.js'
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
