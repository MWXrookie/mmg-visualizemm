import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildThoughtContextPayload,
  focusThoughtQuestion,
  getThoughtMissingHint,
  getThoughtTypePrompt,
  THOUGHT_NODE_TYPES,
} from '../web/src/lib/thoughtProblem.js'

test('node context orders a multi-parent DAG and includes only connected ancestors', () => {
  const question = { id: 'q', kind: 'question', title: '预测下一次潮位' }
  const evidence = { id: 'e', kind: 'evidence', title: '观测记录', quote: '每小时一次', parentId: 'q' }
  const assumption = { id: 'a', kind: 'assumption', idea: '短时间内周期稳定', parentIds: ['q', 'hidden'] }
  const approach = {
    id: 'p', kind: 'approach', title: '比较观测周期', quote: '至少五天数据', idea: '用近期记录估计周期',
    steps: [{ action: '读取采样时刻', method: '按时间排序' }], parentIds: ['e', 'a'],
  }
  const verification = { id: 'v', kind: 'verification', parentId: 'p' }
  const unrelated = { id: 'other', kind: 'unknown', questionId: 'q', unlinked: true }
  const { payload, text } = buildThoughtContextPayload({
    node: approach,
    nodes: [verification, assumption, unrelated, evidence, question],
    problemText: '根据历史观测预测潮位。',
    attachmentSummary: '潮位.csv，包含采样时刻和潮位。',
  })

  assert.equal(payload.scope, 'node')
  assert.deepEqual(payload.currentNode, {
    id: 'p', kind: 'approach', kindLabel: '我的方案', title: '比较观测周期', quote: '至少五天数据',
    idea: '用近期记录估计周期', steps: [{ action: '读取采样时刻', method: '按时间排序' }], parents: ['e', 'a'],
  })
  assert.deepEqual(payload.upstreamNodes, [
    { id: 'q', kind: 'question', kindLabel: '小问', title: '预测下一次潮位', quote: '', idea: '', steps: [], parents: [null] },
    { id: 'e', kind: 'evidence', kindLabel: '已知条件', title: '观测记录', quote: '每小时一次', idea: '', steps: [], parents: ['q'] },
    { id: 'a', kind: 'assumption', kindLabel: '暂时假设', title: '', quote: '', idea: '短时间内周期稳定', steps: [], parents: ['q'] },
  ])
  assert.deepEqual(payload.workspaceNodes, [])
  assert.deepEqual(payload.branchSummary, {
    presentKinds: ['question', 'evidence', 'assumption', 'approach'],
    missingKinds: ['unknown', 'verification', 'note'],
    hasApproach: true, hasVerification: false, nodeCount: 4,
  })
  assert.equal(payload.problemText, '根据历史观测预测潮位。')
  assert.equal(payload.attachmentSummary, '潮位.csv，包含采样时刻和潮位。')
  assert.match(text, /小墨参考上下文/)
  assert.deepEqual(JSON.parse(text.match(/```json\n([\s\S]+?)\n```/)[1]), payload)
})

test('workspace context includes visible standalone and legacy cards', () => {
  const { payload } = buildThoughtContextPayload({
    node: null,
    nodes: [
      { id: 'plan', kind: 'approach' },
      { id: 'check', kind: 'verification', parentId: 'plan' },
      { id: 'legacy', title: '旧卡片', unlinked: true },
    ],
  })
  assert.equal(payload.scope, 'workspace')
  assert.equal(payload.currentNode, null)
  assert.deepEqual(payload.upstreamNodes, [])
  assert.deepEqual(payload.workspaceNodes.map(item => [item.id, item.kindLabel, item.parents]), [
    ['plan', '我的方案', [null]], ['check', '检验记录', ['plan']], ['legacy', '思路', []],
  ])
  assert.deepEqual(payload.branchSummary, {
    presentKinds: ['approach', 'verification'],
    missingKinds: ['question', 'evidence', 'unknown', 'assumption', 'note'],
    hasApproach: true, hasVerification: true, nodeCount: 3,
  })
})

test('each of the seven card kinds receives distinct Socratic guidance', () => {
  const prompts = Object.entries(THOUGHT_NODE_TYPES).map(([kind, { label }]) => {
    const prompt = getThoughtTypePrompt(kind)
    assert.ok(prompt.includes(label))
    assert.match(prompt, /开放式问题.*把完整解法留给用户探索/)
    return prompt
  })
  assert.equal(new Set(prompts).size, 7)
  assert.match(getThoughtTypePrompt('evidence'), /单位和覆盖范围/)
  assert.match(getThoughtTypePrompt('approach'), /首个可执行步骤/)
  assert.match(getThoughtTypePrompt('verification'), /比较对象、判断标准/)
  assert.match(getThoughtTypePrompt('note'), /当前卡片类型为「白板批注」.*这条批注/)
  assert.equal(getThoughtTypePrompt(undefined), '')
})

test('node hints identify empty cards and an approach with no written steps', () => {
  const approach = { id: 'p', kind: 'approach', idea: '比较两个模型', steps: [{ action: ' ', method: '' }] }
  assert.match(getThoughtMissingHint({ node: approach }), /第一步/)
  assert.equal(getThoughtMissingHint({ node: { ...approach, steps: [{ action: '比较误差' }] } }), null)

  for (const [kind, cue] of Object.entries({ evidence: /已知条件/, unknown: /弄清/, verification: /检验方法/, note: /批注/ })) {
    const node = { id: kind, kind, title: THOUGHT_NODE_TYPES[kind].label, idea: ' ' }
    assert.match(getThoughtMissingHint({ node }), cue)
    assert.equal(getThoughtMissingHint({ node: { ...node, idea: '已记录具体内容' } }), null)
  }
  assert.equal(getThoughtMissingHint({ node: { kind: 'evidence', quote: '样本间隔为一小时' } }), null)
})

test('an assumption needs a connected downstream verification through any number of links', () => {
  const upstream = { id: 'earlier-check', kind: 'verification' }
  const assumption = { id: 'a', kind: 'assumption', parentId: upstream.id }
  const note = { id: 'n', kind: 'note', parentId: 'a' }
  const unrelated = { id: 'unrelated-check', kind: 'verification', unlinked: true }
  const nodes = [note, assumption, unrelated, upstream]
  assert.match(getThoughtMissingHint({ node: assumption, nodes }), /检验这个假设/)
  const downstream = { id: 'v', kind: 'verification', parentIds: ['n', 'unrelated-check'] }
  assert.equal(getThoughtMissingHint({ node: assumption, nodes: [downstream, ...nodes] }), null)
})

test('workspace hints respect the focused branch and leave completed branches alone', () => {
  const approach = { id: 'p', kind: 'approach' }
  const verification = { id: 'v', kind: 'verification' }
  assert.match(getThoughtMissingHint({ nodes: [approach] }), /补一条检验记录/)
  const nodes = [approach, verification]
  assert.match(getThoughtMissingHint({ nodes, focusedCardIds: new Set(['p']) }), /补一条检验记录/)
  assert.equal(getThoughtMissingHint({ nodes, focusedCardIds: new Set(['v']) }), null)
  assert.equal(getThoughtMissingHint({ nodes }), null)
  assert.equal(getThoughtMissingHint({ nodes: [] }), null)
})

test('focusThoughtQuestion isolates other question branches and stale questionId seeds', () => {
  const q1 = { id: 'q1', kind: 'question', sourceQuestion: true }
  const q4 = { id: 'q4', kind: 'question', sourceQuestion: true }
  const shared = { id: 'shared-evidence', kind: 'evidence', unlinked: true }
  const q4Evidence = { id: 'q4-e', kind: 'evidence', parentId: 'q4' }
  const q4Unknown = { id: 'q4-u', kind: 'unknown', parentId: 'q4-e' }
  // Simulates a card originally created under q1 (stale questionId) then re-linked under q4
  const staleRelinked = { id: 'stale', kind: 'assumption', questionId: 'q1', parentId: 'q4-u' }
  const q1Approach = { id: 'q1-p', kind: 'approach', parentIds: ['q1', 'shared-evidence'] }
  const q1Standalone = { id: 'q1-note', kind: 'note', questionId: 'q1', unlinked: true }
  const q4SharedChild = { id: 'q4-p', kind: 'approach', parentIds: ['q4', 'shared-evidence'] }

  const focusedIds = focusThoughtQuestion(
    [q1, q4, shared, q4Evidence, q4Unknown, staleRelinked, q1Approach, q1Standalone, q4SharedChild],
    'q1',
  ).map(node => node.id)

  assert.deepEqual(focusedIds.sort(), ['q1', 'q1-note', 'q1-p', 'shared-evidence'])
})
