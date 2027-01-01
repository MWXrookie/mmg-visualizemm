import test from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CARDS, levelLabel } from '../web/src/secondary/catalog.js'
import { SECONDARY_CASES } from '../web/src/secondary/workbench/cases.js'
import { LAB_DEFINITIONS } from '../web/src/secondary/labs/labsMath.js'
import { STUDENT_LAB_IDS } from '../web/src/secondary/routes.js'
import { SECONDARY_SURFACES, buildSecondaryQuickOpenItems, filterQuickOpenItems } from '../web/src/components/secondaryQuickOpen.js'

test('quick open: 动态索引 7 个学生中学功能页、3 个课标原理微实验、24 张知识卡与 6 个示范案例（不含教师入口）', () => {
  assert.equal(SECONDARY_SURFACES.length, 7)
  assert.equal(SECONDARY_CARDS.length, 24)
  assert.equal(SECONDARY_CASES.length, 6)
  const items = buildSecondaryQuickOpenItems()
  assert.equal(STUDENT_LAB_IDS.length, 3)
  assert.equal(items.length, 40)
  const ids = items.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length, '索引 id 不应重复')
  for (const surface of ['secondary', 'secondary/cards', 'secondary/cases', 'secondary/explorer', 'secondary/labs', 'secondary/map', 'secondary/portfolio']) {
    assert.ok(ids.includes(surface), '缺少学生功能页 ' + surface)
  }
  assert.ok(!ids.includes('secondary/teacher'), '学生检索不应包含教师备课台')
  assert.ok(!ids.includes('secondary/compare'), '学生检索不应包含多组讲评台')
  for (const lab of LAB_DEFINITIONS.filter((entry) => STUDENT_LAB_IDS.includes(entry.id))) {
    const item = items.find((entry) => entry.id === 'secondary/labs/' + lab.id)
    assert.ok(item, '缺少课标微实验 ' + lab.id)
    assert.equal(item.label, lab.title)
    assert.equal(item.type, '中学课标微实验')
  }
  for (const card of SECONDARY_CARDS) {
    const item = items.find((entry) => entry.id === 'secondary/' + card.id)
    assert.ok(item, '缺少知识卡 ' + card.id)
    assert.equal(item.label, card.title)
    assert.ok(item.type.includes(levelLabel(card.level)), card.id + ' 应标注学段')
  }
  for (const c of SECONDARY_CASES) {
    const item = items.find((entry) => entry.id === 'secondary/cases/' + c.id)
    assert.ok(item, '缺少示范案例 ' + c.id)
    assert.equal(item.label, c.title)
    assert.ok(item.type.includes(levelLabel(c.level)), c.id + ' 应标注学段')
  }
})

test('quick open: 中文关键词检索能把目标排在首位，且屏蔽教师/超课标入口', () => {
  const items = buildSecondaryQuickOpenItems()
  const first = (q) => filterQuickOpenItems(items, q)[0]?.id
  assert.equal(first('牛顿冷却'), 'secondary/cases/senior-cooling')
  assert.equal(first('冷却'), 'secondary/cases/senior-cooling')
  assert.equal(first('图谱'), 'secondary/map')
  assert.equal(first('通勤'), 'secondary/cases/junior-commute')
  assert.equal(first('探索工坊'), 'secondary/explorer')
  assert.equal(first('变量与单位'), 'secondary/purchase-variables')
  assert.equal(first('课标原理微实验'), 'secondary/labs')
  assert.equal(first('抽样偏差与辛普森悖论反转'), 'secondary/labs/simpson')
  assert.equal(first('双波叠加与容量受限增长'), 'secondary/labs/wave-growth')
  assert.equal(first('随机模拟与大数收敛'), 'secondary/labs/monte-carlo')
  assert.equal(first('蒙特卡洛'), 'secondary/labs/monte-carlo')
  assert.equal(first('辛普森'), 'secondary/labs/simpson')
  assert.equal(first('单位一致性'), 'secondary/unit-dimensional-check')
  assert.equal(first('外推'), 'secondary/extrapolation-boundary')
  assert.equal(first('基率'), 'secondary/conditional-probability-base-rate')
  assert.equal(filterQuickOpenItems(items, '备课').length, 0)
  assert.equal(filterQuickOpenItems(items, '排队').length, 0)
  assert.equal(filterQuickOpenItems(items, '  ').length, 40)
  assert.equal(filterQuickOpenItems(items, '不存在的关键词xyz').length, 0)
})

test('quick open: 按学段检索能找到对应卡片与示范案例', () => {
  const items = buildSecondaryQuickOpenItems()
  const junior = filterQuickOpenItems(items, '初中').map((item) => item.id)
  for (const card of SECONDARY_CARDS.filter((c) => c.level === 'junior')) assert.ok(junior.includes('secondary/' + card.id))
  for (const c of SECONDARY_CASES.filter((c) => c.level === 'junior')) assert.ok(junior.includes('secondary/cases/' + c.id))
  const senior = filterQuickOpenItems(items, '高中').map((item) => item.id)
  for (const c of SECONDARY_CASES.filter((c) => c.level === 'senior')) assert.ok(senior.includes('secondary/cases/' + c.id))
})

test('quick open: 完全匹配标题优先于标题包含，标题包含优先于仅关键词匹配', () => {
  const items = [
    { label: '关键词命中', keywords: '潮汐', id: 'k' },
    { label: '潮汐与周期', keywords: '', id: 'l' },
    { label: '潮汐', keywords: '', id: 'e' },
  ]
  assert.deepEqual(filterQuickOpenItems(items, '潮汐').map((item) => item.id), ['e', 'l', 'k'])
})

test('quick open: 在中学板块内搜索 Logistic 优先命中中学微实验而非大学方法卡', () => {
  const mixed = [
    { type: '大学方法', label: '逻辑回归 Logistic', id: 'logistic', keywords: '分类 逻辑回归 Logistic' },
    ...buildSecondaryQuickOpenItems(),
  ]
  const inSecondary = filterQuickOpenItems(mixed, 'Logistic', { preferSecondary: true })
  assert.equal(inSecondary[0]?.id, 'secondary/labs/wave-growth')
  const inDefault = filterQuickOpenItems(mixed, 'Logistic')
  assert.equal(inDefault[0]?.id, 'logistic')
})
