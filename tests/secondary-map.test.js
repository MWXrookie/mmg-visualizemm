import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { SECONDARY_CARDS } from '../web/src/secondary/catalog.js'
import { SECONDARY_CASES } from '../web/src/secondary/workbench/cases.js'
import { parseSecondaryHash } from '../web/src/secondary/routes.js'
import { SECONDARY_FAVORITES_KEY, SECONDARY_LAST_VIEWED_KEY } from '../web/src/secondary/storage.js'
import { CASE_DRAFT_PREFIX } from '../web/src/secondary/workbench/draft.js'
import { STORAGE_KEY as EXPLORER_STORAGE_KEY } from '../web/src/secondary/explorer/explorerMath.js'
import {
  EXPLORER_NODE_ID,
  buildConceptGraph,
  computeBezierPath,
  filterGraphNodes,
  readExplorerProgress,
  readSecondaryProgress,
} from '../web/src/secondary/map/mapData.js'

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null },
    setItem(key, value) { map.set(key, String(value)) },
    removeItem(key) { map.delete(key) },
  }
}

describe('secondary map route parsing', () => {
  it('parses #/secondary/map routes cleanly', () => {
    assert.deepEqual(parseSecondaryHash('#/secondary/map'), { kind: 'map' })
    assert.deepEqual(parseSecondaryHash('#/secondary/map?filter=junior'), { kind: 'map' })
    assert.deepEqual(parseSecondaryHash('#/secondary/map/extra'), { kind: 'map', unknown: true })
  })
})

describe('secondary concept graph construction', () => {
  it('dynamically builds nodes for all 12 cards, all cases, and explorer without overlap', () => {
    const graph = buildConceptGraph()
    const cardNodes = graph.nodes.filter((n) => n.kind === 'card')
    const caseNodes = graph.nodes.filter((n) => n.kind === 'case')
    const explorerNodes = graph.nodes.filter((n) => n.kind === 'explorer')

    assert.equal(cardNodes.length, SECONDARY_CARDS.length)
    assert.equal(cardNodes.length, 12)
    assert.equal(caseNodes.length, SECONDARY_CASES.length)
    assert.equal(explorerNodes.length, 1)
    assert.equal(explorerNodes[0].id, EXPLORER_NODE_ID)

    // Verify zero bounding-box overlap between any pair of nodes
    for (let i = 0; i < graph.nodes.length; i++) {
      for (let j = i + 1; j < graph.nodes.length; j++) {
        const a = graph.nodes[i]
        const b = graph.nodes[j]
        const overlapX = a.x < b.x + b.width && a.x + a.width > b.x
        const overlapY = a.y < b.y + b.height && a.y + a.height > b.y
        assert.equal(overlapX && overlapY, false, 'Nodes overlap: ' + a.id + ' vs ' + b.id)
      }
    }
  })

  it('auto-populates newly added classroom cases dynamically', () => {
    const extraCase = {
      ...SECONDARY_CASES[0],
      id: 'senior-cooling-extra',
      level: 'senior',
      title: '保温杯冷却规律检验',
      relatedCards: ['growth-compare', 'tide-check'],
    }
    const graph = buildConceptGraph({
      cards: SECONDARY_CARDS,
      cases: [...SECONDARY_CASES, extraCase],
    })
    assert.ok(graph.nodeMap['case:senior-cooling-extra'])
    assert.ok(graph.adjacency['case:senior-cooling-extra'].includes('growth-compare'))
    assert.ok(graph.adjacency['case:senior-cooling-extra'].includes('tide-check'))
  })

  it('maintains complete edge integrity and valid SVG Bezier paths', () => {
    const graph = buildConceptGraph()
    assert.ok(graph.edges.length > 0)
    for (const edge of graph.edges) {
      assert.ok(graph.nodeMap[edge.from], 'Missing from node: ' + edge.from)
      assert.ok(graph.nodeMap[edge.to], 'Missing to node: ' + edge.to)
      assert.notEqual(edge.from, edge.to)
      assert.match(edge.path, /^M -?\d+(\.\d+)? -?\d+(\.\d+)? C /)
      assert.ok(graph.adjacency[edge.from].includes(edge.to))
      assert.ok(graph.adjacency[edge.to].includes(edge.from))
    }

    // Verify every case.relatedCards entry has a case-card edge
    for (const c of SECONDARY_CASES) {
      const caseNodeId = 'case:' + c.id
      for (const cardId of c.relatedCards) {
        assert.ok(
          graph.edges.some((e) => e.kind === 'case-card' && e.from === cardId && e.to === caseNodeId),
          'Missing case-card edge ' + cardId + ' -> ' + caseNodeId
        )
      }
    }

    // Also test same-column non-adjacent Bezier path
    const p = computeBezierPath(
      { colIndex: 2, x: 544, y: 80, width: 204, height: 76, cx: 646, cy: 118 },
      { colIndex: 2, x: 544, y: 380, width: 204, height: 76, cx: 646, cy: 418 }
    )
    assert.match(p, /^M 748 118 C 774 118, 774 418, 748 418$/)
  })
})

describe('live localStorage progress aggregation', () => {
  it('parses favorites, lastViewed, case drafts with revisions, and explorer state', () => {
    const storage = makeMemoryStorage({
      [SECONDARY_FAVORITES_KEY]: JSON.stringify(['purchase-variables', 'tide-cycle', 'non-existent-card']),
      [SECONDARY_LAST_VIEWED_KEY]: 'growth-compare',
      [CASE_DRAFT_PREFIX + 'junior-purchase']: JSON.stringify({
        version: 1,
        step: 3,
        problem: '比较三家报价',
        conclusion: '选第二家更划算',
        revisions: [
          { content: { problem: '初版', step: 2 }, savedAt: '2026-12-31T01:00:00Z' },
          { content: { problem: '二版', step: 3 }, savedAt: '2026-12-31T02:00:00Z' },
        ],
      }),
      [EXPLORER_STORAGE_KEY]: JSON.stringify({
        version: 1,
        datasetId: 'temperature',
        datasetTitle: '一天气温变化',
        isBuiltIn: true,
        rows: [
          { id: 'r1', x: 6, y: 14, holdout: false },
          { id: 'r2', x: 10, y: 21, holdout: true },
        ],
        activeModels: ['linear', 'quadratic'],
        studentNote: '二次函数更贴近中午峰值',
      }),
    })

    const progress = readSecondaryProgress(storage)
    assert.deepEqual(progress.favorites, ['purchase-variables', 'tide-cycle'])
    assert.equal(progress.lastViewed, 'growth-compare')
    assert.equal(progress.cases['junior-purchase'].started, true)
    assert.equal(progress.cases['junior-purchase'].stepNumber, 4)
    assert.equal(progress.cases['junior-purchase'].revisions, 2)
    assert.equal(progress.cases['junior-purchase'].hasConclusion, true)
    assert.equal(progress.cases['senior-tide'].started, false)
    assert.equal(progress.explorer.started, true)
    assert.equal(progress.explorer.rowCount, 2)
    assert.equal(progress.explorer.holdoutCount, 1)
    assert.equal(progress.explorer.activeModelCount, 2)
    assert.equal(progress.explorer.hasNote, true)

    assert.equal(progress.summary.favoritedCardsCount, 2)
    assert.equal(progress.summary.viewedOrFavoritedCardsCount, 3)
    assert.equal(progress.summary.inProgressCasesCount, 1)
    assert.equal(progress.summary.completedConclusionCasesCount, 1)
    assert.equal(progress.summary.totalRevisionsCount, 2)
    assert.equal(progress.summary.explorerStarted, true)
    assert.equal(progress.summary.activeNodesCount, 5)

    const graph = buildConceptGraph({ progress })
    assert.equal(graph.nodeMap['purchase-variables'].hasProgress, true)
    assert.equal(graph.nodeMap['case:junior-purchase'].href, '#/secondary/cases/junior-purchase?step=4')
    assert.ok(graph.nodeMap['case:junior-purchase'].statusBadges.some((b) => b.label === '进行中第 4 步'))
    assert.ok(graph.nodeMap['case:junior-purchase'].statusBadges.some((b) => b.label === '含 2 条修订'))
  })

  it('degrades gracefully on corrupted JSON or unavailable/throwing storage', () => {
    const brokenJsonStorage = makeMemoryStorage({
      [SECONDARY_FAVORITES_KEY]: '{not valid json',
      [SECONDARY_LAST_VIEWED_KEY]: '!!!invalid id!!!',
      [CASE_DRAFT_PREFIX + 'junior-purchase']: 'corrupted',
      [EXPLORER_STORAGE_KEY]: '{"rows": "not-an-array"}',
    })
    const p1 = readSecondaryProgress(brokenJsonStorage)
    assert.deepEqual(p1.favorites, [])
    assert.equal(p1.lastViewed, null)
    assert.equal(p1.summary.inProgressCasesCount, 0)
    assert.equal(p1.explorer.started, false)

    const throwingStorage = {
      getItem() { throw new Error('SecurityError') },
    }
    const p2 = readSecondaryProgress(throwingStorage)
    assert.equal(p2.summary.activeNodesCount, 0)
    assert.equal(readExplorerProgress(throwingStorage).started, false)
    assert.equal(readExplorerProgress(null).started, false)
  })
})

describe('graph filtering logic', () => {
  it('filters by all, junior, senior, and progress while preserving edge validity', () => {
    const storage = makeMemoryStorage({
      [SECONDARY_FAVORITES_KEY]: JSON.stringify(['purchase-variables']),
      [CASE_DRAFT_PREFIX + 'junior-purchase']: JSON.stringify({ version: 1, step: 1, problem: '已开始' }),
    })
    const progress = readSecondaryProgress(storage)
    const graph = buildConceptGraph({ progress })

    const all = filterGraphNodes(graph, 'all')
    assert.equal(all.visibleNodes.length, graph.nodes.length)
    assert.equal(all.visibleEdges.length, graph.edges.length)

    const junior = filterGraphNodes(graph, 'junior')
    assert.ok(junior.visibleNodes.every((n) => n.level === 'junior' || n.level === 'both'))
    assert.ok(junior.visibleEdges.every((e) => junior.visibleNodeIds.has(e.from) && junior.visibleNodeIds.has(e.to)))

    const senior = filterGraphNodes(graph, 'senior')
    assert.ok(senior.visibleNodes.every((n) => n.level === 'senior' || n.level === 'both'))
    assert.ok(senior.visibleEdges.every((e) => senior.visibleNodeIds.has(e.from) && senior.visibleNodeIds.has(e.to)))

    const onlyProgress = filterGraphNodes(graph, 'progress')
    assert.equal(onlyProgress.visibleNodes.length, 2)
    assert.ok(onlyProgress.visibleNodeIds.has('purchase-variables'))
    assert.ok(onlyProgress.visibleNodeIds.has('case:junior-purchase'))
    assert.equal(onlyProgress.visibleEdges.length, 1)
  })
})

describe('secondary concept map next-step recommendation', () => {
  const allCards = SECONDARY_CARDS.map((c) => c.id)

  it('recommends 3 starter nodes on an empty record, deterministically', async () => {
    const { recommendNextPath } = await import('../web/src/secondary/map/nextPath.js')
    const graph = buildConceptGraph({ progress: readSecondaryProgress(makeMemoryStorage()) })
    assert.equal(graph.nodes.length, 19)
    const a = recommendNextPath(graph)
    const b = recommendNextPath(graph)
    assert.deepEqual(a.recommendedIds, b.recommendedIds)
    assert.equal(a.recommendations.length, 3)
    assert.equal(a.isFreshStart, true)
    assert.equal(a.recommendations[0].id, 'purchase-variables')
    for (const rec of a.recommendations) {
      assert.equal(rec.state, 'todo')
      assert.ok(rec.reasons.length > 0)
      assert.ok(rec.href.startsWith('#/secondary/'))
    }
  })

  it('unlocks successors once prerequisites have records, and draws directional edges', async () => {
    const { recommendNextPath } = await import('../web/src/secondary/map/nextPath.js')
    const storage = makeMemoryStorage({ [SECONDARY_FAVORITES_KEY]: JSON.stringify(['purchase-variables']) })
    const graph = buildConceptGraph({ progress: readSecondaryProgress(storage) })
    const result = recommendNextPath(graph)
    assert.ok(result.recommendedIds.includes('purchase-graph'))
    assert.ok(!result.recommendedIds.includes('purchase-variables'), '已有记录的节点不再推荐')
    assert.ok(!result.recommendedIds.includes('optimization-tradeoff'), '前置未满足的节点不推荐')
    assert.ok(result.pathEdges.some((e) => e.from === 'purchase-variables' && e.to === 'purchase-graph'))
    for (const rec of result.recommendations) assert.ok(rec.rank >= 1 && rec.rank <= 3)
  })

  it('prioritizes in-progress cases and returns nothing when every node has records', async () => {
    const { recommendNextPath } = await import('../web/src/secondary/map/nextPath.js')
    const { buildSamplePortfolio, applyPortfolioImport } = await import('../web/src/secondary/portfolio/portfolioData.js')
    const storage = makeMemoryStorage()
    applyPortfolioImport(buildSamplePortfolio(), 'replace', storage)
    const partial = recommendNextPath(buildConceptGraph({ progress: readSecondaryProgress(storage) }))
    assert.ok(partial.recommendations.length >= 2 && partial.recommendations.length <= 3)
    assert.equal(partial.recommendations[0].id, 'case:senior-growth')
    assert.equal(partial.recommendations[0].state, 'in-progress')

    const fullStorage = makeMemoryStorage({ [SECONDARY_FAVORITES_KEY]: JSON.stringify(allCards) })
    const full = recommendNextPath(buildConceptGraph({ progress: readSecondaryProgress(fullStorage) }))
    assert.ok(full.recommendations.every((rec) => rec.kind !== 'card'), '全部知识卡已有记录后只推荐案例或工坊')

    // 构造全部 19 个节点均已完成的进度对象
    const base = readSecondaryProgress(fullStorage)
    const cases = {}
    for (const c of SECONDARY_CASES) cases[c.id] = { ...base.cases[c.id], started: true, step: 4, stepNumber: 5, hasConclusion: true }
    const doneProgress = {
      ...base,
      cases,
      explorer: { ...base.explorer, started: true, hasNote: true, rowCount: 6 },
    }
    const allDone = recommendNextPath(buildConceptGraph({ progress: doneProgress }))
    assert.equal(allDone.allDone, true)
    assert.equal(allDone.completedCount, 19)
    assert.deepEqual(allDone.recommendations, [])
  })
})
