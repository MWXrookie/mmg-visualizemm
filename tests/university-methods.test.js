import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadAllChunks } from '../server/knowledge.js'
import { briefs } from '../web/src/university/briefs.js'
import {
  cards,
  CARD_STARTER_IDS,
  LAB_CATALOG_IDS,
  INLINE_INTERACTIVE_IDS,
  experiments,
  EXPERIMENT_DEPTHS,
  CARD_BY_ID,
  PROBLEM_TRAITS,
  getCardTrait,
  matchesProblemTrait,
  findConcepts,
  methodThinkingPrompt,
  getCardWorkflow,
} from '../web/src/university/catalog.js'

test('回到题目保留自己的依据，未写判断时不把演示题或答案当成学生的选择', () => {
  for (const card of cards) {
    assert.equal(getCardWorkflow(card).idea, '')
    assert.equal(getCardWorkflow({ ...card, studentNote: ' 先核对样本来源 ' }).idea, '先核对样本来源')
    assert.ok(getCardWorkflow(card).firstStep)
  }
  assert.doesNotMatch(getCardWorkflow('variance').firstStep, /线路|上课/)
  assert.doesNotMatch(getCardWorkflow('genetic-algorithm').firstStep, /64/)
})
import {
  spread,
  correlation,
  regression,
  ztest,
  optimize,
  compare,
  evolve,
  bestPack,
} from '../web/src/university/models.js'

test('大学目录与检索源同步，每条均有可追问的小题和独立答案', () => {
  const rag = readFileSync('docs/07-论文库/知识卡片库-概念速查.md', 'utf8')
  assert.equal(rag.split('### 卡片：').length - 1, cards.length)
  assert.equal(CARD_BY_ID.size, 76)
  assert.equal(Object.keys(experiments).length, 8)
  assert.equal(cards.filter(c=>c.lesson).length, 5)
  assert.deepEqual(findConcepts('中位数'), ['median'])
  assert.deepEqual(findConcepts('模拟退火'), ['simulated-annealing'])
  const questions = new Set()
  for (const c of cards) {
    const question = c.exp?.transfer || c.practice[0]
    assert.ok(question && (c.exp?.answer || c.practice[1]))
    assert.ok(!questions.has(question))
    questions.add(question)
    for (const text of [c.title, c.question, c.cautions, c.when, c.practice?.[1] || c.exp.lab])
      assert.ok(rag.includes(text))
    for (const id of c.exp?.related || []) assert.ok(CARD_BY_ID.has(id))
    if (c.id === 'residual-basics') {
      assert.equal(c.exp.predict, undefined)
      assert.equal(c.chapter, CARD_BY_ID.get('residual').chapter)
      assert.ok(c.exp.related.includes('residual'))
      assert.equal(findConcepts('残差')[0], c.id)
      assert.equal(findConcepts('残差诊断')[0], 'residual')
    } else if (c.exp) assert.ok(c.exp.options[c.exp.correct])
  }
  assert.deepEqual(findConcepts('先看相关性分析，暂不使用线性规划。'), ['correlation'])
  assert.match(methodThinkingPrompt('mfo'), /已归档/)
})
test('实验目录按理解体量分层，沿用五篇探索的学习方式与已有入口', () => {
  assert.deepEqual(CARD_STARTER_IDS, [
    'genetic-algorithm',
    'median',
    'linear-regression',
    'correlation',
    'simulated-annealing',
    'variance',
    'significance',
    'linear-programming',
    'sensitivity',
    'residual-basics',
  ])
  const byDepth = Object.fromEntries(Object.keys(EXPERIMENT_DEPTHS).map((depth) => [depth, 0]))
  for (const card of cards) {
    if (CARD_STARTER_IDS.includes(card.id)) {
      const { depth, approach } = card.learning
      assert.ok(Object.hasOwn(EXPERIMENT_DEPTHS, depth))
      assert.ok(approach)
      assert.match(card.question, /[？?]$/u)
      if (card.lesson) assert.equal(approach, card.lesson[1])
      byDepth[depth]++
    } else {
      assert.equal(card.learning, undefined)
      assert.ok(Number.isInteger(card.chapter) && card.tag)
    }
  }
  assert.equal(cards.filter((card) => !card.learning).length, 66)
  assert.deepEqual(byDepth, { brief: 2, foundation: 3, deep: 5 })
  assert.deepEqual(INLINE_INTERACTIVE_IDS, ['median', 'residual-basics'])
  assert.equal(LAB_CATALOG_IDS.includes('median'), false)
  assert.equal(LAB_CATALOG_IDS.includes('residual-basics'), false)
  assert.equal(LAB_CATALOG_IDS.length, 8)
})
test('检索器保留正文分隔线之间的全部大学条目', () => {
  const chunks = loadAllChunks().filter((c) => c.file === '知识卡片库-概念速查.md')
  assert.deepEqual(
    chunks.map((c) => c.section),
    cards.map((c) => '卡片：' + c.title),
  )
  assert.deepEqual(Object.keys(briefs).sort(), cards.filter(c => !c.learning).map(c => c.id).sort())
  for (const [i, c] of cards.entries()) {
    assert.ok(chunks[i].text.includes(c.question))
    if (!c.learning) {
      assert.notEqual(c.definition, c.when)
      assert.ok(c.example && c.example !== c.practice[1])
      assert.ok(chunks[i].text.includes(c.definition) && chunks[i].text.includes(c.example), c.id)
    }
  }
})
test('实验数据可复算，区分单调与线性、检验与实际差异', () => {
  assert.equal(spread(3).variance, 4)
  assert.equal(correlation(2).r, 0)
  assert.equal(correlation(2).rho, 0)
  assert.equal(correlation(1).rho, 1)
  assert.ok(correlation(1).r < 1)
  const m = regression(5.9, 46.3, false)
  assert.equal(m.min, m.sse)
  assert.equal(m.slope, 5.9)
  assert.ok(Math.abs(ztest(25, 102).p - 0.31731) < 0.00001)
  assert.ok(Math.abs(ztest(100, 102).p - 0.0455) < 0.00001)
})

test('回归修改观测时固定直线的预测不变，残差与平方和随观测改变', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`)
  const before = regression(5.9, 46.3, false)
  const after = regression(5.9, 46.3, true)
  for (let i = 0; i < 5; i++) {
    close(after.predictions[i], before.predictions[i])
    close(after.residuals[i], after.y[i] - after.predictions[i])
  }
  close(after.residuals[4] - before.residuals[4], 15)
  close(after.prediction6, before.prediction6)
  close(after.sse, after.residuals.reduce((sum, r) => sum + r * r, 0))
  assert.ok(after.sse > before.sse)
  assert.equal(before.isOptimal, true)
  assert.equal(after.isOptimal, false)
})

test('回归手调可保持中点预测或得到相同平方和，重新拟合达到最小值', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`)
  const fit = regression(8.9, 40.3, true)
  const pivot = regression(9, 40, true)
  close(pivot.predictions[2], fit.predictions[2])
  assert.equal(pivot.isOptimal, false)
  assert.ok(pivot.sse > fit.sse)
  const above = regression(8.9, 40.4, true)
  const below = regression(8.9, 40.2, true)
  close(above.sse, below.sse)
  assert.equal(above.isOptimal, false)
  assert.equal(below.isOptimal, false)
  assert.equal(fit.isOptimal, true)
  close(fit.sse, fit.min)
  close(fit.prediction6, 8.9 * 6 + 40.3)
})
test('线性规划最优边、灵敏度临界点、遗传算法可行性与精英保留', () => {
  assert.deepEqual(optimize(2), {
    z: 16,
    points: [
      [5, 3],
      [2, 6],
    ],
  })
  assert.equal(optimize(3).z, 21)
  assert.deepEqual(compare(50), [75, 75])
  assert.equal(bestPack, 24)
  for (const seed of [1, 2, 5, 99])
    for (const rate of [0, 12, 50]) {
      const { population, history } = evolve(30, rate, seed)
      assert.ok(population.every((p) => p.weight <= 12 && p.value <= bestPack))
      assert.ok(history.every((v, i) => !i || v >= history[i - 1]))
    }
})

test('按问题特征筛方法确定性覆盖全部 12 章与 76 张大学卡片且互不重叠', () => {
  const seenChapters = new Set()
  let totalMatched = 0
  for (const trait of PROBLEM_TRAITS) {
    assert.ok(trait.id && trait.label && trait.chapters.length > 0)
    for (const ch of trait.chapters) {
      assert.equal(seenChapters.has(ch), false, `chapter ${ch} duplicated`)
      seenChapters.add(ch)
    }
    const matched = cards.filter((c) => matchesProblemTrait(c, trait.id))
    assert.ok(matched.length > 0)
    totalMatched += matched.length
  }
  assert.equal(seenChapters.size, 12)
  assert.equal(totalMatched, 76)
  for (const card of cards) {
    const trait = getCardTrait(card)
    assert.ok(trait, `card ${card.id} missing trait`)
    assert.equal(matchesProblemTrait(card, trait.id), true)
    assert.equal(matchesProblemTrait(card, ''), true)
  }
})
