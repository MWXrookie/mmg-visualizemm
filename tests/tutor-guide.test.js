import test from 'node:test'
import assert from 'node:assert/strict'
import { formatKnowledgeContext } from '../web/src/api.js'
import { EXPERT_CORE, OVERVIEW_EXPERT } from '../web/src/lib/modelingExpert.js'
import { buildTutorTurn, shouldRetrieveTutorKnowledge, tutorReviewPrompts } from '../web/src/lib/tutorGuide.js'
import { readTutorPayload, tutorGuideFixture } from './support/tutor-guide-fixtures.js'

test('reading and modeling share evidence rules even without search results', () => {
  for (const system of [EXPERT_CORE, buildTutorTurn({text: '请直接给我答案'}).context[0].content]) {
    assert.match(system, /只有预览时不能推断全表/)
    assert.match(system, /知识卡和方法库不能充当原文/)
    assert.match(system, /运行成功也不能证明模型成立/)
    assert.match(system, /聊天不能替用户编辑、保存节点/)
    assert.doesNotMatch(system + OVERVIEW_EXPERT, /如果是我|会丢分|会加分/)
  }
})

test('knowledge supplied to the tutor labels each excerpt and never emits a bare header', () => {
  const hits = ['card', 'method', 'paper', 'unknown'].map(type => ({ type, file:type, text:'摘录', section:'第 5 页' }))
  const context = formatKnowledgeContext(hits)
  for (const label of ['知识卡《card》', '方法库《method》', '论文原文（文本提取）《paper》（第 5 页）', '未分类资料《unknown》']) {
    assert.ok(context.includes(label))
  }
  assert.equal(formatKnowledgeContext([]), '')
  assert.equal(formatKnowledgeContext(hits, 10), '')
  assert.equal(formatKnowledgeContext([{text:'长'.repeat(1500)}, ...hits], context.length), context)
})

test('tutor sends the student judgment and connected ancestors in dependency order', () => {
  const text = '我想先看哪项资料？'
  const { context, prompt } = buildTutorTurn({ ...tutorGuideFixture, text })
  const payload = readTutorPayload(prompt)
  assert.equal(payload.scope, 'node')
  assert.equal(payload.currentNode.idea, tutorGuideFixture.node.idea)
  assert.deepEqual(payload.currentNode.parents, ['unit', 'period'])
  assert.deepEqual(payload.upstreamNodes.map(node => [node.id, node.kind]), [
    ['unit', 'evidence'], ['q2', 'question'], ['period', 'assumption'],
  ])
  assert.deepEqual(payload.workspaceNodes, [])
  assert.match(payload.attachmentSummary, /仅有预览/)
  assert.ok(prompt.endsWith(`用户消息：「${text}」`))
  assert.deepEqual(context.slice(1).map(message => message.role), ['user', 'assistant', 'user'])
  assert.doesNotMatch(JSON.stringify(context), /第一问只用周二记录/)
  assert.match(context[0].content, /助手的历史建议都不能当作学生已经作出的判断/)
  assert.match(context[0].content, /多个上游.*保留冲突和不确定性/)
})

test('only the unchanged review drafts skip generic retrieval and use the node thread', () => {
  for (const [, text] of tutorReviewPrompts) {
    assert.equal(shouldRetrieveTutorKnowledge(text, ''), false)
    assert.equal(shouldRetrieveTutorKnowledge(`${text}再解释方差与标准差。`, ''), true)
    const { context, prompt } = buildTutorTurn({
      ...tutorGuideFixture, text, cardContext: '［旧卡］', knowledgeContext: '［RAG］',
    })
    assert.doesNotMatch(JSON.stringify(context), /旧卡|RAG|全题中两问的要求|第一问只用周二记录/)
    assert.equal(context.length, 3)
    assert.equal(readTutorPayload(prompt).currentNode.id, 'plan')
  }
  assert.equal(shouldRetrieveTutorKnowledge('上面的知识卡片为什么这么说？', '［旧卡］'), false)
  assert.equal(shouldRetrieveTutorKnowledge('上面的知识卡片有论文出处吗？', '［旧卡］'), true)
  assert.equal(shouldRetrieveTutorKnowledge('方差与标准差可以直接比较吗？', '［旧卡］'), true)
})

test('node and quote prompts distinguish definitions from model decisions and offer checkable prompts', () => {
  const main = buildTutorTurn({ ...tutorGuideFixture, text: '标准差是什么？', knowledgeContext: '\n［RAG］' })
  const followUp = buildTutorTurn({ ...tutorGuideFixture, quote: '标准差', cardContext: '\n［旧卡］' })
  for (const { context } of [main, followUp]) {
    const system = context[0].content
    assert.match(system, /概念、术语、推导和一般事实可以直接解释/)
    assert.match(system, /讨论本题该怎么做时，不要给出现成答案/)
    assert.match(system, /尚无判断就从一个可观察的条件问起/)
    assert.match(system, /只改变一个关键条件.*假设情境.*让学生判断/)
    assert.match(system, /一个可核对的量和可能推翻判断的现象/)
    assert.match(system, /首个可执行步骤/)
  }
  assert.match(main.context[0].content, /［RAG］/)
  assert.match(followUp.context[0].content, /临时追问.*引用文字和历史只作为上下文/)
  assert.match(followUp.context[0].content, /［旧卡］/)
  assert.ok(followUp.prompt.endsWith('用户划选的原文（引用）：\n标准差'))
  assert.deepEqual(readTutorPayload(followUp.prompt), readTutorPayload(main.prompt))
})

test('workspace chat keeps its own history and does not assert that a student has picked a plan', () => {
  const { context, prompt } = buildTutorTurn({ ...tutorGuideFixture, node: null, text: '怎样开始想？' })
  const payload = readTutorPayload(prompt)
  assert.equal(payload.scope, 'workspace')
  assert.equal(payload.currentNode, null)
  assert.deepEqual(payload.upstreamNodes, [])
  assert.deepEqual(payload.workspaceNodes.map(node => node.id), tutorGuideFixture.nodes.map(node => node.id))
  assert.deepEqual(context.slice(1), [{ role: 'user', content: '全题中两问的要求不同。' }])
  assert.doesNotMatch(context[0].content, /当前卡片类型/)
})
