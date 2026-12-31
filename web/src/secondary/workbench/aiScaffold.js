// 首版可选 AI 追问支架（纯函数部分）。
// 设计依据《中学建模工作台首版设计》「首版可选支架」与「AI 提示」：
// 学生主动请求时，仅发送当前环节、已审核的任务摘要及确认发送的简短摘录；返回一条追问或核验建议，
// 展示前检查输出；遇到直接代答、超时或未配置模型则回退到静态提示。AI 输出不写进学生判断，也不参与计算或完成判定。

export const AI_SCAFFOLD_KEY = 'mmg_secondary_ai_scaffold_v1'
export const AI_MODES = ['static', 'ai']
export const EXCERPT_LIMIT = 200
export const FOLLOW_UP_TIMEOUT_MS = 20000
export const MAX_FOLLOW_UP_CHARS = 160

export const FALLBACK_MESSAGES = {
  unconfigured: '当前未配置模型，已显示本步静态提示',
  timeout: '模型请求超时，已显示本步静态提示',
  failed: '模型请求未成功，已显示本步静态提示',
  spoiler: '模型回复过于直接，已回退为静态提示',
  format: '模型回复不符合追问格式，已回退为静态提示',
  empty: '模型没有返回内容，已显示本步静态提示',
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

// 默认只用静态提示；只有学生或教师主动开启后才会调用模型。
export function loadAiMode(storage) {
  try {
    const value = resolveStorage(storage)?.getItem(AI_SCAFFOLD_KEY)
    return AI_MODES.includes(value) ? value : 'static'
  } catch {
    return 'static'
  }
}

export function saveAiMode(mode, storage) {
  if (!AI_MODES.includes(mode)) return false
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    store.setItem(AI_SCAFFOLD_KEY, mode)
    return true
  } catch {
    return false
  }
}

// 当前环节学生已写下的内容，作为摘录的初始值；学生可以在发送前修改或删减。
export function stepExcerptSource(stepId, draft) {
  if (!draft) return ''
  const pick = (...keys) => keys.map((key) => (typeof draft[key] === 'string' ? draft[key].trim() : '')).filter(Boolean).join('\n')
  if (stepId === 'problem') return pick('problem')
  if (stepId === 'abstract') return pick('variableNotes', 'assumptions')
  if (stepId === 'model') return pick('model', 'modelReason')
  if (stepId === 'solve') return pick('manualCalculation')
  if (stepId === 'review') return pick('evidence', 'conclusion')
  return ''
}

export function limitExcerpt(text) {
  return String(text ?? '').replace(/\r/g, '').trim().slice(0, EXCERPT_LIMIT)
}

const STEP_TITLES = ['实际问题', '抽象成数学问题', '建立模型', '模型求解', '回到实际']

// 只包含三项：当前环节、已审核的任务摘要、学生确认发送的简短摘录。
export function buildFollowUpPayload({ caseData, step, excerpt }) {
  const title = STEP_TITLES[step] || ''
  return {
    step: '第 ' + (step + 1) + ' 步 · ' + title,
    caseSummary: [caseData.title, caseData.summary].filter(Boolean).join('：'),
    excerpt: limitExcerpt(excerpt),
  }
}

export const FOLLOW_UP_SYSTEM_PROMPT = [
  '你是中学数学建模课堂的提问助手。学生正在按五个环节完成一个课堂建模任务。',
  '请根据给出的当前环节、任务摘要和学生摘录，只提出 1 到 2 个简短的引导性问题或核验建议，帮助学生自己检查条件、单位、数据和依据。',
  '不要给出答案、计算结果、具体数值结论、方案选择或结论表述，不要替学生作出判断，也不要替学生撰写任何内容。',
  '回复不超过 120 个字，只输出问题或核验建议本身。',
].join('')

export function buildFollowUpMessages(payload) {
  return [
    { role: 'system', content: FOLLOW_UP_SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        '当前环节：' + payload.step,
        '任务摘要：' + payload.caseSummary,
        '学生确认发送的摘录：' + (payload.excerpt || '（未填写）'),
      ].join('\n'),
    },
  ]
}

// 发送预览中展示的文字，与实际发送的用户消息一致。
export function previewText(payload) {
  return buildFollowUpMessages(payload)[1].content
}

export function isModelConfigured(settings) {
  return Boolean(settings && String(settings.apiKey || '').trim() && String(settings.model || '').trim() && String(settings.baseUrl || '').trim())
}

const SPOILER_PATTERNS = [
  /所以\s*(应该|应当|可以|要|需)?\s*(选|选择|采用|用)/,
  /答案\s*(是|为|就是)/,
  /(最优|最佳|最好)\s*(的)?\s*(方案|选择|模型|结果)?\s*(是|为)/,
  /正确答案/,
  /结论\s*(是|为)/,
  /(应该|应当|建议)\s*(选择|选用|选|采用)/,
  /最终\s*(结果|答案)/,
  /(推荐|建议)\s*(方案|选择)/,
  /(甲|乙|丙)(超市|果园|批发)?\s*(更|最)?\s*(便宜|划算|合适|优)/,
  /(因此|所以|综上)[，,]?\s*(可以|能够)?\s*(得出|判断|确定)/,
  /参考答案/,
  /直接\s*(给出|告诉)/,
]

// 展示前检查模型输出：只接受 1–2 条简短的引导问题或核验建议。
export function validateAiFollowUp(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'empty' }
  const clean = text.replace(/\r/g, '').trim()
  if (clean.length > MAX_FOLLOW_UP_CHARS) return { ok: false, reason: 'format' }
  if (clean.includes(String.fromCharCode(96, 96, 96)) || /<[^>]+>/.test(clean)) return { ok: false, reason: 'format' }
  for (const pattern of SPOILER_PATTERNS) {
    if (pattern.test(clean)) return { ok: false, reason: 'spoiler' }
  }
  // 带单位或等号的具体数值通常是计算结果，例如「= 81 元」「120 元」「3.5 米」。
  if (/[=＝]\s*-?\d/.test(clean)) return { ok: false, reason: 'spoiler' }
  if (/-?\d+(\.\d+)?\s*(元|米|吨|斤|次|%|％)/.test(clean)) return { ok: false, reason: 'spoiler' }
  const lines = clean.split('\n').map((line) => line.replace(/^\s*(\d+[.、)]|[-*•])\s*/, '').trim()).filter(Boolean)
  if (lines.length > 2) return { ok: false, reason: 'format' }
  const sentences = clean.split(/(?<=[。！？?!])/).map((s) => s.trim()).filter(Boolean)
  if (sentences.length > 3) return { ok: false, reason: 'format' }
  const guiding = /[？?]/.test(clean) || /(检查|核对|想一想|思考|说明|比较|确认|看看|是否|哪些|哪一|怎样|如何|为什么)/.test(clean)
  if (!guiding) return { ok: false, reason: 'spoiler' }
  return { ok: true, text: clean }
}

// 统一处理一次请求的结果：返回可展示的追问，或回退原因与说明。
export function resolveFollowUpResult({ configured = true, error = null, timedOut = false, content = null } = {}) {
  if (!configured) return { ok: false, reason: 'unconfigured', message: FALLBACK_MESSAGES.unconfigured }
  if (timedOut) return { ok: false, reason: 'timeout', message: FALLBACK_MESSAGES.timeout }
  if (error) return { ok: false, reason: 'failed', message: FALLBACK_MESSAGES.failed }
  const checked = validateAiFollowUp(content)
  if (!checked.ok) return { ok: false, reason: checked.reason, message: FALLBACK_MESSAGES[checked.reason] || FALLBACK_MESSAGES.format }
  return { ok: true, text: checked.text }
}
