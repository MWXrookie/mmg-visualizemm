import React, { useMemo, useState } from 'react'
import { formatNumber, linearScale, niceTicks } from '../charts/scale.js'

// 计算不重叠的垂直泳道偏移：横向距离小于 minGapPx 的点自动交错排布
function assignLanes(sortedDots, minGapPx = 28) {
  const laneLastX = []
  const offsets = [0, -24, 24, -46, 46, -64]
  return sortedDots.map((dot) => {
    let lane = 0
    while (lane < laneLastX.length && dot.cx - laneLastX[lane] < minGapPx) {
      lane += 1
    }
    laneLastX[lane] = dot.cx
    const dy = offsets[lane % offsets.length]
    return { ...dot, lane, dy }
  })
}

export default function GroupDistributionChart({
  distribution,
  activeGroupId,
  onSelectGroup,
  onSpotlightGroup,
}) {
  const [hoveredId, setHoveredId] = useState(null)

  const W = 920
  const H = 224
  const M = { top: 52, right: 44, bottom: 44, left: 44 }
  const innerW = W - M.left - M.right
  const axisY = M.top + 124
  const centerY = M.top + 66

  const layout = useMemo(() => {
    if (!distribution || distribution.count === 0) return null
    const rawMin = distribution.min
    const rawMax = distribution.max
    const span = rawMax - rawMin
    const pad = span > 1e-9 ? span * 0.14 : Math.max(Math.abs(rawMin) * 0.25, 1)
    const domainMin = rawMin >= 0 ? Math.max(0, rawMin - pad) : rawMin - pad
    const domainMax = rawMax + pad
    const tickInfo = niceTicks(domainMin, domainMax, 6)
    const xScale = linearScale(tickInfo.domain, [M.left, M.left + innerW])

    const positioned = distribution.points
      .map((pt) => ({ ...pt, cx: xScale(pt.value) }))
      .sort((a, b) => a.cx - b.cx)
    const dots = assignLanes(positioned, 30)

    return {
      ticks: tickInfo.ticks,
      xScale,
      dots,
      minX: xScale(distribution.min),
      maxX: xScale(distribution.max),
      q1X: xScale(distribution.q1),
      q3X: xScale(distribution.q3),
      medianX: xScale(distribution.median),
    }
  }, [distribution, innerW])

  if (!distribution || distribution.count === 0 || !layout) {
    return null
  }

  const focusedId = hoveredId || activeGroupId || null
  const focusedDot = focusedId ? layout.dots.find((d) => d.id === focusedId) : null
  const selectedDot = activeGroupId ? layout.dots.find((d) => d.id === activeGroupId) : null

  // 浮动读数胶囊坐标自动防溢出且避开中位数标签胶囊
  const tipW = 256
  const tipH = 52
  let tipX = 0
  let tipY = 6
  if (focusedDot) {
    const nearMedian = Math.abs(focusedDot.cx - layout.medianX) < 120
    if (nearMedian) {
      const placeRight = focusedDot.cx + 20 + tipW <= W - M.right
      tipX = placeRight ? focusedDot.cx + 20 : Math.max(M.left, focusedDot.cx - tipW - 20)
      tipY = Math.max(M.top - 4, Math.min(axisY - tipH - 6, centerY + focusedDot.dy - tipH / 2))
    } else {
      tipX = Math.max(M.left, Math.min(W - M.right - tipW, focusedDot.cx - tipW / 2))
      const dotY = centerY + focusedDot.dy
      tipY = dotY - tipH - 16 >= M.top - 8 ? dotY - tipH - 16 : Math.min(axisY - tipH - 4, dotY + 18)
    }
  }

  return (
    <section className="sgc-dist-card" aria-labelledby="sgc-dist-title">
      <div className="sgc-dist-head">
        <div>
          <h3 id="sgc-dist-title">全班小组指标分布与中位数对照 · {distribution.label}</h3>
          <p className="sgc-dist-note">{distribution.note}</p>
        </div>
        <div className="sgc-dist-stats" aria-label="全班分布摘要统计">
          <div className="sgc-dist-stat is-median">
            <span>全班中位数</span>
            <strong>{distribution.medianText}</strong>
          </div>
          <div className="sgc-dist-stat">
            <span>区间范围</span>
            <strong>{distribution.minText} – {distribution.maxText}</strong>
          </div>
          <div className="sgc-dist-stat">
            <span>离散跨度</span>
            <strong>{distribution.spreadText}</strong>
          </div>
        </div>
      </div>

      <div className="sgc-svg-wrap">
        <svg
          className="sgc-dist-svg"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${distribution.label} 全班小组分布图，共 ${distribution.count} 组，中位数 ${distribution.medianText}`}
        >
          {/* 垂直辅助网格 */}
          {layout.ticks.map((tick) => {
            const tx = layout.xScale(tick)
            return (
              <g key={'dt-' + tick}>
                <line className="sgc-dist-grid" x1={tx} x2={tx} y1={M.top - 6} y2={axisY} />
                <line className="sgc-axis-line" x1={tx} x2={tx} y1={axisY} y2={axisY + 6} />
                <text className="sgc-axis-text" x={tx} y={axisY + 22} textAnchor="middle">
                  {formatNumber(tick, 2)}
                </text>
              </g>
            )
          })}

          {/* 主水平坐标轴 */}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={axisY} y2={axisY} />
          <text className="sgc-dist-unit" x={M.left + innerW} y={axisY + 38} textAnchor="end">
            {distribution.label}（{distribution.unit}）
          </text>

          {/* 全体范围带（min - max）与四分位核心带（Q1 - Q3） */}
          <rect
            className="sgc-dist-spread-band"
            x={layout.minX}
            y={centerY - 12}
            width={Math.max(4, layout.maxX - layout.minX)}
            height={24}
            rx={12}
          />
          <rect
            className="sgc-dist-iqr-band"
            x={layout.q1X}
            y={centerY - 18}
            width={Math.max(4, layout.q3X - layout.q1X)}
            height={36}
            rx={10}
          />

          {/* 全班中位数垂直参考线与标签胶囊 */}
          <line
            className="sgc-dist-median-line"
            x1={layout.medianX}
            x2={layout.medianX}
            y1={M.top - 10}
            y2={axisY}
          />
          <g transform={`translate(${Math.max(M.left + 68, Math.min(W - M.right - 68, layout.medianX))}, ${M.top - 22})`}>
            <rect className="sgc-dist-median-pill" x={-66} y={-12} width={132} height={22} rx={11} />
            <text className="sgc-dist-median-text" x={0} y={3} textAnchor="middle">
              中位数 {distribution.medianText}
            </text>
          </g>

          {/* 各小组散点（支持悬停/点击双向联动与深色发光） */}
          {layout.dots.map((dot) => {
            const isHighlighted = dot.id === activeGroupId || dot.id === hoveredId
            const cy = centerY + dot.dy
            return (
              <g
                key={dot.id}
                className={'sgc-dist-dot-group' + (isHighlighted ? ' is-active' : '')}
                role="button"
                tabIndex={0}
                aria-label={`${dot.groupName}：${dot.valueText}，与中位数差 ${dot.deltaText}`}
                onMouseEnter={() => setHoveredId(dot.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === dot.id ? null : prev))}
                onClick={() => onSelectGroup(dot.id === activeGroupId ? null : dot.id)}
                onDoubleClick={() => onSpotlightGroup(dot.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectGroup(dot.id === activeGroupId ? null : dot.id)
                  }
                }}
              >
                <line
                  className="sgc-dist-stem"
                  x1={dot.cx}
                  x2={dot.cx}
                  y1={cy}
                  y2={axisY}
                  stroke={dot.style.cssVar}
                />
                {isHighlighted && (
                  <circle
                    className="sgc-dist-dot-halo"
                    cx={dot.cx}
                    cy={cy}
                    r={16}
                    fill={dot.style.cssVar}
                  />
                )}
                <circle
                  className="sgc-dist-dot-hit"
                  cx={dot.cx}
                  cy={cy}
                  r={16}
                  fill="transparent"
                  aria-hidden="true"
                />
                <circle
                  className="sgc-dist-dot"
                  cx={dot.cx}
                  cy={cy}
                  r={isHighlighted ? 9.5 : 8}
                  fill={dot.style.cssVar}
                />
              </g>
            )
          })}

          {/* 悬停/选中浮动读数胶囊（tabular-nums + 防遮挡描边） */}
          {focusedDot && (
            <g className="sgc-dist-tooltip" transform={`translate(${tipX}, ${tipY})`} pointerEvents="none">
              <rect className="sgc-dist-tip-bg" x={0} y={0} width={tipW} height={tipH} rx={10} />
              <circle cx={14} cy={18} r={5} fill={focusedDot.style.cssVar} />
              <text className="sgc-dist-tip-name" x={26} y={22}>
                {focusedDot.groupName.length > 16 ? focusedDot.groupName.slice(0, 15) + '…' : focusedDot.groupName}
              </text>
              <text className="sgc-dist-tip-val" x={14} y={42}>
                读数 {focusedDot.valueText} ｜ 较中位数 {focusedDot.deltaText}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* 交互提示与选中小组快捷聚焦条 */}
      <div className="sgc-dist-foot">
        {selectedDot ? (
          <div className="sgc-dist-selected-bar" role="status">
            <span className="sgc-dist-selected-dot" style={{ background: selectedDot.style.cssVar }} aria-hidden="true" />
            <strong>{selectedDot.groupName}</strong>
            <span className="sgc-dist-selected-val">
              {distribution.label}：{selectedDot.valueText}（较中位数 {selectedDot.deltaText}）
            </span>
            <div className="sgc-dist-selected-actions">
              <button
                type="button"
                className="btn btn-sm sgc-btn-primary"
                onClick={() => onSpotlightGroup(selectedDot.id)}
              >
                投影聚焦此组
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onSelectGroup(null)}
              >
                取消高亮
              </button>
            </div>
          </div>
        ) : (
          <p className="sgc-dist-hint">
            悬停或点击任意圆点可在下方对照表中联动高亮该组；点击「投影聚焦」可全屏放大讲评单组方案。
          </p>
        )}
      </div>
    </section>
  )
}
