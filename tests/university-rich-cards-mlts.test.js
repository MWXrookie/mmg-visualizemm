import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'

import { CARD_BY_ID } from '../web/src/university/catalog.js'
import { RICH_CARDS_ML_TS } from '../web/src/university/cards-rich/ml-ts-cards.js'

const EXPECTED_IDS = [
  'linear-regression',
  'residual',
  'ridge',
  'logistic',
  'validation',
  'classification',
  'decision-tree',
  'kmeans',
  'pca',
  'decomposition',
  'smoothing',
  'arima',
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

const UNICODE_MATH_RE = /[Σβλαμσρ̂≥≤≠→∞±×·；，]/

test('RICH_CARDS_ML_TS covers all 12 Ch 5–7 cards and matches catalog ids', () => {
  const actualIds = Object.keys(RICH_CARDS_ML_TS)
  assert.deepEqual(actualIds.sort(), [...EXPECTED_IDS].sort())

  for (const id of EXPECTED_IDS) {
    assert.ok(CARD_BY_ID.has(id), `catalog missing card id: ${id}`)
    assert.equal(RICH_CARDS_ML_TS[id].id, id, `card.id mismatch for ${id}`)
  }
})

test('every ML & TS card satisfies global spec schema, strict KaTeX, conditions, transferPractice, and tone constraints', () => {
  const depths = new Set()
  const angles = new Set()

  for (const id of EXPECTED_IDS) {
    const card = RICH_CARDS_ML_TS[id]

    assert.ok(VALID_DEPTHS.has(card.depth), `${id}: invalid depth ${card.depth}`)
    assert.ok(VALID_ANGLES.has(card.entryAngle), `${id}: invalid entryAngle ${card.entryAngle}`)
    depths.add(card.depth)
    angles.add(card.entryAngle)

    assert.ok(typeof card.origin?.title === 'string' && card.origin.title.trim().length > 0, `${id}: empty origin.title`)
    assert.ok(typeof card.origin?.body === 'string' && card.origin.body.trim().length >= 40, `${id}: origin.body too short`)
    assert.ok(typeof card.origin?.source === 'string' && card.origin.source.trim().length > 0, `${id}: empty origin.source`)

    assert.ok(card.formula && typeof card.formula.expr === 'string' && card.formula.expr.trim().length > 0, `${id}: missing formula.expr`)
    assert.equal(UNICODE_MATH_RE.test(card.formula.expr), false, `${id}: formula.expr contains raw unicode math or Chinese punctuation`)
    assert.doesNotThrow(
      () => katex.renderToString(card.formula.expr, { displayMode: true, throwOnError: true, strict: 'ignore' }),
      `${id}: formula.expr failed KaTeX render`
    )
    assert.ok(typeof card.formula.conditions === 'string' && card.formula.conditions.trim().length >= 15, `${id}: missing formula.conditions`)
    assert.ok(Array.isArray(card.formula.symbols) && card.formula.symbols.length >= 2, `${id}: formula.symbols needs >= 2 items`)
    for (const sym of card.formula.symbols) {
      assert.ok(typeof sym.sym === 'string' && sym.sym.trim().length > 0, `${id}: empty symbol`)
      assert.ok(typeof sym.meaning === 'string' && sym.meaning.trim().length > 0, `${id}: empty symbol meaning`)
      assert.ok(typeof sym.scale === 'string' && sym.scale.trim().length > 0, `${id}: empty symbol scale`)
    }

    assert.ok(Array.isArray(card.boundaries?.useWhen) && card.boundaries.useWhen.length >= 2, `${id}: useWhen needs >= 2 items`)
    assert.ok(Array.isArray(card.boundaries?.avoidWhen) && card.boundaries.avoidWhen.length >= 2, `${id}: avoidWhen needs >= 2 items`)
    assert.ok(Array.isArray(card.boundaries?.compareWith) && card.boundaries.compareWith.length >= 2, `${id}: compareWith needs >= 2 items`)
    for (const cmp of card.boundaries.compareWith) {
      assert.ok(typeof cmp.targetId === 'string' && CARD_BY_ID.has(cmp.targetId), `${id}: invalid compareWith targetId ${cmp.targetId}`)
      assert.ok(typeof cmp.targetName === 'string' && cmp.targetName.trim().length > 0, `${id}: empty targetName`)
      assert.ok(typeof cmp.diff === 'string' && cmp.diff.trim().length >= 10, `${id}: compareWith.diff too short`)
    }

    assert.ok(typeof card.coreCase?.title === 'string' && card.coreCase.title.trim().length > 0, `${id}: empty coreCase.title`)
    assert.ok(VALID_CASE_KINDS.has(card.coreCase?.caseKind), `${id}: invalid coreCase.caseKind`)
    assert.ok(typeof card.coreCase?.setup === 'string' && card.coreCase.setup.trim().length >= 20, `${id}: coreCase.setup too short`)
    assert.ok(typeof card.coreCase?.takeaway === 'string' && card.coreCase.takeaway.trim().length >= 20, `${id}: coreCase.takeaway too short`)

    assert.ok(Array.isArray(card.pitfalls) && card.pitfalls.length >= 2, `${id}: pitfalls needs >= 2 items`)

    if (card.depth !== 'light') {
      assert.ok(card.transferPractice, `${id}: medium/deep card must provide optional transferPractice`)
      assert.equal(card.transferPractice.optional, true, `${id}: transferPractice.optional must be true`)
      assert.equal(card.transferPractice.defaultCollapsed, true, `${id}: transferPractice.defaultCollapsed must be true`)
      assert.ok(VALID_OUTCOME_KINDS.has(card.transferPractice.outcomeKind), `${id}: invalid transferPractice.outcomeKind`)
      assert.ok(typeof card.transferPractice.prompt === 'string' && card.transferPractice.prompt.trim().length >= 20)
      assert.ok(typeof card.transferPractice.reasoning === 'string' && card.transferPractice.reasoning.trim().length >= 30)
    }

    assert.equal(typeof card.hasLab, 'boolean', `${id}: hasLab must be boolean`)
    if (id === 'ridge' || id === 'linear-regression') {
      assert.equal(card.hasLab, true, `${id}: expected hasLab: true`)
    } else {
      assert.equal(card.hasLab, false, `${id}: expected hasLab: false`)
    }

    const fullText = JSON.stringify(card)
    for (const phrase of FORBIDDEN_PHRASES) {
      assert.equal(fullText.includes(phrase), false, `${id}: contains forbidden phrase "${phrase}"`)
    }
  }

  assert.ok(depths.has('light') && depths.has('medium') && depths.has('deep'), 'must cover light, medium, deep')
  assert.ok(angles.size >= 4, 'must use diverse entryAngle choices (>= 4)')
})

test('ridge card aligns strictly with Lab B 2-feature collinearity preset (rho=0.85, lambda=1.5)', () => {
  const card = RICH_CARDS_ML_TS.ridge
  const combined = `${card.coreCase.title} ${card.coreCase.setup} ${card.coreCase.takeaway}`
  assert.match(combined, /0.85/)
  assert.match(combined, /1.5/)
  assert.match(combined, /2.2/)
  assert.match(combined, /3.67/)
  assert.match(combined, /1.87/)
  assert.match(combined, /2.73/)
})
