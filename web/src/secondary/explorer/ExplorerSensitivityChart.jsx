import React, { useMemo, useState } from 'react'
import { niceTicks } from '../charts/scale.js'
import {
  MODEL_FAMILY_MAP,
  computeParameterSensitivitySweep,
  formatNumber,
} from './explorerMath.js'

const SW_W = 680
const SW_H = 198
const SW_PAD = { left: 60, right: 26, top: 22, bottom: 42 }
const SW_PLOT_W = SW_W - SW_PAD.left - SW_PAD.right
const SW_PLOT_H = SW_H - SW_PAD.top - SW_PAD.bottom

export default function ExplorerSensitivityChart({
  rows,
  activeModels,
  modelParams,
  selectedModelId,
  selectedParamKey,
  onSelectModel,
  onSelectParam,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null)

  const resolvedModelId = activeModels.includes(selectedModelId)
    ? selectedModelId
    : activeModels[0] || null
  const fam = resolvedModelId ? MODEL_FAMILY_MAP[resolvedModelId] : null
  const resolvedParamKey = fam && fam.params.some((p) => p.key === selectedParamKey)
    ? selectedParamKey
    : fam?.params[0]?.key || null
  const paramMeta = fam?.params.find((p) => p.key === resolvedParamKey) || null

  const sweep = useMemo(() => {
    if (!resolvedModelId || !resolvedParamKey) {
      return { modelId: null, paramKey: null, baseValue: null, usedFallbackSpan: false, points: [] }
    }
    return computeParameterSensitivitySweep(rows, resolvedModelId, resolvedParamKey, modelParams)
  }, [rows, resolvedModelId, resolvedParamKey, modelParams])

  const layout = useMemo(() => {
    const pts = sweep.points || []
    if (pts.length === 0) return null

    const vals = []
    for (const p of pts) {
      if (Number.isFinite(p.calibrationMad)) vals.push(p.calibrationMad)
      if (Number.isFinite(p.holdoutMad)) vals.push(p.holdoutMad)
    }
    const maxVal = vals.length ? Math.max(...vals) : 1
    const yTicksInfo = niceTicks(0, Math.max(maxVal * 1.15, 0.2), 4)
    const yDomain = [0, Math.max(yTicksInfo.domain[1], 0.2)]

    const sx = (idx) => SW_PAD.left + (idx / Math.max(pts.length - 1, 1)) * SW_PLOT_W
    const sy = (v) => SW_PAD.top + SW_PLOT_H - ((v - yDomain[0]) / Math.max(yDomain[1] - yDomain[0], 1e-9)) * SW_PLOT_H

    const buildLine = (getter) => {
      const segs = []
      let cur = []
      pts.forEach((p, idx) => {
        const v = getter(p)
        if (!Number.isFinite(v)) {
          if (cur.length > 1) segs.push(cur)
          cur = []
          return
        }
        cur.push(`${sx(idx).toFixed(2)},${sy(v).toFixed(2)}`)
      })
      if (cur.length > 1) segs.push(cur)
      return segs.map((arr) => 'M ' + arr.join(' L ')).join(' ')
    }

    const hasHoldout = pts.some((p) => Number.isFinite(p.holdoutMad))
    const currentIdx = pts.findIndex((p) => p.isCurrent)

    return {
      pts,
      yTicks: yTicksInfo.ticks.filter((t) => t >= 0),
      sx,
      sy,
      calPath: buildLine((p) => p.calibrationMad),
      holdPath: hasHoldout ? buildLine((p) => p.holdoutMad) : '',
      hasHoldout,
      currentIdx: currentIdx >= 0 ? currentIdx : 4,
    }
  }, [sweep])

  if (!fam || !paramMeta || !layout) {
    return (
      <section className="sde-card sde-sweep-card" aria-labelledby="sde-sweep-heading">
        <div className="sde-card-head">
          <div>
            <h3 id="sde-sweep-heading">参数敏感性扫描（±20%）</h3>
            <p className="sde-card-meta">勾选至少 1 个模型后，可查看单个参数在当前手动值 ±20% 范围内的偏差变化。</p>
          </div>
        </div>
      </section>
    )
  }

  const { pts, yTicks, sx, sy, calPath, holdPath, hasHoldout, currentIdx } = layout
  const currentPt = pts[currentIdx]
  const hoveredPt = hoveredIdx !== null ? pts[hoveredIdx] : null

  return (
    <section className="sde-card sde-sweep-card" aria-labelledby="sde-sweep-heading" data-testid="sensitivity-sweep">
      <div className="sde-card-head sde-sweep-head">
        <div>
          <h3 id="sde-sweep-heading">参数敏感性扫描（当前值 ±20%）</h3>
          <p className="sde-card-meta">
            以当前手动参数为中心等距扫描 9 个取值，客观观察拟合点与留作检验点平均绝对偏差的变化（不自动寻优）。
          </p>
        </div>
        <div className="sde-sweep-controls" role="group" aria-label="敏感性扫描参数选择">
          <label className="sde-select-label">
            <span>模型</span>
            <select
              aria-label="敏感性扫描模型"
              value={resolvedModelId}
              onChange={(e) => {
                const nextModel = e.target.value
                onSelectModel(nextModel)
                const nextFam = MODEL_FAMILY_MAP[nextModel]
                if (nextFam?.params[0]) onSelectParam(nextFam.params[0].key)
              }}
            >
              {activeModels.map((id) => {
                const m = MODEL_FAMILY_MAP[id]
                return m ? <option key={id} value={id}>{m.name}</option> : null
              })}
            </select>
          </label>
          <label className="sde-select-label">
            <span>参数</span>
            <select
              aria-label="敏感性扫描参数"
              value={resolvedParamKey}
              onChange={(e) => onSelectParam(e.target.value)}
            >
              {fam.params.map((p) => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="sde-svg-stage">
        <svg
          className="sde-sweep-svg"
          viewBox={`0 0 ${SW_W} ${SW_H}`}
          role="img"
          aria-label={`${fam.name} ${paramMeta.label} ±20% 参数敏感性扫描图`}
        >
          <rect x={SW_PAD.left} y={SW_PAD.top} width={SW_PLOT_W} height={SW_PLOT_H} className="sde-plot-bg" />

          {/* 网格与纵轴刻度 */}
          {yTicks.map((tick) => {
            const y = sy(tick)
            return (
              <g key={'sy-' + tick}>
                <line x1={SW_PAD.left} y1={y} x2={SW_PAD.left + SW_PLOT_W} y2={y} className="sde-grid" />
                <text x={SW_PAD.left - 8} y={y + 4} textAnchor="end" className="sde-tick">{formatNumber(tick, 2)}</text>
              </g>
            )
          })}

          {/* 横轴刻度（每 2 步显示一次避免拥挤：-20%, -10%, 0%, +10%, +20%） */}
          {pts.map((p, idx) => {
            const x = sx(idx)
            const showTick = idx % 2 === 0
            return (
              <g key={'sx-' + p.index}>
                <line x1={x} y1={SW_PAD.top} x2={x} y2={SW_PAD.top + SW_PLOT_H} className="sde-grid" />
                {showTick && (
                  <>
                    <text x={x} y={SW_PAD.top + SW_PLOT_H + 15} textAnchor="middle" className="sde-tick">
                      {p.pctLabel}
                    </text>
                    <text x={x} y={SW_PAD.top + SW_PLOT_H + 29} textAnchor="middle" className="sde-tick-sub">
                      {formatNumber(p.value, 3)}
                    </text>
                  </>
                )}
              </g>
            )
          })}

          {/* 坐标轴 */}
          <line x1={SW_PAD.left} y1={SW_PAD.top + SW_PLOT_H} x2={SW_PAD.left + SW_PLOT_W} y2={SW_PAD.top + SW_PLOT_H} className="sde-axis" />
          <line x1={SW_PAD.left} y1={SW_PAD.top} x2={SW_PAD.left} y2={SW_PAD.top + SW_PLOT_H} className="sde-axis" />
          <text
            x={15}
            y={SW_PAD.top + SW_PLOT_H / 2}
            textAnchor="middle"
            transform={`rotate(-90 15 ${SW_PAD.top + SW_PLOT_H / 2})`}
            className="sde-axis-label"
          >
            平均绝对偏差
          </text>

          {/* 当前手动值竖线标记 */}
          <line
            x1={sx(currentIdx)}
            y1={SW_PAD.top}
            x2={sx(currentIdx)}
            y2={SW_PAD.top + SW_PLOT_H}
            className="sde-sweep-current-line"
          />
          <text x={sx(currentIdx)} y={SW_PAD.top - 6} textAnchor="middle" className="sde-sweep-current-label">
            当前手动值 ({formatNumber(currentPt?.value, 3)})
          </text>

          {/* 拟合点 MAD 曲线 */}
          {calPath && <path d={calPath} fill="none" className="sde-sweep-curve-cal" />}
          {/* 留作检验点 MAD 曲线 */}
          {holdPath && <path d={holdPath} fill="none" className="sde-sweep-curve-hold" strokeDasharray="6 4" />}

          {/* 9 个扫描点标记与交互热区 */}
          {pts.map((p, idx) => {
            const x = sx(idx)
            const calY = Number.isFinite(p.calibrationMad) ? sy(p.calibrationMad) : null
            const holdY = Number.isFinite(p.holdoutMad) ? sy(p.holdoutMad) : null
            const colW = SW_PLOT_W / Math.max(pts.length - 1, 1)
            return (
              <g
                key={'sp-' + p.index}
                className={`sde-sweep-pt ${p.isCurrent ? 'is-current' : ''} ${hoveredIdx === idx ? 'is-hovered' : ''}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx((cur) => (cur === idx ? null : cur))}
              >
                {calY !== null && <circle cx={x} cy={calY} r={p.isCurrent ? 4.8 : 3.5} className="sde-sweep-dot-cal" />}
                {holdY !== null && (
                  <rect
                    x={x - (p.isCurrent ? 4.5 : 3.5)}
                    y={holdY - (p.isCurrent ? 4.5 : 3.5)}
                    width={p.isCurrent ? 9 : 7}
                    height={p.isCurrent ? 9 : 7}
                    rx={1.5}
                    className="sde-sweep-dot-hold"
                  />
                )}
                <rect
                  x={x - colW / 2}
                  y={SW_PAD.top}
                  width={colW}
                  height={SW_PLOT_H}
                  className="sde-stem-hit"
                >
                  <title>{`${paramMeta.label} = ${formatNumber(p.value, 4)} (${p.pctLabel}) · 拟合点平均绝对偏差=${formatNumber(p.calibrationMad, 3)}${hasHoldout ? ' · 留作检验点平均绝对偏差=' + formatNumber(p.holdoutMad, 3) : ''}`}</title>
                </rect>
              </g>
            )
          })}
        </svg>

        {hoveredPt && (
          <div
            className="sde-chart-tooltip"
            role="status"
            style={{
              left: `${Math.min(Math.max((sx(hoveredIdx) / SW_W) * 100, 15), 85)}%`,
              top: '14%',
            }}
          >
            <div className="sde-tt-head">
              <strong>{paramMeta.label} = {formatNumber(hoveredPt.value, 4)}</strong>
              <span className="sde-role-pill">{hoveredPt.pctLabel}</span>
            </div>
            <div className="sde-tt-grid">
              <span>拟合点平均绝对偏差：<strong>{formatNumber(hoveredPt.calibrationMad, 3)}</strong></span>
              {hasHoldout && (
                <span>留作检验点平均绝对偏差：<strong>{formatNumber(hoveredPt.holdoutMad, 3)}</strong></span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="sde-legend sde-legend-compact" aria-label="敏感性扫描图例">
        <span><i className="sde-leg-sweep-cal" />拟合点平均绝对偏差</span>
        {hasHoldout && <span><i className="sde-leg-sweep-hold" />留作检验点平均绝对偏差</span>}
        <span><i className="sde-leg-sweep-cur" />当前手动设定 ({paramMeta.label} = {formatNumber(sweep.baseValue, 4)})</span>
        {sweep.usedFallbackSpan && (
          <span className="sde-sweep-note">当前参数为 0，已按数据尺度对称扫描 9 点</span>
        )}
      </div>
    </section>
  )
}
