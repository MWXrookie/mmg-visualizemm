// 知识图谱「推荐下一步学习路径」：纯确定性规则，依据本机进度找出前置已满足、尚未完成的高价值节点。
// 规则完全透明：每个推荐节点都附带「为什么推荐」的客观理由，不使用任何随机或措辞含糊的推荐。

export const NEXT_PATH_LIMIT = 3

const CONCEPT_PREREQS = {
  'purchase-graph': ['purchase-variables', 'ratio-scale'],
  'water-check': ['sample-bias'],
  'tiered-pricing': ['purchase-graph'],
  'budget-constraints': ['purchase-graph'],
  'growth-compare': ['purchase-graph'],
  'tide-check': ['water-check'],
  'optimization-tradeoff': ['budget-constraints'],
  'periodic-phase': ['tide-cycle'],
}

// 起步顺序：完全没有记录时，按「描述数量与抽样」列的基础卡依次推荐。
const STARTER_ORDER = ['purchase-variables', 'ratio-scale', 'sample-bias', 'tide-cycle']

const COLUMN_BASE_SCORE = [30, 26, 22, 18]

function cardDone(node) {
  return node.kind === 'card' && Boolean(node.hasProgress)
}

function caseState(node) {
  const cp = node.progressData || {}
  if (cp.hasConclusion) return 'done'
  if (cp.started) return 'in-progress'
  return 'todo'
}

function explorerState(node) {
  const exp = node.progressData || {}
  if (exp.started && exp.hasNote) return 'done'
  if (exp.started) return 'in-progress'
  return 'todo'
}

export function nodeLearningState(node) {
  if (!node) return 'todo'
  if (node.kind === 'card') return cardDone(node) ? 'done' : 'todo'
  if (node.kind === 'case') return caseState(node)
  return explorerState(node)
}

function titleOf(graph, id) {
  return graph.nodeMap[id]?.title || id
}

export function recommendNextPath(graph, { limit = NEXT_PATH_LIMIT } = {}) {
  const nodes = graph?.nodes || []
  const stateOf = new Map(nodes.map((n) => [n.id, nodeLearningState(n)]))
  const doneIds = new Set(nodes.filter((n) => stateOf.get(n.id) === 'done').map((n) => n.id))
  const inProgressIds = new Set(nodes.filter((n) => stateOf.get(n.id) === 'in-progress').map((n) => n.id))
  const touchedCount = doneIds.size + inProgressIds.size
  const orderIndex = new Map(nodes.map((n, i) => [n.id, i]))

  const candidates = []
  for (const node of nodes) {
    const state = stateOf.get(node.id)
    if (state === 'done') continue

    let prereqs = []
    let prereqMode = 'none'
    if (node.kind === 'card') {
      prereqs = CONCEPT_PREREQS[node.id] || []
      prereqMode = 'any'
    } else if (node.kind === 'case') {
      prereqs = Array.isArray(node.relatedCards) ? node.relatedCards : []
      prereqMode = 'any'
    } else {
      prereqs = graph.edges.filter((e) => e.kind === 'explorer' && e.to === node.id).map((e) => e.from)
      prereqMode = 'any'
    }

    const metPrereqs = prereqs.filter((id) => doneIds.has(id))
    const unlocked = state === 'in-progress' || prereqs.length === 0 || prereqMode === 'none' || metPrereqs.length > 0
    if (!unlocked) continue

    let score = COLUMN_BASE_SCORE[node.colIndex] ?? 10
    const reasons = []

    if (state === 'in-progress') {
      score += 40
      if (node.kind === 'case') {
        const cp = node.progressData || {}
        reasons.push('案例已进行到第 ' + (cp.stepNumber || 1) + ' 步，继续完成并写出结论')
        if (cp.pendingReview) {
          score += 6
          reasons.push('有上游修改待复核')
        }
      } else {
        reasons.push('探索工坊已保存数据，补充观察与判断记录')
      }
    }

    if (metPrereqs.length > 0) {
      score += 12 * metPrereqs.length
      reasons.push('前置「' + metPrereqs.map((id) => titleOf(graph, id)).join('」「') + '」已有学习记录')
    } else if (prereqs.length === 0 && node.kind === 'card') {
      const starterIdx = STARTER_ORDER.indexOf(node.id)
      score += touchedCount === 0 ? 20 - Math.max(0, starterIdx) * 3 : 6
      reasons.push(touchedCount === 0 ? '基础起点，无需前置' : '基础主题，可随时开始')
    }

    // 后续可解锁的节点越多，价值越高
    const unlocks = nodes.filter((other) => {
      if (other.id === node.id || stateOf.get(other.id) === 'done') return false
      if (other.kind === 'card') return (CONCEPT_PREREQS[other.id] || []).includes(node.id)
      if (node.kind !== 'card') return false
      if (other.kind === 'case') return (other.relatedCards || []).includes(node.id)
      return graph.edges.some((e) => e.kind === 'explorer' && e.from === node.id && e.to === other.id)
    })
    if (unlocks.length > 0 && node.kind === 'card') {
      score += Math.min(unlocks.length, 4) * 3
      reasons.push('完成后可衔接 ' + unlocks.length + ' 个后续节点')
    }

    if (node.kind === 'case' && state !== 'in-progress') {
      score += 4
      reasons.push('可把相关知识卡用于真实情境')
    }

    candidates.push({
      id: node.id,
      title: node.title,
      kind: node.kind,
      href: node.href,
      state,
      score,
      reasons,
      fromIds: state === 'in-progress' ? [] : metPrereqs,
      order: orderIndex.get(node.id) ?? 0,
    })
  }

  candidates.sort((a, b) => b.score - a.score || a.order - b.order || a.id.localeCompare(b.id))

  // 多样性：同一类型最多 2 个，避免推荐全部集中在案例或知识卡
  const picked = []
  const kindCount = {}
  for (const c of candidates) {
    if (picked.length >= limit) break
    if ((kindCount[c.kind] || 0) >= 2 && candidates.length > limit) continue
    picked.push(c)
    kindCount[c.kind] = (kindCount[c.kind] || 0) + 1
  }
  for (const c of candidates) {
    if (picked.length >= limit) break
    if (!picked.includes(c)) picked.push(c)
  }

  const recommendedIds = picked.map((c) => c.id)
  const recSet = new Set(recommendedIds)
  const pathEdges = []
  const edgeSeen = new Set()
  for (const c of picked) {
    for (const fromId of c.fromIds) {
      const edge = graph.edges.find((e) => e.from === fromId && e.to === c.id)
      if (!edge || edgeSeen.has(edge.id)) continue
      edgeSeen.add(edge.id)
      pathEdges.push(edge)
    }
  }
  // 进行中的案例：从它关联且已有记录的知识卡引出方向边
  for (const c of picked) {
    if (c.state !== 'in-progress' || c.kind !== 'case') continue
    const related = graph.nodeMap[c.id]?.relatedCards || []
    for (const fromId of related) {
      if (!doneIds.has(fromId)) continue
      const edge = graph.edges.find((e) => e.from === fromId && e.to === c.id)
      if (!edge || edgeSeen.has(edge.id)) continue
      edgeSeen.add(edge.id)
      pathEdges.push(edge)
    }
  }

  const allDone = nodes.length > 0 && doneIds.size === nodes.length
  return {
    recommendations: picked.map((c, i) => ({ ...c, rank: i + 1 })),
    recommendedIds,
    recommendedSet: recSet,
    pathEdges,
    pathEdgeIds: new Set(pathEdges.map((e) => e.id)),
    sourceIds: [...new Set(pathEdges.map((e) => e.from))],
    completedCount: doneIds.size,
    inProgressCount: inProgressIds.size,
    totalCount: nodes.length,
    allDone,
    isFreshStart: touchedCount === 0,
  }
}
