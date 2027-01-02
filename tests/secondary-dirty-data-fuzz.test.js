/**
 * MMG_VisualizeMM 中学模块 · 脏数据 Fuzz、极值回归、存储损坏与原型链边界测试（W14）
 * 严格零空断言：每条测试直接调用真实生产导出函数并核对精确行为与不变量。
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  MAX_DATA_ABS,
  MAX_ROWS,
  STORAGE_KEY,
  computeModelEvaluation,
  createInitialExplorerState,
  fitModelToTrainingRows,
  initialParamsForRows,
  isAllowedDataValue,
  loadExplorerState,
  parseDelimitedData,
  parseStrictFinite,
  rowsToCsv,
  saveExplorerState,
} from '../web/src/secondary/explorer/explorerMath.js'

import {
  MAX_OPEN_PASTE_BYTES,
  OPEN_WORKBENCH_STORAGE_KEY,
  PASTE_LIMIT_MESSAGE,
  createProblemFromTemplate,
  importCsvIntoProblem,
  isPasteWithinLimit,
  loadOpenProblems,
  saveOpenProblems,
} from '../web/src/secondary/open-workbench/openWorkbenchData.js'

import {
  PORTFOLIO_SCHEMA,
  PORTFOLIO_VERSION,
  buildSamplePortfolio,
  validatePortfolioPayload,
} from '../web/src/secondary/portfolio/portfolioData.js'

import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import { niceTicks } from '../web/src/secondary/charts/scale.js'
import { EXPLORER_NODE_ID, buildConceptGraph } from '../web/src/secondary/map/mapData.js'

function createMulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createMemoryStorage(initial = {}, { onSet } = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      const str = String(value)
      if (onSet) onSet(key, str, map)
      map.set(key, str)
    },
    removeItem(key) {
      map.delete(key)
    },
  }
}

function makeQuotaError() {
  const err = new Error('Storage quota exceeded')
  err.name = 'QuotaExceededError'
  return err
}

// =========================================================================
// 1. CSV / 表格脏数据 + 公式注入防护 + 确定性 seeded Fuzz
// =========================================================================
describe('1. CSV / 表格脏数据、公式注入防护与确定性 Fuzz', () => {
  it('支持 BOM、CRLF/CR/LF 混用、Unicode 负号(−/－)、空行与带引号纯数字', () => {
    const dirty =
      '\uFEFF时间,读数,留作检验\r\n' +
      '\r\n' +
      '"\u22121.5","\uFF0D2.25",0\r' +
      '   \n' +
      '0,0,1\n' +
      '\uFF0D10,\u22120.5,检验\r\n'
    const res = parseDelimitedData(dirty)
    assert.equal(res.ok, true)
    assert.equal(res.xLabel, '时间')
    assert.equal(res.yLabel, '读数')
    assert.equal(res.errors.length, 0)
    assert.equal(res.skippedOutOfRangeCount, 0)
    assert.deepEqual(
      res.rows.map((r) => [r.x, r.y, r.holdout]),
      [
        [-1.5, -2.25, false],
        [0, 0, true],
        [-10, -0.5, true],
      ]
    )
  })

  it('缺列、乱码、引号内逗号与非十进制字面量（0x10/0b11）行为如实核验', () => {
    const mixed = 'x,y\n1\n\u0000\u0007,abc\n2,3'
    const resMixed = parseDelimitedData(mixed)
    assert.equal(resMixed.ok, false)
    assert.deepEqual(
      resMixed.rows.map((r) => [r.x, r.y]),
      [[2, 3]]
    )
    assert.equal(resMixed.errors.length, 2)
    assert.match(resMixed.errors[0], /第 2 行列数不足/)
    assert.match(resMixed.errors[1], /第 3 行包含非有效数值/)

    // 已知源码特征（W14 报告隐患 #2）：splitDelimitedLine 未按 RFC 4180 处理引号内逗号，
    // 数据行 `"1,234",5` 被直接按 `,` 切分为 `['"1', '234"', '5']` 并报非有效数值；
    // 表头行 `"时间,小时","温度,℃"` 会被错误切分为 xLabel='"时间'、yLabel='小时"'。
    const quotedComma = parseDelimitedData('x,y\n"1,234",5')
    assert.equal(quotedComma.ok, false)
    assert.equal(quotedComma.rows.length, 0)
    assert.equal(quotedComma.errors.length, 1)
    assert.match(quotedComma.errors[0], /第 2 行包含非有效数值/)

    const quotedHeader = parseDelimitedData('"时间,小时","温度,℃"\n1,20\n2,22')
    assert.equal(quotedHeader.ok, true)
    assert.equal(quotedHeader.xLabel, '"时间')
    assert.equal(quotedHeader.yLabel, '小时"')
    assert.deepEqual(
      quotedHeader.rows.map((r) => [r.x, r.y]),
      [
        [1, 20],
        [2, 22],
      ]
    )

    // 已知源码特征（W14 报告隐患 #3）：parseStrictFinite 直接调用 Number()，
    // 会接受十六进制 `0x10` 与二进制 `0b11` 字面量。
    assert.equal(parseStrictFinite('0x10'), 16)
    assert.equal(parseStrictFinite('0b11'), 3)
    const radix = parseDelimitedData('x,y\n0x10,0b11\n1,2')
    assert.equal(radix.ok, true)
    assert.deepEqual(
      radix.rows.map((r) => [r.x, r.y]),
      [
        [16, 3],
        [1, 2],
      ]
    )
  })

  it('parseStrictFinite 拒绝 null、空串、空白与布尔值隐式强转为 0/1', () => {
    for (const bad of [null, undefined, '', '   ', '\t\n', false, true, NaN, Infinity, -Infinity, '1e309']) {
      assert.equal(Number.isNaN(parseStrictFinite(bad)), true, `期望拒绝输入: ${String(bad)}`)
    }
    assert.equal(parseStrictFinite(0), 0)
    assert.equal(parseStrictFinite('0'), 0)
    assert.equal(parseStrictFinite('−3.5'), -3.5)
    assert.equal(parseStrictFinite('－3.5'), -3.5)
    assert.equal(isAllowedDataValue(1e12), true)
    assert.equal(isAllowedDataValue(-1e12), true)
    assert.equal(isAllowedDataValue(1.000000000001e12), false)
    assert.equal(isAllowedDataValue(-1e308), false)
  })

  it('±1e12 精确边界保留，1.000000000001e12 与 -1e308 跳过；全超限时 rangeNotice 仅在 errors 不进 warnings', () => {
    // 1) 边界 ±1e12 保留
    const exactBoundary = parseDelimitedData('x,y\n1e12,-1e12\n-1e12,1e12')
    assert.equal(exactBoundary.ok, true)
    assert.equal(exactBoundary.skippedOutOfRangeCount, 0)
    assert.equal(exactBoundary.warnings.length, 0)
    assert.deepEqual(
      exactBoundary.rows.map((r) => [r.x, r.y]),
      [
        [1e12, -1e12],
        [-1e12, 1e12],
      ]
    )

    // 2) 部分超限：rangeNotice 进入 warnings，errors 为空
    const partial = parseDelimitedData('x,y\n1e12,-1e12\n1.000000000001e12,1\n-1e308,2\n3,4')
    assert.equal(partial.ok, true)
    assert.equal(partial.skippedOutOfRangeCount, 2)
    assert.equal(partial.errors.length, 0)
    assert.equal(partial.warnings.length, 1)
    assert.match(partial.warnings[0], /已跳过 2 行数值过大的记录/)
    assert.match(partial.warnings[0], /10¹²/)
    assert.deepEqual(
      partial.rows.map((r) => [r.x, r.y]),
      [
        [1e12, -1e12],
        [3, 4],
      ]
    )

    // 3) 全部超限：rangeNotice 只在 errors，不重复进入 warnings
    const allOut = parseDelimitedData('x,y\n1.000000000001e12,1\n-1e308,2')
    assert.equal(allOut.ok, false)
    assert.equal(allOut.rows.length, 0)
    assert.equal(allOut.skippedOutOfRangeCount, 2)
    assert.equal(allOut.errors.length, 1)
    assert.match(allOut.errors[0], /已跳过 2 行数值过大的记录/)
    assert.equal(allOut.warnings.length, 0)
    assert.equal(allOut.warnings.some((w) => w.includes('数值过大')), false)
  })

  it('CSV 公式注入防护覆盖 xLabel 与 yLabel（空白/\\t/\\r/\\n/全角 ＝＋－＠），并保留普通负数 -3.5', () => {
    const sampleRows = [{ x: 1, y: -3.5, holdout: false }]
    const dangerousPairs = [
      ['=1+1', "'=1+1"],
      ['   =SUM(A1)', "'   =SUM(A1)"],
      ['\t=1+1', "'\t=1+1"],
      ['\r=1+1', "' =1+1"],
      ['\n=1+1', "' =1+1"],
      ['+CMD()', "'+CMD()"],
      ['-3.5+1', "'-3.5+1"],
      ['@SUM(1)', "'@SUM(1)"],
      ['＝1+1', "'＝1+1"],
      ['＋1+1', "'＋1+1"],
      ['－5', "'－5"],
      ['＠foo', "'＠foo"],
      ['\t-3.5', "'\t-3.5"],
      ['=SUM("A1",1)', '"\'=SUM(""A1"",1)"'],
    ]

    for (const [label, expectedCell] of dangerousPairs) {
      const csvX = rowsToCsv(sampleRows, label, 'y')
      assert.equal(csvX.split('\n')[0], `${expectedCell},y,留作检验`, `xLabel 防护失败: ${JSON.stringify(label)}`)
      const csvY = rowsToCsv(sampleRows, 'x', label)
      assert.equal(csvY.split('\n')[0], `x,${expectedCell},留作检验`, `yLabel 防护失败: ${JSON.stringify(label)}`)
    }

    // 普通负数（含科学计数法与前导普通空格）不应被加上单引号
    for (const negLabel of ['-3.5', ' -3.5', '-1e-3']) {
      const csv = rowsToCsv(sampleRows, negLabel, negLabel)
      assert.equal(csv.split('\n')[0], `${negLabel},${negLabel},留作检验`)
    }
  })

  it('确定性 seeded Fuzz：260 组随机畸形字符串输入 parseDelimitedData 零崩溃且严格守界', () => {
    const rng = createMulberry32(0x20270102)
    const tokens = [
      '',
      '0',
      '-0',
      '-3.5',
      '1e12',
      '-1e12',
      '1.000000000001e12',
      '1e308',
      '-1e308',
      '1e309',
      'NaN',
      'Infinity',
      '-Infinity',
      '0x10',
      '0b11',
      '0o77',
      '\u22124.2',
      '\uFF0D7',
      '"1,2"',
      "'3'",
      '=1+1',
      '＝＋－＠',
      'null',
      'false',
      'true',
      '\u0000\u0007',
      '中文乱码',
      '😀',
      '检验',
      '1',
      'holdout',
      '\t=CMD()',
      '9'.repeat(60),
    ]
    const seps = [',', '，', ';', '\t', ' ', '   ']
    const eols = ['\n', '\r\n', '\r']
    const pick = (arr) => arr[Math.floor(rng() * arr.length)]

    let sawValidRow = false
    let sawError = false
    let sawOutOfRange = false
    let sawAllOutOfRange = false

    for (let i = 0; i < 260; i++) {
      const lineCount = 1 + Math.floor(rng() * 18)
      const lines = []
      for (let l = 0; l < lineCount; l++) {
        const colCount = Math.floor(rng() * 4)
        if (colCount === 0) {
          lines.push('')
          continue
        }
        const sep = pick(seps)
        const cells = Array.from({ length: colCount }, () => pick(tokens))
        lines.push(cells.join(sep))
      }
      const prefix = rng() < 0.3 ? '\uFEFF' : ''
      const payload = prefix + lines.join(pick(eols))
      const res = parseDelimitedData(payload)

      assert.equal(typeof res.ok, 'boolean')
      assert.ok(res.rows.length <= MAX_ROWS, `第 ${i} 组超出 MAX_ROWS`)
      assert.ok(Number.isInteger(res.skippedOutOfRangeCount) && res.skippedOutOfRangeCount >= 0)

      if (res.rows.length > 0) sawValidRow = true
      if (res.errors.length > 0) sawError = true
      if (res.skippedOutOfRangeCount > 0) sawOutOfRange = true

      for (const row of res.rows) {
        assert.equal(typeof row.id, 'string')
        assert.equal(typeof row.x, 'number')
        assert.equal(typeof row.y, 'number')
        assert.ok(Number.isFinite(row.x) && Math.abs(row.x) <= MAX_DATA_ABS, `第 ${i} 组 x 越界: ${row.x}`)
        assert.ok(Number.isFinite(row.y) && Math.abs(row.y) <= MAX_DATA_ABS, `第 ${i} 组 y 越界: ${row.y}`)
        assert.equal(typeof row.holdout, 'boolean')
      }

      if (res.rows.length === 0) {
        assert.equal(res.ok, false)
        assert.ok(res.errors.length >= 1)
        const rangeErrors = res.errors.filter((e) => e.includes('数值过大'))
        if (rangeErrors.length > 0) {
          sawAllOutOfRange = true
          assert.equal(
            res.warnings.some((w) => w.includes('数值过大')),
            false,
            '全超限时 rangeNotice 不得重复进入 warnings'
          )
        }
      }
    }

    // 确认 Fuzz 确实覆盖了多个分支，没有退化为空转
    assert.equal(sawValidRow, true)
    assert.equal(sawError, true)
    assert.equal(sawOutOfRange, true)
    assert.equal(sawAllOutOfRange, true)
  })
})

// =========================================================================
// 2. 零方差 / 极值回归 / R² 防吞（BUG-EX4）与 niceTicks 极值
// =========================================================================
describe('2. 零方差、极值回归、R² 防吞（BUG-EX4）与刻度边界', () => {
  it('常数 x 时 5 类模型拟合全部返回 ok: false 并附带非空 reason', () => {
    const constXRows = [
      { id: '1', x: 5, y: 1, holdout: false },
      { id: '2', x: 5, y: 2, holdout: false },
      { id: '3', x: 5, y: 4, holdout: false },
      { id: '4', x: 5, y: 8, holdout: false },
      { id: '5', x: 5, y: 16, holdout: false },
    ]
    for (const familyId of ['linear', 'quadratic', 'exponential', 'power', 'piecewise']) {
      const fit = fitModelToTrainingRows(familyId, constXRows)
      assert.equal(fit.ok, false, `${familyId} 在常数 x 下必须失败`)
      assert.equal(fit.params, null)
      assert.equal(typeof fit.reason, 'string')
      assert.ok(fit.reason.trim().length > 0)
    }

    // 核验 exponential/power 的 usedCount 与 excludedCount
    const expMixed = fitModelToTrainingRows('exponential', [
      { id: 'a', x: 1, y: -2, holdout: false },
      { id: 'b', x: 2, y: 3, holdout: false },
      { id: 'c', x: 3, y: 6, holdout: false },
    ])
    assert.equal(expMixed.ok, true)
    assert.equal(expMixed.usedCount, 2)
    assert.equal(expMixed.excludedCount, 1)
  })

  it('常数 y 时 calibrationR2 与 holdoutR2 严格为 null，且 MAE/RMSE 仍精确计算', () => {
    const rows = [
      { id: '1', x: 0, y: 7.5, holdout: false },
      { id: '2', x: 1, y: 7.5, holdout: false },
      { id: '3', x: 2, y: 7.5, holdout: true },
      { id: '4', x: 3, y: 7.5, holdout: true },
    ]
    // y_hat = 2x + 7.5 => 调参残差 [0, 2]，留出残差 [4, 6]
    const ev = computeModelEvaluation(rows, ['linear'], { linear: { a: 2, b: 7.5 } })
    const s = ev.summary.linear
    assert.equal(s.calibrationR2, null)
    assert.equal(s.holdoutR2, null)
    assert.equal(s.calibrationMad, 1)
    assert.equal(s.calibrationRmse, Math.sqrt(2))
    assert.equal(s.holdoutMad, 5)
    assert.equal(s.holdoutRmse, Math.sqrt(26))
  })

  it('含 holdout: true 留出点：精确核验 holdoutMad / holdoutRmse / holdoutR2 且不泄露至拟合', () => {
    const rows = [
      { id: 't1', x: 0, y: 1, holdout: false },
      { id: 't2', x: 1, y: 3, holdout: false },
      { id: 't3', x: 2, y: 5, holdout: false },
      // 留出点：真线 y = 2x + 1 给出 [7, 9, 11]，实测设为 [6, 11, 8]
      // 残差 (pred - obs) = [+1, -2, +3]
      { id: 'h1', x: 3, y: 6, holdout: true },
      { id: 'h2', x: 4, y: 11, holdout: true },
      { id: 'h3', x: 5, y: 8, holdout: true },
    ]
    const fit = fitModelToTrainingRows('linear', rows)
    assert.equal(fit.ok, true)
    assert.equal(fit.trainingCount, 3)
    assert.deepEqual(fit.params, { a: 2, b: 1 })

    const ev = computeModelEvaluation(rows, ['linear'], { linear: fit.params })
    const s = ev.summary.linear
    assert.equal(s.holdoutCount, 3)
    assert.equal(s.holdoutMad, 2)
    assert.ok(Math.abs(s.holdoutRmse - Math.sqrt(14 / 3)) < 1e-12)
    // y_hold = [6, 11, 8], mean = 25/3, SST = 38/3, SSE = 14 => R² = 1 - 14/(38/3) = -4/38
    const expectedHoldoutR2 = 1 - 14 / (38 / 3)
    assert.ok(Math.abs(s.holdoutR2 - expectedHoldoutR2) < 1e-12)
    assert.equal(s.calibrationR2, 1)

    // 污染留出点 y，验证拟合参数完全不变
    const polluted = rows.map((r) => (r.holdout ? { ...r, y: r.y + 1e6 } : r))
    assert.deepEqual(fitModelToTrainingRows('linear', polluted).params, fit.params)
  })

  it('回归 BUG-EX4：y=[0,1], b=1e10（残差远大于 y 跨度）时 R² 为有限极大负数，绝不能被吞成 null', () => {
    const rows = [
      { id: '1', x: 0, y: 0, holdout: false },
      { id: '2', x: 1, y: 1, holdout: false },
    ]
    const ev = computeModelEvaluation(rows, ['linear'], { linear: { a: 0, b: 1e10 } })
    const r2 = ev.summary.linear.calibrationR2
    const expectedRmse = Math.sqrt((1e10 ** 2 + (1e10 - 1) ** 2) / 2)
    const expectedR2 = 1 - (expectedRmse / 0.5) ** 2
    assert.notEqual(r2, null)
    assert.equal(Number.isFinite(r2), true)
    assert.ok(r2 < -1e19, `期望极大负数，实得 ${r2}`)
    assert.ok(Math.abs((r2 - expectedR2) / expectedR2) < 1e-10)

    // 同步核验留出区及 b=1e12（模型求值上限边界）同样不吞成 null
    const holdRows = rows.map((r) => ({ ...r, holdout: true }))
    const evHold = computeModelEvaluation(holdRows, ['linear'], { linear: { a: 0, b: 1e12 } })
    const holdR2 = evHold.summary.linear.holdoutR2
    assert.notEqual(holdR2, null)
    assert.equal(Number.isFinite(holdR2), true)
    assert.ok(holdR2 < -1e23, `期望 b=1e12 时极大负数，实得 ${holdR2}`)
  })

  it('initialParamsForRows 传入混合 NaN / Infinity 无同时有效行时不崩溃且参数全部有限', () => {
    const brokenRows = [
      { x: NaN, y: 1 },
      { x: 2, y: NaN },
      { x: Infinity, y: 3 },
      { x: 4, y: -Infinity },
      null,
      undefined,
      'invalid',
      {},
    ]
    const params = initialParamsForRows(brokenRows)
    assert.deepEqual(params, initialParamsForRows([]))
    for (const fam of ['linear', 'piecewise', 'quadratic', 'exponential', 'power']) {
      assert.ok(params[fam] && typeof params[fam] === 'object')
      for (const [k, v] of Object.entries(params[fam])) {
        assert.equal(typeof v, 'number', `${fam}.${k} 应为数字`)
        assert.equal(Number.isFinite(v), true, `${fam}.${k} 应有限`)
      }
    }
  })

  it('niceTicks 极值边界 [-1e308, 1e308]、[0, 1e-320]、[1e-323, 2e-323] 返回有限非空递增刻度', () => {
    const cases = [
      [-1e308, 1e308, true],
      [0, 1e-320, true],
      [1e-323, 2e-323, false],
      [-1e308, -1e308, false],
      [NaN, Infinity, false],
    ]
    for (const [lo, hi, checkCover] of cases) {
      const res = niceTicks(lo, hi, 5)
      assert.ok(Array.isArray(res.ticks) && res.ticks.length >= 2, `[${lo}, ${hi}] 应至少 2 个刻度`)
      for (const t of res.ticks) {
        assert.equal(Number.isFinite(t), true, `[${lo}, ${hi}] 含非有限刻度 ${t}`)
      }
      for (let i = 1; i < res.ticks.length; i++) {
        assert.ok(res.ticks[i] >= res.ticks[i - 1], `[${lo}, ${hi}] 刻度必须单调不减`)
      }
      assert.equal(Number.isFinite(res.domain[0]), true)
      assert.equal(Number.isFinite(res.domain[1]), true)
      assert.ok(res.domain[0] <= res.domain[1])
      assert.ok(Number.isFinite(res.step) && res.step > 0)
      if (checkCover) {
        assert.ok(res.domain[0] <= lo && res.domain[1] >= hi, `[${lo}, ${hi}] domain 未完整覆盖区间`)
        assert.equal(res.ticks[0], res.domain[0])
        assert.equal(res.ticks[res.ticks.length - 1], res.domain[1])
      }
    }
  })
})

// =========================================================================
// 3. 存储损坏、原型链防护、portfolioData 后门封堵、路由与知识图谱
// =========================================================================
describe('3. 存储损坏、原型链防护、portfolioData 后门封堵、路由与知识图谱', () => {
  it('loadExplorerState：null/""/false 绝不变 0；过滤原型链键（记录 activeModels 未回退 [\'linear\'] 隐患）', () => {
    for (const badQuery of [null, '', false]) {
      const store = createMemoryStorage({
        [STORAGE_KEY]: JSON.stringify({
          rows: [
            { id: 'r1', x: 0, y: 0 },
            { id: 'r2', x: null, y: 2 },
            { id: 'r3', x: '', y: 3 },
            { id: 'r4', x: false, y: 4 },
            { id: 'r5', x: 2, y: 5 },
          ],
          queryX: badQuery,
          activeModels: ['linear'],
        }),
      })
      const loaded = loadExplorerState(store)
      assert.equal(loaded.queryX, null, `queryX=${JSON.stringify(badQuery)} 不得静默变 0`)
      assert.deepEqual(
        loaded.rows.map((r) => [r.id, r.x, r.y]),
        [
          ['r1', 0, 0],
          ['r5', 2, 5],
        ]
      )
      assert.ok(loaded.loadNotice)
    }

    // 合法 queryX = 0 正常保留
    const zeroQuery = loadExplorerState(
      createMemoryStorage({
        [STORAGE_KEY]: JSON.stringify({ rows: [{ x: 0, y: 1 }, { x: 2, y: 3 }], queryX: 0 }),
      })
    )
    assert.equal(zeroQuery.queryX, 0)

    // 全非法原型链 activeModels 与污染 modelParams
    const protoRaw =
      '{"rows":[{"x":1,"y":2},{"x":2,"y":4}],' +
      '"activeModels":["constructor","toString","__proto__"],' +
      '"primaryModel":"constructor","compareModel":"__proto__",' +
      '"modelParams":{"__proto__":{"polluted":true},"constructor":{"prototype":{"evil":1}},"linear":{"a":2,"b":1}}}'
    const protoLoaded = loadExplorerState(createMemoryStorage({ [STORAGE_KEY]: protoRaw }))
    assert.equal(({}).polluted, undefined)
    assert.equal(({}).evil, undefined)
    assert.equal(protoLoaded.primaryModel, 'linear')
    assert.equal(protoLoaded.compareModel, 'none')
    assert.deepEqual(protoLoaded.modelParams.linear, { a: 2, b: 1 })
    assert.equal(Object.hasOwn(protoLoaded.modelParams, 'constructor'), false)
    // 全非法 activeModels 必须与 loadOpenProblems / portfolioData 一致回退 ['linear']
    assert.deepEqual(protoLoaded.activeModels, ['linear'])
  })

  it('loadOpenProblems：null/""/false 不变 0、全非法 activeModels 回退 [\'linear\']、保留数字备注 0、逐题隔离 loadNotice、不覆盖 base 默认字段', () => {
    const raw =
      '[' +
      JSON.stringify({
        id: 'ok-1',
        title: '完好题目',
        rows: [
          { id: 'r1', x: 0, y: 1, note: 0 },
          { id: 'r2', x: 2, y: 3, note: 42 },
          { id: 'r3', x: 4, y: 5, note: false },
        ],
        activeModels: ['linear'],
        primaryModel: 'linear',
        queryX: 0,
      }) +
      ',' +
      '{"id":"dirty-2","title":null,"scenario":99,"xName":123,"yName":false,"templateId":null,' +
      '"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"evil":1}},"prototype":{"bad":1},' +
      '"rows":[{"id":"a","x":1,"y":2},{"id":"b","x":null,"y":3},{"id":"c","x":"","y":4},{"id":"d","x":false,"y":5},{"id":"e","x":1e15,"y":1}],' +
      '"activeModels":["constructor","toString","__proto__"],"primaryModel":"__proto__","queryX":false,' +
      '"revisions":[{"id":1,"version":"2","primaryModel":"constructor","trainMae":"0","holdoutMae":null,"r2":0.95}]}' +
      ',' +
      JSON.stringify({
        id: 'query-null-3',
        rows: [{ id: 'a', x: 1, y: 2 }, { id: 'b', x: 2, y: 4 }],
        queryX: null,
      }) +
      ',' +
      JSON.stringify({
        id: 'query-empty-4',
        rows: [{ id: 'a', x: 1, y: 2 }, { id: 'b', x: 2, y: 4 }],
        queryX: '',
      }) +
      ']'

    const loaded = loadOpenProblems(createMemoryStorage({ [OPEN_WORKBENCH_STORAGE_KEY]: raw }))
    assert.equal(loaded.length, 4)

    // 完好题目：保留数字备注 0 与 queryX = 0，无 loadNotice
    const okItem = loaded[0]
    assert.equal(okItem.queryX, 0)
    assert.deepEqual(
      okItem.rows.map((r) => r.note),
      ['0', '42', '']
    )
    assert.equal(okItem.loadNotice, undefined)
    assert.equal(Object.hasOwn(okItem, 'loadNotice'), false)

    // 脏题目：逐题隔离 loadNotice（不可枚举），保留 base 默认非空字段，全非法 activeModels 回退 ['linear']
    const base = createProblemFromTemplate('blank')
    const dirtyItem = loaded[1]
    assert.equal(dirtyItem.title, base.title)
    assert.equal(dirtyItem.scenario, base.scenario)
    assert.equal(dirtyItem.xName, base.xName)
    assert.equal(dirtyItem.yName, base.yName)
    assert.equal(dirtyItem.templateId, base.templateId)
    assert.deepEqual(dirtyItem.activeModels, ['linear'])
    assert.equal(dirtyItem.primaryModel, 'linear')
    assert.equal(dirtyItem.queryX, '')
    assert.deepEqual(dirtyItem.rows.map((r) => r.id), ['a'])
    assert.equal(typeof dirtyItem.loadNotice, 'string')
    assert.match(dirtyItem.loadNotice, /10¹²/)
    assert.equal(Object.keys(dirtyItem).includes('loadNotice'), false)
    assert.equal(Object.hasOwn(dirtyItem, 'constructor'), false)
    assert.equal(Object.hasOwn(dirtyItem, 'prototype'), false)
    assert.equal(({}).polluted, undefined)
    assert.equal(({}).evil, undefined)
    assert.equal(dirtyItem.revisions[0].primaryModel, '')
    assert.equal(dirtyItem.revisions[0].trainMae, null)
    assert.equal(dirtyItem.revisions[0].r2, 0.95)

    // null 与 "" 均保留为 ''，绝不变 0
    assert.equal(loaded[2].queryX, '')
    assert.equal(loaded[2].loadNotice, undefined)
    assert.equal(loaded[3].queryX, '')
    assert.equal(loaded[3].loadNotice, undefined)
    assert.match(loaded.loadNotice, /10¹²/)
  })

  it('单槽 :recovery 备份与 QuotaExceededError 不阻断正常保存（Explorer 与 OpenWorkbench）', () => {
    // --- Explorer 正常单槽备份 ---
    const brokenExplorerRaw = '{"rows":"broken"}'
    const expStore = createMemoryStorage({ [STORAGE_KEY]: brokenExplorerRaw })
    const expLoaded = loadExplorerState(expStore)
    assert.ok(expLoaded.loadNotice)
    assert.equal(saveExplorerState(createInitialExplorerState('express'), expStore), true)
    assert.equal(expStore.getItem(`${STORAGE_KEY}:recovery`), brokenExplorerRaw)
    assert.deepEqual(
      [...expStore.map.keys()].filter((k) => k.includes(':recovery')),
      [`${STORAGE_KEY}:recovery`]
    )

    // --- Explorer :recovery 抛 QuotaExceededError 时不阻断保存 ---
    let expBackupAttempted = false
    const expQuotaStore = createMemoryStorage(
      { [STORAGE_KEY]: brokenExplorerRaw },
      {
        onSet(key) {
          if (key === `${STORAGE_KEY}:recovery`) {
            expBackupAttempted = true
            throw makeQuotaError()
          }
        },
      }
    )
    loadExplorerState(expQuotaStore)
    assert.equal(saveExplorerState(createInitialExplorerState('spring'), expQuotaStore), true)
    assert.equal(expBackupAttempted, true)
    assert.equal(JSON.parse(expQuotaStore.getItem(STORAGE_KEY)).datasetId, 'spring')

    // --- OpenWorkbench 正常单槽备份 ---
    const brokenOpenRaw = '{"not":"an-array"}'
    const openStore = createMemoryStorage({ [OPEN_WORKBENCH_STORAGE_KEY]: brokenOpenRaw })
    const openLoaded = loadOpenProblems(openStore)
    assert.ok(openLoaded.loadNotice)
    assert.deepEqual(saveOpenProblems([createProblemFromTemplate('starter-charging')], openStore), { ok: true })
    assert.equal(openStore.getItem(`${OPEN_WORKBENCH_STORAGE_KEY}:recovery`), brokenOpenRaw)
    assert.deepEqual(
      [...openStore.map.keys()].filter((k) => k.includes(':recovery')),
      [`${OPEN_WORKBENCH_STORAGE_KEY}:recovery`]
    )

    // --- OpenWorkbench :recovery 抛 QuotaExceededError 时不阻断保存 ---
    let openBackupAttempted = false
    const openQuotaStore = createMemoryStorage(
      { [OPEN_WORKBENCH_STORAGE_KEY]: brokenOpenRaw },
      {
        onSet(key) {
          if (key === `${OPEN_WORKBENCH_STORAGE_KEY}:recovery`) {
            openBackupAttempted = true
            throw makeQuotaError()
          }
        },
      }
    )
    loadOpenProblems(openQuotaStore)
    assert.deepEqual(saveOpenProblems([createProblemFromTemplate('starter-braking')], openQuotaStore), { ok: true })
    assert.equal(openBackupAttempted, true)
    assert.equal(JSON.parse(openQuotaStore.getItem(OPEN_WORKBENCH_STORAGE_KEY)).length, 1)
  })

  it('portfolioData.validatePortfolioPayload：拦截 1e15、null/""/false、全非法 activeModels 回退 [\'linear\'] 与原型链键', () => {
    const sample = buildSamplePortfolio()
    // 1) 混合 1e15、null/""/false 行 + queryX=1e15 + 全非法 activeModels + 嵌套原型链键
    const maliciousJson =
      '{"schema":' + JSON.stringify(PORTFOLIO_SCHEMA) +
      ',"version":' + PORTFOLIO_VERSION +
      ',"__proto__":{"polluted":true},"constructor":{"prototype":{"evil":1}}' +
      ',"cards":{"favorites":["purchase-graph"],"__proto__":{"bad":1}}' +
      ',"cases":{"__proto__":{"x":1},"junior-purchase":' + JSON.stringify(sample.cases['junior-purchase']) + '}' +
      ',"teacherChecks":{"__proto__":{"t":1},"junior-purchase":{"__proto__":true}}' +
      ',"explorer":{"datasetTitle":"安全测试","rows":[' +
      '{"id":"ok1","x":2,"y":4},' +
      '{"id":"tooBigX","x":1e15,"y":1},' +
      '{"id":"tooBigY","x":1,"y":-1e15},' +
      '{"id":"nullX","x":null,"y":2},' +
      '{"id":"emptyY","x":3,"y":""},' +
      '{"id":"boolX","x":false,"y":4},' +
      '{"id":"ok2","x":8,"y":16}' +
      '],"activeModels":["constructor","toString","__proto__"],"queryX":1e15,' +
      '"modelParams":{"__proto__":{"p":1},"constructor":{"prototype":{"q":2}},"linear":{"a":1e15,"b":2}}}}'

    const res = validatePortfolioPayload(maliciousJson)
    assert.equal(res.ok, true)
    assert.equal(({}).polluted, undefined)
    assert.equal(({}).evil, undefined)
    assert.equal(({}).bad, undefined)
    assert.equal(({}).p, undefined)
    assert.equal(({}).q, undefined)
    assert.ok(res.warnings.some((w) => w.includes('未知顶层字段')))
    assert.deepEqual(
      res.data.explorer.rows.map((r) => [r.id, r.x, r.y]),
      [
        ['ok1', 2, 4],
        ['ok2', 8, 16],
      ]
    )
    assert.deepEqual(res.data.explorer.activeModels, ['linear'])
    assert.equal(res.data.explorer.queryX, 8)
    assert.equal(Object.hasOwn(res.data.cases, '__proto__'), false)
    assert.equal(Object.hasOwn(res.data.teacherChecks, 'junior-purchase'), false)
    assert.equal(Object.hasOwn(res.data.explorer.modelParams, 'constructor'), false)
    // 已知源码观察（W14 报告隐患 #4）：sanitizeModelParams 仅校验 Number.isFinite，未限制 |param| <= 1e12。
    assert.equal(res.data.explorer.modelParams.linear.a, 1e15)

    // 2) 全超限时 explorer 归 null；queryX 为 null/""/false 时绝不变 0
    const allBig = validatePortfolioPayload({
      schema: PORTFOLIO_SCHEMA,
      version: PORTFOLIO_VERSION,
      explorer: { rows: [{ x: 1e15, y: 1 }, { x: 1, y: -1e15 }] },
    })
    assert.equal(allBig.ok, true)
    assert.equal(allBig.data.explorer, null)

    for (const q of [null, '', false]) {
      const qr = validatePortfolioPayload({
        schema: PORTFOLIO_SCHEMA,
        version: PORTFOLIO_VERSION,
        explorer: { rows: [{ x: 3, y: 6 }, { x: 7, y: 14 }], queryX: q },
      })
      assert.equal(qr.ok, true)
      assert.equal(qr.data.explorer.queryX, 7, `portfolio explorer.queryX=${JSON.stringify(q)} 不得变 0`)
    }
  })

  it('isPasteWithinLimit 对 1 MB 边界（ASCII、中文 3 字节、Emoji 4 字节）精确拦截', () => {
    assert.equal(MAX_OPEN_PASTE_BYTES, 1024 * 1024)
    assert.equal(isPasteWithinLimit('a'.repeat(1024 * 1024)), true)
    assert.equal(isPasteWithinLimit('a'.repeat(1024 * 1024 + 1)), false)

    // 349525 * 3 = 1048575 bytes
    const zhBase = '中'.repeat(349525)
    assert.equal(new TextEncoder().encode(zhBase).length, 1048575)
    assert.equal(isPasteWithinLimit(zhBase), true)
    assert.equal(isPasteWithinLimit(zhBase + 'a'), true)
    assert.equal(isPasteWithinLimit(zhBase + 'ab'), false)
    assert.equal(isPasteWithinLimit('中'.repeat(349526)), false)

    // 262144 * 4 = 1048576 bytes
    assert.equal(isPasteWithinLimit('😀'.repeat(262144)), true)
    assert.equal(isPasteWithinLimit('😀'.repeat(262145)), false)
  })

  it('importCsvIntoProblem 严格区分 1 MB 超限、数值超限（>1e12）与非数值报错', () => {
    const prob = createProblemFromTemplate('blank')

    const tooLarge = importCsvIntoProblem(prob, 'a'.repeat(MAX_OPEN_PASTE_BYTES + 1))
    assert.equal(tooLarge.ok, false)
    assert.equal(tooLarge.error, PASTE_LIMIT_MESSAGE)

    const allOver = importCsvIntoProblem(prob, '1e15,1\n-1e15,2')
    assert.equal(allOver.ok, false)
    assert.match(allOver.error, /10¹²/)
    assert.doesNotMatch(allOver.error, /非有效数值/)

    const oneValidOneOver = importCsvIntoProblem(prob, '1,2\n1e15,3')
    assert.equal(oneValidOneOver.ok, false)
    assert.match(oneValidOneOver.error, /10¹²/)
    assert.doesNotMatch(oneValidOneOver.error, /非有效数值/)

    const allNonNum = importCsvIntoProblem(prob, 'abc,def\nghi,jkl')
    assert.equal(allNonNum.ok, false)
    assert.match(allNonNum.error, /非有效数值/)
    assert.doesNotMatch(allNonNum.error, /10¹²/)

    const oneValidOneNonNum = importCsvIntoProblem(prob, '1,2\nabc,3')
    assert.equal(oneValidOneNonNum.ok, false)
    assert.match(oneValidOneNonNum.error, /非有效数值/)
    assert.doesNotMatch(oneValidOneNonNum.error, /10¹²/)

    const validWithSkip = importCsvIntoProblem(prob, '1,2\n2,4\n1e15,6')
    assert.equal(validWithSkip.ok, true)
    assert.equal(validWithSkip.skippedOutOfRangeCount, 1)
    assert.equal(validWithSkip.problem.rows.length, 2)
    assert.ok(validWithSkip.warnings.some((w) => w.includes('10¹²')))
  })

  it('parseSecondaryHash 对路径穿越与 XSS 载荷严格回落 { kind: "workbench", unknown: true }', () => {
    const attacks = [
      '#/secondary/../../etc/passwd',
      '#/secondary/open/../../etc/passwd',
      '#/secondary/<script>alert(1)</script>',
      '#/secondary/open/<script>alert(1)</script>',
      '#/secondary/..%2f..%2fetc%2fpasswd',
      '#/secondary/%3Cscript%3Ealert(1)%3C/script%3E',
    ]
    for (const hash of attacks) {
      assert.deepEqual(parseSecondaryHash(hash), { kind: 'workbench', unknown: true }, `未安全拦截: ${hash}`)
    }
  })

  it('mapData 拓扑完整性：31 节点、>=45 边、ordered-enumeration 度数 >=2、0 孤立、0 倒置、explorer-sandbox 注明 6 组数据集', () => {
    const graph = buildConceptGraph()
    assert.equal(graph.nodes.length, 31)
    assert.ok(graph.edges.length >= 45, `期望边数 >= 45，实得 ${graph.edges.length}`)
    assert.ok(
      graph.adjacency['ordered-enumeration'].length >= 2,
      `ordered-enumeration 度数应 >= 2，实得 ${graph.adjacency['ordered-enumeration'].length}`
    )

    for (const node of graph.nodes) {
      assert.ok(graph.adjacency[node.id].length >= 1, `存在孤立节点: ${node.id}`)
    }
    for (const edge of graph.edges) {
      const fromNode = graph.nodeMap[edge.from]
      const toNode = graph.nodeMap[edge.to]
      assert.ok(fromNode.colIndex <= toNode.colIndex, `发现倒置边: ${edge.id} (${fromNode.colIndex} -> ${toNode.colIndex})`)
    }

    const explorerNode = graph.nodeMap[EXPLORER_NODE_ID]
    assert.ok(explorerNode)
    const desc = `${explorerNode.summary} ${explorerNode.extraHint}`
    assert.match(desc, /6\s*组/)
    assert.match(desc, /数据集/)
  })
})
