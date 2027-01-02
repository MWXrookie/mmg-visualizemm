import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SECONDARY_CASES, CASE_STEPS, findSecondaryCase, initialParams, tideHeight, casesUsingCard, coolingComfortWindow,
} from '../web/src/secondary/workbench/cases.js'
import {
  draftKey, emptyDraft, normalizeDraft, loadCaseDraft, saveCaseDraft, clearCaseDraft, buildCaseReport,
} from '../web/src/secondary/workbench/draft.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import { SECONDARY_CARD_IDS } from '../web/src/secondary/catalog.js'
import { tieredCost, linearValue, exponentialValue } from '../web/src/secondary/demos.js'

// 中学课堂案例工作台的契约检查，由 npm run check 中的 npm run test 自动执行。

const BANNED_WORDING = ['猜一猜', '猜测']

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
    removeItem: (key) => { data.delete(key) },
    data,
  }
}

function throwingStorage() {
  const fail = () => { throw new Error('storage blocked') }
  return { getItem: fail, setItem: fail, removeItem: fail }
}

test('课堂案例 id 唯一，初中与高中各两个（v4 新增两个案例），五个环节与设计稿一致', () => {
  const ids = SECONDARY_CASES.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  for (const item of SECONDARY_CASES) assert.ok(['junior', 'senior'].includes(item.level), item.id)
  assert.equal(SECONDARY_CASES.filter((item) => item.level === 'junior').length, 3)
  assert.equal(SECONDARY_CASES.filter((item) => item.level === 'senior').length, 3)
  assert.deepEqual(CASE_STEPS.map((step) => step.title), ['实际问题', '抽象成数学问题', '建立模型', '模型求解', '回到实际'])
  assert.equal(findSecondaryCase('missing'), null)
})

test('案例引用的关联知识卡都存在，案例内容完整', () => {
  for (const item of SECONDARY_CASES) {
    assert.ok(item.relatedCards.length > 0, item.id + ' 没有关联知识卡')
    for (const cardId of item.relatedCards) assert.ok(SECONDARY_CARD_IDS.includes(cardId), item.id + ' 引用了不存在的知识卡 ' + cardId)
    for (const field of ['title', 'summary', 'source', 'scenario', 'deliverable']) assert.ok(item[field]?.trim(), item.id + ' 缺少 ' + field)
    assert.match(item.source, /教学模拟/, item.id + ' 应标明教学模拟数据')
    assert.ok(item.facts.length >= 3 && item.variables.length >= 3 && item.checks.length >= 1, item.id)
    for (const control of item.controls) {
      assert.ok(control.label && control.unit, item.id + ' 的参数缺少名称或单位')
      assert.ok(control.min < control.max && control.initial >= control.min && control.initial <= control.max, item.id + ' 参数范围不合理')
    }
  }
  assert.ok(casesUsingCard('tiered-pricing').some((item) => item.id === 'junior-purchase'))
  assert.ok(casesUsingCard('periodic-phase').some((item) => item.id === 'senior-tide'))
  assert.ok(casesUsingCard('growth-compare').some((item) => item.id === 'senior-growth'))
  assert.deepEqual(casesUsingCard('not-a-card'), [])
})

test('案例计算只给出客观读数，潮汐模型拒绝非正周期', () => {
  const purchase = findSecondaryCase('junior-purchase')
  const result = purchase.compute({ ...initialParams(purchase), quantity: 30 })
  assert.deepEqual(result.plans.map((plan) => plan.cost), [120, 120, 92])
  assert.ok(result.plans.every((plan) => typeof plan.overBudget === 'boolean'))
  const tide = findSecondaryCase('senior-tide')
  const params = initialParams(tide)
  assert.equal(tideHeight(params, 4), 3)
  assert.equal(tideHeight({ ...params, period: 0 }, 4), null)
  assert.equal(tideHeight({ ...params, period: -3 }, 4), null)
  const tideResult = tide.compute(params)
  assert.equal(tideResult.rows.length, 13)
  assert.deepEqual(tideResult.rows.filter((row) => row.holdout).map((row) => row.t), [16, 18])
  assert.equal(tideResult.windowCount, 9)
})

test('新增知识卡的计算正确', () => {
  assert.equal(tieredCost(15).total, 45)
  assert.equal(tieredCost(20).total, 60)
  assert.equal(tieredCost(30).total, 105)
  assert.equal(linearValue(6), 250)
  assert.equal(Math.round(exponentialValue(6) * 10) / 10, 231.3)
})

test('案例与新增卡片文字不含「猜一猜」「猜测」', () => {
  const text = JSON.stringify(SECONDARY_CASES, (key, value) => (typeof value === 'function' ? undefined : value)) + JSON.stringify(CASE_STEPS)
  for (const word of BANNED_WORDING) assert.ok(!text.includes(word), '出现禁用措辞：' + word)
})

test('案例草稿：保存、读取、清空，且两个案例互不影响', () => {
  const storage = memoryStorage()
  const purchase = findSecondaryCase('junior-purchase')
  const tide = findSecondaryCase('senior-tide')
  const draft = emptyDraft(purchase)
  draft.problem = '买 30 斤苹果，哪家总价在预算内？'
  draft.known = ['need', 'budget']
  draft.params.quantity = 24
  draft.baseline = { ...draft.params, quantity: 30 }
  draft.step = 3
  assert.equal(saveCaseDraft(purchase, draft, storage), true)
  assert.ok(storage.data.has(draftKey('junior-purchase')))
  const loaded = loadCaseDraft(purchase, storage)
  assert.equal(loaded.problem, draft.problem)
  assert.deepEqual(loaded.known, ['need', 'budget'])
  assert.equal(loaded.params.quantity, 24)
  assert.equal(loaded.baseline.quantity, 30)
  assert.equal(loaded.step, 3)
  assert.deepEqual(loadCaseDraft(tide, storage), emptyDraft(tide))
  assert.equal(clearCaseDraft(purchase, storage), true)
  assert.deepEqual(loadCaseDraft(purchase, storage), emptyDraft(purchase))
})

test('案例草稿：存储抛错、不可用或内容损坏时安全退化', () => {
  const purchase = findSecondaryCase('junior-purchase')
  const blocked = throwingStorage()
  assert.deepEqual(loadCaseDraft(purchase, blocked), emptyDraft(purchase))
  assert.equal(saveCaseDraft(purchase, emptyDraft(purchase), blocked), false)
  assert.equal(clearCaseDraft(purchase, blocked), false)
  assert.deepEqual(loadCaseDraft(purchase, null), emptyDraft(purchase))
  assert.equal(saveCaseDraft(purchase, emptyDraft(purchase), null), false)

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } })
  try {
    assert.deepEqual(loadCaseDraft(purchase), emptyDraft(purchase))
    assert.equal(saveCaseDraft(purchase, emptyDraft(purchase)), false)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  }

  assert.deepEqual(loadCaseDraft(purchase, memoryStorage({ [draftKey('junior-purchase')]: '{bad' })), emptyDraft(purchase))
  const odd = normalizeDraft(purchase, { step: 99, known: ['need', 'ghost'], params: { quantity: 999, budget: 'x' }, baseline: { quantity: 'a' }, problem: 5 })
  assert.equal(odd.step, 0)
  assert.deepEqual(odd.known, ['need'])
  assert.equal(odd.params.quantity, 30)
  assert.equal(odd.params.budget, 120)
  assert.equal(odd.baseline, null)
  assert.equal(odd.problem, '')
})

test('课堂小报告汇总学生填写内容与客观读数，不生成结论', () => {
  const tide = findSecondaryCase('senior-tide')
  const draft = emptyDraft(tide)
  let report = buildCaseReport(tide, draft)
  assert.match(report, /^# 课堂小报告 · 港口潮汐与赶海活动/)
  assert.match(report, /我的结论：（未填写）/)
  draft.problem = '19 时到 23 时潮高是否低于 2 米？'
  draft.assumptions = '潮高按固定周期重复'
  draft.conclusion = '我的判断写在这里'
  draft.baseline = { ...draft.params, period: 12.4 }
  report = buildCaseReport(tide, draft)
  for (const text of ['19 时到 23 时潮高是否低于 2 米？', '潮高按固定周期重复', '我的判断写在这里', '## 5. 回到实际', '对照参数：', '留作检验', '周期 T：12.4 小时']) {
    assert.ok(report.includes(text), '报告缺少：' + text)
  }
  const purchase = findSecondaryCase('junior-purchase')
  const purchaseReport = buildCaseReport(purchase, emptyDraft(purchase))
  assert.match(purchaseReport, /甲超市：总价 120 元/)
  assert.match(purchaseReport, /丙批发：总价 92 元/)
})

test('中学地址解析：学生工作台默认首页、知识卡目录、卡片、案例列表、案例环节与返回参数', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary'), { kind: 'workbench' })
  assert.deepEqual(parseSecondaryHash('#/secondary/cards'), { kind: 'cards' })
  assert.equal(parseSecondaryHash('#/secondary/tide-cycle').cardId, 'tide-cycle')
  assert.equal(parseSecondaryHash('#/secondary/cases').kind, 'case-list')
  assert.deepEqual(parseSecondaryHash('#/secondary/cases/senior-tide?step=4'), { kind: 'case', caseId: 'senior-tide', step: 3 })
  assert.equal(parseSecondaryHash('#/secondary/cases/senior-tide').step, null)
  assert.equal(parseSecondaryHash('#/secondary/cases/unknown').kind, 'case-list')
  const fromCase = parseSecondaryHash('#/secondary/tide-cycle?from=case:senior-tide&step=3')
  assert.equal(fromCase.fromCase, 'senior-tide')
  assert.equal(fromCase.step, 2)
  assert.equal(parseSecondaryHash('#/secondary/tide-cycle?from=case:missing').fromCase, null)
  assert.equal(parseSecondaryHash('#/secondary/unknown-card').kind, 'workbench')
  assert.equal(parseSecondaryHash('#/university').kind, 'other')
})

test('coolingComfortWindow：默认参数精确计算 45–55 °C 适饮区间并覆盖边界条件', () => {
  const cooling = findSecondaryCase('senior-cooling')
  const defaults = initialParams(cooling)
  const win = coolingComfortWindow(defaults)
  assert.deepEqual(win, {
    newton: { reachable: true, start: 28.92, end: 43.36, duration: 14.44 },
    linear: { reachable: true, start: 28, end: 36, duration: 8 },
  })
  assert.deepEqual(cooling.compute(defaults).comfortWindow, win)

  // 初始水温已在 45–55 °C 区间内（T0 = 50）
  const midStart = coolingComfortWindow({ ...defaults, t0: 50 })
  assert.equal(midStart.newton.reachable, true)
  assert.equal(midStart.newton.start, 0)
  assert.equal(midStart.newton.end, Math.round(((1 / 0.025) * Math.log(28 / 23)) * 100) / 100)
  assert.equal(midStart.newton.duration, midStart.newton.end)
  assert.deepEqual(midStart.linear, { reachable: true, start: 0, end: 4, duration: 4 })

  // 初始水温低于 45 °C（T0 = 40）
  assert.deepEqual(coolingComfortWindow({ ...defaults, t0: 40 }), {
    newton: { reachable: false },
    linear: { reachable: false },
  })

  // 系数为 0（k = 0 或 m = 0）
  assert.deepEqual(coolingComfortWindow({ ...defaults, k: 0 }).newton, { reachable: false })
  assert.deepEqual(coolingComfortWindow({ ...defaults, k: 0 }).linear, { reachable: true, start: 28, end: 36, duration: 8 })
  assert.deepEqual(coolingComfortWindow({ ...defaults, m: 0 }).linear, { reachable: false })
  assert.deepEqual(coolingComfortWindow({ ...defaults, m: 0 }).newton, { reachable: true, start: 28.92, end: 43.36, duration: 14.44 })

  // 室温不低于 45 °C（tEnv >= 45）
  assert.deepEqual(coolingComfortWindow({ ...defaults, tEnv: 45 }).newton, { reachable: false })
  assert.deepEqual(coolingComfortWindow({ ...defaults, tEnv: 48 }).newton, { reachable: false })
  assert.deepEqual(coolingComfortWindow({ ...defaults, tEnv: 48 }).linear, { reachable: true, start: 28, end: 36, duration: 8 })
})
