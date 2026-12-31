import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'

import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARDS_OPT_SIM } from '../web/src/university/cards-rich/opt-sim-cards.js'

const EXPECTED_IDS = [
  'ahp',
  'topsis',
  'entropy-weight',
  'integer-programming',
  'convex',
  'shortest-path',
  'dynamic-programming',
  'dimension',
  'differential-equation',
  'markov-chain',
  'monte-carlo',
  'queuing-theory',
]

const VALID_DEPTHS = new Set(['light', 'medium', 'deep'])
const VALID_ANGLES = new Set(['history', 'nature', 'problem', 'counterexample', 'definition'])
const VALID_CASE_KINDS = new Set(['teaching-example', 'teaching-simulation'])
const VALID_OUTCOME_KINDS = new Set(['failure', 'unchanged', 'worse', 'infeasible', 'undefined', 'tradeoff'])

const FORBIDDEN_PHRASES = [
  '你真聪明',
  '是不是很神奇',
  '神奇的是',
  '猜一猜',
  '太棒了',
  '很简单',
  '显而易见',
  '轻而易举',
  '你已经',
  '我们刚才',
  '恭喜你',
  '总而言之',
  '综上所述',
  '不难发现',
  '众所周知',
]

const UNICODE_MATH_RE = /[Σβλαμσρ̂≥≤≠→∞±×·]/

test('RICH_CARDS_OPT_SIM covers exact 12 Ch 8–11 cards and excludes simulated-annealing', () => {
  const keys = Object.keys(RICH_CARDS_OPT_SIM)
  assert.deepEqual(keys.sort(), [...EXPECTED_IDS].sort())
  assert.equal(Object.prototype.hasOwnProperty.call(RICH_CARDS_OPT_SIM, 'simulated-annealing'), false)

  for (const id of EXPECTED_IDS) {
    assert.ok(CARD_BY_ID.has(id), `catalog missing card id: ${id}`)
    assert.equal(RICH_CARDS_OPT_SIM[id].id, id)
  }
})

test('every opt-sim rich card satisfies global spec schema, KaTeX, conditions, transferPractice, and tone constraints', () => {
  const depths = new Set()
  const angles = new Set()

  for (const id of EXPECTED_IDS) {
    const card = RICH_CARDS_OPT_SIM[id]

    assert.ok(VALID_DEPTHS.has(card.depth), `${id}: invalid depth ${card.depth}`)
    assert.ok(VALID_ANGLES.has(card.entryAngle), `${id}: invalid entryAngle ${card.entryAngle}`)
    depths.add(card.depth)
    angles.add(card.entryAngle)

    assert.ok(typeof card.origin?.title === 'string' && card.origin.title.trim().length > 0)
    assert.ok(typeof card.origin?.body === 'string' && card.origin.body.trim().length >= 40)
    assert.ok(typeof card.origin?.source === 'string' && card.origin.source.trim().length > 0)

    assert.ok(card.formula && typeof card.formula.expr === 'string' && card.formula.expr.trim().length > 0)
    assert.equal(UNICODE_MATH_RE.test(card.formula.expr), false, `${id}: formula.expr contains raw unicode math`)
    assert.doesNotThrow(
      () => katex.renderToString(card.formula.expr, { displayMode: true, throwOnError: true, strict: 'ignore' }),
      `${id}: formula.expr failed KaTeX render`
    )
    assert.ok(typeof card.formula.conditions === 'string' && card.formula.conditions.trim().length >= 15, `${id}: missing formula.conditions`)
    assert.ok(Array.isArray(card.formula.symbols) && card.formula.symbols.length >= 2)
    for (const sym of card.formula.symbols) {
      assert.ok(typeof sym.sym === 'string' && sym.sym.trim().length > 0)
      assert.ok(typeof sym.meaning === 'string' && sym.meaning.trim().length > 0)
      assert.ok(typeof sym.scale === 'string' && sym.scale.trim().length > 0)
    }

    assert.ok(Array.isArray(card.boundaries?.useWhen) && card.boundaries.useWhen.length >= 2)
    assert.ok(Array.isArray(card.boundaries?.avoidWhen) && card.boundaries.avoidWhen.length >= 2)
    assert.ok(Array.isArray(card.boundaries?.compareWith) && card.boundaries.compareWith.length >= 2)
    for (const cmp of card.boundaries.compareWith) {
      assert.ok(typeof cmp.diff === 'string' && cmp.diff.trim().length > 0)
      if (cmp.targetId !== null) {
        assert.notEqual(cmp.targetId, 'simulated-annealing', `compareWith should not depend on simulated-annealing (${id})`)
        assert.ok(CARD_BY_ID.has(cmp.targetId), `compareWith targetId ${cmp.targetId} on ${id} must exist in CARD_BY_ID`)
      }
    }

    assert.ok(typeof card.coreCase?.title === 'string' && card.coreCase.title.trim().length > 0)
    assert.ok(VALID_CASE_KINDS.has(card.coreCase?.caseKind), `${id}: invalid coreCase.caseKind`)
    assert.ok(typeof card.coreCase?.setup === 'string' && card.coreCase.setup.trim().length >= 30)
    assert.ok(typeof card.coreCase?.takeaway === 'string' && card.coreCase.takeaway.trim().length >= 20)

    assert.ok(Array.isArray(card.pitfalls) && card.pitfalls.length >= 2)

    if (card.depth !== 'light') {
      assert.ok(card.transferPractice, `${id}: medium/deep card must provide optional transferPractice`)
      assert.equal(card.transferPractice.optional, true, `${id}: transferPractice.optional must be true`)
      assert.equal(card.transferPractice.defaultCollapsed, true, `${id}: transferPractice.defaultCollapsed must be true`)
      assert.ok(VALID_OUTCOME_KINDS.has(card.transferPractice.outcomeKind), `${id}: invalid transferPractice.outcomeKind`)
      assert.ok(typeof card.transferPractice.prompt === 'string' && card.transferPractice.prompt.trim().length >= 20)
      assert.ok(typeof card.transferPractice.reasoning === 'string' && card.transferPractice.reasoning.trim().length >= 30)
    }

    assert.equal(typeof card.hasLab, 'boolean')
    if (id === 'markov-chain') {
      assert.equal(card.hasLab, true, 'markov-chain must have hasLab: true')
    } else {
      assert.equal(card.hasLab, false, `${id} must have hasLab: false`)
    }

    const serialized = JSON.stringify(card)
    for (const phrase of FORBIDDEN_PHRASES) {
      assert.equal(serialized.includes(phrase), false, `forbidden phrase ${phrase} found in ${id}`)
    }
  }

  assert.ok(depths.has('light') && depths.has('medium') && depths.has('deep'))
  assert.ok(angles.size >= 4)
})

test('markov-chain coreCase aligns strictly with Lab C ergodic-steady vs absorbing-churn preset', () => {
  const mk = RICH_CARDS_OPT_SIM['markov-chain']
  const text = `${mk.coreCase.title} ${mk.coreCase.setup} ${mk.coreCase.takeaway}`
  assert.match(text, /高活跃/)
  assert.match(text, /低活跃/)
  assert.match(text, /流失/)
  assert.match(text, /吸收态/)
  assert.match(text, /遍历态/)
  assert.match(text, /0.72/)
  assert.match(text, /40.9%/)
  assert.match(text, /30.6%/)
  assert.match(text, /28.5%/)
})
