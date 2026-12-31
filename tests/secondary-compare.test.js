import test from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CASES, findSecondaryCase, initialParams } from '../web/src/secondary/workbench/cases.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import {
  CLASSROOM_DEMO_NOTICE,
  CLASSROOM_DEMO_PACKS_BY_CASE,
  DEMO_GROUPS_BY_CASE,
  GROUP_SCHEMA,
  MAX_GROUPS,
  MAX_JSON_BYTES,
  buildGroupPackage,
  computeGroupComparison,
  computeGroupDistribution,
  escapeCsvCell,
  formatComparisonCsv,
  formatComparisonMarkdown,
  getClassroomDemoPack,
  getDemoGroups,
  validateGroupPackage,
} from '../web/src/secondary/compare/compareData.js'

test('routes: 解析 #/secondary/compare 与指定案例路径（默认学生模式隔离，?mode=teacher 放行）', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary/compare'), { kind: 'compare', caseId: null, teacherMode: false })
  assert.deepEqual(parseSecondaryHash('#/secondary/compare/senior-tide'), { kind: 'compare', caseId: 'senior-tide', teacherMode: false })
  assert.deepEqual(parseSecondaryHash('#/secondary/compare/senior-tide?mode=teacher'), { kind: 'compare', caseId: 'senior-tide', teacherMode: true })
  assert.deepEqual(parseSecondaryHash('#/secondary/compare/unknown-case'), { kind: 'compare', caseId: null, teacherMode: false, unknown: true })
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

test('compareData: 6 个案例均内置 6 组课堂演示样例包、全部通过校验且不含禁用词', () => {
  assert.equal(MAX_GROUPS, 6)
  assert.equal(Object.keys(CLASSROOM_DEMO_PACKS_BY_CASE).length, 6)
  assert.equal(CLASSROOM_DEMO_NOTICE, '教学模拟演示数据，非真实学生提交')
  const forbidden = ['猜一猜', '猜测', '第一名', '获胜', '胜出', '得分']

  for (const c of SECONDARY_CASES) {
    const pack = getClassroomDemoPack(c.id)
    assert.equal(pack.length, 6, `案例 ${c.id} 课堂演示包应有 6 组`)
    for (const g of pack) {
      assert.equal(g.isDemo, true)
      assert.equal(g.isClassroomPack, true)
      assert.ok(typeof g.revisionNote === 'string' && g.revisionNote.length > 0, `${c.id} ${g.groupName} 应包含修订记录`)
      const checked = validateGroupPackage(g, c.id)
      assert.equal(checked.ok, true, `${c.id} ${g.groupName} 校验失败：${checked.error || ''}`)
      assert.equal(checked.group.revisionNote, g.revisionNote)
      const serialized = JSON.stringify(g)
      for (const word of forbidden) {
        assert.equal(serialized.includes(word), false, `${g.groupName} 不应包含禁用词「${word}」`)
      }
    }
  }
})

test('compareData: computeGroupDistribution 准确计算全班中位数、最值、四分位与离散跨度', () => {
  for (const c of SECONDARY_CASES) {
    const pack = getClassroomDemoPack(c.id)
    const compared = computeGroupComparison(c, pack)
    const dist = computeGroupDistribution(c, compared)

    assert.equal(dist.count, 6)
    assert.equal(dist.points.length, 6)
    assert.ok(typeof dist.min === 'number' && Number.isFinite(dist.min))
    assert.ok(typeof dist.max === 'number' && Number.isFinite(dist.max))
    assert.ok(typeof dist.median === 'number' && Number.isFinite(dist.median))
    assert.ok(dist.min <= dist.q1 && dist.q1 <= dist.median && dist.median <= dist.q3 && dist.q3 <= dist.max)
    assert.equal(dist.spread, Math.round((dist.max - dist.min) * 100) / 100)

    // 校验 6 组偶数中位数 = 排序后第 3、4 项均值
    const sorted = dist.points.map((p) => p.value).sort((a, b) => a - b)
    const expectedMedian = Math.round(((sorted[2] + sorted[3]) / 2) * 100) / 100
    assert.equal(dist.median, expectedMedian, `${c.id} 中位数计算应精确匹配`)

    for (const pt of dist.points) {
      assert.equal(pt.deltaFromMedian, Math.round((pt.value - dist.median) * 100) / 100)
    }
  }

  // senior-growth 切换线性模式应返回线性检验点 MAE
  const growthCase = findSecondaryCase('senior-growth')
  const growthCompared = computeGroupComparison(growthCase, getClassroomDemoPack('senior-growth'))
  const linDist = computeGroupDistribution(growthCase, growthCompared, { growthMode: 'lin' })
  assert.match(linDist.label, /线性检验点/)
  assert.equal(linDist.count, 6)

  // 空小组列表安全返回 count=0
  const emptyDist = computeGroupDistribution(growthCase, [])
  assert.equal(emptyDist.count, 0)
  assert.equal(emptyDist.median, null)
})

test('安全边界：防原型污染（__proto__/constructor/prototype）与 CSV 公式注入转义', () => {
  const tideCase = findSecondaryCase('senior-tide')
  const validBase = buildGroupPackage(tideCase, {}, '安全测试组')

  // JSON 字符串中的 __proto__ 键应被拦截
  const protoRoot = '{"schema":"mmg_secondary_group_v1","__proto__":{"polluted":true},"caseId":"senior-tide","groupName":"恶意组","params":{"mean":2.2,"amplitude":0.8,"period":12.4,"peak":4,"windowStart":19,"windowEnd":23}}'
  assert.equal(validateGroupPackage(protoRoot, 'senior-tide').ok, false)

  const protoParams = '{"schema":"mmg_secondary_group_v1","caseId":"senior-tide","groupName":"恶意组","params":{"__proto__":{"polluted":true},"mean":2.2,"amplitude":0.8,"period":12.4,"peak":4,"windowStart":19,"windowEnd":23}}'
  assert.equal(validateGroupPackage(protoParams, 'senior-tide').ok, false)

  const ctorParams = { ...validBase, params: { ...validBase.params, constructor: { prototype: {} } } }
  assert.equal(validateGroupPackage(ctorParams, 'senior-tide').ok, false)
  assert.equal(({}).polluted, undefined)

  // CSV 单元格公式注入防护
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)")
  assert.equal(escapeCsvCell('+1+2'), "'+1+2")
  assert.equal(escapeCsvCell('-10'), "'-10")
  assert.equal(escapeCsvCell('@cmd'), "'@cmd")
  assert.equal(escapeCsvCell('\tcalc'), "'\tcalc")
  assert.equal(escapeCsvCell('含,逗号和"引号"'), '"含,逗号和""引号"""')

  const csv = formatComparisonCsv(tideCase, [{ ...validBase, groupName: '=HYPERLINK("http://x")', visible: true }])
  assert.ok(csv.includes("\"'=HYPERLINK(\"\"http://x\"\")\""))
})
