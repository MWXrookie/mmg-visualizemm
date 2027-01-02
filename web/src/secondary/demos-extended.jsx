import React, { useRef, useState } from 'react'
import {
  formatExtNumber,
  QUADRATIC_FENCE,
  QUADRATIC_PRESETS,
  quadraticArea,
  normalizeQuadraticRange,
  quadraticRangeReading,
  RESIDUAL_POINTS,
  RESIDUAL_PRESETS,
  residualReading,
  BASE_RATE_DEFAULT,
  baseRateReading,
  READING_BASE_9,
  READING_OUTLIER_DEFAULT,
  READING_MIN_VAL,
  READING_MAX_VAL,
  centralTendencyReading,
  COIN_MAX_TRIALS,
  COIN_THEORY_PCT,
  COIN_SERIES,
  buildIndependentCoinSeries,
  evaluateCoinSeries,
  HEIGHT_MODEL,
  HEIGHT_OBSERVED_POINTS,
  heightLinear,
  heightReference,
  heightReading,
} from './demos-extended.js'
import { SketchGrid, LuminousPoint, CalloutPill, CrosshairOverlay, useSvgPointer, clamp } from './sketches/SketchKit.jsx'

// 中学扩展 6 张专属交互概念图（Live Sketches 2.0）。
// 组件约定与 demos.jsx 相同：{ card, option, value, view, setView }。
// 颜色全部基于全局主题变量与 sketches.css 语义变量，深浅双主题均满足 WCAG 2.1 AA（>= 4.5:1）。

const fmt = (value, digits = 2) => formatExtNumber(value, digits)
const fmtSigned = (value, digits = 2) => {
  const n = Number(formatExtNumber(value, digits))
  return (n > 0 ? '+' : '') + String(n)
}

// ---------- 1. quadratic-domain-extremum（初中） ----------
// 严格遵守初中用语：仅称「允许宽度范围」「宽度下限 / 宽度上限」，不使用高中术语。
export function QuadraticDomainExtremumDemo({ option = 0, view = {}, setView }) {
  const preset = QUADRATIC_PRESETS[option] ?? QUADRATIC_PRESETS[0]
  const rawMin = view.xMin ?? preset.xMin
  const rawMax = view.xMax ?? preset.xMax
  const reading = quadraticRangeReading(rawMin, rawMax)
  const { xMin, xMax, axis, includesAxis, leftArea, rightArea, bestX, bestLength, bestArea, gapToVertex } = reading

  const viewW = 440
  const viewH = 256
  const bounds = { x0: 48, x1: 408, y0: 36, y1: 206 }
  const px = (x) => bounds.x0 + (x / QUADRATIC_FENCE.absMax) * (bounds.x1 - bounds.x0)
  const py = (s) => bounds.y1 - (s / 60) * (bounds.y1 - bounds.y0)

  const curvePath = (fromX, toX, step = 0.2) => {
    const parts = []
    for (let x = fromX; x < toX - 1e-6; x += step) {
      parts.push((parts.length === 0 ? 'M ' : 'L ') + px(x).toFixed(1) + ' ' + py(quadraticArea(x)).toFixed(1))
    }
    parts.push((parts.length === 0 ? 'M ' : 'L ') + px(toX).toFixed(1) + ' ' + py(quadraticArea(toX)).toFixed(1))
    return parts.join(' ')
  }

  const fullD = curvePath(0, 10, 0.2)
  const activeD = curvePath(xMin, xMax, 0.15)
  const areaFillD = activeD + ' L ' + px(xMax).toFixed(1) + ' ' + bounds.y1 + ' L ' + px(xMin).toFixed(1) + ' ' + bounds.y1 + ' Z'

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverX = hover ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 10 * 2) / 2, 0, 10) : null
  const hoverArea = hoverX !== null ? quadraticArea(hoverX) : null
  const hoverLen = hoverX !== null ? round2(QUADRATIC_FENCE.totalLength - 2 * hoverX) : null
  const hoverInRange = hoverX !== null && hoverX >= xMin - 1e-9 && hoverX <= xMax + 1e-9

  const onRangeChange = (which, nextRaw) => {
    const normalized = normalizeQuadraticRange(
      which === 'min' ? nextRaw : xMin,
      which === 'max' ? nextRaw : xMax,
      which,
    )
    setView({ ...view, xMin: normalized.xMin, xMax: normalized.xMax })
  }

  // 端点标签位置防重叠策略
  const showLeftLabel = Math.abs(xMin - bestX) >= 1.2 || !includesAxis
  const showRightLabel = Math.abs(xMax - bestX) >= 1.2 || !includesAxis
  const leftLabelAnchor = xMin <= 1.5 ? 'start' : 'end'
  const leftLabelX = xMin <= 1.5 ? px(xMin) + 8 : px(xMin) - 8
  const rightLabelAnchor = xMax >= 8.5 ? 'end' : 'start'
  const rightLabelX = xMax >= 8.5 ? px(xMax) - 8 : px(xMax) + 8
  const bestLabelAnchor = includesAxis ? 'middle' : bestX < axis ? 'end' : 'start'
  const bestLabelX = includesAxis ? px(axis) : bestX < axis ? px(bestX) - 8 : px(bestX) + 8
  const bestLabelY = includesAxis ? py(50) - 13 : clamp(py(bestArea) - 12, bounds.y0 + 14, bounds.y1 - 10)

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>宽度下限
        <input
          type="range"
          min={QUADRATIC_FENCE.sliderMinLow}
          max={QUADRATIC_FENCE.sliderMaxLow}
          step={QUADRATIC_FENCE.minStep}
          value={xMin}
          aria-valuetext={fmt(xMin, 1) + ' 米'}
          onChange={(e) => onRangeChange('min', +e.target.value)}
        />
        <b>{fmt(xMin, 1)} 米</b>
      </label>
      <label>宽度上限
        <input
          type="range"
          min={QUADRATIC_FENCE.sliderMinHigh}
          max={QUADRATIC_FENCE.sliderMaxHigh}
          step={QUADRATIC_FENCE.minStep}
          value={xMax}
          aria-valuetext={fmt(xMax, 1) + ' 米'}
          onChange={(e) => onRangeChange('max', +e.target.value)}
        />
        <b>{fmt(xMax, 1)} 米</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'花圃允许宽度范围 ' + fmt(xMin, 1) + ' 至 ' + fmt(xMax, 1) + ' 米，当前范围内最大面积在宽 ' + fmt(bestX, 1) + ' 米处取得，为 ' + fmt(bestArea, 2) + ' 平方米。'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 2, 4, 5, 6, 8, 10].map(px)}
        minorX={[1, 3, 7, 9].map(px)}
        majorY={[0, 20, 40, 50].map(py)}
        minorY={[10, 30].map(py)}
      />

      {/* 允许宽度范围着色带 */}
      <rect
        x={px(xMin)}
        y={bounds.y0}
        width={Math.max(2, px(xMax) - px(xMin))}
        height={bounds.y1 - bounds.y0}
        className="sk-zone-tint sk-anim"
      />
      <path d={areaFillD} className="sk-ext-area-fill" />

      {/* 坐标轴与标题 */}
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="20" className="kc-plot-label sk-axis-title">面积 S / 平方米</text>
      <text x={bounds.x1} y="246" textAnchor="end" className="kc-plot-label sk-axis-title">宽度 x / 米（长 = 20 − 2x）</text>
      {[0, 2, 4, 5, 6, 8, 10].map((val) => (
        <text key={val} x={px(val)} y={bounds.y1 + 17} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      {[0, 20, 40, 50].map((val) => (
        <text key={val} x={bounds.x0 - 8} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}</text>
      ))}

      {/* 对称轴 x = 5 */}
      <line x1={px(axis)} x2={px(axis)} y1={bounds.y0} y2={bounds.y1} className="sk-ext-axis-dashed" />
      <text x={px(axis)} y="20" textAnchor="middle" className="sk-ext-label-muted sk-halo-label">对称轴 x = 5</text>

      {/* 全范围抛物线淡虚线底图 */}
      <path d={fullD} className="sk-ext-curve-muted" />

      {/* 允许宽度范围内高亮实线抛物线段 */}
      <path d={activeD} className="sk-curve-glow" />
      <path d={activeD} className="kc-plot-goal" />

      {/* 顶点 (5, 50)：在范围外时改空心灰显 */}
      {!includesAxis && (
        <g>
          <circle cx={px(axis)} cy={py(50)} r="4.8" className="sk-ext-hollow-muted" />
          <text x={px(axis)} y={py(50) - 12} textAnchor="middle" className="sk-ext-label-muted sk-halo-label">
            顶点 (5, 50) 不可行
          </text>
        </g>
      )}

      {/* 左右端点标记 */}
      <circle cx={px(xMin)} cy={py(leftArea)} r="4.2" className="kc-plot-point sk-anim" />
      <circle cx={px(xMax)} cy={py(rightArea)} r="4.2" className="kc-plot-point sk-anim" />
      {showLeftLabel && Math.abs(xMin - bestX) > 0.01 && (
        <text
          x={leftLabelX}
          y={clamp(py(leftArea) + 16, bounds.y0 + 14, bounds.y1 - 8)}
          textAnchor={leftLabelAnchor}
          className="sk-ext-label-fg sk-halo-label"
        >
          ({fmt(xMin, 1)}, {fmt(leftArea, 1)})
        </text>
      )}
      {showRightLabel && Math.abs(xMax - bestX) > 0.01 && (
        <text
          x={rightLabelX}
          y={clamp(py(rightArea) + 16, bounds.y0 + 14, bounds.y1 - 8)}
          textAnchor={rightLabelAnchor}
          className="sk-ext-label-fg sk-halo-label"
        >
          ({fmt(xMax, 1)}, {fmt(rightArea, 1)})
        </text>
      )}

      {/* 当前允许宽度范围内最大面积点 */}
      <LuminousPoint cx={px(bestX)} cy={py(bestArea)} r={5.6} variant="signal" />
      <text x={bestLabelX} y={bestLabelY} textAnchor={bestLabelAnchor} className="sk-ext-label-signal sk-halo-label">
        {includesAxis ? '顶点最大 (5, 50)' : '最大 (' + fmt(bestX, 1) + ', ' + fmt(bestArea, 1) + ')'}
      </text>

      {/* 当前允许范围右上角状态徽章 */}
      <text x={bounds.x1} y="20" textAnchor="end" className="sk-ext-label-primary sk-halo-label">
        {fmt(xMin, 1)} ≤ x ≤ {fmt(xMax, 1)} 米
      </text>

      {hoverX !== null && (
        <CrosshairOverlay
          x={px(hoverX)}
          y={py(hoverArea)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'宽 x = ' + fmt(hoverX, 1) + ' 米 · ' + (hoverInRange ? '在允许范围内' : '超出允许范围')}
          lines={[
            '长 20 − 2x = ' + fmt(hoverLen, 1) + ' 米',
            '面积 S(x) = ' + fmt(hoverArea, 2) + ' 平方米',
          ]}
          dots={[{ x: px(hoverX), y: py(hoverArea), variant: hoverInRange ? 'primary' : 'series-b', r: 4 }]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />高亮实线：允许宽度范围 {fmt(xMin, 1)} ≤ x ≤ {fmt(xMax, 1)} 米</li>
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />橙色圆点：范围内最大面积位置</li>
      <li><i className="secondary-v5-key secondary-v5-key-refpeak" aria-hidden="true" />淡虚线：全范围抛物线与对称轴 x = 5</li>
    </ul>
    <p className="demo-note" role="status">
      允许宽度范围 {fmt(xMin, 1)} ≤ x ≤ {fmt(xMax, 1)} 米：
      {includesAxis
        ? '包含对称轴 x = 5，可在顶点处取得最大面积 50 平方米（宽 5 米、长 10 米）。'
        : '不含对称轴 x = 5，顶点方案不可行；最大面积在端点 x = ' + fmt(bestX, 1) + ' 米处取得，为 ' + fmt(bestArea, 2) + ' 平方米（宽 ' + fmt(bestX, 1) + ' 米、长 ' + fmt(bestLength, 1) + ' 米，比顶点少 ' + fmt(gapToVertex, 2) + ' 平方米）。'}
    </p>
  </>
}

function round2(n) {
  return Math.round(n * 100) / 100
}

// ---------- 2. linear-trend-and-residual（高中） ----------
export function LinearTrendResidualDemo({ option = 0, view = {}, setView }) {
  const preset = RESIDUAL_PRESETS[option] ?? RESIDUAL_PRESETS[0]
  const k = view.k ?? preset.k
  const b = view.b ?? preset.b
  const reading = residualReading(k, b, RESIDUAL_POINTS)

  const viewW = 440
  const viewH = 260
  const bounds = { x0: 48, x1: 406, y0: 56, y1: 212 }
  const xMin = 0
  const xMax = 6
  const yMin = 0
  const yMax = 28
  const px = (x) => bounds.x0 + ((x - xMin) / (xMax - xMin)) * (bounds.x1 - bounds.x0)
  const py = (y) => bounds.y1 - ((y - yMin) / (yMax - yMin)) * (bounds.y1 - bounds.y0)

  const lineStartY = k * xMin + b
  const lineEndY = k * xMax + b

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  let hoveredRow = null
  if (hover) {
    let bestDist = Infinity
    for (const row of reading.rows) {
      const dist = Math.abs(hover.sx - px(row.x))
      if (dist < bestDist) {
        bestDist = dist
        hoveredRow = row
      }
    }
  }

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>斜率 k
        <input
          type="range"
          min={2}
          max={5}
          step={0.05}
          value={k}
          aria-valuetext={fmt(k, 2)}
          onChange={(e) => setView({ ...view, k: +e.target.value, b })}
        />
        <b>{fmt(k, 2)}</b>
      </label>
      <label>截距 b
        <input
          type="range"
          min={0}
          max={6}
          step={0.25}
          value={b}
          aria-valuetext={fmt(b, 2)}
          onChange={(e) => setView({ ...view, k, b: +e.target.value })}
        />
        <b>{fmt(b, 2)}</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'直线 ŷ = ' + fmt(k, 2) + 'x + ' + fmt(b, 2) + '，残差平方和 SSE = ' + fmt(reading.sse, 3) + '，最大残差绝对值 ' + fmt(reading.maxAbsE, 2) + '。'}
      {...handlers}
    >
      <defs>
        <clipPath id="sk-ext-residual-clip">
          <rect x={bounds.x0} y={bounds.y0 - 4} width={bounds.x1 - bounds.x0} height={bounds.y1 - bounds.y0 + 8} />
        </clipPath>
      </defs>

      {/* 顶部独立读数栏，避免与曲线文字重叠 */}
      <rect x="12" y="8" width={viewW - 24} height="28" rx="7" className="sk-ext-stats-bar" />
      <text x="22" y="26" className="sk-ext-label-fg">eᵢ = 示例观测 yᵢ − 预测 ŷᵢ</text>
      <text x={viewW - 22} y="26" textAnchor="end" className="sk-ext-label-primary">
        SSE = {fmt(reading.sse, 3)} 道² · 最大 |eᵢ| = {fmt(reading.maxAbsE, 2)} 道
      </text>

      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 1, 2, 3, 4, 5, 6].map(px)}
        majorY={[0, 7, 14, 21, 28].map(py)}
        minorY={[3.5, 10.5, 17.5, 24.5].map(py)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      <text x={bounds.x0} y="48" className="kc-plot-label sk-axis-title">完成题数 y / 道</text>
      <text x={bounds.x1} y="250" textAnchor="end" className="kc-plot-label sk-axis-title">学习时长 x / 小时（ŷ = {fmt(k, 2)}x + {fmt(b, 2)}）</text>
      {[0, 1, 2, 3, 4, 5, 6].map((val) => (
        <text key={val} x={px(val)} y={bounds.y1 + 16} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      {[0, 7, 14, 21, 28].map((val) => (
        <text key={val} x={bounds.x0 - 8} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}</text>
      ))}

      <g clipPath="url(#sk-ext-residual-clip)">
        {/* 回归/拟合直线 */}
        <line x1={px(xMin)} y1={py(lineStartY)} x2={px(xMax)} y2={py(lineEndY)} className="sk-curve-glow-b" />
        <line x1={px(xMin)} y1={py(lineStartY)} x2={px(xMax)} y2={py(lineEndY)} className="sk-ext-fit-line" />

        {/* 各观测点竖向残差线段 */}
        {reading.rows.map((row) => {
          const isHover = hoveredRow && hoveredRow.index === row.index
          const segClass =
            row.sign === 'pos'
              ? 'sk-ext-res-pos'
              : row.sign === 'neg'
                ? 'sk-ext-res-neg'
                : 'sk-ext-res-zero'
          return (
            <g key={row.x}>
              <line
                x1={px(row.x)}
                y1={py(row.yHat)}
                x2={px(row.x)}
                y2={py(row.y)}
                className={segClass + (isHover ? ' is-active' : '')}
              />
              <rect
                x={px(row.x) - 3}
                y={py(row.yHat) - 3}
                width="6"
                height="6"
                rx="1"
                className="sk-point-b"
              />
            </g>
          )
        })}
      </g>

      {/* 5 个示例观测散点（教学模拟示例散点） */}
      {reading.rows.map((row) => {
        const isHover = hoveredRow && hoveredRow.index === row.index
        return (
          <g key={'pt-' + row.x}>
            {isHover && <circle cx={px(row.x)} cy={py(row.y)} r="9.5" className="sk-point-halo" />}
            <circle cx={px(row.x)} cy={py(row.y)} r={isHover ? 5.6 : 4.6} className="kc-plot-point" />
            <text
              x={px(row.x)}
              y={row.sign === 'neg' ? py(row.y) + 16 : py(row.y) - 10}
              textAnchor="middle"
              className={
                (row.sign === 'pos'
                  ? 'sk-ext-label-primary'
                  : row.sign === 'neg'
                    ? 'sk-ext-label-signal'
                    : 'sk-ext-label-muted') + ' sk-halo-label'
              }
            >
              {row.sign === 'zero' ? '0' : fmtSigned(row.e, 2)}
            </text>
          </g>
        )
      })}

      {hoveredRow && (
        <CrosshairOverlay
          x={px(hoveredRow.x)}
          y={clamp(py(hoveredRow.y), bounds.y0, bounds.y1)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          showHorizontal={false}
          title={'第 ' + (hoveredRow.index + 1) + ' 点 (x=' + hoveredRow.x + ')'}
          lines={[
            '示例观测 yᵢ = ' + hoveredRow.y + ' · 预测 ŷᵢ = ' + fmt(hoveredRow.yHat, 2),
            '残差 eᵢ = ' + fmtSigned(hoveredRow.e, 2) + (hoveredRow.sign === 'pos' ? '（估低）' : hoveredRow.sign === 'neg' ? '（估高）' : '（命中）'),
            '平方项 eᵢ² = ' + fmt(hoveredRow.eSq, 4) + ' 道²',
          ]}
          dots={[
            { x: px(hoveredRow.x), y: py(hoveredRow.y), variant: hoveredRow.sign === 'neg' ? 'signal' : 'primary', r: 4.5 },
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色竖线：eᵢ &gt; 0（示例观测高于预测，估低）</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色竖线：eᵢ &lt; 0（示例观测低于预测，估高）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />蓝线：当前直线 ŷ = kx + b</li>
      <li><i aria-hidden="true" style={{ width: '9px', height: '9px', border: '0', borderRadius: '50%', background: 'var(--primary-strong)' }} />圆点：示例观测 yᵢ（教学模拟示例散点）</li>
    </ul>
    <p className="demo-note" role="status">
      当前直线 ŷ = {fmt(k, 2)}x + {fmt(b, 2)}：SSE = {fmt(reading.sse, 3)} 道²，最大 |eᵢ| = {fmt(reading.maxAbsE, 2)} 道，残差代数和（各项 eᵢ 相加）Σeᵢ = {fmtSigned(reading.sumE, 2)} 道（正负会抵消，需结合平方和评估贴合度）。
    </p>
  </>
}

// ---------- 3. conditional-probability-base-rate（高中） ----------
export function ConditionalProbabilityBaseRateDemo({ option = 0, view = {}, setView }) {
  const prevalencePct = view.prevalencePct ?? BASE_RATE_DEFAULT.prevalencePct
  const falsePositivePct = view.falsePositivePct ?? BASE_RATE_DEFAULT.falsePositivePct
  const reading = baseRateReading({
    total: BASE_RATE_DEFAULT.total,
    prevalencePct,
    sensitivityPct: BASE_RATE_DEFAULT.sensitivityPct,
    falsePositivePct,
  })
  const highlightPos = option === 1

  const viewW = 440
  const viewH = 264
  // 左侧 2×2 自然频数分流格
  const col1 = { x: 74, w: 86 }
  const col2 = { x: 166, w: 86 }
  const row1 = { y: 66, h: 72 }
  const row2 = { y: 146, h: 72 }
  const cells = [
    {
      id: 'tp',
      x: col1.x,
      y: row1.y,
      w: col1.w,
      h: row1.h,
      title: '真阳性 TP',
      count: reading.tp,
      className: 'sk-ext-cell-tp',
      rowNote: '占阳性 ' + fmt(reading.pSickGivenPosPct, 1) + '%',
      colNote: '占患病 ' + fmt(reading.pPosGivenSickPct, 1) + '%',
    },
    {
      id: 'fp',
      x: col2.x,
      y: row1.y,
      w: col2.w,
      h: row1.h,
      title: '健康误报 FP',
      count: reading.fp,
      className: 'sk-ext-cell-fp',
      rowNote: '占阳性 ' + fmt(reading.pHealthyGivenPosPct, 1) + '%',
      colNote: '占健康 ' + fmt(reading.healthy > 0 ? (reading.fp / reading.healthy) * 100 : 0, 1) + '%',
    },
    {
      id: 'fn',
      x: col1.x,
      y: row2.y,
      w: col1.w,
      h: row2.h,
      title: '漏检阴性 FN',
      count: reading.fn,
      className: 'sk-ext-cell-muted',
      rowNote: '占阴性 ' + fmt(reading.totalNeg > 0 ? (reading.fn / reading.totalNeg) * 100 : 0, 1) + '%',
      colNote: '占患病 ' + fmt(reading.pFnGivenSick * 100, 1) + '%',
    },
    {
      id: 'tn',
      x: col2.x,
      y: row2.y,
      w: col2.w,
      h: row2.h,
      title: '真阴性 TN',
      count: reading.tn,
      className: 'sk-ext-cell-tn',
      rowNote: '占阴性 ' + fmt(reading.totalNeg > 0 ? (reading.tn / reading.totalNeg) * 100 : 0, 1) + '%',
      colNote: '占健康 ' + fmt(reading.healthy > 0 ? (reading.tn / reading.healthy) * 100 : 0, 1) + '%',
    },
  ]

  // 右侧双比例构成条（使用精确理论条件概率，避免低基率取整失真导致 90% 显示为 100%）
  const barTop = 78
  const barH = 122
  const barW = 42
  const bar1X = 294
  const bar2X = 368
  const bar1TpH = reading.exactPosGivenSick * barH
  const bar2TpH = reading.exactSickGivenPos * barH

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: col1.x, x1: col2.x + col2.w, y0: row1.y, y1: row2.y + row2.h })
  const hoveredCell = hover
    ? cells.find((c) => hover.sx >= c.x && hover.sx <= c.x + c.w && hover.sy >= c.y && hover.sy <= c.y + c.h)
    : null

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>人群患病率（基率）
        <input
          type="range"
          min={0.5}
          max={30}
          step={0.5}
          value={prevalencePct}
          aria-valuetext={fmt(prevalencePct, 1) + '%'}
          onChange={(e) => setView({ ...view, prevalencePct: +e.target.value, falsePositivePct })}
        />
        <b>{fmt(prevalencePct, 1)}%</b>
      </label>
      <label>健康人误报率
        <input
          type="range"
          min={1}
          max={15}
          step={1}
          value={falsePositivePct}
          aria-valuetext={fmt(falsePositivePct, 0) + '%'}
          onChange={(e) => setView({ ...view, prevalencePct, falsePositivePct: +e.target.value })}
        />
        <b>{fmt(falsePositivePct, 0)}%</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'1000 人快筛取整频数：患病 ' + reading.sick + ' 人（真阳性 ' + reading.tp + '、漏检 ' + reading.fn + '），健康 ' + reading.healthy + ' 人（误报 ' + reading.fp + '、真阴性 ' + reading.tn + '）。理论 P(患病|阳性) = ' + fmt(reading.exactSickGivenPosPct, 1) + '%，取整频数比 ' + fmt(reading.pSickGivenPosPct, 1) + '%。'}
      {...handlers}
    >
      <text x="163" y="21" textAnchor="middle" className="kc-plot-label sk-axis-title">1000 人取整频数分流（设定检出率 90%）</text>
      <text x="352" y="21" textAnchor="middle" className="kc-plot-label sk-axis-title">理论条件概率 vs 取整频数</text>

      {/* 列头 */}
      <text x={col1.x + col1.w / 2} y="44" textAnchor="middle" className="sk-ext-label-fg">患病</text>
      <text x={col1.x + col1.w / 2} y="57" textAnchor="middle" className="sk-tick-label">({reading.sick} 人)</text>
      <text x={col2.x + col2.w / 2} y="44" textAnchor="middle" className="sk-ext-label-fg">健康</text>
      <text x={col2.x + col2.w / 2} y="57" textAnchor="middle" className="sk-tick-label">({reading.healthy} 人)</text>

      {/* 行头 */}
      <text x="66" y={row1.y + 32} textAnchor="end" className="sk-ext-label-fg">检出阳性</text>
      <text x="66" y={row1.y + 47} textAnchor="end" className="sk-tick-label">({reading.totalPos} 人)</text>
      <text x="66" y={row2.y + 32} textAnchor="end" className="sk-ext-label-fg">检出阴性</text>
      <text x="66" y={row2.y + 47} textAnchor="end" className="sk-tick-label">({reading.totalNeg} 人)</text>

      {/* 2×2 四格 */}
      {cells.map((cell) => {
        const isDimmed =
          (!highlightPos && (cell.id === 'fp' || cell.id === 'tn')) ||
          (highlightPos && (cell.id === 'fn' || cell.id === 'tn'))
        return (
          <g key={cell.id} className={isDimmed ? 'sk-ext-cell-dim' : ''}>
            <rect x={cell.x} y={cell.y} width={cell.w} height={cell.h} rx="8" className={cell.className} />
            <text x={cell.x + cell.w / 2} y={cell.y + 20} textAnchor="middle" className="sk-ext-cell-title">{cell.title}</text>
            <text x={cell.x + cell.w / 2} y={cell.y + 42} textAnchor="middle" className="sk-ext-cell-num">{cell.count} 人</text>
            <text x={cell.x + cell.w / 2} y={cell.y + 59} textAnchor="middle" className="sk-ext-cell-sub">
              {highlightPos ? cell.rowNote : cell.colNote}
            </text>
          </g>
        )
      })}

      {/* 当前高亮条件分母边框 */}
      {!highlightPos ? (
        <rect
          x={col1.x - 3}
          y={row1.y - 3}
          width={col1.w + 6}
          height={row2.y + row2.h - row1.y + 6}
          rx="10"
          className="sk-ext-focus-primary"
        />
      ) : (
        <rect
          x={col1.x - 3}
          y={row1.y - 3}
          width={col2.x + col2.w - col1.x + 6}
          height={row1.h + 6}
          rx="10"
          className="sk-ext-focus-signal"
        />
      )}

      <text x="163" y="242" textAnchor="middle" className="sk-tick-label">
        合计：{reading.tp} + {reading.fn} + {reading.fp} + {reading.tn} = {reading.tp + reading.fn + reading.fp + reading.tn} 人
      </text>

      {/* 右侧分隔线 */}
      <line x1="268" x2="268" y1="36" y2="246" className="sk-ext-divider" />

      {/* 柱 1：P(阳性|患病) */}
      <text x={bar1X + barW / 2} y="68" textAnchor="middle" className="sk-ext-label-primary">
        {fmt(reading.exactPosGivenSickPct, 1)}%
      </text>
      <rect x={bar1X} y={barTop} width={barW} height={barH} rx="6" className="sk-ext-bar-muted" />
      <rect
        x={bar1X}
        y={barTop + barH - bar1TpH}
        width={barW}
        height={bar1TpH}
        rx="6"
        className="sk-bar-fill sk-anim"
      />
      <text x={bar1X + barW / 2} y="216" textAnchor="middle" className="sk-ext-bar-label">P(阳性|患病)</text>
      <text x={bar1X + barW / 2} y="230" textAnchor="middle" className="sk-tick-label">取整 {reading.tp}/{reading.sick}</text>

      {/* 柱 2：P(患病|阳性) */}
      <text x={bar2X + barW / 2} y="68" textAnchor="middle" className="sk-ext-label-signal">
        {fmt(reading.exactSickGivenPosPct, 1)}%
      </text>
      <rect x={bar2X} y={barTop} width={barW} height={barH} rx="6" className="sk-ext-bar-fp" />
      <rect
        x={bar2X}
        y={barTop + barH - bar2TpH}
        width={barW}
        height={bar2TpH}
        rx="6"
        className="sk-bar-fill sk-anim"
      />
      <text x={bar2X + barW / 2} y="216" textAnchor="middle" className="sk-ext-bar-label">P(患病|阳性)</text>
      <text x={bar2X + barW / 2} y="230" textAnchor="middle" className="sk-tick-label">取整 {reading.tp}/{reading.totalPos}</text>

      <text x="352" y="248" textAnchor="middle" className="sk-tick-label">青=真阳性 · 橙=误报 · 灰=漏检</text>

      {hoveredCell && (
        <CalloutPill
          anchorX={hoveredCell.x + hoveredCell.w / 2}
          anchorY={hoveredCell.y + 8}
          viewW={viewW}
          viewH={viewH}
          title={hoveredCell.title + '：' + hoveredCell.count + ' 人'}
          lines={[hoveredCell.colNote, hoveredCell.rowNote]}
        />
      )}
    </svg>
    <p className="demo-note" role="status">
      当前高亮分母：{highlightPos ? reading.totalPos + ' 名检出阳性者' : reading.sick + ' 名患病者'}。
      理论 P(阳性|患病) = {fmt(reading.exactPosGivenSickPct, 1)}%，理论 P(患病|阳性) = {fmt(reading.exactSickGivenPosPct, 1)}%。
      {reading.isRoundedApprox
        ? '（注：1000 人四舍五入取整近似下，' + reading.sick + '×90%=' + fmt(reading.exactTp, 1) + ' 取整为 ' + reading.tp + ' 人，频数比为 ' + reading.tp + '/' + reading.sick + '≈' + fmt(reading.pPosGivenSickPct, 1) + '% 与 ' + reading.tp + '/' + reading.totalPos + '≈' + fmt(reading.pSickGivenPosPct, 1) + '%，与精确理论值存在小幅取整差异。）'
        : '当前参数下 1000 人人数可整除，理论条件概率与样本频数比完全一致（健康误报 ' + reading.fp + ' 人，占 ' + fmt(reading.exactHealthyGivenPosPct, 1) + '%）。'}
    </p>
  </>
}

// ---------- 4. central-tendency-outliers（初中） ----------
export function CentralTendencyOutliersDemo({ option = 0, view = {}, setView }) {
  const includeTenth = view.includeTenth ?? option === 1
  const tenthValue = view.tenthValue ?? READING_OUTLIER_DEFAULT
  const reading = centralTendencyReading(includeTenth, tenthValue)

  const viewW = 440
  const viewH = 242
  const x0 = 32
  const x1 = 408
  const axisY = 148
  const px = (val) => x0 + (val / 30) * (x1 - x0)
  const invX = (sx) => clamp(Math.round(((sx - x0) / (x1 - x0)) * 30), READING_MIN_VAL, READING_MAX_VAL)

  const svgRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  // 计算前 9 人堆叠位置
  const stackCounts = new Map()
  const baseDots = READING_BASE_9.map((val, idx) => {
    const level = stackCounts.get(val) ?? 0
    stackCounts.set(val, level + 1)
    return { id: 'b-' + idx, val, cx: px(val), cy: axisY - 12 - level * 15 }
  })
  const tenthLevel = stackCounts.get(reading.tenthValue) ?? 0
  const tenthCx = px(reading.tenthValue)
  const tenthCy = axisY - 12 - tenthLevel * 15

  const updateFromClientX = (clientX) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (!rect.width) return
    const sx = ((clientX - rect.left) / rect.width) * viewW
    const nextVal = invX(sx)
    setView({ ...view, includeTenth: true, tenthValue: nextVal })
  }

  const onHandlePointerDown = (e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDragging(true)
    updateFromClientX(e.clientX)
  }
  const onHandlePointerMove = (e) => {
    if (!dragging) return
    updateFromClientX(e.clientX)
  }
  const onHandlePointerUp = (e) => {
    if (!dragging) return
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    setDragging(false)
  }

  // 三条分层错位标签，确保 mean === median === 5 时也绝对零重叠
  const meanBadgeX = clamp(px(reading.mean), 58, viewW - 58)
  const medianBadgeX = clamp(px(reading.median), 58, viewW - 58)
  const modeText = '众数 ' + reading.modes.join('、')

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>第 10 名成员时长
        <input
          type="range"
          min={READING_MIN_VAL}
          max={READING_MAX_VAL}
          step={1}
          value={reading.tenthValue}
          aria-valuetext={reading.tenthValue + ' 小时'}
          onChange={(e) => setView({ ...view, includeTenth: true, tenthValue: +e.target.value })}
        />
        <b>{reading.tenthValue} 小时</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg"
      role="img"
      aria-label={'阅读时长点图，当前 ' + reading.n + ' 人，平均数 ' + fmt(reading.mean) + ' 小时，中位数 ' + fmt(reading.median) + ' 小时，' + modeText + ' 小时。'}
    >
      {/* 上层：平均数指示线与徽章（y = 14..38） */}
      <line x1={px(reading.mean)} x2={px(reading.mean)} y1="38" y2={axisY} className="sk-ext-mean-line sk-anim" />
      <rect x={meanBadgeX - 50} y="14" width="100" height="24" rx="12" className="sk-ext-pill-primary sk-anim" />
      <text x={meanBadgeX} y="30" textAnchor="middle" className="sk-ext-label-primary sk-anim">
        平均数 {fmt(reading.mean)}
      </text>

      {/* 点堆左侧：众数标注（独立中层位置） */}
      <text x={px(3) - 10} y="82" textAnchor="end" className="sk-ext-label-fg sk-halo-label">{modeText}</text>
      <path d={'M ' + (px(3) - 6) + ' 80 L ' + (px(4) - 8) + ' 96'} className="sk-ext-pointer-line" />

      {/* 数轴 */}
      <line x1={x0} x2={x1} y1={axisY} y2={axisY} className="sk-axis" />
      {[0, 5, 10, 15, 20, 25, 30].map((tick) => (
        <g key={tick}>
          <line x1={px(tick)} x2={px(tick)} y1={axisY - 3} y2={axisY + 4} className="sk-axis" />
          <text x={px(tick)} y={axisY + 18} textAnchor="middle" className="kc-plot-label sk-tick-label">{tick}</text>
        </g>
      ))}
      <text x={x1} y={axisY + 34} textAnchor="end" className="sk-tick-label">每周阅读时长 / 小时</text>

      {/* 下层：中位数指示线与徽章（y = 198..222，与平均数完全分层） */}
      <line x1={px(reading.median)} x2={px(reading.median)} y1={axisY} y2="198" className="sk-ext-median-line sk-anim" />
      <polygon
        points={(px(reading.median) - 5) + ',' + (axisY + 6) + ' ' + (px(reading.median) + 5) + ',' + (axisY + 6) + ' ' + px(reading.median) + ',' + axisY}
        className="sk-ext-median-tri sk-anim"
      />
      <rect x={medianBadgeX - 50} y="198" width="100" height="24" rx="12" className="sk-ext-pill-series-b sk-anim" />
      <text x={medianBadgeX} y="214" textAnchor="middle" className="sk-ext-label-series-b sk-anim">
        中位数 {fmt(reading.median)}
      </text>

      {/* 基准 9 人点堆 */}
      {baseDots.map((dot) => (
        <circle key={dot.id} cx={dot.cx} cy={dot.cy} r="5.6" className="kc-plot-point" />
      ))}

      {/* 可拖动第 10 人橙色圆点 */}
      <g
        className="sk-ext-drag-handle"
        onPointerDown={onHandlePointerDown}
        onPointerMove={onHandlePointerMove}
        onPointerUp={onHandlePointerUp}
        onPointerCancel={onHandlePointerUp}
        role="slider"
        tabIndex={0}
        aria-label="拖动第 10 名成员阅读时长"
        aria-valuemin={READING_MIN_VAL}
        aria-valuemax={READING_MAX_VAL}
        aria-valuenow={reading.tenthValue}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault()
            setView({ ...view, includeTenth: true, tenthValue: clamp(reading.tenthValue + 1, READING_MIN_VAL, READING_MAX_VAL) })
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault()
            setView({ ...view, includeTenth: true, tenthValue: clamp(reading.tenthValue - 1, READING_MIN_VAL, READING_MAX_VAL) })
          }
        }}
      >
        {/* 放大触控热区，手机端更好按住拖动 */}
        <circle cx={tenthCx} cy={tenthCy} r="18" fill="transparent" />
        {includeTenth ? (
          <>
            <circle cx={tenthCx} cy={tenthCy} r="10.5" className="sk-point-halo-signal sk-anim" />
            <circle cx={tenthCx} cy={tenthCy} r="6.2" className="sk-point-signal sk-anim" />
            <text
              x={reading.tenthValue <= 6 ? tenthCx + 12 : clamp(tenthCx, 46, viewW - 46)}
              y={reading.tenthValue <= 6 ? Math.min(Math.max(58, tenthCy - 14), 60) : Math.max(56, tenthCy - 14)}
              textAnchor={reading.tenthValue <= 6 ? 'start' : 'middle'}
              className="sk-ext-label-signal sk-halo-label"
            >
              第 10 人：{reading.tenthValue}h
            </text>
          </>
        ) : (
          <>
            <circle cx={tenthCx} cy={tenthCy} r="6.5" className="sk-ext-ghost-dot" />
            <text
              x={clamp(tenthCx, 62, viewW - 58)}
              y={tenthCy - 14}
              textAnchor="middle"
              className="sk-ext-label-signal sk-halo-label"
            >
              拖入第 10 人（{reading.tenthValue}h）
            </text>
          </>
        )}
      </g>
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色点：前 9 名成员（3–8 小时）</li>
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />橙色点：可左右拖动第 10 人</li>
    </ul>
    <p className="demo-note" role="status">
      当前 {reading.n} 人：总和 {reading.sum} 小时，平均数 {fmt(reading.mean)} 小时，中位数 {fmt(reading.median)} 小时，{modeText} 小时（出现 {reading.modeFreq} 次）。
      {reading.n} 人中有 {reading.belowMean} 人低于平均数。{includeTenth ? '拖动橙色圆点或滑动上方滑块可实时观察平均数与中位数的变化。' : '当前为 9 人基准；拖动橙色虚线圆点或滑动上方滑块即可加入第 10 人。'}
    </p>
  </>
}

// ---------- 5. frequency-probability-estimate（初中） ----------
// 严格遵守初中用语：仅称「理论概率 50%」「试验频率」，不使用高中术语。
export function FrequencyProbabilityEstimateDemo({ option = 0, view = {}, setView }) {
  const n = clamp(Math.round(view.n ?? (option === 1 ? 500 : 10)), 10, COIN_MAX_TRIALS)
  const isCustom = view.mode === 'custom' && Number.isInteger(view.customSeed)
  const seriesIdx = clamp(Math.round(view.seriesIdx ?? 0), 0, COIN_SERIES.length - 1)
  const series = isCustom
    ? buildIndependentCoinSeries('custom', '随机组 #' + view.customSeed, view.customSeed)
    : COIN_SERIES[seriesIdx]
  const reading = evaluateCoinSeries(series, n)
  const sourceTag = series.kind === 'example'
    ? '【固定教学示例·对应算例】'
    : '【独立随机试验·种子 #' + series.seed + '】'

  const viewW = 440
  const viewH = 250
  const bounds = { x0: 48, x1: 410, y0: 38, y1: 204 }
  const px = (i) => bounds.x0 + (i / COIN_MAX_TRIALS) * (bounds.x1 - bounds.x0)
  const py = (pctVal) => bounds.y1 - (pctVal / 100) * (bounds.y1 - bounds.y0)

  const buildPath = (start, end) => {
    const parts = []
    for (let i = start; i <= end; i++) {
      const freq = (series.prefixHeads[i] / i) * 100
      parts.push((parts.length === 0 ? 'M ' : 'L ') + px(i).toFixed(1) + ' ' + py(freq).toFixed(1))
    }
    return parts.join(' ')
  }

  const activeD = buildPath(1, n)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverN = hover && hover.sx <= px(n) + 6
    ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * COIN_MAX_TRIALS), 1, n)
    : null
  const hoverReading = hoverN !== null ? evaluateCoinSeries(series, hoverN) : null

  const onReroll = () => {
    const nextSeed = isCustom ? view.customSeed + 1 : 103
    setView({ ...view, n, mode: 'custom', customSeed: nextSeed })
  }

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>试验次数 n
        <input
          type="range"
          min={10}
          max={COIN_MAX_TRIALS}
          step={10}
          value={n}
          aria-valuetext={n + ' 次'}
          onChange={(e) => setView({ ...view, n: +e.target.value, seriesIdx })}
        />
        <b>{n} 次</b>
      </label>
      <div className="sk-ext-series-group" role="group" aria-label="切换教学示例与独立随机组">
        {COIN_SERIES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={!isCustom && seriesIdx === item.id}
            className={'btn btn-sm ' + (!isCustom && seriesIdx === item.id ? 'btn-primary' : 'btn-ghost')}
            onClick={() => setView({ ...view, n, seriesIdx: item.id, mode: 'preset', customSeed: null })}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={'btn btn-sm ' + (isCustom ? 'btn-primary' : 'btn-ghost')}
          aria-pressed={isCustom}
          onClick={onReroll}
        >
          重抛新组
        </button>
      </div>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={sourceTag + series.label + '抛硬币累计正面频率轨迹：第 ' + n + ' 次时正面 ' + reading.heads + ' 次，试验频率 ' + fmt(reading.freqPct, 1) + '%，理论概率 50%。'}
      {...handlers}
    >
      {/* 顶部独立状态 strip */}
      <rect x="12" y="8" width={viewW - 24} height="22" rx="6" className="sk-ext-stats-bar" />
      <text x="20" y="23" className="sk-ext-label-fg">{sourceTag}</text>
      <text x={viewW - 20} y="23" textAnchor="end" className="sk-ext-label-primary">
        n={n} · 正面 {reading.heads} 次 · {fmt(reading.freqPct, 1)}%（{fmtSigned(reading.diffPp, 1)} 个百分点）
      </text>

      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 100, 200, 300, 400, 500].map(px)}
        majorY={[0, 25, 50, 75, 100].map(py)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      {[0, 100, 200, 300, 400, 500].map((val) => (
        <text key={val} x={px(val)} y={bounds.y1 + 16} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      {[0, 25, 50, 75, 100].map((val) => (
        <text key={val} x={bounds.x0 - 8} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}%</text>
      ))}
      <text x={bounds.x1} y="241" textAnchor="end" className="kc-plot-label sk-axis-title">累计抛掷次数 n</text>

      {/* 理论概率 50% 水平参考线 */}
      <line x1={bounds.x0} x2={bounds.x1} y1={py(COIN_THEORY_PCT)} y2={py(COIN_THEORY_PCT)} className="sk-threshold-line" />
      <text x={bounds.x1 - 4} y={py(COIN_THEORY_PCT) - 6} textAnchor="end" className="sk-ext-label-signal sk-halo-label">
        理论概率 50%
      </text>

      {/* 仅绘制已执行的 1..n 次累计频率轨迹，不提前透露未运行段 */}
      <path d={activeD} className="sk-curve-glow" />
      <path d={activeD} className="kc-plot-goal" />

      {/* 当前次数位置指示 */}
      <line x1={px(n)} x2={px(n)} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide sk-anim" />
      <LuminousPoint cx={px(n)} cy={py(reading.freqPct)} r={5} variant="signal" />

      {hoverReading && (
        <CrosshairOverlay
          x={px(hoverReading.n)}
          y={py(hoverReading.freqPct)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'第 ' + hoverReading.n + ' 次试验'}
          lines={[
            '累计正面：' + hoverReading.heads + ' 次',
            '试验频率：' + fmt(hoverReading.freqPct, 1) + '%',
            '与理论概率 50% 偏差：' + fmtSigned(hoverReading.diffPp, 1) + ' 个百分点',
          ]}
          dots={[{ x: px(hoverReading.n), y: py(hoverReading.freqPct), variant: 'primary', r: 4 }]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色实线：已完成 1..{n} 次累计试验频率</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：理论概率 50%</li>
    </ul>
    <p className="demo-note" role="status">
      {sourceTag}前 {n} 次中正面出现 {reading.heads} 次，试验频率 {fmt(reading.freqPct, 1)}%，与理论概率 50% 相差 {fmt(reading.absDiffPp, 1)} 个百分点。
      {series.kind === 'example'
        ? '本组为与文字算例对应的固定教学示例（n=10 时 70%，n=500 时 49.2%）；点击「随机组」或「重抛新组」可观察无终点约束的独立随机试验。'
        : '独立随机试验中，某一次增大 n 后频率仍可能小幅起伏、甚至暂时离 50% 略远；拉大到几百次后整体波动幅度才会逐渐收窄。'}
    </p>
  </>
}

// ---------- 6. extrapolation-boundary（高中） ----------
export function ExtrapolationBoundaryDemo({ option = 0, view = {}, setView }) {
  const age = clamp(Math.round(view.age ?? (option === 1 ? 30 : 13)), HEIGHT_MODEL.minAge, HEIGHT_MODEL.maxAge)
  const reading = heightReading(age)

  const viewW = 440
  const viewH = 258
  const bounds = { x0: 48, x1: 408, y0: 36, y1: 206 }
  const px = (t) => bounds.x0 + ((t - HEIGHT_MODEL.minAge) / (HEIGHT_MODEL.maxAge - HEIGHT_MODEL.minAge)) * (bounds.x1 - bounds.x0)
  const py = (h) => bounds.y1 - ((h - 130) / 140) * (bounds.y1 - bounds.y0)

  const fitD = 'M ' + px(10) + ' ' + py(heightLinear(10)) + ' L ' + px(16) + ' ' + py(heightLinear(16))
  const extrapD = 'M ' + px(16) + ' ' + py(heightLinear(16)) + ' L ' + px(30) + ' ' + py(heightLinear(30))
  const refPoints = []
  for (let t = 10; t <= 30; t++) {
    refPoints.push((t === 10 ? 'M ' : 'L ') + px(t).toFixed(1) + ' ' + py(heightReference(t)).toFixed(1))
  }
  const refD = refPoints.join(' ')

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverAge = hover ? clamp(Math.round(HEIGHT_MODEL.minAge + ((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 20), 10, 30) : null
  const hoverReading = hoverAge !== null ? heightReading(hoverAge) : null

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>预测年龄 t
        <input
          type="range"
          min={HEIGHT_MODEL.minAge}
          max={HEIGHT_MODEL.maxAge}
          step={1}
          value={age}
          aria-valuetext={age + ' 岁'}
          onChange={(e) => setView({ ...view, age: +e.target.value })}
        />
        <b>{age} 岁</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'教学模拟：预测年龄 ' + age + ' 岁（' + reading.zoneLabel + '），线性预测 ' + fmt(reading.linear, 1) + ' 厘米，教学模拟参考身高 ' + fmt(reading.reference, 1) + ' 厘米，相差 ' + fmtSigned(reading.diff, 1) + ' 厘米。'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[10, 13, 16, 20, 25, 30].map(px)}
        majorY={[140, 180, 220, 260].map(py)}
        minorY={[160, 200, 240].map(py)}
      />

      {/* 左青色内插区 & 右橙色外推警示区 */}
      <rect x={px(10)} y={bounds.y0} width={px(16) - px(10)} height={bounds.y1 - bounds.y0} className="sk-zone-tint" />
      <rect x={px(16)} y={bounds.y0} width={px(30) - px(16)} height={bounds.y1 - bounds.y0} className="sk-zone-signal" />
      <text x={(px(10) + px(16)) / 2} y="22" textAnchor="middle" className="sk-ext-label-primary">内插区 10–16 岁</text>
      <text x={(px(16) + px(30)) / 2} y="22" textAnchor="middle" className="sk-ext-label-signal">外推警示区 16–30 岁</text>

      {/* 16 岁分界线 */}
      <line x1={px(16)} x2={px(16)} y1={bounds.y0} y2={bounds.y1} className="sk-ext-axis-dashed" />
      <text x={px(16) + 5} y={bounds.y1 - 8} className="sk-ext-label-muted sk-halo-label">分界 16 岁</text>

      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      {[10, 13, 16, 20, 25, 30].map((val) => (
        <text key={val} x={px(val)} y={bounds.y1 + 16} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      {[140, 180, 220, 260].map((val) => (
        <text key={val} x={bounds.x0 - 8} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      <text x={bounds.x1} y="246" textAnchor="end" className="kc-plot-label sk-axis-title">年龄 t / 岁（身高单位：厘米）</text>

      {/* 教学模拟参考曲线 */}
      <path d={refD} className="sk-curve-glow-b" />
      <path d={refD} className="sk-ext-fit-line" />
      <text x={px(29.5)} y={py(178) + 17} textAnchor="end" className="sk-ext-label-series-b sk-halo-label">
        模拟参考 178 cm
      </text>

      {/* 内插实线拟合线 + 外推虚线 */}
      <path d={fitD} className="sk-curve-glow" />
      <path d={fitD} className="kc-plot-goal" />
      <path d={extrapD} className="sk-ext-extrap-line" />
      <text x={px(28.5)} y={py(254) + 2} textAnchor="end" className="sk-ext-label-signal sk-halo-label">
        外推至 260 cm
      </text>

      {/* 10–16 岁观测散点 */}
      {HEIGHT_OBSERVED_POINTS.map((pt) => (
        <circle key={pt.t} cx={px(pt.t)} cy={py(pt.h)} r="3.4" className="kc-plot-point" />
      ))}

      {/* 当前年龄 t 竖向偏差段与双点 */}
      <line x1={px(age)} x2={px(age)} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide sk-anim" />
      <line
        x1={px(age)}
        x2={px(age)}
        y1={py(reading.linear)}
        y2={py(reading.reference)}
        className={(reading.isExtrapolation ? 'sk-ext-res-neg' : 'sk-ext-res-pos') + ' is-active sk-anim'}
      />
      <rect x={px(age) - 4} y={py(reading.reference) - 4} width="8" height="8" rx="1.5" className="sk-point-b sk-anim" />
      <LuminousPoint cx={px(age)} cy={py(reading.linear)} r={4.8} variant={reading.isExtrapolation ? 'signal' : 'primary'} />

      {reading.isExtrapolation && age >= 21 && (
        <text
          x={age >= 27 ? px(age) - 8 : px(age) + 8}
          y={(py(reading.linear) + py(reading.reference)) / 2 + 4}
          textAnchor={age >= 27 ? 'end' : 'start'}
          className="sk-ext-label-signal sk-halo-label"
        >
          偏差 {fmtSigned(reading.diff, 1)} cm
        </text>
      )}

      {hoverReading && (
        <CrosshairOverlay
          x={px(hoverReading.age)}
          y={py(hoverReading.linear)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={hoverReading.age + ' 岁 · ' + hoverReading.zoneLabel}
          lines={[
            '线性预测 h(t) = ' + fmt(hoverReading.linear, 1) + ' cm',
            '教学模拟参考身高：' + fmt(hoverReading.reference, 1) + ' cm',
            '差值：' + fmtSigned(hoverReading.diff, 1) + ' cm',
          ]}
          dots={[
            { x: px(hoverReading.age), y: py(hoverReading.linear), variant: hoverReading.isExtrapolation ? 'signal' : 'primary', r: 4 },
            { x: px(hoverReading.age), y: py(hoverReading.reference), variant: 'series-b', r: 3.8 },
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色实线：10–16 岁拟合线 h(t) = 6t + 80</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：线性外推段</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />蓝线：教学模拟参考曲线（成年趋稳 178 cm）</li>
    </ul>
    <p className="demo-note" role="status">
      （教学模拟）当前 {age} 岁（{reading.zoneLabel}）：线性公式预测 {fmt(reading.linear, 1)} cm，教学模拟参考身高 {fmt(reading.reference, 1)} cm，
      偏差 {fmtSigned(reading.diff, 1)} cm（{reading.diff > 0 ? '偏高 ' : reading.diff < 0 ? '偏低 ' : '一致 '}{reading.diff === 0 ? '' : fmt(reading.absDiff, 1) + ' cm'}）。
      {reading.isExtrapolation ? '已超过 16 岁观测边界，继续沿用匀速增高假设会导致误差迅速放大。' : '处于 10–16 岁观测范围内，线性公式与模拟参考接近。'}
    </p>
  </>
}
