import { analyzeProblemText } from './problemText.js'

export const THOUGHT_NODE_TYPES = {
  question: { label: '小问', field: '写下这个小问要回答的内容' },
  evidence: { label: '已知条件', field: '题目、附件或已有资料告诉了我什么？' },
  unknown: { label: '待弄清', field: '我还不确定什么？它会影响哪一步判断？' },
  assumption: { label: '暂时假设', field: '我暂且认为…… 如果不成立，会影响什么？' },
  approach: { label: '我的方案', field: '我打算怎么做？为什么这样做？' },
  verification: { label: '检验记录', field: '我怎么检验？发现了什么？要改哪里？' },
  note: { label: '白板批注', field: '随手写下提醒、疑点或临时笔记…' },
}

export const THOUGHT_AREAS = [
  { id: 'understand', label: '读懂问题', hint: '题目给了什么？还有什么没弄清？', kinds: ['evidence', 'unknown'] },
  { id: 'plan', label: '形成方案', hint: '你准备怎么做？这个做法依赖什么前提？', kinds: ['assumption', 'approach'] },
  { id: 'check', label: '检验与修正', hint: '怎么检验？看到结果后要改哪里？', kinds: ['verification'] },
]

// null is the whole problem. An empty list is a standalone card.
export function thoughtParents(node) {
  if (Array.isArray(node.parentIds)) {
    return [...new Set(node.parentIds.filter(id => id === null || typeof id === 'string' && id))]
  }
  return node.unlinked ? [] : [typeof node.parentId === 'string' && node.parentId ? node.parentId : null]
}

export function withThoughtParents(node, parents) {
  const { parentIds, parentId, unlinked, ...content } = node
  if (!parents.length) return { ...content, unlinked: true }
  if (parents.length === 1) return parents[0] === null ? content : { ...content, parentId: parents[0] }
  return { ...content, parentIds: parents }
}

export function thoughtAncestors(nodes, ids) {
  const byId = new Map(nodes.map(node => [node.id, node]))
  const seen = new Set(ids)
  const result = []
  const queue = [...ids]
  for (let i = 0; i < queue.length; i++) {
    const node = byId.get(queue[i])
    if (!node) continue
    for (const id of thoughtParents(node)) {
      if (id === null || seen.has(id) || !byId.has(id)) continue
      seen.add(id)
      queue.push(id)
      result.push(byId.get(id))
    }
  }
  return result
}

export function buildThoughtContextPayload({ problemText = '', node = null, nodes = [], attachmentSummary = '' }) {
  const scopeNodes = node ? [...thoughtAncestors([...nodes, node], [node.id]), node] : nodes
  const byId = new Map(scopeNodes.map(item => [item.id, item]))
  const toContextNode = item => {
    const kind = Object.hasOwn(THOUGHT_NODE_TYPES, item.kind) ? item.kind : null
    return {
      id: item.id,
      kind,
      kindLabel: THOUGHT_NODE_TYPES[kind]?.label || '思路',
      title: item.title ?? '',
      quote: item.quote ?? '',
      idea: item.idea ?? '',
      steps: (item.steps ?? []).map(step => ({ action: step?.action ?? '', method: step?.method ?? '' })),
      parents: thoughtParents(item).filter(id => id === null || byId.has(id)),
    }
  }

  // Visit each parent before its children, including shared ancestors only once.
  const ordered = []
  if (node) {
    const seen = new Set()
    const visit = item => {
      if (seen.has(item.id)) return
      seen.add(item.id)
      for (const id of thoughtParents(item)) {
        if (byId.has(id)) visit(byId.get(id))
      }
      ordered.push(toContextNode(item))
    }
    visit(node)
  } else {
    ordered.push(...nodes.map(toContextNode))
  }

  const presentKinds = [...new Set(ordered.map(item => item.kind).filter(Boolean))]
  const payload = {
    scope: node ? 'node' : 'workspace',
    currentNode: node ? ordered.at(-1) : null,
    upstreamNodes: node ? ordered.slice(0, -1) : [],
    workspaceNodes: node ? [] : ordered,
    branchSummary: {
      presentKinds,
      missingKinds: Object.keys(THOUGHT_NODE_TYPES).filter(kind => !presentKinds.includes(kind)),
      hasApproach: presentKinds.includes('approach'),
      hasVerification: presentKinds.includes('verification'),
      nodeCount: ordered.length,
    },
    problemText,
    attachmentSummary,
  }
  const scope = node ? '用户说“这个思路”时通常指 currentNode。upstreamNodes 已按依赖顺序排列。' : 'workspaceNodes 是当前工作区可见的思路卡片。'
  const text = `【小墨参考上下文】${scope}\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\`\n`
  return { payload, text }
}

const THOUGHT_TYPE_QUESTIONS = {
  question: '引导用户明确这道小问要回答什么、交付什么，以及哪些约束会改变答案。可以问“你准备用什么结果来回答这一小问？”',
  evidence: '引导用户指出依据来自题干哪一句、附件哪一列或哪份资料，并解释它支撑哪项判断。可以问“这个数据的单位和覆盖范围是什么？”',
  unknown: '引导用户把疑问改写成可调查的问题，弄清它会影响哪项判断。可以问“如果先查清一件事，哪条信息最可能改变你的判断？”',
  assumption: '引导用户说清假设的适用条件和可能失效的情形。可以问“观察到什么现象时，你会修改这条假设？”',
  approach: '引导用户用已有依据解释做法，明确首个可执行步骤及其输入和输出。可以问“你准备先做哪一步，怎样判断这一步做完了？”',
  verification: '引导用户说明比较对象、判断标准以及结果会如何影响修正。可以问“出现什么结果时，你会回去改方案？”',
  note: '先回应批注里的具体想法，再引导用户挑出值得保留或继续追究的一点。可以问“这条批注提醒了你哪件容易忽略的事？”',
}

export function getThoughtTypePrompt(kind) {
  if (!Object.hasOwn(THOUGHT_TYPE_QUESTIONS, kind)) return ''
  return `当前卡片类型为「${THOUGHT_NODE_TYPES[kind].label}」。当用户在讨论这张卡片时，${THOUGHT_TYPE_QUESTIONS[kind]}结合当前卡片与上游依据，按需问一个具体的开放式问题，把完整解法留给用户探索。`
}

const EMPTY_THOUGHT_HINTS = {
  evidence: '可以先记下一条来自题干或附件的已知条件。',
  unknown: '可以先写下一个最想弄清的问题。',
  verification: '可以先记下一个检验方法，或已经观察到的结果。',
  note: '可以先在批注里写下一句想保留的想法。',
}

function hasThoughtStep(node) {
  return node.steps?.some(step => step?.action?.trim() || step?.method?.trim())
}

export function getThoughtMissingHint({ node = null, nodes = [], focusedCardIds = null }) {
  if (node?.kind === 'approach' && !hasThoughtStep(node)) return '可以先写下方案的第一步。'
  if (node?.kind === 'assumption') {
    const verificationIds = nodes.filter(item => item.kind === 'verification').map(item => item.id)
    if (!thoughtAncestors(nodes, verificationIds).some(item => item.id === node.id)) {
      return '可以想一想，怎样检验这个假设是否成立。'
    }
  }
  if (node) {
    if (node.idea?.trim() || node.quote?.trim() || hasThoughtStep(node)) return null
    return Object.hasOwn(EMPTY_THOUGHT_HINTS, node.kind) ? EMPTY_THOUGHT_HINTS[node.kind] : null
  }

  const scopeNodes = focusedCardIds ? nodes.filter(item => focusedCardIds.has(item.id)) : nodes
  if (scopeNodes.some(item => item.kind === 'approach') && !scopeNodes.some(item => item.kind === 'verification')) {
    return '可以补一条检验记录，想想怎样判断方案是否有效。'
  }
  return null
}

export function canLinkThoughtNode(nodes, parentId, childId) {
  const child = nodes.find(node => node.id === childId)
  if (!child || child.sourceQuestion || parentId === childId || thoughtParents(child).includes(parentId)) return false
  return parentId === null || (nodes.some(node => node.id === parentId) &&
    !thoughtAncestors(nodes, [parentId]).some(node => node.id === childId))
}

export function focusThoughtQuestion(nodes, questionId) {
  const byId = new Map(nodes.map(node => [node.id, node]))
  const otherQuestionIds = new Set(
    nodes.filter(node => node.kind === 'question' && node.id !== questionId).map(node => node.id),
  )
  const children = new Map()
  for (const node of nodes) {
    for (const id of thoughtParents(node)) {
      if (!children.has(id)) children.set(id, [])
      children.get(id).push(node.id)
    }
  }

  // Identify nodes belonging to other question branches so ancestor walks never leak another question.
  const otherQueue = [
    ...otherQuestionIds,
    ...nodes.filter(node => node.questionId && otherQuestionIds.has(node.questionId)).map(node => node.id),
  ]
  const otherBranch = new Set(otherQueue)
  for (let i = 0; i < otherQueue.length; i++) {
    for (const id of children.get(otherQueue[i]) || []) {
      if (id === questionId || otherBranch.has(id)) continue
      otherBranch.add(id)
      otherQueue.push(id)
    }
  }

  const seeds = [questionId]
  for (const node of nodes) {
    if (node.questionId !== questionId || node.id === questionId) continue
    const parents = thoughtParents(node).filter(id => id !== null && byId.has(id))
    if (parents.length > 0) {
      const ancestors = thoughtAncestors(nodes, [node.id])
      const hitsOther = ancestors.some(a => otherQuestionIds.has(a.id))
      const hitsCurrent = ancestors.some(a => a.id === questionId || a.questionId === questionId)
      if (hitsOther && !hitsCurrent) continue
    }
    seeds.push(node.id)
  }

  const queue = [...new Set(seeds)]
  const included = new Set(queue)
  for (let i = 0; i < queue.length; i++) {
    for (const id of children.get(queue[i]) || []) {
      if (included.has(id) || otherQuestionIds.has(id)) continue
      included.add(id)
      queue.push(id)
    }
  }

  // Include shared/global ancestors while stopping at other question branches.
  const upQueue = [...queue]
  const upSeen = new Set(upQueue)
  for (let i = 0; i < upQueue.length; i++) {
    const current = byId.get(upQueue[i])
    if (!current) continue
    for (const parentId of thoughtParents(current)) {
      if (parentId === null || upSeen.has(parentId) || !byId.has(parentId)) continue
      upSeen.add(parentId)
      if (otherQuestionIds.has(parentId) || (otherBranch.has(parentId) && !included.has(parentId))) continue
      included.add(parentId)
      upQueue.push(parentId)
    }
  }

  return nodes.filter(node => included.has(node.id))
}

function readNumber(token) {
  if (/^\d+$/.test(token)) return Number(token)
  const digits = '零一二三四五六七八九'
  const [tens, units] = token.split('十')
  return units === undefined ? digits.indexOf(tens) : (tens ? digits.indexOf(tens) : 1) * 10 + (units ? digits.indexOf(units) : 0)
}

export function buildThoughtProblem(text, sourceKind, pages) {
  const analysis = analyzeProblemText(text, sourceKind, pages)
  const lines = analysis.raw.split('\n')
  const titleLines = lines.slice(0, 8).map(line => line.trim()).filter(Boolean)
  const markdownTitle = titleLines[0]?.match(/^#\s+(.+)$/)?.[1]?.trim()
  const contestTitle = titleLines.find(line => /^[A-Z]\s*题[\s：:]+\S/.test(line) && line.length <= 72)
  const kicker = /全国大学生数学建模竞赛|高教社杯|^[(（]?\s*请先阅读/
  const sourceTitle = markdownTitle || contestTitle || analysis.title
  const title = kicker.test(sourceTitle) ? '' : sourceTitle.replace(/^([A-Z])\s*题[\s：:]+/, '$1 题 · ')
  const questions = []
  const seen = new Set()
  const lead = []
  let current = null

  for (const raw of lines) {
    const line = raw.trim().replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '')
    if (!line || /^--\s*(?:page_?number|\d+)\s+of\b/i.test(line)) continue
    if (current && /^(?:附录\s*[0-9一二三四五六七八九十A-Z]*|参考文献)(?=$|[\s：:、.．])/.test(line)) break
    const heading = line.match(/^(?:(?:子?问题|小问)\s*[（(]?\s*([0-9一二三四五六七八九十]+)(?=[\s：:、.．)）]|$)|第\s*([0-9一二三四五六七八九十]+)\s*小?问)\s*[）)]?\s*[：:、.．]?\s*(.*)$/)
    const number = heading ? readNumber(heading[1] || heading[2]) : NaN
    if (Number.isSafeInteger(number) && number > 0 && !seen.has(number)) {
      seen.add(number)
      current = { id: `source-question:${number}`, kind: 'question', questionNumber: number, title: `问题 ${number}`, sourceQuestion: true, content: [] }
      questions.push(current)
      if (heading[3]) current.content.push(heading[3])
    } else if (current) current.content.push(line)
    else if (line !== sourceTitle && !kicker.test(line)) lead.push(line)
  }

  const summary = (lead.join(' ') || questions[0]?.content.join(' ') || analysis.body || analysis.raw).replace(/\s+/g, ' ').trim()
  return {
    title,
    summary: summary.length > 220 ? `${summary.slice(0, 219)}…` : summary,
    questions: questions.map(({ content, ...question }) => {
      const quote = content.join('\n')
      return { ...question, quote, idea: quote, steps: [], refs: [] }
    }),
  }
}
