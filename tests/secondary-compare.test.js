import test from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CASES, findSecondaryCase, initialParams } from '../web/src/secondary/workbench/cases.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import {
  DEMO_GROUPS_BY_CASE,
  GROUP_SCHEMA,
  MAX_JSON_BYTES,
  buildGroupPackage,
  computeGroupComparison,
  formatComparisonMarkdown,
  getDemoGroups,
  validateGroupPackage,
} from '../web/src/secondary/compare/compareData.js'

test('routes: 解析 #/secondary/compare 与指定案例路径', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary/compare'), { kind: 'compare', caseId: null })
  assert.deepEqual(parseSecondaryHash('#/secondary/compare/senior-tide'), { kind: 'compare', caseId: 'senior-tide' })
  assert.deepEqual(parseSecondaryHash('#/secondary/compare/unknown-case'), { kind: 'compare', caseId: null, unknown: true })
})

test('compareData: 6 个案例均内置 3 个有效课堂示例小组且全部通过校验', () => {
  assert.equal(SECONDARY_CASES.length, 6)
  for (const c of SECONDARY_CASES) {
    const demos = getDemoGroups(c.id)
    assert.equal(demos.length, 3, `案例 ${c.id} 应有 3 个示例小组`)
    for (const g of demos) {
      assert.equal(g.isDemo, true)
      const checked = validateGroupPackage(g, c.id)
      assert.equal(checked.ok, true, `${c.id} 示例组 ${g.groupName} 校验失败：${checked.error || ''}`)
    }
  }
  assert.equal(Object.keys(DEMO_GROUPS_BY_CASE).length, 6)
})

test('compareData: buildGroupPackage 序列化后可通过 validateGroupPackage 往返校验', () => {
  for (const c of SECONDARY_CASES) {
    const draft = {
      params: initialParams(c),
      assumptions: '保留核心变量，忽略次要扰动。',
      model: '使用本案标准函数模型。',
      evidence: '已核对检验点上的预测减观测。',
      conclusion: '给出适用条件与结论。',
    }
    const pkg = buildGroupPackage(c, draft, '测试小组 A')
    assert.equal(pkg.schema, GROUP_SCHEMA)
    assert.equal(pkg.caseId, c.id)
    const parsed = validateGroupPackage(JSON.stringify(pkg), c.id)
    assert.equal(parsed.ok, true)
    assert.equal(parsed.group.groupName, '测试小组 A')
    assert.equal(parsed.group.assumptions, draft.assumptions)
    assert.equal(parsed.group.modelDesc, draft.model)
  }
})

test('compareData: validateGroupPackage 拒绝非法 JSON、超大文本、错配案例与非法参数', () => {
  // 空文本与格式损坏
  assert.equal(validateGroupPackage('').ok, false)
  assert.equal(validateGroupPackage('{ broken json').ok, false)

  // 超出长度上限
  const huge = '{"schema":"mmg_secondary_group_v1","pad":"' + 'a'.repeat(MAX_JSON_BYTES + 10) + '"}'
  assert.equal(validateGroupPackage(huge).ok, false)

  // schema 不匹配
  const badSchema = validateGroupPackage({ schema: 'wrong_v0', caseId: 'senior-tide', groupName: '甲组', params: {} })
  assert.equal(badSchema.ok, false)
  assert.match(badSchema.error, /格式标识不匹配/)

  // 案例错配
  const tideCase = findSecondaryCase('senior-tide')
  const tidePkg = buildGroupPackage(tideCase, {}, '潮汐一组')
  const mismatch = validateGroupPackage(tidePkg, 'junior-purchase')
  assert.equal(mismatch.ok, false)
  assert.match(mismatch.error, /不一致/)

  // 非有限参数
  const nanPkg = { ...tidePkg, params: { ...tidePkg.params, period: 'abc' } }
  assert.equal(validateGroupPackage(nanPkg, 'senior-tide').ok, false)

  // 潮汐周期 <= 0 或时段倒置
  const zeroPeriod = { ...tidePkg, params: { ...tidePkg.params, period: 0 } }
  assert.equal(validateGroupPackage(zeroPeriod, 'senior-tide').ok, false)
  const badWindow = { ...tidePkg, params: { ...tidePkg.params, windowStart: 22, windowEnd: 20 } }
  assert.equal(validateGroupPackage(badWindow, 'senior-tide').ok, false)

  // 增长率 <= -100%
  const growthCase = findSecondaryCase('senior-growth')
  const growthPkg = buildGroupPackage(growthCase, {}, '增长组')
  assert.equal(validateGroupPackage({ ...growthPkg, params: { ...growthPkg.params, r: -100 } }, 'senior-growth').ok, false)

  // 采购量或用水量为负
  const waterCase = findSecondaryCase('junior-water')
  const waterPkg = buildGroupPackage(waterCase, {}, '节水组')
  assert.equal(validateGroupPackage({ ...waterPkg, params: { ...waterPkg.params, usage: -3 } }, 'junior-water').ok, false)
})

test('compareData: 多组确定性计算与客观 Markdown 讲评汇总（无打分/排名/猜测用语）', () => {
  const forbidden = ['猜一猜', '猜测', '第一名', '获胜', '胜出', '得分']
  for (const c of SECONDARY_CASES) {
    const demos = getDemoGroups(c.id)
    const compared = computeGroupComparison(c, demos)
    assert.equal(compared.length, 3)
    for (const item of compared) {
      assert.ok(item.metrics.length >= 3)
      assert.ok(item.formulaText.length > 0)
    }
    if (c.id === 'senior-tide') {
      assert.equal(compared[0].holdoutStats.count, 2)
      assert.ok(typeof compared[0].holdoutStats.meanAbs === 'number')
    }
    if (c.id === 'senior-growth') {
      assert.equal(compared[0].expHoldout.count, 2)
      assert.equal(compared[0].linHoldout.count, 2)
    }
    const md = formatComparisonMarkdown(c, demos)
    assert.ok(md.includes(c.title))
    assert.ok(md.includes(demos[0].groupName))
    assert.ok(md.includes('不作评分或排序'))
    for (const word of forbidden) {
      assert.equal(md.includes(word), false, `Markdown 不应包含禁用词「${word}」`)
    }
  }
})

test('安全边界：导入参数超滑块范围应被拒绝、caseVersion 截断且 tideCompute 具备硬循环上限', () => {
  const tideCase = SECONDARY_CASES.find((c) => c.id === 'senior-tide')
  const oomPkg = {
    schema: GROUP_SCHEMA,
    groupName: '极端测试组',
    caseId: 'senior-tide',
    caseVersion: 'v'.repeat(80),
    params: { mean: 2.2, amplitude: 0.8, period: 12.4, peak: 4, windowStart: -1e6, windowEnd: 1e6, threshold: 2 },
  }
  const rejected = validateGroupPackage(oomPkg, 'senior-tide')
  assert.equal(rejected.ok, false)
  assert.match(rejected.error, /超出允许范围/)

  // 即使直接调用 tideCompute 传入极端窗口，也被硬上限截断至 200 步以内，避免 OOM
  const direct = tideCase.compute({ mean: 2.2, amplitude: 0.8, period: 12.4, peak: 4, windowStart: -1e6, windowEnd: 1e6, threshold: 2 })
  assert.ok(direct.window.length <= 200)

  // caseVersion 长度被截断至 32 字符
  const okPkg = {
    schema: GROUP_SCHEMA,
    groupName: '正常测试组',
    caseId: 'senior-tide',
    caseVersion: 'v'.repeat(80),
    params: { mean: 2.2, amplitude: 0.8, period: 12.4, peak: 4, windowStart: 19, windowEnd: 23, threshold: 2 },
  }
  const accepted = validateGroupPackage(okPkg, 'senior-tide')
  assert.equal(accepted.ok, true)
  assert.equal(accepted.group.caseVersion.length, 32)
})
