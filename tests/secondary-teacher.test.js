import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SECONDARY_CASES,
  findSecondaryCase,
  initialParams,
  tideHeight,
  tieredWaterBill,
  linearGrowth,
  exponentialGrowth,
} from '../web/src/secondary/workbench/cases.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import {
  TEACHER_CHECKLIST_STORAGE_KEY,
  TEACHER_CHECKLIST_ITEMS,
  LESSON_PLANS,
  CARD_FIT_OPTIONS,
  PACING_OPTIONS,
  findLessonPlan,
  computeTeacherVerification,
  loadTeacherChecks,
  saveTeacherChecks,
  countCaseChecks,
  emptyFeedbackForm,
  buildFeedbackMarkdown,
} from '../web/src/secondary/teacher/lessonPlans.js'

const BANNED_WORDING = ['猜一猜', '猜测']
const EXPECTED_STAGES = ['导入情境', '读题与抽象', '建立模型与定参', '求解与检验', '回到实际与讨论']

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

test('全部 6 个课堂案例都有完整 45 分钟五阶段教案，且不含禁用引导词', () => {
  assert.equal(LESSON_PLANS.length, 6)
  for (const caseData of SECONDARY_CASES) {
    const plan = findLessonPlan(caseData.id)
    assert.ok(plan, '缺少教案：' + caseData.id)
    assert.equal(plan.totalMinutes, 45)
    assert.deepEqual(plan.stages.map((s) => s.title), EXPECTED_STAGES)
    const sum = plan.stages.reduce((acc, s) => acc + s.minutes, 0)
    assert.equal(sum, 45, caseData.id + ' 课时总和应为 45 分钟')
    for (const stage of plan.stages) {
      assert.ok(stage.minutes > 0)
      assert.ok(stage.teacherPrompts.length >= 2, caseData.id + ' 缺少教师引导问题')
      assert.ok(stage.commonStickingPoints.length >= 2, caseData.id + ' 缺少学生常见卡点')
      assert.ok(stage.classroomPivots.length >= 2, caseData.id + ' 缺少课堂转向建议')
    }
  }
  assert.equal(findLessonPlan('missing-case'), null)

  const allText = JSON.stringify({
    LESSON_PLANS,
    TEACHER_CHECKLIST_ITEMS,
    CARD_FIT_OPTIONS,
    PACING_OPTIONS,
  })
  for (const banned of BANNED_WORDING) {
    assert.equal(allText.includes(banned), false, '教师备课内容不应出现「' + banned + '」')
  }
})

test('教师数值核对算例与 6 个案例的实际计算函数完全一致', () => {
  // 1. junior-purchase
  const purchase = computeTeacherVerification('junior-purchase')
  const purchaseCase = findSecondaryCase('junior-purchase')
  assert.ok(purchase && purchase.rows.length === 4)
  const q30 = purchaseCase.compute({ quantity: 30, budget: 120 })
  const row30 = purchase.raw.rows.find((r) => r.label === '30 斤')
  assert.equal(row30.planA, q30.plans.find((p) => p.id === 'a').cost)
  assert.equal(row30.planB, q30.plans.find((p) => p.id === 'b').cost)
  assert.equal(row30.planC, q30.plans.find((p) => p.id === 'c').cost)

  // 2. junior-water
  const water = computeTeacherVerification('junior-water')
  assert.ok(water && water.rows.length === 7)
  for (const bRow of water.raw.boundaryRows) {
    const bill = tieredWaterBill(bRow.usage)
    assert.equal(bRow.total, bill.total)
    assert.equal(bRow.marginal, bill.marginal)
    assert.equal(bRow.nextTierPrice, bill.nextTierPrice)
  }

  // 3. senior-tide
  const tide = computeTeacherVerification('senior-tide')
  const tideCase = findSecondaryCase('senior-tide')
  const tideDefaults = initialParams(tideCase)
  assert.ok(tide && tide.raw.holdouts.length === 2)
  for (const pt of tide.raw.checkPoints) {
    const expected = Math.round(tideHeight(tideDefaults, pt.t) * 100) / 100
    assert.equal(pt.basePred, expected)
  }

  // 4. senior-growth
  const growth = computeTeacherVerification('senior-growth')
  const growthCase = findSecondaryCase('senior-growth')
  const growthDefaults = initialParams(growthCase)
  assert.ok(growth && growth.raw.holdouts.length === 2)
  assert.equal(growth.raw.forecast12.linear, Math.round(linearGrowth(growthDefaults, 12) * 100) / 100)
  assert.equal(growth.raw.forecast12.exponential, Math.round(exponentialGrowth(growthDefaults, 12) * 100) / 100)
  assert.equal(growth.raw.forecast14.linear, Math.round(linearGrowth(growthDefaults, 14) * 100) / 100)
  assert.equal(growth.raw.forecast14.exponential, Math.round(exponentialGrowth(growthDefaults, 14) * 100) / 100)

  assert.equal(computeTeacherVerification('non-existent'), null)
})

test('路由解析支持 #/secondary/teacher、#/secondary/teacher/<id>、教师模式参数与投屏参数', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary/teacher'), { kind: 'teacher', caseId: null, teacherMode: false })
  assert.deepEqual(parseSecondaryHash('#/secondary/teacher?mode=teacher'), { kind: 'teacher', caseId: null, teacherMode: true })
  assert.deepEqual(parseSecondaryHash('#/secondary/teacher/senior-tide'), { kind: 'teacher', caseId: 'senior-tide', teacherMode: false })
  assert.deepEqual(parseSecondaryHash('#/secondary/teacher/junior-water?mode=teacher'), { kind: 'teacher', caseId: 'junior-water', teacherMode: true })
  assert.deepEqual(parseSecondaryHash('#/secondary/teacher/unknown-case'), { kind: 'teacher', caseId: null, teacherMode: false, unknown: true })
  assert.deepEqual(parseSecondaryHash('#/secondary/cases/senior-tide?projection=1'), {
    kind: 'case', caseId: 'senior-tide', step: null, projection: true,
  })
  assert.deepEqual(parseSecondaryHash('#/secondary/cases/senior-tide?v=1&step=2&projection=1'), {
    kind: 'case', caseId: 'senior-tide', step: 1, version: '1', projection: true,
  })
})

test('课前检查清单持久化使用 mmg_secondary_teacher_checks_v1 且容错', () => {
  assert.equal(TEACHER_CHECKLIST_STORAGE_KEY, 'mmg_secondary_teacher_checks_v1')
  const storage = memoryStorage()
  assert.deepEqual(loadTeacherChecks(storage), {})
  const saved = saveTeacherChecks({
    'senior-tide': { 'offline-ready': true, 'projection-tested': true, 'invalid-item': true },
    'invalid-case': { 'offline-ready': true },
  }, storage)
  assert.equal(saved, true)
  const loaded = loadTeacherChecks(storage)
  assert.deepEqual(loaded, { 'senior-tide': { 'offline-ready': true, 'projection-tested': true } })
  assert.deepEqual(countCaseChecks(loaded, 'senior-tide'), { done: 2, total: TEACHER_CHECKLIST_ITEMS.length })

  // 损坏 JSON 与受限 storage 不抛异常
  const broken = memoryStorage({ [TEACHER_CHECKLIST_STORAGE_KEY]: '{bad json' })
  assert.deepEqual(loadTeacherChecks(broken), {})
  assert.deepEqual(loadTeacherChecks(throwingStorage()), {})
  assert.equal(saveTeacherChecks({ 'senior-tide': { 'offline-ready': true } }, throwingStorage()), false)
})

test('匿名课后反馈问卷 Markdown 生成完整且不含个人身份字段与禁用词', () => {
  const tideCase = findSecondaryCase('senior-tide')
  const md = buildFeedbackMarkdown(tideCase, {
    ...emptyFeedbackForm(),
    stuckSteps: ['model', 'solve'],
    cardFit: CARD_FIT_OPTIONS[1],
    pacing: PACING_OPTIONS[1],
    scaffoldUsed: '只用静态提示',
    notes: '学生在第 3 步需要提醒振幅除以 2。',
  })
  assert.ok(md.includes('匿名课后反馈问卷'))
  assert.ok(md.includes('港口潮汐与赶海活动'))
  assert.ok(md.includes('不采集教师姓名、学生姓名、学号或班级个人标识'))
  assert.ok(md.includes('第 3 步·建立模型'))
  assert.ok(md.includes('第 4 步·模型求解'))
  assert.ok(md.includes(CARD_FIT_OPTIONS[1]))
  assert.ok(md.includes(PACING_OPTIONS[1]))
  assert.ok(md.includes('学生在第 3 步需要提醒振幅除以 2。'))
  for (const banned of BANNED_WORDING) {
    assert.equal(md.includes(banned), false)
  }
})
