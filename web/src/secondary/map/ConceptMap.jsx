import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { saveSecondaryFavorites } from '../storage.js'
import {
  EXPLORER_NODE_ID,
  MAP_FILTERS,
  buildConceptGraph,
  filterGraphNodes,
  readSecondaryProgress,
} from './mapData.js'
import { recommendNextPath } from './nextPath.js'
import './map.css'

function truncateTitle(text, maxChars = 12) {
  if (!text || text.length <= maxChars) return text
  return text.slice(0, maxChars - 1) + '…'
}

function nodePrimaryStatus(node) {
  if (!node.statusBadges || node.statusBadges.length === 0) return ''
  if (node.kind === 'case') {
    const stepBadge = node.statusBadges.find((b) => b.kind === 'step')
    const revBadge = node.statusBadges.find((b) => b.kind === 'rev')
    if (stepBadge && revBadge) return stepBadge.label + ' · ' + revBadge.label
    return stepBadge ? stepBadge.label : node.statusBadges[0].label
  }
  return node.statusBadges.map((b) => b.label).join(' · ')
}

function nodeKindTag(node) {
  if (node.kind === 'case') return node.levelLabel + ' · 课堂案例'
  if (node.kind === 'explorer') return '自由探索工坊'
  return node.levelLabel + ' · ' + node.topic
}

export default function ConceptMap() {
  const [progress, setProgress] = useState(() => readSecondaryProgress())
  const [filterId, setFilterId] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [hoveredId, setHoveredId] = useState(null)
  const [nextPathOn, setNextPathOn] = useState(false)

  const refreshProgress = useCallback(() => {
    setProgress(readSecondaryProgress())
  }, [])

  useEffect(() => {
    addEventListener('storage', refreshProgress)
    addEventListener('focus', refreshProgress)
    return () => {
      removeEventListener('storage', refreshProgress)
      removeEventListener('focus', refreshProgress)
    }
  }, [refreshProgress])

  const graph = useMemo(() => buildConceptGraph({ progress }), [progress])
  const { visibleNodeIds, visibleNodes, visibleEdges } = useMemo(
    () => filterGraphNodes(graph, filterId),
    [graph, filterId]
  )

  // 当前交互焦点：悬停优先于选中，仅对当前可见节点生效
  const activeId = useMemo(() => {
    if (hoveredId && visibleNodeIds.has(hoveredId)) return hoveredId
    if (selectedId && visibleNodeIds.has(selectedId)) return selectedId
    return null
  }, [hoveredId, selectedId, visibleNodeIds])

  const neighborSet = useMemo(() => {
    if (!activeId) return null
    const set = new Set([activeId])
    for (const nId of graph.adjacency[activeId] || []) {
      if (visibleNodeIds.has(nId)) set.add(nId)
    }
    return set
  }, [activeId, graph.adjacency, visibleNodeIds])

  const selectedNode = selectedId && visibleNodeIds.has(selectedId) ? graph.nodeMap[selectedId] : null

  const selectedNeighbors = useMemo(() => {
    if (!selectedNode) return { cards: [], cases: [], explorer: null }
    const ids = graph.adjacency[selectedNode.id] || []
    const cards = []
    const cases = []
    let explorer = null
    for (const id of ids) {
      const n = graph.nodeMap[id]
      if (!n) continue
      if (n.kind === 'card') cards.push(n)
      else if (n.kind === 'case') cases.push(n)
      else if (n.kind === 'explorer') explorer = n
    }
    return { cards, cases, explorer }
  }, [selectedNode, graph.adjacency, graph.nodeMap])

  const quickEntries = useMemo(() => {
    const active = graph.nodes.filter((n) => n.hasProgress)
    if (active.length > 0) return active.slice(0, 5)
    const fallbackIds = ['purchase-variables', 'purchase-graph', 'case:junior-purchase', EXPLORER_NODE_ID]
    return fallbackIds.map((id) => graph.nodeMap[id]).filter(Boolean)
  }, [graph.nodes, graph.nodeMap])

  function handleSelectNode(nodeId) {
    if (!visibleNodeIds.has(nodeId)) {
      setFilterId('all')
    }
    setSelectedId(nodeId)
  }

  function handleNodeKeyDown(event, nodeId) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      handleSelectNode(nodeId)
    } else if (event.key === 'Escape') {
      setSelectedId(null)
    }
  }

  function handleToggleFavorite(cardId) {
    const current = progress.favorites || []
    const next = current.includes(cardId) ? current.filter((id) => id !== cardId) : [...current, cardId]
    saveSecondaryFavorites(next)
    refreshProgress()
  }

  const nextPath = useMemo(() => recommendNextPath(graph), [graph])
  const nextVisibleIds = useMemo(
    () => new Set(nextPath.recommendedIds.filter((id) => visibleNodeIds.has(id))),
    [nextPath, visibleNodeIds]
  )
  const nextRank = useMemo(() => new Map(nextPath.recommendations.map((c) => [c.id, c.rank])), [nextPath])

  const { summary } = graph

  return (
    <section className="scm-page" aria-labelledby="scm-title">
      <header className="scm-header">
        <div className="scm-title-group">
          <p className="scm-eyebrow">中学建模学习导航 · 概念网络与本机进度</p>
          <h1 id="scm-title">中学建模知识图谱与学习进度地图</h1>
          <p className="scm-subtitle">
            从描述数量与抽样出发，经由关系变化与权衡误差，连接到课堂案例与小数据探索工坊。悬停或点击任意节点，查看它的关联路径与当前本机学习进度。
          </p>
        </div>
      </header>

      <div className="scm-stats" aria-label="本机学习进度概览">
        <div className="scm-stat-card" data-stat="cards">
          <span className="scm-stat-label">知识卡收藏与浏览</span>
          <strong className="scm-stat-value">
            {summary.viewedOrFavoritedCardsCount}
            <small>/ {summary.totalCards} 张</small>
          </strong>
          <span className="scm-stat-note">
            已收藏 {summary.favoritedCardsCount} 张{summary.lastViewedCardId ? ' · 有上次阅读记录' : ''}
          </span>
        </div>

        <div className="scm-stat-card" data-stat="cases">
          <span className="scm-stat-label">进行中的课堂案例</span>
          <strong className="scm-stat-value">
            {summary.inProgressCasesCount}
            <small>/ {summary.totalCases} 个</small>
          </strong>
          <span className="scm-stat-note">
            {summary.completedConclusionCasesCount > 0
              ? '其中 ' + summary.completedConclusionCasesCount + ' 个已写课堂结论'
              : '进入案例填写后自动同步'}
          </span>
        </div>

        <div className="scm-stat-card" data-stat="revisions">
          <span className="scm-stat-label">已保存案例修订</span>
          <strong className="scm-stat-value">
            {summary.totalRevisionsCount}
            <small>条</small>
          </strong>
          <span className="scm-stat-note">在案例第 4、5 步可保存并对照不同版本</span>
        </div>

        <div className="scm-stat-card" data-stat="explorer">
          <span className="scm-stat-label">小数据探索工坊</span>
          <strong className="scm-stat-value">
            {progress.explorer.started ? progress.explorer.rowCount + ' 组数据' : '待探索'}
          </strong>
          <span className="scm-stat-note">
            {progress.explorer.started
              ? progress.explorer.datasetTitle + ' · ' + progress.explorer.activeModelCount + ' 条模型线'
              : '支持粘贴数据并同屏对照 4 类模型'}
          </span>
        </div>
      </div>

      <div className="scm-toolbar">
        <div className="scm-filters" role="group" aria-label="按学段或进度筛选图谱">
          {MAP_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="scm-filter-pill"
              data-filter={f.id}
              aria-pressed={filterId === f.id}
              onClick={() => setFilterId(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="scm-legend" aria-label="图谱节点图例">
          <span className="scm-legend-item"><i className="scm-legend-dot is-junior" />初中知识卡</span>
          <span className="scm-legend-item"><i className="scm-legend-dot is-senior" />高中知识卡</span>
          <span className="scm-legend-item"><i className="scm-legend-dot is-case" />课堂案例</span>
          <span className="scm-legend-item"><i className="scm-legend-dot is-explorer" />小数据探索工坊</span>
        </div>

        <button
          type="button"
          className={'scm-next-toggle' + (nextPathOn ? ' is-on' : '')}
          data-testid="scm-next-toggle"
          aria-pressed={nextPathOn}
          onClick={() => setNextPathOn((v) => !v)}
        >
          <span className="scm-next-toggle-dot" aria-hidden="true" />
          高亮推荐下一步路径
        </button>
      </div>

      {nextPathOn && (
        <div className="scm-next-strip" role="region" aria-label="建议接下来探索" data-testid="scm-next-strip">
          <div className="scm-next-strip-head">
            <strong>{nextPath.allDone ? '图谱中的节点都已有学习记录' : '建议接下来探索：'}</strong>
            <small>
              依据本机记录：已完成 {nextPath.completedCount} / {nextPath.totalCount} 个节点
              {nextPath.inProgressCount > 0 ? '，进行中 ' + nextPath.inProgressCount + ' 个' : ''}
              {nextPath.isFreshStart ? '。尚无记录，从基础起点开始' : ''}
            </small>
          </div>
          {nextPath.recommendations.length > 0 ? (
            <ol className="scm-next-list">
              {nextPath.recommendations.map((rec) => (
                <li key={rec.id} className="scm-next-item" data-next-id={rec.id} data-next-rank={rec.rank}>
                  <span className="scm-next-rank" aria-hidden="true">{rec.rank}</span>
                  <div className="scm-next-copy">
                    <button type="button" className="scm-next-title" onClick={() => handleSelectNode(rec.id)}>
                      {rec.title}
                    </button>
                    <small>{rec.reasons.join('；')}</small>
                  </div>
                  <a className="scm-next-go" href={rec.href} data-testid={'scm-next-go-' + rec.id}>
                    {rec.state === 'in-progress' ? '继续 →' : '前往 →'}
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <p className="scm-next-empty">可以回到已完成的案例补充修订记录，或在探索工坊继续对照模型。</p>
          )}
        </div>
      )}

      {filterId === 'progress' && visibleNodes.length === 0 && (
        <div className="scm-empty-banner" role="status">
          <p>当前本机还没有收藏的知识卡、课堂案例草稿或探索工坊记录。切回「全部」即可浏览完整图谱并开始学习。</p>
          <button type="button" className="scm-action-secondary" onClick={() => setFilterId('all')}>
            显示全部节点
          </button>
        </div>
      )}

      <div className="scm-workspace">
        <div className="scm-canvas-card">
          <svg
            className="scm-svg"
            viewBox={'0 0 ' + graph.width + ' ' + graph.height}
            role="img"
            aria-label="中学建模知识图谱与课堂案例关联网络"
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelectedId(null)
            }}
          >
            {/* 四列学习阶段背景与列标题 */}
            <g className="scm-columns" aria-hidden="true">
              {graph.columns.map((col) => (
                <g key={col.id}>
                  <rect
                    className="scm-col-bg"
                    x={col.x - 9}
                    y={12}
                    width={204}
                    height={graph.height - 24}
                    rx={12}
                  />
                  <text className="scm-col-code" x={col.x} y={32}>{col.code}</text>
                  <text className="scm-col-title" x={col.x + 22} y={32}>{col.title}</text>
                  <text className="scm-col-subtitle" x={col.x} y={50}>{col.subtitle}</text>
                </g>
              ))}
            </g>

            <defs>
              <marker id="scm-next-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" className="scm-next-arrow-head" />
              </marker>
            </defs>

            {/* 贝塞尔曲线连接 */}
            <g className="scm-edges">
              {visibleEdges.map((edge) => {
                const isConnected = activeId ? edge.from === activeId || edge.to === activeId : false
                const isNextEdge =
                  nextPathOn && nextPath.pathEdgeIds.has(edge.id) && visibleNodeIds.has(edge.from) && visibleNodeIds.has(edge.to)
                const isDimmed = (Boolean(activeId) && !isConnected) || (nextPathOn && !activeId && !isNextEdge)
                const cls =
                  'scm-edge is-' +
                  edge.kind +
                  (isConnected ? ' is-highlighted' : '') +
                  (isDimmed ? ' is-dimmed' : '') +
                  (isNextEdge ? ' is-next-path' : '')
                return (
                  <path
                    key={edge.id}
                    className={cls}
                    d={edge.path}
                    data-edge-kind={edge.kind}
                    markerEnd={isNextEdge ? 'url(#scm-next-arrow)' : undefined}
                  />
                )
              })}
            </g>

            {/* 可交互节点 */}
            <g className="scm-nodes">
              {visibleNodes.map((node) => {
                const isSelected = selectedId === node.id
                const isNeighbor = Boolean(neighborSet && neighborSet.has(node.id) && node.id !== activeId)
                const isNext = nextPathOn && nextVisibleIds.has(node.id)
                const isNextSource = nextPathOn && !isNext && nextPath.sourceIds.includes(node.id)
                const isDimmed =
                  Boolean(neighborSet && !neighborSet.has(node.id)) || (nextPathOn && !activeId && !isNext && !isNextSource)
                const statusLine = nodePrimaryStatus(node)
                const kindClass = node.kind === 'card' ? 'is-' + node.level : 'is-' + node.kind
                const cls =
                  'scm-node ' +
                  kindClass +
                  (node.hasProgress ? ' has-progress' : '') +
                  (isSelected ? ' is-selected' : '') +
                  (isNeighbor ? ' is-neighbor' : '') +
                  (isDimmed ? ' is-dimmed' : '') +
                  (isNext ? ' is-next' : '') +
                  (isNextSource ? ' is-next-source' : '')

                return (
                  <g
                    key={node.id}
                    className={cls}
                    transform={'translate(' + node.x + ', ' + node.y + ')'}
                    role="button"
                    tabIndex={0}
                    data-node-id={node.id}
                    data-node-kind={node.kind}
                    aria-pressed={isSelected}
                    aria-label={nodeKindTag(node) + '：' + node.title + (statusLine ? '（' + statusLine + '）' : '')}
                    onClick={(event) => {
                      event.stopPropagation()
                      handleSelectNode(node.id)
                    }}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
                    onFocus={() => setHoveredId(node.id)}
                    onBlur={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
                    onKeyDown={(event) => handleNodeKeyDown(event, node.id)}
                  >
                    <title>{node.title + ' — ' + node.summary}</title>
                    {isNext && (
                      <rect
                        className="scm-node-next-halo"
                        x={-6}
                        y={-6}
                        width={node.width + 12}
                        height={node.height + 12}
                        rx={15}
                        aria-hidden="true"
                      />
                    )}
                    <rect className="scm-node-rect" x={0} y={0} width={node.width} height={node.height} rx={11} />
                    {isNext && (
                      <g className="scm-node-next-badge" aria-hidden="true">
                        <circle cx={node.width - 2} cy={-2} r={11} />
                        <text x={node.width - 2} y={2} textAnchor="middle">{nextRank.get(node.id)}</text>
                      </g>
                    )}
                    <rect className="scm-node-accent" x={0} y={10} width={4} height={node.height - 20} rx={2} />
                    <text className="scm-node-meta" x={14} y={22}>
                      {nodeKindTag(node)}
                    </text>
                    {node.hasProgress && (
                      <circle className="scm-node-progress-dot" cx={node.width - 14} cy={18} r={4} />
                    )}
                    <text className="scm-node-title" x={14} y={44}>
                      {truncateTitle(node.title, 11)}
                    </text>
                    <text className="scm-node-status" x={14} y={63}>
                      {statusLine ? truncateTitle(statusLine, 18) : node.kind === 'case' ? '点击查看关联知识卡' : ''}
                    </text>
                  </g>
                )
              })}
            </g>
          </svg>
        </div>

        <aside className="scm-detail" aria-label="节点详情面板">
          {selectedNode ? (
            <>
              <div className="scm-detail-header">
                <span className="scm-detail-kicker">{nodeKindTag(selectedNode)}</span>
                <h2 id="scm-detail-title">{selectedNode.title}</h2>
              </div>

              <div className="scm-badges" aria-label="学习状态">
                {selectedNode.statusBadges.length > 0 ? (
                  selectedNode.statusBadges.map((b, idx) => (
                    <span key={idx} className={'scm-badge is-' + b.kind}>{b.label}</span>
                  ))
                ) : (
                  <span className="scm-badge is-muted">尚未开始</span>
                )}
              </div>

              <p className="scm-detail-summary">{selectedNode.summary}</p>
              {selectedNode.extraHint && <p className="scm-detail-hint">{selectedNode.extraHint}</p>}

              {selectedNeighbors.cards.length > 0 && (
                <div className="scm-section-block">
                  <h3>{selectedNode.kind === 'case' ? '关联知识卡' : '关联与前置概念'}</h3>
                  <div className="scm-neighbor-list">
                    {selectedNeighbors.cards.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="scm-neighbor-chip"
                        onClick={() => handleSelectNode(n.id)}
                      >
                        {n.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedNeighbors.cases.length > 0 && (
                <div className="scm-section-block">
                  <h3>可实战的课堂案例</h3>
                  <div className="scm-neighbor-list">
                    {selectedNeighbors.cases.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="scm-neighbor-chip"
                        onClick={() => handleSelectNode(n.id)}
                      >
                        {n.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedNeighbors.explorer && (
                <div className="scm-section-block">
                  <h3>延伸自由探索</h3>
                  <div className="scm-neighbor-list">
                    <button
                      type="button"
                      className="scm-neighbor-chip"
                      onClick={() => handleSelectNode(selectedNeighbors.explorer.id)}
                    >
                      {selectedNeighbors.explorer.title}
                    </button>
                  </div>
                </div>
              )}

              <div className="scm-actions">
                <a className="scm-action-primary" href={selectedNode.href}>
                  {selectedNode.kind === 'card'
                    ? '打开知识卡 →'
                    : selectedNode.kind === 'case'
                      ? selectedNode.progressData.started
                        ? '继续案例（第 ' + selectedNode.progressData.stepNumber + ' 步）→'
                        : '进入课堂案例 →'
                      : '打开小数据探索工坊 →'}
                </a>

                {selectedNode.kind === 'card' && (
                  <button
                    type="button"
                    className="scm-action-secondary"
                    aria-pressed={Boolean(selectedNode.progressData.isFavorite)}
                    onClick={() => handleToggleFavorite(selectedNode.id)}
                  >
                    {selectedNode.progressData.isFavorite ? '取消收藏卡片' : '收藏这张知识卡'}
                  </button>
                )}

                {selectedNode.secondaryHref && (
                  <a className="scm-action-secondary" href={selectedNode.secondaryHref}>
                    {selectedNode.secondaryLabel || '查看配套教案'}
                  </a>
                )}

                <button type="button" className="scm-action-secondary" onClick={() => setSelectedId(null)}>
                  返回图谱导览
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="scm-detail-header">
                <span className="scm-detail-kicker">图谱导览</span>
                <h2 id="scm-detail-title">点击任意节点查看详情</h2>
              </div>
              <p className="scm-detail-summary">
                图谱按「描述数量与抽样 → 关系与变化 → 权衡、误差与周期 → 课堂案例实战」四列组织。鼠标悬停或键盘聚焦可高亮直接关联路径。
              </p>
              <div className="scm-section-block">
                <h3>{summary.activeNodesCount > 0 ? '继续最近进度与收藏' : '推荐起步节点'}</h3>
                <div className="scm-quick-list">
                  {quickEntries.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      className="scm-quick-item"
                      onClick={() => handleSelectNode(node.id)}
                    >
                      <span>{node.title}</span>
                      <small>{nodePrimaryStatus(node) || node.levelLabel}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="scm-actions">
                <a className="scm-action-primary" href="#/secondary">浏览全部知识卡 →</a>
                <a className="scm-action-secondary" href="#/secondary/cases">进入课堂案例列表</a>
                <a className="scm-action-secondary scm-action-labs" href="#/secondary/labs">进入原理微实验室</a>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
