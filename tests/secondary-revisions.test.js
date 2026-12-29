import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findSecondaryCase } from '../web/src/secondary/workbench/cases.js'
import { emptyDraft, normalizeDraft, buildCaseReport, loadCaseDraft, saveCaseDraft } from '../web/src/secondary/workbench/draft.js'
import { MAX_REVISIONS, addRevision, applyDraftPatch, compareRevision, reviewChanges } from '../web/src/secondary/workbench/revisions.js'

const purchase = findSecondaryCase('junior-purchase')

function memory() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) }
}

test('修订记录保留当时的模型、参数和说明，刷新后可读取', () => {
  let draft = emptyDraft(purchase)
  draft = applyDraftPatch(draft, { model: '初版模型', known: ['need'] })
  draft = addRevision(purchase, { ...draft, revisionNote: '保留初版' })
  assert.equal(draft.revisions.length, 1)
  draft = applyDraftPatch(draft, { model: '修订模型', params: { ...draft.params, quantity: 18 } })
  assert.equal(draft.revisions[0].content.model, '初版模型')
  assert.equal(draft.revisions[0].content.params.quantity, 30)
  draft = addRevision(purchase, { ...draft, revisionNote: '根据新的采购量调整' })
  const storage = memory()
  saveCaseDraft(purchase, draft, storage)
  const loaded = loadCaseDraft(purchase, storage)
  assert.deepEqual(loaded, draft)
  const report = buildCaseReport(purchase, loaded)
  for (const text of ['## 修订记录', '### 记录 1', '初版模型', '修订模型', '根据新的采购量调整']) assert.ok(report.includes(text))
  assert.deepEqual(compareRevision(purchase, loaded.revisions[0].content, loaded).map((c) => c.key), ['model', 'param:quantity'])
})

test('重复记录不会自动保存，写明保留理由后可以保存；达到上限不删除原记录', () => {
  let draft = emptyDraft(purchase)
  assert.equal(addRevision(purchase, draft), draft)
  draft = addRevision(purchase, applyDraftPatch(draft, { model: '原模型' }))
  assert.equal(addRevision(purchase, draft), draft)
  draft = addRevision(purchase, { ...draft, revisionNote: '检验后保留原模型' })
  assert.equal(draft.revisions.length, 2)
  for (let i = draft.revisions.length; i < MAX_REVISIONS; i++) {
    draft = addRevision(purchase, applyDraftPatch(draft, { model: '模型 ' + i }))
  }
  const more = addRevision(purchase, applyDraftPatch(draft, { model: '超过上限' }))
  assert.equal(more.revisions.length, MAX_REVISIONS)
  assert.equal(more.revisions[0].content.model, '原模型')
})

test('写出结论后修改前面的内容会提示复核，改回原值或确认后提示消失', () => {
  let draft = applyDraftPatch(emptyDraft(purchase), { model: '按数量计价' })
  draft = applyDraftPatch(draft, { conclusion: '我的原结论' })
  assert.deepEqual(reviewChanges(purchase, draft), [])
  draft = applyDraftPatch(draft, { params: { ...draft.params, quantity: 18 }, model: '考虑分段计价' })
  assert.deepEqual(reviewChanges(purchase, draft), ['模型', '采购量'])
  assert.equal(draft.conclusion, '我的原结论')
  assert.match(buildCaseReport(purchase, draft), /待复核/)
  const reloaded = normalizeDraft(purchase, JSON.parse(JSON.stringify(draft)))
  assert.deepEqual(reviewChanges(purchase, reloaded), ['模型', '采购量'])
  const reviewed = { ...draft, reviewBasis: { ...draft.reviewBasis, model: draft.model, params: { ...draft.params } } }
  assert.deepEqual(reviewChanges(purchase, reviewed), [])
  draft = applyDraftPatch(draft, { params: { ...draft.params, quantity: 30 }, model: '按数量计价' })
  assert.deepEqual(reviewChanges(purchase, draft), [])
})

test('旧草稿和损坏的修订记录不会影响原有内容', () => {
  const legacy = normalizeDraft(purchase, { model: '旧模型', conclusion: '旧结论' })
  assert.deepEqual(reviewChanges(purchase, legacy), [])
  const changed = applyDraftPatch(legacy, { model: '新模型' })
  assert.deepEqual(reviewChanges(purchase, changed), ['模型'])
  const odd = normalizeDraft(purchase, {
    model: '保留',
    revisions: [null, 3, { content: 'bad' }, { content: { model: '有效记录', params: { quantity: 999 }, known: ['ghost'] }, note: 4 }],
    reviewBasis: [],
  })
  assert.equal(odd.model, '保留')
  assert.equal(odd.revisions.length, 1)
  assert.equal(odd.revisions[0].content.params.quantity, 30)
  assert.deepEqual(odd.revisions[0].content.known, [])
  assert.equal(odd.revisions[0].note, '')
  assert.equal(Object.hasOwn(odd, 'reviewBasis'), false)
  assert.equal(buildCaseReport(purchase, legacy).includes('## 修订记录'), false)
})
