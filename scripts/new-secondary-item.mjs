#!/usr/bin/env node
// 中学板块脚手架：零依赖命令行工具，给组员生成新知识卡或新课堂案例的起始文件。
// 只生成新文件，不会修改 catalog.js、demos.js 等现有文件；登记步骤会写进 NEXT-STEPS.md，由组员自己完成。
//
// 用法：
//   node scripts/new-secondary-item.mjs --type card --id tide-range --level senior --title "潮差"
//   node scripts/new-secondary-item.mjs --type case --id senior-bridge --level senior --title "桥梁承重" --dry-run
//   node scripts/new-secondary-item.mjs --type card --id my-card --level junior --title "标题" --out-dir /tmp/preview

import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const LEVELS = ['junior', 'senior']
export const LEVEL_LABELS = { junior: '初中', senior: '高中' }
export const TYPES = ['card', 'case']
export const BANNED_WORDING = ['猜一猜', '猜测']

const USAGE = `用法：node scripts/new-secondary-item.mjs --type card|case --id <kebab-case-id> --level junior|senior --title <标题> [--dry-run] [--out-dir <目录>]

  --type      card（知识卡）或 case（课堂案例）
  --id        小写字母、数字和连字符，例如 tide-range
  --level     junior（初中）或 senior（高中）
  --title     标题，不能为空，不能包含「猜一猜」「猜测」
  --dry-run   只打印将生成的文件和内容，不写入
  --out-dir   输出目录，默认 scaffold-output/secondary/<type>-<id>/
  --help      显示本说明`

export function parseArgs(argv) {
  const options = { dryRun: false }
  const errors = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const takeValue = (name) => {
      if (arg.startsWith(name + '=')) return arg.slice(name.length + 1)
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) {
        errors.push(name + ' 缺少取值')
        return undefined
      }
      i++
      return next
    }
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--type' || arg.startsWith('--type=')) options.type = takeValue('--type')
    else if (arg === '--id' || arg.startsWith('--id=')) options.id = takeValue('--id')
    else if (arg === '--level' || arg.startsWith('--level=')) options.level = takeValue('--level')
    else if (arg === '--title' || arg.startsWith('--title=')) options.title = takeValue('--title')
    else if (arg === '--out-dir' || arg.startsWith('--out-dir=')) options.outDir = takeValue('--out-dir')
    else errors.push('无法识别的参数：' + arg)
  }
  return { options, errors }
}

export function validateOptions(options) {
  const errors = []
  if (!TYPES.includes(options.type)) errors.push('--type 必须是 card 或 case' + (options.type ? '（收到：' + options.type + '）' : ''))
  if (typeof options.id !== 'string' || !ID_PATTERN.test(options.id)) {
    errors.push('--id 必须是 kebab-case：只能包含小写字母、数字和单个连字符，且不能以连字符开头或结尾' + (options.id ? '（收到：' + options.id + '）' : ''))
  }
  if (!LEVELS.includes(options.level)) errors.push('--level 必须是 junior 或 senior' + (options.level ? '（收到：' + options.level + '）' : ''))
  const title = typeof options.title === 'string' ? options.title.trim() : ''
  if (!title) errors.push('--title 不能为空')
  for (const word of BANNED_WORDING) {
    if (title.includes(word)) errors.push('--title 含有幼稚化措辞「' + word + '」，请改用专业克制的说法')
  }
  return errors
}

function camelCase(id) {
  return id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())
}

function pascalCase(id) {
  const camel = camelCase(id)
  return camel.charAt(0).toUpperCase() + camel.slice(1)
}

const q = (text) => "'" + String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"

export function cardFiles({ id, level, title }) {
  const demoKey = id
  const component = pascalCase(id) + 'Demo'
  const levelText = LEVEL_LABELS[level]
  const entry = `// 新知识卡「${title}」的起始片段，由 scripts/new-secondary-item.mjs 生成。
// 把 TODO 换成经过审阅的教学内容后，再登记到 web/src/secondary/catalog.js。

export const cardEntry = {
  id: ${q(id)}, demo: ${q(demoKey)}, level: ${q(level)}, title: ${q(title)}, topic: 'TODO：所属主题',
  definition: 'TODO：概念定义',
  applications: 'TODO：可以用来理解哪些情境',
  boundary: 'TODO：适用边界或容易混淆的地方',
  example: 'TODO：互动示例名称',
  activity: 'TODO：学生在互动示例中做什么（只描述操作，不替学生下结论）',
  control: { label: 'TODO：滑块名称', unit: 'TODO：单位', min: 0, max: 10, initial: 5 },
  context: 'TODO：示例情境与数据口径；如为模拟数据请写明',
}

// 放进同一文件的 lessons 中，键与卡片 id 相同。
export const lessonEntry = {
  task: ${q(levelText)}, prompt: 'TODO：目录上的引导问题',
  question: 'TODO：换个情境的练习题',
  answer: 'TODO：推理过程',
}
`
  const demo = `import React from 'react'
import { LineSeriesChart } from '../charts/SecondaryCharts.jsx'

// 新互动示例「${title}」的起始组件，由 scripts/new-secondary-item.mjs 生成。
// 组件接收 { card, option, value, view, setView }，含义见 web/src/secondary/README.md。
// 登记：demos.js 的 DEMO_KEYS 加入 ${q(demoKey)}；demos.jsx 的 DEMO_COMPONENTS 用同一个键挂上 ${component}。

export default function ${component}({ card, value }) {
  const x = Number.isFinite(value) ? value : card?.control?.initial ?? 0
  // TODO：换成这张卡的教学数据（合成或已核验的数据，并写明口径）
  const series = [
    { id: 'a', label: 'TODO：系列甲', points: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 10, y: 10 }] },
    { id: 'b', label: 'TODO：系列乙', stroke: 'dashed', points: [{ x: 0, y: 2 }, { x: 5, y: 5 }, { x: 10, y: 8 }] },
  ]
  return <div className="secondary-demo-scaffold">
    <LineSeriesChart series={series} xLabel="TODO：横轴" yLabel="TODO：纵轴"
      highlightIntersection ariaLabel={${q(title + ' 互动示例')} + '，当前取值 ' + x} />
    <p role="status">当前取值：{x}。TODO：只描述图上看到的事实，结论留给学生。</p>
  </div>
}
`
  const steps = `# 登记步骤：知识卡「${title}」（${id}）

生成的文件只是起始稿，**不会自动修改任何现有文件**。

1. 把 \`card.entry.js\` 里的 \`cardEntry\` 复制到 \`web/src/secondary/catalog.js\` 的 \`SECONDARY_CARDS\` 数组末尾，替换全部 TODO。
2. 把 \`lessonEntry\` 以 \`${id}\` 为键加入同一文件的 \`lessons\`。
3. 把 \`demo.jsx\` 移到 \`web/src/secondary/demos/${id}.jsx\`（或直接写进 \`demos.jsx\`），在 \`demos.js\` 的 \`DEMO_KEYS\` 加入 \`${demoKey}\`，在 \`demos.jsx\` 的 \`DEMO_COMPONENTS\` 挂上 \`${component}\`。
   - 如果想复用已有的 \`comparison\` 示例，把卡片的 \`demo\` 改成 \`'comparison'\`，并把 \`control\` 换成 \`options\` + \`results\`。
4. 互动示例若使用图表组件，参见 \`web/src/secondary/charts/README.md\`；图中的线型、虚线要有图例。
5. 运行 \`npm run check\`，\`tests/secondary-catalog.test.js\` 会检查字段、登记一致性和禁用措辞。
6. 教学内容如遇《MMG 知识卡片板块全局设计总纲》未覆盖或有歧义之处，不要自行拍板，交给当前的人类协作者确认。
`
  return [
    { name: 'card.entry.js', contents: entry },
    { name: 'demo.jsx', contents: demo },
    { name: 'NEXT-STEPS.md', contents: steps },
  ]
}

export function caseFiles({ id, level, title }) {
  const levelText = LEVEL_LABELS[level]
  const computeName = camelCase(id) + 'Compute'
  const entry = `// 新课堂案例「${title}」（${levelText}）的起始片段，由 scripts/new-secondary-item.mjs 生成。
// 字段对齐 web/src/secondary/workbench/cases.js 的案例结构（v3 课堂案例工作台）。
// 把 TODO 换成经教师审阅的内容后，再登记到 SECONDARY_CASES。所有数据请使用教学模拟数据并标明。

const round2 = (value) => Math.round(value * 100) / 100

// 确定性计算：只给出客观读数，不替学生选出方案或写出结论。
function ${computeName}(params) {
  // TODO：按学生确认的参数计算，返回带单位的客观读数
  return { input: params.input, output: round2(params.input) }
}

export const caseEntry = {
  id: ${q(id)},
  level: ${q(level)},
  title: ${q(title)},
  summary: 'TODO：一句话说明这个案例要做什么',
  source: '教学模拟数据，TODO：说明数据口径',
  scenario: 'TODO：情境描述',
  deliverable: 'TODO：学生最后要交付什么',
  facts: [
    { id: 'fact-1', label: 'TODO：已知条件', value: 'TODO：数值与单位' },
    { id: 'fact-2', label: 'TODO：已知条件', value: 'TODO：数值与单位' },
    { id: 'fact-3', label: 'TODO：已知条件', value: 'TODO：数值与单位' },
  ],
  variables: [
    { id: 'input', label: 'TODO：变量', unit: 'TODO：单位', role: '自变量' },
    { id: 'output', label: 'TODO：变量', unit: 'TODO：单位', role: '目标量' },
    { id: 'limit', label: 'TODO：变量', unit: 'TODO：单位', role: '限制条件' },
  ],
  relatedCards: [], // TODO：填入已有中学知识卡 id，至少一张
  controls: [
    { id: 'input', label: 'TODO：参数名称', unit: 'TODO：单位', min: 0, max: 10, step: 1, initial: 5 },
  ],
  compute: ${computeName},
  checks: [
    { id: 'check-1', title: 'TODO：检验情境', note: 'TODO：引导学生用证据检验结果的问题，不给出结论' },
  ],
  chart: ${q(id)}, // TODO：在工作台图表中登记对应的图表组件，可使用 web/src/secondary/charts/
}
`
  const steps = `# 登记步骤：课堂案例「${title}」（${id}）

生成的文件只是起始稿，**不会自动修改任何现有文件**。

1. 确认课堂案例工作台已存在（\`web/src/secondary/workbench/cases.js\`）。如果当前分支还没有工作台，先与负责工作台的组员确认。
2. 把 \`case.entry.js\` 中的 \`${computeName}\` 和 \`caseEntry\` 复制到 \`cases.js\`，将 \`caseEntry\` 加入 \`SECONDARY_CASES\`，替换全部 TODO。
3. \`relatedCards\` 至少填一张已有的中学知识卡 id；\`source\` 必须标明「教学模拟」。
4. 为 \`chart\` 编写或复用图表组件；可复用 \`web/src/secondary/charts/\` 中的折线图、柱状图和阈值线。
5. 运行 \`npm run check\`，确认案例契约测试通过。
6. 案例的教学设计如遇总纲或《中学建模工作台首版设计》未覆盖、有歧义之处，交给当前的人类协作者确认。
`
  return [
    { name: 'case.entry.js', contents: entry },
    { name: 'NEXT-STEPS.md', contents: steps },
  ]
}

export function buildFiles(options) {
  return options.type === 'case' ? caseFiles(options) : cardFiles(options)
}

export function main(argv, io = console) {
  const { options, errors: parseErrors } = parseArgs(argv)
  if (options.help) {
    io.log(USAGE)
    return 0
  }
  const errors = [...parseErrors, ...validateOptions(options)]
  if (errors.length) {
    for (const error of errors) io.error('错误：' + error)
    io.error('')
    io.error(USAGE)
    return 1
  }
  const files = buildFiles({ ...options, title: options.title.trim() })
  const outDir = resolve(options.outDir || join('scaffold-output', 'secondary', options.type + '-' + options.id))
  if (options.dryRun) {
    io.log('[dry-run] 不会写入任何文件。输出目录：' + outDir)
    for (const file of files) {
      io.log('')
      io.log('===== ' + join(outDir, file.name) + ' =====')
      io.log(file.contents)
    }
    return 0
  }
  const existing = files.filter((file) => existsSync(join(outDir, file.name)))
  if (existing.length) {
    io.error('错误：输出目录已有同名文件，未覆盖：' + existing.map((file) => join(outDir, file.name)).join('、'))
    return 1
  }
  mkdirSync(outDir, { recursive: true })
  for (const file of files) writeFileSync(join(outDir, file.name), file.contents, 'utf8')
  io.log('已生成 ' + files.length + ' 个文件到 ' + outDir + '：')
  for (const file of files) io.log('  - ' + file.name)
  io.log('请阅读 NEXT-STEPS.md 完成登记。')
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2))
}
