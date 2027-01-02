import React, { useId, useMemo } from 'react'
import { niceTicks } from '../charts/scale.js'
import { MODEL_FAMILIES, evaluateModel, formatNumber } from './explorerMath.js'

export const CHART_W = 680
export const CHART_H = 370
export const CHART_PAD = { left: 60, right: 26, top: 26, bottom: 48 }
export const CHART_PLOT_W = CHART_W - CHART_PAD.left - CHART_PAD.right
export const CHART_PLOT_H = CHART_H - CHART_PAD.top - CHART_PAD.bottom

function arrayMin(values) {
  let result = Infinity
  for (const v of values) result = Math.min(result, v)
  return result
}

function arrayMax(values) {
  let result = -Infinity
  for (const v of values) result = Math.max(result, v)
  return result
}

export function computeSharedXLayout(rows, queryInfo) {
  const xs = (rows || []).map((r) => r.x).filter(Number.isFinite)
  const obsMinX = xs.length ? arrayMin(xs) : 0
  const obsMaxX = xs.length ? arrayMax(xs) : 10
  let rawMinX = obsMinX
  let rawMaxX = obsMaxX
  if (queryInfo?.x != null && Number.isFinite(queryInfo.x)) {
    rawMinX = Math.min(rawMinX, queryInfo.x)
    rawMaxX = Math.max(rawMaxX, queryInfo.x)
  }
  const xPad = Math.max((rawMaxX - rawMinX) * 0.08, 0.5)
  const xLo = rawMinX >= 0 ? Math.max(0, rawMinX - xPad) : rawMinX - xPad
  const xTicksInfo = niceTicks(xLo, rawMaxX + xPad, 6)
  const xDomain = xTicksInfo.domain
  const sx = (x) => CHART_PAD.left + ((x - xDomain[0]) / Math.max(xDomain[1] - xDomain[0], 1e-9)) * CHART_PLOT_W
  return {
    obsMinX,
    obsMaxX,
    xDomain,
    xTicks: xTicksInfo.ticks,
    sx,
  }
}

function buildCurvePath(familyId, params, xDomain, sx, sy, yDomain) {
  const [x0, x1] = xDomain
  const [yMin, yMax] = yDomain
  const ySpan = Math.max(yMax - yMin, 1)
  const clipLo = yMin - ySpan * 4
  const clipHi = yMax + ySpan * 4
  const samples = 180
  const segments = []
  let current = []

  for (let i = 0; i <= samples; i++) {
    const x = x0 + ((x1 - x0) * i) / samples
    const y = evaluateModel(familyId, params, x)
    if (y === null || !Number.isFinite(y) || y < clipLo || y > clipHi) {
      if (current.length > 1) segments.push(current)
      current = []
      continue
    }
    const px = sx(x)
    const py = sy(y)
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
      if (current.length > 1) segments.push(current)
      current = []
      continue
    }
    current.push(`${px.toFixed(2)},${py.toFixed(2)}`)
  }
  if (current.length > 1) segments.push(current)
  return segments.map((pts) => 'M ' + pts.join(' L ')).join(' ')
}

export default function ExplorerChart({
  rows,
  xLabel,
  yLabel,
  activeModels,
  primaryModelId,
  compareModelId,
  modelParams,
  queryInfo,
  holdoutSplit,
  xLayout: externalXLayout,
  svgRef,
}) {
  const clipId = useId().replace(/:/g, '')

  const layout = useMemo(() => {
    const sharedX = externalXLayout || computeSharedXLayout(rows, queryInfo)
    const ys = rows.map((r) => r.y).filter(Number.isFinite)
    const obsMinY = ys.length ? arrayMin(ys) : 0
    const obsMaxY = ys.length ? arrayMax(ys) : 10

    // Y 轴以观测数据为主，适度纳入查询点预测值，防止指数爆炸把散点压扁
    let rawMinY = obsMinY
    let rawMaxY = obsMaxY
    const obsYSpan = Math.max(obsMaxY - obsMinY, 1)
    const reasonableLo = obsMinY - obsYSpan * 1.5
    const reasonableHi = obsMaxY + obsYSpan * 1.5
    if (queryInfo?.x != null) {
      for (const mId of activeModels) {
        const val = queryInfo.predictions?.[mId]
        if (Number.isFinite(val) && val >= reasonableLo && val <= reasonableHi) {
          rawMinY = Math.min(rawMinY, val)
          rawMaxY = Math.max(rawMaxY, val)
        }
      }
    }
    const yPad = Math.max((rawMaxY - rawMinY) * 0.12, 0.5)
    const yTicksInfo = niceTicks(rawMinY - yPad, rawMaxY + yPad, 5)
    const yDomain = yTicksInfo.domain

    const sy = (y) => CHART_PAD.top + CHART_PLOT_H - ((y - yDomain[0]) / Math.max(yDomain[1] - yDomain[0], 1e-9)) * CHART_PLOT_H

    const curves = activeModels.map((id) => {
      const fam = MODEL_FAMILIES.find((m) => m.id === id)
      const isPrimary = id === primaryModelId
      const isCompare = id === compareModelId && id !== primaryModelId
      return {
        id,
        fam,
        isPrimary,
        isCompare,
        roleClass: isPrimary ? 'sde-role-primary' : isCompare ? 'sde-role-compare' : '',
        dash: isPrimary ? undefined : isCompare ? '8 5' : fam?.dash || undefined,
        d: buildCurvePath(id, modelParams[id], sharedX.xDomain, sharedX.sx, sy, yDomain),
      }
    })

    return {
      ...sharedX,
      yDomain,
      yTicks: yTicksInfo.ticks,
      sy,
      curves,
    }
  }, [rows, activeModels, primaryModelId, compareModelId, modelParams, queryInfo, externalXLayout])

  const { obsMinX, obsMaxX, xDomain, xTicks, yTicks, sx, sy, curves } = layout
  const showExtrap = Boolean(queryInfo?.isExtrapolation && rows.length > 0)
  const leftZoneW = showExtrap ? Math.max(0, sx(obsMinX) - CHART_PAD.left) : 0
  const rightZoneX = showExtrap ? Math.min(CHART_PAD.left + CHART_PLOT_W, sx(obsMaxX)) : CHART_PAD.left + CHART_PLOT_W
  const rightZoneW = showExtrap ? Math.max(0, CHART_PAD.left + CHART_PLOT_W - rightZoneX) : 0

  // 留作外推检验区阴影带（当采用末端分割且 holdoutCount > 0 时）
  const showHoldoutZone = Boolean(
    holdoutSplit?.isTailSplit &&
    holdoutSplit?.holdoutCount > 0 &&
    Number.isFinite(holdoutSplit?.splitX)
  )
  const splitPx = showHoldoutZone
    ? Math.max(CHART_PAD.left, Math.min(CHART_PAD.left + CHART_PLOT_W, sx(holdoutSplit.splitX)))
    : null
  const holdoutZoneRight = showHoldoutZone
    ? Math.min(CHART_PAD.left + CHART_PLOT_W, showExtrap ? rightZoneX : CHART_PAD.left + CHART_PLOT_W)
    : null
  const holdoutZoneW = showHoldoutZone && holdoutZoneRight > splitPx ? holdoutZoneRight - splitPx : 0

  const piecewiseActive = activeModels.includes('piecewise') && Number.isFinite(Number(modelParams?.piecewise?.x0))
  const piecewiseX0 = piecewiseActive ? Number(modelParams.piecewise.x0) : null

  return (
    <div className="sde-chart-wrap">
      <svg
        ref={svgRef}
        className="sde-chart-svg"
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label={`${xLabel} 与 ${yLabel} 散点与多模型对照图`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={CHART_PAD.left} y={CHART_PAD.top} width={CHART_PLOT_W} height={CHART_PLOT_H} />
          </clipPath>
        </defs>

        {/* 绘图底板 */}
        <rect x={CHART_PAD.left} y={CHART_PAD.top} width={CHART_PLOT_W} height={CHART_PLOT_H} className="sde-plot-bg" />

        {/* 留作外推检验区阴影带（调参区 / 留作外推检验区分割） */}
        {showHoldoutZone && holdoutZoneW > 2 && (
          <g className="sde-holdout-zone" data-testid="holdout-extrap-zone">
            <rect x={splitPx} y={CHART_PAD.top} width={holdoutZoneW} height={CHART_PLOT_H} />
            <line
              x1={splitPx}
              y1={CHART_PAD.top}
              x2={splitPx}
              y2={CHART_PAD.top + CHART_PLOT_H}
              className="sde-split-guide"
            />
            <text
              x={splitPx + 6}
              y={CHART_PAD.top + 16}
              className="sde-split-label"
            >
              {`检验区(${holdoutSplit.holdoutCount}点)`}
            </text>
          </g>
        )}

        {/* 外推阴影区域（当查询点超出观测范围 [xMin, xMax] 时显示） */}
        {showExtrap && leftZoneW > 1 && (
          <g className="sde-extrap-zone">
            <rect x={CHART_PAD.left} y={CHART_PAD.top} width={leftZoneW} height={CHART_PLOT_H} />
            <text x={CHART_PAD.left + 8} y={CHART_PAD.top + 16} className="sde-extrap-label">外推区间</text>
          </g>
        )}
        {showExtrap && rightZoneW > 1 && (
          <g className="sde-extrap-zone">
            <rect x={rightZoneX} y={CHART_PAD.top} width={rightZoneW} height={CHART_PLOT_H} />
            <text x={Math.min(rightZoneX + 8, CHART_PAD.left + CHART_PLOT_W - 56)} y={CHART_PAD.top + 16} className="sde-extrap-label">外推区间</text>
          </g>
        )}

        {/* 网格线与刻度 */}
        {yTicks.map((tick) => {
          const y = sy(tick)
          return (
            <g key={'y-' + tick}>
              <line x1={CHART_PAD.left} y1={y} x2={CHART_PAD.left + CHART_PLOT_W} y2={y} className="sde-grid" />
              <text x={CHART_PAD.left - 8} y={y + 4} textAnchor="end" className="sde-tick">{formatNumber(tick, 2)}</text>
            </g>
          )
        })}
        {xTicks.map((tick) => {
          const x = sx(tick)
          return (
            <g key={'x-' + tick}>
              <line x1={x} y1={CHART_PAD.top} x2={x} y2={CHART_PAD.top + CHART_PLOT_H} className="sde-grid" />
              <text x={x} y={CHART_PAD.top + CHART_PLOT_H + 18} textAnchor="middle" className="sde-tick">{formatNumber(tick, 2)}</text>
            </g>
          )
        })}

        {/* 坐标轴 */}
        <line x1={CHART_PAD.left} y1={CHART_PAD.top + CHART_PLOT_H} x2={CHART_PAD.left + CHART_PLOT_W} y2={CHART_PAD.top + CHART_PLOT_H} className="sde-axis" />
        <line x1={CHART_PAD.left} y1={CHART_PAD.top} x2={CHART_PAD.left} y2={CHART_PAD.top + CHART_PLOT_H} className="sde-axis" />
        <text x={CHART_PAD.left + CHART_PLOT_W / 2} y={CHART_H - 8} textAnchor="middle" className="sde-axis-label">{xLabel}</text>
        <text
          x={16}
          y={CHART_PAD.top + CHART_PLOT_H / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${CHART_PAD.top + CHART_PLOT_H / 2})`}
          className="sde-axis-label"
        >
          {yLabel}
        </text>

        {/* 裁剪区内的曲线与参考线 */}
        <g clipPath={`url(#${clipId})`}>
          {piecewiseActive && piecewiseX0 >= xDomain[0] && piecewiseX0 <= xDomain[1] && (
            <line
              x1={sx(piecewiseX0)}
              y1={CHART_PAD.top}
              x2={sx(piecewiseX0)}
              y2={CHART_PAD.top + CHART_PLOT_H}
              className="sde-turn-guide"
            />
          )}

          {queryInfo?.x != null && (
            <line
              x1={sx(queryInfo.x)}
              y1={CHART_PAD.top}
              x2={sx(queryInfo.x)}
              y2={CHART_PAD.top + CHART_PLOT_H}
              className={`sde-query-guide ${queryInfo.isExtrapolation ? 'is-extrap' : ''}`}
            />
          )}

          {curves.map(({ id, fam, roleClass, dash, d }) =>
            d ? (
              <path
                key={id}
                d={d}
                fill="none"
                data-model={id}
                className={`sde-curve ${fam.strokeClass} ${roleClass}`.trim()}
                strokeDasharray={dash}
              />
            ) : null
          )}

          {queryInfo?.x != null &&
            activeModels.map((id) => {
              const fam = MODEL_FAMILIES.find((m) => m.id === id)
              const pred = queryInfo.predictions?.[id]
              if (!fam || !Number.isFinite(pred)) return null
              const cx = sx(queryInfo.x)
              const cy = sy(pred)
              if (cy < CHART_PAD.top - 10 || cy > CHART_PAD.top + CHART_PLOT_H + 10) return null
              const roleClass = id === primaryModelId ? 'sde-role-primary' : id === compareModelId ? 'sde-role-compare' : ''
              return (
                <circle key={'q-' + id} cx={cx} cy={cy} r={4.5} className={`sde-query-dot ${fam.strokeClass} ${roleClass}`.trim()}>
                  <title>{`${fam.name} 在 x=${formatNumber(queryInfo.x, 2)} 处预测：${formatNumber(pred, 2)}`}</title>
                </circle>
              )
            })}
        </g>

        {/* 数据散点：调参区为实心圆，留作外推检验点为空心琥珀方框 */}
        {rows.map((row) => {
          const cx = sx(row.x)
          const cy = sy(row.y)
          if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null
          if (row.holdout) {
            return (
              <rect
                key={row.id}
                x={cx - 5}
                y={cy - 5}
                width={10}
                height={10}
                rx={1.5}
                className="sde-point-holdout"
              >
                <title>{`留作检验点 (${formatNumber(row.x, 2)}, ${formatNumber(row.y, 2)})`}</title>
              </rect>
            )
          }
          return (
            <circle key={row.id} cx={cx} cy={cy} r={4.5} className="sde-point-obs">
              <title>{`调参观测点 (${formatNumber(row.x, 2)}, ${formatNumber(row.y, 2)})`}</title>
            </circle>
          )
        })}
      </svg>

      {/* 图例 */}
      <div className="sde-legend" aria-label="图例">
        <span><i className="sde-leg-obs" />调参观测点</span>
        <span><i className="sde-leg-holdout" />留作检验点</span>
        {activeModels.map((id) => {
          const fam = MODEL_FAMILIES.find((m) => m.id === id)
          if (!fam) return null
          const isPrimary = id === primaryModelId
          const isCompare = id === compareModelId && id !== primaryModelId
          const roleClass = isPrimary ? 'sde-role-primary' : isCompare ? 'sde-role-compare' : ''
          const rolePrefix = isPrimary ? '模型 A · ' : isCompare ? '对照 B · ' : ''
          return (
            <span key={id}>
              <i className={`sde-leg-line ${fam.strokeClass} ${roleClass}`.trim()} />
              {rolePrefix + fam.name}
            </span>
          )
        })}
        {showHoldoutZone && <span><i className="sde-leg-holdout-zone" />留作外推检验区</span>}
        {showExtrap && <span><i className="sde-leg-extrap" />外推阴影区（超出观测范围）</span>}
      </div>
    </div>
  )
}
