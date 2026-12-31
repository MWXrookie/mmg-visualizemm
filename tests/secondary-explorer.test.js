import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXPLORER_DATASETS,
  MAX_ROWS,
  STORAGE_KEY,
  analyzeQueryPoint,
  buildExplorerMarkdown,
  computeModelEvaluation,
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

test('built-in teaching datasets: 3 datasets with clear labels and holdout points', () => {
  assert.equal(EXPLORER_DATASETS.length, 3)
  const titles = EXPLORER_DATASETS.map((d) => d.title)
  assert.deepEqual(titles, ['一天气温变化', '快递重量与运费', '弹簧挂重与伸长'])
  for (const ds of EXPLORER_DATASETS) {
    assert.equal(ds.badge, '教学数据集')
    assert.ok(ds.rows.length >= 6)
    assert.ok(ds.rows.some((r) => r.holdout), ds.id + ' should include holdout rows')
    assert.ok(ds.rows.some((r) => !r.holdout), ds.id + ' should include calibration rows')
  }
})

test('parseDelimitedData: valid CSV, TSV, header row, holdout 3rd column', () => {
  const csv = '时间(h),气温(°C),留作检验\n0,14.2,0\n2,13.0,1\n4,12.1,检验'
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

  // Edge guards: non-finite inputs, negative base for exponential, overflow, unknown family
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
  // y = 2x + 1 -> preds: 1, 3, 5, 7 -> residuals: 0, -1, 0, -3
  const evalRes = computeModelEvaluation(rows, ['linear'], { linear: { a: 2, b: 1 } })
  assert.deepEqual(evalRes.points.map((p) => p.residuals.linear), [0, -1, 0, -3])
  assert.equal(evalRes.summary.linear.calibrationCount, 2)
  assert.equal(evalRes.summary.linear.calibrationMad, 0.5)
  assert.equal(evalRes.summary.linear.holdoutCount, 2)
  assert.equal(evalRes.summary.linear.holdoutMad, 1.5)
  // Ensure zero auto-judgment fields exist
  assert.equal('bestModel' in evalRes, false)
  assert.equal('winner' in evalRes, false)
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
  assert.doesNotMatch(md, /猜一猜/)
  assert.doesNotMatch(md, /最佳模型/)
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
