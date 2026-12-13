import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadAllChunks } from '../server/knowledge.js'
import {
  cards,
  experiments,
  CARD_BY_ID,
  findConcepts,
  methodThinkingPrompt,
} from '../web/src/university/catalog.js'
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
  assert.equal(CARD_BY_ID.size, 75)
  assert.equal(Object.keys(experiments).length, 7)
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
    if (c.exp) assert.ok(c.exp.options[c.exp.correct])
  }
  assert.deepEqual(findConcepts('先看相关性分析，暂不使用线性规划。'), ['correlation'])
  assert.match(methodThinkingPrompt('mfo'), /已归档/)
})
test('检索器保留正文分隔线之间的全部大学条目', () => {
  const chunks = loadAllChunks().filter((c) => c.file === '知识卡片库-概念速查.md')
  assert.deepEqual(
    chunks.map((c) => c.section),
    cards.map((c) => '卡片：' + c.title),
  )
  for (const [i, c] of cards.entries()) assert.ok(chunks[i].text.includes(c.question))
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
