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
