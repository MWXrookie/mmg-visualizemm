import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import { SECONDARY_CASES } from '../web/src/secondary/workbench/cases.js'
import {
  MAX_PORTFOLIO_BYTES,
  PORTFOLIO_SCHEMA,
  PORTFOLIO_VERSION,
  applyPortfolioImport,
  buildPortfolioMarkdown,
  buildSamplePortfolio,
  clearAllSecondaryPortfolio,
  computeImportDiff,
  exportPortfolioSnapshot,
  summarizePortfolio,
  validatePortfolioPayload,
} from '../web/src/secondary/portfolio/portfolioData.js'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)) },
    removeItem: (k) => { map.delete(k) },
    clear: () => { map.clear() },
    _map: map,
  }
}

test('路由解析支持 #/secondary/portfolio 及其非法子路径标记', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary/portfolio'), { kind: 'portfolio' })
  assert.deepEqual(parseSecondaryHash('#/secondary/portfolio?demo=1'), { kind: 'portfolio' })
  assert.deepEqual(parseSecondaryHash('#/secondary/portfolio/extra'), { kind: 'portfolio', unknown: true })
})

test('示例学习档案通过严格校验且包含丰富的多卡多案与探索记录', () => {
  const sample = buildSamplePortfolio()
  const validated = validatePortfolioPayload(sample)
  assert.equal(validated.ok, true)
  assert.equal(validated.data.schema, PORTFOLIO_SCHEMA)
  assert.equal(validated.data.version, PORTFOLIO_VERSION)

  const summary = summarizePortfolio(validated.data)
  assert.ok(summary.cardsViewedCount >= 4, '示例应包含至少 4 张知识卡')
  assert.ok(summary.casesWithProgressCount >= 3, '示例应包含至少 3 个课堂案例')
  assert.ok(summary.totalRevisionsCount >= 3, '示例应包含多条修订记录')
  assert.equal(summary.explorerStatus.started, true)
  assert.ok(summary.explorerStatus.rowCount >= 6)
  assert.equal(summary.caseRows.length, SECONDARY_CASES.length)

  const serialized = JSON.stringify(sample)
  assert.ok(!serialized.includes('猜一猜'))
  assert.ok(!serialized.includes('猜测'))
})

test('validatePortfolioPayload 拒绝畸形/超限/类型错误载荷，并安全忽略未知字段', () => {
  assert.equal(validatePortfolioPayload('').ok, false)
  assert.equal(validatePortfolioPayload('{not-json').ok, false)
  assert.equal(validatePortfolioPayload('[]').ok, false)
  assert.equal(validatePortfolioPayload({ schema: 'wrong', version: 1 }).ok, false)
  assert.equal(validatePortfolioPayload({ schema: PORTFOLIO_SCHEMA, version: 99 }).ok, false)
  assert.equal(validatePortfolioPayload({ schema: PORTFOLIO_SCHEMA, version: 1, cards: { favorites: 'bad' } }).ok, false)
  assert.equal(validatePortfolioPayload({ schema: PORTFOLIO_SCHEMA, version: 1, cases: [] }).ok, false)

  // 超大载荷拒绝
  const huge = JSON.stringify({
    schema: PORTFOLIO_SCHEMA,
    version: 1,
    meta: { studentName: 'a'.repeat(MAX_PORTFOLIO_BYTES + 2048) },
  })
  const hugeRes = validatePortfolioPayload(huge)
  assert.equal(hugeRes.ok, false)
  assert.match(hugeRes.error, /512 KB/)

  // 未知顶层键与未知卡片/案例 ID 应安全忽略而不报错
  const withUnknown = {
    schema: PORTFOLIO_SCHEMA,
    version: 1,
    unexpectedKey: { nested: true },
    anotherUnknown: 123,
    cards: {
      favorites: ['purchase-graph', 'non-existent-card', 'purchase-graph'],
      lastViewed: 'unknown-card-id',
    },
    cases: {
      'non-existent-case': { problem: 'ignored' },
    },
  }
  const res = validatePortfolioPayload(withUnknown)
  assert.equal(res.ok, true)
  assert.equal(res.warnings.length, 1)
  assert.deepEqual(res.data.cards.favorites, ['purchase-graph'])
  assert.equal(res.data.cards.lastViewed, null)
  assert.deepEqual(Object.keys(res.data.cases), [])
  assert.equal('unexpectedKey' in res.data, false)
})

test('导出、差异预览与合并/覆盖导入按规范运作并保留本机未冲突内容', () => {
  const store = createMemoryStorage()
  const sample = buildSamplePortfolio()

  // 先写入本机独有记录：1 张本机收藏 + junior-commute 案例 + 1 条 junior-purchase 本机文本
  const localSeed = {
    schema: PORTFOLIO_SCHEMA,
    version: PORTFOLIO_VERSION,
    meta: { studentName: '林同学', className: '', semester: '' },
    cards: {
      favorites: ['ratio-scale'],
      lastViewed: 'ratio-scale',
    },
    cases: {
      'junior-commute': {
        version: 1,
        step: 2,
        problem: '比较步行与骑行在 3 公里时的总耗时。',
        assumptions: '假设路口红绿灯等待时间计入平均速度。',
        conclusion: '3 公里时骑行耗时约 16 分钟。',
      },
    },
    explorer: null,
    teacherChecks: {},
  }
  const seedRes = applyPortfolioImport(localSeed, 'replace', store)
  assert.equal(seedRes.ok, true)

  const currentBeforeMerge = exportPortfolioSnapshot(store)
  const diff = computeImportDiff(currentBeforeMerge, sample)
  assert.equal(diff.cards.favoritesToAdd.length, 5)
  assert.deepEqual(diff.cards.favoritesLocalOnly, ['ratio-scale'])
  assert.equal(diff.cases.added.length, 4)
  assert.deepEqual(diff.cases.localOnly, ['junior-commute'])
  assert.equal(diff.explorer.willAdd, true)

  // 合并导入：本机 ratio-scale 与 junior-commute 必须保留，且示例的 4 个案例与 5 张收藏均合入
  const mergeRes = applyPortfolioImport(sample, 'merge', store)
  assert.equal(mergeRes.ok, true)
  const afterMerge = exportPortfolioSnapshot(store)
  assert.ok(afterMerge.cards.favorites.includes('ratio-scale'))
  assert.ok(afterMerge.cards.favorites.includes('purchase-graph'))
  assert.equal(afterMerge.cards.favorites.length, 6)
  assert.equal(afterMerge.cards.lastViewed, 'ratio-scale')
  assert.ok(afterMerge.cases['junior-commute'])
  assert.ok(afterMerge.cases['junior-purchase'])
  assert.equal(Object.keys(afterMerge.cases).length, 5)
  assert.equal(afterMerge.meta.studentName, '林同学')
  assert.equal(afterMerge.meta.className, '高一（3）班')

  // 覆盖导入：仅保留 sample 中的记录，清空 junior-commute 与 ratio-scale
  const replaceRes = applyPortfolioImport(sample, 'replace', store)
  assert.equal(replaceRes.ok, true)
  const afterReplace = exportPortfolioSnapshot(store)
  assert.equal(afterReplace.cards.favorites.includes('ratio-scale'), false)
  assert.equal(afterReplace.cases['junior-commute'], undefined)
  assert.equal(Object.keys(afterReplace.cases).length, 4)

  // 清空函数应完全清理本机记录
  assert.equal(clearAllSecondaryPortfolio(store), true)
  const afterClear = exportPortfolioSnapshot(store)
  assert.equal(summarizePortfolio(afterClear).hasAnyData, false)
})

test('buildPortfolioMarkdown 生成完整清晰的 Markdown 且不含禁止用语', () => {
  const sample = buildSamplePortfolio()
  const md = buildPortfolioMarkdown(sample)
  assert.match(md, /# 中学数学建模 · 离线学习档案汇总/)
  assert.match(md, /姓名：示例同学/)
  assert.match(md, /班级秋游水果采购/)
  assert.match(md, /港口潮汐与赶海活动/)
  assert.match(md, /小数据探索工坊/)
  assert.ok(!md.includes('猜一猜'))
  assert.ok(!md.includes('猜测'))
})

test('学习档案源码中不包含「猜一猜」或「猜测」措辞', async () => {
  const files = [
    new URL('../web/src/secondary/portfolio/portfolioData.js', import.meta.url),
    new URL('../web/src/secondary/portfolio/LearningPortfolio.jsx', import.meta.url),
  ]
  for (const file of files) {
    const content = await readFile(file, 'utf8')
    assert.ok(!content.includes('猜一猜'), `不应包含「猜一猜」: ${file.pathname}`)
    assert.ok(!content.includes('猜测'), `不应包含「猜测」: ${file.pathname}`)
  }
})
