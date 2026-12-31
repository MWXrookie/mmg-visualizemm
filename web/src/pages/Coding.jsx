import React, { useEffect, useMemo, useRef, useState } from 'react'
import { getPyodide, runPython, onPyodideState } from '../lib/pyodide.js'
import { streamChat, chat, attachSummary, retrieveKnowledge, formatKnowledgeContext, trackUsage } from '../api.js'
import { IconDownload, IconSparkles, IconPlay, IconChart, IconTable, IconFile, IconZoomIn, IconBookmark, IconClip, IconInfo, IconClock, IconClose } from '../components/Icons.jsx'
import { SANITY_CHECK } from '../lib/modelingExpert.js'
import { codeQualityIssues, pythonCommentIndex } from '../lib/codeQuality.js'
import { useModalDismiss } from '../lib/useModalDismiss.js'
import { CODE_PRESENTATION_PROMPT } from '../lib/codePresentationPrompt.js'
import { PYTHON_ENVIRONMENT_PROMPT, runtimeRepairContext } from '../lib/pythonEnvironment.js'
import { buildThoughtProblem, focusThoughtQuestion, thoughtAncestors } from '../lib/thoughtProblem.js'
import { needsDirections } from '../lib/moIntent.js'
import { MoReminder, useCodingReminder } from '../components/MoReminder.jsx'

// Session-only, workspace-scoped snapshots survive switching between workstations.
const runSessions = new Map()

const HANDOFF_KEY = 'mmg_coding_handoff_v1'
const BLOCK_KIND_LABELS = { evidence: '已知', assumption: '假设', approach: '方案', verification: '检验', unknown: '待弄清', note: '批注' }
const IMPROVEMENT_INTENTS = ['修复当前报错', '优化图表配色与中文标签', '补充关键数值输出']
const OUTPUT_TABS = [
  { id: 'results', label: '结果与图表' },
  { id: 'params', label: '调参' },
  { id: 'guide', label: '代码导读' },
  { id: 'history', label: '历次运行' },
]

function groupGenerationBlocks(nodes, questions, blocks) {
  const groups = new Map(questions.map(node => [node.id, { id: node.id, title: node.title, indices: [] }]))
  const general = { id: null, title: '通用思路', indices: [] }
  const questionNumbers = new Map(questions.map(node => [String(node.questionNumber), node.id]))
  const byNumber = node => node.questionNumber == null ? null : questionNumbers.get(String(node.questionNumber))

  blocks.forEach((block, index) => {
    const ancestors = block.id ? thoughtAncestors(nodes, [block.id]) : []
    const linked = ancestors.filter(node => node.kind === 'question').map(node => node.id)
    const ownQuestion = block.questionId || byNumber(block)
    const inherited = ancestors.map(node => node.questionId || byNumber(node))
    const owners = linked.length ? linked : groups.has(ownQuestion) ? [ownQuestion] : inherited
    const matches = [...new Set(owners)].map(id => groups.get(id)).filter(Boolean)
    for (const group of matches.length ? matches : [general]) group.indices.push(index)
  })

  return [...groups.values(), general].filter(group => group.indices.length)
}

function matchingHandoffIndices(blocks, handoff) {
  const ids = new Set(handoff?.nodeIds || [])
  return new Set(blocks.flatMap((node, index) => ids.has(node.id) ? [index] : []))
}

const GEN_SYSTEM =
  '你是数学建模编程助手。用户在浏览器内 Pyodide 环境运行 Python，可按需加载 numpy / pandas / matplotlib / scipy / sklearn / statsmodels。\n' +
  '根据用户选择的建模环节与补充描述，生成一份完整、可直接运行的 Python 代码。要求：\n' +
  '1. 只用 Python 标准库和上述可加载库；不安装清单外的库。\n' +
  '2. matplotlib 必须 matplotlib.use(\'Agg\')，图表用 plt.savefig(\'/plot.png\') 保存，画布 figsize=(7,4)。\n' +
  '3. 关键结果用 print 输出（系数、R²、分类结果、统计表等），每个输出段前先 print 清楚中文标题。\n' +
  '4. **输出格式铁律**：完整 Python 代码必须放在一个 ```python 代码块中，代码块之外**不要输出任何文字**（不要解释、不要引导、不要提问、不要 Markdown 标题/列表/引用、不要"以下是代码"之类的话）。这是编程执行场景，用户点击了"生成代码"，请直接给出代码本身。\n' +
  '5. 代码开头必须用 Python 注释写 3-6 行"产出说明"，说明会读取哪些数据、会完成哪些分析、运行后会看到哪些输出。\n' +
  '6. 代码里的所有解释性注释/批注必须使用简体中文；可以保留 Python、pandas、NaN、R²、AIC 等必要术语，但要用中文说明它们在做什么。\n' +
  '7. 必须按这些中文区块组织代码：# ========== 0. 产出说明 ==========、# ========== 1. 可调参数 ==========、# ========== 2. 读取数据 ==========、# ========== 3. 数据检查 ==========、# ========== 4. 建模分析 ==========、# ========== 5. 输出结果 ==========、# ========== 6. 结果自检 ==========\n' +
  '8. 如果没有可调参数，也要保留"1. 可调参数"区块，并写注释说明"本代码暂无需要手动调整的参数"；如果有参数，用大写变量名在区块中声明，并用中文行内注释说明。\n' +
  '9. 如果涉及多张思路卡片或多个表格，不要把所有东西混成一段：用函数或清晰中文注释分块，每块 print 段落标题。\n' +
  '10. 如果需要多张图，请合成到一个 matplotlib figure 的多个子图里，并统一保存到 /plot.png；如果本题不需要图，也要用 print 输出清楚结果。\n' +
  '11. 代码内自带最小 Sanity：对结果做合理性检查（量纲/数量级/NaN/边界），异常时 print 警告而不是静默输出。\n' +
  '12. 数值计算、标准化、加权和排序使用未舍入值；只在最终展示时格式化小数。需要核对得分或误差时默认至少输出小数点后 9 位，不要将 round、.round() 或格式化后的值写回参与后续计算的变量。\n' +
  '13. 只实现题目明确规定和用户指定的分析。缺少关键取舍、数据或权重时，生成能执行的检查并输出待确认项，不擅自补值、选定模型或编造运行结果。运行成功也不能证明模型成立。\n' +
  SANITY_CHECK + CODE_PRESENTATION_PROMPT + PYTHON_ENVIRONMENT_PROMPT

const IMPROVE_SYSTEM =
  '保留用户的建模选择、数据来源和检验口径。未运行时不能声称已验证，不把修复程序当作验证模型。\n' +
  '你是 Python 代码优化助手。用户会给出一段数学建模 Python 代码，请改进它（修复错误、提高可读性与数值稳定性），并保留输出与 plt.savefig(\'/plot.png\')。\n' +
  '改进时重点检查：数值稳定性（除零/溢出/NaN）、量纲与单位、边界情形、结果数量级合理性——发现可疑结果在代码注释中标注"⚠ 检查"。\n' +
  '检查是否在标准化、加权、误差计算或排序之前提前舍入；计算保持未舍入值，round、.round() 和小数格式化仅用于最终展示，关键数值默认至少输出小数点后 9 位。\n' +
  '代码里的所有解释性注释/批注必须使用简体中文；不要把英文注释原样保留下来。\n' +
  '请尽量整理成这些中文区块：产出说明、可调参数、读取数据、数据检查、建模分析、输出结果、结果自检。\n' +
  '**输出格式铁律**：改进后的完整代码必须放在一个 ```python 代码块中，代码块之外**不要输出任何文字**（不要解释、不要 Markdown 格式、不要"改进后代码如下"之类的话）。\n' +
  SANITY_CHECK + CODE_PRESENTATION_PROMPT + PYTHON_ENVIRONMENT_PROMPT

const COMMENT_LOCALIZE_SYSTEM =
  '你是 Python 代码批注润色助手。你的任务只做一件事：把代码里的解释性注释/批注改成简体中文。\n' +
  '硬性要求：\n' +
  '1. 不要改任何可执行代码、变量名、函数名、导入、路径、数值、字符串、print 文案和数据处理逻辑。\n' +
  '2. 只改 # 后面的自然语言注释；英文段落标题、中英混杂注释也必须改成中文，不要保留英文句子。\n' +
  '3. Python、pandas、NaN、R²、AIC、CSV、/plot.png 等必要术语可以保留，但必须配中文解释。\n' +
  '4. 保留 # noqa、# type: ignore、# pylint、# fmt、编码声明等工具指令。\n' +
  '5. 完整代码必须放在一个 ```python 代码块中，代码块之外不要输出任何文字。'

const DATA_PROMPT =
  '\n【数据文件规则】\n' +
  '运行前系统会把已上传的表格附件写入 Pyodide 的 /data 目录，代码可以直接用 pandas.read_csv 读取。\n' +
  '必须优先读取 /data 下的真实 CSV 文件；禁止为了演示自行构造模拟 DataFrame。\n' +
  '如果发现缺少字段或文件，请 print 清楚缺少什么，并继续输出已有的数据检查结果。\n' +
  '解释性注释/批注必须使用简体中文；任何中文说明都必须写成 Python 注释（以 # 开头），不要把自然语言裸写在代码里。\n'

const GENERATION_FINISH_HINTS = {
  length: '达到模型输出长度或上下文上限，代码可能被截断',
  content_filter: '内容过滤提前终止生成',
  insufficient_system_resource: '模型服务资源不足，生成提前终止',
  aborted: '模型服务中断了生成',
  tool_calls: '模型转向工具调用，未完成代码输出',
}

/** 从 AI 输出中提取代码。
 * 兼容：标准代码块（```python / ```py / ```python3.11 等）、代码块未闭合（截断）、
 * 代码块外加解释文字，以及**模型不听话只输出 Markdown 文本**（代码被 Markdown 语法包裹、
 * 或根本没有代码块）——从 Markdown 里剥离语法后识别 Python 语句，避免报"无效代码"。 */
function extractCode(text) {
  if (!text) return ''
  let t = text.trim()

  // 0) 若整段被 ```markdown / ```text 等非 python 标记整体包裹，先剥掉外层
  const outer = t.match(/^```([a-zA-Z0-9_.-]*)\s*\n([\s\S]*?)\n```\s*$/)
  if (outer && /^(?:python(?:[0-9.]+)?|py)$/i.test(outer[1])) return stripNoise(outer[2])
  if (outer) t = outer[2].trim()

  // 1) 收集所有代码块（取最长的——模型可能在解释文字后给出主体代码）
  let best = ''
  const re = /```[a-zA-Z0-9_.-]*\s*\n?([\s\S]*?)```/g
  let m
  while ((m = re.exec(t)) !== null) {
    const block = m[1].trim()
    if (block.length > best.length) best = block
  }
  if (best) return stripNoise(best)

  // 2) 代码块未闭合（被截断）：从最后一个 ``` 之后取剩余内容
  const lastOpen = t.lastIndexOf('```')
  if (lastOpen >= 0) {
    const rest = t.slice(lastOpen + 3).replace(/^[a-zA-Z0-9_.-]*\s*\n?/, '').trim()
    if (rest) return stripNoise(rest)
  }

  // 3) 没有代码块：剥离 Markdown 语法后，提取 Python 代码段
  const cleaned = stripMarkdown(t)
  const seg = findPythonSegment(cleaned)
  if (seg) return seg
  return ''
}

/** 剥离 Markdown 语法（引用/列表/编号/行内代码/加粗/斜体/标题标记），尽量还原代码本貌 */
function stripMarkdown(t) {
  return t.split('\n').map((l) => {
    let s = l
    // 行首 Markdown 符号：> 引用、- * + 列表、1. 编号；保留 #，它在 Python 里是合法注释
    s = s.replace(/^>\s?/, '').replace(/^(\s*)[-*+]\s+/, '$1').replace(/^(\s*)\d+[.)]\s+/, '$1')
    // 行内代码 `x` → x。不要剥离 * / **，它们在 Python 里可能是乘法/幂运算。
    s = s.replace(/`([^`]*)`/g, '$1')
    return s
  }).join('\n')
}

function isToolComment(comment) {
  const s = comment.trim()
  return /^(!|-\*-|coding[:=]|noqa\b|type:\s*ignore\b|pylint\b|flake8\b|fmt:|pragma:|isort:|mypy:)/i.test(s)
}

function commentTextForLanguageScan(comment) {
  return String(comment || '')
    .replace(/\/[A-Za-z0-9_./-]+/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/\bSheet\d+\b/ig, ' ')
    .replace(/\b[A-Za-z_][A-Za-z0-9_]*_[A-Za-z0-9_]*\b/g, ' ')
    .replace(/\b(?:SiO2|Al2O3|Fe2O3|Na2O|K2O|CaO|MgO|PbO|BaO|CuO|P2O5|SO2|CO2|H2O|TiO2|MnO|SrO|SnO2)\b/g, ' ')
}

function needsChineseComment(comment) {
  const s = comment.trim()
  if (!s || isToolComment(s)) return false
  const scanText = commentTextForLanguageScan(s)
  const words = scanText.match(/[A-Za-z][A-Za-z-]{2,}/g) || []
  if (words.length === 0) return false
  const allowedWords = new Set([
    'python', 'pyodide', 'numpy', 'pandas', 'dataframe', 'matplotlib', 'scipy', 'sklearn',
    'csv', 'xlsx', 'json', 'png', 'plot', 'nan', 'inf', 'aic', 'bic', 'pca', 'svm', 'mcmc',
    'topsis', 'ahp', 'rfe', 'pls', 'pls-da', 'r2', 'noqa', 'type', 'ignore', 'pylint',
    'flake', 'fmt', 'pragma', 'isort', 'mypy', 'sheet',
  ])
  return words.some((w) => !allowedWords.has(w.toLowerCase()))
}

function codeCommentLanguageIssues(t) {
  const issues = []
  String(t || '').split('\n').forEach((line, i) => {
    const idx = pythonCommentIndex(line)
    if (idx < 0) return
    const comment = line.slice(idx + 1)
    if (needsChineseComment(comment)) issues.push(`第 ${i + 1} 行注释仍是英文：${comment.trim().slice(0, 40)}`)
  })
  return issues.slice(0, 6)
}

async function localizeCodeComments(codeText, settings) {
  const locallyLocalized = localizeCurrentKnownComments(codeText)
  const issues = codeCommentLanguageIssues(locallyLocalized)
  if (issues.length === 0) return { code: locallyLocalized, issues }
  const r = await chat(settings, [
    { role: 'system', content: COMMENT_LOCALIZE_SYSTEM },
    {
      role: 'user',
      content: `下面这段 Python 代码里还有英文注释，请只把注释改成中文，不要改代码逻辑。\n需要处理的位置：\n${issues.join('\n')}\n\n代码：\n\`\`\`python\n${locallyLocalized}\n\`\`\``,
    },
  ])
  const localized = extractCode(r.content || '')
  if (!localized) return { code: locallyLocalized, issues }
  return { code: localized, issues: codeCommentLanguageIssues(localized) }
}

function localizeCurrentKnownComments(codeText) {
  return String(codeText || '').split('\n').map((line) => {
    const idx = pythonCommentIndex(line)
    if (idx < 0) return line
    const comment = line.slice(idx + 1)
    if (isToolComment(comment)) return line
    const translated = localizeGuideText(comment)
    if (!translated || /^代码步骤\s+\d+$/.test(translated)) return line
    const trimmed = comment.trim()
    const section = trimmed.match(/^(=+\s*)(?:\d+[.、]?\s*)?.+?(\s*=+)$/)
    if (section) return `${line.slice(0, idx)}# ${section[1]}${translated}${section[2]}`
    if (!needsChineseComment(comment)) return line
    return `${line.slice(0, idx)}# ${translated}`
  }).join('\n')
}

function csvCell(v) {
  const s = String(v ?? '')
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function rowsToCsv(headers, rows) {
  const cols = headers || []
  const lines = [cols.map(csvCell).join(',')]
  for (const row of rows || []) {
    lines.push(cols.map((_, i) => csvCell(row?.[i] ?? '')).join(','))
  }
  return lines.join('\n')
}

function attachmentDataFiles(attachments) {
  const files = []
  for (const [attIdx, att] of (attachments || []).entries()) {
    if (att.status !== 'done' || att.type !== 'table') continue
    const sheets = att.sheets && att.sheets.length > 0
      ? att.sheets
      : [{ name: att.name || `sheet_${attIdx + 1}`, headers: att.headers || [], rows: att.rows || [] }]
    for (const [sheetIdx, sheet] of sheets.entries()) {
      const path = `/data/attachment_${attIdx + 1}_sheet_${sheetIdx + 1}.csv`
      files.push({
        path,
        label: `${att.name || `附件${attIdx + 1}`} / ${sheet.name || `表单${sheetIdx + 1}`}`,
        headers: sheet.headers || [],
        rows: sheet.rows || [],
        csv: rowsToCsv(sheet.headers || [], sheet.rows || []),
      })
    }
  }
  return files
}

function dataFilePrompt(files) {
  if (!files.length) return '\n【可用数据文件】当前没有可挂载的表格附件。\n'
  return '\n【可用数据文件】\n' + files.map((f) => {
    const headers = f.headers.slice(0, 18).join(' | ')
    return `- ${f.path}：${f.label}，${f.rows.length} 行，表头：${headers}`
  }).join('\n') + '\n'
}

function mountDataFiles(py, files) {
  if (!files.length) return
  try { py.FS.mkdir('/data') } catch { /* already exists */ }
  try {
    for (const name of py.FS.readdir('/data')) {
      if (name === '.' || name === '..' || name === 'manifest.txt') continue
      try { py.FS.unlink(`/data/${name}`) } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  py.FS.writeFile('/data/manifest.txt', files.map((f) => `${f.path}\t${f.label}`).join('\n'))
  for (const f of files) py.FS.writeFile(f.path, f.csv)
}

const uniq = (items) => Array.from(new Set(items.filter(Boolean)))

function matchAllGroups(text, re) {
  const out = []
  let m
  while ((m = re.exec(text)) !== null) out.push(m[1])
  return out
}

function localizeGuideText(text, index = 0) {
  const raw = String(text || '').trim()
  if (!raw) return ''
  const normalized = raw
    .replace(/^=+\s*/, '')
    .replace(/\s*=+$/, '')
    .replace(/^\d+[.、]\s*/, '')
    .trim()
  const lower = normalized.toLowerCase()
  const knownCommentTranslations = [
    [/^fallback:\s*create minimal dummy structure for sanity$/i, '兜底：创建最小示例结构用于结果自检'],
    [/^extract base id\s*\(leading digits only\)$/i, '提取基础编号（仅保留开头数字）'],
    [/^map weathering status/i, '根据文物编号映射风化状态'],
    [/^attach corrected (.+?) values? for downstream analysis$/i, (_m, name) => `附加校正后的 ${name} 值用于下游分析`],
    [/^strategy:\s*(.+)$/i, (_m, expr) => `策略：${expr}`],
    [/^sheet(\d+)\s+["“]?(.+?)["”]?\s+format example/i, (_m, n, name) => `Sheet${n} “${name}”格式示例`],
  ]
  for (const [re, value] of knownCommentTranslations) {
    const matched = normalized.match(re)
    if (matched) return typeof value === 'function' ? value(...matched) : value
  }
  if (!/[\u4e00-\u9fff]/.test(normalized)) {
    if (lower.includes('data') && /load|read|preliminary/.test(lower)) return '读取数据与初步检查'
    if (lower.includes('weathering') && /stratification|map|status/.test(lower)) return '匹配风化状态'
    if (lower.includes('composition') && /clean|missing|closure|extract/.test(lower)) return '清洗成分数据'
    if (lower.includes('weathering') && /effect|unweathered|severely|comparison/.test(lower)) return '识别风化影响'
    if (lower.includes('composition') && /correction|pre-weathering|estimate|shift/.test(lower)) return '估计风化前成分'
    if (/visuali[sz]ation|scatter|plot|chart|figure/.test(lower)) return '绘制结果图表'
    if (/summary|statistics|statistical/.test(lower)) return '汇总统计'
    if (/sanity|validation|quality|check/.test(lower)) return '结果自检'
    if (/model|analysis|fit|train|predict/.test(lower)) return '建模分析'
    if (/output|result|export/.test(lower)) return '输出结果'
    if (/parameter|config/.test(lower)) return '设置可调参数'
  }
  let out = normalized
    .replace(/\boutput\s+description\b/ig, '产出说明')
    .replace(/\bconfig(?:uration)?\b/ig, '配置')
    .replace(/\bparameters?\b/ig, '可调参数')
    .replace(/\bdata\s+load(?:ing)?\b/ig, '读取数据')
    .replace(/\bread\s+data\b/ig, '读取数据')
    .replace(/\bload\s+data\b/ig, '读取数据')
    .replace(/\bdata\s+quality\b/ig, '数据质量检查')
    .replace(/\bquality\s+check\b/ig, '数据质量检查')
    .replace(/\bdata\s+check\b/ig, '数据检查')
    .replace(/\bdata\s+clean(?:ing)?\b/ig, '数据清洗')
    .replace(/\bpreprocess(?:ing)?\b/ig, '数据预处理')
    .replace(/\bfeature\s+engineering\b/ig, '特征处理')
    .replace(/\bmodel(?:ing)?\s+analysis\b/ig, '建模分析')
    .replace(/\banalysis\b/ig, '分析')
    .replace(/\bmodel(?:ing)?\b/ig, '建模')
    .replace(/\btrain(?:ing)?\b/ig, '模型训练')
    .replace(/\bpredict(?:ion)?\b/ig, '预测')
    .replace(/\bsummary\s+statistics\b/ig, '汇总统计')
    .replace(/\bstatistics\b/ig, '统计')
    .replace(/\bvisuali[sz]ation\b/ig, '可视化')
    .replace(/\bplot(?:ting)?\b/ig, '绘图')
    .replace(/\bcharts?\b/ig, '图表')
    .replace(/\bfigures?\b/ig, '图表')
    .replace(/\bresult\s+output\b/ig, '输出结果')
    .replace(/\boutputs?\b/ig, '输出')
    .replace(/\bexport\b/ig, '导出')
    .replace(/\bsanity\s+check\b/ig, '结果自检')
    .replace(/\bvalidation\b/ig, '校验')
    .replace(/\bcheck\b/ig, '检查')
    .replace(/\bfallback\b/ig, '兜底')
    .replace(/\bcreate\s+minimal\s+dummy\s+structure\b/ig, '创建最小示例结构')
    .replace(/\bfor\s+sanity\b/ig, '用于结果自检')
    .replace(/\bextract\s+base\s+id\b/ig, '提取基础编号')
    .replace(/\bleading\s+digits\s+only\b/ig, '仅保留开头数字')
    .replace(/\bmap\s+weathering\s+status\b/ig, '映射风化状态')
    .replace(/\bweathering\s+status\b/ig, '风化状态')
    .replace(/\bformat\s+example\b/ig, '格式示例')
    .replace(/\bstrategy\b/ig, '策略')
    .replace(/\battach\b/ig, '附加')
    .replace(/\bcorrected\b/ig, '校正后')
    .replace(/\bvalues?\b/ig, '值')
    .replace(/\bdownstream\s+analysis\b/ig, '下游分析')
  out = out.replace(/\s+/g, ' ').trim()
  if (!/[A-Za-z]{3,}/.test(out)) return out
  return `代码步骤 ${index + 1}`
}

function codeIntentLines(c) {
  return c.split('\n')
    .map((line, i) => ({ raw: line.trim(), line: i + 1 }))
    .filter((item) => /^#\s*\S/.test(item.raw))
    .map((item) => ({ ...item, rawText: item.raw.replace(/^#\s*/, '').trim() }))
    .filter((item) => !/^(coding|python|matplotlib|utf-?8| -*-|=+)/i.test(item.rawText))
    .map((item, i) => ({
      text: localizeGuideText(item.rawText, i),
      line: item.line,
    }))
    .filter((item) => item.text)
    .slice(0, 5)
}

function codeSectionLines(c) {
  const items = []
  String(c || '').split('\n').forEach((line, i) => {
      const m = line.trim().match(/^#\s*=+\s*(?:\d+[.、]?\s*)?(.+?)\s*=+\s*$/)
      if (m) items.push({ raw: m[1].trim(), line: i + 1 })
    })
  return items
    .map((item, i) => ({ text: localizeGuideText(item.raw, i), line: item.line }))
    .filter((item) => item?.text)
    .slice(0, 8)
}

function summarizeGeneratedCode(c, chosen = [], files = []) {
  const codeText = String(c || '')
  const readPaths = uniq([
    ...matchAllGroups(codeText, /(?:read_csv|read_excel|read_json|open)\(\s*['"]([^'"]+)['"]/g),
    ...matchAllGroups(codeText, /Path\(\s*['"]([^'"]+)['"]\s*\)/g),
  ]).filter((p) => p.startsWith('/data') || p.includes('attachment_'))
  const plotPaths = uniq(matchAllGroups(codeText, /savefig\(\s*['"]([^'"]+)['"]/g))
  const plotSummary = inferPlotSummary(codeText, readPaths)
  const exportedPaths = uniq(matchAllGroups(codeText, /\.to_(?:csv|excel|json)\(\s*['"]([^'"]+)['"]/g))
  const touchedFiles = readPaths.map((p) => {
    const found = files.find((f) => f.path === p)
    return found ? `${found.label} (${p})` : p
  })
  const blockNames = chosen.map((b) => b.title).filter(Boolean)
  const sectionLines = codeSectionLines(codeText)
  const intentLines = codeIntentLines(codeText)
  const outputs = []
  if (/print\s*\(/.test(codeText)) outputs.push('运行输出：文字结论、指标或表格')
  if (plotPaths.length) outputs.push(`图表：${plotSummary.display || plotPaths.join('、')}`)
  if (exportedPaths.length) outputs.push(`文件：${exportedPaths.join('、')}`)
  if (!outputs.length) outputs.push('未检测到明确输出，建议先检查代码末尾是否有 print 或 savefig')
  const checks = []
  if (/dropna|fillna|isna|isnull|notna|replace\s*\(/.test(codeText)) checks.push('包含缺失值处理')
  if (/assert|raise\s+\w*Error|warning|警告|sanity|check|isfinite|np\.isnan|np\.isinf/i.test(codeText)) checks.push('包含结果检查或异常提示')
  if (/StandardScaler|MinMaxScaler|scale|normalize|归一化|标准化/i.test(codeText)) checks.push('包含标准化/归一化')
  if (plotSummary.fixedData) checks.push('固定数据绘图')
  return {
    blocks: blockNames.length ? blockNames : ['当前编辑器代码'],
    data: touchedFiles.length ? touchedFiles : (files.length ? ['代码未明显读取已上传表格'] : ['当前无上传表格']),
    sections: sectionLines.length ? sectionLines : (intentLines.length ? intentLines : ['代码已生成，建议先看注释和函数名确认分析步骤']),
    outputs,
    checks,
    plotSummary,
    hasPlotTarget: plotPaths.includes('/plot.png'),
    hasAnyPlot: plotPaths.length > 0,
    hasPrint: /print\s*\(/.test(codeText),
    hasSections: sectionLines.length >= 4,
  }
}

function extractFirstQuoted(text, patterns) {
  const s = String(text || '')
  for (const re of patterns) {
    const m = s.match(re)
    if (m && m[1]) return m[1].trim()
  }
  return ''
}

function firstNonEmpty(...items) {
  for (const item of items) {
    const s = String(item || '').trim()
    if (s) return s
  }
  return ''
}

function inferPlotSummary(codeText, readPaths = []) {
  const s = String(codeText || '')
  const kind = (
    /scatter\s*\(/i.test(s) ? '散点图' :
    /\bbarh?\s*\(/i.test(s) ? '柱状图' :
    /\bhist\s*\(/i.test(s) ? '直方图' :
    /\bimshow\s*\(|\bheatmap\s*\(/i.test(s) ? '热力图' :
    /\bpie\s*\(/i.test(s) ? '饼图' :
    /\bboxplot\s*\(/i.test(s) ? '箱线图' :
    /\bplot\s*\(/i.test(s) ? '折线图' :
    /\bstackplot\s*\(/i.test(s) ? '堆叠图' :
    '图表'
  )
  const title = extractFirstQuoted(s, [
    /(?:plt|ax|axs\[[^\]]+\]|axes\[[^\]]+\])\.(?:title|set_title|suptitle)\(\s*['"]([^'"]+)['"]/i,
    /title\s*=\s*['"]([^'"]+)['"]/i,
  ])
  const xLabel = extractFirstQuoted(s, [
    /(?:plt|ax|axs\[[^\]]+\]|axes\[[^\]]+\])\.(?:xlabel|set_xlabel)\(\s*['"]([^'"]+)['"]/i,
  ])
  const yLabel = extractFirstQuoted(s, [
    /(?:plt|ax|axs\[[^\]]+\]|axes\[[^\]]+\])\.(?:ylabel|set_ylabel)\(\s*['"]([^'"]+)['"]/i,
  ])
  const labels = uniq(matchAllGroups(s, /label\s*=\s*['"]([^'"]+)['"]/g)).slice(0, 4)
  const modelSignals = /\b(fit|predict|train|regress|cluster|classif|optimi[sz]e|solve|estimate)\b/i.test(s)
  const fixedSignals = /\b(np\.array|pd\.DataFrame|DataFrame\(|list\(|tuple\(|\[[^\n]{0,120}\])/.test(s) && !readPaths.length
  const dataMode = readPaths.length ? '读取附件数据' : modelSignals ? '模型/计算结果' : fixedSignals ? '固定数据' : '代码生成数据'
  const axisBits = [xLabel, yLabel].filter(Boolean)
  const short = firstNonEmpty(
    title && kind !== '图表' ? `${kind} · ${title}` : '',
    title && axisBits.length ? `${kind} · ${title}` : '',
    axisBits.length ? `${kind} · ${axisBits.join(' / ')}` : '',
    kind,
  )
  const detail = []
  if (title) detail.push(`标题：${title}`)
  if (xLabel) detail.push(`x轴：${xLabel}`)
  if (yLabel) detail.push(`y轴：${yLabel}`)
  if (labels.length) detail.push(`图例：${labels.join('、')}`)
  detail.push(`数据：${dataMode}`)
  return {
    kind,
    title,
    xLabel,
    yLabel,
    labels,
    dataMode,
    fixedData: dataMode === '固定数据',
    short,
    display: firstNonEmpty(short, detail.join(' · ')),
    detail,
  }
}

function detectTunableParams(c) {
  return String(c || '').split('\n').slice(0, 90).map((line, i) => {
    if (/^\s*#/.test(line)) return null
    const m = line.match(/^(\s*)([A-Z][A-Z0-9_]{1,30})\s*=\s*(-?\d+(?:\.\d+)?)\s*(#\s*(.+))?$/)
    if (!m) return null
    return {
      line: i,
      name: m[2],
      value: m[3],
      note: (m[5] || '').trim(),
      isInt: !m[3].includes('.'),
    }
  }).filter(Boolean).slice(0, 8)
}

function replaceTunableParam(c, param, value) {
  const lines = String(c || '').split('\n')
  const old = lines[param.line] || ''
  const m = old.match(/^(\s*)([A-Z][A-Z0-9_]{1,30})\s*=\s*(-?\d+(?:\.\d+)?)\s*(#.*)?$/)
  if (!m) return c
  lines[param.line] = `${m[1]}${m[2]} = ${value}${m[4] ? ` ${m[4].trim()}` : ''}`
  return lines.join('\n')
}

function resultOutputFromRun(output, error) {
  const text = String(output || '').trim()
  if (!error) return text
  return text.includes(error) ? text : [text, `运行中断：${error}`].filter(Boolean).join('\n\n')
}

/** 在（已剥离 Markdown 的）文本里定位 Python 代码：从首个 Python 语句行起，收集到末尾连续代码块 */
function findPythonSegment(t) {
  const lines = t.split('\n')
  let start = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^(import |from |def |class |# |[a-zA-Z_]\w*\s*=|plt\.|np\.|pd\.|fig\s*=|ax\s*=)/.test(lines[i])) {
      start = i
      break
    }
  }
  if (start < 0) return ''
  // 从起始行收集；若之后遇到 Markdown 分隔线/二级标题（## 等）则截断，避免混入解释文字
  const seg = []
  for (let i = start; i < lines.length; i++) {
    if (i > start && /^#{2,6}\s/.test(lines[i])) break
    if (i > start && /^\s*[-*_]{3,}\s*$/.test(lines[i])) break
    seg.push(lines[i])
  }
  const out = seg.join('\n').trim()
  return out || ''
}

/** 清理常见噪音：行号前缀（"1. xxx" / "1: xxx" / " 1| xxx"，代码展示类输出常见） */
function stripNoise(t) {
  const lines = t.split('\n')
  // 仅当几乎所有非空行都带行号时才剥离，避免误伤正常代码
  const nonEmpty = lines.filter((l) => l.trim() !== '')
  if (nonEmpty.length > 2) {
    const numbered = nonEmpty.every((l) => /^\s*\d+[.:|)\s]/.test(l))
    if (numbered) {
      return lines.map((l) => (l.trim() === '' ? l : l.replace(/^\s*\d+[.:|)\s]/, ''))).join('\n').trim()
    }
  }
  return t.trim()
}

const now = () => new Date().toTimeString().slice(0, 5)

function outWidthBounds() {
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth
  const max = Math.round(vw * 0.76)
  const roomForCode = Math.max(300, vw - 560)
  const min = Math.min(Math.max(Math.round(vw * 0.34), 380), roomForCode, max)
  return { min, max }
}

function clampOutWidthPx(px) {
  const { min, max } = outWidthBounds()
  return Math.round(Math.min(Math.max(px, min), max))
}

function normalizeOutWidthValue(v) {
  const s = String(v || '')
  if (s.endsWith('px')) return clampOutWidthPx(Number.parseFloat(s) || 0) + 'px'
  if (s.endsWith('%')) {
    const pct = Number.parseFloat(s)
    if (Number.isFinite(pct)) return Math.min(Math.max(pct, 42), 78) + '%'
  }
  return '50%'
}

export default function Coding({ settings, ws, patchWsAt, askMo, active = true, saveStatus = 'idle' }) {
  const codingReminder = useCodingReminder(ws?.id, active)
  const [code, setCode] = useState('')
  // TextMate only updates the inert display layer, never the editable DOM.
  const [highlight, setHighlight] = useState(null)
  const hl = useMemo(() => highlight ? highlight(code) : code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), [code, highlight])
  useEffect(() => {
    let active = true
    import('../lib/pythonHighlight.js').then(({ highlightPython }) => {
      if (active) setHighlight(() => highlightPython)
    }).catch(() => { /* Keep editable plain text if the local highlighting chunk cannot load. */ })
    return () => { active = false }
  }, [])
  const [log, setLog] = useState([])
  const [img, setImg] = useState(null)
  const [runHistory, setRunHistory] = useState([])
  const [historyImage, setHistoryImage] = useState(null)
  const [latestRun, setLatestRun] = useState(null)
  const [selectedRuns, setSelectedRuns] = useState(new Set())
  const [deletedRuns, setDeletedRuns] = useState(null)
  const [chartTitle, setChartTitle] = useState('')
  const [runTime, setRunTime] = useState('') // 最近一次运行完成时间
  const [runOutput, setRunOutput] = useState('') // 最近一次运行的输出（右侧结果区展示）
  const [running, setRunning] = useState(false)
  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')
  const [genOpen, setGenOpen] = useState(false)
  const genDismiss = useModalDismiss(genOpen && active, () => setGenOpen(false))
  const [moreOpen, setMoreOpen] = useState(false)
  const [editorFocused, setEditorFocused] = useState(false) // 工具栏「更多」菜单
  const moreMenuRef = useRef(null)
  useEffect(() => {
    if (!moreOpen) return
    const onOutside = (event) => { if (!moreMenuRef.current?.contains(event.target)) setMoreOpen(false) }
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setMoreOpen(false)
      moreMenuRef.current?.querySelector('button')?.focus()
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])
  const [genText, setGenText] = useState('')
  const [genPreview, setGenPreview] = useState(null) // AI 生成/改进的流式预览 {title, content}
  const [selected, setSelected] = useState(new Set())
  const [handoff, setHandoff] = useState(null)
  const handoffSelection = useRef(null)
  const [improveOpen, setImproveOpen] = useState(false)
  const [improvePreset, setImprovePreset] = useState('')
  const [improveText, setImproveText] = useState('')
  const improveDialog = useRef(null)
  const improvementUndo = useRef(null)
  const [pyState, setPyState] = useState('idle') // Pyodide 加载状态（首次下载提示）
  useEffect(() => onPyodideState(setPyState), [])
  const [params, setParams] = useState({ N: 40, NOISE: 0.2, DEGREE: 3 })
  const [outW, setOutW] = useState(() => {
    try { return normalizeOutWidthValue(localStorage.getItem('mmg_out_w_v1')) } catch { return '50%' }
  }) // 右侧栏宽度（可拖拽，默认 50%，历史窄宽度会自动拉回可用范围）
  const [outMax, setOutMax] = useState(false) // 产出区最大化
  const [outOpen, setOutOpen] = useState(false) // 运行输出展开
  const [outTab, setOutTab] = useState('results')
  const [imgModal, setImgModal] = useState(false) // 图表放大查看
  const chartZoomTrigger = useRef(null)
  const chartModalClose = useRef(null)
  useEffect(() => {
    if (!active || !imgModal) return
    chartModalClose.current?.focus({ preventScroll: true })
    const onKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); setImgModal(false) }
      if (event.key === 'Tab') { event.preventDefault(); chartModalClose.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (chartZoomTrigger.current?.isConnected) chartZoomTrigger.current.focus({ preventScroll: true })
    }
  }, [active, imgModal])
  useEffect(() => {
    const dialog = improveDialog.current
    if (!active || !improveOpen || !dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [active, improveOpen])
  const [genInfo, setGenInfo] = useState(null) // AI 生成/改进详情 {action, source, lines, time}
  const [activeCodeLine, setActiveCodeLine] = useState(null) // 导读定位到代码行时的短暂高亮
  const [chartInfo, setChartInfo] = useState(null) // 最近一次图表摘要
  const runTimer = useRef(null)
  const lineFlashTimer = useRef(null)
  const editRef = useRef(null)
  const logRef = useRef(null) // 输出日志容器（运行后自动滚到底）
  const codeRef = useRef(code)
  codeRef.current = code
  const wsIdRef = useRef(ws?.id || '')
  wsIdRef.current = ws?.id || ''
  const aiRequest = useRef(0)
  const aiPending = useRef(false)
  const runRequest = useRef(0)
  function beginAiRequest() {
    const request = ++aiRequest.current
    const workspaceId = wsIdRef.current
    aiPending.current = true
    return () => request === aiRequest.current && workspaceId === wsIdRef.current
  }
  function invalidateAiRequest() {
    aiRequest.current += 1
    if (!aiPending.current) return
    aiPending.current = false
    setRunning(false); setGenPreview(null)
  }
  useEffect(() => () => {
    aiRequest.current += 1
    runRequest.current += 1
    clearTimeout(runTimer.current)
  }, [])
  // 调参面板最新值引用：setParam 的 500ms 重算必须用最新参数（避免闭包旧值差 1 tick）
  const paramsRef = useRef(params)
  paramsRef.current = params

  /** 逻辑+显示层同步更新。
   * AI 生成、改进、中文化和调参属于离散操作，立即写回共享工作区，避免快速切页时丢失；
   * 工作区载入只更新本地编辑器，不能反向覆盖刚切换的数据。 */
  function applyCode(t, { persist = true } = {}) {
    if (t !== codeRef.current) improvementUndo.current = null
    codeRef.current = t
    setCode(t)
    if (editRef.current) editRef.current.textContent = t
    const sourceWsId = wsIdRef.current
    if (persist) patchWsAt?.(sourceWsId, { code: t })
  }

  function parseOutWidthPx(v) {
    const s = String(v || '')
    if (s.endsWith('px')) return Number.parseFloat(s) || 300
    if (s.endsWith('%')) return Math.round(window.innerWidth * (Number.parseFloat(s) || 0) / 100)
    return 300
  }

  /** 保留 DOM 光标，同时立即发布输入；innerText 保留原生 Enter 的 br/div 换行。 */
  function onEditInput(e) {
    if (aiPending.current) {
      invalidateAiRequest()
      pushLog('core', '已保留手工输入，本次 AI 回复不再应用；可重新生成或改进')
    }
    const editor = e.currentTarget
    let t = editor.innerText ?? editor.textContent ?? ''
    // Chromium 在末尾换行后附加一个占位 br 供光标落点使用，不属于代码。
    if (editor.lastChild?.nodeName === 'BR' && t.endsWith('\n')) t = t.slice(0, -1)
    codeRef.current = t
    setCode(t)
    patchWsAt?.(wsIdRef.current, { code: t })
  }

  /** 纯文本换行与缩进使用浏览器编辑事务，保留光标和原生撤销。 */
  function onKeyDownCode(e) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const shortcut = e.ctrlKey || e.metaKey
    if (shortcut && e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat && codeRef.current.trim()) doRun()
      return
    }
    const undo = improvementUndo.current
    if (shortcut && !e.shiftKey && e.key.toLowerCase() === 'z' && undo?.after === codeRef.current) {
      e.preventDefault()
      if (aiPending.current) invalidateAiRequest()
      applyCode(undo.before)
      setGenInfo(undo.genInfo)
      pushLog('core', '已撤销 AI 改进')
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      document.execCommand('insertText', false, '\n')
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      document.execCommand('insertText', false, '    ')
    }
  }

  /** 纯文本粘贴沿用浏览器编辑事务，保留多行内容和撤销记录。 */
  function onPasteCode(e) {
    e.preventDefault()
    const text = e.clipboardData?.getData('text/plain')
    if (!text) return
    document.execCommand('insertText', false, text)
  }

  function jumpToCodeLine(line) {
    const targetLine = Number(line)
    if (!Number.isFinite(targetLine) || targetLine <= 0 || !editRef.current) return
    const editor = editRef.current.closest('.editor')
    const body = editRef.current.closest('.code-body')
    if (!editor || !body) return
    const preStyle = getComputedStyle(editRef.current)
    const bodyStyle = getComputedStyle(body)
    const lineHeight = Number.parseFloat(preStyle.lineHeight) || 23
    const paddingTop = Number.parseFloat(bodyStyle.paddingTop) || 16
    const top = paddingTop + (targetLine - 1) * lineHeight
    editor.scrollTo({ top: Math.max(0, top - editor.clientHeight * 0.32), behavior: 'smooth' })
    editRef.current.focus({ preventScroll: true })
    setActiveCodeLine({ line: targetLine, top, height: lineHeight })
    window.clearTimeout(lineFlashTimer.current)
    lineFlashTimer.current = window.setTimeout(() => setActiveCodeLine(null), 1400)
  }

  const wsIdNow = ws?.id
  const breakdown = useMemo(() => (ws?.breakdown || []).filter(node => node.kind !== 'question'), [ws?.breakdown])
  const thoughtNodes = useMemo(() => {
    const sourceQuestions = buildThoughtProblem(ws?.problemText || '', ws?.problemSourceKind, ws?.problemPages).questions
    return [...sourceQuestions, ...(ws?.breakdown || [])]
  }, [ws?.problemText, ws?.problemSourceKind, ws?.problemPages, ws?.breakdown])
  const blockGroups = useMemo(() => genOpen
    ? groupGenerationBlocks(thoughtNodes, thoughtNodes.filter(node => node.kind === 'question'), breakdown)
    : [], [genOpen, thoughtNodes, breakdown])
  const handoffIndices = useMemo(() => matchingHandoffIndices(breakdown, handoff), [breakdown, handoff])
  const selectedQuestion = handoff && selected.size && [...selected].every(index => handoffIndices.has(index))
    ? handoff.questionTitle : ''
  const attachments = ws?.attachments || []
  const dataFiles = useMemo(() => attachmentDataFiles(attachments), [attachments])

  const lines = useMemo(() => code.split('\n'), [code])
  const gutter = useMemo(() => lines.map((_, i) => i + 1).join('\n'), [lines])

  // 工作区切换 → 载入该工作区已保存的代码
  useEffect(() => {
    invalidateAiRequest(); setGenOpen(false); setImproveOpen(false)
    improvementUndo.current = null
    handoffSelection.current = null
    runRequest.current += 1
    setRunning(false)
    clearTimeout(runTimer.current)
  }, [wsIdNow])
  useEffect(() => {
    if (!wsIdNow || !ws || ws.id !== wsIdNow) return
    applyCode(ws.code || '', { persist: false })
    const session = runSessions.get(wsIdNow)
    const latest = session?.latest || session?.records?.[0] || null
    setLatestRun(latest); setSelectedRuns(new Set()); setDeletedRuns(null)
    setRunHistory(session?.records || []); setHistoryImage(null); setImgModal(false); setOutTab('results')
    setHandoff(null); setGenText('')
    setLog([]); setImg(null); setError(''); setChartTitle(''); setChartInfo(null); setRunOutput(''); setRunTime(''); setGenInfo(null); setOutOpen(false); setSelected(new Set())
    if (latest) { setImg(latest.img || null); setError(latest.error || ''); setRunOutput(resultOutputFromRun(latest.output, latest.error)); setRunTime(new Date(latest.startedAt).toTimeString().slice(0, 8)); setBusyAction('运行'); setOutOpen(Boolean(latest.error)) }
  }, [wsIdNow, ws?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!wsIdNow) return
    let raw = null
    let next = null
    try {
      raw = sessionStorage.getItem(`${HANDOFF_KEY}:${wsIdNow}`)
      const value = JSON.parse(raw)
      if (typeof value?.questionId === 'string' && typeof value.questionTitle === 'string' && Array.isArray(value.nodeIds)) {
        const question = thoughtNodes.find(node => node.kind === 'question' && node.id === value.questionId)
        if (question) {
          const eligible = new Set(focusThoughtQuestion(thoughtNodes, question.id).map(node => node.id))
          next = { ...value, questionTitle: question.title, nodeIds: value.nodeIds.filter(id => eligible.has(id)) }
        }
      }
    } catch (error) {
      console.warn('无法读取编程接力信息', error)
    }
    const previous = handoffSelection.current
    const questionTitle = next?.questionTitle
    const nodeKey = JSON.stringify(next?.nodeIds)
    handoffSelection.current = { workspaceId: wsIdNow, raw, breakdown, active, questionTitle, nodeKey }
    const handoffChanged = previous?.workspaceId !== wsIdNow || previous.raw !== raw ||
      previous.questionTitle !== questionTitle || previous.nodeKey !== nodeKey
    if (handoffChanged || (next && active && !previous.active)) {
      setHandoff(next)
      setSelected(matchingHandoffIndices(breakdown, next))
      if (handoffChanged && next) setGenText('')
    } else if (previous.breakdown !== breakdown) {
      setSelected(current => {
        const ids = new Set([...current].map(index => previous.breakdown[index]?.id).filter(Boolean))
        return matchingHandoffIndices(breakdown, { nodeIds: ids })
      })
    }
  }, [active, wsIdNow, breakdown, thoughtNodes])

  function dismissHandoff() {
    try {
      sessionStorage.removeItem(`${HANDOFF_KEY}:${wsIdNow}`)
      Object.assign(handoffSelection.current, { raw: null, questionTitle: undefined, nodeKey: undefined })
    } catch (error) {
      console.warn('无法清除编程接力信息', error)
    }
    setHandoff(null)
  }

  function pushLog(cls, text) {
    setLog((prev) => [...prev, { time: now(), cls, text }])
  }

  async function doRun(overrides = {}) {
    if (running) return
    const currentCode = codeRef.current
    if (!currentCode.trim()) {
      setError('先输入代码，再点运行')
      return
    }
    setBusyAction('运行')
    const P = { ...params, ...overrides }
    const request = ++runRequest.current
    const sourceWsId = wsIdRef.current
    const sourceCode = codeRef.current
    const session = runSessions.get(sourceWsId) || { next: 1, records: [] }
    runSessions.set(sourceWsId, session)
    const runNumber = session.next++
    const startedAt = new Date().toISOString()
    // A new handoff changes the selection, not the provenance of code already in the editor.
    const questionTitle = genInfo?.generatedCode === sourceCode ? genInfo.questionTitle : ''
    const runSource = { number: runNumber, startedAt, code: sourceCode, questionTitle }
    const recordRun = result => {
      const record = { ...runSource, status: result.error ? 'error' : 'done', ...result }
      session.latest = record
      session.records = [record, ...session.records]
      setLatestRun(record); setRunHistory(session.records)
    }
    const ownsRequest = () => request === runRequest.current && sourceWsId === wsIdRef.current
    const isCurrent = () => ownsRequest() && sourceCode === codeRef.current
    const runSummary = summarizeGeneratedCode(code, [{ title: '当前代码' }], dataFiles)
    const plotSummary = runSummary.plotSummary || inferPlotSummary(code, [])
    setLatestRun({ ...runSource, status: 'running' })
    setRunning(true); setError(''); setImg(null); setRunOutput('本次运行中，请稍候…'); setRunTime('')
    pushLog('core', '$ python3 main.py')
    // 首次运行需下载 Pyodide 运行时（约 10MB），给用户明确提示
    if (pyState !== 'ready') {
      pushLog('core', '⏳ 首次运行需下载 Python 运行环境（约 10MB，仅一次），请稍候…')
    }
    try {
      // 注入调参变量到 Pyodide 全局命名空间（代码中可直接使用 N / NOISE / DEGREE）
      const py = await getPyodide()
      if (!isCurrent()) return
      mountDataFiles(py, dataFiles)
      if (dataFiles.length > 0) pushLog('core', `已挂载附件数据：${dataFiles.map((f) => f.path).join('，')}`)
      py.runPython(`N = ${P.N}\nNOISE = ${P.NOISE}\nDEGREE = ${P.DEGREE}`)
      const r = await runPython(sourceCode, { isCurrent })
      if (!isCurrent() || !r) return
      trackUsage({ workspaceId: ws?.id, page: 'coding', action: r.error ? 'code_error' : 'code_run', target: r.img ? 'with_plot' : 'text_only' })
      recordRun({ img: r.img, output: r.output || '', error: r.error || '', title: plotSummary.display || '运行结果图表' })
      codingReminder.recordRun(r.error)
      setRunOutput(resultOutputFromRun(r.output, r.error))
      if (r.error) { setError(r.error); setOutOpen(true) }
      const out = (r.output || '').trim()
      if (out) {
        for (const ln of out.split('\n')) pushLog(ln.startsWith('===') || /错误|Error/i.test(ln) ? 'err' : 'ok', ln)
      }
      if (r.img) {
        setImg(r.img)
        setChartInfo(plotSummary)
        setChartTitle(plotSummary.display || plotSummary.short || '运行结果图表')
        pushLog('ok', '✓ 图表已生成 → /plot.png')
      } else {
        setChartInfo(plotSummary)
        setChartTitle(plotSummary.display || '本次未生成图像')
      }
      pushLog(r.error ? 'err' : 'ok', (r.error ? '运行结束，但代码有错误 ' : '运行完成 ') + new Date().toTimeString().slice(0, 8))
    } catch (e) {
      if (!isCurrent()) return
      codingReminder.recordRun(null)
      trackUsage({ workspaceId: ws?.id, page: 'coding', action: 'code_error', target: 'runtime_exception' })
      recordRun({ img: null, output: '', error: e.message, title: '运行失败' })
      setRunOutput(resultOutputFromRun('', e.message)); setOutOpen(true)
      setError(e.message)
      pushLog('err', '运行失败：' + e.message)
    } finally {
      if (!ownsRequest()) return
      setRunning(false)
      if (!isCurrent()) {
        setLatestRun({ ...runSource, status: 'stale' })
        setRunOutput('代码已修改，本次旧运行结果未应用；请重新运行当前代码')
        pushLog('core', '代码已修改，旧运行结果不再应用；请运行当前代码')
        return
      }
      setRunTime(new Date().toTimeString().slice(0, 8))
      // 日志自动滚到底，让用户看到最新输出
      requestAnimationFrame(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight })
    }
  }

  // 调参即重算（防抖；用最新参数而非渲染闭包快照）
  function setParam(key, val) {
    const next = { ...paramsRef.current, [key]: val }
    setParams(next)
    clearTimeout(runTimer.current)
    runTimer.current = setTimeout(() => doRun(next), 500)
  }

  function deleteSelectedRuns() {
    const session = runSessions.get(wsIdRef.current)
    if (!session || !selectedRuns.size) return
    const removed = session.records.filter(record => selectedRuns.has(record.number))
    session.records = session.records.filter(record => !selectedRuns.has(record.number))
    setRunHistory(session.records); setSelectedRuns(new Set())
    setDeletedRuns({ workspaceId: wsIdRef.current, records: removed })
    if (historyImage && selectedRuns.has(historyImage.number)) { setImgModal(false); setHistoryImage(null) }
  }
  function undoDeletedRuns() {
    if (!deletedRuns || deletedRuns.workspaceId !== wsIdRef.current) return
    const session = runSessions.get(wsIdRef.current)
    const keep = new Map(session.records.map(record => [record.number, record]))
    for (const record of deletedRuns.records) keep.set(record.number, record)
    session.records = [...keep.values()].sort((a, b) => b.number - a.number)
    setRunHistory(session.records); setDeletedRuns(null)
  }

  /** 产出区最大化/还原（一键切换宽度，优先看结果时用） */
  function toggleOutMax() {
    setOutMax((m) => {
      const v = !m
      const w = v ? '78%' : '50%'
      setOutW(w)
      try { localStorage.setItem('mmg_out_w_v1', w) } catch { /* ignore */ }
      return v
    })
  }

  function setOutWidth(px) {
    const v = clampOutWidthPx(px) + 'px'
    setOutW(v)
    try { localStorage.setItem('mmg_out_w_v1', v) } catch { /* ignore */ }
  }

  /** 右侧栏拖拽调宽（代码区 / 产出区左右分栏） */
  function onSplitDrag(e) {
    e.preventDefault()
    const move = (ev) => {
      setOutWidth(window.innerWidth - ev.clientX - 60)
    }
    const up = () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
  }

  function onSplitKeyDown(e) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const cur = parseOutWidthPx(outW)
    const step = e.shiftKey ? 48 : 16
    if (e.key === 'ArrowLeft') setOutWidth(cur - step)
    else if (e.key === 'ArrowRight') setOutWidth(cur + step)
    else if (e.key === 'Home') setOutWidth(outWidthBounds().min)
    else if (e.key === 'End') setOutWidth(window.innerWidth * 0.68)
  }

  function requestDirections(intent, questionTitle) {
    if (!needsDirections(intent)) return false
    setGenOpen(false)
    if (askMo) {
      const quote = questionTitle ? { source: '编程台 · 当前小问', text: questionTitle } : null
      askMo(quote, intent.trim())
    } else {
      setError('请打开小墨，确认本次是否查看解题方向。')
    }
    return true
  }

  async function generateCode(indices = selected, questionTitle = '', goal = genText) {
    if (running) return
    if (requestDirections(goal, questionTitle)) return
    setBusyAction('AI生成')
    if (!settings.apiKey) return setError('请先在「模型设置」配置 API Key')
    const chosen = breakdown.filter((_, i) => indices.has(i))
    if (chosen.length === 0) return setError('请至少选择一张思路卡片')
    trackUsage({ workspaceId: ws?.id, page: 'coding', action: 'code_generate', target: String(chosen.length) })
    setGenOpen(false); setBusyAction('AI生成'); setRunning(true); setError('')
    const isCurrent = beginAiRequest()
    const blocksDesc = chosen.map((b) => {
      const idea = typeof b.idea === 'string' ? b.idea : (b.body || '')
      const steps = (b.steps || []).map((s) => {
        const action = typeof s.action === 'string' ? s.action : (s.label || '')
        const method = typeof s.method === 'string' ? s.method : (s.desc || '')
        return `要怎么做：${action}；怎么实现：${method}`
      }).join('；')
      const kindLabel = BLOCK_KIND_LABELS[b.kind] || '思路'
      return `【${kindLabel} · ${b.title}】\n题目依据：${b.quote || '（无）'}\n核心内容：${idea || '（无）'}\n${steps || '步骤：（无）'}`
    }).join('\n\n')
    const summary = attachSummary(attachments)
    // 题目全文注入：让 AI 生成代码时能读到完整题干（不只思路卡片+附件摘要）
    const problemCtx = (ws?.problemText || '').trim() ? `【完整题目】\n${ws.problemText}\n\n` : ''
    const questionCtx = questionTitle ? `当前小问：${questionTitle}\n\n` : ''
    const user = `${problemCtx}${questionCtx}建模思路卡片：\n${blocksDesc}\n\n${summary ? `数据附件摘要：\n${summary}\n\n` : ''}${dataFilePrompt(dataFiles)}\n产出目标：${goal || '请根据所选思路卡片，自动决定需要输出的文字结果、表格结果和图表结果，并在代码开头注释说明。'}`
    setLog((prev) => [...prev, { time: now(), cls: 'core', text: '✨ AI 生成代码中…' }])
    setGenPreview({ title: '✨ AI 生成代码中…（实时输出）', content: '' })
    try {
      let content = ''
      let finishReason = null
      // 检索材料只作实现参考，建模取舍以题目和用户输入为准。
      const hits = await retrieveKnowledge(blocksDesc || goal, settings, 3)
      if (!isCurrent()) return
      const kbContext = formatKnowledgeContext(hits)
      const msgs = [
        { role: 'system', content: GEN_SYSTEM + DATA_PROMPT + kbContext },
        { role: 'user', content: user },
      ]
      try {
        await streamChat(settings, msgs, {
          onDelta: (t) => { content = t; if (isCurrent()) setGenPreview((p) => (p ? { ...p, content: t } : p)) },
          onFinish: (reason) => { finishReason = reason },
        })
        if (!isCurrent()) return
      } catch (e) {
        if (!isCurrent()) return
        // 流式失败：降级为非流式重试（去掉 RAG 上下文，减小失败面）
        const r = await chat(settings, [
          { role: 'system', content: GEN_SYSTEM + DATA_PROMPT },
          { role: 'user', content: user },
        ])
        if (!isCurrent()) return
        content = r.content || ''
        finishReason = r.finishReason || null
      }
      if (!content.trim() && (!finishReason || finishReason === 'stop')) {
        // 流式返回空：再次非流式重试
        const r = await chat(settings, [
          { role: 'system', content: GEN_SYSTEM + DATA_PROMPT },
          { role: 'user', content: user },
        ])
        if (!isCurrent()) return
        content = r.content || ''
        finishReason = r.finishReason || null
      }
      const interrupted = Boolean(finishReason && finishReason !== 'stop')
      const finishHint = interrupted ? (GENERATION_FINISH_HINTS[finishReason] || `模型以 ${finishReason} 结束，代码可能不完整`) : ''
      let c = extractCode(content)
      if (c) {
        let issues = codeQualityIssues(c)
        if (!interrupted && issues.length > 0) {
          setLog((prev) => [...prev, { time: now(), cls: 'core', text: `生成代码有语法风险，正在自动修复：${issues.join('；')}` }])
          try {
            const repaired = await chat(settings, [
              {
                role: 'system',
                content: IMPROVE_SYSTEM + DATA_PROMPT + '\n这次只做语法与可运行性修复，必须保留真实 /data CSV 读取路径，必须输出一个 ```python 代码块。',
              },
              {
                role: 'user',
                content: `下面代码疑似不能直接运行，请修复这些问题：\n${issues.join('\n')}\n\n代码：\n\`\`\`python\n${c}\n\`\`\``,
              },
            ])
            if (!isCurrent()) return
            const fixed = extractCode(repaired.content || '')
            if (fixed && codeQualityIssues(fixed).length <= issues.length) {
              c = fixed
              issues = codeQualityIssues(c)
            }
          } catch (repairError) {
            if (!isCurrent()) return
            setLog((prev) => [...prev, { time: now(), cls: 'err', text: `自动修复失败：${repairError.message}` }])
          }
        }
        const commentIssues = codeCommentLanguageIssues(c)
        if (!interrupted && commentIssues.length > 0) {
          setLog((prev) => [...prev, { time: now(), cls: 'core', text: '检测到英文代码批注，正在自动改成中文…' }])
          try {
            const localized = await localizeCodeComments(c, settings)
            if (!isCurrent()) return
            c = localized.code
            issues = codeQualityIssues(c)
            if (localized.issues.length > 0) {
              setLog((prev) => [...prev, { time: now(), cls: 'err', text: `仍有少量批注建议人工检查：${localized.issues.join('；')}` }])
            }
          } catch (localizeError) {
            if (!isCurrent()) return
            setLog((prev) => [...prev, { time: now(), cls: 'err', text: `批注中文化失败：${localizeError.message}` }])
          }
        }
        applyCode(c)
        setGenInfo({ action: '生成', questionTitle, generatedCode: c, source: chosen.map((b) => b.title).join('、') || '未选思路卡片', lines: c.split('\n').length, time: now(), summary: summarizeGeneratedCode(c, chosen, dataFiles) })
        setSelected(new Set()); setGenText('')
        if (interrupted) {
          setError(`生成未完成：${finishHint}。已保留当前代码供检查，请勿将其视为可运行结果。`)
          setLog((prev) => [...prev, { time: now(), cls: 'err', text: `生成未完成（${finishReason}）：${finishHint}${issues.length ? `；${issues.join('；')}` : ''}` }])
        } else {
          setLog((prev) => [...prev, { time: now(), cls: issues.length ? 'err' : 'ok', text: issues.length ? `代码已生成，但仍建议先检查：${issues.join('；')}` : '✓ 代码已生成，点击「运行」执行' }])
        }
      } else {
        if (interrupted) setError(`生成未完成：${finishHint}。模型没有返回可保存的代码。`)
        // 诊断：AI 返回内容长度 + 前 200 字符，帮助区分"空返回"与"格式不符"
        const preview = (content || '').trim()
        const snippet = preview ? preview.slice(0, 200).replace(/\n/g, '⏎') : '（空）'
        setLog((prev) => [...prev, { time: now(), cls: 'err', text: `${interrupted ? `生成未完成（${finishReason}）。` : ''}AI 未返回有效代码。返回内容 ${preview.length} 字符，开头：${snippet}` }])
        if (preview) setGenPreview({ title: '⚠️ AI 返回内容（未解析为代码）', content: preview })
      }
    } catch (e) {
      if (!isCurrent()) return
      setError(e.message)
      setLog((prev) => [...prev, { time: now(), cls: 'err', text: '生成失败：' + e.message }])
    }
    if (!isCurrent()) return
    aiPending.current = false
    setGenPreview(null)
    setRunning(false)
  }

  function openImprovement() {
    if (running || !code.trim()) return
    setImprovePreset('')
    setImproveText('')
    setImproveOpen(true)
  }

  function closeImprovement() {
    improveDialog.current?.close()
    setImproveOpen(false)
  }

  async function improveCode(intent) {
    if (running || !code.trim() || !intent) return
    if (requestDirections(intent)) return
    setBusyAction('AI改进')
    if (!settings.apiKey) return setError('请先在「模型设置」配置 API Key')
    const isCurrent = beginAiRequest()
    setRunning(true); setError('')
    setLog((prev) => [...prev, { time: now(), cls: 'core', text: '✨ AI 改进代码中…' }])
    setGenPreview({ title: '✨ AI 改进代码中…（实时输出）', content: '' })
    try {
      let content = ''
      const msgs = [
        { role: 'system', content: IMPROVE_SYSTEM },
        { role: 'user', content: `用户的改进意图：\n${intent}\n\n${runtimeRepairContext(latestRun, code, dataFiles)}\n\n当前代码：\n\`\`\`python\n${code}\n\`\`\`` },
      ]
      try {
        await streamChat(settings, msgs, { onDelta: (t) => { content = t; if (isCurrent()) setGenPreview((p) => (p ? { ...p, content: t } : p)) } })
        if (!isCurrent()) return
      } catch (e) {
        if (!isCurrent()) return
        // 流式失败：降级为非流式重试
        const r = await chat(settings, msgs)
        if (!isCurrent()) return
        content = r.content || ''
      }
      if (!content.trim()) {
        const r = await chat(settings, msgs)
        if (!isCurrent()) return
        content = r.content || ''
      }
      const c = extractCode(content)
      if (c) {
        let nextCode = c
        const commentIssues = codeCommentLanguageIssues(nextCode)
        if (commentIssues.length > 0) {
          setLog((prev) => [...prev, { time: now(), cls: 'core', text: '检测到英文代码批注，正在自动改成中文…' }])
          try {
            nextCode = (await localizeCodeComments(nextCode, settings)).code
            if (!isCurrent()) return
          } catch (localizeError) {
            if (!isCurrent()) return
            setLog((prev) => [...prev, { time: now(), cls: 'err', text: `批注中文化失败：${localizeError.message}` }])
          }
        }
        if (nextCode !== code) {
          applyCode(nextCode)
          improvementUndo.current = { before: code, after: nextCode, genInfo }
        }
        setGenInfo({ action: '改进', source: '当前编辑器代码', lines: nextCode.split('\n').length, time: now(), summary: summarizeGeneratedCode(nextCode, [{ title: '当前编辑器代码' }], dataFiles) })
        setLog((prev) => [...prev, { time: now(), cls: 'ok', text: '✓ 代码已优化' }])
      } else {
        setLog((prev) => [...prev, { time: now(), cls: 'err', text: 'AI 未返回有效代码（输出不是可识别的 Python 代码块）' }])
      }
    } catch (e) {
      if (!isCurrent()) return
      setError(e.message)
      setLog((prev) => [...prev, { time: now(), cls: 'err', text: '改进失败：' + e.message }])
    }
    if (!isCurrent()) return
    aiPending.current = false
    setGenPreview(null)
    setRunning(false)
  }

  async function localizeCurrentCodeComments() {
    setBusyAction('批注中文化')
    if (!code.trim()) return setError('当前没有代码可处理')
    const beforeIssues = codeCommentLanguageIssues(code)
    const local = localizeCurrentKnownComments(code)
    if (beforeIssues.length === 0 && local === code) {
      pushLog('ok', '代码批注已经是中文')
      return
    }
    if (!settings.apiKey && codeCommentLanguageIssues(local).length > 0) {
      applyCode(local)
      setError('已中文化常见批注；仍有少量英文批注需要配置 API Key 后再自动处理')
      return
    }
    const isCurrent = beginAiRequest()
    setRunning(true); setError('')
    pushLog('core', '正在中文化代码批注…')
    try {
      const localized = await localizeCodeComments(code, settings)
      if (!isCurrent()) return
      applyCode(localized.code)
      const left = localized.issues.length
      if (left > 0) {
        setError(`仍有 ${left} 处英文批注建议人工检查`)
        pushLog('err', `批注中文化后仍需检查：${localized.issues.join('；')}`)
      } else {
        pushLog('ok', '✓ 代码批注已中文化')
      }
    } catch (e) {
      if (!isCurrent()) return
      applyCode(local)
      setError('批注中文化失败：' + e.message)
      pushLog('err', '批注中文化失败：' + e.message)
    } finally {
      if (isCurrent()) { aiPending.current = false; setRunning(false) }
    }
  }

  function exportCode() {
    const blob = new Blob(['\ufeff' + code], { type: 'text/x-python;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'model.py'
    a.click()
    // 延迟释放：立即 revoke 在部分浏览器（Firefox）会导致下载失败
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  function toggleSel(i) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  function selectAllBlocks() {
    setSelected(new Set(breakdown.map((_, i) => i)))
  }

  function clearSelectedBlocks() {
    setSelected(new Set())
  }

  function updateTunableParam(param, rawValue) {
    const cleaned = String(rawValue).trim()
    if (!/^-?\d*(?:\.\d*)?$/.test(cleaned) || cleaned === '' || cleaned === '-' || cleaned === '.') return
    const value = param.isInt ? String(Math.round(Number(cleaned))) : cleaned
    applyCode(replaceTunableParam(codeRef.current, param, value))
  }

  const lineCount = lines.length
  const tunableParams = useMemo(() => detectTunableParams(code), [code])
  const currentCodeSummary = useMemo(
    () => (code.trim() ? summarizeGeneratedCode(code, [{ title: '当前代码' }], dataFiles) : null),
    [code, dataFiles],
  )
  const plotSummary = useMemo(
    () => chartInfo || currentCodeSummary?.plotSummary || inferPlotSummary(code, dataFiles),
    [chartInfo, currentCodeSummary, code, dataFiles],
  )
  const hasCode = Boolean(code.trim())
  const visibleError = error || latestRun?.error
  const improvementIntent = [improvePreset, improveText.trim()].filter(Boolean).join('\n')
  const generationNeedsDirections = needsDirections(genText)
  const tabCounts = { params: tunableParams.length, history: runHistory.length }

  function onOutputTabKeyDown(event, index) {
    const last = OUTPUT_TABS.length - 1
    const nextIndex = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (nextIndex === undefined) return
    event.preventDefault()
    event.currentTarget.parentElement.children[nextIndex].focus()
    setOutTab(OUTPUT_TABS[nextIndex].id)
  }

  const loadingPython = pyState === 'loading-script' || pyState === 'loading-pyodide'
  const activityText = running
    ? busyAction === '运行' && loadingPython ? '加载 Python 环境中…' : busyAction + '中…'
    : pyState === 'error' ? 'Python 环境加载失败' : pyState === 'ready' ? 'Python 环境已就绪' : '环境尚未加载'

  return (
    <div className="code-split" style={{ '--out-w': outW }}>
      {/* 左 50%：代码区 */}
      <section className="code-pane">
        <div className="code-head">
          <span className="panel-tag" style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.12em', color: 'var(--coding)', textTransform: 'uppercase' }}>代码区 · Python</span>
          <div className="code-head-spacer" style={{ flex: 1 }} />
          <div className="code-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setGenOpen(true)} disabled={running}><IconSparkles size={13} /> AI生成</button>
            <button className="btn btn-ghost btn-sm" onClick={() => openImprovement()} disabled={running || !hasCode}><IconSparkles size={13} /> AI改进</button>
            <div className="wb-tools-menu" ref={moreMenuRef}>
              <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>更多<span aria-hidden="true"> ▾</span></button>
              {moreOpen && (
                <div className="wb-tools-dropdown" role="menu">
                  <button type="button" role="menuitem" disabled={running || !hasCode} onClick={() => { setMoreOpen(false); localizeCurrentCodeComments() }}>中文化批注</button>
                  <button type="button" role="menuitem" disabled={!hasCode} title="导出代码 .py" onClick={() => { setMoreOpen(false); exportCode() }}><IconDownload size={13} /> 导出</button>
                </div>
              )}
            </div>
            <button className={`btn btn-sm ${hasCode ? 'btn-primary' : 'btn-ghost'}`} onClick={() => doRun()} disabled={running || !hasCode}
              aria-keyshortcuts="Control+Enter Meta+Enter" title="运行（Ctrl/Cmd + Enter）">{running && busyAction === '运行' ? '运行中…' : <><IconPlay size={13} /> 运行<kbd className="coding-kbd" aria-hidden="true">Ctrl+Enter</kbd></>}</button>
          </div>
        </div>

        {handoff && (
          <div className="coding-handoff-banner">
            <p role="status">已从思路树带入：<strong>{handoff.questionTitle}</strong>（含 {handoffIndices.size} 张思路卡）</p>
            <div className="coding-handoff-actions">
              {!hasCode && <button type="button" className="btn btn-primary btn-sm" disabled={running || !handoffIndices.size} onClick={() => generateCode(handoffIndices, handoff.questionTitle, '')}>按这套思路生成初版代码</button>}
              {hasCode && <span>各小问共用本题代码，切换小问保留现有内容。</span>}
              <button type="button" className="btn btn-ghost btn-sm" disabled={running} onClick={() => { setSelected(handoffIndices); setGenOpen(true) }}>调整选卡</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { location.hash = '#/modeling' }}>返回思路树</button>
            </div>
            <button type="button" className="ico-btn coding-handoff-close" aria-label="关闭接力提示" onClick={dismissHandoff}><IconClose size={14} /></button>
          </div>
        )}

        <div className="editor-wrap">
          <div className="ed-tabs">
            <div className="ed-tab active"><span className={`ed-dot save-${saveStatus}`} title={{pending:'修改待保存',saving:'正在保存',saved:'已保存到工作区',error:'保存失败'}[saveStatus] || 'main.py'} />main.py</div>
          </div>
          <div className={`editor${hasCode ? '' : ' is-empty'}`}>
            <div className="gutter">{gutter}</div>
            <div className="code-body">
              <div className="code-layers">
              <pre className="code-highlight" aria-hidden="true" dangerouslySetInnerHTML={{ __html: hl + '\n' }} />
              <pre
                ref={editRef}
                className="code"
                contentEditable="plaintext-only"
                role="textbox"
                aria-label="Python 代码"
                aria-multiline="true"
                suppressContentEditableWarning
                spellCheck={false}
                onInput={onEditInput}
                onKeyDown={onKeyDownCode}
                onPaste={onPasteCode}
                onFocus={() => setEditorFocused(true)}
                onBlur={() => setEditorFocused(false)}
              />
              </div>
              {activeCodeLine && (
                <div
                  className="code-line-flash"
                  style={{ top: activeCodeLine.top, height: activeCodeLine.height }}
                  aria-hidden="true"
                />
              )}
            </div>
            {!hasCode && !editorFocused && (
              <div className="code-empty-card">
                <p className="code-empty-lead">AI 帮你看懂题，建模与代码始终由你主导</p>
                <div className="code-empty-actions">
                  <button type="button" className="btn btn-primary btn-sm code-empty-btn" onClick={() => { setEditorFocused(true); editRef.current?.focus() }}>自己先写代码</button>
                  <button type="button" className="btn btn-ghost btn-sm code-empty-btn" disabled={running} onClick={() => setGenOpen(true)}><IconSparkles size={13} /> AI 生成初版代码</button>
                </div>
              </div>
            )}
          </div>
          <div className="ed-status">
            <span className={`save-indicator save-${saveStatus}`}>●</span><span className="ed-save-state" role="status">Python · {{pending:'待保存',saving:'保存中…',saved:'已保存',error:'保存失败'}[saveStatus] || 'Pyodide'}</span>
            <span>共 {lineCount} 行</span>
            <span className={`ed-activity ${running ? 'busy' : pyState === 'error' ? 'failed' : ''}`} aria-live="polite">{activityText}</span>
          </div>
        </div>

        <div className="code-log-wrap">
          <div className="code-log-head">
            <span>运行日志</span>
            <span>{log.length ? `${log.length} 条` : '等待运行'}</span>
          </div>
          <div className="code-log" ref={logRef}>
            {log.length === 0 && <span style={{ color: 'var(--muted)' }}>日志只记录程序是否开始、是否挂载数据、是否报错。</span>}
            {log.map((l, i) => (
              <div key={i} className={`log-line log-${l.cls}`}>
                <span className="log-time">{l.time}</span>
                <span>{l.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* AI 生成/改进流式预览（覆盖编辑器，实时显示输出） */}
        {genPreview && (
          <div className="gen-preview">
            <div className="gen-preview-head">{genPreview.title}<span className="gen-preview-phase" role="status">{genPreview.content ? '正在接收代码…' : '等待模型响应…'}</span></div>
            <pre className="gen-preview-body">{genPreview.content || '等待 AI 输出…'}</pre>
          </div>
        )}
      </section>

      {/* 左右分栏拖拽手柄 */}
      <button
        type="button"
        className="split-handle"
        onPointerDown={onSplitDrag}
        onKeyDown={onSplitKeyDown}
        title="拖动或按方向键调整产出区宽度"
        aria-label="调整产出区宽度"
        aria-orientation="vertical"
      />

      {/* 右 50%：可视化 */}
      <section className="out-pane">
        <div className="out-pane-head">
          <span className="panel-tag" style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.12em', color: 'var(--teal)', textTransform: 'uppercase' }}>产出区</span>
          <button className="out-max-btn" onClick={toggleOutMax} title={outMax ? '还原分栏宽度' : '最大化产出区（看结果更方便）'}>
            {outMax ? '⇥ 还原' : '⇤ 最大化'}
          </button>
        </div>
        {visibleError && (
          <div className="alert error coding-error" role="alert">
            <div>{visibleError}</div>
            {latestRun?.error && hasCode && <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
              editRef.current?.focus({ preventScroll: true })
              improveCode(IMPROVEMENT_INTENTS[0])
            }} disabled={running} title="将当前代码和最近一次报错交给 AI，改写后可撤销">让 AI 帮我修这个错</button>}
          </div>
        )}
        {latestRun && <div className="latest-run-status" role="status">
          {latestRun.questionTitle && <strong>{latestRun.questionTitle} · </strong>}
          第 {latestRun.number} 次运行 · {new Date(latestRun.startedAt).toLocaleString('zh-CN', { hour12: false })} · {latestRun.status === 'running' ? '运行中' : latestRun.status === 'stale' ? '结果未应用' : latestRun.error ? '运行失败' : '运行完成'}{latestRun.code !== code && ' · 代码已修改，请重新运行'}
        </div>}
        <MoReminder {...codingReminder} localLabel="本页不再提醒" />
        <div className="out-tabs" role="tablist" aria-label="编程产出">
          {OUTPUT_TABS.map(({ id, label }, index) => (
            <button key={id} id={`coding-tab-${id}`} type="button" role="tab" aria-controls={`coding-out-${id}`}
              aria-selected={outTab === id} tabIndex={outTab === id ? 0 : -1}
              onClick={() => setOutTab(id)} onKeyDown={event => onOutputTabKeyDown(event, index)}>
              {label}{tabCounts[id] > 0 && <span className="out-tab-count">{tabCounts[id]}</span>}
            </button>
          ))}
        </div>

        <div className="out-panel" id="coding-out-results" role="tabpanel" aria-labelledby="coding-tab-results" hidden={outTab !== 'results'} tabIndex={0}>
          <div className="chart-card">
            <div className="chart-head output-card-head">
              <div className="chart-title-left">
                <h3><IconChart size={15} /> 运行结果图表</h3>
                {latestRun?.status === 'running' ? <span className="chart-badge idle">运行中</span> : latestRun?.error && !img ? <span className="chart-badge warn">本次运行失败</span> : img && latestRun?.error ? (
                  <span className="chart-badge warn">有图但中断</span>
                ) : img ? (
                  <span className="chart-badge ok">● 已生成</span>
                ) : currentCodeSummary?.hasPrint && !currentCodeSummary.hasPlotTarget ? (
                  <span className="chart-badge text">文本输出</span>
                ) : (
                  <span className="chart-badge idle">○ 等待运行</span>
                )}
              </div>
              {img && <button className="chart-zoom output-card-action" onClick={event => { chartZoomTrigger.current = event.currentTarget; setHistoryImage(null); setImgModal(true) }} title="点击放大查看图表"><IconZoomIn size={13} /> 放大</button>}
            </div>
            {img && (
              <div className="chart-params">
                {plotSummary?.short && <span className="chart-param-chip">{plotSummary.short}</span>}
                {plotSummary?.detail?.map((d, i) => <span key={`${i}-${d}`} className="chart-param-chip soft">{d}</span>)}
                {runTime && <span className="chart-time">⏱ {runTime}</span>}
              </div>
            )}
            <div className="chart-body">
              {img ? (
                <img src={img} alt="运行结果" className="chart-img" onClick={event => event.currentTarget.closest('.chart-card')?.querySelector('.chart-zoom')?.click()} />
              ) : (
                <div className="chart-empty">
                  <div className="chart-empty-ic"><IconChart size={36} /></div>
                  {latestRun?.error ? <><div className="chart-empty-text">本次运行失败，未生成图像</div><div className="chart-empty-hint">请查看错误提示和结果输出。</div></> : currentCodeSummary?.hasPrint && !currentCodeSummary.hasPlotTarget ? (
                    <>
                      <div className="chart-empty-text">这段代码主要输出文字或表格</div>
                      <div className="chart-empty-hint">运行后先看「结果输出（print）」</div>
                    </>
                  ) : (
                    <>
                      <div className="chart-empty-text">暂无图表</div>
                      <div className="chart-empty-hint">代码保存 <code>/plot.png</code> 后，这里显示图表</div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="result-card">
            <div className="result-head output-card-head">
              <h3><IconTable size={15} /> 结果输出（print）</h3>
              {runOutput && <button type="button" className="result-toggle output-card-action" aria-expanded={outOpen} onClick={() => setOutOpen(!outOpen)}>{outOpen ? '收起' : '展开'}</button>}
            </div>
            {runOutput ? (
              <pre className={`result-box ${outOpen ? 'expanded' : ''}`}>{runOutput}</pre>
            ) : (
              <div className="result-empty">点击「<IconPlay size={12} /> 运行」后，这里显示代码的输出结果（print 的内容）。</div>
            )}
          </div>

          {attachments.length > 0 && (
            <div className="att-strip">
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><IconClip size={13} /> 附件：</span>
              {attachments.map((a) => (
                <span key={a.id} className="att-strip-chip">
                  {a.status === 'error' ? <IconInfo size={12} /> : a.status === 'parsing' ? <IconClock size={12} /> : a.type === 'table' ? <IconTable size={12} /> : <IconFile size={12} />} {a.name}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="out-panel" id="coding-out-params" role="tabpanel" aria-labelledby="coding-tab-params" hidden={outTab !== 'params'} tabIndex={0}>
          <div className="params code-params">
            <div className="params-head">
              <h4>调参看板</h4>
              {tunableParams.length > 0 && <span className="param-note">改值会写回代码，运行后生效</span>}
            </div>
            {tunableParams.length ? tunableParams.map(p => (
              <label className="ctl-row code-param-row" key={`${p.name}-${p.line}`}>
                <span className="ctl-top">
                  <span>{p.name}{p.note && <small> · {p.note}</small>}</span>
                  <input type="number" className="param-input" step={p.isInt ? '1' : '0.001'}
                    value={p.value} onChange={event => updateTunableParam(p, event.target.value)} />
                </span>
              </label>
            )) : <p className="out-empty">当前代码没有可调参数。</p>}
          </div>
        </div>
        <div className="out-panel" id="coding-out-guide" role="tabpanel" aria-labelledby="coding-tab-guide" hidden={outTab !== 'guide'} tabIndex={0}>
          {(genInfo || currentCodeSummary) ? (
            <details className="gen-info-card guide-card" open>
              <summary className="gen-info-head"><IconSparkles size={13} /> {genInfo ? `AI ${genInfo.action}完成 · 代码导读` : '当前代码导读'}<span className="guide-disclosure hint">展开 / 收起</span></summary>
              <div className="gen-info-grid">
                <div className="gen-info-item"><span className="gi-label">状态</span><b>{running ? activityText : error ? '需要检查' : runTime ? '已运行' : genInfo ? genInfo.action : '待运行'}</b></div>
                <div className="gen-info-item"><span className="gi-label">代码</span><b>{genInfo?.lines || lineCount} 行</b></div>
                <div className="gen-info-item"><span className="gi-label">结构</span><b>{currentCodeSummary?.hasSections ? '已分区' : '普通代码'}</b></div>
              </div>
              {genInfo?.source && <div className="gen-info-source" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><IconBookmark size={12} /> 来源：{genInfo.source}</div>}
              {currentCodeSummary && (
                <div className="gen-summary">
                  <div className="gen-summary-section">
                    <span className="gen-summary-label">输入数据</span>
                    <div className="gen-chip-list">{currentCodeSummary.data.map((x, i) => <span key={i} className="gen-chip">{x}</span>)}</div>
                  </div>
                  <div className="gen-summary-section">
                    <span className="gen-summary-label">计算步骤</span>
                    <ul className="gen-summary-list guide-step-list">
                      {currentCodeSummary.sections.map((item, i) => {
                        const text = typeof item === 'string' ? item : item.text
                        const line = typeof item === 'string' ? null : item.line
                        return (
                          <li key={`${line || 'item'}-${i}`}>
                            {line ? (
                              <button
                                type="button"
                                className="guide-line-link"
                                onClick={() => jumpToCodeLine(line)}
                                title={`跳转到第 ${line} 行`}
                              >
                                <span>{text}</span>
                                <span className="guide-line-no">第 {line} 行</span>
                              </button>
                            ) : (
                              text
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                  <div className="gen-summary-section">
                    <span className="gen-summary-label">输出结果</span>
                    <ul className="gen-summary-list">{currentCodeSummary.outputs.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                  {currentCodeSummary.checks.length > 0 && (
                    <div className="gen-chip-list">{currentCodeSummary.checks.map((x, i) => <span key={i} className="gen-chip soft">{x}</span>)}</div>
                  )}
                </div>
              )}
            </details>
          ) : <p className="out-empty">输入或生成代码后可查看导读。</p>}
        </div>
        <div className="out-panel" id="coding-out-history" role="tabpanel" aria-labelledby="coding-tab-history" hidden={outTab !== 'history'} tabIndex={0}>
          {(runHistory.length > 0 || deletedRuns) ? <section className="run-history" aria-label="历次运行对比">
            <h3>历次运行 <span className="hint">本次打开期间 · 按工作区保留</span></h3>
            <div className="history-actions"><span>已选 {selectedRuns.size} 条</span><button type="button" className="btn btn-ghost btn-sm" disabled={!selectedRuns.size} onClick={deleteSelectedRuns}>删除所选记录</button></div>
            {deletedRuns && <div role="status">已删除 {deletedRuns.records.length} 条历史记录，当前结果与代码保留。<button type="button" className="btn btn-ghost btn-sm" onClick={undoDeletedRuns}>撤销删除</button></div>}
            {runHistory.map(record => <div className="run-history-entry" key={record.number}><input type="checkbox" aria-label={'选择第 ' + record.number + ' 次运行'} checked={selectedRuns.has(record.number)} onChange={event => setSelectedRuns(previous => { const next = new Set(previous); event.target.checked ? next.add(record.number) : next.delete(record.number); return next })} /><details className="run-history-item">
              <summary>{record.questionTitle && record.questionTitle + ' · '}第 {record.number} 次运行 <time dateTime={record.startedAt}>{new Date(record.startedAt).toLocaleString('zh-CN', { hour12: false })}</time><span>{record.error ? '运行失败' : record.img ? '已生成图像' : '无图像输出'}</span></summary>
              {record.img && <><button type="button" className="btn btn-ghost btn-sm" onClick={event => { chartZoomTrigger.current = event.currentTarget; setHistoryImage(record); setImgModal(true) }}>放大第 {record.number} 次图像</button><img src={record.img} alt={'第 ' + record.number + ' 次运行图像'} loading="lazy" /></>}
              {record.error && <p className="alert error">{record.error}</p>}
              {!record.img && !record.error && <p className="hint">本次没有生成图像。</p>}
            </details></div>)}
          </section> : <p className="out-empty">运行代码后可在这里查看和比较记录。</p>}
        </div>
      </section>

      {/* AI 生成弹窗 */}
      {genOpen && (
        <div className="scrim generation-scrim" {...genDismiss}>
          <div className="sheet generation-sheet" role="dialog" aria-modal="true" aria-label="生成代码" onClick={(e) => e.stopPropagation()}>
            <h2>生成代码</h2>
            <p className="sub">{selectedQuestion ? `当前小问 · ${selectedQuestion}` : '先选要解决的思路卡片，再说明希望运行后看到什么结果。'}
              {hasCode && ' 生成成功后会替换本题现有代码。'}</p>
            <div className="generation-sheet-body">
              <div className="fgroup-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span>选择思路卡片 <span className="generation-selection-count">已选 {selected.size} / {breakdown.length}</span></span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-ghost btn-sm" onClick={selectAllBlocks} disabled={breakdown.length === 0}>全选</button>
                  <button className="btn btn-ghost btn-sm" onClick={clearSelectedBlocks} disabled={selected.size === 0}>清空</button>
                </span>
              </div>
              {breakdown.length === 0 && <div className="hint" style={{ marginBottom: 12 }}>暂无思路卡片，可先在建模思路梳理台创建。</div>}
              {blockGroups.map(({ id, title, indices }) => (
                <section className="generation-group" key={id ?? 'general'} aria-label={title}>
                  <div className="generation-group-head">
                    <h3>{title}</h3>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={indices.every(index => selected.has(index))}
                      onClick={() => setSelected(current => new Set([...current, ...indices]))}>全选本问</button>
                  </div>
                  {indices.map(index => {
                    const block = breakdown[index]
                    const kind = Object.hasOwn(BLOCK_KIND_LABELS, block.kind) ? block.kind : 'note'
                    return (
                      <button type="button" key={block.id || index} className={`check-opt ${selected.has(index) ? 'checked' : ''}`}
                        onClick={() => toggleSel(index)} aria-pressed={selected.has(index)}>
                        <span className="box" aria-hidden="true">✓</span>
                        <span className="generation-option-content">
                          <span className="opt-t">{block.title}<span className="generation-kind" data-kind={kind}>{BLOCK_KIND_LABELS[kind]}</span></span>
                          <span className="opt-d">{block.idea || block.body || block.quote || '尚未填写思路'}</span>
                        </span>
                      </button>
                    )
                  })}
                </section>
              ))}
              {dataFiles.length > 0 && <p className="hint">生成的代码可读取 {dataFiles.length} 张附件表。</p>}
              <label className="fgroup-title" htmlFor="coding-generation-goal">希望代码产出什么（选填）</label>
              <textarea id="coding-generation-goal" className="nlp-input" value={genText} onChange={(e) => setGenText(e.target.value)} placeholder="例如：分别读取三个表，输出风化前后统计表和分类结果；如果画图，把关键对比合成到一张图里。" />
            </div>
            <div className="sheet-actions">
              <button className="btn btn-ghost" onClick={() => setGenOpen(false)}>取消</button>
              <button className="btn btn-primary" onClick={() => generateCode(selected, selectedQuestion)} disabled={running || (!generationNeedsDirections && selected.size === 0)}>
                {generationNeedsDirections ? '向小墨询问方向' : '生成'}
              </button>
            </div>
          </div>
        </div>
      )}

      {improveOpen && (
        <dialog className="sheet improvement-sheet" ref={improveDialog} aria-labelledby="coding-improvement-title"
          aria-describedby="coding-improvement-note" onCancel={event => { event.preventDefault(); closeImprovement() }}>
          <form onSubmit={event => {
            event.preventDefault()
            closeImprovement()
            editRef.current?.focus({ preventScroll: true })
            improveCode(improvementIntent)
          }}>
            <h2 id="coding-improvement-title">AI 改进</h2>
            <p className="sub" id="coding-improvement-note">选择改进方向或说明具体要求。确认后将替换当前代码，可按 Ctrl+Z 撤销。</p>
            <div className="improvement-intents" role="group" aria-label="快捷改进方向">
              {IMPROVEMENT_INTENTS.map((intent, index) => (
                <button key={intent} type="button" className="btn btn-ghost btn-sm" aria-pressed={improvePreset === intent}
                  disabled={index === 0 && !latestRun?.error} onClick={() => setImprovePreset(current => current === intent ? '' : intent)}>{intent}</button>
              ))}
            </div>
            <label className="fgroup-title" htmlFor="coding-improvement-text">自定义要求</label>
            <textarea id="coding-improvement-text" className="nlp-input" value={improveText} onChange={event => setImproveText(event.target.value)}
              placeholder="例如：保留现有模型，输出每组样本的平均误差。" />
            <div className="sheet-actions">
              <button type="button" className="btn btn-ghost" onClick={closeImprovement}>取消</button>
              <button type="submit" className="btn btn-primary" disabled={running || !hasCode || !improvementIntent}>确认改进</button>
            </div>
          </form>
        </dialog>
      )}

      {/* 图表放大模态 */}
      {imgModal && (historyImage?.img || img) && (
        <div className="scrim" onClick={() => setImgModal(false)}>
          <div className="img-modal" role="dialog" aria-modal="true" aria-label="运行结果图表放大" onClick={(e) => e.stopPropagation()}>
            <div className="img-modal-head">
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><IconChart size={15} /> {historyImage ? '第 ' + historyImage.number + ' 次运行 · ' + new Date(historyImage.startedAt).toLocaleString('zh-CN') : chartTitle || plotSummary?.display || '运行结果图表'}</span>
              <button ref={chartModalClose} className="btn btn-ghost btn-sm" onClick={() => setImgModal(false)}><IconClose size={13} /> 关闭</button>
            </div>
            <div className="img-modal-body">
              <img src={historyImage?.img || img} alt="运行结果放大" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
