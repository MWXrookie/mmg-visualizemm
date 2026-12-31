import test from 'node:test'
import assert from 'node:assert/strict'
import {
  OPEN_STEPS,
  OPEN_STARTER_TEMPLATES,
  buildOpenProblemMarkdown,
  computeOpenProblemMetrics,
  createProblemFromTemplate,
  createRevisionSnapshot,
  exportProblemCsv,
  importCsvIntoProblem,
  loadOpenProblems,
  recommendCardsForOpenStep,
  saveOpenProblems,
} from '../web/src/secondary/open-workbench/openWorkbenchData.js'
import { STUDENT_LAB_IDS, parseSecondaryHash } from '../web/src/secondary/routes.js'
import { buildSecondaryQuickOpenItems } from '../web/src/components/secondaryQuickOpen.js'
import { findSecondaryCard } from '../web/src/secondary/catalog.js'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null },
    setItem(k, v) { map.set(k, String(v)) },
    removeItem(k) { map.delete(k) },
  }
}

test('自由建题五步流程：创建、持久化、CSV导入、多模型拟合、检验外推与修订快照闭环', () => {
  assert.equal(OPEN_STEPS.length, 5)
  assert.ok(OPEN_STARTER_TEMPLATES.some((t) => t.id === 'blank'))

  const prob = createProblemFromTemplate('starter-charging')
  assert.equal(prob.level, 'junior')
  assert.ok(prob.rows.length >= 6)
  assert.ok(prob.rows.some((r) => r.holdout), '起始模板应自带留作检验点')

  const storage = createMemoryStorage()
  assert.equal(saveOpenProblems([prob], storage).ok, true)
  const loaded = loadOpenProblems(storage)
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0].id, prob.id)

  const metrics = computeOpenProblemMetrics(loaded[0])
  assert.ok(metrics.trainCount >= 4)
  assert.ok(metrics.holdoutCount >= 1)
  assert.equal(metrics.holdoutTable.length, metrics.holdoutCount)
  assert.equal(metrics.queryInfo.isExtrapolation, true, 'x=50 超出 0~40 观测区间应标记为外推')
  assert.ok(Number.isFinite(metrics.queryInfo.predictions.linear))

  // CSV 批量导入与回导出
  const imported = importCsvIntoProblem(prob, '时间,温度\n0,85\n5,72\n10,61\n15,53\n20,46\n25,41')
  assert.equal(imported.ok, true)
  assert.equal(imported.problem.rows.length, 6)
  assert.ok(imported.problem.rows.some((r) => r.holdout), '点数 >=5 且未标检验点时自动保留最后一点作检验')
  const csvOut = exportProblemCsv(imported.problem)
  assert.match(csvOut, /85/)
  assert.match(csvOut, /41/)

  // 修订快照与 Markdown 报告
  const updated = {
    ...imported.problem,
    conclusion: '10 分钟后温度降至约 61 度，更适合饮用。',
    limitations: '仅适用于室温 24 度、无盖陶瓷杯。',
  }
  const rev = createRevisionSnapshot(updated, '检验点显示一次函数偏离较大，改用分段对比')
  assert.equal(rev.version, 1)
  assert.ok(Number.isFinite(rev.trainMae))
  const md = buildOpenProblemMarkdown({ ...updated, revisions: [rev] })
  assert.match(md, /## 1\. 界定实际问题/)
  assert.match(md, /## 5\. 回到实际与局限说明/)
  assert.match(md, /修订历程/)
  assert.match(md, /10 分钟后温度降至约 61 度/)
})

test('随步推荐的中学知识卡均存在于 24 张中学知识卡目录中', () => {
  for (const level of ['junior', 'senior']) {
    for (let step = 0; step < 5; step++) {
      const ids = recommendCardsForOpenStep(step, level, ['linear', 'piecewise', 'exponential'])
      assert.ok(ids.length >= 2)
      for (const id of ids) {
        assert.ok(findSecondaryCard(id), `推荐的知识卡 ${id} 必须存在于中学目录`)
      }
    }
  }
})

test('中学路由与教师外置入口隔离：默认学生模式拦截教师台，支持自由题双向原位返回', () => {
  assert.deepEqual(parseSecondaryHash('#/secondary'), { kind: 'workbench' })
  assert.deepEqual(parseSecondaryHash('#/secondary/cards'), { kind: 'cards' })

  const openRoute = parseSecondaryHash('#/secondary/open/prob-abc123?step=3')
  assert.deepEqual(openRoute, { kind: 'open', problemId: 'prob-abc123', step: 2 })

  const cardFromOpen = parseSecondaryHash('#/secondary/purchase-graph?from=open:prob-abc123&step=3')
  assert.equal(cardFromOpen.kind, 'card')
  assert.equal(cardFromOpen.cardId, 'purchase-graph')
  assert.equal(cardFromOpen.fromOpen, 'prob-abc123')
  assert.equal(cardFromOpen.step, 2)

  // 教师备课台与课堂多组对比台在无 ?mode=teacher 时必须标记 teacherMode=false
  assert.equal(parseSecondaryHash('#/secondary/teacher').teacherMode, false)
  assert.equal(parseSecondaryHash('#/secondary/teacher/senior-tide').teacherMode, false)
  assert.equal(parseSecondaryHash('#/secondary/compare').teacherMode, false)
  assert.equal(parseSecondaryHash('#/secondary/teacher?mode=teacher').teacherMode, true)
  assert.equal(parseSecondaryHash('#/secondary/compare/senior-tide?mode=teacher').teacherMode, true)

  // 课标内微实验仅保留 3 项，超课标实验标记 beyondCurriculum=true
  assert.deepEqual(STUDENT_LAB_IDS, ['simpson', 'wave-growth', 'monte-carlo'])
  assert.equal(parseSecondaryHash('#/secondary/labs/simpson').beyondCurriculum, false)
  assert.equal(parseSecondaryHash('#/secondary/labs/queueing').beyondCurriculum, true)
  assert.equal(parseSecondaryHash('#/secondary/labs/network-flow').beyondCurriculum, true)
  assert.equal(parseSecondaryHash('#/secondary/labs/pareto').beyondCurriculum, true)
})

test('全局快速打开 Ctrl+K 面向学生：不暴露教师备课台、多组讲评台及超课标微实验', () => {
  const items = buildSecondaryQuickOpenItems()
  const ids = items.map((item) => item.id)
  assert.ok(ids.includes('secondary'))
  assert.ok(ids.includes('secondary/cards'))
  assert.ok(!ids.some((id) => id.startsWith('secondary/teacher')), '学生 Ctrl+K 不应出现教师备课台')
  assert.ok(!ids.some((id) => id.startsWith('secondary/compare')), '学生 Ctrl+K 不应出现课堂多组讲评台')
  assert.ok(!ids.includes('secondary/labs/queueing'), '学生 Ctrl+K 不应出现超纲排队论')
  assert.ok(!ids.includes('secondary/labs/network-flow'), '学生 Ctrl+K 不应出现超纲网络流')
  assert.ok(!ids.includes('secondary/labs/pareto'), '学生 Ctrl+K 不应出现超纲帕累托')
  assert.ok(ids.includes('secondary/labs/simpson'))
  assert.ok(ids.includes('secondary/labs/wave-growth'))
  assert.ok(ids.includes('secondary/labs/monte-carlo'))
})
