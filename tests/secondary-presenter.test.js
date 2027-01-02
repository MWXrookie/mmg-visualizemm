import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SECONDARY_CASES } from '../web/src/secondary/workbench/cases.js'
import { emptyDraft } from '../web/src/secondary/workbench/draft.js'
import {
  BLANK_PLACEHOLDER,
  buildAcademicReportModel,
  buildPresentationDeck,
  formatPresenterValue,
  summarizeCaseReadings,
} from '../web/src/secondary/workbench/presenterData.js'

const FORBIDDEN_PHRASE = '\u731c\u4e00\u731c'

test('all 6 classroom cases assemble 5 deterministic slides with safe blank-field placeholders', () => {
  assert.equal(SECONDARY_CASES.length, 6)
  for (const caseData of SECONDARY_CASES) {
    const draft = emptyDraft(caseData)
    const deck = buildPresentationDeck(caseData, draft)
    assert.equal(deck.slides.length, 5, `${caseData.id} should produce 5 slides`)
    assert.deepEqual(
      deck.slides.map((s) => s.id),
      ['cover', 'assumptions', 'model', 'chart', 'conclusion']
    )

    const [s1, s2, s3, s4, s5] = deck.slides
    assert.equal(s1.studentProblem, BLANK_PLACEHOLDER)
    assert.equal(s1.studentProblemFilled, false)
    assert.equal(s2.assumptions, BLANK_PLACEHOLDER)
    assert.equal(s3.modelText, BLANK_PLACEHOLDER)
    assert.equal(s3.params.length, caseData.controls.length)
    assert.ok(s4.readings.headline.length > 0)
    assert.equal(s4.readings.metrics.length, 3)
    assert.ok(s4.readings.table.headers.length >= 3)
    assert.ok(s4.readings.table.rows.length > 0)
    assert.equal(s5.conclusion, BLANK_PLACEHOLDER)
    assert.equal(s5.completion.filledCount, 0)
    assert.equal(s5.completion.totalCount, 5)

    // Determinism check
    const readings2 = summarizeCaseReadings(caseData, draft.params)
    assert.deepEqual(s4.readings, readings2)

    // No forbidden phrase in assembled JSON
    assert.equal(JSON.stringify(deck).includes(FORBIDDEN_PHRASE), false)
  }
})

test('filled student draft & optional metadata flow cleanly into slides and academic report model', () => {
  const cooling = SECONDARY_CASES.find((c) => c.id === 'senior-cooling')
  assert.ok(cooling)
  const draft = {
    ...emptyDraft(cooling),
    problem: '比较牛顿冷却模型与线性降温模型在 45 分钟敞口杯测温上的贴合度',
    known: cooling.facts.slice(0, 2).map((f) => f.id),
    variables: cooling.variables.slice(0, 3).map((v) => v.id),
    assumptions: '教室室温保持 24 °C，散热系数 k 近似恒定。',
    model: 'T(t) = 24 + (90 - 24) * exp(-k * t)',
    modelReason: '温差越大降温越快，指数衰减符合热传导规律。',
    evidence: '留作检验的 35 与 45 分钟两点牛顿模型残差在 0.3 °C 内。',
    conclusion: '牛顿冷却模型在 0–45 分钟及外推至 60 分钟均更贴合敞口杯散热。',
    validity: '加盖保温杯或开空调改变室温时需重新测温标定 k。',
    revisions: [
      {
        content: emptyDraft(cooling),
        note: '将散热系数 k 从 0.020 调整至 0.025',
      },
    ],
  }
  const meta = { presenterName: '高一(2)班 第三组', className: '数学建模选修课', dateText: '2026-12-31' }
  const deck = buildPresentationDeck(cooling, draft, meta)
  assert.equal(deck.slides[0].presenterName, '高一(2)班 第三组')
  assert.equal(deck.slides[0].studentProblemFilled, true)
  assert.equal(deck.slides[4].completion.filledCount, 5)
  assert.equal(deck.slides[4].revisions.length, 1)

  const report = buildAcademicReportModel(cooling, draft, meta)
  assert.equal(report.sections.length, 5)
  assert.deepEqual(
    report.sections.map((s) => s.id),
    ['background', 'assumptions', 'model', 'results', 'conclusion']
  )
  assert.equal(report.meta.authorDisplay, '高一(2)班 第三组')
  assert.ok(report.sections[3].figureCaption.includes(cooling.title))
  assert.equal(JSON.stringify(report).includes(FORBIDDEN_PHRASE), false)
})

test('formatPresenterValue handles edge cases cleanly', () => {
  assert.equal(formatPresenterValue(-0), '0')
  assert.equal(formatPresenterValue(0.025), '0.025')
  assert.equal(formatPresenterValue(44.126), '44.13')
  assert.equal(formatPresenterValue(Number.NaN), '—')
})

test('new presenter source files contain zero forbidden phrases', () => {
  for (const rel of [
    'web/src/secondary/workbench/presenterData.js',
    'web/src/secondary/workbench/ReportPresenter.jsx',
    'web/src/secondary/workbench/presenter.css',
  ]) {
    const content = readFileSync(new URL('../' + rel, import.meta.url), 'utf8')
    assert.equal(content.includes(FORBIDDEN_PHRASE), false, rel + ' should not contain forbidden phrase')
  }
})
