import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARDS_BATCH3 } from '../web/src/university/cards-rich/batch3-cards.js'

const VALID_DEPTHS = new Set(['light', 'medium', 'deep'])
const VALID_ANGLES = new Set(['history', 'nature', 'problem', 'counterexample', 'definition'])
const VALID_CASE_KINDS = new Set(['example', 'teaching-simulation', 'real-research'])

// 首批 36 卡（stats 12 + mlts 12 + optsim 12）
const BATCH1_IDS = new Set([
  'population', 'sampling', 'experiment', 'data-cleaning', 'quantile', 'distribution',
  'outliers', 'bayesian', 'binomial', 'interval', 'bootstrap', 'welch',
  'linear-regression', 'residual', 'ridge', 'logistic', 'validation', 'classification',
  'decision-tree', 'kmeans', 'pca', 'decomposition', 'smoothing', 'arima',
  'ahp', 'topsis', 'entropy-weight', 'integer-programming', 'convex', 'shortest-path',
  'dynamic-programming', 'dimension', 'differential-equation', 'markov-chain',
  'monte-carlo', 'queuing-theory',
])

// 第二批 20 张高频卡名单（其中 7 张存在于当前 76 卡基线）
const BATCH2_IDS = new Set([
  'hypothesis-test', 'correlation', 'anova', 'linear-programming', 'genetic-algorithm',
  'random-forest', 'svm', 'grey-prediction', 'pso', 'greedy', 'multi-objective',
  'game-theory', 'cellular-automata', 'fuzzy-comprehensive', 'grey-relational',
  'factor-analysis', 'inventory-model', 'tsp', 'gaussian-process', 'indicator-system',
])

// Codex 专管卡
const RESERVED_IDS = new Set(['simulated-annealing'])

const FORBIDDEN_PATTERNS = [
  /猜一猜/g,
  /你真聪明/g,
  /是不是很神奇/g,
  /真棒/g,
  /太棒了/g,
  /好厉害/g,
  /试试看吧/g,
  /你答对了/g,
  /恭喜你/g,
  /小朋友/g,
  /同学们大家好/g,
  /显而易见/g,
  /毫无疑问/g,
  /最佳方法/g,
  /必须选/g,
  /一定要用/g,
  /直接选/g,
  /答案一定是/g,
  /最优方案就是/g,
  /你就选/g,
  /肯定选/g,
  /(?:20[0-2]\d\s*[ABCD]题|国赛|美赛|高教社杯|C066|C229|C283|A127|B086)/g,
]

function collectStrings(value, path = '', out = []) {
  if (typeof value === 'string') {
    out.push([path, value])
    return out
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectStrings(item, path + '[' + idx + ']', out))
    return out
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectStrings(v, path ? path + '.' + k : k, out)
    }
  }
  return out
}

test('RICH_CARDS_BATCH3 零重叠补齐 76 张基线大学卡中剩余的全部 32 张', () => {
  const batch3Ids = Object.keys(RICH_CARDS_BATCH3)
  assert.equal(batch3Ids.length, 32, '期望覆盖剩余全部 32 张卡，实际为 ' + batch3Ids.length)

  for (const id of batch3Ids) {
    assert.ok(CARD_BY_ID.has(id), '卡片 ID 不存在于基线 CARD_BY_ID: ' + id)
    assert.ok(!BATCH1_IDS.has(id), '与首批 36 卡重叠: ' + id)
    assert.ok(!BATCH2_IDS.has(id), '与第二批 20 卡名单重叠: ' + id)
    assert.ok(!RESERVED_IDS.has(id), '触碰了 Codex 专管卡: ' + id)
  }

  // 验证与首批 36 卡 + 第二批基线内 7 卡 + simulated-annealing 合起来严密覆盖全部 76 张基线卡
  const covered = new Set([
    ...BATCH1_IDS,
    ...[...BATCH2_IDS].filter((id) => CARD_BY_ID.has(id)),
    ...RESERVED_IDS,
    ...batch3Ids,
  ])
  const missing = [...CARD_BY_ID.keys()].filter((id) => !covered.has(id))
  assert.deepEqual(missing, [], '仍有基线大学卡未被覆盖: ' + missing.join(', '))
  assert.equal(covered.size, CARD_BY_ID.size, '总覆盖数应等于基线总数 76')
})

test('RICH_CARDS_BATCH3 每张卡必填字段、公式尺度/成立条件、选型边界与可跳过练习完整', () => {
  for (const [key, card] of Object.entries(RICH_CARDS_BATCH3)) {
    assert.equal(card.id, key, '键名与 card.id 不一致: ' + key)
    assert.ok(VALID_DEPTHS.has(card.depth), card.id + ' depth 无效: ' + card.depth)
    assert.ok(VALID_ANGLES.has(card.entryAngle), card.id + ' entryAngle 无效: ' + card.entryAngle)

    assert.ok(card.judgmentGoal && typeof card.judgmentGoal === 'object', card.id + ' 缺少 judgmentGoal')
    assert.ok(card.judgmentGoal.decision?.trim().length >= 15, card.id + ' judgmentGoal.decision 过短')
    assert.ok(card.judgmentGoal.evidence?.trim().length >= 15, card.id + ' judgmentGoal.evidence 过短')

    assert.ok(card.origin && typeof card.origin === 'object', card.id + ' 缺少 origin')
    assert.ok(card.origin.title?.trim().length >= 4, card.id + ' origin.title 过短')
    assert.ok(card.origin.body?.trim().length >= 40, card.id + ' origin.body 过短')
    assert.ok(card.origin.source?.trim().length >= 8, card.id + ' origin.source 过短')

    if (card.formula !== null && card.formula !== undefined) {
      assert.ok(typeof card.formula.expr === 'string' && card.formula.expr.trim().length > 0, card.id + ' formula.expr 为空')
      assert.ok(typeof card.formula.conditions === 'string' && card.formula.conditions.trim().length >= 15, card.id + ' formula.conditions 过短')
      assert.ok(Array.isArray(card.formula.symbols) && card.formula.symbols.length >= 2, card.id + ' formula.symbols 过少')
      for (const s of card.formula.symbols) {
        assert.ok(s.sym?.trim().length > 0, card.id + ' formula.symbols 缺少 sym')
        assert.ok(s.meaning?.trim().length >= 4, card.id + ' formula.symbols 缺少 meaning')
        assert.ok(s.scale?.trim().length >= 8, card.id + ' formula.symbols 缺少 scale')
      }
    }

    assert.ok(card.boundaries && typeof card.boundaries === 'object', card.id + ' 缺少 boundaries')
    assert.ok(Array.isArray(card.boundaries.useWhen) && card.boundaries.useWhen.length >= 2, card.id + ' useWhen 至少 2 条')
    assert.ok(Array.isArray(card.boundaries.avoidWhen) && card.boundaries.avoidWhen.length >= 2, card.id + ' avoidWhen 至少 2 条')
    assert.ok(Array.isArray(card.boundaries.compareWith) && card.boundaries.compareWith.length >= 2, card.id + ' compareWith 至少 2 条')
    for (const cmp of card.boundaries.compareWith) {
      assert.ok(CARD_BY_ID.has(cmp.targetId), card.id + ' compareWith.targetId 不存在: ' + cmp.targetId)
      assert.notEqual(cmp.targetId, card.id, card.id + ' compareWith 存在自引用')
      assert.ok(cmp.targetName?.trim().length > 0, card.id + ' compareWith 缺少 targetName')
      assert.ok(cmp.diff?.trim().length >= 12, card.id + ' compareWith.diff 过短')
    }

    assert.ok(card.coreCase && typeof card.coreCase === 'object', card.id + ' 缺少 coreCase')
    assert.ok(VALID_CASE_KINDS.has(card.coreCase.kind), card.id + ' coreCase.kind 必须明确区分示例/教学模拟/真实研究')
    assert.ok(card.coreCase.title?.trim().length >= 4, card.id + ' coreCase.title 过短')
    assert.ok(card.coreCase.setup?.trim().length >= 20, card.id + ' coreCase.setup 过短')
    assert.ok(card.coreCase.failureCase?.trim().length >= 20, card.id + ' coreCase.failureCase 过短')
    assert.ok(card.coreCase.takeaway?.trim().length >= 20, card.id + ' coreCase.takeaway 过短')

    assert.ok(Array.isArray(card.pitfalls) && card.pitfalls.length >= 2, card.id + ' pitfalls 至少 2 条')
    for (const p of card.pitfalls) {
      assert.ok(typeof p === 'string' && p.trim().length >= 10, card.id + ' pitfall 条目过短')
    }

    assert.ok(card.practice && typeof card.practice === 'object', card.id + ' 缺少可跳过换情境练习 practice')
    assert.equal(card.practice.skippable, true, card.id + ' practice.skippable 必须为 true')
    assert.equal(card.practice.defaultCollapsed, true, card.id + ' practice.defaultCollapsed 必须为 true')
    assert.ok(card.practice.prompt?.trim().length >= 15, card.id + ' practice.prompt 过短')
    assert.ok(card.practice.reasoning?.trim().length >= 20, card.id + ' practice.reasoning 过短')

    assert.equal(card.hasLab, false, card.id + ' hasLab 应为 false')
  }
})

test('RICH_CARDS_BATCH3 遵守三维自由度且零禁用语、零竞赛题硬编码', () => {
  const depthCounts = { light: 0, medium: 0, deep: 0 }
  const angleCounts = new Set()
  for (const card of Object.values(RICH_CARDS_BATCH3)) {
    depthCounts[card.depth] += 1
    angleCounts.add(card.entryAngle)
  }
  assert.ok(depthCounts.light >= 6, '轻度卡过少: ' + JSON.stringify(depthCounts))
  assert.ok(depthCounts.medium >= 10, '中度卡过少: ' + JSON.stringify(depthCounts))
  assert.ok(depthCounts.deep >= 5, '深度卡过少: ' + JSON.stringify(depthCounts))
  assert.ok(angleCounts.size >= 4, '切入角度缺乏多样性: ' + [...angleCounts].join(', '))

  const violations = []
  for (const [path, text] of collectStrings(RICH_CARDS_BATCH3)) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      const match = text.match(pattern)
      if (match) {
        violations.push(path + ': 命中禁用表达 "' + match[0] + '"')
      }
    }
  }
  assert.deepEqual(violations, [], '发现总纲禁用语或竞赛题硬编码:\n' + violations.join('\n'))
})
