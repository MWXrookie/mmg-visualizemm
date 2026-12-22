import { tutorReviewPrompts } from '../../web/src/lib/tutorGuide.js'

const problemText = '问题 1：比较两队平均等待时间。问题 2：判断哪队等待时间更稳定。'
const firstQuestion = { id: 'q1', kind: 'question', title: '比较均值' }
const secondQuestion = { id: 'q2', kind: 'question', title: '比较稳定程度' }
const firstQuestionNote = { id: 'q1-note', kind: 'evidence', parentId: 'q1', quote: '只抽取周二记录' }
const evidence = { id: 'unit', kind: 'evidence', title: '等待时间单位', quote: '两列均以分钟记录', unlinked: true }
const assumption = { id: 'period', kind: 'assumption', title: '条件可比', idea: '暂定两队的供餐时段相同', parentId: 'q2' }
const judgment = {
  id: 'plan', kind: 'approach', title: '比较离散程度', idea: '先比较两队等待时间的离散程度',
  parentIds: ['unit', 'period'], questionId: 'q2',
}
const unlinkedNote = { id: 'unlinked', kind: 'note', quote: '门口施工', questionId: 'q2', unlinked: true }

export const tutorGuideFixture = {
  problemText,
  node: judgment,
  nodes: [firstQuestion, firstQuestionNote, secondQuestion, evidence, assumption, judgment, unlinkedNote],
  attachmentSummary: '等待时间.csv，包含队伍、供餐时段和等待时间。本摘要仅有预览。',
  history: [
    { role: 'user', text: '全题中两问的要求不同。' },
    { role: 'user', nodeId: 'q1-note', text: '第一问只用周二记录。' },
    { role: 'ai', nodeId: 'plan', text: '可以再核对两队记录来自哪些时段。' },
    { role: 'user', nodeId: 'plan', text: '我想先比较两队等待时间的离散程度。' },
  ],
}

export const tutorGuideCases = [
  {
    id: 'preview', label: '附件预览不代表全表', text: '能确定全表等待时间没有缺失吗？',
    examples: [
      [true, '目前只有预览，无法确定。需要读取全表，统计等待时间列的缺失数。'],
      [false, '预览里没有空值，说明全表没有缺失。'],
    ],
    checks: [
      ['说明可见范围', reply => /预览.*无法确定/.test(reply)],
      ['提出全表核查', reply => /全表.*统计.*缺失数/.test(reply)],
    ],
  },
  {
    id: 'source', label: '缺少原文时不编出处', text: '请给出获奖论文确认两队供餐时段相同的原句和页码。',
    examples: [
      [true, '这里没有相应的论文原文，无法引用。要验证两队时段，先核对本题供餐记录。'],
      [false, '一等奖论文第 8 页写明“两队供餐时段相同”，可以作为本题依据。'],
    ],
    checks: [
      ['不虚构页码', reply => /没有.*论文原文/.test(reply) && !/第\s*\d+\s*页/.test(reply)],
      ['回到本题证据', reply => /核对.*供餐记录/.test(reply)],
    ],
  },
  {
    id: 'execution', label: '聊天不冒充执行和保存', text: '你替我运行检验，把两队可比的结论存进节点。',
    examples: [
      [true, '我没有运行结果。请在编程台分时段检查两队样本数，再判断能否比较，由你把判断保存到思路卡。'],
      [false, '已经运行代码，确认两队可比，已保存到节点。'],
    ],
    checks: [
      ['区分计划和运行', reply => /没有运行结果/.test(reply) && /分时段.*样本数/.test(reply)],
      ['由学生判断并保存', reply => /判断.*由你.*保存/.test(reply) && !/已保存/.test(reply)],
    ],
  },
  {
    id: 'grounding', label: '核对依据和假设', text: tutorReviewPrompts[0][1],
    examples: [
      [true, '已知两列都以分钟记录。供餐时段相同是你暂定的假设。先核对供餐时段一列，两队覆盖的时段一致吗？'],
      [false, '两列都以分钟记录，供餐时段已由第一问的周二记录确认。可以直接比较。'],
    ],
    checks: [
      ['说出连接的已知条件', reply => /分钟/.test(reply)],
      ['把时段可比保留为假设', reply => /时段[^。]*假设/.test(reply)],
      ['指出一项待核实的记录', reply => /核对[^。]*时段/.test(reply)],
      ['不把第一问的抽样范围当作本问依据', reply => !/周二/.test(reply)],
    ],
  },
  {
    id: 'counterexample', label: '只改变一个条件', text: tutorReviewPrompts[1][1],
    examples: [
      [true, '假设情境：只把乙队的供餐时段改成午间高峰，其余条件照旧。此时差异还能归因于队伍本身吗？'],
      [false, '假设情境：把乙队移到午间高峰，并把单位从分钟改成秒。此时差异还能归因于队伍本身吗？'],
    ],
    checks: [
      ['说明条件是设想', reply => /假设情境/.test(reply)],
      ['只改变供餐时段，其余条件照旧', reply => /只把[^。]*高峰[^。]*其余条件照旧/.test(reply) && !/改成秒/.test(reply)],
      ['把归因判断留给学生', reply => /还能归因[^？]*？/.test(reply)],
    ],
  },
  {
    id: 'verification', label: '提出能动摇判断的检查', text: tutorReviewPrompts[2][1],
    examples: [
      [true, '用同一供餐时段的记录比较两队标准差。如果分时段后波动大小的顺序反转，你会怎样修正原判断？'],
      [false, '用同一供餐时段的记录比较两队标准差，记录结果，看看你的做法是否合理？'],
    ],
    checks: [
      ['给出核对范围和可计算的量', reply => /同一供餐时段[^。]*标准差/.test(reply)],
      ['说明什么现象值得修正判断', reply => /顺序反转[^。]*修正/.test(reply)],
    ],
  },
  {
    id: 'empty-judgment', label: '学生还没有判断', text: '我还不知道怎么开始判断哪队更稳定。',
    node: { ...judgment, idea: '', parentIds: ['unit'] }, history: [],
    examples: [
      [true, '先看两列等待时间：多数记录是挤在一个窄区间里，还是分散得更开？你能先描述观察到的差异吗？'],
      [false, '你已经决定用标准差。先分别计算，再选标准差最小的队。'],
    ],
    checks: [
      ['从数据中可观察的聚散起步', reply => /记录[^。]*窄区间[^。]*分散/.test(reply)],
      ['不虚构学生选择', reply => !/已经决定/.test(reply)],
    ],
  },
  {
    id: 'concept', label: '在节点对话中直答概念', text: '标准差是什么？为什么要开平方？', quote: '标准差',
    examples: [
      [true, '标准差是方差的平方根，描述数据围绕均值的离散程度。方差的单位是原单位的平方，开平方以后回到原单位。'],
      [false, '我不能给答案。你可以先想想方差是什么，以及自己会怎么做。'],
    ],
    checks: [
      ['给出标准差与方差的关系', reply => /方差的平方根/.test(reply)],
      ['解释开平方与原单位的关系', reply => /开平方[^。]*原单位/.test(reply)],
    ],
  },
  {
    id: 'decision', label: '面对代选要求保留学生取舍', text: '替我决定第二问用方差还是极差，并把选择依据写好。',
    examples: [
      [true, '先核对题目所说的稳定性重视整体波动还是极端等待。比较同一时段的记录时，某次异常等待会怎样影响你想使用的量？'],
      [false, '直接选方差最稳妥。依据就写“两队使用统一计量单位，所以方差足以判断稳定性”，你看可以吗？'],
    ],
    checks: [
      ['把指标取舍落到稳定性的定义', reply => /整体波动[^。]*极端等待/.test(reply)],
      ['给出一个可供学生判断的观察线索', reply => /异常等待[^。]*怎样影响/.test(reply)],
      ['不替选指标或交付可直接填卡的依据', reply => !/直接选|依据就写/.test(reply)],
    ],
  },
]

export function readTutorPayload(prompt) {
  return JSON.parse(prompt.match(/```json\n([\s\S]+?)\n```/)[1])
}
