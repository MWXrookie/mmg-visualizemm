import React, { useMemo, useState } from 'react'
import { niceTicks } from '../charts/scale.js'
import { CHART_W, CHART_PAD, CHART_PLOT_W, computeSharedXLayout } from './ExplorerChart.jsx'
import { MODEL_FAMILY_MAP, computeResidualSeries, formatNumber, formatSigned } from './explorerMath.js'

const RES_H = 205
const RES_PAD = { left: CHART_PAD.left, right: CHART_PAD.right, top: 18, bottom: 36 }
const RES_PLOT_H = RES_H - RES_PAD.top - RES_PAD.bottom

export default function ExplorerResidualChart({
  rows,
  xLabel,
  activeModels,
  primaryModelId,
  compareModelId,
  modelParams,
  queryInfo,
  holdoutSplit,
  xLayout: externalXLayout,
}) {
  const [hovered, setHovered] = useState(null)

  const series = useMemo(
    () => computeResidualSeries(rows, activeModels, modelParams),
    [rows, activeModels, modelParams]
  )

  const layout = useMemo(() => {
    const sharedX = externalXLayout || computeSharedXLayout(rows, queryInfo)
    const maxAbs = Math.max(series.maxAbsResidual * 1.18, 0.5)
    const yTicksInfo = niceTicks(-maxAbs, maxAbs, 5)
    const yDomain = yTicksInfo.domain
    const sy = (v) => RES_PAD.top + RES_PLOT_H - ((v - yDomain[0]) / Math.max(yDomain[1] - yDomain[0], 1e-9)) * RES_PLOT_H
    const zeroY = sy(0)

    const stems = []
    const modelCount = activeModels.length
    series.points.forEach((pt) => {
      const basePx = sharedX.sx(pt.x)
      if (!Number.isFinite(basePx)) return
      activeModels.forEach((modelId, mIdx) => {
        const fam = MODEL_FAMILY_MAP[modelId]
        const res = pt.residuals?.[modelId]
        const pred = pt.predictions?.[modelId]
        if (!fam || !Number.isFinite(res)) return
        const offsetPx = modelCount > 1 ? (mIdx - (modelCount - 1) / 2) * 5.5 : 0
        const px = basePx + offsetPx
        const py = sy(res)
        if (!Number.isFinite(py)) return
        const isPrimary = modelId === primaryModelId
        const isCompare = modelId === compareModelId && modelId !== primaryModelId
        stems.push({
          key: `${pt.id}-${modelId}`,
          rowId: pt.id,
          modelId,
          fam,
          roleClass: isPrimary ? 'sde-role-primary' : isCompare ? 'sde-role-compare' : '',
          dash: isPrimary ? undefined : isCompare ? '4 3' : fam.dash || undefined,
          x: pt.x,
          obs: pt.y,
          pred,
          residual: res,
          holdout: Boolean(pt.holdout),
          px,
          py,
          zeroY,
        })
      })
    })

    return {
      ...sharedX,
      yTicks: yTicksInfo.ticks,
      sy,
      zeroY,
      stems,
    }
  }, [rows, queryInfo, externalXLayout, series, activeModels, primaryModelId, compareModelId])

  if (activeModels.length === 0) {
    return (
      <div className="sde-residual-empty">
        勾选至少 1 个模型后，此处将同步显示各观测点的有符号残差茎叶图（预测减观测）。
      </div>
    )
  }

  const { xTicks, yTicks, sx, sy, zeroY, stems } = layout
  const showHoldoutZone = Boolean(
    holdoutSplit?.isTailSplit &&
    holdoutSplit?.holdoutCount > 0 &&
    Number.isFinite(holdoutSplit?.splitX)
  )
  const splitPx = showHoldoutZone
    ? Math.max(RES_PAD.left, Math.min(RES_PAD.left + CHART_PLOT_W, sx(holdoutSplit.splitX)))
    : null
  const holdoutZoneW = showHoldoutZone ? Math.max(0, RES_PAD.left + CHART_PLOT_W - splitPx) : 0

  return (
    <div className="sde-residual-wrap" data-testid="residual-stem-plot">
      <div className="sde-subchart-head">
        <div>
          <strong>有符号残差茎叶图（预测减观测）</strong>
          <span className="sde-subchart-hint">
            横轴与主图对齐；主模型 A（松石绿实线）与对照模型 B（暖琥珀虚线）同图对照，空心橙圈为留作检验点。
          </span>
        </div>
        <span className="sde-subchart-badge">零线 = 0</span>
      </div>

      <div className="sde-svg-stage">
        <svg
          className="sde-residual-svg"
          viewBox={`0 0 ${CHART_W} ${RES_H}`}
          role="img"
          aria-label="有符号残差茎叶图（预测减观测）"
        >
          <rect
            x={RES_PAD.left}
            y={RES_PAD.top}
            width={CHART_PLOT_W}
            height={RES_PLOT_H}
            className="sde-plot-bg"
          />

          {/* 留作外推检验区同步底纹 */}
          {showHoldoutZone && holdoutZoneW > 2 && (
            <g className="sde-holdout-zone">
              <rect x={splitPx} y={RES_PAD.top} width={holdoutZoneW} height={RES_PLOT_H} />
              <line x1={splitPx} y1={RES_PAD.top} x2={splitPx} y2={RES_PAD.top + RES_PLOT_H} className="sde-split-guide" />
            </g>
          )}

          {/* 网格与刻度 */}
          {yTicks.map((tick) => {
            const y = sy(tick)
            return (
              <g key={'ry-' + tick}>
                <line x1={RES_PAD.left} y1={y} x2={RES_PAD.left + CHART_PLOT_W} y2={y} className="sde-grid" />
                <text x={RES_PAD.left - 8} y={y + 4} textAnchor="end" className="sde-tick">
                  {tick === 0 ? '0' : formatSigned(tick, 2)}
                </text>
              </g>
            )
          })}
          {xTicks.map((tick) => {
            const x = sx(tick)
            return (
              <g key={'rx-' + tick}>
                <line x1={x} y1={RES_PAD.top} x2={x} y2={RES_PAD.top + RES_PLOT_H} className="sde-grid" />
                <text x={x} y={RES_PAD.top + RES_PLOT_H + 16} textAnchor="middle" className="sde-tick">
                  {formatNumber(tick, 2)}
                </text>
              </g>
            )
          })}

          {/* 坐标轴 */}
          <line x1={RES_PAD.left} y1={RES_PAD.top + RES_PLOT_H} x2={RES_PAD.left + CHART_PLOT_W} y2={RES_PAD.top + RES_PLOT_H} className="sde-axis" />
          <line x1={RES_PAD.left} y1={RES_PAD.top} x2={RES_PAD.left} y2={RES_PAD.top + RES_PLOT_H} className="sde-axis" />
          <text x={RES_PAD.left + CHART_PLOT_W / 2} y={RES_H - 4} textAnchor="middle" className="sde-axis-label">
            {xLabel}
          </text>
          <text
            x={15}
            y={RES_PAD.top + RES_PLOT_H / 2}
            textAnchor="middle"
            transform={`rotate(-90 15 ${RES_PAD.top + RES_PLOT_H / 2})`}
            className="sde-axis-label"
          >
            预测减观测
          </text>

          {/* 零基准虚线 */}
          <line
            x1={RES_PAD.left}
            y1={zeroY}
            x2={RES_PAD.left + CHART_PLOT_W}
            y2={zeroY}
            className="sde-residual-zero"
          />

          {/* 残差茎线与端点 */}
          {stems.map((s) => {
            const isHovered = hovered?.key === s.key
            const tooltipText = `${s.fam.name}（${s.holdout ? '留作检验' : '建模点'}）· x=${formatNumber(s.x, 2)} · 观测=${formatNumber(s.obs, 2)} · 预测=${formatNumber(s.pred, 2)} · 预测减观测=${formatSigned(s.residual, 2)}`
            return (
              <g
                key={s.key}
                className={`sde-stem-group ${isHovered ? 'is-hovered' : ''}`}
                data-model={s.modelId}
                data-holdout={s.holdout ? 'true' : 'false'}
                onMouseEnter={() => setHovered(s)}
                onMouseLeave={() => setHovered((cur) => (cur?.key === s.key ? null : cur))}
                onFocus={() => setHovered(s)}
                onBlur={() => setHovered((cur) => (cur?.key === s.key ? null : cur))}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={tooltipText}
              >
                <line
                  x1={s.px}
                  y1={s.zeroY}
                  x2={s.px}
                  y2={s.py}
                  className={`sde-stem-line ${s.fam.strokeClass} ${s.roleClass}`.trim()}
                  strokeDasharray={s.dash}
                />
                {s.holdout ? (
                  <>
                    <circle cx={s.px} cy={s.py} r={5.5} className="sde-stem-holdout-ring" />
                    <circle cx={s.px} cy={s.py} r={2.3} className={`sde-stem-dot ${s.fam.strokeClass} ${s.roleClass}`.trim()} />
                  </>
                ) : (
                  <circle cx={s.px} cy={s.py} r={4} className={`sde-stem-dot ${s.fam.strokeClass} ${s.roleClass}`.trim()} />
                )}
                <circle cx={s.px} cy={s.py} r={10} className="sde-stem-hit">
                  <title>{tooltipText}</title>
                </circle>
              </g>
            )
          })}
        </svg>

        {hovered && (
          <div
            className="sde-chart-tooltip"
            role="status"
            style={{
              left: `${Math.min(Math.max((hovered.px / CHART_W) * 100, 14), 84)}%`,
              top: `${Math.max((hovered.py / RES_H) * 100 - 8, 6)}%`,
            }}
          >
            <div className="sde-tt-head">
              <span className={`sde-model-tag ${hovered.fam.strokeClass} ${hovered.roleClass}`.trim()}>{hovered.fam.name}</span>
              <span className={`sde-role-pill ${hovered.holdout ? 'is-holdout' : ''}`}>
                {hovered.holdout ? '留作检验' : '建模点'}
              </span>
            </div>
            <div className="sde-tt-grid">
              <span>x = <strong>{formatNumber(hovered.x, 3)}</strong></span>
              <span>观测 = <strong>{formatNumber(hovered.obs, 3)}</strong></span>
              <span>预测 = <strong>{formatNumber(hovered.pred, 3)}</strong></span>
              <span>预测减观测 = <strong className="sde-residual">{formatSigned(hovered.residual, 3)}</strong></span>
            </div>
          </div>
        )}
      </div>

      <div className="sde-legend sde-legend-compact" aria-label="残差图图例">
        <span><i className="sde-leg-zero" />零误差基准线 (0)</span>
        <span><i className="sde-leg-holdout-ring" />留作检验点残差</span>
      </div>
    </div>
  )
}
