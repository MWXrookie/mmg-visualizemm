import React from 'react'
import {
  formatSenior2Number,
  EXPECTED_PLANS,
  expectedRiskReading,
  correlationSimReading,
  roundingConstraintReading,
} from './demos-extended-senior2.js'
import { SketchGrid, LuminousPoint, CalloutPill, CrosshairOverlay, useSvgPointer, clamp } from './sketches/SketchKit.jsx'

// 中学高中扩展卡（S2）3 张专属交互概念图（Live Sketches 2.0）。
// 组件约定：{ card, option = 0, value, view = {}, setView }。
// 颜色与样式全部复用 sketches.css 已有类名及全局主题变量，深浅双主题均保证可读性与对比度。

const fmt = (value, digits = 2) => formatSenior2Number(value, digits)
const fmtSigned = (value, digits = 2) => {
  const n = Number(formatSenior2Number(value, digits))
  return (n > 0 ? '+' : '') + String(n)
}

// ---------- 1. expected-value-vs-risk（高中） ----------
export function ExpectedValueVsRiskDemo({ option = 0, view = {}, setView }) {
  const pSunny = view.pSunny ?? 0.7
  const reading = expectedRiskReading(pSunny)
  const focusRisk = Number(option) === 1
  const [planA, planB] = EXPECTED_PLANS

  const viewW = 440
  const viewH = 276
  const yMin = -160
  const yMax = 240
  const bounds = { x0: 46, x1: 254, y0: 56, y1: 216 }
  const px = (p) => bounds.x0 + p * (bounds.x1 - bounds.x0)
  const py = (val) => bounds.y1 - ((val - yMin) / (yMax - yMin)) * (bounds.y1 - bounds.y0)
  const zeroY = py(0)

  const eA = (p) => 80 * p + 40
  const eB = (p) => 340 * p - 140
  const beX = px(reading.breakEvenP)
  const beY = py(reading.breakEvenValue)
  const curX = px(reading.pSunny)

  // 右侧单次「晴 / 雨」结果跨度条，与左侧共享纵轴刻度方便对照
  const rightBounds = { x0: 278, x1: 424, y0: bounds.y0, y1: bounds.y1 }
  const colAX = 316
  const colBX = 392
  const barW = 18

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, {
    x0: bounds.x0,
    x1: rightBounds.x1,
    y0: bounds.y0,
    y1: bounds.y1,
  })
  const hoverLeft = hover && hover.sx >= bounds.x0 - 4 && hover.sx <= bounds.x1 + 4
  const hoverRight = hover && hover.sx >= rightBounds.x0 && hover.sx <= rightBounds.x1
  const hoverP = hoverLeft
    ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 20) / 20, 0, 1)
    : null
  const hoverPlanIdx = hoverRight ? (hover.sx < (colAX + colBX) / 2 ? 0 : 1) : -1

  // 交点标签避让：当当前 p 靠右侧交点附近时将标注向左上方放置
  const beLabelAnchor = reading.pSunny >= 0.55 ? 'end' : 'start'
  const beLabelX = reading.pSunny >= 0.55 ? beX - 8 : beX + 8

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>晴天概率 p
        <input
          type="range"
          min={0.1}
          max={0.9}
          step={0.05}
          value={reading.pSunny}
          aria-valuetext={fmt(reading.pSunny, 2) + '（雨天 ' + fmt(reading.pRainy, 2) + '）'}
          onChange={(e) => setView({ ...view, pSunny: +e.target.value })}
        />
        <b>{fmt(reading.pSunnyPct, 0)}%（雨 {fmt(reading.pRainyPct, 0)}%）</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'义卖备货两方案期望收益与单次风险对比。当前晴天概率 ' + fmt(reading.pSunnyPct, 0) + '%，方案甲期望 ' + fmt(reading.expectedA, 1) + ' 元（晴 +' + planA.sunny + '，雨 +' + planA.rainy + '）；方案乙期望 ' + fmt(reading.expectedB, 1) + ' 元（晴 +' + planB.sunny + '，雨 ' + planB.rainy + '）。交点 p = 9/13 ≈ 69.2%（95.4 元）。'}
      {...handlers}
    >
      {/* 顶部摘要栏 */}
      <rect x="12" y="8" width={viewW - 24} height="26" rx="7" className="sk-ext-stats-bar" />
      <text x="22" y="25" className="sk-ext-label-fg">
        {focusRisk ? '重点：单次最坏收益与 0 元底线' : '重点：长期期望收益直线'}
      </text>
      <text x={viewW - 22} y="25" textAnchor="end" className="sk-ext-label-primary">
        E(甲)={fmt(reading.expectedA, 1)} 元 · E(乙)={fmt(reading.expectedB, 1)} 元
      </text>

      {/* 左面板高亮框 */}
      {!focusRisk && (
        <rect
          x={bounds.x0 - 4}
          y={bounds.y0 - 4}
          width={bounds.x1 - bounds.x0 + 8}
          height={bounds.y1 - bounds.y0 + 8}
          rx="8"
          className="sk-ext-focus-primary"
        />
      )}

      {/* 左面板标题 */}
      <text x={(bounds.x0 + bounds.x1) / 2} y="48" textAnchor="middle" className="kc-plot-label sk-axis-title">
        长期期望收益 E(p) / 元
      </text>

      <g opacity={focusRisk ? 0.68 : 1}>
        <SketchGrid
          x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
          majorX={[0, 0.25, 0.5, 0.75, 1].map(px)}
          majorY={[-140, 0, 100, 200].map(py)}
          minorY={[-70, 50, 150].map(py)}
          zeroY={zeroY}
        />
        {/* 0 元以下亏损浅橙底色 */}
        <rect x={bounds.x0} y={zeroY} width={bounds.x1 - bounds.x0} height={bounds.y1 - zeroY} className="sk-zone-signal" />
        <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />

        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((val) => (
          <text key={val} x={px(val)} y={bounds.y1 + 15} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
        ))}
        {[-140, 0, 100, 200].map((val) => (
          <text key={val} x={bounds.x0 - 6} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}</text>
        ))}
        <text x={bounds.x1} y="250" textAnchor="end" className="sk-tick-label">晴天概率 p（交点 9/13 ≈ 69.2%）</text>

        {/* E(甲) = 80p + 40 */}
        <line x1={px(0)} y1={py(eA(0))} x2={px(1)} y2={py(eA(1))} className="sk-curve-glow" />
        <line x1={px(0)} y1={py(eA(0))} x2={px(1)} y2={py(eA(1))} className="kc-plot-goal" />

        {/* E(乙) = 340p − 140 */}
        <line x1={px(0)} y1={py(eB(0))} x2={px(1)} y2={py(eB(1))} className="sk-curve-glow-b" />
        <line x1={px(0)} y1={py(eB(0))} x2={px(1)} y2={py(eB(1))} className="sk-series-b" />

        {/* 交点 p = 9/13 ≈ 69.2%, 95.4 元 */}
        <line x1={beX} x2={beX} y1={beY} y2={bounds.y1} className="sk-ext-axis-dashed" />
        <circle cx={beX} cy={beY} r="4.6" className="sk-point-b" />
        <text x={beLabelX} y={beY - 19} textAnchor={beLabelAnchor} className="sk-ext-label-fg sk-halo-label">
          交点 69.2%
        </text>
        <text x={beLabelX} y={beY - 3} textAnchor={beLabelAnchor} className="sk-tick-label sk-halo-label">
          (95.4 元)
        </text>

        {/* 当前 p 竖线与读数点 */}
        <line x1={curX} x2={curX} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide sk-anim" />
        <LuminousPoint cx={curX} cy={py(reading.expectedA)} r={4.2} variant="primary" />
        <LuminousPoint cx={curX} cy={py(reading.expectedB)} r={4.2} variant="series-b" />
      </g>

      {/* 分隔线 */}
      <line x1="266" x2="266" y1="42" y2="254" className="sk-ext-divider" />

      {/* 右面板：单次「晴 / 雨」结果跨度条 */}
      <text x={(rightBounds.x0 + rightBounds.x1) / 2} y="48" textAnchor="middle" className="kc-plot-label sk-axis-title">
        单次晴/雨结果跨度
      </text>

      {focusRisk && (
        <rect
          x={rightBounds.x0 - 4}
          y={rightBounds.y0 - 4}
          width={rightBounds.x1 - rightBounds.x0 + 8}
          height={rightBounds.y1 - rightBounds.y0 + 8}
          rx="8"
          className="sk-ext-focus-signal"
        />
      )}

      {/* 右侧亏损区域底色 */}
      <rect x={rightBounds.x0} y={zeroY} width={rightBounds.x1 - rightBounds.x0} height={bounds.y1 - zeroY} className="sk-zone-signal" />
      <line x1={rightBounds.x0} x2={rightBounds.x1} y1={zeroY} y2={zeroY} className={focusRisk ? 'sk-threshold-glow' : ''} />
      <line x1={rightBounds.x0} x2={rightBounds.x1} y1={zeroY} y2={zeroY} className="sk-threshold-line" />
      <text x={rightBounds.x0 + 4} y={zeroY + 14} className="sk-ext-label-signal sk-halo-label">0 元底线</text>

      {/* 方案甲跨度：+40 ~ +120 */}
      <rect x={colAX - barW / 2} y={py(120)} width={barW} height={py(40) - py(120)} rx="4" className="sk-bar-fill" />
      <circle cx={colAX} cy={py(120)} r="3.8" className="kc-plot-point" />
      <circle cx={colAX} cy={py(40)} r={focusRisk ? 5.2 : 4} className={focusRisk ? 'sk-point-signal' : 'kc-plot-point'} />
      <line x1={colAX - 13} x2={colAX + 13} y1={py(reading.expectedA)} y2={py(reading.expectedA)} className="sk-ext-mean-line sk-anim" />
      <text x={colAX} y={py(120) - 7} textAnchor="middle" className="sk-ext-label-primary sk-halo-label">晴 +120</text>
      <text x={colAX} y={py(40) + 12} textAnchor="middle" className={focusRisk ? 'sk-ext-label-signal sk-halo-label' : 'sk-ext-label-fg sk-halo-label'}>
        雨 +40
      </text>
      <text x={colAX} y={bounds.y1 + 15} textAnchor="middle" className="sk-ext-label-fg">甲（稳健）</text>

      {/* 方案乙跨度：−140 ~ +200（0 元以下用警示红填充） */}
      <rect x={colBX - barW / 2} y={py(200)} width={barW} height={zeroY - py(200)} rx="4" className="sk-bar-fill-alt" />
      <rect x={colBX - barW / 2} y={zeroY} width={barW} height={py(-140) - zeroY} rx="4" className="sk-bar-fill-err" />
      <circle cx={colBX} cy={py(200)} r="3.8" className="sk-point-b" />
      <line x1={colBX - 13} x2={colBX + 13} y1={py(reading.expectedB)} y2={py(reading.expectedB)} className="sk-ext-median-line sk-anim" />
      <LuminousPoint cx={colBX} cy={py(-140)} r={focusRisk ? 5.4 : 4.2} variant="signal" />
      <text x={colBX} y={py(200) - 7} textAnchor="middle" className="sk-ext-label-series-b sk-halo-label">晴 +200</text>
      <text x={colBX - 12} y={py(-105)} textAnchor="end" className="sk-ext-label-signal sk-halo-label">
        雨 −140{focusRisk ? '!' : ''}
      </text>
      <text x={colBX} y={bounds.y1 + 15} textAnchor="middle" className="sk-ext-label-fg">乙（激进）</text>

      <text x={(rightBounds.x0 + rightBounds.x1) / 2} y="250" textAnchor="middle" className="sk-tick-label">跨度：甲 80 元 vs 乙 340 元</text>

      {/* 悬停读数 */}
      {hoverP !== null && (
        <CrosshairOverlay
          x={px(hoverP)}
          y={py(eA(hoverP))}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          showHorizontal={false}
          title={'晴天概率 p = ' + fmt(hoverP, 2) + '（' + fmt(hoverP * 100, 0) + '%）'}
          lines={[
            'E(甲) = ' + fmt(eA(hoverP), 1) + ' 元',
            'E(乙) = ' + fmt(eB(hoverP), 1) + ' 元',
            '差值 E(乙)−E(甲) = ' + fmtSigned(eB(hoverP) - eA(hoverP), 1) + ' 元',
          ]}
          dots={[
            { x: px(hoverP), y: py(eA(hoverP)), variant: 'primary', r: 3.8 },
            { x: px(hoverP), y: py(eB(hoverP)), variant: 'series-b', r: 3.8 },
          ]}
        />
      )}
      {hoverPlanIdx >= 0 && (() => {
        const plan = EXPECTED_PLANS[hoverPlanIdx]
        const expVal = hoverPlanIdx === 0 ? reading.expectedA : reading.expectedB
        const anchorX = hoverPlanIdx === 0 ? colAX : colBX
        return (
          <CalloutPill
            anchorX={anchorX}
            anchorY={py(expVal)}
            viewW={viewW}
            viewH={viewH}
            title={plan.label}
            lines={[
              '晴天：+' + plan.sunny + ' 元 · 雨天：' + (plan.rainy >= 0 ? '+' : '') + plan.rainy + ' 元',
              '结果跨度：' + (plan.sunny - plan.rainy) + ' 元',
              '当前期望：' + fmt(expVal, 1) + ' 元',
            ]}
          />
        )
      })()}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色实线：E(甲) = 80p + 40</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />蓝色虚线：E(乙) = 340p − 140</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：0 元亏损底线</li>
    </ul>
    <p className="demo-note" role="status">
      当前晴天概率 p = {fmt(reading.pSunny, 2)}（雨天 {fmt(reading.pRainy, 2)}）：
      E(甲) = {fmt(reading.expectedA, 1)} 元，E(乙) = {fmt(reading.expectedB, 1)} 元
      （{reading.betterByExpected === 'B'
        ? '乙期望高 ' + fmt(reading.diffBMinusA, 1) + ' 元'
        : reading.betterByExpected === 'A'
          ? '甲期望高 ' + fmt(-reading.diffBMinusA, 1) + ' 元'
          : '两方案期望相等'}）。
      当 p &gt; 9/13 ≈ 69.2% 时方案乙期望更高，但单次遇雨天会净亏 140 元；方案甲最坏仍赚 40 元。
    </p>
  </>
}

// ---------- 2. correlation-not-causation（高中） ----------
export function CorrelationNotCausationDemo({ option = 0, view = {}, setView }) {
  const xLimit = view.xLimit ?? 180
  const reading = correlationSimReading(option, xLimit)
  const isControlled = reading.isControlled

  const viewW = 440
  const viewH = 276
  const bounds = { x0: 46, x1: 266, y0: 56, y1: 214 }
  const px = (drinks) => bounds.x0 + (drinks / 540) * (bounds.x1 - bounds.x0)
  const py = (rescues) => bounds.y1 - (rescues / 18) * (bounds.y1 - bounds.y0)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverPts = isControlled
    ? [
        { x: reading.hotDrinks, y: reading.hotRescues, title: '34℃ 正常售卖（教学模拟）', note: '基线模拟值' },
        { x: reading.limitedDrinks, y: reading.limitedRescues, title: '34℃ 限售冷饮（教学模拟）', note: '预设的 0 或 −1 次扰动（当前 ' + (reading.fluctuation === 0 ? '0' : fmtSigned(reading.fluctuation, 0)) + ' 次）' },
      ]
    : [
        { x: reading.coolDrinks, y: reading.coolRescues, title: '22℃ 凉爽日（教学模拟）', note: '气温 Z 较低' },
        { x: reading.hotDrinks, y: reading.hotRescues, title: '34℃ 酷暑日（教学模拟）', note: '气温 Z 较高' },
      ]
  let hoveredPt = null
  if (hover) {
    let bestD = Infinity
    for (const pt of hoverPts) {
      const dist = Math.hypot(hover.sx - px(pt.x), hover.sy - py(pt.y))
      if (dist < bestD && dist < 48) {
        bestD = dist
        hoveredPt = pt
      }
    }
  }

  return <>
    <div className="demo-controls sk-ext-controls">
      {isControlled ? (
        <label>限售冷饮日销量
          <input
            type="range"
            min={120}
            max={480}
            step={20}
            value={reading.xLimit}
            aria-valuetext={reading.xLimit + ' 杯/天'}
            onChange={(e) => setView({ ...view, xLimit: +e.target.value })}
          />
          <b>{reading.xLimit} 杯/天</b>
        </label>
      ) : (
        <span className="sk-tick-label">教学模拟：切换至「固定 34℃ 控制变量对比」可拖动限售冷饮销量滑块。</span>
      )}
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={isControlled
        ? '教学模拟：固定 34℃ 控制变量对比。限售冷饮日销量 ' + reading.limitedDrinks + ' 杯，救生次数 ' + reading.limitedRescues + ' 次；正常售卖 480 杯、救生 14 次（基线模拟值，含预设的 0 或 −1 次扰动，由限售档位奇偶性决定）。模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果。'
        : '教学模拟：跨气温混看 22℃（冷饮 120 杯，救生 2 次）与 34℃（冷饮 480 杯，救生 14 次），呈现表面正相关，模拟中预置由第三变量日最高气温共同驱动以演示混杂变量，不等于真实世界仅控制气温就已证明无因果。'}
      {...handlers}
    >
      <defs>
        <marker id="sk-s2-arrow-primary" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--primary-strong)" />
        </marker>
      </defs>

      {/* 顶部显式「教学模拟」标注栏 */}
      <rect x="12" y="8" width={viewW - 24} height="26" rx="7" className="sk-ext-stats-bar" />
      <text x="20" y="25" className="sk-ext-label-signal">【教学模拟】</text>
      <text x="96" y="25" className="sk-ext-label-fg">
        {isControlled ? '固定 34℃ 控制变量' : '跨气温混看（未控制 Z）'}
      </text>
      <text x={viewW - 22} y="25" textAnchor="end" className="sk-ext-label-primary">
        {isControlled
          ? '销量 ' + fmtSigned(reading.drinkChange, 0) + ' 杯 → 救生 ' + (reading.rescueChange === 0 ? '0' : fmtSigned(reading.rescueChange, 0)) + ' 次'
          : '+360 杯 → +12 次（表面相关）'}
      </text>

      {/* 左侧散点对比区 */}
      <text x={(bounds.x0 + bounds.x1) / 2} y="48" textAnchor="middle" className="kc-plot-label sk-axis-title">
        冷饮日销量 X vs 海滩救生 Y
      </text>
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 120, 240, 360, 480].map(px)}
        majorY={[0, 4, 8, 12, 16].map(py)}
      />
      <path d={'M ' + bounds.x0 + ' ' + bounds.y0 + ' V ' + bounds.y1 + ' H ' + bounds.x1} className="kc-plot-axis sk-axis" />
      {[0, 120, 240, 360, 480].map((val) => (
        <text key={val} x={px(val)} y={bounds.y1 + 15} textAnchor="middle" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      {[0, 4, 8, 12, 16].map((val) => (
        <text key={val} x={bounds.x0 - 6} y={py(val) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{val}</text>
      ))}
      <text x={bounds.x1} y="250" textAnchor="end" className="sk-tick-label">冷饮日销量 X / 杯（纵轴：救生次数 / 次）</text>

      {!isControlled ? (
        <g>
          {/* 跨气温表面正相关斜线 */}
          <line
            x1={px(reading.coolDrinks)}
            y1={py(reading.coolRescues)}
            x2={px(reading.hotDrinks)}
            y2={py(reading.hotRescues)}
            className="sk-ext-extrap-line"
          />
          <text
            x={(px(reading.coolDrinks) + px(reading.hotDrinks)) / 2}
            y={(py(reading.coolRescues) + py(reading.hotRescues)) / 2 - 12}
            textAnchor="middle"
            className="sk-ext-label-signal sk-halo-label"
          >
            表面正相关假象
          </text>

          {/* 22℃ 凉爽日 */}
          <LuminousPoint cx={px(reading.coolDrinks)} cy={py(reading.coolRescues)} r={5} variant="series-b" />
          <text x={px(reading.coolDrinks) + 8} y={py(reading.coolRescues) + 14} textAnchor="start" className="sk-ext-label-series-b sk-halo-label">
            22℃: 120杯 / 2次
          </text>

          {/* 34℃ 酷暑日 */}
          <LuminousPoint cx={px(reading.hotDrinks)} cy={py(reading.hotRescues)} r={5.4} variant="signal" />
          <text x={px(reading.hotDrinks) - 6} y={py(reading.hotRescues) - 12} textAnchor="end" className="sk-ext-label-signal sk-halo-label">
            34℃: 480杯 / 14次
          </text>
        </g>
      ) : (
        <g>
          {/* 34℃ 稳定带（13–14 次） */}
          <rect
            x={bounds.x0}
            y={py(14.6)}
            width={bounds.x1 - bounds.x0}
            height={py(12.4) - py(14.6)}
            className="sk-zone-tint"
          />
          <line x1={bounds.x0} x2={bounds.x1} y1={py(14)} y2={py(14)} className="sk-ext-mean-line" />
          <text x={bounds.x0 + 4} y={py(16.8)} className="sk-ext-label-primary sk-halo-label">
            34℃ 稳定带 (13–14次)
          </text>

          {/* 22℃ 弱化对照点 */}
          <circle cx={px(reading.coolDrinks)} cy={py(reading.coolRescues)} r="4" className="sk-ext-hollow-muted" />
          <text x={px(reading.coolDrinks) + 8} y={py(reading.coolRescues) + 4} className="sk-ext-label-muted sk-halo-label">
            22℃ 参考 (2次)
          </text>

          {/* 正常售卖与限售冷饮连线 */}
          <line
            x1={px(reading.limitedDrinks)}
            y1={py(reading.limitedRescues)}
            x2={px(reading.hotDrinks)}
            y2={py(reading.hotRescues)}
            className="sk-curve-glow"
          />
          <line
            x1={px(reading.limitedDrinks)}
            y1={py(reading.limitedRescues)}
            x2={px(reading.hotDrinks)}
            y2={py(reading.hotRescues)}
            className="kc-plot-goal sk-anim"
          />

          {/* 正常售卖 480 杯 / 14 次 */}
          <circle cx={px(reading.hotDrinks)} cy={py(reading.hotRescues)} r="4.8" className="kc-plot-point" />
          {reading.limitedDrinks < 420 && (
            <text x={bounds.x1 - 2} y={py(reading.hotRescues) - 9} textAnchor="end" className="sk-ext-label-fg sk-halo-label">
              正常 480杯/14次
            </text>
          )}

          {/* 限售冷饮点（动态滑块） */}
          <LuminousPoint cx={px(reading.limitedDrinks)} cy={py(reading.limitedRescues)} r={5.4} variant="signal" />
          <text
            x={reading.limitedDrinks >= 340 ? px(reading.limitedDrinks) - 4 : Math.max(bounds.x0 + 6, px(reading.limitedDrinks))}
            y={py(reading.limitedRescues) + 21}
            textAnchor={reading.limitedDrinks >= 340 ? 'end' : reading.limitedDrinks <= 160 ? 'start' : 'middle'}
            className="sk-ext-label-signal sk-halo-label"
          >
            {reading.limitedDrinks === reading.hotDrinks
              ? '正常/限售 480杯 / 14次'
              : '限售 ' + reading.limitedDrinks + '杯 / ' + reading.limitedRescues + '次'}
          </text>
        </g>
      )}

      {/* 右侧分隔线 */}
      <line x1="278" x2="278" y1="42" y2="254" className="sk-ext-divider" />

      {/* 右侧：三变量因果路径示意图 */}
      <text x="354" y="48" textAnchor="middle" className="kc-plot-label sk-axis-title">
        三变量因果路径
      </text>

      {/* Z 节点 */}
      <rect x="292" y="64" width="124" height="44" rx="10" className="sk-ext-cell-tp" />
      <text x="354" y="82" textAnchor="middle" className="sk-ext-label-primary">第三变量 Z</text>
      <text x="354" y="99" textAnchor="middle" className="sk-ext-cell-sub">
        日最高气温{isControlled ? '（固定34℃）' : ''}
      </text>

      {/* Z → X 与 Z → Y 箭头 */}
      <line x1="332" y1="108" x2="314" y2="152" stroke="var(--primary-strong)" strokeWidth="2.1" markerEnd="url(#sk-s2-arrow-primary)" />
      <line x1="376" y1="108" x2="394" y2="152" stroke="var(--primary-strong)" strokeWidth="2.1" markerEnd="url(#sk-s2-arrow-primary)" />
      <text x="304" y="132" textAnchor="middle" className="sk-ext-label-primary sk-halo-label">驱动</text>
      <text x="404" y="132" textAnchor="middle" className="sk-ext-label-primary sk-halo-label">驱动</text>

      {/* X 节点 */}
      <rect x="288" y="156" width="58" height="42" rx="8" className="sk-ext-cell-tn" />
      <text x="317" y="173" textAnchor="middle" className="sk-ext-label-fg">X</text>
      <text x="317" y="190" textAnchor="middle" className="sk-tick-label">冷饮销量</text>

      {/* Y 节点 */}
      <rect x="362" y="156" width="58" height="42" rx="8" className="sk-ext-cell-fp" />
      <text x="391" y="173" textAnchor="middle" className="sk-ext-label-signal">Y</text>
      <text x="391" y="190" textAnchor="middle" className="sk-tick-label">救生次数</text>

      {/* X ⇏ Y 非因果标识 */}
      <line x1="346" y1="177" x2="362" y2="177" className="sk-threshold-line" />
      <text x="354" y="217" textAnchor="middle" className="sk-ext-label-signal">X ⇏ Y（预置无因果）</text>
      <text x="354" y="236" textAnchor="middle" className="sk-tick-label">模拟演示混杂变量</text>
      <text x="354" y="250" textAnchor="middle" className="sk-tick-label">预设 0 或 −1 次扰动</text>

      {hoveredPt && (
        <CalloutPill
          anchorX={px(hoveredPt.x)}
          anchorY={py(hoveredPt.y)}
          viewW={viewW}
          viewH={viewH}
          title={hoveredPt.title}
          lines={[
            '冷饮销量：' + hoveredPt.x + ' 杯/天',
            '救生次数：' + hoveredPt.y + ' 次/天',
            hoveredPt.note,
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色箭头：共同原因 Z → X 与 Z → Y</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色标记：X ⇏ Y（教学模拟数据）</li>
    </ul>
    <p className="demo-note" role="status">
      【教学模拟】{isControlled
        ? '固定气温 34℃ 后，限售冷饮使销量从 480 杯降至 ' + reading.limitedDrinks + ' 杯（变化 ' + fmtSigned(reading.drinkChange, 0) + ' 杯），救生次数为 ' + reading.limitedRescues + ' 次（相对基线模拟值 14 次变化 ' + (reading.rescueChange === 0 ? '0' : fmtSigned(reading.rescueChange, 0)) + ' 次）。此处采用预设的 0 或 −1 次扰动（由限售档位奇偶性决定）；模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果。'
        : '跨气温混看时，22℃ 凉爽日（120 杯、2 次）与 34℃ 酷暑日（480 杯、14 次）同时升高，呈现表面正相关假象；教学模拟中预置第三变量 Z（日最高气温）同时驱动两者，仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果。'}
    </p>
  </>
}

// ---------- 3. discrete-vs-continuous-rounding（高中） ----------
export function DiscreteVsContinuousRoundingDemo({ option = 0, view = {}, setView }) {
  const isUpper = Number(option) === 1
  const currentAmount = isUpper ? (view.notebookBudget ?? 100) : (view.busPeople ?? 135)
  const reading = roundingConstraintReading(isUpper ? 'upper' : 'lower', currentAmount)

  const viewW = 440
  const viewH = 270
  const x0 = 36
  const x1 = 404
  const axisY = 108

  const minTick = Math.max(0, reading.floorVal - 2)
  const maxTick = reading.ceilVal + 2
  const span = Math.max(1, maxTick - minTick)
  const px = (val) => x0 + ((val - minTick) / span) * (x1 - x0)
  const ticks = []
  for (let k = minTick; k <= maxTick; k++) ticks.push(k)

  const contX = px(reading.continuous)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: x0 - 10, x1: x1 + 10, y0: 66, y1: 146 })
  const hoverInt = hover
    ? clamp(Math.round(minTick + ((hover.sx - x0) / (x1 - x0)) * span), minTick, maxTick)
    : null

  const onSliderChange = (nextVal) => {
    if (isUpper) {
      setView({ ...view, notebookBudget: nextVal })
    } else {
      setView({ ...view, busPeople: nextVal })
    }
  }

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>{isUpper ? '采购预算 B' : '研学总人数 N'}
        <input
          type="range"
          min={isUpper ? 40 : 70}
          max={isUpper ? 160 : 190}
          step={5}
          value={reading.amount}
          aria-valuetext={reading.amount + ' ' + reading.amountUnit}
          onChange={(e) => onSliderChange(+e.target.value)}
        />
        <b>{reading.amount} {reading.amountUnit}</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'整数格约束数轴图：' + reading.expression + '，连续解 x = ' + fmt(reading.continuous, 2) + ' ' + reading.unitLabel + '。' + reading.roundingDirection + '得最优可行整数解 ' + reading.optimalVal + ' ' + reading.unitLabel + '（' + reading.optimalTotal + ' ' + reading.totalUnit + '）。'}
      {...handlers}
    >
      {/* 顶部摘要栏 */}
      <rect x="12" y="8" width={viewW - 24} height="26" rx="7" className="sk-ext-stats-bar" />
      <text x="22" y="25" className="sk-ext-label-fg">
        约束：{reading.expression}（{isUpper ? '上界 · 向下取整' : '下界 · 向上取整'}）
      </text>
      <text x={viewW - 22} y="25" textAnchor="end" className="sk-ext-label-primary">
        连续解 x ≈ {fmt(reading.continuous, 2)} {reading.unitLabel} → 选 {reading.optimalVal} {reading.unitLabel}
      </text>

      {/* 可行与不可行连续区间色带 */}
      {isUpper ? (
        <>
          <rect x={x0} y="76" width={Math.max(2, contX - x0)} height="54" rx="4" className="sk-zone-tint" />
          <rect x={contX} y="76" width={Math.max(2, x1 - contX)} height="54" rx="4" className="sk-zone-signal" />
          <text x={(x0 + contX) / 2} y="64" textAnchor="middle" className="sk-ext-label-primary">可行区 x ≤ {fmt(reading.continuous, 2)}</text>
          <text x={(contX + x1) / 2} y="64" textAnchor="middle" className="sk-ext-label-signal">超支不可行</text>
        </>
      ) : (
        <>
          <rect x={x0} y="76" width={Math.max(2, contX - x0)} height="54" rx="4" className="sk-zone-signal" />
          <rect x={contX} y="76" width={Math.max(2, x1 - contX)} height="54" rx="4" className="sk-zone-tint" />
          <text x={(x0 + contX) / 2} y="64" textAnchor="middle" className="sk-ext-label-signal">座位不足不可行</text>
          <text x={(contX + x1) / 2} y="64" textAnchor="middle" className="sk-ext-label-primary">可行区 x ≥ {fmt(reading.continuous, 2)}</text>
        </>
      )}

      {/* 数轴主线 */}
      <line x1={x0} x2={x1} y1={axisY} y2={axisY} className="sk-axis" />

      {/* 连续解竖线 */}
      <line x1={contX} x2={contX} y1="72" y2="136" className="sk-threshold-glow sk-anim" />
      <line x1={contX} x2={contX} y1="72" y2="136" className="sk-threshold-line sk-anim" />
      <rect x={clamp(contX - 38, 14, viewW - 90)} y="138" width="76" height="19" rx="9" className="sk-badge-bg sk-anim" />
      <text x={clamp(contX, 52, viewW - 52)} y="151" textAnchor="middle" className="sk-badge-signal sk-anim">
        x ≈ {fmt(reading.continuous, 2)}
      </text>

      {/* 整数格点 */}
      {ticks.map((k) => {
        const tx = px(k)
        const feasible = isUpper ? k * reading.unitSize <= reading.amount : k * reading.unitSize >= reading.amount
        const isOptimal = k === reading.optimalVal
        return (
          <g key={k}>
            <line x1={tx} x2={tx} y1={axisY - 6} y2={axisY + 6} className="sk-axis" />
            {isOptimal ? (
              <LuminousPoint cx={tx} cy={axisY} r={6} variant="primary" />
            ) : feasible ? (
              <circle cx={tx} cy={axisY} r="4.6" className="kc-plot-point" />
            ) : (
              <circle cx={tx} cy={axisY} r="4.6" className="sk-ext-hollow-muted" />
            )}
            <text
              x={tx}
              y={axisY - 14}
              textAnchor="middle"
              className={isOptimal ? 'sk-ext-label-primary sk-halo-label' : feasible ? 'sk-ext-label-fg' : 'sk-ext-label-muted'}
            >
              {k}{reading.unitLabel}
            </text>
          </g>
        )
      })}

      {/* 下方 ⌊x⌋ vs ⌈x⌉ 对照卡片 */}
      <rect
        x="18"
        y="170"
        width="194"
        height="68"
        rx="9"
        className={reading.floorFeasible ? 'sk-ext-cell-tp' : 'sk-ext-cell-fp'}
      />
      <text x="115" y="188" textAnchor="middle" className="sk-ext-cell-title">
        向下取整 ⌊x⌋ = {reading.floorVal} {reading.unitLabel}{!reading.isExact && reading.roundedVal === reading.floorVal ? '（也是四舍五入）' : ''}
      </text>
      <text x="115" y="210" textAnchor="middle" className="sk-ext-cell-num">
        {reading.floorTotal} {reading.totalUnit}
      </text>
      <text
        x="115"
        y="228"
        textAnchor="middle"
        className={reading.floorFeasible ? 'sk-ext-label-primary' : 'sk-ext-label-signal'}
      >
        {isUpper
          ? '结余 ' + reading.floorDiff + ' 元 · 可行'
          : (reading.floorFeasible ? '正好满足 · 可行' : '差 ' + Math.abs(reading.floorDiff) + ' 座 · 不可行')}
      </text>

      <rect
        x="228"
        y="170"
        width="194"
        height="68"
        rx="9"
        className={reading.ceilFeasible ? 'sk-ext-cell-tp' : 'sk-ext-cell-fp'}
      />
      <text x="325" y="188" textAnchor="middle" className="sk-ext-cell-title">
        向上取整 ⌈x⌉ = {reading.ceilVal} {reading.unitLabel}{!reading.isExact && reading.roundedVal === reading.ceilVal ? '（也是四舍五入）' : ''}
      </text>
      <text x="325" y="210" textAnchor="middle" className="sk-ext-cell-num">
        {reading.ceilTotal} {reading.totalUnit}
      </text>
      <text
        x="325"
        y="228"
        textAnchor="middle"
        className={reading.ceilFeasible ? 'sk-ext-label-primary' : 'sk-ext-label-signal'}
      >
        {isUpper
          ? (reading.ceilFeasible ? '正好用完 · 可行' : '超支 ' + reading.ceilDiff + ' 元 · 不可行')
          : '空余 ' + reading.ceilDiff + ' 座 · 租金 ' + reading.ceilCost + ' 元 · 可行'}
      </text>

      {/* 底部警示语 */}
      <text x={viewW / 2} y="256" textAnchor="middle" className={reading.roundedViolates ? 'sk-ext-label-signal' : 'sk-tick-label'}>
        {reading.isExact
          ? '当前恰好整除，⌊x⌋ 与 ⌈x⌉ 相同，无需取整权衡。'
          : reading.roundedViolates
            ? '四舍五入取 ' + reading.roundedVal + ' ' + reading.unitLabel + '可能违反约束！必须按不等号方向取整。'
            : '当前四舍五入恰好与可行方向一致，但仍须代入原约束复核。'}
      </text>

      {hoverInt !== null && (() => {
        const total = hoverInt * reading.unitSize
        const ok = isUpper ? total <= reading.amount : total >= reading.amount
        const costLine = isUpper
          ? '总花费：' + total + ' 元（预算 ' + reading.amount + ' 元）'
          : '载客量：' + total + ' 座 · 租金 ' + (hoverInt * 800) + ' 元'
        return (
          <CalloutPill
            anchorX={px(hoverInt)}
            anchorY={axisY}
            viewW={viewW}
            viewH={viewH}
            title={'检验整数解 x = ' + hoverInt + ' ' + reading.unitLabel}
            lines={[
              costLine,
              ok ? '代回约束：可行' : '代回约束：不可行（违反约束）',
            ]}
          />
        )
      })()}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />青色实点：满足约束的整数格点</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：连续解 x = {fmt(reading.continuous, 2)}</li>
    </ul>
    <p className="demo-note" role="status">
      {isUpper
        ? '预算 ' + reading.amount + ' 元买 18 元笔记本：连续解 x = ' + reading.amount + ' ÷ 18 ≈ ' + fmt(reading.continuous, 2) + ' 本。向下取整 ⌊x⌋ = ' + reading.floorVal + ' 本（' + reading.floorCost + ' 元，结余 ' + reading.floorDiff + ' 元，可行）；' + (reading.isExact ? '恰好整除。' : '向上取整 ⌈x⌉ = ' + reading.ceilVal + ' 本（' + reading.ceilCost + ' 元，超支 ' + reading.ceilDiff + ' 元，不可行）。')
        : reading.amount + ' 人租 32 座大巴：连续解 x = ' + reading.amount + ' ÷ 32 ≈ ' + fmt(reading.continuous, 2) + ' 辆。' + (reading.isExact ? '恰好整除，共 ' + reading.optimalVal + ' 辆，总租金 ' + reading.optimalCost + ' 元。' : '向下取整 ⌊x⌋ = ' + reading.floorVal + ' 辆（' + reading.floorTotal + ' 座，差 ' + Math.abs(reading.floorDiff) + ' 座，不可行）；向上取整 ⌈x⌉ = ' + reading.ceilVal + ' 辆（' + reading.ceilTotal + ' 座，可行，总租金 ' + reading.ceilCost + ' 元）。')}
      {reading.roundedViolates ? ' 四舍五入可能违反约束，不能代替约束检验。' : ''}
    </p>
  </>
}
