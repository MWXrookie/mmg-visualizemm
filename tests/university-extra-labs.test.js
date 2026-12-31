import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARD_BY_ID, getRichCard, registerRichCards } from '../web/src/university/cards-rich/index.js'
import {
  BAYES_PRESETS,
  computeBayesUpdate,
  computeBayesSequence,
  computeBayesEvidenceTimeline,
  computePriorSampleTradeoff,
  computeNaturalFrequencies,
  REG_PRESETS,
  computeRegularizationPoint,
  computeRegularizationPath,
  computeContourEllipse,
  MARKOV_PRESETS,
  createSeededRng,
  normalizeRow,
  normalizeMatrix,
  updateRowTransition,
  stepDistribution,
  simulateMarkov,
  simulateMarkovTrajectories,
  computeSteadyState,
} from '../web/src/university/extraLabsMath.js'

test('富内容注册表已挂载 75 张非 Codex 卡片且支持按 ID 注册与读取，不破坏 76 张现有卡片', () => {
  assert.equal(CARD_BY_ID.size, 76)
  assert.equal(Object.keys(RICH_CARD_BY_ID).length, 75)
  assert.equal(getRichCard('simulated-annealing'), null)
  assert.ok(getRichCard('bayesian'))
  assert.ok(CARD_BY_ID.has('bayesian'))
  assert.ok(CARD_BY_ID.has('ridge'))
  assert.ok(CARD_BY_ID.has('markov-chain'))

  registerRichCards({
    '__test-card__': { origin: { summary: '测试来源' }, formula: 'a+b=c' },
  })
  assert.equal(getRichCard('__test-card__').formula, 'a+b=c')
  delete RICH_CARD_BY_ID['__test-card__']
  assert.equal(getRichCard('__test-card__'), null)
})

test('Lab A 贝叶斯序贯更新：1% 基准率初筛、逐批证据流与先验×样本量权衡精确可复算', () => {
  const upd = computeBayesUpdate(0.01, 0.95, 0.05)
  assert.ok(Math.abs(upd.posteriorPos - 0.0095 / 0.059) < 1e-9)
  assert.ok(Math.abs(upd.lrPos - 19) < 1e-9)

  const seq = computeBayesSequence(0.01, 0.95, 0.05, 3)
  assert.equal(seq.positiveChain.length, 4)
  assert.ok(seq.positiveChain[1].posterior > 0.16 && seq.positiveChain[1].posterior < 0.162)
  assert.ok(seq.positiveChain[2].posterior > 0.78 && seq.positiveChain[2].posterior < 0.79)
  assert.ok(seq.positiveChain[3].posterior > 0.98 && seq.positiveChain[3].posterior < 0.99)
  assert.ok(seq.afterPosThenNeg < seq.positiveChain[1].posterior)
  assert.ok(seq.afterPosThenNeg < 0.02)

  // 逐批证据流（支持 + / - 混合）
  const timelineRes = computeBayesEvidenceTimeline(0.01, 0.95, 0.05, ['+', '-', '+'])
  assert.equal(timelineRes.timeline.length, 4)
  assert.ok(timelineRes.timeline[1].delta > 0)
  assert.ok(timelineRes.timeline[2].delta < 0)
  assert.ok(Math.abs(timelineRes.timeline[2].posterior - seq.afterPosThenNeg) < 1e-9)

  // 先验 × 样本量权衡：大样本下两先验分歧应显著小于小样本
  const tradeoff = computePriorSampleTradeoff(0.01, 0.85, 0.2, 8, 120, 12)
  assert.ok(tradeoff.small.gap > 0.35)
  assert.ok(tradeoff.large.gap < tradeoff.small.gap / 4)
  assert.ok(tradeoff.small.a.priorWeight > 0.5)
  assert.ok(tradeoff.large.a.dataWeight > 0.85)

  const freq = computeNaturalFrequencies(0.01, 0.95, 0.05, 1000)
  assert.equal(freq.counts.tp + freq.counts.fn + freq.counts.fp + freq.counts.tn, 1000)
  assert.ok(Math.abs(freq.ppv - upd.posteriorPos) < 1e-9)
  assert.equal(BAYES_PRESETS.length, 5)
})

test('Lab B 正则化路径：共线性异号翻转、病态爆炸反例、L1 稀疏截断与 L2 连续收缩', () => {
  const olsHigh = computeRegularizationPoint(0, 0.85)
  assert.ok(olsHigh.ols[1] < 0)
  assert.ok(Math.abs(olsHigh.l2[0] - olsHigh.ols[0]) < 1e-9)
  assert.ok(Math.abs(olsHigh.l1[0] - olsHigh.ols[0]) < 1e-9)

  // 病态共线性 + 高噪声反例
  const ill = computeRegularizationPoint(0, 0.95, 2.0)
  assert.ok(Math.abs(ill.conditionNumber - 39) < 1e-6)
  assert.equal(ill.olsExploded, true)
  const illRidge = computeRegularizationPoint(1.5, 0.95, 2.0)
  assert.ok(illRidge.mseL2.val < ill.mseOls.val)
  assert.ok(illRidge.biasSqL2 > 0)

  const mid = computeRegularizationPoint(1.5, 0.85)
  assert.ok(mid.l2Norm < Math.hypot(olsHigh.ols[0], olsHigh.ols[1]))
  assert.notEqual(mid.l2[0], 0)
  assert.notEqual(mid.l2[1], 0)
  assert.ok(mid.mseL2.val < olsHigh.mseOls.val)

  const strong = computeRegularizationPoint(4.5, 0.8)
  assert.ok(strong.l1ZeroCount >= 1)
  assert.notEqual(strong.l2[0], 0)
  assert.notEqual(strong.l2[1], 0)

  const path = computeRegularizationPath(0.85, 10, 50)
  assert.equal(path.points.length, 51)
  for (let i = 1; i < path.points.length; i++) {
    assert.ok(path.points[i].mseL2.train + 1e-9 >= path.points[i - 1].mseL2.train)
  }
  const ellipse = computeContourEllipse(olsHigh.ols, 0.85, 1.0, 36)
  assert.equal(ellipse.length, 37)
  assert.equal(REG_PRESETS.length, 5)
})

test('Lab C 马尔可夫链：可复现随机轨迹、行随机守恒、唯一稳态、吸收态与周期振荡未收敛', () => {
  // 同种子精确复现
  const r1 = createSeededRng(2026)
  const r2 = createSeededRng(2026)
  assert.equal(r1(), r2())
  assert.equal(r1(), r2())

  const edited = updateRowTransition([0.7, 0.2, 0.1], 0, 0.4)
  assert.ok(Math.abs(edited[0] + edited[1] + edited[2] - 1) < 1e-12)
  assert.ok(Math.abs(edited[0] - 0.4) < 1e-12)

  const ergodic = normalizeMatrix(MARKOV_PRESETS[0].matrix)
  for (const row of ergodic) {
    assert.ok(Math.abs(row[0] + row[1] + row[2] - 1) < 1e-12)
  }
  const hist = simulateMarkov([1, 0, 0], ergodic, 25)
  assert.equal(hist.length, 26)
  for (const pi of hist) {
    assert.ok(Math.abs(pi[0] + pi[1] + pi[2] - 1) < 1e-12)
  }

  // 多组随机轨迹可复现且经验频率和为 1
  const simA = simulateMarkovTrajectories([1, 0, 0], ergodic, 25, 30, 2026)
  const simB = simulateMarkovTrajectories([1, 0, 0], ergodic, 25, 30, 2026)
  assert.deepEqual(simA.samplePaths[0], simB.samplePaths[0])
  assert.equal(simA.empiricalHistory.length, 26)
  for (const emp of simA.empiricalHistory) {
    assert.ok(Math.abs(emp[0] + emp[1] + emp[2] - 1) < 1e-12)
  }
  assert.ok(simA.l1GapToSteady[25] < 0.05)

  const steady = computeSteadyState(ergodic)
  assert.equal(steady.converged, true)
  assert.equal(steady.isInitialIndependent, true)
  assert.equal(steady.absorbingStates.length, 0)
  const nextPi = stepDistribution(steady.steadyState, ergodic)
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(nextPi[i] - steady.steadyState[i]) < 1e-5)
  }

  // 吸收态预设
  const absorbing = normalizeMatrix(MARKOV_PRESETS[1].matrix)
  const absSteady = computeSteadyState(absorbing)
  assert.deepEqual(absSteady.absorbingStates, [2])
  assert.ok(absSteady.steadyState[2] > 0.999)

  // 周期振荡反例（不收敛）
  const periodic = normalizeMatrix(MARKOV_PRESETS[3].matrix)
  const perSim = simulateMarkovTrajectories([1, 0, 0], periodic, 25, 20, 2026)
  assert.equal(perSim.steady.converged, false)
  assert.equal(perSim.l1GapToSteady[25], null)
  assert.deepEqual(normalizeRow([0, 0, 0]), [1, 0, 0])
})

test('总纲红线：新增富内容阅读器与 3 个实验室零禁用语且未触碰模拟退火', () => {
  const forbidden = [/猜一猜/, /你真聪明/, /是不是很神奇/, /真棒/, /太棒了/, /必须选/, /一定要用/]
  const files = [
    'web/src/university/RichCardBody.jsx',
    'web/src/university/ExtraUniversityLabs.jsx',
    'web/src/university/extraLabsMath.js',
  ]
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    for (const pat of forbidden) {
      assert.doesNotMatch(src, pat, file + ' 出现禁用语 ' + pat)
    }
    assert.doesNotMatch(src, /simulated-annealing/, file + ' 不得触碰 simulated-annealing')
  }
})

test('RichCardBody.normalizeRichCard 无损兼容第一批与第二批字段并完整渲染', async () => {
  const { build } = await import('esbuild')
  const { createRequire } = await import('node:module')
  const { resolve } = await import('node:path')
  const bundled = await build({
    entryPoints: [resolve('web/src/university/RichCardBody.jsx')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    external: ['react', 'react/*', 'react-dom', 'react-dom/*', 'katex'],
    write: false,
  })
  const nodeRequire = createRequire(resolve('package.json'))
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', bundled.outputFiles[0].text)(nodeRequire, mod, mod.exports)
  const { normalizeRichCard, RichCardBody } = mod.exports
  const React = nodeRequire('react')
  const { renderToStaticMarkup } = nodeRequire('react-dom/server')

  const batch1 = {
    id: 'bayesian',
    depth: 'deep',
    hasLab: true,
    origin: { title: '贝叶斯问题的来源', body: '首批来源正文', source: '首批出处' },
    formula: {
      expr: 'P(A|B)=P(B|A)P(A)/P(B)',
      symbols: [{ sym: 'P(A)', meaning: '首批先验概率', scale: '0 到 1 的无量纲概率' }],
      conditions: '首批前提：P(B) 大于零',
    },
    coreCase: { title: '首批案例', setup: '首批案例情境', takeaway: '首批案例观察', caseKind: 'teaching-simulation' },
    boundaries: {
      useWhen: ['首批适用条件'],
      avoidWhen: ['首批不适用条件'],
      compareWith: [{ targetId: 'ridge', targetName: '首批对照方法', diff: '首批对照差异' }],
    },
    pitfalls: ['首批误区'],
    transferPractice: {
      optional: true,
      defaultCollapsed: true,
      outcomeKind: 'undefined',
      prompt: '首批换情境问题',
      reasoning: '首批换情境推理',
    },
  }

  const batch2 = {
    id: 'ridge',
    judgmentGoal: '第二批判断要点',
    origin: { angle: '现实痛点', title: '第二批来源标题', summary: '第二批来源正文', source: '第二批出处' },
    formula: 'y = Xb + e',
    symbols: [{ sym: 'λ', latex: 'x', meaning: '第二批惩罚系数', scale: '非负参数' }],
    premises: ['第二批前提甲'],
    assumptions: ['第二批前提乙'],
    coreCase: { title: '第二批案例', scenario: '第二批案例情境', slice: '第二批案例切片', takeaway: '第二批案例观察', caseKind: 'teaching-example' },
    boundaries: {
      useWhen: ['第二批适用条件'],
      avoidWhen: ['第二批不适用条件'],
      compareWith: [{ id: 'bayesian', title: '第二批对照方法', diff: '第二批对照差异' }],
    },
    pitfalls: [{ title: '第二批误区', detail: '第二批误区说明' }],
    transferPractice: {
      skippable: true,
      scenario: '第二批换情境背景',
      question: '第二批换情境问题',
      reasoningCollapsedByDefault: true,
      reasoning: '第二批换情境推理',
      failureCase: '第二批失败情形',
    },
  }

  const before1 = structuredClone(batch1)
  const before2 = structuredClone(batch2)
  const n1 = normalizeRichCard(batch1)
  const n2 = normalizeRichCard(batch2)

  assert.deepEqual(batch1, before1)
  assert.deepEqual(batch2, before2)
  assert.equal(normalizeRichCard(null), null)
  assert.deepEqual(normalizeRichCard(n1), n1)
  assert.deepEqual(normalizeRichCard(n2), n2)

  assert.equal(n1.id, batch1.id)
  assert.equal(n1.depth, batch1.depth)
  assert.equal(n1.hasLab, true)
  assert.equal(n1.origin.title, batch1.origin.title)
  assert.equal(n1.origin.summary, batch1.origin.body)
  assert.equal(n1.origin.source, batch1.origin.source)
  assert.equal(n1.formula, batch1.formula.expr)
  assert.deepEqual(n1.symbols, batch1.formula.symbols)
  assert.deepEqual(n1.premises, [batch1.formula.conditions])
  assert.equal(n1.coreCase.scenario, batch1.coreCase.setup)
  assert.equal(n1.coreCase.title, batch1.coreCase.title)
  assert.equal(n1.coreCase.takeaway, batch1.coreCase.takeaway)
  assert.equal(n1.coreCase.caseKind, 'teaching-simulation')
  assert.deepEqual(n1.boundaries.useWhen, batch1.boundaries.useWhen)
  assert.deepEqual(n1.boundaries.avoidWhen, batch1.boundaries.avoidWhen)
  assert.equal(n1.boundaries.compareWith[0].id, 'ridge')
  assert.equal(n1.boundaries.compareWith[0].title, '首批对照方法')
  assert.equal(n1.boundaries.compareWith[0].diff, '首批对照差异')
  assert.deepEqual(n1.pitfalls, batch1.pitfalls)
  for (const [key, value] of Object.entries(batch1.transferPractice)) {
    assert.equal(n1.transferPractice[key], value)
  }

  assert.deepEqual(n2.origin, batch2.origin)
  assert.equal(n2.formula, batch2.formula)
  assert.deepEqual(n2.symbols, batch2.symbols)
  assert.deepEqual(n2.premises, [...batch2.premises, ...batch2.assumptions])
  assert.deepEqual(n2.coreCase, batch2.coreCase)
  assert.deepEqual(n2.boundaries, batch2.boundaries)
  assert.deepEqual(n2.pitfalls, batch2.pitfalls)
  assert.equal(n2.judgmentGoal, batch2.judgmentGoal)
  for (const [key, value] of Object.entries(batch2.transferPractice)) {
    assert.equal(n2.transferPractice[key], value)
  }
  assert.equal(n2.transferPractice.prompt, batch2.transferPractice.question)

  const legacy = normalizeRichCard({ practice: { prompt: '旧字段问题', reasoning: '旧字段推理' } })
  assert.equal(legacy.transferPractice.prompt, '旧字段问题')
  assert.equal(legacy.transferPractice.reasoning, '旧字段推理')
  assert.equal(normalizeRichCard({ formula: null, coreCase: { setup: '无公式卡案例' } }).formula, '')

  const render = (rich) => renderToStaticMarkup(React.createElement(RichCardBody, {
    card: CARD_BY_ID.get(rich.id),
    rich,
    visit: () => {},
    practice: ['目录中的备用问题', '目录中的备用推理'],
  }))
  const h1 = render(batch1)
  const h2 = render(batch2)
  const expected1 = ['贝叶斯问题的来源', '首批来源正文', '首批出处', '首批先验概率', '0 到 1 的无量纲概率', '首批前提：P(B) 大于零', '首批案例情境', '首批案例观察', '教学模拟', '首批对照方法', '首批对照差异', '首批误区', '首批换情境问题', '首批换情境推理']
  const expected2 = ['第二批来源标题', '第二批来源正文', '第二批出处', '第二批惩罚系数', '非负参数', '第二批前提甲', '第二批前提乙', '第二批案例情境', '第二批案例切片', '第二批案例观察', '教学示例', '第二批对照方法', '第二批对照差异', '第二批误区说明', '第二批判断要点', '第二批换情境背景', '第二批换情境问题', '第二批换情境推理', '第二批失败情形']
  for (const [html, expected] of [[h1, expected1], [h2, expected2]]) {
    for (const value of expected) assert.ok(html.includes(value), '渲染缺少：' + value)
    assert.ok(html.includes('class="katex"'))
    const formulaStart = html.indexOf('id="rich-formula"')
    const formulaSection = html.slice(formulaStart, html.indexOf('</section>', formulaStart))
    assert.ok(formulaSection.includes('u-rich-premises'))
    assert.ok(!formulaSection.includes('<details'))
    assert.ok(formulaSection.indexOf('u-rich-equation') < formulaSection.indexOf('u-rich-premises'))
    assert.ok(formulaSection.indexOf('u-rich-premises') < formulaSection.indexOf('u-rich-symbols-table'))
    assert.ok(html.includes('换情境练习（可跳过）'))
    const practiceStart = html.indexOf('id="rich-practice"')
    const practiceSection = html.slice(practiceStart, html.indexOf('</section>', practiceStart))
    assert.ok(practiceSection.includes('<details class="u-rich-practice-details">'))
    assert.ok(!new RegExp('<(input|textarea|select|form)[\\s>]').test(practiceSection))
    assert.ok(!practiceSection.includes('目录中的备用问题'))
  }
})
