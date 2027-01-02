import React, { useState } from 'react'
import { RatioScaleDemo, SampleBiasDemo, OptimizationTradeoffDemo, PeriodicPhaseDemo } from './demos-v5.jsx'
import {
  QuadraticDomainExtremumDemo,
  LinearTrendResidualDemo,
  ConditionalProbabilityBaseRateDemo,
  CentralTendencyOutliersDemo,
  FrequencyProbabilityEstimateDemo,
  ExtrapolationBoundaryDemo,
} from './demos-extended.jsx'
import {
  RangeAndSpreadDemo,
  UnitDimensionalCheckDemo,
  OrderedEnumerationDemo,
} from './demos-extended-junior2.jsx'
import {
  ExpectedValueVsRiskDemo,
  CorrelationNotCausationDemo,
  DiscreteVsContinuousRoundingDemo,
} from './demos-extended-senior2.jsx'
import { DEMO_KEYS, PERIOD_SAMPLES, PERIOD_STEP_HOURS, PERIOD_FIRST_MARK, observedPeaks, describeSecondMark, TIERED, tieredCost, GROWTH, linearValue, exponentialValue } from './demos.js'
import { SketchGrid, LuminousPoint, CalloutPill, CrosshairOverlay, useSvgPointer, clamp } from './sketches/SketchKit.jsx'
import './sketches/sketches.css'

// 中学互动示例组件（Live Sketches 2.0）。每个组件接收 { card, option, value, view, setView }：
// - option：选项按钮当前选中的下标（卡片有 options 时）
// - value：滑块当前值（卡片有 control 时）
// - view / setView：示例自己的附加状态（如周期卡的曲线类型），「恢复初始状态」会把它清回 {}

const fmtNum = (value) => String(Math.round(value * 100) / 100)

function niceTicks(maxVal, count = 4) {
  if (maxVal <= 0) return [0, 1]
  const raw = maxVal / count
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / pow
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * pow
  const ticks = []
  for (let v = 0; v <= maxVal + step * 0.01; v += step) {
    ticks.push(Math.round(v * 1000) / 1000)
  }
  return ticks
}

// ---------- 1 / 3 / 9：数值对比与阈值判断 SVG 互动图 ----------
function Comparison({ result, referenceMax }) {
  const { labels, values, unit, answer, threshold } = result
  const rawMin = Math.min(0, threshold ?? 0, ...values)
  const rawMax = Math.max(referenceMax, threshold ?? 0, ...values, 1)
  const hasNeg = rawMin < 0
  let axisMin = 0
  let axisMax = rawMax
  let ticks = niceTicks(rawMax, 4)
  if (hasNeg) {
    const posTicks = niceTicks(Math.max(rawMax, 1), 3)
    const negTicks = niceTicks(Math.abs(rawMin), 3)
    axisMax = Math.max(rawMax, posTicks[posTicks.length - 1] || rawMax)
    axisMin = -Math.max(Math.abs(rawMin), negTicks[negTicks.length - 1] || Math.abs(rawMin))
    ticks = [...negTicks.slice(1).reverse().map((t) => -t), 0, ...posTicks.slice(1)]
  } else {
    axisMax = Math.max(rawMax, ticks[ticks.length - 1] || rawMax)
  }
  const span = Math.max(1e-6, axisMax - axisMin)

  const viewW = 420
  const rowH = 40
  const topY = 34
  const bottomPad = 36
  const viewH = topY + labels.length * rowH + bottomPad
  const x0 = 112
  const x1 = 384
  const y0 = topY - 6
  const y1 = topY + labels.length * rowH - 4
  const px = (v) => x0 + clamp((v - axisMin) / span, 0, 1) * (x1 - x0)
  const zeroX = px(0)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: 12, x1: viewW - 12, y0: y0, y1: y1 })
  const hoveredIdx = hover
    ? clamp(Math.floor((hover.sy - topY) / rowH), 0, labels.length - 1)
    : -1

  return <div className="secondary-comparison">
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={labels.map((l, i) => l + ' ' + values[i] + ' ' + unit).join('，') + (threshold != null ? '，界线 ' + threshold + ' ' + unit : '')}
      {...handlers}
    >
      <SketchGrid
        x0={x0} x1={x1} y0={y0} y1={y1}
        majorX={ticks.map(px)}
      />
      <line x1={zeroX} x2={zeroX} y1={y0} y2={y1} className="sk-axis" />
      <line x1={x0} x2={x1} y1={y1} y2={y1} className="sk-axis" />
      {ticks.map((t) => (
        <text key={t} x={px(t)} y={y1 + 16} textAnchor="middle" className="kc-plot-label sk-tick-label">{t}</text>
      ))}
      <text x={x1} y={viewH - 6} textAnchor="end" className="sk-axis-title">单位：{unit}</text>
      <text x={x0} y="16" className="kc-plot-label sk-axis-title">对比项读数</text>

      {labels.map((label, index) => {
        const val = values[index]
        const cy = topY + index * rowH + rowH / 2 - 4
        const barH = 18
        const valX = px(val)
        const barLeft = Math.min(zeroX, valX)
        const barW = Math.max(3, Math.abs(valX - zeroX))
        const isNeg = val < 0
        const isAlt = index % 2 === 1
        const isHovered = hoveredIdx === index
        const labelX = isNeg
          ? Math.max(x0 + 4, barLeft - 6)
          : Math.min(barLeft + barW + 7, x1 - 4)
        const labelAnchor = isNeg
          ? (barLeft - 52 < x0 ? 'start' : 'end')
          : (barLeft + barW + 52 > x1 ? 'end' : 'start')
        return (
          <g key={label}>
            {isHovered && (
              <rect x={8} y={cy - barH / 2 - 6} width={viewW - 16} height={barH + 12} rx="7" className="sk-bar-row-hover" />
            )}
            <text x={x0 - 10} y={cy + 4} textAnchor="end" className="kc-plot-label">{label}</text>
            <rect x={x0} y={cy - barH / 2} width={x1 - x0} height={barH} rx="5" className="sk-bar-track" />
            <rect
              x={barLeft}
              y={cy - barH / 2}
              width={barW}
              height={barH}
              rx="5"
              className={(isAlt || isNeg ? 'sk-bar-fill-alt' : 'sk-bar-fill') + ' sk-anim'}
            />
            <text
              x={labelX}
              y={cy + 4}
              textAnchor={labelAnchor}
              className="kc-plot-label sk-halo-label"
            >
              {fmtNum(val)} {unit}
            </text>
          </g>
        )
      })}

      {threshold != null && (
        <g>
          <line x1={px(threshold)} x2={px(threshold)} y1={y0} y2={y1} className="sk-threshold-glow sk-anim" />
          <line x1={px(threshold)} x2={px(threshold)} y1={y0} y2={y1} className="sk-threshold-line sk-anim" />
          <text
            x={clamp(px(threshold), x0 + 48, x1 - 48)}
            y="16"
            textAnchor="middle"
            className="sk-badge-signal sk-halo-label"
          >
            界线 {fmtNum(threshold)} {unit}
          </text>
        </g>
      )}

      {hoveredIdx >= 0 && (() => {
        const val = values[hoveredIdx]
        const cy = topY + hoveredIdx * rowH + rowH / 2 - 4
        const lines = ['读数：' + fmtNum(val) + ' ' + unit]
        if (threshold != null) {
          const diff = val - threshold
          lines.push('与界线差：' + (diff >= 0 ? '+' : '') + fmtNum(diff) + ' ' + unit)
        } else if (values.length === 2) {
          const other = values[1 - hoveredIdx]
          const diff = val - other
          lines.push('较另一项：' + (diff >= 0 ? '+' : '') + fmtNum(diff) + ' ' + unit)
        }
        // 将读数胶囊锚定在条形图文字读数相反一侧，避免遮挡如「90 元」数值标签
        const anchorX = Math.max(x0 + 18, px(val) - 24)
        const anchorY = hoveredIdx === 0 ? Math.min(y1 - 8, cy + 52) : Math.max(y0 + 10, cy - 16)
        return (
          <CrosshairOverlay
            x={px(val)}
            y={cy}
            calloutAnchorX={anchorX}
            calloutAnchorY={anchorY}
            bounds={{ x0, x1, y0, y1 }}
            viewW={viewW}
            viewH={viewH}
            title={labels[hoveredIdx]}
            lines={lines}
            dots={[{ x: px(val), y: cy, variant: hoveredIdx % 2 === 1 ? 'series-b' : 'primary' }]}
            showHorizontal={false}
          />
        )
      })()}
    </svg>
    <p role="status">{answer}</p>
    {threshold != null && (
      <ul className="secondary-legend secondary-line-legend" aria-label="图例">
        <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />虚线：题设界线 {threshold} {unit}</li>
      </ul>
    )}
  </div>
}

function ComparisonDemo({ card, option }) {
  const result = card.results?.[option]
  if (!result) return null
  const referenceMax = Math.max(1, ...card.results.filter((item) => item.unit === result.unit).flatMap((item) => item.values))
  return <Comparison result={result} referenceMax={referenceMax} />
}

// ---------- 2：一次函数与图像交点（采购总价） ----------
function PurchaseGraph({ quantity }) {
  const viewW = 420
  const viewH = 248
  const bounds = { x0: 48, x1: 388, y0: 30, y1: 196 }
  const x = (amount) => bounds.x0 + (amount / 50) * (bounds.x1 - bounds.x0)
  const y = (price) => bounds.y1 - (price / 210) * (bounds.y1 - bounds.y0)
  const invX = (sx) => clamp(Math.round(((sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 50), 0, 50)

  const quotes = [4 * quantity, 3 * quantity + 30]
  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverQ = hover ? invX(hover.sx) : null
  const hoverA = hoverQ !== null ? 4 * hoverQ : null
  const hoverB = hoverQ !== null ? 3 * hoverQ + 30 : null

  return <>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'采购 ' + quantity + ' 斤，甲 ' + quotes[0] + ' 元，乙 ' + quotes[1] + ' 元'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 10, 20, 30, 40, 50].map(x)}
        minorX={[5, 15, 25, 35, 45].map(x)}
        majorY={[0, 50, 100, 150, 200].map(y)}
        minorY={[25, 75, 125, 175].map(y)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="19" className="kc-plot-label sk-axis-title">总价 / 元</text>
      <text x={bounds.x1} y="236" textAnchor="end" className="kc-plot-label sk-axis-title">采购量 / 斤</text>
      {[0, 10, 20, 30, 40, 50].map((amount) => (
        <text key={amount} x={x(amount)} y="216" textAnchor="middle" className="kc-plot-label sk-tick-label">{amount}</text>
      ))}
      {[0, 50, 100, 150, 200].map((price) => (
        <text key={price} x={bounds.x0 - 8} y={y(price) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{price}</text>
      ))}

      {/* 发光底层 + 一次函数曲线 */}
      <path d={'M ' + x(0) + ' ' + y(0) + ' L ' + x(50) + ' ' + y(200)} className="sk-curve-glow" />
      <path d={'M ' + x(0) + ' ' + y(30) + ' L ' + x(50) + ' ' + y(180)} className="sk-curve-glow-b" />
      <line x1={x(0)} y1={y(0)} x2={x(50)} y2={y(200)} className="kc-plot-goal" />
      <line x1={x(0)} y1={y(30)} x2={x(50)} y2={y(180)} className="sk-series-b" />

      {/* 固定交点 (30, 120) 标记 */}
      <LuminousPoint cx={x(30)} cy={y(120)} r={4.5} variant="signal" />
      <text x={x(30) - 8} y={y(120) - 10} textAnchor="end" className="sk-badge-signal sk-halo-label">交点 (30, 120)</text>

      {/* 当前滑块位置引导线与双点 */}
      <line x1={x(quantity)} y1={bounds.y0} x2={x(quantity)} y2={bounds.y1} className="kc-plot-guide sk-anim" />
      <LuminousPoint cx={x(quantity)} cy={y(quotes[0])} r={5} variant="primary" />
      <rect x={x(quantity) - 4.5} y={y(quotes[1]) - 4.5} width="9" height="9" rx="1.5" className="sk-point-b sk-anim" />

      <text x={x(50) + 6} y={y(200) + 4} className="kc-plot-label sk-halo-label">甲</text>
      <text x={x(50) + 6} y={y(180) + 4} className="kc-plot-label sk-halo-label">乙</text>

      {hoverQ !== null && (
        <CrosshairOverlay
          x={x(hoverQ)}
          y={y(hoverA)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'采购量 x = ' + hoverQ + ' 斤'}
          lines={[
            '甲：' + hoverA + ' 元',
            '乙：' + hoverB + ' 元',
            hoverA === hoverB ? '两家相等（交点）' : '差价：' + Math.abs(hoverA - hoverB) + ' 元',
          ]}
          dots={[
            { x: x(hoverQ), y: y(hoverA), variant: 'primary', r: 4 },
            { x: x(hoverQ), y: y(hoverB), variant: 'series-b', r: 4 },
          ]}
        />
      )}
    </svg>
    <p className="demo-note" role="status">买 {quantity} 斤，甲 {quotes[0]} 元，乙 {quotes[1]} 元。{quotes[0] === quotes[1] ? '两家总价相同。' : quotes[0] < quotes[1] ? '甲总价更低。' : '乙总价更低。'}</p>
    <ul className="secondary-legend secondary-line-legend" aria-label="线型图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：甲的总价（圆点标记）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：乙的总价（方块标记）</li>
    </ul>
  </>
}

// ---------- 7：约束与可行解（预算与最低数量双约束） ----------
function BudgetComparison({ budget }) {
  const plans = [
    { name: '甲', quantity: 26, price: 95 },
    { name: '乙', quantity: 30, price: 110 },
    { name: '丙', quantity: 36, price: 135 },
  ]
  const viewW = 420
  const viewH = 196
  const x0 = 114
  const x1 = 388
  const y0 = 30
  const y1 = 152
  const rowH = 38
  const maxPrice = 160
  const px = (p) => x0 + clamp(p / maxPrice, 0, 1) * (x1 - x0)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: 10, x1: viewW - 10, y0, y1 })
  const hoveredIdx = hover ? clamp(Math.floor((hover.sy - y0 - 4) / rowH), 0, plans.length - 1) : -1

  return <div className="secondary-comparison">
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'预算上限 ' + budget + ' 元，甲 26 份 95 元，乙 30 份 110 元，丙 36 份 135 元。'}
      {...handlers}
    >
      {/* 可行预算区域柔和底色 */}
      <rect x={x0} y={y0} width={Math.max(0, px(budget) - x0)} height={y1 - y0} className="sk-zone-tint sk-anim" />
      <SketchGrid
        x0={x0} x1={x1} y0={y0} y1={y1}
        majorX={[0, 40, 80, 120, 160].map(px)}
        minorX={[20, 60, 100, 140].map(px)}
      />
      <line x1={x0} x2={x0} y1={y0} y2={y1} className="sk-axis" />
      <line x1={x0} x2={x1} y1={y1} y2={y1} className="sk-axis" />
      {[0, 40, 80, 120, 160].map((v) => (
        <text key={v} x={px(v)} y={y1 + 17} textAnchor="middle" className="kc-plot-label sk-tick-label">{v}</text>
      ))}
      <text x={10} y="18" className="kc-plot-label sk-axis-title">方案（需 ≥ 30 份且 ≤ 预算）</text>
      <text x={x1} y={viewH - 6} textAnchor="end" className="sk-axis-title">总价 / 元</text>

      {plans.map(({ name, quantity, price }, idx) => {
        const qtyOk = quantity >= 30
        const priceOk = price <= budget
        const feasible = qtyOk && priceOk
        const status = feasible ? '可行' : !qtyOk ? '数量不足' : '超预算'
        const cy = y0 + 22 + idx * rowH
        const barH = 18
        const barW = Math.max(4, px(price) - x0)
        const fillClass = feasible ? 'sk-bar-fill' : !qtyOk ? 'sk-bar-fill-warn' : 'sk-bar-fill-err'
        return (
          <g key={name}>
            {hoveredIdx === idx && (
              <rect x={8} y={cy - barH / 2 - 5} width={viewW - 16} height={barH + 10} rx="7" className="sk-bar-row-hover" />
            )}
            <text x={x0 - 10} y={cy + 4} textAnchor="end" className="kc-plot-label">{name} · {quantity} 份</text>
            <rect x={x0} y={cy - barH / 2} width={x1 - x0} height={barH} rx="5" className="sk-bar-track" />
            <rect x={x0} y={cy - barH / 2} width={barW} height={barH} rx="5" className={fillClass + ' sk-anim'} />
            <text
              x={Math.min(x0 + barW + 7, x1 - 4)}
              y={cy + 4}
              textAnchor={x0 + barW + 74 > x1 ? 'end' : 'start'}
              className="kc-plot-label sk-halo-label"
            >
              {price} 元 · {status}
            </text>
          </g>
        )
      })}

      {/* 发光预算上限线 */}
      <line x1={px(budget)} x2={px(budget)} y1={y0} y2={y1} className="sk-threshold-glow sk-anim" />
      <line x1={px(budget)} x2={px(budget)} y1={y0} y2={y1} className="sk-threshold-line sk-anim" />
      <text x={clamp(px(budget), x0 + 48, x1 - 48)} y="18" textAnchor="middle" className="sk-badge-signal sk-halo-label">
        预算 {budget} 元
      </text>

      {hoveredIdx >= 0 && (() => {
        const p = plans[hoveredIdx]
        const cy = y0 + 22 + hoveredIdx * rowH
        const qtyDiff = p.quantity - 30
        const budgetDiff = budget - p.price
        return (
          <CrosshairOverlay
            x={px(p.price)}
            y={cy}
            bounds={{ x0, x1, y0, y1 }}
            viewW={viewW}
            viewH={viewH}
            title={'方案' + p.name + '（' + p.quantity + ' 份 / ' + p.price + ' 元）'}
            lines={[
              '数量约束：' + (qtyDiff >= 0 ? '满足（+' + qtyDiff + ' 份）' : '不足（少 ' + Math.abs(qtyDiff) + ' 份）'),
              '预算约束：' + (budgetDiff >= 0 ? '满足（余 ' + budgetDiff + ' 元）' : '超支 ' + Math.abs(budgetDiff) + ' 元'),
            ]}
            dots={[{ x: px(p.price), y: cy, variant: p.quantity >= 30 && p.price <= budget ? 'primary' : 'signal' }]}
            showHorizontal={false}
          />
        )
      })()}
    </svg>
    <p className="demo-note" role="status">
      预算 {budget} 元。数量至少为 30 的方案才可行：
      {plans.map(({ name, quantity, price }) => name + '（' + (quantity >= 30 && price <= budget ? '可行' : quantity < 30 ? '数量不足' : '超预算') + '）').join('、')}。
    </p>
    <p className="secondary-legend"><i aria-hidden="true" />虚线：当前预算上限 {budget} 元</p>
  </div>
}

// ---------- 8：周期和周期性 ----------
function PeriodGraph({ interval, regular, onRegularChange }) {
  const heights = regular ? PERIOD_SAMPLES.regular : PERIOD_SAMPLES.irregular
  const peaks = observedPeaks(heights)
  const peakText = '峰值在第 ' + peaks.join('、').replace(/、(d+)$/, ' 和第 $1') + ' 小时'

  const viewW = 420
  const viewH = 232
  const bounds = { x0: 44, x1: 388, y0: 34, y1: 180 }
  const x = (hour) => bounds.x0 + (hour / 16) * (bounds.x1 - bounds.x0)
  const y = (height) => bounds.y1 - ((height - 1) / 2.2) * (bounds.y1 - bounds.y0)
  const secondMark = PERIOD_FIRST_MARK + interval

  const polyPoints = heights.map((height, index) => x(index * PERIOD_STEP_HOURS) + ',' + y(height)).join(' ')
  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)

  let hoverHour = null
  let hoverHeight = null
  if (hover) {
    const rawHour = clamp(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 16, 0, 16)
    const snappedIdx = clamp(Math.round(rawHour / PERIOD_STEP_HOURS), 0, heights.length - 1)
    hoverHour = snappedIdx * PERIOD_STEP_HOURS
    hoverHeight = heights[snappedIdx]
  }

  return <>
    <div className="demo-controls" role="group" aria-label="选择变化规律">
      <button type="button" className={'btn btn-sm ' + (regular ? 'btn-primary' : 'btn-ghost')}
        aria-pressed={regular} onClick={() => onRegularChange(true)}>规则重复</button>
      <button type="button" className={'btn btn-sm ' + (!regular ? 'btn-primary' : 'btn-ghost')}
        aria-pressed={!regular} onClick={() => onRegularChange(false)}>不等间隔起伏</button>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'模拟水位折线，' + peakText + '。标线相隔 ' + interval + ' 小时。'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 4, 8, 12, 16].map(x)}
        minorX={[2, 6, 10, 14].map(x)}
        majorY={[1, 2, 3].map(y)}
        minorY={[1.5, 2.5].map(y)}
      />
      {/* 两条标线间的周期跨度柔和区段 */}
      <rect
        x={x(PERIOD_FIRST_MARK)}
        y={bounds.y0}
        width={Math.max(0, x(secondMark) - x(PERIOD_FIRST_MARK))}
        height={bounds.y1 - bounds.y0}
        className="sk-zone-signal sk-anim"
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="19" className="kc-plot-label sk-axis-title">水位 / 米</text>
      <text x={bounds.x1} y="222" textAnchor="end" className="kc-plot-label sk-axis-title">时间 / 小时</text>
      {[1, 2, 3].map((height) => (
        <text key={height} x={bounds.x0 - 8} y={y(height) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{height}</text>
      ))}

      {/* 发光底层 + 折线 */}
      <polyline points={polyPoints} className="sk-curve-glow" />
      <polyline points={polyPoints} className="kc-plot-goal" />

      {/* 标线与跨度标签 */}
      <line x1={x(PERIOD_FIRST_MARK)} x2={x(PERIOD_FIRST_MARK)} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide" />
      <line x1={x(secondMark)} x2={x(secondMark)} y1={bounds.y0} y2={bounds.y1} className="sk-threshold-glow sk-anim" />
      <line x1={x(secondMark)} x2={x(secondMark)} y1={bounds.y0} y2={bounds.y1} className="sk-threshold-line sk-anim" />
      <text
        x={(x(PERIOD_FIRST_MARK) + x(secondMark)) / 2}
        y={bounds.y0 - 8}
        textAnchor="middle"
        className="sk-badge-signal sk-halo-label"
      >
        间隔 Δt = {interval} 小时
      </text>

      {heights.map((height, index) => {
        const hour = index * PERIOD_STEP_HOURS
        const isPeak = peaks.includes(hour)
        return (
          <g key={index}>
            {isPeak ? (
              <LuminousPoint cx={x(hour)} cy={y(height)} r={4.5} variant="signal" />
            ) : (
              <circle cx={x(hour)} cy={y(height)} r="3.8" className="kc-plot-point" />
            )}
            <text x={x(hour)} y="201" textAnchor="middle" className="kc-plot-label sk-tick-label">{hour}</text>
          </g>
        )
      })}

      {hoverHour !== null && (
        <CrosshairOverlay
          x={x(hoverHour)}
          y={y(hoverHeight)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'第 ' + hoverHour + ' 小时'}
          lines={[
            '水位：' + fmtNum(hoverHeight) + ' 米',
            peaks.includes(hoverHour) ? '当前为观测峰值' : '距首峰：' + (hoverHour - PERIOD_FIRST_MARK) + ' 小时',
          ]}
          dots={[{ x: x(hoverHour), y: y(hoverHeight), variant: peaks.includes(hoverHour) ? 'signal' : 'primary', r: 4.5 }]}
        />
      )}
    </svg>
    <p className="demo-note" role="status">标线相隔 {interval} 小时。{regular
      ? interval === 8 ? '两条标线对齐相邻的两个观测峰。' : '第二条标线尚未对齐下一个观测峰。'
      : describeSecondMark(heights, secondMark)}</p>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：模拟水位变化</li>
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />橙色点：观测波峰</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：第二条标线（第 {secondMark} 时）</li>
    </ul>
  </>
}

function PeriodDemo({ value, view, setView }) {
  const regular = view.regular ?? true
  return <PeriodGraph interval={value} regular={regular} onRegularChange={(next) => setView({ ...view, regular: next })} />
}

// ---------- 4：分段计费与转折点 ----------
function TieredPricingDemo({ value }) {
  const cost = tieredCost(value)
  const viewW = 420
  const viewH = 240
  const bounds = { x0: 48, x1: 390, y0: 28, y1: 192 }
  const x = (usage) => bounds.x0 + (usage / 40) * (bounds.x1 - bounds.x0)
  const y = (price) => bounds.y1 - (price / 160) * (bounds.y1 - bounds.y0)
  const points = [0, TIERED.breakPoint, 40].map((usage) => x(usage) + ',' + y(tieredCost(usage).total)).join(' ')
  const breakCost = tieredCost(TIERED.breakPoint).total

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverUsage = hover ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 40), 0, 40) : null
  const hoverCost = hoverUsage !== null ? tieredCost(hoverUsage) : null

  return <>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'用水量 ' + value + ' 吨，总价 ' + fmtNum(cost.total) + ' 元。转折点在 20 吨。'}
      {...handlers}
    >
      {/* 第二档计费区间柔和着色 */}
      <rect
        x={x(TIERED.breakPoint)}
        y={bounds.y0}
        width={x(40) - x(TIERED.breakPoint)}
        height={bounds.y1 - bounds.y0}
        className="sk-zone-signal"
      />
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 10, 20, 30, 40].map(x)}
        minorX={[5, 15, 25, 35].map(x)}
        majorY={[0, 50, 100, 150].map(y)}
        minorY={[25, 75, 125].map(y)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="18" className="kc-plot-label sk-axis-title">总价 / 元</text>
      <text x={bounds.x1} y="230" textAnchor="end" className="kc-plot-label sk-axis-title">用水量 / 吨</text>
      {[0, 10, 20, 30, 40].map((usage) => (
        <text key={usage} x={x(usage)} y="211" textAnchor="middle" className="kc-plot-label sk-tick-label">{usage}</text>
      ))}
      {[0, 50, 100, 150].map((price) => (
        <text key={price} x={bounds.x0 - 8} y={y(price) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{price}</text>
      ))}

      {/* 转折点引导线与标记 */}
      <line x1={x(TIERED.breakPoint)} x2={x(TIERED.breakPoint)} y1={bounds.y0} y2={bounds.y1} className="sk-threshold-glow" />
      <line x1={x(TIERED.breakPoint)} x2={x(TIERED.breakPoint)} y1={bounds.y0} y2={bounds.y1} className="sk-threshold-line" />
      <text x={x(TIERED.breakPoint) + 6} y={bounds.y0 + 14} className="sk-badge-signal sk-halo-label">转折点 20 吨（第二档起）</text>

      {/* 发光底层 + 分段折线 */}
      <polyline points={points} className="sk-curve-glow" />
      <polyline points={points} className="kc-plot-goal" />
      <LuminousPoint cx={x(TIERED.breakPoint)} cy={y(breakCost)} r={4.2} variant="signal" />
      <LuminousPoint cx={x(value)} cy={y(cost.total)} r={5.2} variant="primary" />

      {hoverUsage !== null && hoverCost && (
        <CrosshairOverlay
          x={x(hoverUsage)}
          y={y(hoverCost.total)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'用水量 ' + hoverUsage + ' 吨'}
          lines={[
            '总价：' + fmtNum(hoverCost.total) + ' 元',
            hoverUsage <= TIERED.breakPoint
              ? '一档单价：' + TIERED.firstPrice + ' 元/吨'
              : '超出 ' + fmtNum(hoverCost.later) + ' 吨按 ' + TIERED.laterPrice + ' 元/吨',
          ]}
          dots={[{ x: x(hoverUsage), y: y(hoverCost.total), variant: 'primary', r: 4.5 }]}
        />
      )}
    </svg>
    <p className="demo-note" role="status">用水 {value} 吨：前 {fmtNum(cost.first)} 吨 × {TIERED.firstPrice} 元 = {fmtNum(cost.firstCost)} 元{cost.later > 0 ? '，超出的 ' + fmtNum(cost.later) + ' 吨 × ' + TIERED.laterPrice + ' 元 = ' + fmtNum(cost.laterCost) + ' 元' : ''}，总价 {fmtNum(cost.total)} 元。</p>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />折线：分段总价曲线</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />虚线：20 吨单价转折点</li>
    </ul>
  </>
}

// ---------- 10：线性增长与指数增长 ----------
function GrowthCompareDemo({ value }) {
  const viewW = 420
  const viewH = 242
  const bounds = { x0: 52, x1: 392, y0: 28, y1: 196 }
  const x = (month) => bounds.x0 + (month / 24) * (bounds.x1 - bounds.x0)
  const y = (amount) => bounds.y1 - (amount / 3200) * (bounds.y1 - bounds.y0)
  const months = Array.from({ length: 25 }, (_, i) => i)
  const line = (fn) => months.map((m) => x(m) + ',' + y(fn(m))).join(' ')
  const linear = linearValue(value)
  const exponential = exponentialValue(value)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverMonth = hover ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 24), 0, 24) : null
  const hoverLin = hoverMonth !== null ? linearValue(hoverMonth) : null
  const hoverExp = hoverMonth !== null ? exponentialValue(hoverMonth) : null

  return <>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'第 ' + value + ' 个月，线性增长 ' + fmtNum(linear) + '，指数增长 ' + fmtNum(exponential) + '。'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 6, 12, 18, 24].map(x)}
        minorX={[3, 9, 15, 21].map(x)}
        majorY={[0, 1000, 2000, 3000].map(y)}
        minorY={[500, 1500, 2500].map(y)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="18" className="kc-plot-label sk-axis-title">数量</text>
      <text x={bounds.x1} y="232" textAnchor="end" className="kc-plot-label sk-axis-title">时间 / 月</text>
      {[0, 6, 12, 18, 24].map((m) => (
        <text key={m} x={x(m)} y="214" textAnchor="middle" className="kc-plot-label sk-tick-label">{m}</text>
      ))}
      {[0, 1000, 2000, 3000].map((v) => (
        <text key={v} x={bounds.x0 - 8} y={y(v) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{v}</text>
      ))}

      {/* 发光底层 + 双增长曲线 */}
      <polyline points={line(linearValue)} className="sk-curve-glow" />
      <polyline points={line(linearValue)} className="kc-plot-goal" />
      <polyline points={line(exponentialValue)} className="sk-curve-glow-b" />
      <polyline points={line(exponentialValue)} className="sk-series-b" />

      {/* 当前滑块引导线与双点 */}
      <line x1={x(value)} x2={x(value)} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide sk-anim" />
      <LuminousPoint cx={x(value)} cy={y(linear)} r={5} variant="primary" />
      <rect x={x(value) - 4.5} y={y(exponential) - 4.5} width="9" height="9" rx="1.5" className="sk-point-b sk-anim" />

      {hoverMonth !== null && (
        <CrosshairOverlay
          x={x(hoverMonth)}
          y={y(hoverExp)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'第 ' + hoverMonth + ' 个月'}
          lines={[
            '方案甲（线性）：' + fmtNum(hoverLin),
            '方案乙（指数）：' + fmtNum(hoverExp),
            '乙减甲：' + (hoverExp - hoverLin >= 0 ? '+' : '') + fmtNum(hoverExp - hoverLin),
          ]}
          dots={[
            { x: x(hoverMonth), y: y(hoverLin), variant: 'primary', r: 4 },
            { x: x(hoverMonth), y: y(hoverExp), variant: 'series-b', r: 4 },
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="线型图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：方案甲，线性增长（圆点）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：方案乙，指数增长（方块）</li>
    </ul>
    <p className="demo-note" role="status">第 {value} 个月：方案甲 {fmtNum(linear)}，方案乙 {fmtNum(exponential)}，方案乙减方案甲为 {fmtNum(exponential - linear)}。</p>
  </>
}

// 互动示例登记表：键必须与 demos.js 的 DEMO_KEYS 一致。
export const DEMO_COMPONENTS = {
  comparison: ComparisonDemo,
  'purchase-graph': ({ value }) => <PurchaseGraph quantity={value} />,
  'budget-constraints': ({ value }) => <BudgetComparison budget={value} />,
  'tide-cycle': PeriodDemo,
  'tiered-pricing': TieredPricingDemo,
  'growth-compare': GrowthCompareDemo,
  'ratio-scale': RatioScaleDemo,
  'sample-bias': SampleBiasDemo,
  'optimization-tradeoff': OptimizationTradeoffDemo,
  'periodic-phase': PeriodicPhaseDemo,
  'quadratic-domain-extremum': QuadraticDomainExtremumDemo,
  'linear-trend-and-residual': LinearTrendResidualDemo,
  'conditional-probability-base-rate': ConditionalProbabilityBaseRateDemo,
  'central-tendency-outliers': CentralTendencyOutliersDemo,
  'frequency-probability-estimate': FrequencyProbabilityEstimateDemo,
  'extrapolation-boundary': ExtrapolationBoundaryDemo,
  'range-and-spread': RangeAndSpreadDemo,
  'unit-dimensional-check': UnitDimensionalCheckDemo,
  'ordered-enumeration': OrderedEnumerationDemo,
  'expected-value-vs-risk': ExpectedValueVsRiskDemo,
  'correlation-not-causation': CorrelationNotCausationDemo,
  'discrete-vs-continuous-rounding': DiscreteVsContinuousRoundingDemo,
}

export function CardExample({ card }) {
  const [option, setOption] = useState(0)
  const [value, setValue] = useState(card.control?.initial)
  const [view, setView] = useState({})
  const { control } = card
  const Demo = DEMO_COMPONENTS[card.demo]
  const changed = option !== 0 || (control && value !== control.initial) || Object.keys(view).length > 0
  function resetExample() {
    setOption(0)
    setValue(control?.initial)
    setView({})
  }
  return <div className="demo secondary-demo" data-demo={card.demo}>
    {card.options && <div className="demo-controls" role="group" aria-label={card.activity}>
      {card.options.map((label, index) => (
        <button key={label} type="button" aria-pressed={option === index}
          className={'btn btn-sm ' + (option === index ? 'btn-primary' : 'btn-ghost')} onClick={() => { setOption(index); setView({}) }}>{label}</button>
      ))}
    </div>}
    {control && <div className="demo-controls">
      <label>{control.label} <input type="range" min={control.min} max={control.max} step={control.step ?? 1} value={value} aria-valuetext={value + ' ' + control.unit} onChange={(event) => setValue(+event.target.value)} /><b>{value} {control.unit}</b></label>
    </div>}
    {Demo ? <Demo card={card} option={option} value={value} view={view} setView={setView} />
      : <p className="demo-note">这张卡片的互动示例暂不可用。</p>}
    <div className="secondary-demo-footer">
      <button type="button" className="btn btn-ghost btn-sm secondary-reset" onClick={resetExample} disabled={!changed}>恢复初始状态</button>
    </div>
  </div>
}

// 开发期自检：登记表与组件表不一致时在控制台提示。
if (import.meta.env?.DEV) {
  const missing = DEMO_KEYS.filter((key) => !DEMO_COMPONENTS[key])
  const extra = Object.keys(DEMO_COMPONENTS).filter((key) => !DEMO_KEYS.includes(key))
  if (missing.length || extra.length) console.warn('[secondary] 互动示例登记不一致', { missing, extra })
}
