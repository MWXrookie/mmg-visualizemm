import test from 'node:test'
import assert from 'node:assert/strict'
import { EXPLORER_DATASETS as DATA_EXPORTS } from '../web/src/secondary/explorer/explorerData.js'
import {
  EXPLORER_DATASETS,
  MAX_ROWS,
  STORAGE_KEY,
  SWEEP_RATIOS,
  analyzeQueryPoint,
  buildExplorerMarkdown,
  computeModelEvaluation,
  computeParameterSensitivitySweep,
  computeResidualSeries,
  createInitialExplorerState,
  evaluateModel,
  loadExplorerState,
  parseDelimitedData,
  saveExplorerState,
} from '../web/src/secondary/explorer/explorerMath.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'

test('secondary routes: parses #/secondary/explorer cleanly', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary/explorer'), { kind: 'explorer' })
  assert.deepEqual(parseSecondaryHash('#/secondary/explorer?foo=1'), { kind: 'explorer' })
  assert.deepEqual(parseSecondaryHash('#/secondary/explorer/extra'), { kind: 'explorer', unknown: true })
})

test('built-in teaching datasets: 6 datasets with clear labels, holdout points, and no banned wording', () => {
  assert.equal(EXPLORER_DATASETS, DATA_EXPORTS)
  assert.equal(EXPLORER_DATASETS.length, 6)
  const ids = EXPLORER_DATASETS.map((d) => d.id)
  assert.deepEqual(ids, [
    'temperature',
    'express',
    'spring',
    'canteen-queue',
    'pendulum-period',
    'bike-rides',
  ])
  const titles = EXPLORER_DATASETS.map((d) => d.title)
  assert.deepEqual(titles, [
    '一天气温变化',
    '快递重量与运费',
    '弹簧挂重与伸长',
    '校园食堂窗口排队等待时间',
    '操场单摆摆长与摆动周期',
    '社区共享单车逐月骑行量',
  ])
  for (const ds of EXPLORER_DATASETS) {
    assert.equal(ds.badge, '教学数据集')
    assert.ok(ds.rows.length >= 8, ds.id + ' should have at least 8 rows')
    assert.ok(ds.rows.some((r) => r.holdout), ds.id + ' should include holdout rows')
    assert.ok(ds.rows.some((r) => !r.holdout), ds.id + ' should include calibration rows')
    const blob = JSON.stringify(ds)
    assert.doesNotMatch(blob, /猜一猜|猜测|最佳模型/)
  }
})

test('parseDelimitedData: valid CSV, TSV, Chinese comma, semicolon, quoted values, holdout 3rd column', () => {
  const csv = '时间(h),气温(°C),留作检验\r\n"0","14.2",0\r\n2,13.0,1\r\n4,12.1,检验'
  const res = parseDelimitedData(csv)
  assert.equal(res.ok, true)
  assert.equal(res.xLabel, '时间(h)')
  assert.equal(res.yLabel, '气温(°C)')
  assert.equal(res.rows.length, 3)
  assert.deepEqual(res.rows.map((r) => [r.x, r.y, r.holdout]), [
    [0, 14.2, false],
    [2, 13.0, true],
    [4, 12.1, true],
  ])

  const tsv = '1\t10\n2\t14\n3\t18'
  const resTsv = parseDelimitedData(tsv)
  assert.equal(resTsv.ok, true)
  assert.equal(resTsv.xLabel, null)
  assert.equal(resTsv.rows.length, 3)

  const cnComma = '人数，分钟，留作检验\n2，1.0，0\n5，2.3，holdout'
  const resCn = parseDelimitedData(cnComma)
  assert.equal(resCn.ok, true)
  assert.equal(resCn.rows.length, 2)
  assert.equal(resCn.rows[1].holdout, true)

  const semi = '1;2.5\n2;5.0'
  const resSemi = parseDelimitedData(semi)
  assert.equal(resSemi.ok, true)
  assert.equal(resSemi.rows.length, 2)
})

test('parseDelimitedData: rejects bad rows and enforces MAX_ROWS cap', () => {
  const bad = 'x,y\n1,2\nabc,3\n4,Infinity\n5'
  const resBad = parseDelimitedData(bad)
  assert.equal(resBad.ok, false)
  assert.equal(resBad.rows.length, 1)
  assert.equal(resBad.errors.length, 3)

  const lines = ['x,y']
  for (let i = 1; i <= MAX_ROWS + 12; i++) lines.push(`${i},${i * 2}`)
  const resCap = parseDelimitedData(lines.join('\n'))
  assert.equal(resCap.ok, true)
  assert.equal(resCap.capped, true)
  assert.equal(resCap.rows.length, MAX_ROWS)
  assert.ok(resCap.warnings.length >= 1)

  const empty = parseDelimitedData('   \n  ')
  assert.equal(empty.ok, false)
  assert.equal(empty.rows.length, 0)
})

test('evaluateModel: all 4 model families and non-finite / edge guards', () => {
  assert.equal(evaluateModel('linear', { a: 2, b: 3 }, 4), 11)
  assert.equal(evaluateModel('piecewise', { x0: 5, y0: 26, k1: 4, k2: 2.5 }, 3), 18)
  assert.equal(evaluateModel('piecewise', { x0: 5, y0: 26, k1: 4, k2: 2.5 }, 7), 31)
  assert.equal(evaluateModel('quadratic', { a: -0.5, h: 4, c: 10 }, 6), 8)
  assert.ok(Math.abs(evaluateModel('exponential', { y0: 10, r: 0.2 }, 2) - 14.4) < 1e-9)

  assert.equal(evaluateModel('linear', { a: NaN, b: 1 }, 2), null)
  assert.equal(evaluateModel('linear', { a: 1, b: 1 }, Infinity), null)
  assert.equal(evaluateModel('exponential', { y0: 10, r: -1.5 }, 2.5), null)
  assert.equal(evaluateModel('exponential', { y0: 10, r: 0.5 }, 10000), null)
  assert.equal(evaluateModel('unknown', { a: 1 }, 2), null)
})

test('computeModelEvaluation: residuals (predicted - observed) and calibration vs holdout MAD', () => {
  const rows = [
    { id: '1', x: 0, y: 1, holdout: false },
    { id: '2', x: 1, y: 4, holdout: false },
    { id: '3', x: 2, y: 5, holdout: true },
    { id: '4', x: 3, y: 10, holdout: true },
  ]
  const evalRes = computeModelEvaluation(rows, ['linear'], { linear: { a: 2, b: 1 } })
  assert.deepEqual(evalRes.points.map((p) => p.residuals.linear), [0, -1, 0, -3])
  assert.equal(evalRes.summary.linear.calibrationCount, 2)
  assert.equal(evalRes.summary.linear.calibrationMad, 0.5)
  assert.equal(evalRes.summary.linear.holdoutCount, 2)
  assert.equal(evalRes.summary.linear.holdoutMad, 1.5)
  assert.equal('bestModel' in evalRes, false)
  assert.equal('winner' in evalRes, false)
})

test('computeResidualSeries: computes signed residual stems and symmetric maxAbsResidual', () => {
  const state = createInitialExplorerState('canteen-queue')
  const series = computeResidualSeries(state.rows, ['linear', 'piecewise'], state.modelParams)
  assert.equal(series.hasAny, true)
  assert.equal(series.points.length, state.rows.length)
  assert.ok(series.maxAbsResidual > 0)
  // Check exact sign convention: predicted - observed
  const pt0 = series.points[0]
  const expectedLinearRes = evaluateModel('linear', state.modelParams.linear, pt0.x) - pt0.y
  assert.ok(Math.abs(pt0.residuals.linear - expectedLinearRes) < 1e-12)
  assert.equal(series.points.filter((p) => p.holdout).length, 2)
  assert.equal('bestModel' in series, false)
})

test('computeParameterSensitivitySweep: deterministic 9-point [-20%, +20%] sweep with zero auto-recommendation', () => {
  const state = createInitialExplorerState('bike-rides')
  const sweepA = computeParameterSensitivitySweep(state.rows, 'exponential', 'r', state.modelParams)
  const sweepB = computeParameterSensitivitySweep(state.rows, 'exponential', 'r', state.modelParams)
  assert.deepEqual(sweepA, sweepB)
  assert.equal(sweepA.points.length, 9)
  assert.equal(SWEEP_RATIOS.length, 9)
  assert.equal(sweepA.usedFallbackSpan, false)
  assert.equal(sweepA.points[0].pct, -20)
  assert.equal(sweepA.points[4].pct, 0)
  assert.equal(sweepA.points[4].isCurrent, true)
  assert.equal(sweepA.points[4].value, state.modelParams.exponential.r)
  assert.equal(sweepA.points[8].pct, 20)
  assert.ok(Math.abs(sweepA.points[8].value - state.modelParams.exponential.r * 1.2) < 1e-6)

  // Center point MAD must match direct computeModelEvaluation
  const direct = computeModelEvaluation(state.rows, ['exponential'], state.modelParams).summary.exponential
  assert.equal(sweepA.points[4].calibrationMad, direct.calibrationMad)
  assert.equal(sweepA.points[4].holdoutMad, direct.holdoutMad)

  // Strictly observational — no optimal/recommended keys
  assert.equal('bestValue' in sweepA, false)
  assert.equal('optimal' in sweepA, false)
  assert.equal('recommended' in sweepA, false)

  // Handles baseValue === 0 gracefully with deterministic fallback span
  const zeroParams = { linear: { a: 0, b: 10 } }
  const zeroSweep = computeParameterSensitivitySweep(state.rows, 'linear', 'a', zeroParams)
  assert.equal(zeroSweep.usedFallbackSpan, true)
  assert.equal(zeroSweep.points.length, 9)
  assert.equal(zeroSweep.points[4].value, 0)
  assert.ok(zeroSweep.points[0].value < 0 && zeroSweep.points[8].value > 0)
})

test('analyzeQueryPoint: interpolation vs extrapolation detection', () => {
  const rows = [
    { id: '1', x: 1, y: 10, holdout: false },
    { id: '2', x: 5, y: 26, holdout: false },
    { id: '3', x: 10, y: 38.5, holdout: true },
  ]
  const interp = analyzeQueryPoint(rows, 6, ['linear'], { linear: { a: 3, b: 8 } })
  assert.equal(interp.isExtrapolation, false)
  assert.equal(interp.predictions.linear, 26)

  const extrapHi = analyzeQueryPoint(rows, 12, ['linear'], { linear: { a: 3, b: 8 } })
  assert.equal(extrapHi.isExtrapolation, true)
  assert.equal(extrapHi.predictions.linear, 44)

  const extrapLo = analyzeQueryPoint(rows, -1, ['linear'], { linear: { a: 3, b: 8 } })
  assert.equal(extrapLo.isExtrapolation, true)
})

test('buildExplorerMarkdown: includes dataset, active models, MAD table, residuals, extrapolation flag, and student note', () => {
  const state = createInitialExplorerState('express')
  state.studentNote = '分段折线在 5 kg 之后更贴合续重变化。'
  const md = buildExplorerMarkdown(state)
  assert.match(md, /快递重量与运费（教学数据集）/)
  assert.match(md, /一次线性/)
  assert.match(md, /分段折线/)
  assert.match(md, /预测减观测/)
  assert.match(md, /留作检验/)
  assert.match(md, /外推/)
  assert.match(md, /分段折线在 5 kg 之后更贴合续重变化。/)
  assert.doesNotMatch(md, /猜一猜|猜测|最佳模型/)
})

test('loadExplorerState & saveExplorerState: persists safely and falls back gracefully on errors', () => {
  const mem = new Map()
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
  }
  const state = createInitialExplorerState('spring')
  state.studentNote = '弹簧在 250g 后开始明显偏离直线。'
  assert.equal(saveExplorerState(state, storage), true)
  assert.ok(mem.has(STORAGE_KEY))
  const loaded = loadExplorerState(storage)
  assert.equal(loaded.datasetId, 'spring')
  assert.equal(loaded.studentNote, '弹簧在 250g 后开始明显偏离直线。')

  const brokenStorage = {
    getItem: () => { throw new Error('denied') },
    setItem: () => { throw new Error('quota') },
  }
  assert.equal(saveExplorerState(state, brokenStorage), false)
  const fallback = loadExplorerState(brokenStorage)
  assert.equal(fallback.datasetId, 'temperature')
})

test('安全边界：parseDelimitedData 限制错误条数与回显长度；loadExplorerState 防原型属性并限制字段长度', () => {
  const longBad = 'x'.repeat(120)
  const manyBadLines = Array.from({ length: 35 }, () => `${longBad},notnum`).join('\n')
  const parsed = parseDelimitedData(manyBadLines)
  assert.equal(parsed.errors.length, 21) // 20 条明细 + 1 条溢出提示
  assert.ok(parsed.errors[0].length < 110)
  assert.match(parsed.errors[20], /另有 14 行格式错误未展开/)

  const mem = {}
  const fakeStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v) },
  }
  fakeStorage.setItem(
    'mmg_secondary_explorer_v1',
    JSON.stringify({
      version: 1,
      datasetId: 'd'.repeat(120),
      datasetTitle: '标'.repeat(300),
      xLabel: '横'.repeat(200),
      yLabel: '纵'.repeat(200),
      studentNote: '注'.repeat(3000),
      rows: [{ x: 1, y: 2 }, { x: 2, y: 4 }],
      activeModels: ['linear', 'constructor', 'toString', '__proto__'],
    })
  )
  const restored = loadExplorerState(fakeStorage)
  assert.deepEqual(restored.activeModels, ['linear'])
  assert.equal(restored.datasetId.length, 64)
  assert.equal(restored.datasetTitle.length, 120)
  assert.equal(restored.xLabel.length, 80)
  assert.equal(restored.yLabel.length, 80)
  assert.equal(restored.studentNote.length, 2000)
})

// ---------- Explorer 3.0: 多模型确定性拟合、调参/外推分割与 R²/MAE/RMSE 指标 ----------
import {
  applyTailHoldoutSplit,
  buildComplexityNote,
  computeHoldoutSplitInfo,
  fitModelToTrainingRows,
  fitModelsToTrainingRows,
  rowsToCsv,
} from '../web/src/secondary/explorer/explorerMath.js'

test('Explorer 3.0 确定性拟合：一次线性 / 二次多项式 / 指数 / 幂函数 / 分段折线均能精确还原无噪数据', () => {
  // 1) Linear: y = 2.5x + 4
  const linRows = [1, 2, 3, 4, 5].map((x, i) => ({ id: 'l' + i, x, y: 2.5 * x + 4, holdout: false }))
  const linFit = fitModelToTrainingRows('linear', linRows)
  assert.equal(linFit.ok, true)
  assert.ok(Math.abs(linFit.params.a - 2.5) < 1e-4)
  assert.ok(Math.abs(linFit.params.b - 4) < 1e-3)

  // 2) Quadratic: y = 0.5*(x - 3)^2 + 2
  const quadRows = [0, 1, 2, 3, 4, 5, 6].map((x, i) => ({ id: 'q' + i, x, y: 0.5 * (x - 3) ** 2 + 2, holdout: false }))
  const quadFit = fitModelToTrainingRows('quadratic', quadRows)
  assert.equal(quadFit.ok, true)
  assert.ok(Math.abs(quadFit.params.a - 0.5) < 1e-4)
  assert.ok(Math.abs(quadFit.params.h - 3) < 1e-3)
  assert.ok(Math.abs(quadFit.params.c - 2) < 1e-3)

  // 3) Exponential: y = 3 * (1 + 0.25)^x
  const expRows = [0, 1, 2, 3, 4].map((x, i) => ({ id: 'e' + i, x, y: 3 * Math.pow(1.25, x), holdout: false }))
  const expFit = fitModelToTrainingRows('exponential', expRows)
  assert.equal(expFit.ok, true)
  assert.ok(Math.abs(expFit.params.y0 - 3) < 1e-3)
  assert.ok(Math.abs(expFit.params.r - 0.25) < 1e-4)

  // 4) Power: y = 2 * x^0.5
  const powRows = [1, 4, 9, 16, 25].map((x, i) => ({ id: 'p' + i, x, y: 2 * Math.sqrt(x), holdout: false }))
  const powFit = fitModelToTrainingRows('power', powRows)
  assert.equal(powFit.ok, true)
  assert.ok(Math.abs(powFit.params.a - 2) < 1e-3)
  assert.ok(Math.abs(powFit.params.b - 0.5) < 1e-3)
  assert.ok(Math.abs(evaluateModel('power', powFit.params, 36) - 12) < 1e-2)

  // 5) Piecewise: x<=5: 10 + 2(x-5), x>5: 10 + 0.5(x-5)
  const pwRows = [1, 2, 3, 5, 7, 9, 11].map((x, i) => ({
    id: 'w' + i,
    x,
    y: x <= 5 ? 10 + 2 * (x - 5) : 10 + 0.5 * (x - 5),
    holdout: false,
  }))
  const pwFit = fitModelToTrainingRows('piecewise', pwRows)
  assert.equal(pwFit.ok, true)
  assert.ok(Math.abs(pwFit.params.x0 - 5) < 1e-2)
  assert.ok(Math.abs(pwFit.params.k1 - 2) < 1e-2)
  assert.ok(Math.abs(pwFit.params.k2 - 0.5) < 1e-2)
})

test('Explorer 3.0 调参区 / 留作外推检验区分割：拟合严格只使用调参区点，绝不泄露检验点', () => {
  const baseRows = [
    { id: '1', x: 1, y: 3, holdout: false },
    { id: '2', x: 2, y: 5, holdout: false },
    { id: '3', x: 3, y: 7, holdout: false },
    { id: '4', x: 4, y: 9, holdout: false },
    { id: '5', x: 5, y: 11, holdout: false },
    { id: '6', x: 6, y: 13, holdout: false },
  ]
  const splitRows = applyTailHoldoutSplit(baseRows, 2)
  const info = computeHoldoutSplitInfo(splitRows)
  assert.equal(info.isTailSplit, true)
  assert.equal(info.trainingCount, 4)
  assert.equal(info.holdoutCount, 2)
  assert.equal(info.tailHoldoutCount, 2)
  assert.equal(info.splitX, 4.5)

  // 极端污染最后 2 个留作检验点的 y 值，验证拟合参数丝毫不受影响
  const polluted = splitRows.map((r) => (r.holdout ? { ...r, y: r.y + 9999 } : r))
  const fitClean = fitModelToTrainingRows('linear', splitRows)
  const fitPolluted = fitModelToTrainingRows('linear', polluted)
  assert.deepEqual(fitClean.params, fitPolluted.params)
  assert.equal(fitClean.trainingCount, 4)

  // 验证 R² / MAE / RMSE 指标
  const { nextParams } = fitModelsToTrainingRows(['linear', 'quadratic'], polluted, {})
  const ev = computeModelEvaluation(polluted, ['linear', 'quadratic'], nextParams)
  assert.ok(ev.summary.linear.calibrationR2 > 0.999)
  assert.ok(ev.summary.linear.calibrationMad < 1e-6)
  assert.ok(ev.summary.linear.calibrationRmse < 1e-6)
  assert.ok(ev.summary.linear.holdoutMad > 9000)
  assert.equal(ev.summary.linear.paramCount, 2)
  assert.equal(ev.summary.quadratic.paramCount, 3)

  // 复杂度提示保持克制客观，不含禁用词
  const note = buildComplexityNote('linear', 'quadratic', ev, analyzeQueryPoint(polluted, 8, ['linear', 'quadratic'], nextParams))
  assert.ok(note.text.length > 10)
  assert.doesNotMatch(note.text, /猜一猜|猜测|最佳模型/)
})

test('Explorer 3.0 边界情况：小样本与非正数值兜底、CSV 公式注入防护', () => {
  const oneRow = [{ id: 'a', x: 1, y: 2, holdout: false }]
  assert.equal(fitModelToTrainingRows('linear', oneRow).ok, false)
  assert.equal(fitModelToTrainingRows('quadratic', oneRow).ok, false)

  const twoRows = [
    { id: 'a', x: 1, y: 2, holdout: false },
    { id: 'b', x: 2, y: 4, holdout: false },
  ]
  assert.equal(fitModelToTrainingRows('linear', twoRows).ok, true)
  assert.equal(fitModelToTrainingRows('quadratic', twoRows).ok, false)

  const nonPosY = [
    { id: 'a', x: 1, y: -2, holdout: false },
    { id: 'b', x: 2, y: 0, holdout: false },
    { id: 'c', x: 3, y: 5, holdout: false },
  ]
  assert.equal(fitModelToTrainingRows('exponential', nonPosY).ok, false)
  const nonPosX = [
    { id: 'a', x: -1, y: 2, holdout: false },
    { id: 'b', x: 0, y: 4, holdout: false },
    { id: 'c', x: 2, y: 8, holdout: false },
  ]
  assert.equal(fitModelToTrainingRows('power', nonPosX).ok, false)
  assert.equal(evaluateModel('power', { a: 2, b: 0.5 }, 0), null)
  assert.equal(evaluateModel('power', { a: 2, b: 0.5 }, -3), null)

  const csv = rowsToCsv([{ x: 1, y: 2, holdout: false }], '=CMD()', '+SUM(A1)')
  assert.ok(csv.startsWith("'=CMD(),'+SUM(A1),留作检验"))
})
