import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cards,
  CARD_BY_ID,
  CARD_STARTER_IDS,
  LAB_CATALOG_IDS,
  INLINE_INTERACTIVE_IDS,
  CARD_ID_ALIASES,
  resolveCardId,
  isInlineInteractiveCard,
  parseCardDeepLink,
  getCardWorkflow,
  methodThinkingPrompt,
  findConcepts,
} from '../web/src/university/catalog.js'
import { loadFavorites, saveFavorites } from '../web/src/store.js'
import { localTutor } from '../web/src/lib/moLocalTutor.js'
import { localResult } from '../web/src/lib/moConversation.js'
import { lessons } from '../web/src/university/mo-lab-lesson.js'
import { labTools, labReading } from '../web/src/lib/moLabTools.js'
import { experimentCommand } from '../web/src/lib/moExperiment.js'

test('median 与 residual-basics 已移出独立实验室目录并标记为知识卡内嵌微交互', () => {
  assert.deepEqual(INLINE_INTERACTIVE_IDS, ['median', 'residual-basics'])
  assert.equal(LAB_CATALOG_IDS.includes('median'), false)
  assert.equal(LAB_CATALOG_IDS.includes('residual-basics'), false)
  assert.equal(LAB_CATALOG_IDS.length, CARD_STARTER_IDS.length - 2)
  assert.equal(LAB_CATALOG_IDS.length, 8)
  for (const id of LAB_CATALOG_IDS) {
    const card = CARD_BY_ID.get(id)
    assert.ok(card, `lab card ${id} missing`)
    assert.notEqual(card.learning?.depth, 'brief', `brief card ${id} leaked into LAB_CATALOG_IDS`)
    assert.equal(card.inlineInteractive, false)
  }
  for (const id of INLINE_INTERACTIVE_IDS) {
    const card = CARD_BY_ID.get(id)
    assert.ok(card, `inline card ${id} missing from CARD_BY_ID`)
    assert.equal(card.inlineInteractive, true)
    assert.equal(isInlineInteractiveCard(id), true)
  }
})

test('保留独立 ID、双向关联与原生微交互元数据', () => {
  const median = CARD_BY_ID.get('median')
  const residualBasics = CARD_BY_ID.get('residual-basics')
  const residual = CARD_BY_ID.get('residual')
  assert.ok(median && residualBasics && residual)
  assert.ok(median.inlineExp?.formula && median.inlineExp?.symbols && median.inlineExp?.lab)
  assert.ok(median.inlineExp.related.includes('quantile'))
  assert.equal(residualBasics.chapter, residual.chapter)
  assert.ok(residualBasics.exp.related.includes('residual'))
  // residual 同章关联应能回链到 residual-basics
  const sameChapterForResidual = cards
    .filter((c) => c.chapter === residual.chapter && c.id !== residual.id)
    .sort((a, b) => Number(!!b.exp) - Number(!!a.exp))
    .slice(0, 3)
    .map((c) => c.id)
  assert.ok(sameChapterForResidual.includes('residual-basics'))
})

test('CARD_ID_ALIASES / resolveCardId 与旧收藏、工作台 methodCardId 引用零断链', () => {
  assert.equal(typeof CARD_ID_ALIASES, 'object')
  assert.equal(resolveCardId('median'), 'median')
  assert.equal(resolveCardId(' residual-basics '), 'residual-basics')
  assert.equal(resolveCardId(''), '')
  assert.equal(resolveCardId(null), '')

  // 模拟旧本地收藏（localStorage）
  const prevStorage = globalThis.localStorage
  const bag = new Map()
  globalThis.localStorage = {
    getItem: (k) => (bag.has(k) ? bag.get(k) : null),
    setItem: (k, v) => bag.set(k, String(v)),
    removeItem: (k) => bag.delete(k),
  }
  try {
    saveFavorites(['median', 'residual-basics', 'linear-regression', 'median'])
    const loaded = loadFavorites()
    assert.deepEqual(loaded, ['median', 'residual-basics', 'linear-regression'])
    const archived = loaded.filter((id) => !CARD_BY_ID.has(resolveCardId(id)))
    assert.deepEqual(archived, [])
  } finally {
    globalThis.localStorage = prevStorage
  }

  // 模拟旧工作台拆解节点 methodCardId
  for (const methodCardId of ['median', 'residual-basics']) {
    const resolved = resolveCardId(methodCardId)
    const card = CARD_BY_ID.get(resolved)
    assert.ok(card)
    const workflow = getCardWorkflow(methodCardId)
    assert.ok(workflow && workflow.signal && workflow.method)
    const prompt = methodThinkingPrompt(methodCardId)
    assert.ok(prompt && !prompt.includes('已归档'))
  }
})

test('旧实验室深链自动重定向至知识卡片阅读器，不出现 404 或卡片未找到', () => {
  const medFromLab = parseCardDeepLink('#/university/experiments?cardId=median')
  assert.deepEqual(medFromLab, {
    view: 'university',
    cardId: 'median',
    redirectedFromLab: true,
  })
  const resFromLab = parseCardDeepLink('#/university/experiments?cardId=residual-basics')
  assert.deepEqual(resFromLab, {
    view: 'university',
    cardId: 'residual-basics',
    redirectedFromLab: true,
  })
  const medDirect = parseCardDeepLink('#/university?cardId=median')
  assert.deepEqual(medDirect, {
    view: 'university',
    cardId: 'median',
    redirectedFromLab: false,
  })
  const labDirect = parseCardDeepLink('#/university/experiments?cardId=variance')
  assert.deepEqual(labDirect, {
    view: 'university/experiments',
    cardId: 'variance',
    redirectedFromLab: false,
  })
  assert.equal(parseCardDeepLink('#/university/experiments?cardId=nonexistent'), null)
  assert.equal(parseCardDeepLink('#/university'), null)
})

test('小墨教学工具链对 median 与 residual-basics 零报错且保持精准命中', () => {
  assert.deepEqual(findConcepts('中位数'), ['median'])
  assert.equal(findConcepts('残差')[0], 'residual-basics')
  assert.equal(findConcepts('残差诊断')[0], 'residual')

  const medReply = localTutor({ question: '什么是中位数？' })
  assert.deepEqual(medReply.ids, ['median'])
  const resReply = localTutor({ question: '什么是残差？' })
  assert.deepEqual(resReply.ids, ['residual-basics'])

  const conv = localResult('查一下残差', null, true)
  assert.ok(conv.ids.includes('residual-basics'))

  assert.ok(lessons['residual-basics'])
  assert.ok(labTools['residual-basics'])
  const parsed = experimentCommand('把实际成绩调到六十四分', 'residual-basics')
  assert.deepEqual(parsed?.patch, { actual: 64 })
  const reading = labReading('residual-basics', { actual: 64 })
  assert.match(reading, /-6|−6/)
})
