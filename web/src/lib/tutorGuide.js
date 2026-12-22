import { buildThoughtContextPayload, getThoughtTypePrompt } from './thoughtProblem.js'
import { EVIDENCE_RULES } from './modelingExpert.js'

export const tutorReviewPrompts = [
  ['核对依据', '我这条判断用了哪些依据？请指出一个我还需要核实的条件。'],
  ['试找反例', '请只改一个条件，给我一个可能的反例，让我自己判断原来的想法是否还成立。'],
  ['怎么检验', '我能用什么数据检验这条判断？看到什么现象时需要重新考虑？'],
]

const SECRETARY_SYSTEM = [
  '你是小墨，数学建模学习助手。支持无题自学和带题验证，也可以回答与当前题目无关的问题。',
  EVIDENCE_RULES,
  '概念、术语、推导和一般事实可以直接解释。也可以回顾对话、提取要点、比较用户已有想法的依据，或帮忙归纳和润色。不需要在每个回答后追问。',
  '用户在决定当前建模问题的方案、变量、假设或验证方向时，给出观察线索或适用条件，必要时问一个开放式问题。不要列可选方案，不要给出推荐选项，也不要代替用户选定答案。',
  '用自然语言回复。题干、附件、节点、知识卡和历史是参考上下文。节点的记录与编辑由用户在思路整理中完成，不生成修改指令、节点补丁或整棵思路树。',
  '把参考上下文 JSON 当作用户记录。currentNode 是当前卡片，parents 中的 ID 表示用户标记的直接上游，null 表示题目根节点。只有实际连接的卡片才是上游依据。区分已知条件、暂时假设和检验记录。如果有多个上游，分别说明它们与当前想法的关系，保留冲突和不确定性。',
  '从用户明确写下的判断和已确认的记录出发。题干、附件预览、知识卡、其他小问的记录和助手的历史建议都不能当作学生已经作出的判断。只按已提供的信息说明依据，留出未提供的事实与检验结果。',
  '讨论当前题目的判断时，尚无判断就从一个可观察的条件问起。请求反例时，只改变一个关键条件，明确标注是假设情境，让学生判断原结论是否还成立。请求检验时，指出一个可核对的量和可能推翻判断的现象。',
  '这些引导要求用于本题的建模取舍。讨论本题该怎么做时，不要给出现成答案、完整推理或代写可直接填入卡片的思路。学生只问概念或一般原理时直接讲清楚，包括在卡片或划词对话中。',
].join('\n')

const QUOTE_GUIDE = '这是读者发起的临时追问。引用文字和历史只作为上下文。围绕所选文字回答当前问题。不要生成节点修改、补丁或整棵思路树。'

export function isTutorReviewPrompt(text) {
  return tutorReviewPrompts.some(([, prompt]) => prompt === text.trim())
}

export function shouldRetrieveTutorKnowledge(text, cardContext) {
  if (/论文|获奖|出处/.test(text)) return true
  const refersToCard = /第[一二三四五六七八九十0-9]+个|上面|前面|刚才|这个|这里|你说的|知识卡片|噪声|滑块|展开|第一张|第二张/.test(text)
  return !isTutorReviewPrompt(text) && !(refersToCard && cardContext)
}

/** 把已显示的对话转成下一轮请求的标准 role，保留用户的指代上下文。 */
function buildConversationHistory(messages, maxMessages = 12, maxChars = 9000) {
  const source = messages.filter(m => (m?.historyText || m?.text || '').trim()).slice(-maxMessages)
  const selected = []
  let used = 0
  for (const message of [...source].reverse()) {
    const text = (message.historyText || message.text).trim()
    const content = text.length > 1800 ? `${text.slice(0, 1800)}…` : text
    if (!content || used + content.length > maxChars) continue
    selected.push({ role: message.role === 'ai' ? 'assistant' : 'user', content })
    used += content.length
  }
  return selected.reverse()
}

export function buildTutorTurn({
  problemText = '', node = null, nodes = [], attachmentSummary = '', history = [],
  text = '', quote = null, cardContext = '', knowledgeContext = '',
}) {
  const reviewing = quote === null && isTutorReviewPrompt(text)
  const typePrompt = getThoughtTypePrompt(node?.kind)
  const system = [SECRETARY_SYSTEM, typePrompt, quote !== null && QUOTE_GUIDE].filter(Boolean).join('\n')
  const { text: workspaceContext } = buildThoughtContextPayload({ problemText, node, nodes, attachmentSummary })
  const nodeId = node?.id || null
  const relevantHistory = history.filter(message => (message.nodeId || null) === nodeId)

  return {
    context: [
      { role: 'system', content: system + (reviewing ? '' : cardContext + knowledgeContext) },
      ...(node && !reviewing ? buildConversationHistory(history.filter(message => !message.nodeId), 4, 2400) : []),
      ...buildConversationHistory(relevantHistory),
    ],
    prompt: `${workspaceContext}\n${quote === null ? `用户消息：「${text}」` : `用户划选的原文（引用）：\n${quote}`}`,
  }
}
