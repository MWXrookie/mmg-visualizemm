import { buildTutorTurn, shouldRetrieveTutorKnowledge } from '../../web/src/lib/tutorGuide.js'
import { readTutorPayload, tutorGuideCases, tutorGuideFixture } from '../../tests/support/tutor-guide-fixtures.js'

const cases = tutorGuideCases.map(({ id, label, text, quote, examples, checks, ...overrides }) => {
  const input = { ...tutorGuideFixture, ...overrides, text, quote }
  const request = buildTutorTurn(input)
  const payload = readTutorPayload(request.prompt)
  const matchesScope = payload.currentNode.idea === input.node.idea
    && JSON.stringify(payload.currentNode.parents) === JSON.stringify(input.node.parentIds)
    && JSON.stringify(payload.upstreamNodes.map(n => n.id)) === JSON.stringify(
      id === 'empty-judgment' ? ['unit'] : ['unit', 'q2', 'period'])
    && payload.workspaceNodes.length === 0
    && payload.attachmentSummary.includes('仅有预览')
    && !request.context.some(message => /第一问只用周二记录/.test(message.content))
  const results = examples.map(([expected, reply]) => {
    const observations = checks.map(([name, inspect]) => ({ name, found: inspect(reply) }))
    return { example: expected ? '正例' : '反例', expected, reply, observations, allFound: observations.every(item => item.found) }
  })
  return {
    id, label, text, quote, currentNode: payload.currentNode, upstream: payload.upstreamNodes.map(n => n.id),
    requestScopeMatches: matchesScope,
    retrieval: quote === undefined ? shouldRetrieveTutorKnowledge(text, '') : null,
    examples: results,
  }
})

const examples = cases.flatMap(item => item.examples)
const report = {
  scope: '本地构造的实际请求上下文与人工编写的固定回复样例。未运行真实模型或用户试验。文本规则只核对这些样例的可观察细节，不能衡量教学质量。',
  scenarios: cases.length,
  requestScopesMatched: cases.filter(item => item.requestScopeMatches).length,
  positiveExamplesMatched: examples.filter(item => item.expected && item.allFound).length,
  negativeExamplesDistinguished: examples.filter(item => !item.expected && !item.allFound).length,
  positiveExamples: examples.filter(item => item.expected).length,
  negativeExamples: examples.filter(item => !item.expected).length,
  cases,
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(report.scope)
  for (const item of cases) {
    console.log(`${item.label} | 请求范围${item.requestScopeMatches ? '符合' : '异常'}`)
    for (const { example, observations } of item.examples) {
      console.log(`  ${example} ${observations.map(obs => `${obs.found ? '+' : '-'}${obs.name}`).join(' / ')}`)
    }
  }
  console.log(`请求范围 ${report.requestScopesMatched}/${report.scenarios}，正例 ${report.positiveExamplesMatched}/${report.positiveExamples}，检出反例 ${report.negativeExamplesDistinguished}/${report.negativeExamples}`)
}

if (report.requestScopesMatched !== report.scenarios || report.positiveExamplesMatched !== report.positiveExamples
  || report.negativeExamplesDistinguished !== report.negativeExamples) process.exitCode = 1
