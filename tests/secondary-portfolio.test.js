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

test('6 维建模能力雷达：空档案时 6 个维度均为 0%，且每维权重之和可核对', async () => {
  const { computeCompetencyRadar, RADAR_AXES, radarGeometry } = await import('../web/src/secondary/portfolio/competencyRadar.js')
  const radar = computeCompetencyRadar({ cards: { favorites: [], lastViewed: null }, cases: {}, explorer: null })
  assert.equal(radar.axes.length, 6)
  assert.deepEqual(radar.axes.map((a) => a.label), ['问题抽象', '关系建模', '参数检验', '误差与偏差', '权衡决策', '报告表达'])
  assert.deepEqual(radar.axes.map((a) => a.score), [0, 0, 0, 0, 0, 0])
  assert.equal(radar.hasAnyRecord, false)
  assert.equal(RADAR_AXES.length, 6)
  for (const axis of radar.axes) {
    assert.ok(axis.totalWeight > 0)
    assert.equal(axis.earnedWeight, 0)
    assert.ok(axis.items.every((item) => item.earned === 0))
  }
  const geo = radarGeometry({ cx: 100, cy: 100, radius: 50, scores: [0, 0, 0, 0, 0, 0] })
  assert.equal(geo.rings.length, 4)
  assert.equal(geo.dataPoints.length, 6)
  assert.ok(geo.dataPoints.every((p) => p.x === 100 && p.y === 100), '全 0 时数据多边形收缩到中心')
})

test('6 维建模能力雷达：示例档案得到确定性的部分覆盖度，且明细之和等于得分', async () => {
  const { computeCompetencyRadar } = await import('../web/src/secondary/portfolio/competencyRadar.js')
  const sample = buildSamplePortfolio()
  const a = computeCompetencyRadar(sample)
  const b = computeCompetencyRadar(buildSamplePortfolio())
  assert.deepEqual(a.axes.map((x) => x.score), b.axes.map((x) => x.score), '同一输入重复计算结果一致')
  assert.equal(a.hasAnyRecord, true)
  for (const axis of a.axes) {
    assert.ok(axis.score > 0 && axis.score < 100, axis.label + ' 示例档案应为部分覆盖，实际 ' + axis.score)
    const earned = axis.items.reduce((sum, item) => sum + item.earned, 0)
    assert.ok(Math.abs(earned - axis.earnedWeight) < 0.35, axis.label + ' 明细之和应等于已获得权重')
    assert.ok(Math.abs(Math.round((axis.earnedWeight / axis.totalWeight) * 100) - axis.score) <= 1)
    for (const item of axis.items) assert.ok(item.earned <= item.weight + 1e-9)
  }
  // 示例收藏了「一次函数与图像交点」，关系建模明细中应列出该贡献
  const relation = a.axes.find((x) => x.id === 'relation')
  assert.ok(relation.items.some((item) => item.id === 'card:purchase-graph' && item.earned > 0))
  // 示例未收藏「抽样方式与样本偏差」
  const bias = a.axes.find((x) => x.id === 'bias')
  assert.ok(bias.items.some((item) => item.id === 'card:sample-bias' && item.earned === 0))
})

test('6 维建模能力雷达：全部记录完成后 6 个维度均为 100%', async () => {
  const { computeCompetencyRadar } = await import('../web/src/secondary/portfolio/competencyRadar.js')
  const { SECONDARY_CARD_IDS } = await import('../web/src/secondary/catalog.js')
  const full = buildSamplePortfolio()
  full.cards = { favorites: [...SECONDARY_CARD_IDS], lastViewed: null }
  for (const caseData of SECONDARY_CASES) {
    const base = full.cases['junior-purchase']
    full.cases[caseData.id] = {
      ...base,
      revisions: [base.revisions[0], base.revisions[1]],
    }
  }
  full.explorer = { ...full.explorer, activeModels: ['linear', 'quadratic'], studentNote: '完整记录' }
  if (!full.explorer.rows.some((r) => r.holdout)) full.explorer.rows[full.explorer.rows.length - 1].holdout = true
  const radar = computeCompetencyRadar(full)
  assert.deepEqual(radar.axes.map((x) => x.score), [100, 100, 100, 100, 100, 100])
  assert.equal(radar.average, 100)
})

test('学习档案 2.0 视图包含雷达、示例预览与 A4 成长档案入口，且不含禁止用语', async () => {
  const files = ['LearningPortfolio.jsx', 'CompetencyRadar.jsx', 'GrowthArchive.jsx', 'competencyRadar.js']
  for (const f of files) {
    const text = await readFile(new URL('../web/src/secondary/portfolio/' + f, import.meta.url), 'utf8')
    assert.ok(!text.includes('猜一猜') && !text.includes('猜测'), f)
  }
  const view = await readFile(new URL('../web/src/secondary/portfolio/LearningPortfolio.jsx', import.meta.url), 'utf8')
  assert.ok(view.includes('<CompetencyPanel'))
  assert.ok(view.includes('GrowthArchiveSheet'))
  const panel = await readFile(new URL('../web/src/secondary/portfolio/CompetencyRadar.jsx', import.meta.url), 'utf8')
  assert.ok(panel.includes('载入示例档案预览'))
  assert.ok(panel.includes('打印 / 导出 A4 成长档案'))
})
