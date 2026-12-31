import React, { useId, useMemo } from 'react'
import { niceTicks } from '../charts/scale.js'
import { MODEL_FAMILIES, evaluateModel, formatNumber } from './explorerMath.js'

const W = 680
const H = 370
const PAD = { left: 60, right: 26, top: 26, bottom: 48 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom

function buildCurvePath(familyId, params, xDomain, sx, sy, yDomain) {
  const [x0, x1] = xDomain
  const [yMin, yMax] = yDomain
  const ySpan = Math.max(yMax - yMin, 1)
  const clipLo = yMin - ySpan * 4
  const clipHi = yMax + ySpan * 4
  const samples = 160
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
  modelParams,
  queryInfo,
}) {
  const clipId = useId().replace(/:/g, '')

  const layout = useMemo(() => {
    const xs = rows.map((r) => r.x).filter(Number.isFinite)
    const ys = rows.map((r) => r.y).filter(Number.isFinite)
    const obsMinX = xs.length ? Math.min(...xs) : 0
    const obsMaxX = xs.length ? Math.max(...xs) : 10
    const obsMinY = ys.length ? Math.min(...ys) : 0
    const obsMaxY = ys.length ? Math.max(...ys) : 10

    let rawMinX = obsMinX
    let rawMaxX = obsMaxX
    if (queryInfo?.x !== null && Number.isFinite(queryInfo?.x)) {
      rawMinX = Math.min(rawMinX, queryInfo.x)
      rawMaxX = Math.max(rawMaxX, queryInfo.x)
    }
    const xPad = Math.max((rawMaxX - rawMinX) * 0.08, 0.5)
    const xTicksInfo = niceTicks(rawMinX - xPad, rawMaxX + xPad, 6)
    const xDomain = xTicksInfo.domain

    // Y 轴以观测数据为主，适度纳入查询点预测值，防止指数爆炸把散点压扁
    let rawMinY = obsMinY
    let rawMaxY = obsMaxY
    const obsYSpan = Math.max(obsMaxY - obsMinY, 1)
    const reasonableLo = obsMinY - obsYSpan * 1.5
    const reasonableHi = obsMaxY + obsYSpan * 1.5
    if (queryInfo?.x !== null) {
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

    const sx = (x) => PAD.left + ((x - xDomain[0]) / Math.max(xDomain[1] - xDomain[0], 1e-9)) * PLOT_W
    const sy = (y) => PAD.top + PLOT_H - ((y - yDomain[0]) / Math.max(yDomain[1] - yDomain[0], 1e-9)) * PLOT_H

    const curves = activeModels.map((id) => {
      const fam = MODEL_FAMILIES.find((m) => m.id === id)
      return {
        id,
        fam,
        d: buildCurvePath(id, modelParams[id], xDomain, sx, sy, yDomain),
      }
    })

    return {
      obsMinX,
      obsMaxX,
      xDomain,
      yDomain,
      xTicks: xTicksInfo.ticks,
      yTicks: yTicksInfo.ticks,
      sx,
      sy,
      curves,
    }
  }, [rows, activeModels, modelParams, queryInfo])

  const { obsMinX, obsMaxX, xDomain, xTicks, yTicks, sx, sy, curves } = layout
  const showExtrap = Boolean(queryInfo?.isExtrapolation && rows.length > 0)
  const leftZoneW = showExtrap ? Math.max(0, sx(obsMinX) - PAD.left) : 0
  const rightZoneX = showExtrap ? Math.min(PAD.left + PLOT_W, sx(obsMaxX)) : PAD.left + PLOT_W
  const rightZoneW = showExtrap ? Math.max(0, PAD.left + PLOT_W - rightZoneX) : 0

  const piecewiseActive = activeModels.includes('piecewise') && Number.isFinite(Number(modelParams?.piecewise?.x0))
  const piecewiseX0 = piecewiseActive ? Number(modelParams.piecewise.x0) : null

  return (
    <div className="sde-chart-wrap">
      <svg
        className="sde-chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${xLabel} 与 ${yLabel} 散点与多模型对照图`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} />
          </clipPath>
        </defs>

        {/* 绘图底板 */}
        <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} className="sde-plot-bg" />

        {/* 外推阴影区域（当查询点超出观测范围 [xMin, xMax] 时显示） */}
        {showExtrap && leftZoneW > 1 && (
          <g className="sde-extrap-zone">
            <rect x={PAD.left} y={PAD.top} width={leftZoneW} height={PLOT_H} />
            <text x={PAD.left + 8} y={PAD.top + 16} className="sde-extrap-label">外推区间</text>
          </g>
        )}
        {showExtrap && rightZoneW > 1 && (
          <g className="sde-extrap-zone">
            <rect x={rightZoneX} y={PAD.top} width={rightZoneW} height={PLOT_H} />
            <text x={Math.min(rightZoneX + 8, PAD.left + PLOT_W - 56)} y={PAD.top + 16} className="sde-extrap-label">外推区间</text>
          </g>
        )}

        {/* 网格线与刻度 */}
        {yTicks.map((tick) => {
          const y = sy(tick)
          return (
            <g key={'y-' + tick}>
              <line x1={PAD.left} y1={y} x2={PAD.left + PLOT_W} y2={y} className="sde-grid" />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="sde-tick">{formatNumber(tick, 2)}</text>
            </g>
          )
        })}
        {xTicks.map((tick) => {
          const x = sx(tick)
          return (
            <g key={'x-' + tick}>
              <line x1={x} y1={PAD.top} x2={x} y2={PAD.top + PLOT_H} className="sde-grid" />
              <text x={x} y={PAD.top + PLOT_H + 18} textAnchor="middle" className="sde-tick">{formatNumber(tick, 2)}</text>
            </g>
          )
        })}

        {/* 坐标轴 */}
        <line x1={PAD.left} y1={PAD.top + PLOT_H} x2={PAD.left + PLOT_W} y2={PAD.top + PLOT_H} className="sde-axis" />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + PLOT_H} className="sde-axis" />
        <text x={PAD.left + PLOT_W / 2} y={H - 8} textAnchor="middle" className="sde-axis-label">{xLabel}</text>
        <text
          x={16}
          y={PAD.top + PLOT_H / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
          className="sde-axis-label"
        >
          {yLabel}
        </text>

        {/* 裁剪区内的曲线与参考线 */}
        <g clipPath={`url(#${clipId})`}>
          {/* 分段折线转折点参考线 */}
          {piecewiseActive && piecewiseX0 >= xDomain[0] && piecewiseX0 <= xDomain[1] && (
            <line
              x1={sx(piecewiseX0)}
              y1={PAD.top}
              x2={sx(piecewiseX0)}
              y2={PAD.top + PLOT_H}
              className="sde-turn-guide"
            />
          )}

          {/* 查询点参考线 */}
          {queryInfo?.x !== null && (
            <line
              x1={sx(queryInfo.x)}
              y1={PAD.top}
              x2={sx(queryInfo.x)}
              y2={PAD.top + PLOT_H}
              className={`sde-query-guide ${queryInfo.isExtrapolation ? 'is-extrap' : ''}`}
            />
          )}

          {/* 模型曲线 */}
          {curves.map(({ id, fam, d }) =>
            d ? (
              <path
                key={id}
                d={d}
                fill="none"
                className={`sde-curve ${fam.strokeClass}`}
                strokeDasharray={fam.dash || undefined}
              />
            ) : null
          )}

          {/* 查询点在各曲线上的预测标记 */}
          {queryInfo?.x !== null &&
            activeModels.map((id) => {
              const fam = MODEL_FAMILIES.find((m) => m.id === id)
              const pred = queryInfo.predictions?.[id]
              if (!fam || !Number.isFinite(pred)) return null
              const cx = sx(queryInfo.x)
              const cy = sy(pred)
              if (cy < PAD.top - 10 || cy > PAD.top + PLOT_H + 10) return null
              return (
                <circle key={'q-' + id} cx={cx} cy={cy} r={4.5} className={`sde-query-dot ${fam.strokeClass}`}>
                  <title>{`${fam.name} 在 x=${formatNumber(queryInfo.x, 2)} 处预测：${formatNumber(pred, 2)}`}</title>
                </circle>
              )
            })}
        </g>

        {/* 数据散点：建模点为实心圆，留作检验点为空心方框 */}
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
              <title>{`建模观测点 (${formatNumber(row.x, 2)}, ${formatNumber(row.y, 2)})`}</title>
            </circle>
          )
        })}
      </svg>

      {/* 图例 */}
      <div className="sde-legend" aria-label="图例">
        <span><i className="sde-leg-obs" />建模观测点</span>
        <span><i className="sde-leg-holdout" />留作检验点</span>
        {activeModels.map((id) => {
          const fam = MODEL_FAMILIES.find((m) => m.id === id)
          if (!fam) return null
          return (
            <span key={id}>
              <i className={`sde-leg-line ${fam.strokeClass}`} />
              {fam.name}
            </span>
          )
        })}
        {showExtrap && <span><i className="sde-leg-extrap" />外推阴影区（超出观测范围）</span>}
      </div>
    </div>
  )
}
