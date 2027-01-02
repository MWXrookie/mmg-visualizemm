import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  SECONDARY_CARDS, SECONDARY_CARD_IDS, LEVEL_LABELS, lessons, levelLabel, findSecondaryCard,
} from '../web/src/secondary/catalog.js'
import {
  DEMO_KEYS, PERIOD_SAMPLES, observedPeaks, describeSecondMark,
} from '../web/src/secondary/demos.js'
import {
  SECONDARY_FAVORITES_KEY, SECONDARY_LAST_VIEWED_KEY,
  loadSecondaryFavorites, saveSecondaryFavorites, loadLastViewed, saveLastViewed,
} from '../web/src/secondary/storage.js'

// 中学知识卡目录与互动示例的契约检查，由 npm run check 中的 npm run test 自动执行。

const REQUIRED_TEXT = ['id', 'demo', 'level', 'title', 'topic', 'definition', 'applications', 'boundary', 'example', 'activity', 'context']
const BANNED_WORDING = ['猜一猜', '猜测', '你真聪明', '是不是很神奇', '太棒了', '一目了然', '真棒', '好厉害', '轻而易举', '毫无疑问', '显而易见']
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
    data,
  }
}

function throwingStorage() {
  return {
    getItem() { throw new Error('storage blocked') },
    setItem() { throw new Error('storage blocked') },
  }
}

test('中学卡片 id 唯一、格式合法，地址可用', () => {
  assert.equal(new Set(SECONDARY_CARD_IDS).size, SECONDARY_CARD_IDS.length)
  for (const id of SECONDARY_CARD_IDS) assert.match(id, ID_PATTERN)
  // v1-v5 已发布的 12 张基础卡片 id 与相对顺序保持不变；扩展批次追加 12 张（初中 6 + 高中 6），共 24 张
  assert.deepEqual(SECONDARY_CARD_IDS, [
    'purchase-variables', 'purchase-graph', 'water-check', 'tiered-pricing', 'ratio-scale', 'sample-bias',
    'budget-constraints', 'tide-cycle', 'tide-check', 'growth-compare', 'optimization-tradeoff', 'periodic-phase',
    'central-tendency-outliers', 'range-and-spread', 'unit-dimensional-check', 'ordered-enumeration',
    'frequency-probability-estimate', 'quadratic-domain-extremum',
    'linear-trend-and-residual', 'extrapolation-boundary', 'conditional-probability-base-rate',
    'expected-value-vs-risk', 'correlation-not-causation', 'discrete-vs-continuous-rounding',
  ])
})

test('中学卡片学段只能是 junior / senior，并有对应的中文显示', () => {
  assert.deepEqual(Object.keys(LEVEL_LABELS).sort(), ['junior', 'senior'])
  assert.equal(levelLabel('junior'), '初中')
  assert.equal(levelLabel('senior'), '高中')
  for (const card of SECONDARY_CARDS) assert.ok(['junior', 'senior'].includes(card.level), card.id + ' 学段无效：' + card.level)
  assert.equal(SECONDARY_CARDS.filter((card) => card.level === 'junior').length, 12)
  assert.equal(SECONDARY_CARDS.filter((card) => card.level === 'senior').length, 12)
})

test('中学卡片必填字段非空，互动控件配置完整', () => {
  for (const card of SECONDARY_CARDS) {
    for (const field of REQUIRED_TEXT) {
      assert.equal(typeof card[field], 'string', card.id + ' 缺少 ' + field)
      assert.ok(card[field].trim().length > 0, card.id + ' 的 ' + field + ' 为空')
    }
    assert.ok(card.options || card.control, card.id + ' 需要 options 或 control')
    if (card.options) {
      assert.ok(card.options.length >= 2, card.id + ' 选项少于 2 个')
      assert.equal(card.results?.length, card.options.length, card.id + ' 的 results 与 options 数量不一致')
      for (const result of card.results) {
        assert.equal(result.labels.length, result.values.length, card.id + ' 的 labels 与 values 数量不一致')
        assert.ok(result.unit && result.answer, card.id + ' 的对照结果缺少单位或说明')
      }
    }
    if (card.control) {
      const { min, max, initial, label, unit } = card.control
      assert.ok(label && unit, card.id + ' 的滑块缺少名称或单位')
      assert.ok(min < max && initial >= min && initial <= max, card.id + ' 的滑块范围或初始值不合理')
    }
    const lesson = lessons[card.id]
    assert.ok(lesson, card.id + ' 缺少引导问题与换情境练习')
    for (const field of ['prompt', 'question', 'answer']) assert.ok(lesson[field]?.trim(), card.id + ' 的练习缺少 ' + field)
    assert.equal(findSecondaryCard(card.id), card)
  }
  for (const id of Object.keys(lessons)) assert.ok(SECONDARY_CARD_IDS.includes(id), '练习 ' + id + ' 没有对应卡片')
  assert.equal(findSecondaryCard('not-a-card'), null)
})

test('每张卡片的 demo 都已登记，且没有无人使用的互动示例', () => {
  assert.equal(new Set(DEMO_KEYS).size, DEMO_KEYS.length, 'DEMO_KEYS 有重复')
  for (const card of SECONDARY_CARDS) assert.ok(DEMO_KEYS.includes(card.demo), card.id + ' 引用了未登记的互动示例 ' + card.demo)
  for (const key of DEMO_KEYS) assert.ok(SECONDARY_CARDS.some((card) => card.demo === key), '互动示例 ' + key + ' 没有卡片使用')
})

test('demos.jsx 的组件表与 DEMO_KEYS 一致', () => {
  const source = readFileSync(new URL('../web/src/secondary/demos.jsx', import.meta.url), 'utf8')
  const block = /export const DEMO_COMPONENTS = \{([\s\S]*?)\n\}/.exec(source)
  assert.ok(block, '找不到 DEMO_COMPONENTS')
  const keys = [...block[1].matchAll(/^\s*'?([\w-]+)'?\s*:/gm)].map((match) => match[1])
  assert.deepEqual(keys.sort(), [...DEMO_KEYS].sort())
})

test('既有公式卡片包含显式符号含义、单位/量纲与方向约定', () => {
  const checks = [
    ['purchase-graph', ['y = k·x + b', 'x 前面的系数 k', '单位', 'k > 0']],
    ['tiered-pricing', ['y = 3x', '4.5', '单位：吨', '单位：元', 'x > 20']],
    ['growth-compare', ['y = y₀ + d·t', 'y = y₀·rᵗ', '不带单位的倍数', 'd > 0', 'r > 1']],
    ['periodic-phase', ['y = A·sin(2π(t − t₀) / T)', '单位', '不带单位的弧度数', 't₀ > 0', 't₀ < 0']],
  ]
  for (const [id, tokens] of checks) {
    const card = findSecondaryCard(id)
    assert.ok(card, '找不到卡片 ' + id)
    const body = card.definition + ' ' + card.context
    for (const token of tokens) assert.ok(body.includes(token), id + ' 缺少公式/量纲/方向说明：' + token)
  }
})

test('中学卡片与互动示例文字不含幼稚化、空洞夸奖或武断措辞', () => {
  const texts = [JSON.stringify(SECONDARY_CARDS), JSON.stringify(lessons)]
  for (const file of ['demos.js', 'demos.jsx']) texts.push(readFileSync(new URL('../web/src/secondary/' + file, import.meta.url), 'utf8'))
  for (const word of BANNED_WORDING) {
    for (const text of texts) assert.ok(!text.includes(word), '出现禁用措辞：' + word)
  }
})

test('周期卡不等间隔模式只描述标线位置，不替学生下周期结论', () => {
  assert.deepEqual(observedPeaks(PERIOD_SAMPLES.regular), [4, 12])
  assert.deepEqual(observedPeaks(PERIOD_SAMPLES.irregular), [4, 8, 14])
  const heights = PERIOD_SAMPLES.irregular
  assert.equal(describeSecondMark(heights, 8), '第二条标线落在第 8 小时的观测峰上。')
  assert.equal(describeSecondMark(heights, 10), '第二条标线落在第 10 小时的观测点上，这里不是观测峰。')
  assert.equal(describeSecondMark(heights, 11), '第二条标线落在第 11 小时，位于第 10 小时和第 12 小时的两个观测点之间。')
  for (let second = 8; second <= 16; second++) {
    const text = describeSecondMark(heights, second)
    assert.ok(text.startsWith('第二条标线落在第 ' + second + ' 小时'), text)
    assert.doesNotMatch(text, /周期|不足以|相隔/)
  }
  const source = readFileSync(new URL('../web/src/secondary/demos.jsx', import.meta.url), 'utf8')
  assert.ok(!source.includes('不足以支持固定周期'))
})

test('收藏与上次看到：正常读写，沿用原有收藏键', () => {
  const storage = memoryStorage()
  assert.deepEqual(loadSecondaryFavorites(storage), [])
  assert.equal(saveSecondaryFavorites(['tide-cycle'], storage), true)
  assert.equal(storage.data.get(SECONDARY_FAVORITES_KEY), '["tide-cycle"]')
  assert.deepEqual(loadSecondaryFavorites(storage), ['tide-cycle'])
  assert.equal(SECONDARY_FAVORITES_KEY, 'mmg_secondary_favs_v1')
  assert.equal(loadLastViewed(storage), null)
  assert.equal(saveLastViewed('water-check', storage), true)
  assert.equal(storage.data.get(SECONDARY_LAST_VIEWED_KEY), 'water-check')
  assert.equal(loadLastViewed(storage), 'water-check')
})

test('收藏与上次看到：存储抛错、缺失或数据损坏时安全退化', () => {
  const blocked = throwingStorage()
  assert.deepEqual(loadSecondaryFavorites(blocked), [])
  assert.equal(saveSecondaryFavorites(['tide-cycle'], blocked), false)
  assert.equal(loadLastViewed(blocked), null)
  assert.equal(saveLastViewed('tide-cycle', blocked), false)

  assert.deepEqual(loadSecondaryFavorites(null), [])
  assert.equal(saveSecondaryFavorites(['tide-cycle'], null), false)
  assert.equal(loadLastViewed(null), null)
  assert.equal(saveLastViewed('tide-cycle', null), false)

  // 浏览器禁止访问 localStorage 时，读取属性本身就会抛错
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } })
  try {
    assert.deepEqual(loadSecondaryFavorites(), [])
    assert.equal(saveSecondaryFavorites(['tide-cycle']), false)
    assert.equal(loadLastViewed(), null)
    assert.equal(saveLastViewed('tide-cycle'), false)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }

  const corrupt = memoryStorage({ [SECONDARY_FAVORITES_KEY]: '{bad json', [SECONDARY_LAST_VIEWED_KEY]: '<script>' })
  assert.deepEqual(loadSecondaryFavorites(corrupt), [])
  assert.equal(loadLastViewed(corrupt), null)
  assert.deepEqual(loadSecondaryFavorites(memoryStorage({ [SECONDARY_FAVORITES_KEY]: '{"a":1}' })), [])
  assert.equal(saveLastViewed('', memoryStorage()), false)
})
