import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SECONDARY_CASES } from '../web/src/secondary/workbench/cases.js'
import { findLessonPlan } from '../web/src/secondary/teacher/lessonPlans.js'
import {
  advanceTimer,
  createTimerState,
  formatClock,
  getTimerStages,
  jumpToStage,
  lessonElapsedMs,
  lessonProgress,
  lessonRemainingMs,
  nextStage,
  pauseTimer,
  previousStage,
  resetTimer,
  stageProgress,
  startTimer,
  totalTimerMs,
} from '../web/src/secondary/teacher/classroomTimer.js'
import {
  COMPARE_HANDOFF_KEY,
  buildClassMatrix,
  buildCompareBundle,
  buildSampleClass,
  formatClassCsv,
  formatClassMarkdown,
  loadCompareHandoff,
  parseClassFiles,
  saveCompareHandoff,
  validateCompareSelection,
} from '../web/src/secondary/teacher/classMatrix.js'
import { validateGroupPackage } from '../web/src/secondary/compare/compareData.js'

const BANNED = ['猜一猜', '猜测', '第一名', '获胜', '胜出', '得分', '评分最高', '最佳', '最优', '排名第']
const CASE_IDS = SECONDARY_CASES.map((c) => c.id)

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)) },
  }
}

test('计时器：6 个案例都载入教案的五环节时长，总和 45 分钟，起止分钟连续', () => {
  assert.equal(CASE_IDS.length, 6)
  for (const caseId of CASE_IDS) {
    const plan = findLessonPlan(caseId)
    const stages = getTimerStages(caseId)
    assert.equal(stages.length, 5, caseId)
    assert.deepEqual(stages.map((s) => s.minutes), plan.stages.map((s) => s.minutes), caseId)
    assert.deepEqual(stages.map((s) => s.title), plan.stages.map((s) => s.title), caseId)
    assert.equal(totalTimerMs(stages), 45 * 60 * 1000, caseId)
    assert.equal(stages[0].startMinute, 0)
    for (let i = 1; i < stages.length; i++) assert.equal(stages[i].startMinute, stages[i - 1].endMinute)
    assert.equal(stages[4].endMinute, 45)
    for (const s of stages) assert.ok(s.prompt.length > 0, caseId + ' 环节缺少教师提示')
    const init = createTimerState(caseId)
    assert.equal(init.stageIndex, 0)
    assert.equal(init.running, false)
    assert.equal(formatClock(init.remainingMs), String(stages[0].minutes).padStart(2, '0') + ':00')
    assert.equal(formatClock(lessonRemainingMs(init)), '45:00')
  }
  assert.deepEqual(getTimerStages('missing'), [])
})

test('计时器：开始 / 暂停 / 推进 / 环节结束 / 下一环节 / 跳转 / 重置', () => {
  const caseId = 'senior-tide'
  const stages = getTimerStages(caseId)
  let s = createTimerState(caseId)
  // 未运行时推进不改变
  assert.equal(advanceTimer(s, 5000).remainingMs, s.remainingMs)
  s = startTimer(s)
  assert.equal(s.running, true)
  s = advanceTimer(s, 90 * 1000)
  assert.equal(formatClock(s.remainingMs), String(stages[0].minutes - 2).padStart(2, '0') + ':30')
  assert.ok(Math.abs(stageProgress(s) - 90 / (stages[0].minutes * 60)) < 1e-9)
  s = pauseTimer(s)
  const paused = s.remainingMs
  s = advanceTimer(s, 10 * 1000)
  assert.equal(s.remainingMs, paused)

  // 本环节走完停在 00:00，不自动进入下一环节
  s = startTimer(s)
  s = advanceTimer(s, 60 * 60 * 1000)
  assert.equal(s.remainingMs, 0)
  assert.equal(s.running, false)
  assert.equal(s.stageEnded, true)
  assert.equal(s.stageIndex, 0)
  assert.equal(formatClock(s.remainingMs), '00:00')

  // 结束后点「开始」进入下一环节并运行
  s = startTimer(s)
  assert.equal(s.stageIndex, 1)
  assert.equal(s.running, true)
  assert.equal(s.remainingMs, stages[1].durationMs)

  // 下一环节保持运行状态
  s = nextStage(s)
  assert.equal(s.stageIndex, 2)
  assert.equal(s.running, true)
  assert.equal(s.remainingMs, stages[2].durationMs)
  s = previousStage(s)
  assert.equal(s.stageIndex, 1)

  // 点击环节跳转
  s = jumpToStage(s, 4)
  assert.equal(s.stageIndex, 4)
  assert.equal(s.remainingMs, stages[4].durationMs)
  assert.equal(lessonElapsedMs(s), (45 - stages[4].minutes) * 60 * 1000)
  s = jumpToStage(s, 99)
  assert.equal(s.stageIndex, 4)
  s = jumpToStage(s, -3)
  assert.equal(s.stageIndex, 0)

  // 最后环节结束 → 全课结束
  s = jumpToStage(s, 4, true)
  s = advanceTimer(s, stages[4].durationMs)
  assert.equal(s.finished, true)
  assert.equal(lessonProgress(s), 1)
  assert.equal(formatClock(lessonRemainingMs(s)), '00:00')
  s = nextStage(s)
  assert.equal(s.finished, true)
  s = startTimer(s)
  assert.equal(s.running, false)

  s = resetTimer(s)
  assert.deepEqual(s, createTimerState(caseId))
  assert.equal(formatClock(0), '00:00')
  assert.equal(formatClock(1000), '00:01')
  assert.equal(formatClock(1), '00:01')
  assert.equal(formatClock(12 * 60 * 1000), '12:00')
})

test('整班矩阵：6 个案例的示例整班均为 5 组且通过对比台同一校验器', () => {
  for (const caseId of CASE_IDS) {
    const files = buildSampleClass(caseId)
    assert.equal(files.length, 5, caseId)
    for (const f of files) assert.equal(validateGroupPackage(f.text, caseId).ok, true, caseId + ' ' + f.name)
    const res = parseClassFiles(files, caseId)
    assert.equal(res.ok, true)
    assert.equal(res.accepted.length, 5, caseId)
    assert.equal(res.rejected.length, 0)
    assert.equal(res.otherCase.length, 0)
    const rows = buildClassMatrix(caseId, res.accepted)
    assert.equal(rows.length, 5)
    rows.forEach((row, i) => {
      assert.equal(row.index, i)
      assert.ok(row.groupName)
      assert.ok(row.paramText && row.paramText !== '—', caseId)
      assert.ok(row.fitText && row.fitText !== '—', caseId)
      assert.ok(row.holdoutText && row.holdoutText !== '—', caseId)
      assert.notEqual(row.assumptionSnippet, '（未填写）')
      assert.notEqual(row.conclusionSnippet, '（未填写）')
      assert.equal(row.holdoutText.includes('第 ='), false)
    })
    // 保持导入顺序，不排序
    assert.deepEqual(rows.map((r) => r.groupName), res.accepted.map((g) => g.groupName))
  }
})

test('整班矩阵：文件数量 2–12 限制、按案例过滤、坏文件与非 JSON 文件被列出原因', () => {
  const tide = buildSampleClass('senior-tide')
  const growth = buildSampleClass('senior-growth')
  assert.equal(parseClassFiles([tide[0]], 'senior-tide').ok, false)
  const many = Array.from({ length: 13 }, (_, i) => ({ ...tide[i % 5], name: 'g' + i + '.json' }))
  assert.equal(parseClassFiles(many, 'senior-tide').ok, false)
  const twelve = Array.from({ length: 12 }, (_, i) => ({ ...tide[i % 5], name: 'g' + i + '.json' }))
  assert.equal(parseClassFiles(twelve, 'senior-tide').accepted.length, 12)

  const mixed = [
    tide[0],
    { ...growth[1], name: 'growth.json' },
    { name: 'broken.json', text: '{bad json' },
    { name: 'notes.txt', text: tide[1].text },
    { name: 'wrong-schema.json', text: JSON.stringify({ schema: 'other', caseId: 'senior-tide' }) },
    tide[2],
  ]
  const res = parseClassFiles(mixed, 'senior-tide')
  assert.equal(res.ok, true)
  assert.equal(res.accepted.length, 2)
  assert.equal(res.otherCase.length, 1)
  assert.equal(res.otherCase[0].caseId, 'senior-growth')
  assert.equal(res.rejected.length, 3)

  // 数组与对比包形式
  const arr = [
    { name: 'bundle.json', text: JSON.stringify({ groups: [JSON.parse(tide[0].text), JSON.parse(tide[1].text)] }) },
    { name: 'list.json', text: JSON.stringify([JSON.parse(tide[3].text)]) },
  ]
  const bundled = parseClassFiles(arr, 'senior-tide')
  assert.equal(bundled.accepted.length, 3)
})

test('整班导出：CSV 与 Markdown 客观并列，含全部小组且不含评分排名措辞', () => {
  for (const caseId of CASE_IDS) {
    const res = parseClassFiles(buildSampleClass(caseId), caseId)
    const rows = buildClassMatrix(caseId, res.accepted)
    const csv = formatClassCsv(caseId, rows)
    assert.equal(csv.charCodeAt(0), 0xfeff)
    const lines = csv.trim().split('\r\n')
    assert.equal(lines.length, 1 + 5 + 2, caseId)
    assert.ok(lines[0].includes('小组名称'))
    assert.ok(lines[0].includes('核心假设'))
    for (const row of rows) assert.ok(csv.includes(row.groupName))
    const md = formatClassMarkdown(caseId, rows)
    assert.ok(md.startsWith('# 整班建模方案客观汇总：'))
    assert.ok(md.includes('不作评分或排序'))
    for (const row of rows) assert.ok(md.includes(row.groupName))
    for (const text of [csv, md]) {
      for (const banned of BANNED) assert.equal(text.includes(banned), false, caseId + ' 出现「' + banned + '」')
    }
  }
  // CSV 转义
  const res = parseClassFiles(buildSampleClass('senior-tide'), 'senior-tide')
  const rows = buildClassMatrix('senior-tide', res.accepted)
  rows[0] = { ...rows[0], assumptions: '含有,逗号与"引号"' }
  assert.ok(formatClassCsv('senior-tide', rows).includes('"含有,逗号与""引号"""'))
})

test('对比台交接：所选 2–4 组限制、对比包中每个方案都能被对比台校验器接受、localStorage 交接可读写', () => {
  assert.equal(validateCompareSelection(1).ok, false)
  assert.equal(validateCompareSelection(2).ok, true)
  assert.equal(validateCompareSelection(4).ok, true)
  assert.equal(validateCompareSelection(5).ok, false)
  const res = parseClassFiles(buildSampleClass('senior-cooling'), 'senior-cooling')
  const picked = res.accepted.slice(0, 3)
  const bundle = buildCompareBundle('senior-cooling', picked)
  assert.equal(bundle.groups.length, 3)
  for (const g of bundle.groups) {
    const checked = validateGroupPackage(JSON.stringify(g), 'senior-cooling')
    assert.equal(checked.ok, true)
    assert.equal('id' in g, false)
  }
  const storage = memoryStorage()
  assert.equal(saveCompareHandoff('senior-cooling', picked, storage), true)
  const loaded = loadCompareHandoff(storage)
  assert.equal(loaded.caseId, 'senior-cooling')
  assert.equal(loaded.groups.length, 3)
  assert.equal(COMPARE_HANDOFF_KEY, 'mmg_secondary_teacher_compare_handoff_v1')
  assert.equal(loadCompareHandoff({ getItem: () => '{bad' }), null)
})

test('教师备课台 2.0 新增源码不含禁用引导词与评分排名措辞', () => {
  const files = ['classroomTimer.js', 'classMatrix.js', 'ClassroomTimer.jsx', 'ClassMatrixPanel.jsx', 'TeacherGuide.jsx']
  for (const f of files) {
    const text = readFileSync(new URL('../web/src/secondary/teacher/' + f, import.meta.url), 'utf8')
    for (const banned of ['猜一猜', '猜测', '第一名', '获胜', '胜出']) {
      assert.equal(text.includes(banned), false, f + ' 出现「' + banned + '」')
    }
  }
  const guide = readFileSync(new URL('../web/src/secondary/teacher/TeacherGuide.jsx', import.meta.url), 'utf8')
  assert.ok(guide.includes('打印 45 分钟讲台教案卡'))
  assert.ok(guide.includes('data-print-target={printTarget}'))
})

test('安全边界：formatClassCsv 对 = + - @ 等公式前缀自动加单引号转义', () => {
  const parsed = parseClassFiles(buildSampleClass('senior-cooling').slice(0, 2), 'senior-cooling')
  const sample = parsed.accepted
  sample[0].groupName = '=CMD|" /C calc"!A0'
  sample[0].assumptions = '+SUM(A1:A2)'
  sample[0].evidence = '-1+1'
  sample[0].conclusion = '@HYPERLINK("http://evil")'
  const rows = buildClassMatrix('senior-cooling', sample)
  const csv = formatClassCsv('senior-cooling', rows)
  assert.ok(csv.includes("'=CMD|"))
  assert.ok(csv.includes("'+SUM(A1:A2)"))
  assert.ok(csv.includes("'-1+1"))
  assert.ok(csv.includes("'@HYPERLINK("))
})
