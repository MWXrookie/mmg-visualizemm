import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CASES, CASE_STEPS, findSecondaryCase } from '../web/src/secondary/workbench/cases.js'
import { CASE_STEP_HINTS } from '../web/src/secondary/workbench/stepHints.js'
import { emptyDraft, normalizeDraft, buildCaseReport, caseDraftProgress, saveCaseDraft, loadCaseDraft, clearCaseDraft } from '../web/src/secondary/workbench/draft.js'
import { addRevision, applyDraftPatch, reviewChanges, compareRevision } from '../web/src/secondary/workbench/revisions.js'

function memory() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) }
}

test('每个课堂案例的五个环节都有独立的静态提示', () => {
  for (const c of SECONDARY_CASES) {
    for (const step of CASE_STEPS) {
      const hints = CASE_STEP_HINTS[c.id]?.[step.id]
      assert.ok(Array.isArray(hints) && hints.length > 0, c.id + ':' + step.id)
      for (const hint of hints) {
        assert.ok(typeof hint === 'string' && hint.trim())
        assert.doesNotMatch(hint, /猜一猜|猜测|你真聪明|是不是很神奇/)
      }
    }
  }
})

test('手算记录保存在草稿、修订记录和报告中，旧草稿不受影响', () => {
  const c = findSecondaryCase('junior-purchase')
  const storage = memory()
  let d = applyDraftPatch(emptyDraft(c), { manualCalculation: '20 斤：3.6 × 20 = 72 元' })
  d = applyDraftPatch(d, { conclusion: '我的结论' })
  d = addRevision(c, d)
  d = applyDraftPatch(d, { manualCalculation: '30 斤：72 + 2 × 10 = 92 元' })
  saveCaseDraft(c, d, storage)
  const loaded = loadCaseDraft(c, storage)
  assert.equal(loaded.manualCalculation, '30 斤：72 + 2 × 10 = 92 元')
  assert.equal(loaded.revisions[0].content.manualCalculation, '20 斤：3.6 × 20 = 72 元')
  assert.deepEqual(reviewChanges(c, loaded), ['手算与读图记录'])
  assert.ok(compareRevision(c, loaded.revisions[0].content, loaded).some((row) => row.key === 'manualCalculation'))
  const report = buildCaseReport(c, loaded)
  assert.match(report, /我的手算与读图记录：30 斤/)
  assert.match(report, /20 斤：3.6 × 20 = 72 元/)
  for (const old of [{ model: '旧模型' }, { manualCalculation: 12 }]) {
    assert.equal(Object.hasOwn(normalizeDraft(c, old), 'manualCalculation'), false)
  }
  const legacy = addRevision(c, normalizeDraft(c, { model: '旧模型', conclusion: '旧结论' }))
  assert.deepEqual(reviewChanges(c, normalizeDraft(c, legacy)), [])
})

test('案例列表区分未开始、已保存和已清空的草稿', () => {
  const c = findSecondaryCase('senior-tide')
  const other = findSecondaryCase('junior-purchase')
  const storage = memory()
  assert.equal(caseDraftProgress(c, storage), null)
  saveCaseDraft(c, emptyDraft(c), storage)
  assert.equal(caseDraftProgress(c, storage), null)
  let d = applyDraftPatch(emptyDraft(c), { step: 0, problem: '活动时段的潮高是否符合条件？' })
  saveCaseDraft(c, d, storage)
  assert.deepEqual(caseDraftProgress(c, storage), { step: 0, revisions: 0, pendingReview: false })
  d = applyDraftPatch(d, { step: 4, conclusion: '原结论' })
  d = applyDraftPatch(d, { model: '新模型' })
  saveCaseDraft(c, d, storage)
  assert.deepEqual(caseDraftProgress(c, storage), { step: 4, revisions: 0, pendingReview: true })
  assert.equal(caseDraftProgress(other, storage), null)
  clearCaseDraft(c, storage)
  assert.equal(caseDraftProgress(c, storage), null)
  assert.equal(caseDraftProgress(c, { getItem() { throw new Error('blocked') } }), null)
})
