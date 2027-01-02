import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SECONDARY_CASES, findSecondaryCase, initialParams, tieredWaterBill, linearGrowth, exponentialGrowth, casesUsingCard,
} from '../web/src/secondary/workbench/cases.js'
import { draftKey, emptyDraft, loadCaseDraft, saveCaseDraft, buildCaseReport, normalizeDraft } from '../web/src/secondary/workbench/draft.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import { formatTaskLink, absoluteTaskLink, taskLinkVersionStatus, caseVersion } from '../web/src/secondary/workbench/taskLink.js'
import { CASE_STEP_HINTS } from '../web/src/secondary/workbench/stepHints.js'
import {
  AI_SCAFFOLD_KEY, buildFollowUpMessages, buildFollowUpPayload, isModelConfigured, loadAiMode, saveAiMode,
  previewText, resolveFollowUpResult, stepExcerptSource, validateAiFollowUp, EXCERPT_LIMIT,
} from '../web/src/secondary/workbench/aiScaffold.js'

// 中学课堂案例 v4：可选 AI 追问支架、任务链接与两个新案例的确定性计算。

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
    removeItem: (key) => { data.delete(key) },
    data,
  }
}

test('AI 追问：默认只用静态提示，模式可保存且存储异常时安全退化', () => {
  assert.equal(loadAiMode(memoryStorage()), 'static')
  const storage = memoryStorage()
  assert.equal(saveAiMode('ai', storage), true)
  assert.equal(storage.data.get(AI_SCAFFOLD_KEY), 'ai')
  assert.equal(loadAiMode(storage), 'ai')
  assert.equal(saveAiMode('other', storage), false)
  assert.equal(loadAiMode(memoryStorage({ [AI_SCAFFOLD_KEY]: 'weird' })), 'static')
  const broken = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  assert.equal(loadAiMode(broken), 'static')
  assert.equal(saveAiMode('ai', broken), false)
})

test('AI 追问：发送内容只含当前环节、任务摘要和学生确认的摘录', () => {
  const caseData = findSecondaryCase('senior-growth')
  const payload = buildFollowUpPayload({ caseData, step: 2, excerpt: '  我想用线性模型  ' })
  assert.deepEqual(Object.keys(payload).sort(), ['caseSummary', 'excerpt', 'step'])
  assert.equal(payload.step, '第 3 步 · 建立模型')
  assert.ok(payload.caseSummary.includes(caseData.title) && payload.caseSummary.includes(caseData.summary))
  assert.equal(payload.excerpt, '我想用线性模型')
  const long = buildFollowUpPayload({ caseData, step: 0, excerpt: '字'.repeat(500) })
  assert.equal(long.excerpt.length, EXCERPT_LIMIT)
  const messages = buildFollowUpMessages(payload)
  assert.equal(messages.length, 2)
  assert.equal(messages[1].content, previewText(payload))
  const sent = JSON.stringify(messages)
  assert.ok(!sent.includes('640'), '不应发送原始记录数据')
  assert.ok(!sent.includes('830'), '不应发送原始记录数据')
  assert.match(messages[0].content, /不要给出答案/)
  assert.equal(buildFollowUpPayload({ caseData, step: 0, excerpt: '' }).excerpt, '')
})

test('AI 追问：摘录初始值取自本步学生已写的内容', () => {
  const draft = { problem: '问题', variableNotes: '因素', assumptions: '假设', model: '模型', modelReason: '', manualCalculation: '手算', evidence: '依据', conclusion: '结论' }
  assert.equal(stepExcerptSource('problem', draft), '问题')
  assert.equal(stepExcerptSource('abstract', draft), '因素\n假设')
  assert.equal(stepExcerptSource('model', draft), '模型')
  assert.equal(stepExcerptSource('solve', draft), '手算')
  assert.equal(stepExcerptSource('review', draft), '依据\n结论')
  assert.equal(stepExcerptSource('problem', null), '')
})

test('AI 追问：输出检查接受引导问题，拒绝直接代答和计算结果', () => {
  for (const text of [
    '你选用的量的单位是否一致？哪些观测可以用来确定参数？',
    '请核对阶梯分界点前后，超出部分按哪个单价计算。',
    '1. 留作检验的两点是否参与了调整参数？\n2. 两个模型的偏差方向有什么不同？',
  ]) assert.equal(validateAiFollowUp(text).ok, true, text)

  for (const text of [
    '所以应该选丙批发。',
    '答案是 92。',
    '最优方案是乙果园。',
    '结论是潮高满足条件。',
    '建议选择线性模型。',
    '月用水量 24 吨时水费为 81 元。',
    '水费 = 81',
    '丙批发更便宜。',
  ]) {
    const checked = validateAiFollowUp(text)
    assert.equal(checked.ok, false, text)
    assert.equal(checked.reason, 'spoiler', text)
  }
  assert.equal(validateAiFollowUp('').reason, 'empty')
  assert.equal(validateAiFollowUp(null).reason, 'empty')
  assert.equal(validateAiFollowUp('问题一？\n问题二？\n问题三？').reason, 'format')
  assert.equal(validateAiFollowUp('为什么？'.repeat(60)).reason, 'format')
  assert.equal(validateAiFollowUp('今天天气不错。').ok, false)
})

test('AI 追问：未配置、超时、失败或被拦截时回退到静态提示并说明原因', () => {
  assert.equal(isModelConfigured(null), false)
  assert.equal(isModelConfigured({ apiKey: '', model: 'm', baseUrl: 'https://x' }), false)
  assert.equal(isModelConfigured({ apiKey: 'k', model: 'm', baseUrl: 'https://x' }), true)
  assert.deepEqual(resolveFollowUpResult({ configured: false }), { ok: false, reason: 'unconfigured', message: '当前未配置模型，已显示本步静态提示' })
  assert.equal(resolveFollowUpResult({ timedOut: true }).message, '模型请求超时，已显示本步静态提示')
  assert.equal(resolveFollowUpResult({ error: new Error('x') }).reason, 'failed')
  assert.equal(resolveFollowUpResult({ content: '所以应该选甲超市。' }).message, '模型回复过于直接，已回退为静态提示')
  assert.equal(resolveFollowUpResult({ content: undefined }).reason, 'empty')
  assert.deepEqual(resolveFollowUpResult({ content: '单位是否一致？' }), { ok: true, text: '单位是否一致？' })
})

test('阶梯水费：分界点及跨过分界点的计算正确，拒绝无效用量', () => {
  assert.equal(tieredWaterBill(0).total, 0)
  assert.equal(tieredWaterBill(0).average, null)
  assert.equal(tieredWaterBill(18).total, 54)
  assert.equal(tieredWaterBill(18).marginal, 3)
  assert.equal(tieredWaterBill(18).nextTierPrice, 4.5)
  assert.equal(tieredWaterBill(19).total, 58.5)
  assert.equal(tieredWaterBill(30).total, 108)
  assert.equal(tieredWaterBill(30).nextTierPrice, 6)
  assert.equal(tieredWaterBill(31).total, 114)
  assert.equal(tieredWaterBill(24).total, 81)
  assert.equal(tieredWaterBill(24).average, 3.38)
  assert.deepEqual(tieredWaterBill(33).parts.map((part) => part.amount), [18, 12, 3])
  for (const bad of [-1, NaN, Infinity, '20', undefined, null]) assert.equal(tieredWaterBill(bad), null, String(bad))

  const water = findSecondaryCase('junior-water')
  const result = water.compute(initialParams(water))
  assert.equal(result.current.total, 81)
  assert.equal(result.savedUsage, 20)
  assert.equal(result.saved.total, 63)
  assert.equal(result.savingAmount, 18)
  assert.equal(result.months.length, 6)
  assert.deepEqual(result.months.filter((row) => row.holdout).map((row) => row.t), [5, 6])
  const over = water.compute({ ...initialParams(water), usage: 3, saving: 5 })
  assert.equal(over.savedUsage, 0)
  assert.equal(over.saved.total, 0)
  assert.equal(water.compute({ ...initialParams(water), usage: NaN }).current, null)
})

test('阅读量增长：线性与指数预测、留作检验的偏差与外推标记', () => {
  const growth = findSecondaryCase('senior-growth')
  const params = initialParams(growth)
  assert.equal(linearGrowth(params, 4), 360)
  assert.equal(Math.round(exponentialGrowth(params, 2) * 100) / 100, 172.8)
  const result = growth.compute(params)
  assert.equal(result.rows.length, 6)
  assert.deepEqual(result.rows.filter((row) => row.holdout).map((row) => row.t), [8, 10])
  const holdout = result.rows.find((row) => row.t === 10)
  assert.equal(holdout.linearDiff, -110)
  assert.equal(holdout.exponentialDiff, Math.round((exponentialGrowth(params, 10) - 830) * 100) / 100)
  assert.equal(result.forecast.t, 12)
  assert.equal(result.forecast.extrapolated, true)
  assert.equal(result.forecast.linear, 840)
  assert.equal(growth.compute({ ...params, forecastAt: 6 }).forecast.extrapolated, false)
  assert.equal(growth.compute({ ...params, forecastAt: 10 }).forecast.extrapolated, false)

  for (const bad of [NaN, Infinity, undefined, '3']) {
    assert.equal(linearGrowth({ ...params, k: bad }, 2), null)
    assert.equal(linearGrowth(params, bad), null)
    assert.equal(exponentialGrowth({ ...params, y0: bad }, 2), null)
  }
  assert.equal(exponentialGrowth({ ...params, r: -100 }, 2), null)
  assert.equal(exponentialGrowth({ ...params, r: -150 }, 1.5), null)
  const invalid = growth.compute({ ...params, k: NaN, r: -100 })
  assert.ok(invalid.rows.every((row) => row.linear === null && row.exponential === null))
})

test('任务链接：格式、解析与版本提示，旧链接和旧草稿保持兼容', () => {
  const water = findSecondaryCase('junior-water')
  assert.equal(caseVersion(water), '1')
  assert.equal(formatTaskLink(water, 3), '#/secondary/cases/junior-water?v=1&step=4')
  assert.equal(formatTaskLink(water), '#/secondary/cases/junior-water?v=1')
  assert.equal(absoluteTaskLink(water, 0, { origin: 'http://127.0.0.1:3000', pathname: '/', search: '' }), 'http://127.0.0.1:3000/#/secondary/cases/junior-water?v=1&step=1')
  assert.deepEqual(parseSecondaryHash('#/secondary/cases/junior-water?v=1&step=4'), { kind: 'case', caseId: 'junior-water', step: 3, version: '1' })
  assert.deepEqual(parseSecondaryHash('#/secondary/cases/senior-tide?step=2'), { kind: 'case', caseId: 'senior-tide', step: 1 })
  assert.equal(parseSecondaryHash('#/secondary/cases/senior-growth?v=%3Cbad%3E').version, undefined)
  assert.equal(taskLinkVersionStatus(water, undefined), 'none')
  assert.equal(taskLinkVersionStatus(water, '1'), 'match')
  assert.equal(taskLinkVersionStatus(water, '2'), 'mismatch')

  // 旧版本保存的草稿（没有 v4 字段）照常读取。
  const tide = findSecondaryCase('senior-tide')
  const storage = memoryStorage({ [draftKey('senior-tide')]: JSON.stringify({ version: 1, step: 3, problem: '旧草稿', params: { period: 12.4 } }) })
  const loaded = loadCaseDraft(tide, storage)
  assert.equal(loaded.problem, '旧草稿')
  assert.equal(loaded.step, 3)
  assert.equal(loaded.params.period, 12.4)
  const draft = { ...emptyDraft(water), problem: '水费怎样计算', step: 2 }
  assert.equal(saveCaseDraft(water, draft, storage), true)
  assert.equal(loadCaseDraft(water, storage).problem, '水费怎样计算')
  assert.equal(normalizeDraft(findSecondaryCase('senior-growth'), { params: { r: 25 } }).params.r, 25)
})

test('新案例：内容完整、关联知识卡双向可达、静态提示齐全且措辞合规', () => {
  for (const id of ['junior-water', 'senior-growth']) {
    const c = findSecondaryCase(id)
    assert.ok(c.observations.length >= 6, id)
    for (const step of ['problem', 'abstract', 'model', 'solve', 'review']) assert.equal(CASE_STEP_HINTS[id][step].length, 2, id + ' ' + step)
    const report = buildCaseReport(c, emptyDraft(c))
    assert.ok(report.includes(c.title))
  }
  assert.ok(casesUsingCard('tiered-pricing').some((item) => item.id === 'junior-water'))
  assert.ok(casesUsingCard('purchase-graph').some((item) => item.id === 'junior-water'))
  assert.ok(casesUsingCard('growth-compare').some((item) => item.id === 'senior-growth'))
  const waterReport = buildCaseReport(findSecondaryCase('junior-water'), emptyDraft(findSecondaryCase('junior-water')))
  assert.match(waterReport, /月水费合计：81 元/)
  const growthReport = buildCaseReport(findSecondaryCase('senior-growth'), emptyDraft(findSecondaryCase('senior-growth')))
  assert.match(growthReport, /属于外推/)
  const text = JSON.stringify(SECONDARY_CASES, (key, value) => (typeof value === 'function' ? undefined : value)) + JSON.stringify(CASE_STEP_HINTS)
  for (const word of ['猜一猜', '猜测']) assert.ok(!text.includes(word), '出现禁用措辞：' + word)
})
