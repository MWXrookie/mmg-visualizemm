import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformSync } from 'esbuild'

// 中学脚手架 scripts/new-secondary-item.mjs 的单元测试，由 npm run check 自动执行。

const ROOT = resolve(import.meta.dirname, '..')
const SCRIPT = join(ROOT, 'scripts', 'new-secondary-item.mjs')

function run(args, cwd = ROOT) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' })
}

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'mmg-secondary-scaffold-'))
  try {
    return fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 仓库里受版本管理的中学文件，脚手架不应改动它们
const PROTECTED = [
  'web/src/secondary/catalog.js', 'web/src/secondary/demos.js', 'web/src/secondary/demos.jsx',
  'web/src/secondary/README.md', 'web/src/pages/SecondaryCards.jsx', 'web/src/App.jsx',
]
const snapshot = () => PROTECTED.map((file) => readFileSync(join(ROOT, file), 'utf8'))

test('生成知识卡：写出卡片片段、互动示例组件和登记步骤，且不改动现有文件', () => {
  withTempDir((dir) => {
    const before = snapshot()
    const out = join(dir, 'card')
    const result = run(['--type', 'card', '--id', 'tide-range', '--level', 'senior', '--title', '潮差', '--out-dir', out])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(readdirSync(out).sort(), ['NEXT-STEPS.md', 'card.entry.js', 'demo.jsx'])
    const entry = readFileSync(join(out, 'card.entry.js'), 'utf8')
    for (const field of ['id', 'demo', 'level', 'title', 'topic', 'definition', 'applications', 'boundary', 'example', 'activity', 'context']) {
      assert.match(entry, new RegExp('\\b' + field + ':'), '卡片片段缺少 ' + field)
    }
    assert.match(entry, /id: 'tide-range', demo: 'tide-range', level: 'senior', title: '潮差'/)
    assert.match(entry, /export const lessonEntry/)
    assert.match(entry, /task: '高中'/)
    const demo = readFileSync(join(out, 'demo.jsx'), 'utf8')
    assert.match(demo, /export default function TideRangeDemo/)
    assert.match(demo, /SecondaryCharts\.jsx/)
    // 生成的 JSX 能被 esbuild 正常编译
    assert.doesNotThrow(() => transformSync(demo, { loader: 'jsx' }))
    const steps = readFileSync(join(out, 'NEXT-STEPS.md'), 'utf8')
    assert.match(steps, /catalog\.js/)
    assert.match(steps, /DEMO_KEYS/)
    assert.deepEqual(snapshot(), before)
  })
})

test('生成的卡片片段可以作为模块导入，字段符合目录契约', async () => {
  await new Promise((done) => done())
  const dir = mkdtempSync(join(tmpdir(), 'mmg-secondary-scaffold-'))
  try {
    const out = join(dir, 'card')
    const result = run(['--type=card', '--id=ratio-compare', '--level=junior', '--title=比例与比较', '--out-dir=' + out])
    assert.equal(result.status, 0, result.stderr)
    const mod = await import(pathToFileURL(join(out, 'card.entry.js')).href)
    const card = mod.cardEntry
    assert.match(card.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    assert.equal(card.level, 'junior')
    assert.equal(mod.lessonEntry.task, '初中')
    assert.ok(card.control.min < card.control.max && card.control.initial >= card.control.min && card.control.initial <= card.control.max)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('生成课堂案例：字段对齐课堂案例工作台的案例结构', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mmg-secondary-scaffold-'))
  try {
    const out = join(dir, 'case')
    const result = run(['--type', 'case', '--id', 'senior-bridge', '--level', 'senior', '--title', "桥的'承重'", '--out-dir', out])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(readdirSync(out).sort(), ['NEXT-STEPS.md', 'case.entry.js'])
    const mod = await import(pathToFileURL(join(out, 'case.entry.js')).href)
    const item = mod.caseEntry
    assert.equal(item.id, 'senior-bridge')
    assert.equal(item.title, "桥的'承重'")
    for (const field of ['title', 'summary', 'source', 'scenario', 'deliverable']) assert.equal(typeof item[field], 'string', field)
    assert.match(item.source, /教学模拟/)
    assert.ok(item.facts.length >= 3 && item.variables.length >= 3 && item.checks.length >= 1)
    assert.ok(Array.isArray(item.relatedCards))
    for (const control of item.controls) {
      assert.ok(control.label && control.unit)
      assert.ok(control.min < control.max && control.initial >= control.min && control.initial <= control.max)
    }
    assert.equal(typeof item.compute, 'function')
    assert.deepEqual(item.compute({ input: 3 }), { input: 3, output: 3 })
    assert.match(readFileSync(join(out, 'NEXT-STEPS.md'), 'utf8'), /SECONDARY_CASES/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('--dry-run 打印内容但不写入文件', () => {
  withTempDir((dir) => {
    const out = join(dir, 'preview')
    const result = run(['--type', 'card', '--id', 'dry-card', '--level', 'junior', '--title', '预览卡', '--dry-run', '--out-dir', out])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /\[dry-run\]/)
    assert.match(result.stdout, /card\.entry\.js/)
    assert.match(result.stdout, /id: 'dry-card'/)
    assert.equal(existsSync(out), false)
    assert.deepEqual(readdirSync(dir), [])
  })
})

test('非法 id、学段、类型、空标题和禁用措辞都会以非零状态退出且不写文件', () => {
  withTempDir((dir) => {
    const cases = [
      [['--type', 'card', '--id', 'Bad_ID', '--level', 'junior', '--title', '标题'], /kebab-case/],
      [['--type', 'card', '--id', '-lead', '--level', 'junior', '--title', '标题'], /kebab-case/],
      [['--type', 'card', '--id', 'double--dash', '--level', 'junior', '--title', '标题'], /kebab-case/],
      [['--type', 'card', '--id', '../escape', '--level', 'junior', '--title', '标题'], /kebab-case/],
      [['--type', 'card', '--level', 'junior', '--title', '标题'], /--id/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'middle', '--title', '标题'], /--level/],
      [['--type', 'lesson', '--id', 'ok-id', '--level', 'junior', '--title', '标题'], /--type/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'junior', '--title', '   '], /--title 不能为空/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'junior'], /--title 不能为空/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'junior', '--title', '猜一猜周期'], /猜一猜/],
      [['--type', 'case', '--id', 'ok-case', '--level', 'senior', '--title', '先猜测再验证'], /猜测/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'junior', '--title'], /缺少取值/],
      [['--type', 'card', '--id', 'ok-id', '--level', 'junior', '--title', '标题', '--wat'], /无法识别/],
    ]
    cases.forEach(([args, pattern], index) => {
      const out = join(dir, 'bad-' + index)
      const result = run([...args, '--out-dir', out])
      assert.notEqual(result.status, 0, '应当失败：' + args.join(' '))
      assert.match(result.stderr, pattern, args.join(' '))
      assert.equal(existsSync(out), false, '失败时不应写文件：' + args.join(' '))
    })
  })
})

test('输出目录已有同名文件时拒绝覆盖', () => {
  withTempDir((dir) => {
    const out = join(dir, 'again')
    const args = ['--type', 'case', '--id', 'again-case', '--level', 'junior', '--title', '重复生成', '--out-dir', out]
    assert.equal(run(args).status, 0)
    writeFileSync(join(out, 'case.entry.js'), '// 组员已经改过\n')
    const second = run(args)
    assert.notEqual(second.status, 0)
    assert.match(second.stderr, /未覆盖/)
    assert.equal(readFileSync(join(out, 'case.entry.js'), 'utf8'), '// 组员已经改过\n')
  })
})

test('--help 正常退出并显示用法', () => {
  const result = run(['--help'])
  assert.equal(result.status, 0)
  assert.match(result.stdout, /--dry-run/)
})
