import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  GROWTH_OBSERVED_END,
  SECONDARY_CASES,
  WATER_TIERS,
  COMMUTE_OPTIONS,
  COOLING_COMFORT_BAND,
  COOLING_ENV_TEMP,
  COOLING_OBSERVED_END,
  commuteOptionTime,
  exponentialGrowth,
  findSecondaryCase,
  linearCooling,
  linearGrowth,
  newtonCooling,
  tideHeight,
  tieredWaterBill,
} from '../workbench/cases.js'
import {
  extendDomain,
  formatNumber,
  linearScale,
  niceTicks,
  polylinePath,
} from '../charts/scale.js'
import {
  CLASSROOM_DEMO_NOTICE,
  GROUP_STYLES,
  MAX_GROUPS,
  buildGroupPackage,
  computeGroupComparison,
  computeGroupDistribution,
  formatComparisonCsv,
  formatComparisonMarkdown,
  getClassroomDemoPack,
  getDemoGroups,
  validateGroupPackage,
} from './compareData.js'
import GroupDistributionChart from './GroupDistributionChart.jsx'
import GroupSpotlightModal from './GroupSpotlightModal.jsx'
import './compare.css'

const SWATCH_CLASS = ['', 'is-dashed-1', 'is-dashed-2', 'is-dashed-3', 'is-dashed-4', 'is-dashed-5']

function GroupSwatch({ styleIndex }) {
  const idx = (styleIndex ?? 0) % GROUP_STYLES.length
  const style = GROUP_STYLES[idx]
  return (
    <span
      className={'sgc-swatch ' + SWATCH_CLASS[idx]}
      style={{ '--sgc-swatch-color': style.cssVar }}
      aria-hidden="true"
    />
  )
}

function MultiGroupOverlayChart({ caseData, compared, growthMode }) {
  const W = 920
  const H = 370
  const M = { top: 24, right: 28, bottom: 48, left: 64 }
  const innerW = W - M.left - M.right
  const innerH = H - M.top - M.bottom

  if (!compared.length) {
    return (
      <div className="sgc-empty" role="status">
        当前未勾选任何小组，请在上方勾选至少 1 个小组以在同屏图表中叠加显示。
      </div>
    )
  }

  // 1. 高中：港口潮汐多组余弦曲线叠加
  if (caseData.id === 'senior-tide') {
    const obs = caseData.observations || []
    const sampleTs = []
    for (let t = 0; t <= 24 + 1e-9; t += 0.25) sampleTs.push(t)

    const allY = [1.0, 3.3, 2.0]
    for (const o of obs) allY.push(o.h)
    const curves = compared.map((item) => {
      const pts = sampleTs.map((t) => {
        const y = tideHeight(item.group.params, t)
        if (y !== null) allY.push(y)
        return { x: t, y }
      })
      return { item, pts }
    })

    const yTickInfo = niceTicks(...extendDomain([1.0, 3.3], allY), 5)
    const xScale = linearScale([0, 24], [M.left, M.left + innerW])
    const yScale = linearScale(yTickInfo.domain, [M.top + innerH, M.top])
    const xTicks = [0, 4, 8, 12, 16, 20, 24]

    return (
      <div className="sgc-svg-wrap">
        <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="潮汐案例多组模型同屏叠加图">
          {/* 网格与坐标轴 */}
          {yTickInfo.ticks.map((tick) => (
            <g key={'y-' + tick}>
              <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
              <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 2)}</text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={'x-' + tick}>
              <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
              <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}时</text>
            </g>
          ))}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
          <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

          {/* 活动条件 2.0m 水平参考线 */}
          <line
            x1={M.left} x2={M.left + innerW}
            y1={yScale(2.0)} y2={yScale(2.0)}
            stroke="var(--sgc-ref-line)" strokeWidth="1.4" strokeDasharray="6 4"
          />
          <text className="sgc-axis-text" x={M.left + innerW - 4} y={yScale(2.0) - 6} textAnchor="end">
            活动条件 2.0 m
          </text>

          {/* 各组曲线 */}
          {curves.map(({ item, pts }) => {
            const d = polylinePath(pts.map((pt) => (pt.y === null ? null : { x: xScale(pt.x), y: yScale(pt.y) })))
            return (
              <g key={item.group.id}>
                <path
                  className="sgc-curve"
                  data-group-id={item.group.id}
                  d={d}
                  stroke={item.style.cssVar}
                  strokeDasharray={item.style.dash || undefined}
                />
              </g>
            )
          })}

          {/* 原始观测点与留作检验点 */}
          {obs.map((o) => (
            <g key={'obs-' + o.t}>
              <circle
                className={o.holdout ? 'sgc-holdout-dot' : 'sgc-obs-dot'}
                cx={xScale(o.t)}
                cy={yScale(o.h)}
                r={o.holdout ? 5.2 : 4}
              />
              {o.holdout && (
                <text
                  className="sgc-axis-text sgc-holdout-label"
                  x={xScale(o.t)}
                  y={yScale(o.h) - 10}
                  textAnchor="middle"
                  style={{ paintOrder: 'stroke', stroke: 'var(--surface, #fff)', strokeWidth: '3px', strokeLinejoin: 'round' }}
                >
                  检验({o.t}h)
                </text>
              )}
            </g>
          ))}

          <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">时刻 / 小时</text>
          <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>潮高 / 米</text>
        </svg>
      </div>
    )
  }

  // 2. 高中：推文阅读量增长多组叠加（支持指数/线性/同屏对照）
  if (caseData.id === 'senior-growth') {
    const obs = caseData.observations || []
    const sampleTs = []
    for (let t = 0; t <= 16 + 1e-9; t += 0.25) sampleTs.push(t)

    const allY = [0, 900]
    for (const o of obs) allY.push(o.h)
    const curves = compared.map((item) => {
      const expPts = sampleTs.map((t) => {
        const y = exponentialGrowth(item.group.params, t)
        const capped = y !== null && y <= 4000 ? y : null
        if (capped !== null && (growthMode === 'exp' || growthMode === 'both')) allY.push(capped)
        return { x: t, y: capped }
      })
      const linPts = sampleTs.map((t) => {
        const y = linearGrowth(item.group.params, t)
        if (y !== null && (growthMode === 'lin' || growthMode === 'both')) allY.push(y)
        return { x: t, y }
      })
      return { item, expPts, linPts }
    })

    const yTickInfo = niceTicks(0, Math.max(...allY), 5)
    const xScale = linearScale([0, 16], [M.left, M.left + innerW])
    const yScale = linearScale([0, yTickInfo.domain[1]], [M.top + innerH, M.top])
    const xTicks = [0, 2, 4, 6, 8, 10, 12, 14, 16]

    return (
      <div className="sgc-svg-wrap">
        <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="阅读量增长案例多组模型同屏叠加图">
          {/* 外推区间底纹 */}
          <rect
            x={xScale(GROWTH_OBSERVED_END)}
            y={M.top}
            width={xScale(16) - xScale(GROWTH_OBSERVED_END)}
            height={innerH}
            fill="var(--sgc-extrap-fill)"
          />
          <line
            x1={xScale(GROWTH_OBSERVED_END)} x2={xScale(GROWTH_OBSERVED_END)}
            y1={M.top} y2={M.top + innerH}
            stroke="var(--sgc-extrap-stroke)" strokeWidth="1.2" strokeDasharray="4 4"
          />
          <text className="sgc-axis-text" x={xScale(13)} y={M.top + 16} textAnchor="middle">
            外推区间（t &gt; 10h）
          </text>

          {yTickInfo.ticks.map((tick) => (
            <g key={'y-' + tick}>
              <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
              <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={'x-' + tick}>
              <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
              <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}h</text>
            </g>
          ))}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
          <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

          {curves.map(({ item, expPts, linPts }) => (
            <g key={item.group.id}>
              {(growthMode === 'exp' || growthMode === 'both') && (
                <path
                  className="sgc-curve"
                  data-group-id={item.group.id}
                  d={polylinePath(expPts.map((pt) => (pt.y === null ? null : { x: xScale(pt.x), y: yScale(pt.y) })))}
                  stroke={item.style.cssVar}
                  strokeDasharray={item.style.dash || undefined}
                />
              )}
              {(growthMode === 'lin' || growthMode === 'both') && (
                <path
                  className={growthMode === 'lin' ? 'sgc-curve' : 'sgc-curve-secondary'}
                  data-group-id={growthMode === 'lin' ? item.group.id : undefined}
                  d={polylinePath(linPts.map((pt) => (pt.y === null ? null : { x: xScale(pt.x), y: yScale(pt.y) })))}
                  stroke={item.style.cssVar}
                  strokeDasharray={growthMode === 'both' ? '4 4' : (item.style.dash || undefined)}
                />
              )}
            </g>
          ))}

          {obs.map((o) => (
            <g key={'obs-' + o.t}>
              <circle
                className={o.holdout ? 'sgc-holdout-dot' : 'sgc-obs-dot'}
                cx={xScale(o.t)}
                cy={yScale(o.h)}
                r={o.holdout ? 5.2 : 4}
              />
              {o.holdout && (
                <text className="sgc-axis-text" x={xScale(o.t)} y={yScale(o.h) - 10} textAnchor="middle">
                  检验({o.t}h)
                </text>
              )}
            </g>
          ))}

          <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">发布后时间 / 小时</text>
          <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>累计阅读量 / 次</text>
        </svg>
      </div>
    )
  }

  // 3. 初中：采购方案多组决策点与预算线叠加
  if (caseData.id === 'junior-purchase') {
    const xScale = linearScale([0, 50], [M.left, M.left + innerW])
    const yTickInfo = niceTicks(0, 210, 5)
    const yScale = linearScale([0, yTickInfo.domain[1]], [M.top + innerH, M.top])
    const xTicks = [0, 10, 20, 30, 40, 50]

    const refPlans = [
      { id: 'a', label: '甲超市 4q', pts: [{ x: 0, y: 0 }, { x: 50, y: 200 }] },
      { id: 'b', label: '乙果园 3q+30', pts: [{ x: 0, y: 30 }, { x: 50, y: 180 }] },
      { id: 'c', label: '丙批发（20斤分段）', pts: [{ x: 0, y: 0 }, { x: 20, y: 72 }, { x: 50, y: 132 }] },
    ]

    return (
      <div className="sgc-svg-wrap">
        <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="水果采购案例多组方案同屏叠加图">
          {yTickInfo.ticks.map((tick) => (
            <g key={'y-' + tick}>
              <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
              <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={'x-' + tick}>
              <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
              <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}斤</text>
            </g>
          ))}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
          <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

          {/* 三商家基础费用曲线 */}
          {refPlans.map((rp) => {
            const last = rp.pts[rp.pts.length - 1]
            return (
              <g key={rp.id}>
                <path
                  d={polylinePath(rp.pts.map((pt) => ({ x: xScale(pt.x), y: yScale(pt.y) })))}
                  fill="none"
                  stroke="var(--sgc-ref-line)"
                  strokeWidth="1.8"
                />
                <text className="sgc-axis-text" x={xScale(last.x) - 6} y={yScale(last.y) - 6} textAnchor="end">
                  {rp.label}
                </text>
              </g>
            )
          })}

          {/* 各小组采购量竖线、预算线与对应三家费用点 */}
          {compared.map((item) => {
            const q = item.group.params.quantity
            const budget = item.group.params.budget
            const x = xScale(q)
            return (
              <g key={item.group.id}>
                <path
                  className="sgc-curve"
                  data-group-id={item.group.id}
                  d={`M${x} ${M.top + innerH} L${x} ${M.top}`}
                  stroke={item.style.cssVar}
                  strokeDasharray={item.style.dash || undefined}
                />
                <line
                  x1={M.left} x2={x}
                  y1={yScale(budget)} y2={yScale(budget)}
                  stroke={item.style.cssVar}
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                  opacity="0.7"
                />
                {item.result.plans.map((pl) => (
                  <circle
                    key={pl.id}
                    cx={x}
                    cy={yScale(pl.cost)}
                    r="4.8"
                    fill={item.style.cssVar}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            )
          })}

          <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">采购量 / 斤</text>
          <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>总费用 / 元</text>
        </svg>
      </div>
    )
  }

  // 5. 初中：上学通勤多组公交耗时线与所选距离叠加
  if (caseData.id === 'junior-commute') {
    const walk = COMMUTE_OPTIONS.find((o) => o.id === 'walk')
    const bike = COMMUTE_OPTIONS.find((o) => o.id === 'bike')
    const bus = COMMUTE_OPTIONS.find((o) => o.id === 'bus')
    const ds = []
    for (let d = 0; d <= 8 + 1e-9; d += 0.25) ds.push(d)
    const line = (opt, wait) => ds.map((d) => ({ x: d, y: commuteOptionTime(opt, d, wait)?.total ?? null }))
    const walkPts = line(walk, 0)
    const bikePts = line(bike, 0)
    const busLines = compared.map((item) => ({ item, pts: line(bus, item.group.params.busWait) }))
    const allY = [0, 30]
    for (const pts of [walkPts, bikePts, ...busLines.map((b) => b.pts)]) for (const pt of pts) if (pt.y !== null) allY.push(pt.y)
    for (const item of compared) allY.push(item.group.params.deadline)
    const yTickInfo = niceTicks(0, Math.max(...allY), 5)
    const xScale = linearScale([0, 8], [M.left, M.left + innerW])
    const yScale = linearScale([0, yTickInfo.domain[1]], [M.top + innerH, M.top])
    const xTicks = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    const toPath = (pts) => polylinePath(pts.map((pt) => (pt.y === null ? null : { x: xScale(pt.x), y: yScale(pt.y) })))
    return (
      <div className="sgc-svg-wrap">
        <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="上学通勤案例多组方案同屏叠加图">
          {yTickInfo.ticks.map((tick) => (
            <g key={'y-' + tick}>
              <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
              <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={'x-' + tick}>
              <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
              <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}km</text>
            </g>
          ))}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
          <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

          {/* 步行、骑行基准线（与候车时间无关） */}
          {[{ id: 'walk', label: '步行 12d', pts: walkPts }, { id: 'bike', label: '骑行 4+4d', pts: bikePts }].map((ref) => {
            const last = ref.pts[ref.pts.length - 1]
            return (
              <g key={ref.id}>
                <path d={toPath(ref.pts)} fill="none" stroke="var(--sgc-ref-line)" strokeWidth="1.8" />
                <text className="sgc-axis-text" x={xScale(last.x) - 6} y={yScale(last.y) - 6} textAnchor="end">{ref.label}</text>
              </g>
            )
          })}

          {/* 各组公交耗时线（随本组候车时间 w 变化）、所选距离竖线、时限横线与三种方式读数点 */}
          {busLines.map(({ item, pts }) => {
            const d = item.group.params.distance
            const x = xScale(d)
            return (
              <g key={item.group.id}>
                <path
                  className="sgc-curve"
                  data-group-id={item.group.id}
                  d={toPath(pts)}
                  stroke={item.style.cssVar}
                  strokeDasharray={item.style.dash || undefined}
                />
                <line x1={x} x2={x} y1={M.top} y2={M.top + innerH} stroke={item.style.cssVar} strokeWidth="1.2" strokeDasharray="2 4" opacity="0.6" />
                <line
                  x1={M.left} x2={M.left + innerW}
                  y1={yScale(item.group.params.deadline)} y2={yScale(item.group.params.deadline)}
                  stroke={item.style.cssVar} strokeWidth="1.2" strokeDasharray="6 3" opacity="0.55"
                />
                {(item.result.options || []).map((o) => (
                  <circle key={o.id} cx={x} cy={yScale(o.total)} r="4.8" fill={item.style.cssVar} stroke="var(--surface)" strokeWidth="1.5" />
                ))}
              </g>
            )
          })}

          <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">家校距离 / 公里（彩色线：各组公交总耗时；竖线：本组所选距离；横虚线：本组到校时限）</text>
          <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>总耗时 / 分钟</text>
        </svg>
      </div>
    )
  }

  // 6. 高中：保温杯水温冷却多组牛顿/线性模型叠加
  if (caseData.id === 'senior-cooling') {
    const obs = caseData.observations || []
    const ts = []
    for (let t = 0; t <= 70 + 1e-9; t += 0.5) ts.push(t)
    const allY = [0, 100]
    for (const o of obs) allY.push(o.h)
    const curves = compared.map((item) => {
      const newtonPts = ts.map((t) => {
        const y = newtonCooling(item.group.params, t)
        if (y !== null) allY.push(y)
        return { x: t, y }
      })
      const linearPts = ts.map((t) => {
        const y = linearCooling(item.group.params, t)
        const clipped = y !== null && y >= -5 ? y : null
        if (clipped !== null) allY.push(clipped)
        return { x: t, y: clipped }
      })
      return { item, newtonPts, linearPts }
    })
    const yTickInfo = niceTicks(Math.min(...allY), Math.max(...allY), 5)
    const xScale = linearScale([0, 70], [M.left, M.left + innerW])
    const yScale = linearScale([yTickInfo.domain[0], yTickInfo.domain[1]], [M.top + innerH, M.top])
    const xTicks = [0, 10, 20, 30, 40, 45, 50, 60, 70]
    const toPath = (pts) => polylinePath(pts.map((pt) => (pt.y === null ? null : { x: xScale(pt.x), y: yScale(pt.y) })))
    const bandTop = yScale(COOLING_COMFORT_BAND.high)
    const bandBottom = yScale(COOLING_COMFORT_BAND.low)
    return (
      <div className="sgc-svg-wrap">
        <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="敞口杯热水冷却案例多组模型同屏叠加图">
          <rect x={xScale(COOLING_OBSERVED_END)} y={M.top} width={xScale(70) - xScale(COOLING_OBSERVED_END)} height={innerH} fill="var(--sgc-extrap-fill)" />
          <line x1={xScale(COOLING_OBSERVED_END)} x2={xScale(COOLING_OBSERVED_END)} y1={M.top} y2={M.top + innerH} stroke="var(--sgc-extrap-stroke)" strokeWidth="1.2" strokeDasharray="4 4" />
          <text className="sgc-axis-text" x={xScale(57.5)} y={M.top + 16} textAnchor="middle">外推区间（t &gt; 45 分钟）</text>
          <rect className="sgc-comfort-band" x={M.left} y={bandTop} width={innerW} height={Math.max(0, bandBottom - bandTop)} />
          <text className="sgc-axis-text" x={M.left + 6} y={bandTop + 13}>适口区 45–55 °C</text>

          {yTickInfo.ticks.map((tick) => (
            <g key={'y-' + tick}>
              <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
              <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={'x-' + tick}>
              <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
              <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}</text>
            </g>
          ))}
          <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
          <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

          {/* 室温参考线 */}
          <line x1={M.left} x2={M.left + innerW} y1={yScale(COOLING_ENV_TEMP)} y2={yScale(COOLING_ENV_TEMP)} stroke="var(--sgc-ref-line)" strokeWidth="1.4" strokeDasharray="5 4" />
          <text className="sgc-axis-text" x={M.left + innerW - 6} y={yScale(COOLING_ENV_TEMP) - 6} textAnchor="end">室温 22 °C</text>

          {curves.map(({ item, newtonPts, linearPts }) => (
            <g key={item.group.id}>
              <path
                className="sgc-curve"
                data-group-id={item.group.id}
                d={toPath(newtonPts)}
                stroke={item.style.cssVar}
                strokeDasharray={item.style.dash || undefined}
              />
              <path
                className="sgc-curve-secondary"
                d={toPath(linearPts)}
                stroke={item.style.cssVar}
                strokeDasharray="2 5"
              />
            </g>
          ))}

          {obs.map((o) => (
            <g key={'obs-' + o.t}>
              <circle className={o.holdout ? 'sgc-holdout-dot' : 'sgc-obs-dot'} cx={xScale(o.t)} cy={yScale(o.h)} r={o.holdout ? 5.2 : 4} />
              {o.holdout && (
                <text className="sgc-axis-text" x={xScale(o.t)} y={yScale(o.h) - 10} textAnchor="middle">检验({o.t}分)</text>
              )}
            </g>
          ))}

          <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">经过时间 / 分钟（实线/组线型：牛顿冷却；细点线：线性降温）</text>
          <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>水温 / °C</text>
        </svg>
      </div>
    )
  }

  // 4. 初中：阶梯水费多组节水前后叠加
  const xScale = linearScale([0, 45], [M.left, M.left + innerW])
  const billPts = [0, 18, 30, 45].map((u) => ({ x: u, y: tieredWaterBill(u).total }))
  const yTickInfo = niceTicks(0, Math.max(200, billPts[billPts.length - 1].y), 5)
  const yScale = linearScale([0, yTickInfo.domain[1]], [M.top + innerH, M.top])
  const xTicks = [0, 9, 18, 27, 30, 36, 45]
  const obs = caseData.observations || []

  return (
    <div className="sgc-svg-wrap">
      <svg className="sgc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="阶梯水费案例多组节水方案同屏叠加图">
        {yTickInfo.ticks.map((tick) => (
          <g key={'y-' + tick}>
            <line className="sgc-grid-line" x1={M.left} x2={M.left + innerW} y1={yScale(tick)} y2={yScale(tick)} />
            <text className="sgc-axis-text" x={M.left - 10} y={yScale(tick) + 4} textAnchor="end">{formatNumber(tick, 0)}</text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={'x-' + tick}>
            <line className="sgc-grid-line" x1={xScale(tick)} x2={xScale(tick)} y1={M.top} y2={M.top + innerH} />
            <text className="sgc-axis-text" x={xScale(tick)} y={M.top + innerH + 18} textAnchor="middle">{tick}吨</text>
          </g>
        ))}
        <line className="sgc-axis-line" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />
        <line className="sgc-axis-line" x1={M.left} x2={M.left} y1={M.top} y2={M.top + innerH} />

        {/* 18 吨、30 吨分界线 */}
        {[18, 30].map((bp) => (
          <g key={bp}>
            <line x1={xScale(bp)} x2={xScale(bp)} y1={M.top} y2={M.top + innerH} stroke="var(--sgc-ref-line)" strokeDasharray="4 4" />
            <text className="sgc-axis-text" x={xScale(bp) + 4} y={M.top + 14}>分界 {bp}吨</text>
          </g>
        ))}

        {/* 阶梯水费基准分段折线 */}
        <path
          d={polylinePath(billPts.map((pt) => ({ x: xScale(pt.x), y: yScale(pt.y) })))}
          fill="none"
          stroke="var(--sgc-ref-line)"
          strokeWidth="2.2"
        />

        {/* 6 个月原始用水量在折线上的投影 */}
        {obs.map((o) => {
          const b = tieredWaterBill(o.h)
          return (
            <circle
              key={'m-' + o.t}
              className={o.holdout ? 'sgc-holdout-dot' : 'sgc-obs-dot'}
              cx={xScale(o.h)}
              cy={yScale(b.total)}
              r={o.holdout ? 4.8 : 3.5}
            />
          )
        })}

        {/* 各组 节水前 → 节水后 线段与端点 */}
        {compared.map((item) => {
          const u1 = item.group.params.usage
          const u2 = item.result.savedUsage
          const y1 = item.result.current?.total
          const y2 = item.result.saved?.total
          if (y1 == null || y2 == null) return null
          return (
            <g key={item.group.id}>
              <path
                className="sgc-curve"
                data-group-id={item.group.id}
                d={`M${xScale(u1)} ${yScale(y1)} L${xScale(u2)} ${yScale(y2)}`}
                stroke={item.style.cssVar}
                strokeDasharray={item.style.dash || undefined}
              />
              <circle cx={xScale(u1)} cy={yScale(y1)} r="5.2" fill="var(--surface)" stroke={item.style.cssVar} strokeWidth="2.5" />
              <circle cx={xScale(u2)} cy={yScale(y2)} r="5.2" fill={item.style.cssVar} stroke="var(--surface)" strokeWidth="1.5" />
            </g>
          )
        })}

        <text className="sgc-axis-title" x={M.left + innerW / 2} y={H - 8} textAnchor="middle">月用水量 / 吨（空心：节水前；实心：节水后）</text>
        <text className="sgc-axis-title" x={18} y={M.top + innerH / 2} textAnchor="middle" transform={`rotate(-90 18 ${M.top + innerH / 2})`}>月水费 / 元</text>
      </svg>
    </div>
  )
}

export default function GroupCompare({ caseId: initialCaseId = null, unknown = false }) {
  const defaultCaseId = initialCaseId && findSecondaryCase(initialCaseId) ? initialCaseId : 'senior-tide'
  const [selectedCaseId, setSelectedCaseId] = useState(defaultCaseId)
  const [groupsByCase, setGroupsByCase] = useState(() => {
    const map = {}
    for (const c of SECONDARY_CASES) map[c.id] = getDemoGroups(c.id)
    return map
  })
  const [growthMode, setGrowthMode] = useState('exp')
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')
  const [notice, setNotice] = useState(unknown ? '未找到指定案例，已切换到默认案例的课堂示例小组。' : '')
  const [projection, setProjection] = useState(false)
  const [activeGroupId, setActiveGroupId] = useState(null)
  const [spotlightGroupId, setSpotlightGroupId] = useState(null)
  const fileInputRef = useRef(null)

  const caseData = findSecondaryCase(selectedCaseId) || SECONDARY_CASES[0]
  const groups = groupsByCase[caseData.id] || []

  // 检查教师备课台「送入多组同屏对比台」离线交接数据：匹配当前案例时自动载入并清除交接键
  useEffect(() => {
    try {
      const HANDOFF_KEY = 'mmg_secondary_teacher_compare_handoff_v1'
      const raw = window.localStorage.getItem(HANDOFF_KEY)
      if (!raw) return
      const payload = JSON.parse(raw)
      if (!payload || payload.caseId !== caseData.id || !Array.isArray(payload.groups)) return
      const loaded = []
      for (const item of payload.groups.slice(0, MAX_GROUPS)) {
        const res = validateGroupPackage(item, caseData.id)
        if (res.ok) {
          loaded.push({
            ...res.group,
            id: `handoff-${Date.now()}-${loaded.length}`,
            styleIndex: loaded.length % GROUP_STYLES.length,
            visible: true,
            isDemo: false,
          })
        }
      }
      if (loaded.length >= 2) {
        setGroupsByCase((prev) => ({ ...prev, [caseData.id]: loaded }))
        setNotice(`已从教师备课台自动载入 ${loaded.length} 个小组方案`)
        window.localStorage.removeItem(HANDOFF_KEY)
      }
    } catch {
      // 忽略损坏的本地交接数据
    }
  }, [caseData.id])
  const visibleGroups = useMemo(() => groups.filter((g) => g.visible !== false), [groups])
  const compared = useMemo(() => computeGroupComparison(caseData, visibleGroups), [caseData, visibleGroups])
  const allCompared = useMemo(() => computeGroupComparison(caseData, groups), [caseData, groups])
  const distribution = useMemo(
    () => computeGroupDistribution(caseData, compared, { growthMode }),
    [caseData, compared, growthMode]
  )
  const hasClassroomPack = useMemo(() => groups.some((g) => g.isClassroomPack), [groups])
  const spotlightList = compared.length > 0 ? compared : allCompared
  const spotlightIndex = useMemo(
    () => (spotlightGroupId ? spotlightList.findIndex((it) => it.group.id === spotlightGroupId) : -1),
    [spotlightGroupId, spotlightList]
  )

  // 投屏讲评模式：同步全局 data-scw-projection 隐藏侧栏与顶栏，按 Esc 退出
  useEffect(() => {
    const docEl = document.documentElement
    if (projection) docEl.setAttribute('data-scw-projection', 'on')
    else docEl.removeAttribute('data-scw-projection')
    if (!projection) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !spotlightGroupId) setProjection(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      docEl.removeAttribute('data-scw-projection')
    }
  }, [projection, spotlightGroupId])

  function updateCaseGroups(updater) {
    setGroupsByCase((prev) => ({
      ...prev,
      [caseData.id]: updater(prev[caseData.id] || []),
    }))
  }

  function switchCase(nextCaseId) {
    setSelectedCaseId(nextCaseId)
    setImportError('')
    setNotice('')
    setActiveGroupId(null)
    setSpotlightGroupId(null)
  }

  function toggleVisible(id) {
    updateCaseGroups((list) => list.map((g) => (g.id === id ? { ...g, visible: g.visible === false } : g)))
  }

  function renameGroup(id, nextName) {
    updateCaseGroups((list) => list.map((g) => (g.id === id ? { ...g, groupName: nextName.slice(0, 40) } : g)))
  }

  function removeGroup(id) {
    updateCaseGroups((list) => list.filter((g) => g.id !== id))
    setNotice('已移除该小组方案。')
  }

  function resetDemos() {
    updateCaseGroups(() => getDemoGroups(caseData.id))
    setImportError('')
    setActiveGroupId(null)
    setSpotlightGroupId(null)
    setNotice('已恢复当前案例的默认课堂示例小组。')
  }

  function loadClassroomDemoPack() {
    updateCaseGroups(() => getClassroomDemoPack(caseData.id))
    setImportError('')
    setActiveGroupId(null)
    setSpotlightGroupId(null)
    setNotice(`已载入「${caseData.title}」6 组课堂演示样例（${CLASSROOM_DEMO_NOTICE}）。`)
  }

  function downloadSummaryCsv() {
    const csv = formatComparisonCsv(caseData, groups, { growthMode })
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mmg-compare-${caseData.id}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setNotice('已下载课堂多组客观对照 .csv 文件。')
  }

  function handleImportRaw(rawText) {
    setImportError('')
    if (groups.length >= MAX_GROUPS) {
      setImportError(`同屏最多支持 ${MAX_GROUPS} 个小组，请先移除一个小组后再导入。`)
      return
    }
    const res = validateGroupPackage(rawText, caseData.id)
    if (!res.ok) {
      setImportError(res.error)
      return
    }
    const usedStyles = new Set(groups.map((g) => g.styleIndex))
    let nextStyle = groups.length % GROUP_STYLES.length
    for (let i = 0; i < GROUP_STYLES.length; i++) {
      if (!usedStyles.has(i)) {
        nextStyle = i
        break
      }
    }
    const newGroup = {
      ...res.group,
      id: 'grp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      isDemo: false,
      visible: true,
      styleIndex: nextStyle,
    }
    updateCaseGroups((list) => [...list, newGroup])
    setImportText('')
    setImportOpen(false)
    setNotice(`已导入小组方案「${newGroup.groupName}」，并在图表中叠加显示。`)
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 32768) {
      setImportError('所选文件超过 32 KB 上限，请确认是小组方案 JSON 文件。')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const content = String(reader.result || '')
      setImportText(content)
      handleImportRaw(content)
    }
    reader.onerror = () => setImportError('读取文件失败，请重试或改为粘贴 JSON 文本。')
    reader.readAsText(file, 'utf-8')
    e.target.value = ''
  }

  function fillSampleJson() {
    const sample = buildGroupPackage(caseData, {
      assumptions: '写下本组保留的核心因素与简化假设。',
      model: '写下本组使用的函数关系式或分段规则。',
      evidence: '写下检验点上的「预测减观测」或关键算例读数。',
      conclusion: '写下对原问题的完整回答及适用条件。',
    }, '导入演示组')
    setImportText(JSON.stringify(sample, null, 2))
    setImportError('')
  }

  async function copySummaryMarkdown() {
    const md = formatComparisonMarkdown(caseData, groups)
    try {
      await navigator.clipboard.writeText(md)
      setNotice('已复制课堂讲评汇总 Markdown。')
    } catch {
      setNotice('当前环境不支持自动复制，请点击「下载 .md」保存。')
    }
  }

  function downloadSummaryMarkdown() {
    const md = formatComparisonMarkdown(caseData, groups)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mmg-compare-${caseData.id}.md`
    a.click()
    URL.revokeObjectURL(url)
    setNotice('已下载课堂讲评汇总 .md 文件。')
  }

  return (
    <section className={'sgc-page' + (projection ? ' is-projection' : '')} aria-label="课堂多组模型同屏对比台">
      {projection ? (
        <div className="sgc-proj-bar" role="region" aria-label="投屏讲评控制栏">
          <div className="sgc-proj-title">
            <span>投屏讲评 · {caseData.title}</span>
          </div>
          <div className="sgc-proj-toggles">
            {groups.map((g) => (
              <label key={g.id} className="sgc-group-toggle">
                <input
                  type="checkbox"
                  checked={g.visible !== false}
                  onChange={() => toggleVisible(g.id)}
                />
                <GroupSwatch styleIndex={g.styleIndex} />
                <span>{g.groupName}</span>
              </label>
            ))}
          </div>
          <button type="button" className="btn btn-sm sgc-btn-primary" onClick={() => setProjection(false)}>
            退出投屏（Esc）
          </button>
        </div>
      ) : (
        <>
          <header className="sgc-header">
            <div>
              <p className="sgc-eyebrow">中学数学建模 · 离线课堂讲评</p>
              <h2>课堂多组模型同屏对比台</h2>
              <p className="sgc-subtitle">
                无需联网或后台，导入 2–6 个学生小组的 JSON 方案包（或一键载入 6 组课堂演示样例），同屏叠加曲线、全班分布对照与投影聚焦讲评。本台只呈现客观读数，不作打分或排名。
              </p>
            </div>
            <div className="sgc-header-actions">
              <button type="button" className="btn btn-sm sgc-btn-demo-pack" onClick={loadClassroomDemoPack}>
                载入 6 组课堂演示样例
              </button>
              <button type="button" className="btn btn-sm sgc-btn-primary" onClick={() => setImportOpen((v) => !v)}>
                {importOpen ? '收起导入面板' : '导入小组 JSON'}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={resetDemos}>
                恢复示例小组
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={downloadSummaryCsv}>
                导出 .csv
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={copySummaryMarkdown}>
                复制讲评 Markdown
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={downloadSummaryMarkdown}>
                下载 .md
              </button>
              <button type="button" className="btn btn-sm sgc-btn-primary" onClick={() => setProjection(true)}>
                投屏讲评模式
              </button>
            </div>
          </header>

          {/* 六案例切换 */}
          <div className="sgc-case-bar" role="tablist" aria-label="选择对比案例">
            {SECONDARY_CASES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === caseData.id}
                className={'sgc-case-pill' + (item.id === caseData.id ? ' is-active' : '')}
                onClick={() => switchCase(item.id)}
              >
                <small>{item.level === 'junior' ? '初中案例' : '高中案例'}</small>
                <strong>{item.title}</strong>
              </button>
            ))}
          </div>

          {notice && <p className="sgc-notice" role="status">{notice}</p>}

          {/* 导入面板 */}
          {importOpen && (
            <div className="sgc-import-panel" role="region" aria-label="导入小组 JSON 方案包">
              <div className="sgc-import-head">
                <h3>导入小组方案 JSON（当前案例：{caseData.title}）</h3>
                <div className="sgc-import-tools">
                  <button type="button" className="btn btn-sm btn-ghost" onClick={fillSampleJson}>
                    填入空白模板
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => fileInputRef.current?.click()}>
                    上传 .json 文件
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                  />
                </div>
              </div>
              <textarea
                className="sgc-import-textarea"
                aria-label="小组方案 JSON 文本"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'粘贴学生从课堂案例工作台「导出小组 JSON」生成的方案文本…'}
              />
              {importError && <p className="sgc-import-error" role="alert">{importError}</p>}
              <div className="sgc-import-foot">
                <span className="sgc-import-hint">
                  同屏最多 {MAX_GROUPS} 组（当前 {groups.length} / {MAX_GROUPS}）。仅接受格式为 mmg_secondary_group_v1 且匹配当前案例的方案包。
                </span>
                <button type="button" className="btn btn-sm sgc-btn-primary" onClick={() => handleImportRaw(importText)}>
                  确认导入并叠加
                </button>
              </div>
            </div>
          )}

          {hasClassroomPack && (
            <div className="sgc-sim-banner" role="note" aria-label="演示数据声明">
              <span className="sgc-sim-badge">{CLASSROOM_DEMO_NOTICE}</span>
              <span>
                当前已载入「{caseData.title}」6 组对比样例（含常见误区与修订笔记），点击任意小组「投影聚焦」即可全屏步进讲评。
              </span>
            </div>
          )}

          {/* 小组管理条 */}
          <div className={'sgc-groups-strip' + (allCompared.length > 4 ? ' is-six-grid' : '')} aria-label="已载入小组列表">
            {allCompared.map((item) => {
              const g = item.group
              const isVisible = g.visible !== false
              const isSelected = g.id === activeGroupId
              return (
                <article
                  key={g.id}
                  className={'sgc-group-card' + (isVisible ? '' : ' is-hidden') + (isSelected ? ' is-selected' : '')}
                  style={{ '--sgc-card-color': item.style.cssVar }}
                >
                  <div className="sgc-group-top">
                    <label className="sgc-group-toggle">
                      <input
                        type="checkbox"
                        checked={isVisible}
                        aria-label={`显示或隐藏 ${g.groupName}`}
                        onChange={() => toggleVisible(g.id)}
                      />
                      <GroupSwatch styleIndex={g.styleIndex} />
                      <span>{isVisible ? '已叠加' : '已隐藏'}</span>
                    </label>
                    <span className={g.isDemo ? 'sgc-demo-badge' : 'sgc-imported-badge'}>
                      {g.isDemo ? '课堂示例小组' : '导入方案'}
                    </span>
                  </div>
                  <input
                    className="sgc-name-input"
                    type="text"
                    title={g.groupName}
                    aria-label={`重命名小组 ${g.groupName}`}
                    value={g.groupName}
                    onChange={(e) => renameGroup(g.id, e.target.value)}
                  />
                  <div className="sgc-param-chips">
                    {item.paramChips.map((chip) => (
                      <span key={chip} className="sgc-param-chip">{chip}</span>
                    ))}
                  </div>
                  <div className="sgc-group-actions">
                    <button
                      type="button"
                      className="sgc-focus-btn"
                      onClick={() => setSpotlightGroupId(g.id)}
                    >
                      投影聚焦
                    </button>
                    <button type="button" className="sgc-remove-btn" onClick={() => removeGroup(g.id)}>
                      移除
                    </button>
                  </div>
                </article>
              )
            })}
            {groups.length < MAX_GROUPS && (
              <button
                type="button"
                className="sgc-add-slot"
                onClick={() => setImportOpen(true)}
              >
                <strong>+ 导入小组方案</strong>
                <span>还可添加 {MAX_GROUPS - groups.length} 组</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* 同屏多组叠加 SVG 图表 */}
      <section className="sgc-chart-card" aria-labelledby="sgc-chart-title">
        <div className="sgc-chart-head">
          <h3 id="sgc-chart-title">多组模型同屏叠加图 · {caseData.title}</h3>
          {caseData.id === 'senior-growth' && (
            <div className="sgc-mode-switch" role="group" aria-label="增长模型叠加视图">
              <button
                type="button"
                className={'sgc-mode-btn' + (growthMode === 'exp' ? ' is-active' : '')}
                onClick={() => setGrowthMode('exp')}
              >
                指数曲线对比
              </button>
              <button
                type="button"
                className={'sgc-mode-btn' + (growthMode === 'lin' ? ' is-active' : '')}
                onClick={() => setGrowthMode('lin')}
              >
                线性曲线对比
              </button>
              <button
                type="button"
                className={'sgc-mode-btn' + (growthMode === 'both' ? ' is-active' : '')}
                onClick={() => setGrowthMode('both')}
              >
                指数 + 线性同屏
              </button>
            </div>
          )}
        </div>

        <MultiGroupOverlayChart caseData={caseData} compared={compared} growthMode={growthMode} />

        <div className="sgc-legend" aria-label="图表图例">
          {compared.map((item) => (
            <span key={item.group.id} className="sgc-legend-item">
              <GroupSwatch styleIndex={item.group.styleIndex} />
              <span>{item.group.groupName}</span>
            </span>
          ))}
          {(caseData.id === 'senior-tide' || caseData.id === 'senior-growth' || caseData.id === 'junior-water' || caseData.id === 'senior-cooling') && (
            <>
              <span className="sgc-legend-item">
                <span className="sgc-legend-dot" aria-hidden="true" />
                <span>原始观测点</span>
              </span>
              <span className="sgc-legend-item">
                <span className="sgc-legend-holdout" aria-hidden="true" />
                <span>留作检验 / 对照点</span>
              </span>
            </>
          )}
        </div>
      </section>

      {/* 全班小组量化指标分布与中位数对照 SVG 图 */}
      <GroupDistributionChart
        distribution={distribution}
        activeGroupId={activeGroupId}
        onSelectGroup={setActiveGroupId}
        onSpotlightGroup={(id) => setSpotlightGroupId(id)}
      />

      {/* 客观参数与残差/读数对照表 */}
      <section className="sgc-section" aria-labelledby="sgc-table-title">
        <div className="sgc-section-head">
          <h3 id="sgc-table-title">客观参数与读数对照表</h3>
          <span className="sgc-section-note">仅呈现确定性计算读数与「预测减观测」，不作打分或排序</span>
        </div>
        <div className="sgc-table-wrap">
          {compared.length === 0 ? (
            <div className="sgc-empty">请先勾选至少一个小组以查看客观对照表。</div>
          ) : (
            <table className="sgc-table">
              <thead>
                <tr>
                  <th>对照维度</th>
                  {compared.map((item) => {
                    const isColActive = item.group.id === activeGroupId
                    return (
                      <th
                        key={item.group.id}
                        className={isColActive ? 'is-col-active' : undefined}
                        onClick={() => setActiveGroupId(isColActive ? null : item.group.id)}
                      >
                        <div className="sgc-th-wrap">
                          <span className="sgc-th-group">
                            <GroupSwatch styleIndex={item.group.styleIndex} />
                            <span>{item.group.groupName}</span>
                          </span>
                          <button
                            type="button"
                            className="sgc-th-focus-btn"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSpotlightGroupId(item.group.id)
                            }}
                          >
                            投影聚焦
                          </button>
                        </div>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>模型与参数</td>
                  {compared.map((item) => (
                    <td
                      key={item.group.id}
                      className={item.group.id === activeGroupId ? 'is-col-active' : undefined}
                    >
                      {item.formulaText}
                    </td>
                  ))}
                </tr>
                {compared[0].metrics.map((metric, mIdx) => (
                  <tr key={metric.label}>
                    <td>{metric.label}</td>
                    {compared.map((item) => {
                      const cls = [
                        item.metrics[mIdx]?.highlight ? 'sgc-metric-highlight' : '',
                        item.group.id === activeGroupId ? 'is-col-active' : '',
                      ].filter(Boolean).join(' ')
                      return (
                        <td key={item.group.id} className={cls || undefined}>
                          {item.metrics[mIdx]?.value ?? '—'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 假设·依据·结论并列讲评区 */}
      <section className="sgc-section" aria-labelledby="sgc-discuss-title">
        <div className="sgc-section-head">
          <h3 id="sgc-discuss-title">假设、检验依据与结论并列讲评</h3>
          <span className="sgc-section-note">便于全班围绕不同假设和局限条件展开讨论</span>
        </div>
        {compared.length === 0 ? (
          <div className="sgc-empty">请先勾选至少一个小组以查看文字论述。</div>
        ) : (
          <div className="sgc-discuss-grid">
            {compared.map((item) => (
              <article
                key={item.group.id}
                className="sgc-discuss-card"
                style={{ '--sgc-card-color': item.style.cssVar }}
              >
                <h4>
                  <span>{item.group.groupName}</span>
                  <span className={item.group.isDemo ? 'sgc-demo-badge' : 'sgc-imported-badge'}>
                    {item.group.isDemo ? '课堂示例小组' : '导入方案'}
                  </span>
                </h4>
                <dl className="sgc-discuss-dl">
                  <div>
                    <dt>模型描述</dt>
                    <dd>{item.group.modelDesc || '（未填写）'}</dd>
                  </div>
                  <div>
                    <dt>模型假设</dt>
                    <dd>{item.group.assumptions || '（未填写）'}</dd>
                  </div>
                  <div>
                    <dt>检验依据</dt>
                    <dd>{item.group.evidence || '（未填写）'}</dd>
                  </div>
                  <div>
                    <dt>小组结论</dt>
                    <dd>{item.group.conclusion || '（未填写）'}</dd>
                  </div>
                  {item.group.revisionNote && (
                    <div>
                      <dt>修订记录</dt>
                      <dd>{item.group.revisionNote}</dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 投影聚焦此组全屏弹窗（Portal 挂载至 document.body，完全不透明） */}
      {spotlightIndex >= 0 && (
        <GroupSpotlightModal
          caseData={caseData}
          items={spotlightList}
          activeIndex={spotlightIndex}
          distribution={distribution}
          onClose={() => setSpotlightGroupId(null)}
          onNavigate={(nextIdx) => {
            const next = spotlightList[nextIdx]
            if (next) setSpotlightGroupId(next.group.id)
          }}
        />
      )}
    </section>
  )
}
