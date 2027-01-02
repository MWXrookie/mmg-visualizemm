import React, { createContext, useContext, useId } from 'react'
import {
  linearScale, niceTicks, extendDomain, formatNumber, polylinePath, polylineIntersections, isFiniteNumber,
} from './scale.js'

// 中学板块可复用 SVG 图表组件。颜色全部取自主题变量（--fg、--muted、--border、--accent、--surface），
// 深浅色主题自动跟随；系列之间同时用线型（实线 / 虚线 / 点线）和标记形状（圆 / 方 / 三角）区分，不只靠颜色。
// 桌面端使用；所有组件都是纯展示，不含交互状态。

const ChartContext = createContext(null)

// 系列默认样式：第 1 条实线 + 圆点，第 2 条虚线 + 方块，第 3 条点线 + 三角。
export const SERIES_STYLES = [
  { dash: null, marker: 'circle', color: 'var(--accent)' },
  { dash: '7 5', marker: 'square', color: 'var(--fg)' },
  { dash: '2 4', marker: 'triangle', color: 'var(--muted)' },
]
const STROKE_DASH = { solid: null, dashed: '7 5', dotted: '2 4' }
const MARKER_NAMES = { circle: '圆点标记', square: '方块标记', triangle: '三角标记', none: '' }
const STROKE_NAMES = { solid: '实线', dashed: '虚线', dotted: '点线' }

function strokeName(dash) {
  if (!dash) return 'solid'
  return dash === '2 4' ? 'dotted' : 'dashed'
}

function resolveSeries(series, index) {
  const base = SERIES_STYLES[index % SERIES_STYLES.length]
  const stroke = series.stroke && series.stroke in STROKE_DASH ? series.stroke : strokeName(base.dash)
  return {
    ...series,
    stroke,
    dash: STROKE_DASH[stroke],
    marker: series.marker || base.marker,
    color: series.color || base.color,
  }
}

// 图例文字：如「实线：甲的总价（圆点标记）」，与 v1/v2 中学卡片的图例写法一致。
export function legendText(item) {
  const parts = []
  if (item.stroke) parts.push(STROKE_NAMES[item.stroke] || item.stroke)
  const marker = item.marker && item.marker !== 'none' ? MARKER_NAMES[item.marker] : ''
  return (parts.length ? parts.join('') + '：' : '') + item.label + (marker ? '（' + marker + '）' : '')
}

function Marker({ shape, x, y, color, size = 4.5, filled = true }) {
  if (shape === 'none' || !isFiniteNumber(x) || !isFiniteNumber(y)) return null
  const fill = filled ? 'var(--surface)' : color
  if (shape === 'square') {
    return <rect x={x - size} y={y - size} width={size * 2} height={size * 2} fill={fill} stroke={color} strokeWidth="2" />
  }
  if (shape === 'triangle') {
    const points = [[x, y - size * 1.2], [x + size * 1.1, y + size * 0.8], [x - size * 1.1, y + size * 0.8]]
    return <polygon points={points.map((p) => p.join(',')).join(' ')} fill={fill} stroke={color} strokeWidth="2" />
  }
  return <circle cx={x} cy={y} r={size} fill={fill} stroke={color} strokeWidth="2" />
}

function axisTitle(label, unit) {
  if (!label && !unit) return ''
  return (label || '') + (unit ? '（' + unit + '）' : '')
}

/**
 * 图表外框：viewBox、坐标轴、带单位的轴标题、好看的刻度和淡网格。
 * 子元素可以直接写 SVG，也可以用 useChart() 取得 x(value)、y(value) 两个比例尺。
 */
export function ChartFrame({
  width = 640, height = 360, xDomain = [0, 10], yDomain = [0, 10],
  xLabel = '', yLabel = '', xUnit = '', yUnit = '', tickCount = 6, yTickCount = 5,
  grid = true, nice = true, ariaLabel, title, children, className = '',
}) {
  const titleId = useId()
  const left = 64, right = width - 28, top = 24, bottom = height - 52
  const xNice = nice ? niceTicks(xDomain[0], xDomain[1], tickCount) : null
  const yNice = nice ? niceTicks(yDomain[0], yDomain[1], yTickCount) : null
  const xd = xNice ? xNice.domain : xDomain
  const yd = yNice ? yNice.domain : yDomain
  const x = linearScale(xd, [left, right])
  const y = linearScale(yd, [bottom, top])
  const xTicks = xNice ? xNice.ticks : niceTicks(xd[0], xd[1], tickCount).ticks
  const yTicks = yNice ? yNice.ticks : niceTicks(yd[0], yd[1], yTickCount).ticks
  const context = { x, y, xDomain: x.domain, yDomain: y.domain, left, right, top, bottom, width, height }
  const label = ariaLabel || title || [axisTitle(xLabel, xUnit), axisTitle(yLabel, yUnit)].filter(Boolean).join(' 与 ') + ' 图表'
  return <svg viewBox={'0 0 ' + width + ' ' + height} className={'secondary-chart ' + className} role="img"
    aria-labelledby={titleId} style={{ width: '100%', height: 'auto', display: 'block', fontFamily: 'inherit' }}>
    <title id={titleId}>{label}</title>
    {grid && yTicks.map((tick) => <line key={'gy' + tick} x1={left} x2={right} y1={y(tick)} y2={y(tick)}
      stroke="var(--border)" strokeWidth="1" />)}
    {grid && xTicks.map((tick) => <line key={'gx' + tick} y1={top} y2={bottom} x1={x(tick)} x2={x(tick)}
      stroke="var(--border)" strokeWidth="1" />)}
    <line x1={left} y1={top} x2={left} y2={bottom} stroke="var(--muted)" strokeWidth="1.5" />
    <line x1={left} y1={bottom} x2={right} y2={bottom} stroke="var(--muted)" strokeWidth="1.5" />
    {yTicks.map((tick) => <text key={'ty' + tick} x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{formatNumber(tick)}</text>)}
    {xTicks.map((tick) => <text key={'tx' + tick} x={x(tick)} y={bottom + 18} textAnchor="middle" fontSize="12" fill="var(--muted)">{formatNumber(tick)}</text>)}
    {axisTitle(xLabel, xUnit) && <text x={(left + right) / 2} y={height - 10} textAnchor="middle" fontSize="13" fill="var(--fg)">{axisTitle(xLabel, xUnit)}</text>}
    {axisTitle(yLabel, yUnit) && <text transform={'translate(16 ' + (top + bottom) / 2 + ') rotate(-90)'} textAnchor="middle" fontSize="13" fill="var(--fg)">{axisTitle(yLabel, yUnit)}</text>}
    <ChartContext.Provider value={context}>{children}</ChartContext.Provider>
  </svg>
}

export function useChart() {
  return useContext(ChartContext)
}

/**
 * 阈值 / 参考线：水平（axis="y"，value 为纵坐标）或竖直（axis="x"）虚线，并带明确文字标签。
 * 必须放在 ChartFrame（或使用 ChartFrame 的图表组件）内部。
 */
export function ThresholdMarker({ axis = 'y', value, label, color = 'var(--fg)' }) {
  const chart = useChart()
  if (!chart || !isFiniteNumber(value)) return null
  const { x, y, left, right, top, bottom } = chart
  const text = label ?? ('参考线 ' + formatNumber(value))
  if (axis === 'x') {
    const px = x(value)
    return <g className="secondary-chart-threshold">
      <line x1={px} x2={px} y1={top} y2={bottom} stroke={color} strokeWidth="1.5" strokeDasharray="6 5" />
      <text x={px + 6} y={top + 14} fontSize="12" fill={color}>{text}</text>
    </g>
  }
  const py = y(value)
  return <g className="secondary-chart-threshold">
    <line x1={left} x2={right} y1={py} y2={py} stroke={color} strokeWidth="1.5" strokeDasharray="6 5" />
    <text x={right - 4} y={py - 6} textAnchor="end" fontSize="12" fill={color}>{text}</text>
  </g>
}

/** 统一的图例条：每项显示线型样例、标记形状和文字。items: [{ label, stroke, marker, color, kind }] */
export function ChartLegend({ items = [], className = '' }) {
  if (!items.length) return null
  return <ul className={'secondary-chart-legend ' + className} aria-label="图例"
    style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 20px', listStyle: 'none', margin: '8px 0 0', padding: 0, color: 'var(--muted)', fontSize: 13 }}>
    {items.map((item, index) => {
      const color = item.color || (item.kind === 'threshold' ? 'var(--fg)' : SERIES_STYLES[index % SERIES_STYLES.length].color)
      const dash = item.kind === 'threshold' ? '6 5' : STROKE_DASH[item.stroke] ?? null
      return <li key={(item.label || '') + index} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <svg width="34" height="12" aria-hidden="true" focusable="false">
          {item.kind === 'bar'
            ? <rect x="8" y="1" width="18" height="10" fill={color} opacity="0.85" />
            : <line x1="1" x2="33" y1="6" y2="6" stroke={color} strokeWidth="2.5" strokeDasharray={dash || undefined} />}
          {item.kind !== 'bar' && item.kind !== 'threshold' && <Marker shape={item.marker} x={17} y={6} color={color} size={4} />}
        </svg>
        <span>{item.text || (item.kind === 'threshold' ? (/^虚线[:：]/.test(item.label) ? item.label : '虚线：' + item.label) : item.kind === 'bar' ? item.label : legendText(item))}</span>
      </li>
    })}
  </ul>
}

function domainOf(points, fallback) {
  const xs = points.filter(isFiniteNumber)
  return xs.length ? extendDomain(fallback ?? [Infinity, -Infinity], xs) : (fallback ?? [0, 1])
}

/**
 * 折线图：1–3 条系列。
 * series: [{ id, label, points: [{ x, y }], stroke?: 'solid'|'dashed'|'dotted', marker?: 'circle'|'square'|'triangle'|'none', color? }]
 * highlightIntersection: true 时标出第 1、2 条系列折线在线段内的交点。
 * thresholds: [{ axis, value, label }]
 */
export function LineSeriesChart({
  series = [], xLabel, yLabel, xUnit, yUnit, xDomain, yDomain, ariaLabel, title,
  highlightIntersection = false, intersectionLabel, thresholds = [], legend = true, showPoints = true,
  width, height,
}) {
  const drawn = series.slice(0, 3).map(resolveSeries)
  const allPoints = drawn.flatMap((item) => item.points || [])
  let xd = xDomain || domainOf(allPoints.map((p) => p?.x))
  let yd = yDomain || domainOf([...allPoints.map((p) => p?.y), ...thresholds.filter((t) => t.axis !== 'x').map((t) => t.value)])
  if (!yDomain && yd[0] > 0 && yd[0] <= (yd[1] - yd[0])) yd = [0, yd[1]]
  const intersections = highlightIntersection && drawn.length >= 2
    ? polylineIntersections(drawn[0].points, drawn[1].points)
    : []
  const summary = drawn.map((item) => item.label).join('、')
  return <figure className="secondary-chart-figure" style={{ margin: 0 }}>
    <ChartFrame width={width} height={height} xDomain={xd} yDomain={yd} xLabel={xLabel} yLabel={yLabel}
      xUnit={xUnit} yUnit={yUnit} ariaLabel={ariaLabel || title || ('折线图：' + summary)} title={title}>
      <LineSeriesBody drawn={drawn} showPoints={showPoints} intersections={intersections} intersectionLabel={intersectionLabel} />
      {thresholds.map((item, index) => <ThresholdMarker key={index} {...item} />)}
    </ChartFrame>
    {legend && <ChartLegend items={[
      ...drawn.map((item) => ({ label: item.label, stroke: item.stroke, marker: showPoints ? item.marker : 'none', color: item.color })),
      ...thresholds.map((item) => ({ label: item.label ?? ('参考线 ' + formatNumber(item.value)), kind: 'threshold' })),
    ]} />}
  </figure>
}

function LineSeriesBody({ drawn, showPoints, intersections, intersectionLabel }) {
  const chart = useChart()
  if (!chart) return null
  const { x, y } = chart
  return <g>
    {drawn.map((item, index) => {
      const pixels = (item.points || []).map((p) => (p && isFiniteNumber(p.x) && isFiniteNumber(p.y) ? [x(p.x), y(p.y)] : null))
      return <g key={item.id ?? index}>
        <path d={polylinePath(pixels)} fill="none" stroke={item.color} strokeWidth="2.5"
          strokeDasharray={item.dash || undefined} strokeLinejoin="round" />
        {showPoints && pixels.map((p, i) => p && <Marker key={i} shape={item.marker} x={p[0]} y={p[1]} color={item.color} />)}
      </g>
    })}
    {intersections.map((hit, index) => <g key={'i' + index} className="secondary-chart-intersection">
      <circle cx={x(hit.x)} cy={y(hit.y)} r="7" fill="none" stroke="var(--accent)" strokeWidth="2" />
      <text x={x(hit.x) + 10} y={y(hit.y) - 10} fontSize="12" fill="var(--fg)">
        {intersectionLabel ?? ('交点（' + formatNumber(hit.x) + '，' + formatNumber(hit.y) + '）')}
      </text>
    </g>)}
  </g>
}

/**
 * 分类柱状图。
 * data: [{ label, value }] 或分组 data: [{ label, values: [v1, v2] }] + seriesLabels: ['甲', '乙']
 * threshold: { value, label } 画一条水平虚线参考线。
 */
export function CompareBarChart({
  data = [], seriesLabels, xLabel, yLabel, yUnit, ariaLabel, title, threshold, legend = true, width = 640, height = 340,
}) {
  const grouped = data.some((item) => Array.isArray(item.values))
  const names = grouped ? (seriesLabels || data.flatMap((item) => item.values).map((_, i) => '系列 ' + (i + 1)).filter((v, i, a) => a.indexOf(v) === i)) : []
  const values = data.flatMap((item) => (grouped ? item.values : [item.value])).filter(isFiniteNumber)
  if (threshold && isFiniteNumber(threshold.value)) values.push(threshold.value)
  const maxValue = Math.max(0, ...values)
  const minValue = Math.min(0, ...values)
  const yNice = niceTicks(minValue, maxValue === minValue ? minValue + 1 : maxValue, 5)
  const left = 64, right = width - 28, top = 24, bottom = height - 52
  const y = linearScale(yNice.domain, [bottom, top])
  const slot = data.length ? (right - left) / data.length : right - left
  const groupCount = grouped ? Math.max(1, names.length) : 1
  const barWidth = Math.min(56, (slot * 0.7) / groupCount)
  const colorOf = (index) => SERIES_STYLES[index % SERIES_STYLES.length].color
  const zero = y(0)
  const summary = data.map((item) => item.label + ' ' + (grouped ? item.values.map((v, i) => (names[i] || '') + ' ' + formatNumber(v)).join('，') : formatNumber(item.value))).join('；')
  const titleId = 'bar-' + useId().replace(/:/g, '')
  return <figure className="secondary-chart-figure" style={{ margin: 0 }}>
    <svg viewBox={'0 0 ' + width + ' ' + height} className="secondary-chart" role="img" aria-labelledby={titleId}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: 'inherit' }}>
      <title id={titleId}>{ariaLabel || title || ('柱状图' + (yLabel ? '：' + axisTitle(yLabel, yUnit) : '') + '。' + summary)}</title>
      {yNice.ticks.map((tick) => <g key={tick}>
        <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" />
        <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{formatNumber(tick)}</text>
      </g>)}
      <line x1={left} y1={top} x2={left} y2={bottom} stroke="var(--muted)" strokeWidth="1.5" />
      <line x1={left} y1={zero} x2={right} y2={zero} stroke="var(--muted)" strokeWidth="1.5" />
      {data.map((item, index) => {
        const center = left + slot * (index + 0.5)
        const vals = grouped ? item.values : [item.value]
        return <g key={item.label + index}>
          {vals.map((value, k) => {
            if (!isFiniteNumber(value)) return null
            const bx = center - (barWidth * vals.length) / 2 + barWidth * k
            const topY = Math.min(y(value), zero)
            const h = Math.abs(zero - y(value))
            return <g key={k}>
              <rect x={bx + 2} y={topY} width={Math.max(1, barWidth - 4)} height={h} fill={grouped ? colorOf(k) : colorOf(0)} opacity="0.85"
                stroke={grouped && k === 1 ? 'var(--fg)' : 'none'} strokeDasharray={grouped && k === 1 ? '4 3' : undefined} />
              <text x={bx + barWidth / 2} y={value >= 0 ? topY - 6 : topY + h + 14} textAnchor="middle" fontSize="12" fill="var(--fg)">{formatNumber(value)}</text>
            </g>
          })}
          <text x={center} y={bottom + 18} textAnchor="middle" fontSize="12" fill="var(--muted)">{item.label}</text>
        </g>
      })}
      {threshold && isFiniteNumber(threshold.value) && <g className="secondary-chart-threshold">
        <line x1={left} x2={right} y1={y(threshold.value)} y2={y(threshold.value)} stroke="var(--fg)" strokeWidth="1.5" strokeDasharray="6 5" />
        <text x={right - 4} y={y(threshold.value) - 6} textAnchor="end" fontSize="12" fill="var(--fg)">{threshold.label ?? ('参考线 ' + formatNumber(threshold.value))}</text>
      </g>}
      {axisTitle(yLabel, yUnit) && <text transform={'translate(16 ' + (top + bottom) / 2 + ') rotate(-90)'} textAnchor="middle" fontSize="13" fill="var(--fg)">{axisTitle(yLabel, yUnit)}</text>}
      {xLabel && <text x={(left + right) / 2} y={height - 10} textAnchor="middle" fontSize="13" fill="var(--fg)">{xLabel}</text>}
    </svg>
    {legend && <ChartLegend items={[
      ...(grouped ? names.map((name, k) => ({ label: name, kind: 'bar', color: colorOf(k) })) : []),
      ...(threshold ? [{ label: threshold.label ?? ('参考线 ' + formatNumber(threshold.value)), kind: 'threshold' }] : []),
    ]} />}
  </figure>
}
