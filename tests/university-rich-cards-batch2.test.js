import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'
import { CARD_BY_ID, experiments, explorations } from '../web/src/university/catalog.js'
import { BATCH2_RICH_CARDS } from '../web/src/university/cards-rich/batch2-cards.js'

const BATCH1_IDS = new Set([
  // stats (12)
  'population', 'sampling', 'experiment', 'data-cleaning', 'quantile', 'distribution',
  'outliers', 'bayesian', 'binomial', 'interval', 'bootstrap', 'welch',
  // ml-ts (12)
  'linear-regression', 'residual', 'ridge', 'logistic', 'validation', 'classification',
  'decision-tree', 'kmeans', 'pca', 'decomposition', 'smoothing', 'arima',
  // opt-sim (12)
  'ahp', 'topsis', 'entropy-weight', 'integer-programming', 'convex', 'shortest-path',
  'dynamic-programming', 'dimension', 'differential-equation', 'markov-chain', 'monte-carlo', 'queuing-theory',
])

const FORBIDDEN_PATTERNS = [
  /猜一猜/,
  /你真聪明/,
  /是不是很神奇/,
  /太棒了/,
  /真厉害/,
  /恭喜你/,
  /答对啦/,
  /答错啦/,
  /加油[！!]/,
  /你刚刚算出/,
  /你已经把/,
  /(?:19|20)\d{2}\s*(?:年)?\s*(?:高教社杯|全国大学生|国赛|美赛|CUMCM|MCM|ICM)\s*[A-F]题/i,
]

const VALID_DEPTHS = new Set(['light', 'medium', 'deep'])
const VALID_ANGLES = new Set(['history', 'nature', 'painpoint', 'counterexample', 'definition'])

function collectStrings(node, path = 'root', out = []) {
  if (typeof node === 'string') {
    out.push([path, node])
    return out
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => collectStrings(item, path + '[' + idx + ']', out))
    return out
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      collectStrings(v, path + '.' + k, out)
    }
  }
  return out
}

test('BATCH2_RICH_CARDS 包含 20 张现役大学卡，且与首批 36 卡及 simulated-annealing 零重叠', () => {
  const entries = Object.entries(BATCH2_RICH_CARDS)
  assert.equal(entries.length, 20, '第二批富卡片必须恰好包含 20 张')

  for (const [key, card] of entries) {
    assert.equal(card.id, key, key + ' 的 id 字段必须与对象键一致')
    assert.ok(CARD_BY_ID.has(key), key + ' 必须存在于 catalog.js 的现役 CARD_BY_ID 中')
    assert.ok(!BATCH1_IDS.has(key), key + ' 与首批 36 张卡重叠')
    assert.notEqual(key, 'simulated-annealing', '严禁触碰 simulated-annealing')
  }
})

test('BATCH2_RICH_CARDS 严格对齐 RichCardBody.jsx schema、KaTeX 公式语法与总纲质量底线', () => {
  for (const [key, card] of Object.entries(BATCH2_RICH_CARDS)) {
    assert.ok(VALID_DEPTHS.has(card.depth), key + ' depth 非法: ' + card.depth)
    assert.ok(VALID_ANGLES.has(card.entryAngle), key + ' entryAngle 非法: ' + card.entryAngle)
    assert.ok(typeof card.judgmentGoal === 'string' && card.judgmentGoal.trim().length >= 20, key + ' 缺少明确的判断目标 judgmentGoal')

    // origin (RichCardBody reads origin.summary, origin.angle, origin.source)
    assert.ok(card.origin && typeof card.origin === 'object', key + ' 缺少 origin')
    assert.ok(typeof card.origin.angle === 'string' && card.origin.angle.trim().length >= 2, key + ' 缺少 origin.angle')
    assert.ok(typeof card.origin.summary === 'string' && card.origin.summary.trim().length >= 50, key + ' origin.summary 过短')
    assert.ok(typeof card.origin.source === 'string' && card.origin.source.trim().length >= 10, key + ' origin.source 缺少真实出处')

    // formula + symbols (RichCardBody reads rich.formula as string & rich.symbols as array)
    assert.ok(typeof card.formula === 'string' && card.formula.trim().length >= 5, key + ' formula 必须为非空 LaTeX 字符串')
    assert.doesNotThrow(
      () => katex.renderToString(card.formula, { displayMode: true, throwOnError: true }),
      key + ' 的 formula 无法通过 KaTeX 严格渲染',
    )
    assert.ok(Array.isArray(card.symbols) && card.symbols.length >= 3, key + ' symbols 至少 3 条')
    for (const s of card.symbols) {
      assert.ok(typeof s.sym === 'string' && s.sym.trim().length >= 1, key + ' symbol.sym 缺失')
      assert.ok(typeof s.meaning === 'string' && s.meaning.trim().length >= 8, key + ' symbol.meaning 过短')
      assert.ok(typeof s.scale === 'string' && s.scale.trim().length >= 8, key + ' symbol.scale 缺少量纲/尺度/成立条件说明')
      if (s.latex) {
        assert.doesNotThrow(
          () => katex.renderToString(s.latex, { displayMode: false, throwOnError: true }),
          key + ' symbol.latex 无法通过 KaTeX 渲染: ' + s.latex,
        )
      }
    }

    // boundaries (RichCardBody reads useWhen, avoidWhen, compareWith[].id / title / diff)
    assert.ok(card.boundaries && typeof card.boundaries === 'object', key + ' 缺少 boundaries')
    assert.ok(Array.isArray(card.boundaries.useWhen) && card.boundaries.useWhen.length >= 2, key + ' useWhen 至少 2 条')
    assert.ok(Array.isArray(card.boundaries.avoidWhen) && card.boundaries.avoidWhen.length >= 2, key + ' avoidWhen 至少 2 条')
    assert.ok(Array.isArray(card.boundaries.compareWith) && card.boundaries.compareWith.length >= 2, key + ' compareWith 至少 2 条')
    for (const cmp of card.boundaries.compareWith) {
      assert.ok(typeof cmp.id === 'string' && CARD_BY_ID.has(cmp.id), key + ' compareWith.id 不存在于 CARD_BY_ID: ' + cmp.id)
      assert.notEqual(cmp.id, key, key + ' compareWith 存在自引用')
      assert.ok(typeof cmp.title === 'string' && cmp.title.trim().length >= 2, key + ' compareWith.title 缺失')
      assert.ok(typeof cmp.diff === 'string' && cmp.diff.trim().length >= 15, key + ' compareWith.diff 过短')
    }

    // coreCase (RichCardBody reads title, scenario, slice, takeaway)
    assert.ok(card.coreCase && typeof card.coreCase === 'object', key + ' 缺少 coreCase')
    assert.ok(typeof card.coreCase.title === 'string' && card.coreCase.title.trim().length >= 6, key + ' coreCase.title 过短')
    assert.ok(typeof card.coreCase.scenario === 'string' && card.coreCase.scenario.trim().length >= 25, key + ' coreCase.scenario 过短')
    assert.ok(typeof card.coreCase.slice === 'string' && card.coreCase.slice.trim().length >= 25, key + ' coreCase.slice 过短')
    assert.ok(typeof card.coreCase.takeaway === 'string' && card.coreCase.takeaway.trim().length >= 20, key + ' coreCase.takeaway 过短')

    // pitfalls
    assert.ok(Array.isArray(card.pitfalls) && card.pitfalls.length >= 2, key + ' pitfalls 至少 2 条')
    for (const p of card.pitfalls) {
      assert.ok(typeof p.title === 'string' && p.title.trim().length >= 6, key + ' pitfall.title 过短')
      assert.ok(typeof p.detail === 'string' && p.detail.trim().length >= 15, key + ' pitfall.detail 过短')
    }

    // transferPractice (可跳过换情境练习，推理默认折叠，保留失败/变差/不可行情形)
    const tp = card.transferPractice
    assert.ok(tp && typeof tp === 'object', key + ' 缺少 transferPractice')
    assert.equal(tp.skippable, true, key + ' transferPractice 必须可跳过 (skippable: true)')
    assert.equal(tp.reasoningCollapsedByDefault, true, key + ' transferPractice 推理必须默认折叠')
    assert.ok(typeof tp.scenario === 'string' && tp.scenario.trim().length >= 20, key + ' transferPractice.scenario 过短')
    assert.ok(typeof tp.question === 'string' && tp.question.trim().length >= 12, key + ' transferPractice.question 过短')
    assert.ok(typeof tp.reasoning === 'string' && tp.reasoning.trim().length >= 25, key + ' transferPractice.reasoning 过短')
    assert.ok(typeof tp.failureCase === 'string' && tp.failureCase.trim().length >= 20, key + ' transferPractice.failureCase 缺少失败/变差/不可行情形')

    // hasLab 必须与 catalog.js 存量实验室状态完全一致
    const expectedHasLab = Boolean(experiments[key] || explorations[key])
    assert.equal(card.hasLab, expectedHasLab, key + ' hasLab 与 catalog.js 存量实验室状态不一致')
  }
})

test('存量实验室同源案例连贯性校验', () => {
  assert.match(BATCH2_RICH_CARDS.variance.coreCase.scenario, /6 分钟/)
  assert.match(BATCH2_RICH_CARDS.correlation.coreCase.scenario, /y = x² − 8/)
  assert.match(BATCH2_RICH_CARDS.significance.coreCase.scenario, /100 克/)
  assert.match(BATCH2_RICH_CARDS.sensitivity.coreCase.scenario, /90, 60/)
  assert.match(BATCH2_RICH_CARDS['linear-programming'].coreCase.scenario, /x \+ y ≤ 8/)
  assert.match(BATCH2_RICH_CARDS['genetic-algorithm'].coreCase.scenario, /容量上限 12/)
})

test('BATCH2_RICH_CARDS 满足三维自由区分（轻/中/深与五类引入视角均衡）且零禁用语', () => {
  const depthCounts = { light: 0, medium: 0, deep: 0 }
  const angleCounts = { history: 0, nature: 0, painpoint: 0, counterexample: 0, definition: 0 }
  for (const card of Object.values(BATCH2_RICH_CARDS)) {
    depthCounts[card.depth] += 1
    angleCounts[card.entryAngle] += 1
  }
  assert.ok(depthCounts.light >= 4, '轻度卡偏少: ' + JSON.stringify(depthCounts))
  assert.ok(depthCounts.medium >= 6, '中度卡偏少: ' + JSON.stringify(depthCounts))
  assert.ok(depthCounts.deep >= 6, '深度卡偏少: ' + JSON.stringify(depthCounts))
  for (const [angle, count] of Object.entries(angleCounts)) {
    assert.ok(count >= 1, '引入视角缺失: ' + angle)
  }

  const violations = []
  for (const [path, text] of collectStrings(BATCH2_RICH_CARDS)) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      const m = text.match(pattern)
      if (m) violations.push(path + ': 命中禁用表达 "' + m[0] + '"')
    }
  }
  assert.deepEqual(violations, [], '发现禁用表达或竞赛题硬编码:\n' + violations.join('\n'))
})
