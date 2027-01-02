import React, { useState } from 'react'
import {
  formatJunior2Number,
  SHOOTING_A,
  SHOOTING_B,
  SHOOTING_C_DEFAULT_X5,
  SHOOTING_C_MIN_X5,
  SHOOTING_C_MAX_X5,
  shootingC,
  rangeStats,
  UNIT_SPEED_DEFAULTS,
  unitSpeedReading,
  COIN_ENUM_DEFAULTS,
  enumerateCoins,
  unorderedDemoMissing,
} from './demos-extended-junior2.js'
import { CalloutPill, useSvgPointer, clamp } from './sketches/SketchKit.jsx'

// 中学扩展初中卡（batch 2）3 张专属交互概念图。
// 组件签名统一：{ card, option = 0, value, view = {}, setView }。
// 颜色全部基于全局主题变量与 sketches.css 已有类名，浅深双主题均保证可读对比度。

const fmt = (value, digits = 2) => formatJunior2Number(value, digits)

// 统计某组数据在各个整数环数上的堆叠位置
function buildDotStack(values, px, baseY, stepY = 10) {
  const counts = new Map()
  return values.map((val, idx) => {
    const level = counts.get(val) ?? 0
    counts.set(val, level + 1)
    return {
      id: idx,
      val,
      cx: px(val),
      cy: baseY - 8 - level * stepY,
    }
  })
}

// ---------- 1. range-and-spread（极差与数据波动） ----------
export function RangeAndSpreadDemo({ option = 0, view = {}, setView }) {
  const x5 = clamp(
    Math.round(Number(view.x5 ?? SHOOTING_C_DEFAULT_X5)),
    SHOOTING_C_MIN_X5,
    SHOOTING_C_MAX_X5,
  )
  const arrC = shootingC(x5)
  const statsA = rangeStats(SHOOTING_A)
  const statsB = rangeStats(SHOOTING_B)
  const statsC = rangeStats(arrC)

  const focusRange = option === 1
  const viewW = 440
  const viewH = 320
  const x0 = 104
  const x1 = 412
  const minTick = 3
  const maxTick = 10
  const px = (score) => x0 + ((score - minTick) / (maxTick - minTick)) * (x1 - x0)

  const rows = [
    {
      key: 'A',
      name: '甲',
      stats: statsA,
      baseY: 92,
      stroke: 'var(--primary-strong)',
      fill: 'var(--primary-strong)',
      textColor: 'var(--primary-strong)',
      tint: 'color-mix(in srgb, var(--primary) 13%, transparent)',
      halo: 'var(--sk-glow-primary)',
    },
    {
      key: 'B',
      name: '乙',
      stats: statsB,
      baseY: 160,
      stroke: 'var(--sk-series-b)',
      fill: 'var(--sk-series-b)',
      textColor: 'var(--sk-series-b-text)',
      tint: 'color-mix(in srgb, var(--sk-series-b) 13%, transparent)',
      halo: 'var(--sk-glow-series-b)',
    },
    {
      key: 'C',
      name: '丙',
      stats: statsC,
      baseY: 250,
      stroke: 'var(--signal)',
      fill: 'var(--signal)',
      textColor: 'var(--sk-signal-text)',
      tint: 'color-mix(in srgb, var(--signal) 13%, transparent)',
      halo: 'var(--sk-glow-signal)',
    },
  ]

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: x0 - 12, x1: x1 + 12, y0: 42, y1: 278 })
  let hoverInfo = null
  if (hover) {
    let closest = rows[0]
    let minDy = Infinity
    for (const row of rows) {
      const center = row.baseY - 12
      const dy = Math.abs(hover.sy - center)
      if (dy < minDy) {
        minDy = dy
        closest = row
      }
    }
    const score = clamp(Math.round(minTick + ((hover.sx - x0) / (x1 - x0)) * (maxTick - minTick)), minTick, maxTick)
    const countAtScore = closest.stats.values.filter((v) => v === score).length
    hoverInfo = { row: closest, score, countAtScore }
  }

  const updateX5 = (nextVal) => {
    const clamped = clamp(Math.round(Number(nextVal)), SHOOTING_C_MIN_X5, SHOOTING_C_MAX_X5)
    setView?.({ ...view, x5: clamped })
  }

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>丙第 5 枪 x₅
        <input
          type="range"
          min={SHOOTING_C_MIN_X5}
          max={SHOOTING_C_MAX_X5}
          step={1}
          value={x5}
          aria-valuetext={x5 + ' 环'}
          onChange={(e) => updateX5(e.target.value)}
        />
        <b>{x5} 环</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'三组射击成绩同步点图：甲均值 ' + fmt(statsA.mean) + ' 环、极差 ' + statsA.range + ' 环；乙均值 ' + fmt(statsB.mean) + ' 环、极差 ' + statsB.range + ' 环；丙（第 5 枪 ' + x5 + ' 环）均值 ' + fmt(statsC.mean) + ' 环、极差 ' + statsC.range + ' 环。'}
      {...handlers}
    >
      {/* 顶部状态摘要条 */}
      <rect x="12" y="8" width={viewW - 24} height="24" rx="6" className="sk-ext-stats-bar" />
      <text x="20" y="24" className="sk-ext-label-fg">
        {focusRange ? '看极差：R = 最大 − 最小' : '看平均环数：均值竖线对齐'}
      </text>
      <text x={viewW - 20} y="24" textAnchor="end" className="sk-ext-label-primary">
        甲 R={statsA.range} · 乙 R={statsB.range} · 丙 R={statsC.range}
      </text>

      {/* 纵向参考网格线 */}
      {[3, 4, 5, 6, 7, 8, 9, 10].map((tick) => (
        <line
          key={'grid-' + tick}
          x1={px(tick)}
          x2={px(tick)}
          y1={42}
          y2={278}
          className="sk-grid-minor"
        />
      ))}

      {/* option=0 时突出甲、乙均值 8 环对齐参考线 */}
      {!focusRange && (
        <g aria-hidden="true">
          <line
            x1={px(8)}
            x2={px(8)}
            y1={42}
            y2={278}
            stroke="var(--primary-strong)"
            strokeWidth="1.6"
            strokeDasharray="5 4"
            opacity="0.65"
          />
          <rect x={px(8) - 38} y="37" width="76" height="16" rx="8" className="sk-ext-pill-primary" />
          <text x={px(8)} y="48.5" textAnchor="middle" className="sk-ext-label-primary">
            甲乙均值 8 环
          </text>
        </g>
      )}

      {/* 三行同步数轴点图 */}
      {rows.map((row) => {
        const dots = buildDotStack(row.stats.values, px, row.baseY, 10)
        const minX = px(row.stats.min)
        const maxX = px(row.stats.max)
        const meanX = px(row.stats.mean)
        const spanW = Math.max(0, maxX - minX)
        const bracketY = row.baseY + 11
        const showMeanHighlight = !focusRange
        const isHoveredRow = hoverInfo && hoverInfo.row.key === row.key

        return (
          <g key={row.key}>
            {/* 极差跨度着色带（option=1 突出） */}
            {spanW > 0 && (
              <rect
                x={minX}
                y={row.baseY - 40}
                width={spanW}
                height={40}
                rx="4"
                fill={row.tint}
                opacity={focusRange ? 1 : 0.28}
              />
            )}

            {/* 行标题与关键指标 */}
            <text
              x={92}
              y={row.baseY - 16}
              textAnchor="end"
              fill={row.textColor}
              fontSize="12"
              fontWeight="700"
            >
              {row.name}
              {row.key === 'C' ? ' (x₅=' + x5 + ')' : ''}
            </text>
            <text x={92} y={row.baseY - 1} textAnchor="end" fill="var(--muted)" fontSize="10" fontWeight="500">
              {focusRange
                ? 'R=' + row.stats.range + ' (' + row.stats.min + '–' + row.stats.max + ')'
                : '均值 ' + fmt(row.stats.mean) + ' 环'}
            </text>

            {/* 单行水平数轴线 */}
            <line
              x1={x0}
              x2={x1}
              y1={row.baseY}
              y2={row.baseY}
              stroke={isHoveredRow ? row.stroke : 'var(--sk-axis)'}
              strokeWidth={isHoveredRow ? 1.8 : 1.25}
            />

            {/* 均值竖虚线 */}
            <line
              x1={meanX}
              x2={meanX}
              y1={row.baseY - 38}
              y2={row.baseY + 2}
              stroke={row.stroke}
              strokeWidth={showMeanHighlight ? 2.1 : 1.2}
              strokeDasharray="4 3"
              opacity={showMeanHighlight ? 1 : 0.45}
            />
            {showMeanHighlight && (
              <polygon
                points={(meanX - 4) + ',' + (row.baseY - 44) + ' ' + (meanX + 4) + ',' + (row.baseY - 44) + ' ' + meanX + ',' + (row.baseY - 37)}
                fill={row.stroke}
              />
            )}

            {/* 数据圆点 */}
            {dots.map((dot) => {
              const isC5 = row.key === 'C' && dot.id === 4
              return (
                <g key={dot.id}>
                  {isC5 && <circle cx={dot.cx} cy={dot.cy} r="9" fill={row.halo} />}
                  <circle
                    cx={dot.cx}
                    cy={dot.cy}
                    r={isC5 ? 5.2 : 4.4}
                    fill={isC5 ? 'var(--surface)' : row.fill}
                    stroke={isC5 ? row.stroke : 'var(--surface)'}
                    strokeWidth={isC5 ? 2.2 : 1.4}
                  />
                </g>
              )
            })}

            {/* 极差跨度括号 R = x_max − x_min */}
            <g opacity={focusRange ? 1 : 0.55}>
              {spanW > 0 ? (
                <>
                  <path
                    d={'M ' + minX + ' ' + (bracketY - 4) + ' V ' + bracketY + ' H ' + maxX + ' V ' + (bracketY - 4)}
                    fill="none"
                    stroke={row.stroke}
                    strokeWidth={focusRange ? 2 : 1.3}
                    strokeLinecap="round"
                  />
                  <text
                    x={(minX + maxX) / 2}
                    y={bracketY + 12}
                    textAnchor="middle"
                    fill={row.textColor}
                    fontSize="10"
                    fontWeight="650"
                    className="sk-halo-label"
                  >
                    R = {row.stats.max} − {row.stats.min} = {row.stats.range} 环
                  </text>
                </>
              ) : (
                <text
                  x={minX}
                  y={bracketY + 10}
                  textAnchor="middle"
                  fill={row.textColor}
                  fontSize="10"
                  fontWeight="650"
                >
                  R = 0 环
                </text>
              )}
            </g>

            {/* option=1 且丙 x5=4 时点出同极差但聚集度不同 */}
            {focusRange && row.key === 'C' && x5 === 4 && (
              <g>
                <rect x={x0 + 2} y={row.baseY - 56} width="190" height="17" rx="8.5" className="sk-badge-bg" />
                <text x={x0 + 97} y={row.baseY - 44} textAnchor="middle" className="sk-badge-signal">
                  与乙同极差 5 环，但 4 枪在 9 环
                </text>
              </g>
            )}
          </g>
        )
      })}

      {/* 底部共享环数刻度轴 */}
      <line x1={x0} x2={x1} y1={278} y2={278} className="sk-axis" />
      {[3, 4, 5, 6, 7, 8, 9, 10].map((tick) => (
        <g key={'tick-' + tick}>
          <line x1={px(tick)} x2={px(tick)} y1={275} y2={282} className="sk-axis" />
          <text x={px(tick)} y={291} textAnchor="middle" className="sk-tick-label">{tick}</text>
        </g>
      ))}
      <text x={x1} y={311} textAnchor="end" className="sk-axis-title">射击环数 / 环</text>

      {/* 悬停读数胶囊 */}
      {hoverInfo && (
        <g pointerEvents="none">
          <line
            x1={px(hoverInfo.score)}
            x2={px(hoverInfo.score)}
            y1={hoverInfo.row.baseY - 40}
            y2={hoverInfo.row.baseY + 4}
            className="sk-crosshair-line"
          />
          <CalloutPill
            anchorX={px(hoverInfo.score)}
            anchorY={hoverInfo.row.baseY - 26}
            viewW={viewW}
            viewH={viewH}
            title={hoverInfo.row.name + ' · ' + hoverInfo.score + ' 环（出现 ' + hoverInfo.countAtScore + ' 枪）'}
            lines={[
              '均值 ' + fmt(hoverInfo.row.stats.mean) + ' 环 · 极差 R = ' + hoverInfo.row.stats.range + ' 环',
              '各枪距均值平均偏离 ' + fmt(hoverInfo.row.stats.meanAbsDev) + ' 环',
            ]}
          />
        </g>
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />甲 [8,8,8,9,7]（R=2）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />乙 [5,10,6,9,10]（R=5）</li>
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />空心橙圈：丙第 5 枪 x₅ = {x5} 环（R={statsC.range}）</li>
    </ul>
    <p className="demo-note" role="status">
      {focusRange
        ? '甲极差 2 环（7–9 环），乙极差 5 环（5–10 环），甲发挥更平稳。丙当前极差 ' + statsC.range + ' 环、各枪距均值平均偏离 ' + fmt(statsC.meanAbsDev) + ' 环；' + (x5 === 4 ? '与乙同样是极差 5 环，但丙前 4 枪稳定在 9 环，内部聚集情况与乙（平均偏离 2 环）完全不同。' : '拖动滑块把丙第 5 枪调回 4 环，可对比「极差同为 5 环但分布不同」的反例。')
        : '甲与乙的平均环数都是 8 环（均值竖线完全重合），单看均值分不出稳定性差异；丙当前平均环数为 ' + fmt(statsC.mean) + ' 环。切换「看极差（最大 − 最小）」可对比波动跨度。'}
    </p>
  </>
}

// ---------- 2. unit-dimensional-check（比例、换算率与单位一致性检查） ----------
export function UnitDimensionalCheckDemo({ option = 0, view = {}, setView }) {
  const sKm = clamp(Math.round(Number(view.sKm ?? UNIT_SPEED_DEFAULTS.sKm)), UNIT_SPEED_DEFAULTS.minS, UNIT_SPEED_DEFAULTS.maxS)
  const tMin = clamp(
    Math.round(Number(view.tMin ?? UNIT_SPEED_DEFAULTS.tMin) / UNIT_SPEED_DEFAULTS.stepT) * UNIT_SPEED_DEFAULTS.stepT,
    UNIT_SPEED_DEFAULTS.minT,
    UNIT_SPEED_DEFAULTS.maxT,
  )
  const reading = unitSpeedReading(sKm, tMin)
  const isConverted = option === 1

  const viewW = 440
  const viewH = 278
  const rulerX0 = 136
  const rulerX1 = 412
  const rulerW = rulerX1 - rulerX0
  const rulerMax = Math.max(20, Math.ceil(reading.correctSpeed / 10) * 10)
  const rx = (val) => rulerX0 + clamp(val / rulerMax, 0, 1) * rulerW
  const ticks = [0, rulerMax / 4, rulerMax / 2, (rulerMax * 3) / 4, rulerMax].map((v) => Math.round(v))

  const wrongBarW = Math.max(3, rx(reading.wrongRaw) - rulerX0)
  const correctBarW = Math.max(4, rx(reading.correctSpeedExact) - rulerX0)

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: 14, x1: viewW - 14, y0: 132, y1: 256 })

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>路程 s
        <input
          type="range"
          min={UNIT_SPEED_DEFAULTS.minS}
          max={UNIT_SPEED_DEFAULTS.maxS}
          step={UNIT_SPEED_DEFAULTS.stepS}
          value={sKm}
          aria-valuetext={sKm + ' 千米'}
          onChange={(e) => setView?.({ ...view, sKm: +e.target.value, tMin })}
        />
        <b>{sKm} 千米</b>
      </label>
      <label>用时 t
        <input
          type="range"
          min={UNIT_SPEED_DEFAULTS.minT}
          max={UNIT_SPEED_DEFAULTS.maxT}
          step={UNIT_SPEED_DEFAULTS.stepT}
          value={tMin}
          aria-valuetext={tMin + ' 分钟'}
          onChange={(e) => setView?.({ ...view, sKm, tMin: +e.target.value })}
        />
        <b>{tMin} 分钟</b>
      </label>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg sk-interactive"
      role="img"
      aria-label={'骑行 ' + sKm + ' 千米用时 ' + tMin + ' 分钟。未统一单位直接相除得 ' + fmt(reading.wrongDisplay, 2) + ' 千米每分钟（低估 60 倍）；换算为 ' + reading.tHoursFraction + ' 小时后正确时速为 ' + fmt(reading.correctSpeed, 2) + ' 千米每时。'}
      {...handlers}
    >
      {/* 上区：单位约分过程条 */}
      <rect
        x="14"
        y="12"
        width={viewW - 28}
        height="108"
        rx="10"
        fill={isConverted ? 'var(--sk-zone-tint)' : 'var(--sk-infeasible-bg)'}
        stroke={isConverted ? 'var(--primary-strong)' : 'var(--signal)'}
        strokeWidth="1.25"
      />
      <text x="28" y="33" fill={isConverted ? 'var(--primary-strong)' : 'var(--sk-signal-text)'} fontSize="11.5" fontWeight="700">
        {isConverted ? '正确换算管道：乘以换算关系 1 小时 / 60 分钟，约去「分钟」' : '错误列式检查：时间未换算，单位无法变成「千米/时」'}
      </text>

      {!isConverted ? (
        <g>
          {/* 未换算算式块 */}
          <rect x="28" y="46" width="84" height="32" rx="7" className="sk-badge-bg" />
          <text x="70" y="66" textAnchor="middle" className="sk-ext-label-fg">{sKm} 千米</text>
          <text x="124" y="67" textAnchor="middle" className="sk-axis-title">÷</text>
          <rect x="136" y="46" width="90" height="32" rx="7" fill="var(--surface)" stroke="var(--signal)" strokeWidth="1.4" />
          <text x="181" y="66" textAnchor="middle" fill="var(--sk-signal-text)" fontSize="11" fontWeight="700">{tMin} 分钟</text>
          <text x="238" y="67" textAnchor="middle" className="sk-axis-title">=</text>
          <rect x="250" y="46" width="160" height="32" rx="7" fill="var(--surface)" stroke="var(--err)" strokeWidth="1.4" strokeDasharray="4 3" />
          <text x="330" y="66" textAnchor="middle" fill="var(--sk-err-text)" fontSize="11" fontWeight="700">
            {fmt(reading.wrongDisplay, 2)} 千米/分钟
          </text>
          <text x="28" y="102" fill="var(--sk-signal-text)" fontSize="10.2" fontWeight="600">
            若误写为「{fmt(reading.wrongDisplay, 2)} 千米/时」，等于 1 小时仅走 {reading.wrongMetersPerHour} 米，数值低估 60 倍。
          </text>
        </g>
      ) : (
        <g>
          {/* 第一步：约去「分钟」 */}
          <text x="28" y="60" className="sk-ext-label-fg">t = {tMin}</text>
          <text x="78" y="60" textAnchor="middle" fill="var(--sk-signal-text)" fontSize="11" fontWeight="700">分钟</text>
          <line x1="65" y1="63" x2="91" y2="49" stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" />

          <text x="101" y="60" textAnchor="middle" className="sk-axis-title">×</text>

          {/* 分数换算因子 (1 小时 / 60 分钟) */}
          <text x="150" y="51" textAnchor="middle" className="sk-ext-label-primary">1 小时</text>
          <line x1="116" y1="56" x2="184" y2="56" stroke="var(--fg)" strokeWidth="1.25" />
          <text x="150" y="70" textAnchor="middle" fill="var(--sk-signal-text)" fontSize="10.5" fontWeight="700">60 分钟</text>
          <line x1="142" y1="73" x2="173" y2="59" stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" />

          <text x="200" y="60" textAnchor="middle" className="sk-axis-title">=</text>
          <rect x="212" y="42" width="96" height="29" rx="7" className="sk-ext-pill-primary" />
          <text x="260" y="60.5" textAnchor="middle" className="sk-ext-label-primary">
            {reading.tHoursFraction} 小时
          </text>
          <text x="320" y="60" className="sk-tick-label">（已约去「分钟」）</text>

          {/* 第二步：正确时速算式 */}
          <rect x="28" y="81" width="382" height="28" rx="7" fill="var(--surface)" stroke="var(--primary-strong)" strokeWidth="1.2" />
          <text x="219" y="99" textAnchor="middle" className="sk-ext-label-primary">
            v = {sKm} 千米 ÷ ({reading.tHoursFraction} 小时) = {sKm} × 60 ÷ {tMin} = {fmt(reading.correctSpeed, 2)} 千米/时
          </text>
        </g>
      )}

      {/* 下区：双水平标尺对比 */}
      <text x="16" y="146" className="sk-axis-title">速度标尺对比（单位：千米/时，量程 0–{rulerMax}）</text>

      {/* 标尺网格刻度 */}
      {ticks.map((val, idx) => (
        <g key={'rt-' + idx}>
          <line x1={rx(val)} x2={rx(val)} y1="158" y2="240" className="sk-grid-minor" />
          <text x={rx(val)} y="253" textAnchor="middle" className="sk-tick-label">{val}</text>
        </g>
      ))}
      <line x1={rulerX0} x2={rulerX1} y1="240" y2="240" className="sk-axis" />

      {/* 步行参考刻度 5 km/h */}
      {rulerMax >= 15 && (
        <g aria-hidden="true">
          <line x1={rx(5)} x2={rx(5)} y1="158" y2="240" stroke="var(--muted)" strokeWidth="1.15" strokeDasharray="3 3" />
          <text x={rx(5)} y="269" textAnchor="middle" className="sk-tick-label">步行 ≈ 5</text>
        </g>
      )}
      <text x={rulerX1} y="269" textAnchor="end" className="sk-tick-label">千米/时</text>

      {/* 行 1：错误直接相除读数 */}
      <text x={rulerX0 - 10} y="177" textAnchor="end" fill={isConverted ? 'var(--muted)' : 'var(--sk-signal-text)'} fontSize="11" fontWeight="650">
        未换算直接除
      </text>
      <text x={rulerX0 - 10} y="190" textAnchor="end" className="sk-tick-label">
        ({sKm} ÷ {tMin})
      </text>
      <rect x={rulerX0} y="166" width={rulerW} height="22" rx="5" className="sk-bar-track" />
      <rect
        x={rulerX0}
        y="166"
        width={wrongBarW}
        height="22"
        rx="2"
        fill={isConverted ? 'var(--muted)' : 'var(--signal)'}
        className="sk-anim"
      />
      <text
        x={rulerX0 + wrongBarW + 8}
        y="181"
        fill={isConverted ? 'var(--muted)' : 'var(--sk-signal-text)'}
        fontSize="11"
        fontWeight="700"
      >
        {fmt(reading.wrongDisplay, 2)} 千米/时（误读，实际为千米/分钟）
      </text>

      {/* 行 2：正确时速 */}
      <text x={rulerX0 - 10} y="218" textAnchor="end" className="sk-ext-label-primary">
        正确时速
      </text>
      <text x={rulerX0 - 10} y="231" textAnchor="end" className="sk-tick-label">
        ({sKm} ÷ {reading.tHoursFraction})
      </text>
      <rect x={rulerX0} y="207" width={rulerW} height="22" rx="5" className="sk-bar-track" />
      <rect
        x={rulerX0}
        y="207"
        width={correctBarW}
        height="22"
        rx="5"
        fill="var(--primary-strong)"
        opacity={isConverted ? 1 : 0.65}
        className="sk-anim"
      />
      <text
        x={correctBarW > rulerW - 76 ? rulerX0 + correctBarW - 8 : rulerX0 + correctBarW + 8}
        y="222"
        textAnchor={correctBarW > rulerW - 76 ? 'end' : 'start'}
        fill={correctBarW > rulerW - 76 ? 'var(--surface)' : 'var(--primary-strong)'}
        fontSize="11"
        fontWeight="700"
      >
        {fmt(reading.correctSpeed, 2)} 千米/时
      </text>

      {/* ×60 倍率提示弧线 */}
      {!isConverted && (
        <g pointerEvents="none">
          <path
            d={'M ' + (rulerX0 + wrongBarW) + ' 191 L ' + (rulerX0 + wrongBarW) + ' 199 L ' + Math.max(rulerX0 + wrongBarW + 24, rulerX0 + correctBarW / 2) + ' 199'}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
          <text x={Math.max(rulerX0 + wrongBarW + 28, rulerX0 + correctBarW / 2 + 4)} y="202" fill="var(--sk-signal-text)" fontSize="9.8" fontWeight="700">
            相差 60 倍
          </text>
        </g>
      )}

      {hover && (
        <CalloutPill
          anchorX={hover.sx}
          anchorY={hover.sy}
          viewW={viewW}
          viewH={viewH}
          title={sKm + ' 千米 ÷ ' + tMin + ' 分钟'}
          lines={[
            '未换算：' + fmt(reading.wrongDisplay, 2) + ' 千米/分钟（若写成时速偏低 60 倍）',
            '换算后：' + fmt(reading.correctSpeed, 2) + ' 千米/时（t = ' + reading.tHoursFraction + ' 小时）',
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图例">
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />橙条：未统一单位直接相除的误读值</li>
      <li><i className="secondary-line-solid" aria-hidden="true" />青条：统一成小时后的正确时速</li>
    </ul>
    <p className="demo-note" role="status">
      {isConverted
        ? '已先做单位换算：' + tMin + ' 分钟 = ' + reading.tHoursFraction + ' 小时（≈ ' + fmt(reading.tHours, 3) + ' 小时），约去「分钟」后得 ' + fmt(reading.correctSpeed, 2) + ' 千米/时。'
        : sKm + ' 千米 ÷ ' + tMin + ' 分钟 = ' + fmt(reading.wrongDisplay, 2) + ' 千米/分钟；若直接写成「千米/时」会比正确时速 ' + fmt(reading.correctSpeed, 2) + ' 千米/时偏低 60 倍。'}
    </p>
  </>
}

// 绘制单枚微型硬币圆章 + 枚数（如 5×1）
function CoinCluster({ x, y, face, count }) {
  const zero = count === 0
  const styleMap = {
    5: {
      r: 8,
      fill: 'color-mix(in srgb, var(--signal) 18%, var(--surface))',
      stroke: 'var(--signal)',
      text: 'var(--sk-signal-text)',
    },
    2: {
      r: 7.5,
      fill: 'color-mix(in srgb, var(--sk-series-b) 18%, var(--surface))',
      stroke: 'var(--sk-series-b)',
      text: 'var(--sk-series-b-text)',
    },
    1: {
      r: 7,
      fill: 'color-mix(in srgb, var(--primary) 16%, var(--surface))',
      stroke: 'var(--primary-strong)',
      text: 'var(--primary-strong)',
    },
  }
  const st = styleMap[face]
  return (
    <g opacity={zero ? 0.48 : 1}>
      <circle
        cx={x}
        cy={y}
        r={st.r}
        fill={zero ? 'var(--surface)' : st.fill}
        stroke={zero ? 'var(--muted)' : st.stroke}
        strokeWidth="1.25"
        strokeDasharray={zero ? '2.5 2' : undefined}
      />
      <text
        x={x}
        y={y + 3.5}
        textAnchor="middle"
        fill={zero ? 'var(--muted)' : st.text}
        fontSize="9.5"
        fontWeight="700"
      >
        {face}
      </text>
      <text
        x={x + st.r + 3}
        y={y + 3.5}
        fill={zero ? 'var(--muted)' : 'var(--fg)'}
        fontSize="10"
        fontWeight={zero ? '500' : '650'}
      >
        ×{count}
      </text>
    </g>
  )
}

// ---------- 3. ordered-enumeration（有序分类与不重不漏枚举） ----------
export function OrderedEnumerationDemo({ option = 0, view = {}, setView }) {
  const targetYuan = clamp(
    Math.round(Number(view.targetYuan ?? COIN_ENUM_DEFAULTS.targetYuan)),
    COIN_ENUM_DEFAULTS.minYuan,
    COIN_ENUM_DEFAULTS.maxYuan,
  )
  const enumData = enumerateCoins(targetYuan)
  const missing = unorderedDemoMissing(targetYuan)
  const isOrdered = option === 1
  const [hoverIdx, setHoverIdx] = useState(null)

  const viewW = 440

  if (!isOrdered) {
    // 确定性地打乱示例排列，直观体现“无序硬凑”的混乱感
    const counted = missing.countedSolutions
    const scrambled = counted
      .map((item, idx) => ({ item, order: ((idx * 3 + 1) % Math.max(1, counted.length)) }))
      .sort((p, q) => p.order - q.order)
      .map((p) => p.item)

    const colW = 200
    const rowStep = 28
    const rowsCount = Math.ceil(scrambled.length / 2)
    const gridStartY = 122
    const omittedY = gridStartY + rowsCount * rowStep + 14
    const viewH = omittedY + 62

    return <>
      <div className="demo-controls sk-ext-controls">
        <label>目标金额 N
          <input
            type="range"
            min={COIN_ENUM_DEFAULTS.minYuan}
            max={COIN_ENUM_DEFAULTS.maxYuan}
            step={COIN_ENUM_DEFAULTS.stepYuan}
            value={targetYuan}
            aria-valuetext={targetYuan + ' 元'}
            onChange={(e) => setView?.({ ...view, targetYuan: +e.target.value })}
          />
          <b>{targetYuan} 元</b>
        </label>
      </div>
      <svg
        viewBox={'0 0 ' + viewW + ' ' + viewH}
        className="demo-svg"
        role="img"
        aria-label={'无序硬凑凑出 ' + targetYuan + ' 元：实际共有 ' + enumData.total + ' 种组合，示例漏算 ' + missing.omittedTuple.tupleLabel + ' 后只数到 ' + missing.exampleCount + ' 种。'}
      >
        {/* 顶部摘要栏 */}
        <rect x="12" y="8" width={viewW - 24} height="24" rx="6" className="sk-ext-stats-bar" />
        <text x="20" y="24" className="sk-ext-label-fg">5a + 2b + c = {targetYuan}（无序对照）</text>
        <text x={viewW - 20} y="24" textAnchor="end" className="sk-ext-label-signal">
          示例数到 {missing.exampleCount} 种 / 实际 {enumData.total} 种
        </text>

        {/* 漏算警示框 */}
        <rect x="12" y="42" width={viewW - 24} height="66" rx="9" fill="var(--sk-infeasible-bg)" stroke="var(--signal)" strokeWidth="1.25" />
        <text x="24" y="61" fill="var(--sk-signal-text)" fontSize="11.5" fontWeight="700">
          {missing.isCanonicalSeven
            ? '常见漏算示例：7 元时漏掉 (0,0,7) 只数到 5 种'
            : '不按顺序易重复或漏算取 0 的情况'}
        </text>
        <text x="24" y="80" className="sk-ext-label-fg">
          实际共 {enumData.total} 种解；若随手凑数漏掉全用 1 元的 {missing.omittedTuple.tupleLabel}，只能数到 {missing.exampleCount} 种。
        </text>
        <text x="24" y="96" className="sk-tick-label">
          重复陷阱：{missing.duplicateExample}。
        </text>

        {/* 打乱排布的已数到组合 */}
        {scrambled.map((item, idx) => {
          const col = idx % 2
          const row = Math.floor(idx / 2)
          const cx = 14 + col * (colW + 12)
          const cy = gridStartY + row * rowStep
          return (
            <g key={item.tupleLabel}>
              <rect x={cx} y={cy} width={colW} height={22} rx="6" className="sk-ext-cell-tn" />
              <text x={cx + 8} y={cy + 14.5} fill="var(--fg)" fontSize="10" fontWeight="650">{item.tupleLabel}</text>
              <text x={cx + colW - 8} y={cy + 14.5} textAnchor="end" fill="var(--muted)" fontSize="9.5" fontWeight="500">
                {item.formula}
              </text>
            </g>
          )
        })}

        {/* 被漏掉的边界项突出显示 */}
        <rect
          x="14"
          y={omittedY}
          width={viewW - 28}
          height="42"
          rx="8"
          fill="var(--sk-zone-signal)"
          stroke="var(--signal)"
          strokeWidth="1.5"
          strokeDasharray="5 3"
        />
        <text x="26" y={omittedY + 17} fill="var(--sk-signal-text)" fontSize="10.5" fontWeight="700">
          漏算边界项（含 0 枚）：{missing.omittedTuple.tupleLabel}
        </text>
        <CoinCluster x={34} y={omittedY + 30} face={5} count={0} />
        <CoinCluster x={88} y={omittedY + 30} face={2} count={0} />
        <CoinCluster x={142} y={omittedY + 30} face={1} count={targetYuan} />
        <text x={viewW - 26} y={omittedY + 32} textAnchor="end" fill="var(--sk-signal-text)" fontSize="10.5" fontWeight="650">
          {missing.omittedTuple.formula}
        </text>
      </svg>
      <p className="demo-note" role="status">
        {missing.summary}。切换「按 5 元枚数有序分类」可按 a 从大到小、b 从大到小逐行排齐并逐项回代核对全部 {enumData.total} 种组合。
      </p>
    </>
  }

  // option=1：有序分类树 + 表格网格
  const headerH = 22
  const rowH = 24
  const groupGap = 8
  let cursorY = 42
  const layoutGroups = enumData.groups.map((grp, gIdx) => {
    const startY = cursorY
    const rows = grp.items.map((item, rIdx) => ({
      ...item,
      y: startY + headerH + 2 + rIdx * rowH,
    }))
    cursorY = startY + headerH + 2 + grp.items.length * rowH + groupGap
    return {
      ...grp,
      classNum: gIdx + 1,
      startY,
      rows,
    }
  })
  const footerY = cursorY + 2
  const viewH = footerY + 34
  const groupSumExpr = enumData.groups.map((g) => g.count).join(' + ')

  return <>
    <div className="demo-controls sk-ext-controls">
      <label>目标金额 N
        <input
          type="range"
          min={COIN_ENUM_DEFAULTS.minYuan}
          max={COIN_ENUM_DEFAULTS.maxYuan}
          step={COIN_ENUM_DEFAULTS.stepYuan}
          value={targetYuan}
          aria-valuetext={targetYuan + ' 元'}
          onChange={(e) => {
            setHoverIdx(null)
            setView?.({ ...view, targetYuan: +e.target.value })
          }}
        />
        <b>{targetYuan} 元</b>
      </label>
    </div>
    <svg
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg"
      role="img"
      aria-label={'有序分类枚举 5a + 2b + c = ' + targetYuan + '：按 5 元枚数 a 递减、2 元枚数 b 递减列出全部 ' + enumData.total + ' 种非负整数解（' + groupSumExpr + ' = ' + enumData.total + '）。'}
      onPointerLeave={() => setHoverIdx(null)}
    >
      {/* 顶部摘要栏 */}
      <rect x="12" y="8" width={viewW - 24} height="24" rx="6" className="sk-ext-stats-bar" />
      <text x="20" y="24" className="sk-ext-label-fg">5a + 2b + c = {targetYuan}（a↓ 再 b↓）</text>
      <text x={viewW - 20} y="24" textAnchor="end" className="sk-ext-label-primary">
        有序共 {enumData.total} 种 · 不重不漏
      </text>

      {/* 按 5 元枚数 a 分类树 */}
      {layoutGroups.map((grp) => {
        const branchEndY = grp.rows[grp.rows.length - 1].y + 11
        return (
          <g key={'grp-' + grp.a}>
            {/* 类别标题条 */}
            <rect
              x="12"
              y={grp.startY}
              width={viewW - 24}
              height={headerH}
              rx="6"
              fill="var(--sk-zone-tint)"
              stroke="var(--primary-strong)"
              strokeWidth="1"
            />
            <text x="22" y={grp.startY + 14.5} className="sk-ext-label-primary">
              类 {grp.classNum}：5 元取 a = {grp.a} 枚（余 {grp.remainder} 元）
            </text>
            <text x={viewW - 22} y={grp.startY + 14.5} textAnchor="end" className="sk-ext-label-primary">
              {grp.count} 种
            </text>

            {/* 树形主干线 */}
            <line
              x1="24"
              y1={grp.startY + headerH}
              x2="24"
              y2={branchEndY}
              stroke="var(--primary-strong)"
              strokeWidth="1.3"
              opacity="0.65"
            />

            {/* 类别内逐行枚举 */}
            {grp.rows.map((item) => {
              const isHover = hoverIdx === item.index
              return (
                <g
                  key={item.tupleLabel}
                  onPointerEnter={() => setHoverIdx(item.index)}
                >
                  <line
                    x1="24"
                    y1={item.y + 11}
                    x2="34"
                    y2={item.y + 11}
                    stroke="var(--primary-strong)"
                    strokeWidth="1.2"
                    opacity="0.65"
                  />
                  <rect
                    x="36"
                    y={item.y}
                    width={viewW - 48}
                    height="21"
                    rx="5"
                    fill={isHover ? 'var(--sk-zone-tint)' : 'var(--surface)'}
                    stroke={isHover ? 'var(--primary-strong)' : 'var(--border)'}
                    strokeWidth={isHover ? 1.2 : 0.85}
                  />

                  {/* 编号与有序数对 (a, b, c) */}
                  <text x="44" y={item.y + 14} className="sk-tick-label">#{item.index}</text>
                  <text x="68" y={item.y + 14} className="sk-ext-label-fg">{item.tupleLabel}</text>

                  {/* 硬币组合圆章 */}
                  <CoinCluster x={128} y={item.y + 10.5} face={5} count={item.a} />
                  <CoinCluster x={174} y={item.y + 10.5} face={2} count={item.b} />
                  <CoinCluster x={220} y={item.y + 10.5} face={1} count={item.c} />

                  {/* 回代验算等式 */}
                  <text x={viewW - 22} y={item.y + 14} textAnchor="end" fill="var(--fg)" fontSize="10" fontWeight="600">
                    {item.formula} 元
                  </text>
                </g>
              )
            })}
          </g>
        )
      })}

      {/* 底部汇总验算条 */}
      <rect x="12" y={footerY} width={viewW - 24} height="24" rx="6" className="sk-ext-stats-bar" />
      <text x="22" y={footerY + 16} className="sk-ext-label-fg">
        按类合计：{groupSumExpr} = {enumData.total} 种
      </text>
      <text x={viewW - 22} y={footerY + 16} textAnchor="end" className="sk-ext-label-primary">
        每行已回代等于 {targetYuan} 元
      </text>
    </svg>
    <p className="demo-note" role="status">
      目标 {targetYuan} 元：按 5 元枚数 a 从 {enumData.groups[0].a} 递减到 0、每类内 2 元枚数 b 从大到小枚举，得到 {groupSumExpr} = {enumData.total} 种非负整数解（虚线圆章表示取 0 枚，不遗漏边界）。
    </p>
  </>
}
