import assert from 'node:assert/strict'
import test from 'node:test'
import { applyEvidence, evidenceTargets, normalizeEvidenceChart, prepareEvidence, undoEvidence } from '../web/src/lib/moEvidence.js'
import { buildThoughtProblem, focusThoughtQuestion, thoughtParents } from '../web/src/lib/thoughtProblem.js'

const first = 'source-question:1'
const second = 'source-question:2'
const chart = {
  source: '等待时间.csv', group: '队伍', value: '等待时间（分钟）',
  summary: '甲队 2 个观测，乙队 1 个观测。',
  points: [{ x: '甲', y: 8 }, { x: '甲', y: 6 }, { x: '乙', y: 7 }],
  tableKey: 'waiting:1', groupIndex: 0, valueIndex: 1,
}

function workspace() {
  return {
    id: 'ws1',
    problemText: '# 排队实验\n问题1：记录队伍情况。\n问题2：比较两队等待时间。',
    problemSourceKind: 'markdown',
    breakdown: [
      { id: 'manual', kind: 'question', title: '自定义小问', idea: '收集观测方法。' },
      { id: 'existing', kind: 'evidence', title: '原有证据', parentId: first, questionId: first },
    ],
  }
}

test('小问选项包含题源和手动小问，排除页面已隐藏的题源', () => {
  const ws = workspace()
  assert.deepEqual(evidenceTargets({ ...ws, hiddenQuestions: [{ id: first, quote: '记录队伍情况。' }] }), [
    { id: second, label: '问题 2' },
    { id: 'manual', label: '自定义小问' },
  ])
  assert.deepEqual(evidenceTargets(null), [])
})

test('预览留下独立的图表数据，确认只在指定小问加入一张证据卡', () => {
  const ws = workspace()
  const input = structuredClone(chart)
  const plan = prepareEvidence(ws, second, input)
  assert.match(plan.title, /等待时间/)
  assert.equal(ws.breakdown.length, 2)
  input.points[0].y = 999
  const { patch, receipt } = applyEvidence(ws, plan)
  const node = patch.breakdown.at(-1)
  assert.deepEqual(Object.keys(patch), ['breakdown'])
  assert.deepEqual(patch.breakdown.slice(0, -1), ws.breakdown)
  assert.equal(node.id, receipt.nodeId)
  assert.equal(node.kind, 'evidence')
  assert.equal(node.quote, '数据来源：等待时间.csv')
  assert.equal(node.questionId, second)
  assert.deepEqual(thoughtParents(node), [second])
  assert.deepEqual(normalizeEvidenceChart(JSON.parse(JSON.stringify(node)).evidenceChart), chart)
  const allNodes = [...buildThoughtProblem(ws.problemText).questions, ...patch.breakdown]
  assert.deepEqual(focusThoughtQuestion(allNodes, second).map(item => item.id), [second, node.id])
  assert.ok(!focusThoughtQuestion(allNodes, first).some(item => item.id === node.id))
  assert.throws(() => applyEvidence({ ...ws, ...patch }, plan), /已写入/)
})

test('拒绝对切换的工作区、修改的题目以及修改或隐藏的小问执行过期预览', () => {
  const ws = workspace()
  const plan = prepareEvidence(ws, second, chart)
  assert.throws(() => applyEvidence({ ...ws, id: 'ws2' }, plan), /工作区已切换/)
  assert.throws(() => applyEvidence({ ...ws, problemText: ws.problemText + '补充条件。' }, plan), /题目已变更/)
  assert.throws(() => applyEvidence({ ...ws, hiddenQuestions: [{ id: second, quote: '比较两队等待时间。' }] }, plan), /找不到目标小问/)
  const manual = prepareEvidence(ws, 'manual', chart)
  const [question, evidence] = ws.breakdown
  assert.throws(() => applyEvidence({ ...ws, breakdown: [{ ...question, idea: '新的问题' }, evidence] }, manual), /目标小问已修改/)
  assert.throws(() => prepareEvidence(ws, 'missing', chart), /找不到目标小问/)
  assert.throws(() => prepareEvidence(ws, first, { ...chart, points: [{ x: '甲', y: NaN }] }), /图表数据不完整/)
})

test('撤销仅移除本次创建的卡并保留其他编辑和后来加入的节点', () => {
  const original = workspace()
  const plan = prepareEvidence(original, second, chart)
  const changed = { ...original.breakdown[1], title: '人工修改' }
  const extra = { id: 'later', kind: 'evidence', title: '新增', parentId: second, questionId: second }
  const ws = { ...original, breakdown: [original.breakdown[0], changed, extra] }
  const { patch, receipt } = applyEvidence(ws, plan)
  const restored = JSON.parse(JSON.stringify({ ...ws, ...patch }))
  assert.deepEqual(undoEvidence(restored, receipt), { breakdown: ws.breakdown })
  assert.throws(() => undoEvidence(ws, receipt), /已从思路树移除/)
  assert.throws(() => undoEvidence({ ...restored, id: 'ws2' }, receipt), /工作区已切换/)
})

test('撤销保护手动编辑、卡片位置和任何后续连线', () => {
  const ws = workspace()
  const { patch, receipt } = applyEvidence(ws, prepareEvidence(ws, second, chart))
  const node = patch.breakdown.at(-1)
  for (const edited of [
    { ...node, idea: '我的解释' },
    { ...node, position: { x: 1, y: 2 } },
    { ...node, evidenceChart: { ...node.evidenceChart, points: [{ x: '甲', y: 1 }] } },
    { ...node, parentIds: [second, 'existing'] },
  ]) {
    assert.throws(() => undoEvidence({ ...ws, breakdown: [...ws.breakdown, edited] }, receipt), /已修改或与其他卡片有关联/)
  }
  assert.throws(() => undoEvidence({
    ...ws, breakdown: [...patch.breakdown, { id: 'dependent', parentIds: [node.id, second] }],
  }, receipt), /已修改或与其他卡片有关联/)
})
