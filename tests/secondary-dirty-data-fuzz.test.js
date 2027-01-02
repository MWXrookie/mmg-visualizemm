import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as exp from '../web/src/secondary/explorer/explorerMath.js'
import * as open from '../web/src/secondary/open-workbench/openWorkbenchData.js'
import * as draft from '../web/src/secondary/workbench/draft.js'
import * as port from '../web/src/secondary/portfolio/portfolioData.js'
import * as storage from '../web/src/secondary/storage.js'
import { parseSecondaryHash, STUDENT_LAB_IDS } from '../web/src/secondary/routes.js'
import { SECONDARY_CARD_IDS } from '../web/src/secondary/catalog.js'
import { findSecondaryCase } from '../web/src/secondary/workbench/cases.js'

describe('Order 3 · 前端脏数据 Fuzz 与鲁棒性加固', () => {
  it('CSV 脏数据 Fuzz：BOM、缺列、乱码、Unicode 负号、超大数 1e308/NaN/Infinity、空行均不崩溃且不产出非有限数', () => {
    const cases = [
      ['empty', ''],
      ['whitespace', '   \n\r\n\t  '],
      ['bom-header', '\uFEFFx,y\n1,2\n3,4\n5,6'],
      ['bom-numeric', '\uFEFF1,2\n3,4\n5,6'],
      ['unicode-minus', 'x,y\n−5,−3\n－2,4\n-1,6'],
      ['double-minus', 'x,y\n--5,2\n1,2\n3,4'],
      ['missing-cols', 'x,y\n1,\n,2\n\n3,4\n5,6'],
      ['huge-extreme', 'x,y\n1e308,1e308\n-1e308,-1e308\n1e309,5\nNaN,Infinity\n-Infinity,2'],
      ['garbled-utf8', 'x,y\n\u0000\uFFFD,???\n乱码,测试\n1,2\n3,4'],
      ['crlf-quoted', '"x","y"\r\n"1.5","2.5"\r\n"3.5","4.5"\r\n'],
      ['one-col', 'only_x\n1\n2\n3'],
    ]
    for (const [name, csv] of cases) {
      const r = exp.parseDelimitedData(csv)
      assert.ok(r && Array.isArray(r.rows), `${name} 返回结构异常`)
      for (const row of r.rows) {
        assert.ok(Number.isFinite(row.x) && Number.isFinite(row.y), `${name} 产出非有限数: ${JSON.stringify(row)}`)
      }
      if (name === 'bom-header') {
        assert.equal(r.xLabel, 'x', 'UTF-8 BOM 不应残留在 xLabel')
        assert.equal(r.rows.length, 3)
      }
      if (name === 'bom-numeric') {
        assert.equal(r.rows.length, 3)
        assert.equal(r.rows[0].x, 1)
      }
      if (name === 'unicode-minus') {
        assert.equal(r.ok, true)
        assert.equal(r.rows.length, 3)
        assert.equal(r.rows[0].x, -5)
        assert.equal(r.rows[0].y, -3)
        assert.equal(r.rows[1].x, -2)
      }
    }

    // 自由建题工作台 CSV 导入同样鲁棒
    const prob = open.createProblemFromTemplate(open.OPEN_STARTER_TEMPLATES[0])
    const impBom = open.importCsvIntoProblem(prob, '\uFEFFx,y\n−2,4\n1,7\n3,11')
    assert.equal(impBom.ok, true)
    assert.equal(impBom.problem.rows.length, 3)
    assert.equal(impBom.problem.rows[0].x, -2)
  })

  it('零方差常数列、极值 1e308、负数与单点数据下，全部 5 类模型拟合与评估零 NaN / 零 Infinity / 零抛错', () => {
    const edgeSets = [
      ['const-x', [{ x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }]],
      ['const-y', [{ x: 1, y: 7 }, { x: 2, y: 7 }, { x: 3, y: 7 }, { x: 4, y: 7 }]],
      ['const-xy', [{ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }]],
      ['huge-1e154', [{ x: 1e154, y: 1e154 }, { x: 2e154, y: 3e154 }, { x: 3e154, y: 5e154 }, { x: 4e154, y: 7e154 }]],
      ['huge-1e308', [{ x: 1e308, y: 1e308 }, { x: 5e307, y: 8e307 }, { x: 2e307, y: 3e307 }, { x: 9e307, y: 1e307 }]],
      ['neg-zero', [{ x: -2, y: -5 }, { x: 0, y: 0 }, { x: 2, y: -1 }, { x: 4, y: 3 }]],
      ['one-point', [{ x: 1, y: 2 }]],
      ['empty', []],
    ]
    for (const [name, rows] of edgeSets) {
      const initAll = exp.initialParamsForRows(rows)
      for (const fam of exp.MODEL_FAMILIES.map((m) => m.id)) {
        const fit = exp.fitModelToTrainingRows(fam, rows)
        const params = fit?.params || initAll[fam]
        for (const [k, v] of Object.entries(params || {})) {
          assert.ok(typeof v !== 'number' || Number.isFinite(v), `${name}/${fam}.${k} 非有限: ${v}`)
        }
        const ev = exp.computeModelEvaluation(rows, [fam], { [fam]: params })
        const summary = ev?.summary?.[fam]
        if (summary) {
          for (const key of ['calibrationMad', 'calibrationRmse', 'calibrationR2', 'holdoutMad', 'holdoutRmse']) {
            const val = summary[key]
            assert.ok(val === null || val === undefined || Number.isFinite(val), `${name}/${fam}.${key} 非有限: ${val}`)
          }
        }
      }
    }
    assert.equal(exp.cleanNumber(1e308, 2), 1e308)
    assert.equal(exp.formatNumber(1e308, 2), String(1e308))
  })

  it('损坏的 localStorage JSON 与抛错存储环境下，全部 5 类本地状态读取安全退化恢复', () => {
    const badPayloads = [
      '{truncated',
      'null',
      '12345',
      '"plain-string"',
      '[]',
      '{"rows":[{"x":"NaN","y":null}]}',
      '{"problems":[null,123,{}]}',
      '{"version":999,"params":{"quantity":"bad"}}',
    ]
    const caseData = findSecondaryCase('junior-purchase')

    for (const payload of badPayloads) {
      const mockStore = { getItem: () => payload, setItem: () => {}, removeItem: () => {} }
      const s1 = exp.loadExplorerState(mockStore)
      assert.ok(s1 && Array.isArray(s1.rows) && s1.rows.length > 0)
      const s2 = open.loadOpenProblems(mockStore)
      assert.ok(Array.isArray(s2))
      const s3 = draft.loadCaseDraft(caseData, mockStore)
      assert.ok(s3 && typeof s3 === 'object')
      const s4 = port.loadPortfolioMeta(mockStore)
      assert.ok(s4 && typeof s4 === 'object')
      const s5 = storage.loadSecondaryFavorites(mockStore)
      assert.ok(Array.isArray(s5))
      const s6 = storage.loadLastViewed(mockStore)
      assert.ok(s6 === null || typeof s6 === 'string')
    }

    // 模拟浏览器隐私模式 / QuotaExceeded 抛错
    const throwingStore = {
      getItem: () => { throw new Error('SecurityError') },
      setItem: () => { throw new Error('QuotaExceededError') },
      removeItem: () => { throw new Error('SecurityError') },
    }
    assert.ok(Array.isArray(storage.loadSecondaryFavorites(throwingStore)))
    assert.equal(storage.saveSecondaryFavorites(['water-check'], throwingStore), false)
    assert.equal(storage.loadLastViewed(throwingStore), null)
    assert.ok(exp.loadExplorerState(throwingStore).rows.length > 0)
    assert.ok(Array.isArray(open.loadOpenProblems(throwingStore)))
  })

  it('多跳卡片往返跳转（案例/自由问题 ⇄ 24 张知识卡 ⇄ 3 微实验 ⇄ 图谱）与畸形哈希安全解析', () => {
    // 连续多跳往返模拟
    for (let i = 0; i < SECONDARY_CARD_IDS.length; i++) {
      const cardId = SECONDARY_CARD_IDS[i]
      const fromCase = parseSecondaryHash(`#/secondary/${cardId}?from=case:junior-purchase&step=3`)
      assert.equal(fromCase.kind, 'card')
      assert.equal(fromCase.cardId, cardId)

      const fromOpen = parseSecondaryHash(`#/secondary/${cardId}?from=open:prob_01&step=2`)
      assert.equal(fromOpen.kind, 'card')
      assert.equal(fromOpen.cardId, cardId)
    }
    for (const labId of STUDENT_LAB_IDS) {
      const r = parseSecondaryHash(`#/secondary/labs/${labId}`)
      assert.equal(r.kind, 'labs')
      assert.equal(r.labId, labId)
    }
    // 畸形与恶意注入哈希不崩溃
    const nastyHashes = [
      '',
      '#',
      '#/secondary/../../etc/passwd',
      '#/secondary/<script>alert(1)</script>',
      '#/secondary/water-check?from=case:nonexistent&step=NaN',
      '#/secondary/open/bad id with spaces?step=-999',
      '#/secondary/cases/unknown-case?step=999999',
    ]
    for (const h of nastyHashes) {
      const parsed = parseSecondaryHash(h)
      assert.ok(parsed && typeof parsed.kind === 'string', `畸形哈希解析失败: ${h}`)
    }
  })
})


import { readFileSync } from 'node:fs'
import { niceTicks } from '../web/src/secondary/charts/scale.js'
import { buildConceptGraph, MAP_COLUMNS } from '../web/src/secondary/map/mapData.js'
import { findSecondaryCard, lessons } from '../web/src/secondary/catalog.js'

function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
    removeItem: (key) => { data.delete(key) },
  }
}
const sourceOf = (relative) => readFileSync(new URL('../' + relative, import.meta.url), 'utf8')
const openStorageKey = open.OPEN_WORKBENCH_STORAGE_KEY
function openStore(problems) {
  return memoryStore({ [openStorageKey]: JSON.stringify(problems) })
}
function sampleProblem(extra = {}) {
  return {
    id: 'p1',
    title: '示例问题',
    rows: [{ id: 'a', x: 1, y: 2 }, { id: 'b', x: 2, y: 4 }, { id: 'c', x: 3, y: 6 }],
    activeModels: ['linear'],
    primaryModel: 'linear',
    revisions: [],
    ...extra,
  }
}

describe('复核补充 · 前端存储、导入与导出加固', () => {
  it('A1：加载时将 6 个问题文本字段规范为不超过 4000 字的字符串', () => {
    const fields = ['title', 'scenario', 'xName', 'yName', 'assumptions', 'conclusion']
    const bad = Object.fromEntries(fields.map((f, i) => [f, i % 2 ? { text: 'x' } : ['x']]))
    const [invalid] = open.loadOpenProblems(openStore([sampleProblem(bad)]))
    const [long] = open.loadOpenProblems(openStore([sampleProblem(Object.fromEntries(fields.map((f) => [f, '字'.repeat(4005)])))]))
    for (const f of fields) {
      assert.equal(invalid[f], '', f)
      assert.equal(long[f], '字'.repeat(4000), f)
    }
    const [normal] = open.loadOpenProblems(openStore([sampleProblem({ title: '正常标题' })]))
    assert.equal(normal.title, '正常标题')
  })

  it('A2：过滤无效修订记录，并规范修订版本号与显示文本', () => {
    const revisions = [
      null,
      7,
      'bad',
      [],
      { id: 'r1', version: '2', reason: { a: 1 }, equation: { a: 1 }, primaryModelName: ['x'], trainMae: {} },
      { id: 'r2', version: 'NaN', reason: '调整参数', equation: 'y = 2x', primaryModelName: '一次线性' },
    ]
    const [loaded] = open.loadOpenProblems(openStore([sampleProblem({ revisions })]))
    assert.equal(loaded.revisions.length, 2)
    assert.equal(loaded.revisions[0].version, 2)
    assert.equal(loaded.revisions[0].reason, '')
    assert.equal(loaded.revisions[0].equation, '')
    assert.equal(loaded.revisions[0].primaryModelName, '')
    assert.equal(loaded.revisions[0].trainMae, null)
    assert.equal(loaded.revisions[1].version, 2)
    assert.equal(loaded.revisions[1].reason, '调整参数')
    assert.equal(loaded.revisions[1].equation, 'y = 2x')
    assert.equal(loaded.revisions[1].primaryModelName, '一次线性')
    assert.ok(loaded.revisions.every((r) => Number.isFinite(r.version)))
  })

  it('A3：限制每个问题 50 行、最多 24 个问题；13 万行求极值不溢出调用栈', () => {
    const hugeRows = Array.from({ length: 130000 }, (_, i) => ({ x: i - 100, y: 500 - i }))
    assert.equal(open.normalizeRows(hugeRows).length, 50)
    const query = exp.analyzeQueryPoint(hugeRows, 0, [], {})
    assert.equal(query.xMin, -100)
    assert.equal(query.xMax, 129899)
    assert.doesNotThrow(() => exp.deriveParameterRanges(hugeRows))
    assert.doesNotThrow(() => exp.initialParamsForRows(hugeRows))

    const problems = Array.from({ length: 30 }, (_, i) => sampleProblem({
      id: 'p' + i,
      rows: i === 0 ? hugeRows : [{ x: 1, y: 2 }, { x: 2, y: 3 }],
    }))
    const store = openStore(problems)
    const raw = store.getItem(openStorageKey)
    const loaded = open.loadOpenProblems(store)
    assert.equal(loaded.length, 24)
    assert.ok(loaded.every((p) => p.rows.length <= 50))
    assert.equal(loaded[0].rows.length, 50)
    assert.equal(store.getItem(openStorageKey), raw)
    assert.match(loaded.loadNotice, /原始记录/)
    assert.equal(open.saveOpenProblems(loaded, store).ok, true)
    assert.equal(store.getItem(openStorageKey + ':recovery'), raw)
  })

  it('A3：读取失败时不改写原始存储，后续保存前先备份原始内容', () => {
    const cases = [
      [openStorageKey, open.loadOpenProblems, (s) => open.saveOpenProblems([], s), (r) => r.ok],
      [exp.STORAGE_KEY, exp.loadExplorerState, (s) => exp.saveExplorerState(exp.createInitialExplorerState('temperature'), s), (r) => r],
    ]
    for (const [key, load, save, succeeded] of cases) {
      for (const raw of ['{broken', '{"unexpected":true}']) {
        const store = memoryStore({ [key]: raw })
        load(store)
        assert.equal(store.getItem(key), raw)
        assert.equal(succeeded(save(store)), true)
        assert.equal(store.getItem(key + ':recovery'), raw)
      }

      const raw = '{still broken'
      const store = memoryStore({ [key]: raw })
      load(store)
      const originalSet = store.setItem
      store.setItem = (k, v) => {
        if (k.includes(':recovery')) throw new Error('QuotaExceededError')
        originalSet(k, v)
      }
      assert.equal(succeeded(save(store)), false)
      assert.equal(store.getItem(key), raw)
    }

    // 单条数据转换抛错会进入 catch，原始记录仍须保留。
    const throwingStore = memoryStore({ [openStorageKey]: '[]' })
    const rawExplorer = JSON.stringify({ rows: [{ x: 1, y: 2 }] })
    throwingStore.setItem(exp.STORAGE_KEY, rawExplorer)
    const read = throwingStore.getItem
    throwingStore.getItem = (k) => {
      if (k === openStorageKey) throw new Error('SecurityError')
      return read(k)
    }
    assert.deepEqual(open.loadOpenProblems(throwingStore), [])
    assert.equal(open.saveOpenProblems([], throwingStore).ok, false)
    assert.equal(read(openStorageKey), '[]')
  })

  it('A4：导入和加载时跳过绝对值超过 1e12 的数据并给出提示，刻度仅返回少量有限值', () => {
    const csv = 'x,y\n1000000000000,-1000000000000\n1.000000000001e12,2\n3,-1e308\n4,5'
    const parsed = exp.parseDelimitedData(csv)
    assert.deepEqual(parsed.rows.map((r) => [r.x, r.y]), [[1e12, -1e12], [4, 5]])
    assert.ok(parsed.warnings.some((w) => w.includes('1e12') && w.includes('2 行')))

    const none = exp.parseDelimitedData('1e308,1e308\n2e308,-3')
    assert.equal(none.rows.length, 0)
    assert.ok([...none.errors, ...none.warnings].some((w) => w.includes('1e12')))

    const imported = open.importCsvIntoProblem(open.createProblemFromTemplate('blank'), csv)
    assert.equal(imported.ok, true)
    assert.equal(imported.problem.rows.length, 2)
    assert.ok(imported.warnings.some((w) => w.includes('1e12')))

    const storedRows = [{ x: 1, y: 2 }, { x: 1e308, y: 3 }, { x: 4, y: -2e12 }, { x: 5, y: 6 }]
    const os = openStore([sampleProblem({ rows: storedRows })])
    const openLoaded = open.loadOpenProblems(os)
    assert.deepEqual(openLoaded[0].rows.map((r) => [r.x, r.y]), [[1, 2], [5, 6]])
    assert.match(openLoaded[0].loadNotice, /1e12/)

    const es = memoryStore({ [exp.STORAGE_KEY]: JSON.stringify({ rows: storedRows }) })
    const explorerLoaded = exp.loadExplorerState(es)
    assert.deepEqual(explorerLoaded.rows.map((r) => [r.x, r.y]), [[1, 2], [5, 6]])
    assert.match(explorerLoaded.loadNotice, /1e12/)

    const allHugeRaw = JSON.stringify({ rows: [{ x: 1e308, y: 1e308 }] })
    const allHuge = memoryStore({ [exp.STORAGE_KEY]: allHugeRaw })
    const fallback = exp.loadExplorerState(allHuge)
    assert.match(fallback.loadNotice, /1e12/)
    assert.equal(exp.saveExplorerState(fallback, allHuge), true)
    assert.equal(allHuge.getItem(exp.STORAGE_KEY + ':recovery'), allHugeRaw)

    for (const [min, max] of [[-1e308, 1e308], [0, 1e308], [1e308, 1e308], [0, 1e-320], [0, 1e-310]]) {
      const result = niceTicks(min, max, 5)
      assert.ok(result.ticks.length > 0 && result.ticks.length < 100, JSON.stringify({ min, max, length: result.ticks.length }))
      assert.ok(result.ticks.every(Number.isFinite))
      assert.ok(result.domain.every(Number.isFinite))
      assert.ok(Number.isFinite(result.step) && result.step > 0)
    }
    assert.deepEqual(niceTicks(0, 100, 5).ticks, [0, 25, 50, 75, 100])
  })

  it('A5：CSV 导出防御前导空白、控制字符与全角公式符号，保留普通负数', () => {
    for (const value of ['=1+1', '   =SUM(A1)', '  +1', ' @cmd', ' -1+2', '\ttext', '\rtext', '\ntext', '＝1+1', ' ＋1', ' －3.5', ' ＠cmd']) {
      const header = exp.rowsToCsv([], value, 'y').split('\n')[0]
      const first = header.startsWith('"') ? header.slice(1) : header
      assert.ok(first.startsWith("'"), '应转义公式前缀: ' + JSON.stringify(value) + ' => ' + JSON.stringify(header))
    }
    assert.equal(exp.rowsToCsv([{ x: -3.5, y: -2 }], '-3.5', 'y'), '-3.5,y,留作检验\n-3.5,-2,0')
    assert.equal(exp.rowsToCsv([], '  -3.5', '普通文本').split('\n')[0], '  -3.5,普通文本,留作检验')
  })

  it('A5：支持旧 Mac 的 CR 换行，并兼容 CRLF 与 LF', () => {
    for (const sep of ['\r', '\r\n', '\n']) {
      const parsed = exp.parseDelimitedData(['x,y', '1,2', '', '3,4'].join(sep))
      assert.equal(parsed.ok, true)
      assert.deepEqual(parsed.rows.map((r) => [r.x, r.y]), [[1, 2], [3, 4]])
    }
  })

  it('A5：自由建模工作台拒绝超过 1 MB 的粘贴内容', () => {
    const exact = '1,2\n3,4\n' + ' '.repeat(open.MAX_OPEN_PASTE_BYTES - 8)
    assert.equal(open.MAX_OPEN_PASTE_BYTES, 1024 * 1024)
    assert.equal(open.isPasteWithinLimit(exact), true)
    assert.equal(open.isPasteWithinLimit(exact + ' '), false)
    const problem = open.createProblemFromTemplate('blank')
    assert.equal(open.importCsvIntoProblem(problem, exact).ok, true)
    const rejected = open.importCsvIntoProblem(problem, exact + ' ')
    assert.equal(rejected.ok, false)
    assert.match(rejected.error, /1 MB/)
    // 中文按 UTF-8 字节数计算
    assert.equal(open.isPasteWithinLimit('中'.repeat(Math.ceil(1024 * 1024 / 3))), false)
    const ui = sourceOf('web/src/secondary/open-workbench/OpenWorkbench.jsx')
    assert.match(ui, /onPaste=\{\(e\) =>/)
    assert.match(ui, /isPasteWithinLimit\(e\.target\.value\)/)
  })

  it('A5：只接受自有模型 ID，模型参数仅保留有限数值', () => {
    const raw = JSON.stringify([sampleProblem({
      activeModels: ['constructor', 'toString', '__proto__', 'linear', 'quadratic'],
      primaryModel: 'constructor',
      modelParams: {
        linear: { a: '3', b: null },
        quadratic: { a: 2, h: { bad: 1 }, c: 8 },
      },
    })]).replace('"a":"3"', '"a":1e999')
    const [loaded] = open.loadOpenProblems(memoryStore({ [openStorageKey]: raw }))
    assert.deepEqual(loaded.activeModels, ['linear', 'quadratic'])
    assert.equal(loaded.primaryModel, 'linear')
    assert.equal(loaded.modelParams.quadratic.a, 2)
    assert.equal(loaded.modelParams.quadratic.c, 8)
    for (const params of Object.values(loaded.modelParams)) {
      for (const value of Object.values(params)) assert.ok(Number.isFinite(value))
    }
    const metrics = open.computeOpenProblemMetrics({ ...loaded, activeModels: ['constructor', 'linear'] })
    assert.deepEqual(metrics.activeModels, ['linear'])
    assert.equal(Object.prototype.polluted, undefined)
  })

  it('A5：学生构建隐藏教师入口提示，普通构建保留提示', async () => {
    const section = sourceOf('web/src/secondary/SecondarySection.jsx')
    assert.match(section, /__MMG_STUDENT_ONLY__ \? '。' : <>；如果你是授课教师/)
    const previous = process.env.MMG_STUDENT_ONLY
    try {
      for (const student of [true, false]) {
        if (student) process.env.MMG_STUDENT_ONLY = '1'
        else delete process.env.MMG_STUDENT_ONLY
        const url = new URL('../web/vite.config.js', import.meta.url)
        url.searchParams.set('test', student ? 'student' : 'regular')
        const config = (await import(url.href)).default
        assert.equal(config.define.__MMG_STUDENT_ONLY__, JSON.stringify(student))
      }
    } finally {
      if (previous === undefined) delete process.env.MMG_STUDENT_ONLY
      else process.env.MMG_STUDENT_ONLY = previous
    }
  })

  it('B：知识图谱连接有序枚举，不保留倒置学段连线，卡片使用课标内表述', () => {
    const graph = buildConceptGraph()
    const has = (from, to, label) => graph.edges.some((e) => e.from === from && e.to === to && (!label || e.label === label))
    assert.equal(graph.nodes.length, 31)
    assert.ok(has('purchase-variables', 'ordered-enumeration', '明确变量到有序枚举'))
    assert.ok(has('ordered-enumeration', 'frequency-probability-estimate', '列举计数到随机频率'))
    assert.ok(has('growth-compare', 'extrapolation-boundary', '趋势模型到外推边界'))
    assert.ok(!has('linear-trend-and-residual', 'extrapolation-boundary'))
    assert.ok(has('purchase-variables', 'unit-dimensional-check', '单位到换算与一致检验'))
    assert.ok(has('ratio-scale', 'purchase-graph', '正比例到一次函数变化率'))
    for (const edge of graph.edges) {
      const a = graph.nodeMap[edge.from]
      const b = graph.nodeMap[edge.to]
      assert.ok(!(a?.level === 'senior' && b?.level === 'junior'), edge.from + ' -> ' + edge.to)
      assert.ok(!/量纲/.test(edge.label || ''))
    }
    const purchase = findSecondaryCase('junior-purchase')
    assert.ok(!purchase.relatedCards.includes('budget-constraints'))
    assert.ok(purchase.relatedCards.includes('ordered-enumeration'))
    assert.match(JSON.stringify(MAP_COLUMNS), /教学模拟/)
    const cooling = findSecondaryCase('senior-cooling')
    assert.match(cooling.summary, /教学模拟/)
    assert.match(cooling.summary, /指数降温近似（物理中称牛顿冷却规律）/)

    const juniorIds = ['purchase-graph', 'water-check', 'tiered-pricing']
    for (const id of juniorIds) {
      const card = findSecondaryCard(id)
      assert.doesNotMatch(card.definition + card.context + JSON.stringify(lessons[id]), /斜率|截距|残差/)
    }
    const periodic = findSecondaryCard('periodic-phase')
    assert.doesNotMatch(periodic.definition, /φ/)
    assert.match(periodic.definition, /t₀/)
    assert.match(periodic.definition, /小时/)
    assert.match(findSecondaryCard('water-check').results[0].answer, /模拟观测/)
    assert.match(lessons['tide-check'].question, /模拟对照观测/)

    const correlation = findSecondaryCard('correlation-not-causation')
    assert.match(correlation.context, /教学模拟情景/)
    assert.match(correlation.counterexample.setup, /教学模拟情景/)
    assert.match(lessons['correlation-not-causation'].question, /教学模拟情景/)
    const rounding = findSecondaryCard('discrete-vs-continuous-rounding')
    assert.doesNotMatch(JSON.stringify(rounding), /整数规划思想/)
    assert.ok(rounding.formulaSpecs[0].symbols.some((s) => s.symbol === '⌊u⌋' && /向下取整/.test(s.meaning)))
    assert.match(sourceOf('web/src/secondary/demos-extended.jsx'), /教学模拟示例散点/)
  })
})
