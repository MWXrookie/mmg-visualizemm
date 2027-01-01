import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { cards, CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARD_BY_ID, RICH_CARDS, getRichCard } from '../web/src/university/cards-rich/index.js'
import { BATCH2_RICH_CARDS } from '../web/src/university/cards-rich/batch2-cards.js'
import { RICH_CARDS_BATCH3 } from '../web/src/university/cards-rich/batch3-cards.js'

const FORBIDDEN_PHRASES = ['猜一猜', '你真聪明', '是不是很神奇', '太棒了', '好厉害']

const EXPECTED_13_NEW_LABS = [
  'bayesian',
  'ridge',
  'markov-chain',
  'kmeans',
  'dynamic-programming',
  'shortest-path',
  'monte-carlo',
  'queuing-theory',
  'pca',
  'integer-programming',
  'differential-equation',
  'discrete-events',
  'decision-tree',
]

const LEGACY_DUAL_VIEW_7_IDS = [
  'linear-regression',
  'variance',
  'correlation',
  'significance',
  'sensitivity',
  'linear-programming',
  'genetic-algorithm',
]

function loadBundledModule(entryPath) {
  const nodeRequire = createRequire(resolve('package.json'))
  const esbuild = nodeRequire('esbuild')
  const bundled = esbuild.buildSync({
    entryPoints: [resolve(entryPath)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    external: ['react', 'react/*', 'react-dom', 'react-dom/*', 'katex'],
    write: false,
  })
  const mod = { exports: {} }
  const safeRequire = (id) => (id.endsWith('.css') ? {} : nodeRequire(id))
  new Function('require', 'module', 'exports', bundled.outputFiles[0].text)(safeRequire, mod, mod.exports)
  return { exports: mod.exports, nodeRequire }
}

test('75/75 非 Codex 大学知识卡片注册完整，simulated-annealing 严格隔离，重叠 13 卡以 batch2 覆盖生效', () => {
  assert.equal(cards.length, 76)
  assert.equal(Object.keys(RICH_CARDS).length, 75)
  assert.equal(Object.keys(RICH_CARD_BY_ID).length, 75)
  assert.equal(getRichCard('simulated-annealing'), null)

  for (const card of cards) {
    if (card.id === 'simulated-annealing') continue
    const rich = getRichCard(card.id)
    assert.ok(rich, '缺少富内容注册卡片: ' + card.id)
  }

  // 验证 13 个 batch2/batch3 重叠 ID 均由 batch2 覆盖生效
  const overlapIds = Object.keys(BATCH2_RICH_CARDS).filter((id) =>
    Object.prototype.hasOwnProperty.call(RICH_CARDS_BATCH3, id),
  )
  assert.equal(overlapIds.length, 13)
  for (const id of overlapIds) {
    assert.equal(getRichCard(id), BATCH2_RICH_CARDS[id], '重叠 ID 未优先使用 batch2: ' + id)
  }

  // 验证 7 张存量实验卡均有富内容卡支持双视图
  for (const id of LEGACY_DUAL_VIEW_7_IDS) {
    const card = CARD_BY_ID.get(id)
    assert.ok(card && (card.exp || card.lesson), '存量实验卡缺失: ' + id)
    assert.ok(getRichCard(id), '存量实验卡缺少富内容: ' + id)
  }
})

test('全部 75 张富卡经 normalizeRichCard 归一化后关键字段非空，并可通过 RichCardBody 无报错渲染', () => {
  const { exports: rcbMod, nodeRequire } = loadBundledModule('web/src/university/RichCardBody.jsx')
  const { normalizeRichCard, RichCardBody } = rcbMod
  const React = nodeRequire('react')
  const { renderToStaticMarkup } = nodeRequire('react-dom/server')

  for (const [id, raw] of Object.entries(RICH_CARD_BY_ID)) {
    const card = CARD_BY_ID.get(id)
    assert.ok(card, '注册卡片不在 catalog 中: ' + id)
    const norm = normalizeRichCard(raw)
    assert.ok(norm, 'normalizeRichCard 返回空: ' + id)
    assert.ok(norm.origin?.summary && norm.origin.summary.trim().length > 10, '缺少 origin.summary: ' + id)
    assert.ok(Array.isArray(norm.boundaries?.useWhen) && norm.boundaries.useWhen.length > 0, '缺少 boundaries.useWhen: ' + id)
    assert.ok(Array.isArray(norm.boundaries?.avoidWhen) && norm.boundaries.avoidWhen.length > 0, '缺少 boundaries.avoidWhen: ' + id)
    assert.ok(norm.coreCase?.scenario && norm.coreCase.scenario.trim().length > 10, '缺少 coreCase.scenario: ' + id)
    assert.ok(Array.isArray(norm.pitfalls) && norm.pitfalls.length > 0, '缺少 pitfalls: ' + id)

    // Batch 3 特有字段验证
    if (raw.coreCase?.kind) {
      assert.ok(norm.coreCase.caseKind, 'coreCase.kind 未映射到 caseKind: ' + id)
    }
    if (raw.coreCase?.failureCase) {
      assert.equal(norm.coreCase.failureCase, raw.coreCase.failureCase)
    }
    if (raw.practice) {
      assert.ok(norm.transferPractice?.prompt, 'practice 未映射到 transferPractice: ' + id)
    }

    const html = renderToStaticMarkup(
      React.createElement(RichCardBody, {
        card,
        rich: raw,
        visit: () => {},
        practice: card.practice,
      }),
    )
    assert.ok(html.includes('data-rich-card="' + id + '"'), '渲染缺少 data-rich-card: ' + id)
    if (raw.coreCase?.failureCase) {
      assert.ok(html.includes('u-rich-case-failure'), '未渲染 coreCase.failureCase: ' + id)
    }
    if (raw.coreCase?.kind === 'example') {
      assert.ok(html.includes('教学示例'), 'coreCase.kind=example 未渲染为教学示例: ' + id)
    }
  }
})

test('全部 13 个新深度建模实验室均可查且与 catalog 完整对齐，零禁用词', () => {
  const { exports: extraMod } = loadBundledModule('web/src/university/ExtraUniversityLabs.jsx')
  const { exports: batch2Mod } = loadBundledModule('web/src/university/Batch2UniversityLabs.jsx')
  const { exports: batch3Mod } = loadBundledModule('web/src/university/Batch3UniversityLabs.jsx')
  const { exports: batch4Mod } = loadBundledModule('web/src/university/Batch4UniversityLabs.jsx')

  const all13 = [
    ...extraMod.EXTRA_UNIVERSITY_LABS,
    ...batch2Mod.BATCH2_UNIVERSITY_LABS,
    ...batch3Mod.BATCH3_UNIVERSITY_LABS,
    ...batch4Mod.BATCH4_UNIVERSITY_LABS,
  ]
  assert.equal(all13.length, 13)
  const ids = all13.map((lab) => lab.cardId)
  assert.deepEqual(ids, EXPECTED_13_NEW_LABS)

  for (const lab of all13) {
    assert.ok(CARD_BY_ID.has(lab.cardId), '实验室 cardId 不在 catalog 中: ' + lab.cardId)
    assert.ok(getRichCard(lab.cardId), '实验室缺少配套富内容卡: ' + lab.cardId)
    assert.equal(typeof lab.component, 'function', '实验室缺少 React 组件: ' + lab.cardId)
    const metaText = JSON.stringify({ title: lab.title, summary: lab.summary, badge: lab.badge, approach: lab.approach })
    for (const phrase of FORBIDDEN_PHRASES) {
      assert.ok(!metaText.includes(phrase), '实验室元信息含禁用词 ' + phrase + ': ' + lab.cardId)
    }
  }

  for (const [id, raw] of Object.entries(RICH_CARD_BY_ID)) {
    const text = JSON.stringify(raw)
    for (const phrase of FORBIDDEN_PHRASES) {
      assert.ok(!text.includes(phrase), '富卡含禁用词 ' + phrase + ': ' + id)
    }
  }
})

test('P1/P2 复核修复回归：仅 7 张存量实验进双视图（排除 median 与 residual-basics）、核心案例同源与数值精确', () => {
  const { exports: cardsMod } = loadBundledModule('web/src/pages/Cards.jsx')
  const { hasLegacyLabAndRich, INLINE_CONCEPT_CARD_IDS } = cardsMod

  assert.equal(INLINE_CONCEPT_CARD_IDS.has('median'), true)
  assert.equal(INLINE_CONCEPT_CARD_IDS.has('residual-basics'), true)

  const actualLegacyDualIds = cards
    .filter((c) => hasLegacyLabAndRich(c))
    .map((c) => c.id)
    .sort()
  assert.deepEqual(actualLegacyDualIds, [...LEGACY_DUAL_VIEW_7_IDS].sort())
  assert.equal(hasLegacyLabAndRich(CARD_BY_ID.get('median')), false)
  assert.equal(hasLegacyLabAndRich(CARD_BY_ID.get('residual-basics')), false)

  // P1-1 outliers linear IQR = 4.5 (上栅栏 62.5 元)
  const outliers = getRichCard('outliers')
  assert.ok(outliers.coreCase.takeaway.includes('IQR = 4.5 元（上栅栏 62.5 元）'))
  assert.ok(!outliers.coreCase.takeaway.includes('4.75'))

  // P1-2 residual leverage sum = p+1
  const residual = getRichCard('residual')
  const hSym = residual.formula.symbols.find((s) => String(s.sym || s.symbol || s.name || '').includes('h'))
  assert.ok(hSym && hSym.scale.includes('p+1'))

  // P1-3 ~ P1-7 & P2 coreCase 同源校验
  assert.ok(getRichCard('kmeans').coreCase.setup.includes('0.67') && getRichCard('kmeans').coreCase.setup.includes('1.00'))
  assert.ok(getRichCard('dynamic-programming').coreCase.setup.includes('W = 6') && getRichCard('dynamic-programming').coreCase.setup.includes('10'))
  assert.ok(getRichCard('shortest-path').coreCase.setup.includes('S→B→A→T') && getRichCard('shortest-path').coreCase.setup.includes('B→A(−3)'))
  assert.ok(getRichCard('monte-carlo').coreCase.setup.includes('P(R < S)') && getRichCard('monte-carlo').coreCase.setup.includes('2.94%'))
  assert.ok(getRichCard('pca').coreCase.setup.includes('月收入') && getRichCard('pca').coreCase.setup.includes('93.06%'))
  assert.ok(getRichCard('queuing-theory').coreCase.setup.includes('ρ = 0.70') && getRichCard('queuing-theory').coreCase.setup.includes('ρ = 0.92'))
})

test('75 张富卡符号表渲染后不再残留裸 LaTeX 源码', () => {
  const { exports: rcbMod, nodeRequire } = loadBundledModule('web/src/university/RichCardBody.jsx')
  const { RichCardBody } = rcbMod
  const React = nodeRequire('react')
  const { renderToStaticMarkup } = nodeRequire('react-dom/server')
  const offenders = []
  for (const [id, raw] of Object.entries(RICH_CARD_BY_ID)) {
    const html = renderToStaticMarkup(React.createElement(RichCardBody, {
      card: CARD_BY_ID.get(id) || { id, title: id },
      rich: raw,
    }))
    const table = html.match(/<table class="u-rich-symbols-table">([\s\S]*?)<\/table>/)
    if (!table) continue
    const cells = [...table[1].matchAll(/<td class="u-rich-sym-cell">([\s\S]*?)<\/td>/g)]
    for (const cell of cells) {
      const visible = cell[1]
        .replace(/<annotation[\s\S]*?<\/annotation>/g, '')
        .replace(/<[^>]+>/g, '')
      if (/\\mid|\\bar|_\{|\^\{|\\[a-zA-Z]+/.test(visible)) {
        offenders.push(id + ': ' + visible.trim())
      }
    }
  }
  assert.deepEqual(offenders, [])
})

test('formatMathProse 将正文裸数学下标转为 Unicode 且不误伤代码/字段标识符', () => {
  const { exports: rcbMod } = loadBundledModule('web/src/university/RichCardBody.jsx')
  const { formatMathProse } = rcbMod
  assert.equal(formatMathProse('截距 β_0 与残差 ε_i，e_i = y_i - ŷ_i'), '截距 β₀ 与残差 εᵢ，eᵢ = yᵢ - ŷᵢ')
  assert.equal(formatMathProse('x_1 (°C)、x_2 (千平方米)、E_ij ≥ 5'), 'x₁ (°C)、x₂ (千平方米)、Eᵢⱼ ≥ 5')
  assert.equal(formatMathProse('student_id, course_id, max_depth 保持原样'), 'student_id, course_id, max_depth 保持原样')
})
