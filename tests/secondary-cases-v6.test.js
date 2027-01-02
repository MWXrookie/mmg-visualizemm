import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SECONDARY_CASES,
  CASE_STEPS,
  COMMUTE_OPTIONS,
  COMMUTE_OBSERVATIONS,
  COOLING_OBSERVATIONS,
  COOLING_ENV_TEMP,
  COOLING_OBSERVED_END,
  findSecondaryCase,
  initialParams,
  casesUsingCard,
  commuteOptionTime,
  commuteIntersections,
  newtonCooling,
  linearCooling,
} from '../web/src/secondary/workbench/cases.js'
import { emptyDraft, buildCaseReport } from '../web/src/secondary/workbench/draft.js'
import { CASE_STEP_HINTS } from '../web/src/secondary/workbench/stepHints.js'
import { findSecondaryCard } from '../web/src/secondary/catalog.js'
import { LESSON_PLANS, findLessonPlan, computeTeacherVerification } from '../web/src/secondary/teacher/lessonPlans.js'

const BANNED_WORDING = ['猜一猜', '猜测', '最佳方案', '最优方案', '最佳模型', '最优模型']

test('中学课堂案例已扩充至 6 个（初中 3 个 + 高中 3 个）', () => {
  assert.equal(SECONDARY_CASES.length, 6)
  assert.equal(SECONDARY_CASES.filter((c) => c.level === 'junior').length, 3)
  assert.equal(SECONDARY_CASES.filter((c) => c.level === 'senior').length, 3)
  assert.ok(findSecondaryCase('junior-commute'))
  assert.ok(findSecondaryCase('senior-cooling'))
})

test('初中新案例 junior-commute：三种方式耗时、交点与 6 次早高峰记录对照', () => {
  const c = findSecondaryCase('junior-commute')
  assert.equal(c.level, 'junior')
  assert.equal(c.chart, 'commute')
  assert.equal(COMMUTE_OBSERVATIONS.length, 6)
  assert.equal(COMMUTE_OBSERVATIONS.filter((o) => o.holdout).length, 2)

  // 默认参数 d=4.5, w=4, deadline=25
  const params = initialParams(c)
  assert.equal(params.distance, 4.5)
  assert.equal(params.busWait, 4)
  assert.equal(params.deadline, 25)

  const res = c.compute(params)
  const walk = res.options.find((o) => o.id === 'walk')
  const bike = res.options.find((o) => o.id === 'bike')
  const bus = res.options.find((o) => o.id === 'bus')
  assert.equal(walk.total, 54)
  assert.equal(walk.overDeadline, true)
  assert.equal(bike.total, 22)
  assert.equal(bike.walk, 4)
  assert.equal(bike.ride, 18)
  assert.equal(bike.overDeadline, false)
  assert.equal(bus.total, 21.25)
  assert.equal(bus.walk, 6)
  assert.equal(bus.wait, 4)
  assert.equal(bus.ride, 11.25)
  assert.equal(bus.overDeadline, false)

  // 交点核对：w = 4 时骑行与公交恰好在 4 km, 20 min 相交
  const bikeBus = res.intersections.find((pt) => pt.id === 'bike-bus')
  assert.ok(bikeBus)
  assert.equal(bikeBus.distance, 4)
  assert.equal(bikeBus.time, 20)

  // w = 7 时骑行与公交交点右移至 6 km, 28 min
  const shifted = commuteIntersections(7, 8).find((pt) => pt.id === 'bike-bus')
  assert.equal(shifted.distance, 6)
  assert.equal(shifted.time, 28)

  // 第 5 次留作对照记录：候车 10 分钟、实测 26 分钟，超过 25 分钟时限
  const rec5 = res.records.find((r) => r.t === 5)
  assert.equal(rec5.holdout, true)
  assert.equal(rec5.h, 26)
  assert.equal(rec5.predicted, 20)
  assert.equal(rec5.diff, -6)
  assert.equal(rec5.overDeadline, true)

  // 非法输入返回 null
  assert.equal(commuteOptionTime(COMMUTE_OPTIONS[0], -1, 4), null)
  assert.equal(commuteOptionTime(COMMUTE_OPTIONS[2], 4, -2), null)
})

test('高中新案例 senior-cooling：牛顿冷却 vs 线性降温、留作检验三点残差与外推物理边界', () => {
  const c = findSecondaryCase('senior-cooling')
  assert.equal(c.level, 'senior')
  assert.equal(c.chart, 'cooling')
  assert.equal(COOLING_OBSERVATIONS.length, 10)
  assert.equal(COOLING_OBSERVATIONS.filter((o) => o.holdout).length, 3)

  const params = initialParams(c)
  assert.equal(params.tEnv, COOLING_ENV_TEMP)
  assert.equal(params.t0, 90)
  assert.equal(params.k, 0.025)
  assert.equal(params.m, 1.25)
  assert.equal(params.forecastAt, 30)

  const res = c.compute(params)
  const holdouts = res.rows.filter((r) => r.holdout)
  assert.deepEqual(holdouts.map((r) => r.t), [30, 38, 45])

  // 牛顿冷却在留作检验三点上的残差明显小于线性降温
  for (const h of holdouts) {
    assert.ok(Math.abs(h.newtonDiff) < 0.2, '牛顿模型检验点残差应小于 0.2 °C: ' + h.t)
    assert.ok(Math.abs(h.linearDiff) > 1.5, '线性模型检验点残差应明显增大: ' + h.t)
  }

  // 默认 t = 30 分钟先落在实测留出检验点内（非外推），拖到 t = 55 分钟才进入外推区
  assert.equal(res.forecast.extrapolated, false)
  const at55 = c.compute({ ...params, forecastAt: 55 })
  assert.equal(at55.forecast.extrapolated, true)
  assert.ok(at55.forecast.t > COOLING_OBSERVED_END)

  // t = 60 分钟外推：线性预测跌破室温 22 °C，牛顿模型仍高于室温
  const at60 = c.compute({ ...params, forecastAt: 60 })
  assert.equal(at60.forecast.linear, 15)
  assert.equal(at60.forecast.linearBelowEnv, true)
  assert.ok(at60.forecast.newton > COOLING_ENV_TEMP)

  // 非法输入返回 null
  assert.equal(newtonCooling(params, -5), null)
  assert.equal(linearCooling(params, -1), null)
})

test('两个新案例的双向知识卡链接、静态分步提示与报告导出完整', () => {
  for (const id of ['junior-commute', 'senior-cooling']) {
    const c = findSecondaryCase(id)
    assert.ok(c.relatedCards.length >= 3)
    for (const cardId of c.relatedCards) {
      assert.ok(findSecondaryCard(cardId), '关联知识卡存在：' + cardId)
      assert.ok(casesUsingCard(cardId).some((item) => item.id === id), '双向联动包含：' + id)
    }
    const hints = CASE_STEP_HINTS[id]
    assert.ok(hints)
    for (const step of CASE_STEPS) {
      assert.ok(Array.isArray(hints[step.id]) && hints[step.id].length >= 2, id + ':' + step.id)
    }
    const draft = emptyDraft(c)
    const report = buildCaseReport(c, draft)
    assert.ok(report.includes(c.title))
    assert.ok(report.includes('模型求解'))
    for (const word of BANNED_WORDING) {
      assert.ok(!report.includes(word), id + ' 报告含禁用词：' + word)
    }
  }
})

test('教师备课台同步包含 6 个完整 45 分钟教案与实时数值核对表', () => {
  assert.equal(LESSON_PLANS.length, 6)
  for (const id of ['junior-commute', 'senior-cooling']) {
    const plan = findLessonPlan(id)
    assert.ok(plan, '存在教案：' + id)
    assert.equal(plan.totalMinutes, 45)
    assert.equal(plan.stages.length, 5)
    assert.equal(plan.stages.reduce((s, st) => s + st.minutes, 0), 45)

    const verify = computeTeacherVerification(id)
    assert.ok(verify && verify.columns.length >= 5 && verify.rows.length >= 4)
    const serialized = JSON.stringify(plan) + JSON.stringify(verify)
    for (const word of BANNED_WORDING) {
      assert.ok(!serialized.includes(word), id + ' 教案含禁用词：' + word)
    }
  }
})
