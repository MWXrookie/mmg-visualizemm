import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  cards,
  CARD_BY_ID,
  CARD_STARTER_IDS,
  experiments,
  explorations,
  companion,
  findConcepts,
} from '../web/src/university/catalog.js'
import { briefs } from '../web/src/university/briefs.js'
import { practice } from '../web/src/university/practice.js'
import { chapters, entries, sources } from '../web/src/university/guide.js'
import { lessons, currentTarget, recordReading } from '../web/src/university/mo-lab-lesson.js'
import {
  GA_TEACHING_SEEDS,
  GA_TEACHING_RATES,
  runGaComparison,
  nextGaTrial,
  gaComparisonWinner,
} from '../web/src/university/mo-genetic-lesson.js'
import { buildTutorTurn } from '../web/src/lib/tutorGuide.js'
import { readTutorPayload, tutorGuideCases, tutorGuideFixture } from './support/tutor-guide-fixtures.js'

const FORBIDDEN_TONE_PATTERNS = [
  /猜一猜/g,
  /你真聪明/g,
  /是不是很神奇/g,
  /真棒/g,
  /太棒了/g,
  /好厉害/g,
  /试试看吧/g,
  /你答对了/g,
  /恭喜你/g,
  /小朋友/g,
  /同学们大家好/g,
  /显而易见/g,
  /毫无疑问/g,
]

const JUDGMENT_SUBSTITUTING_PATTERNS = [
  /必须选/g,
  /一定要用/g,
  /直接选/g,
  /答案一定是/g,
  /最优方案就是/g,
  /你就选/g,
  /肯定选/g,
]

const HARDCODED_COMPETITION_PATTERN = /(?:20[0-2]\d\s*[ABCD]题|国赛|美赛|高教社杯|C066|C229|C283|A127|B086)/g

function collectTextViolations(value, label, patterns, out = []) {
  if (typeof value === 'string') {
    for (const pattern of patterns) {
      const match = value.match(pattern)
      if (match) out.push(`${label}: matched "${match[0]}" in "${value.slice(0, 80)}"`)
    }
    return out
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectTextViolations(item, `${label}[${index}]`, patterns, out))
    return out
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      collectTextViolations(item, `${label}.${key}`, patterns, out)
    }
  }
  return out
}

test('总纲红线：大学知识卡、实验脚本与离线探索零禁用语与代做判断表述', () => {
  const violations = []
  const targets = [
    ['experiments', experiments],
    ['briefs', briefs],
    ['practice', practice],
    ['guide.chapters', chapters],
    ['guide.entries', entries],
    ['lessons', lessons],
  ]
  for (const [label, data] of targets) {
    collectTextViolations(data, label, FORBIDDEN_TONE_PATTERNS, violations)
    collectTextViolations(data, label, JUDGMENT_SUBSTITUTING_PATTERNS, violations)
  }

  const ragMd = readFileSync('docs/07-论文库/知识卡片库-概念速查.md', 'utf8')
  const exploreHtml = readFileSync('web/public/MMG-Explore.html', 'utf8')
  collectTextViolations(ragMd, '知识卡片库-概念速查.md', FORBIDDEN_TONE_PATTERNS, violations)
  collectTextViolations(exploreHtml, 'MMG-Explore.html', FORBIDDEN_TONE_PATTERNS, violations)

  assert.deepEqual(violations, [], `发现总纲禁用语或代做判断表述:\n${violations.join('\n')}`)
})

test('总纲红线 §4.5：大学知识卡正文不写死具体竞赛真题编号', () => {
  const violations = []
  for (const card of cards) {
    collectTextViolations(card, `card[${card.id}]`, [HARDCODED_COMPETITION_PATTERN], violations)
  }
  assert.deepEqual(violations, [], `发现卡片正文绑定具体竞赛题:\n${violations.join('\n')}`)
})

test('跨卡引用与来源索引 100% 有效，无悬空 ID、自引用或孤儿条目', () => {
  // 1. exp.related 全部有效、无自引用、无重复
  for (const [id, exp] of Object.entries(experiments)) {
    assert.ok(CARD_BY_ID.has(id), `实验 ${id} 未注册到 CARD_BY_ID`)
    assert.ok(Array.isArray(exp.related) && exp.related.length > 0, `实验 ${id} 缺少 related 引用`)
    assert.equal(new Set(exp.related).size, exp.related.length, `实验 ${id} 的 related 存在重复 ID`)
    for (const target of exp.related) {
      assert.notEqual(target, id, `实验 ${id} 存在自引用`)
      assert.ok(CARD_BY_ID.has(target), `实验 ${id} 引用了不存在的卡片 ${target}`)
    }
  }

  // 2. companion、explorations、CARD_STARTER_IDS 全部有效
  for (const [legacyId, targetId] of Object.entries(companion)) {
    assert.ok(CARD_BY_ID.has(targetId), `companion[${legacyId}] 指向不存在的卡片 ${targetId}`)
  }
  for (const id of Object.keys(explorations)) {
    assert.ok(CARD_BY_ID.has(id), `explorations[${id}] 未注册到 CARD_BY_ID`)
  }
  for (const id of CARD_STARTER_IDS) {
    assert.ok(CARD_BY_ID.has(id), `CARD_STARTER_IDS 中的 ${id} 未注册到 CARD_BY_ID`)
  }

  // 3. briefs 与 practice 无孤儿键
  for (const id of Object.keys(briefs)) {
    assert.ok(CARD_BY_ID.has(id), `briefs 存在孤儿键 ${id}`)
  }
  for (const id of Object.keys(practice)) {
    assert.ok(CARD_BY_ID.has(id), `practice 存在孤儿键 ${id}`)
  }

  // 4. guide.chapters 的 refs 全部是有效的 1-based sources 索引
  assert.ok(sources.length > 0)
  sources.forEach((entry, idx) => {
    assert.ok(Array.isArray(entry) && entry.length >= 2, `sources[${idx + 1}] 结构异常`)
    assert.ok(typeof entry[0] === 'string' && entry[0].trim().length > 0, `sources[${idx + 1}] 缺少名称`)
    assert.ok(typeof entry[1] === 'string' && entry[1].trim().length > 0, `sources[${idx + 1}] 缺少出处`)
  })
  chapters.forEach((chapter, idx) => {
    assert.ok(Array.isArray(chapter.refs) && chapter.refs.length > 0, `第 ${idx + 1} 章缺少参考来源`)
    for (const ref of chapter.refs) {
      assert.ok(Number.isInteger(ref) && ref >= 1 && ref <= sources.length, `章节 "${chapter.title}" 引用越界来源 ${ref}`)
    }
  })
})

test('大学 76 张卡片与 8 个实验结构完整、括号配对、自检索排第一且与 RAG 同步', () => {
  const ragMd = readFileSync('docs/07-论文库/知识卡片库-概念速查.md', 'utf8')
  const seenIds = new Set()
  const seenTitles = new Set()
  const seenQuestions = new Set()
  const bracketPairs = [
    ['（', '）'],
    ['(', ')'],
    ['「', '」'],
    ['“', '”'],
  ]

  for (const card of cards) {
    assert.ok(card.id && !seenIds.has(card.id), `重复或空 ID: ${card.id}`)
    seenIds.add(card.id)
    assert.ok(card.title && !seenTitles.has(card.title), `重复或空标题: ${card.title}`)
    seenTitles.add(card.title)
    assert.ok(['A', 'B', 'C'].includes(card.level), `${card.id} 分级无效: ${card.level}`)
    assert.ok(Number.isInteger(card.chapter) && card.chapter >= 0 && card.chapter < chapters.length, `${card.id} 章节越界`)
    assert.ok(card.tag && card.src, `${card.id} 缺少章节标签或参考来源`)
    assert.match(card.question, /[？?]$/u, `${card.id} 引导问题应以问号结尾`)
    assert.ok(card.definition && card.definition.trim().length >= 10, `${card.id} 定义过短`)
    assert.ok(card.when && card.when.trim().length >= 8, `${card.id} 适用边界过短`)
    assert.ok(card.cautions && card.cautions.trim().length >= 8, `${card.id} 注意边界过短`)
    assert.ok(Array.isArray(card.terms) && card.terms.length >= 1, `${card.id} 缺少检索词`)

    // 卡片自身标题在 findConcepts 中必须排第一
    assert.equal(findConcepts(card.title)[0], card.id, `${card.id} ("${card.title}") 自检索未排第一`)

    // 每张卡片都有独立的迁移小题与解答，且已同步至 RAG 检索源
    const qa = card.practice || (card.exp?.transfer && card.exp?.answer ? [card.exp.transfer, card.exp.answer] : null)
    assert.ok(qa && qa[0] && qa[1], `${card.id} 缺少迁移小题或独立解答`)
    assert.ok(!seenQuestions.has(qa[0]), `${card.id} 迁移小题重复: ${qa[0]}`)
    seenQuestions.add(qa[0])
    assert.ok(ragMd.includes(qa[0]), `RAG 检索源缺少 ${card.id} 的迁移小题`)
    assert.ok(ragMd.includes(qa[1]), `RAG 检索源缺少 ${card.id} 的迁移解答`)

    // 实验条目的公式、符号说明、预测选项与解析完整性（总纲 §4.4）
    if (card.exp) {
      assert.ok(card.exp.formula && card.exp.formula.trim().length > 0, `实验 ${card.id} 缺少核心公式`)
      assert.ok(card.exp.symbols && card.exp.symbols.trim().length >= 8, `实验 ${card.id} 缺少符号与尺度说明`)
      assert.ok(card.exp.apply && card.exp.apply.trim().length >= 8, `实验 ${card.id} 缺少应用引导`)
      if (card.exp.predict) {
        assert.ok(Array.isArray(card.exp.options) && card.exp.options.length >= 2, `实验 ${card.id} 预测题缺少选项`)
        assert.ok(
          Number.isInteger(card.exp.correct) && card.exp.correct >= 0 && card.exp.correct < card.exp.options.length,
          `实验 ${card.id} 预测题答案索引越界`,
        )
        assert.ok(card.exp.why && card.exp.why.trim().length >= 10, `实验 ${card.id} 预测题缺少原理解析`)
      }
    }

    // 括号与中文引号配对检查
    for (const [fieldName, text] of [
      ['title', card.title],
      ['question', card.question],
      ['definition', card.definition],
      ['when', card.when],
      ['cautions', card.cautions],
      ['example', card.example || ''],
    ]) {
      for (const [left, right] of bracketPairs) {
        const lCount = [...text].filter((ch) => ch === left).length
        const rCount = [...text].filter((ch) => ch === right).length
        assert.equal(lCount, rCount, `${card.id}.${fieldName} 符号 ${left}${right} 未配对`)
      }
    }
  }
})

test('确定性自检清单：实验读数推进、遗传算法对照与辅导边界规则可复现', () => {
  // 1. 实验读数推进严格按目标顺序记录，乱序输入不污染状态
  for (const lesson of Object.values(lessons)) {
    let readings = []
    assert.equal(currentTarget(lesson, readings), lesson.targets[0])
    const wrongTarget = lesson.targets[lesson.targets.length - 1]
    assert.deepEqual(recordReading(lesson, readings, wrongTarget), [])
    for (const target of lesson.targets) {
      readings = recordReading(lesson, readings, target)
    }
    assert.equal(readings.length, lesson.targets.length)
    assert.equal(currentTarget(lesson, readings), undefined)
  }

  // 2. 遗传算法教学对照可完全复现
  const trials = runGaComparison()
  assert.equal(Object.keys(trials).length, GA_TEACHING_SEEDS.length * GA_TEACHING_RATES.length)
  assert.equal(nextGaTrial(trials), null)
  for (const seed of GA_TEACHING_SEEDS) {
    assert.ok([0, ...GA_TEACHING_RATES].includes(gaComparisonWinner(trials, seed)))
  }

  // 3. eval:guide 全部 9 个辅导场景请求范围与正反例区分稳定通过
  for (const { id, text, quote, examples, checks, ...overrides } of tutorGuideCases) {
    const input = { ...tutorGuideFixture, ...overrides, text, quote }
    const request = buildTutorTurn(input)
    const payload = readTutorPayload(request.prompt)
    assert.equal(payload.currentNode.idea, input.node.idea, `guide 场景 ${id} 节点想法偏移`)
    assert.equal(payload.workspaceNodes.length, 0, `guide 场景 ${id} 越界带入无关工作区节点`)
    for (const [expected, reply] of examples) {
      const allFound = checks.every(([, inspect]) => inspect(reply))
      assert.equal(allFound, expected, `guide 场景 ${id} 正反例判定异常`)
    }
  }
})
