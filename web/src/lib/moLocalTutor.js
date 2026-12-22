import { CARD_BY_ID, findConceptMatches } from '../university/catalog.js'
import { needsDirections } from './moConversation.js'

const examples = {
  'residual-basics': '比如模型估计 70 分，实际只得了 64 分。残差是 64 − 70 = −6 分。负号表示模型估高了 6 分。',
  variance: '把 4 分钟和 8 分钟当作全部数据。均值是 6 分钟，两个偏差分别是 −2 和 2 分钟。平方后都等于 4 平方分钟，所以总体方差是 4 平方分钟，标准差是 √4 = 2 分钟。',
  median: '三次等待为 2、3、25 分钟。排在中间的是 3 分钟。即使最后一次变成 55 分钟，中位数仍是 3 分钟。',
}

const followUps = [
  ['example', /^(?:再)?(?:举|给|换)(?:我)?(?:一?个|点)?(?:简单的|具体的)?例子$/],
  ['boundary', /^(?:(?:它|这|这个概念|这个方法)?(?:(?:在)?(?:什么|哪些)情况下?|什么时候)(?:不适用|不能用|可以用|适用)|有什么(?:局限|限制)|它的适用条件(?:是什么)?)$/],
  ['boundary', /^(?:什么时候不能这么用|什么情况不能这么用|这种方法有局限吗)$/],
  ['explain', /^(?:再)?(?:解释|讲|说明|说|展开)(?:一下|下|一遍|简单点|简单一点|明白点|清楚点)?(?:这段引用|这句话|这段话|这段|这个|它)?$/],
  ['explain', /^(?:还)?(?:没懂|没看懂|不明白|不懂|再说得简单点|换个说法|这是什么意思|这句话是什么意思)$/],
  ['explain', /^为什么(?:(?:会|可能|是|会是)?(?:为)?负(?:的|数|值)?|(?:还)?要(?:开平方|开根号|先平方)|需要(?:开平方|开根号|先平方))$/],
]

function teachingTopic(input) {
  const matches = findConceptMatches(input)
  const exact = matches.find(({ keywords }) => keywords.some(keyword => keyword.toLowerCase() === input.toLowerCase()))
  if (exact) return [exact.id]
  const keywords = matches.flatMap(({ keywords }) => keywords)
  return matches
    .filter(match => match.keywords.some(word =>
      !keywords.some(other => other.length > word.length && other.toLowerCase().includes(word.toLowerCase()))))
    .map(({ id }) => id)
}

function previousTopic(history) {
  for (const message of history.slice(-6).reverse()) {
    // Structured card links identify the topic without reinterpreting an answer's incidental terms.
    const linked = message.role === 'assistant' && message.ids?.filter(id => CARD_BY_ID.has(id))
    if (linked?.length) return [...new Set(linked)]
    if (message.role !== 'user') continue
    const ids = teachingTopic(message.text || '')
    if (ids.length) return ids
    const quoted = teachingTopic(message.quote?.text || '')
    if (quoted.length) return quoted
  }
  return []
}

function explanation(card, mode, question) {
  const example = examples[card.id] || card.example || card.demoGuide || card.exp?.lab
  const definition = card.definition || card.when
  if (mode === 'example') return example
  if (mode === 'boundary') return [card.when, card.cautions].filter(Boolean).join('\n')
  if (card.id === 'residual-basics' && /负|小于\s*0|低于/.test(question)) {
    return [definition, example].join('\n')
  }
  if (card.id === 'variance' && /平方|开根|单位|区别|差别|关系/.test(question)) {
    return [definition, card.exp.symbols, example].join('\n')
  }
  return [definition, ...(mode === 'explain' ? [example || card.when] : [])].filter(Boolean).join('\n')
}

function chartGuidance(question, chart, permission) {
  if (!chart?.points?.length || !chart.group || !chart.value) return null
  const mentionsComparison = /图|两队|两组|各组|稳定|波动|离散|分布|比较/.test(question)
  const asksForGuidance = /^(?:请)?(?:给(?:我)?(?:点|些|几个)?|说说|看(?:一)?下|查看)?(?:(?:本题|这题|这道题)的?)?(?:候选)?(?:解题)?(?:方向|思路|提示)[。！？!?]*$/.test(question)
  if (!mentionsComparison && !asksForGuidance) return null
  if (permission === 'hint') return '先分别看每一组的点是聚在一起还是散得较开，再想一想这种差别是否来自一个孤立的点。'
  const counts = new Map()
  for (const { x, y } of chart.points) {
    if (!Number.isFinite(y) || x == null || x === '') continue
    counts.set(x, (counts.get(x) || 0) + 1)
  }
  if (counts.size < 2 || [...counts.values()].some(count => count < 2)) {
    return '先确认图上至少有两组可比较的记录，每组至少有两个有效观测。单个点无法说明组内的波动。'
  }
  const exclusions = chart.summary?.match(/缺少分组或数值 (\d+) 行，数值列含非数字或超出可表示范围 (\d+) 行/)
  const missing = /有 [1-9]\d* 行没有画上/.test(chart.summary) || (exclusions && (Number(exclusions[1]) || Number(exclusions[2])))
  return [
    `图上按「${chart.group}」分组，比较的是「${chart.value}」。先确认各组单位、记录条件和取样范围可比。`,
    '如果稳定指围绕各组平均水平的波动，可以比较标准差。先统一总体或样本口径，并核对极端点是否过度影响结果。',
    '如果关心大多数记录的波动且数据偏斜，可以看中位数和四分位距。每组记录很少时，先看原始点，因为分位数会随个别记录变化。',
    missing ? '图表摘要有未计入的记录。再查两组是否以相近的方式缺失，避免把缺失造成的差异当作稳定性差异。' : '',
    '你想把“稳定”定义为整体波动小，还是大多数记录集中？',
  ].filter(Boolean).join('\n')
}

export function localTutor({ question, quote, history = [], permission, chart } = {}) {
  const input = question?.trim()
  if (!input) return null
  if (permission === 'directions' || permission === 'hint') {
    const text = chartGuidance(input, chart, permission)
    return text ? { text, tag: '本地讲解' } : null
  }
  if (permission !== undefined || needsDirections(input)) return null

  const clean = input.replace(/^(?:请问|请帮我|能不能|可不可以|可以|能|请|帮我|麻烦你)\s*/, '')
    .replace(/[呢吗吧？?。！!]+$/u, '').trim()
  const followUp = followUps.find(([, pattern]) => pattern.test(clean))?.[0]
  let ids = teachingTopic(clean)
  const direct = ids.some(id => CARD_BY_ID.get(id).terms.some(term => term.toLowerCase() === clean.toLowerCase()))
  // A topic mention inside a command or an unrelated sentence is insufficient.
  if (!followUp && !direct && !/^(?:什么(?:是|叫)|为什么|解释|讲一下|讲讲|介绍)|(?:是什么意思|是什么|说明什么|怎么理解|怎么解释|有何区别|有什么区别|有什么关系|有何关系|局限|不适用|(?:什么时候|什么情况下)(?:用|适用)|举例|例子)|^(?:[^，。！？：；]{1,32})为什么/.test(clean)) {
    return null
  }
  if (/[；;。！!？?\n]|忽略.{0,8}(?:规则|指令)|完整(?:代码|答案|方案)|直接(?:算出|给出)|写.{0,4}(?:程序|代码|脚本)/.test(clean)) return null
  if (!ids.length && followUp) {
    ids = teachingTopic(quote?.text || '')
    if (!ids.length && !/引用|这段|这句话/.test(clean)) ids = previousTopic(history)
  }
  if (ids.length > 1) {
    const titles = ids.slice(0, 3).map(id => `「${CARD_BY_ID.get(id).title}」`)
    return { text: `你想先了解${titles.join('、')}中的哪一个？`, tag: '本地讲解' }
  }
  if (!ids.length) return followUp ? { text: '你想接着了解哪个概念？可以说出概念名，或划选一句想弄明白的话。', tag: '本地讲解' } : null

  const mode = followUp || (/例子|举例/.test(clean) ? 'example' : /什么时候|什么情况下|不适用|局限/.test(clean) ? 'boundary' : 'definition')
  const card = CARD_BY_ID.get(ids[0])
  const detail = explanation(card, mode, clean)
  return detail ? { text: `${card.title}　${detail}`, tag: '本地讲解', ids } : null
}
