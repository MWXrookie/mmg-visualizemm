import React from 'react'
import {
  RATIO_ROOM, scaledRoom, formatNumber,
  SAMPLE_GRID, SAMPLE_ROWS, SAMPLE_COLS, SAMPLE_MODES, sampleReading,
  TRADEOFF, FEASIBLE_VERTICES, TRADEOFF_MARKS, constraintUse, objectiveValue, bestVertices,
  REFERENCE_WAVE, waveValue, waveReading,
} from './demos-v5.js'
import { SketchGrid, LuminousPoint, CalloutPill, CrosshairOverlay, useSvgPointer, clamp } from './sketches/SketchKit.jsx'

// v5 新增 4 张中学知识卡的互动示例（Live Sketches 2.0）。
// 组件约定与 demos.jsx 相同：{ card, option, value, view, setView }。
// 颜色全部使用主题变量，深浅色主题自动适配。

const fmt = (value, digits = 2) => formatNumber(value, digits)
const pct = (share) => fmt(share * 100, 1) + '%'

function ReadoutTable({ caption, head, rows }) {
  return <div className="secondary-v5-table-wrap">
    <table className="secondary-v5-table">
      <caption>{caption}</caption>
      <thead><tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row[0]}><th scope="row">{row[0]}</th>{row.slice(1).map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

// ---------- 5：比例缩放与地图尺 ----------
export function RatioScaleDemo({ value }) {
  const k = value
  const room = scaledRoom(k)
  const unit = 8.2
  const originX = 62
  const baseY = 224
  const rect = (length, width) => ({ x: originX, y: baseY - width * unit, w: length * unit, h: width * unit })
  const base = rect(RATIO_ROOM.length, RATIO_ROOM.width)
  const scaled = rect(room.length, room.width)
  const maxFactor = 9
  const barX = 314
  const barW = 94
  const bar = (factor) => Math.max(2, Math.min(factor, maxFactor) / maxFactor * barW)
  const viewW = 440
  const viewH = 272

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: 14, x1: viewW - 14, y0: 18, y1: viewH - 18 })
  const inFloor = hover && hover.sx >= originX && hover.sx <= originX + scaled.w && hover.sy >= scaled.y && hover.sy <= baseY
  const inBars = hover && hover.sx >= barX - 8

  return <>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg secondary-v5-svg sk-interactive"
      role="img"
      aria-label={'缩放倍数 ' + fmt(k) + '，缩放后长 ' + fmt(room.length) + ' 米、宽 ' + fmt(room.width) + ' 米，面积 ' + fmt(room.area) + ' 平方米，是原面积的 ' + fmt(room.areaFactor) + ' 倍。'}
      {...handlers}
    >
      <defs>
        <pattern id="secondary-v5-grid" width={unit} height={unit} patternUnits="userSpaceOnUse" x={originX} y={baseY}>
          <path d={'M ' + unit + ' 0 L 0 0 0 ' + unit} className="secondary-v5-gridline" />
        </pattern>
      </defs>
      {/* 缩放后教室平面图 + 深色发光外轮廓 */}
      <rect x={scaled.x} y={scaled.y} width={scaled.w} height={scaled.h} className="sk-curve-glow sk-anim" />
      <rect x={scaled.x} y={scaled.y} width={scaled.w} height={scaled.h} fill="url(#secondary-v5-grid)" className="secondary-v5-scaled sk-anim" />
      <rect x={base.x} y={base.y} width={base.w} height={base.h} className="secondary-v5-original" />
      {/* 门示意 */}
      <path d={'M ' + (originX + 6) + ' ' + baseY + ' h ' + unit * 1.1} className="secondary-v5-door" />

      <text x={originX} y="20" className="kc-plot-label sk-axis-title">教室平面图 · 每格 1 米</text>
      <text x={scaled.x + scaled.w / 2} y={baseY + 20} textAnchor="middle" className="kc-plot-label sk-halo-label">长 {fmt(room.length)} 米</text>
      <text x={originX - 10} y={scaled.y + scaled.h / 2 - 2} textAnchor="end" className="kc-plot-label">宽</text>
      <text x={originX - 10} y={scaled.y + scaled.h / 2 + 15} textAnchor="end" className="kc-plot-label">{fmt(room.width)} 米</text>
      {k >= 1.5
        ? <text x={scaled.x + 8} y={scaled.y + 18} className="kc-plot-label sk-halo-label">缩放后 {fmt(room.area)} 平方米</text>
        : <text x={scaled.x + scaled.w + 8} y={scaled.y + 14} className="kc-plot-label sk-halo-label">缩放后 {fmt(room.area)} 平方米</text>}
      {k > 1 && <text x={base.x + 6} y={baseY - 8} className="secondary-v5-small sk-halo-label">原图 48 平方米</text>}
      {k < 1 && <text x={base.x + 6} y={base.y + 16} className="secondary-v5-small sk-halo-label">原图 48 平方米</text>}

      <text x={barX} y="40" className="kc-plot-label sk-axis-title">倍数对照</text>
      <text x={barX} y="66" className="secondary-v5-small">边长倍数 k</text>
      <rect x={barX} y="72" width={barW} height="16" rx="4" className="sk-bar-track" />
      <rect x={barX} y="72" width={bar(room.lengthFactor)} height="16" rx="4" className="secondary-v5-bar-length sk-anim" />
      <text x={Math.min(barX + bar(room.lengthFactor) + 5, 412)} y="85" className="kc-plot-label sk-halo-label">{fmt(room.lengthFactor)}</text>

      <text x={barX} y="112" className="secondary-v5-small">面积倍数 k²</text>
      <rect x={barX} y="118" width={barW} height="16" rx="4" className="sk-bar-track" />
      <rect x={barX} y="118" width={bar(room.areaFactor)} height="16" rx="4" className="secondary-v5-bar-area sk-anim" />
      <text x={Math.min(barX + bar(room.areaFactor) + 5, 412)} y="131" className="kc-plot-label sk-halo-label">{fmt(room.areaFactor)}</text>

      <line x1={barX + bar(1)} x2={barX + bar(1)} y1="68" y2="140" className="sk-threshold-line" />
      <text x={barX} y="160" className="secondary-v5-small">虚线：1 倍（原图）</text>
      <text x={barX} y="182" className="secondary-v5-small">横条最长对应 9 倍</text>

      {inFloor && (
        <CrosshairOverlay
          x={hover.sx}
          y={hover.sy}
          bounds={{ x0: scaled.x, x1: scaled.x + scaled.w, y0: scaled.y, y1: baseY }}
          viewW={viewW}
          viewH={viewH}
          title={'平面坐标（k = ' + fmt(k) + '）'}
          lines={[
            '距左下角：(' + fmt((hover.sx - originX) / unit, 1) + ' m, ' + fmt((baseY - hover.sy) / unit, 1) + ' m)',
            '面积：' + fmt(room.area) + ' m²（' + fmt(room.areaFactor) + '× 原图）',
          ]}
          dots={[{ x: hover.sx, y: hover.sy, variant: 'primary', r: 3.5 }]}
        />
      )}
      {!inFloor && hover && (
        <CalloutPill
          anchorX={hover.sx}
          anchorY={hover.sy}
          viewW={viewW}
          viewH={viewH}
          title={'边长与面积倍率'}
          lines={[
            '边长倍数 k = ' + fmt(room.lengthFactor) + ' 倍',
            '面积倍数 k² = ' + fmt(room.areaFactor) + ' 倍',
            '差值 k² − k = ' + fmt(room.areaFactor - room.lengthFactor),
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="图形图例">
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线框：原教室 8 米 × 6 米</li>
      <li><i className="secondary-v5-swatch" aria-hidden="true" />实线框：缩放后的平面图</li>
    </ul>
    <ReadoutTable caption="边长与面积随缩放倍数的变化" head={['项目', '原图', '缩放后', '倍数']} rows={[
      ['长', RATIO_ROOM.length + ' 米', fmt(room.length) + ' 米', fmt(room.lengthFactor) + ' 倍'],
      ['宽', RATIO_ROOM.width + ' 米', fmt(room.width) + ' 米', fmt(room.lengthFactor) + ' 倍'],
      ['面积', room.baseArea + ' 平方米', fmt(room.area) + ' 平方米', fmt(room.areaFactor) + ' 倍'],
    ]} />
    <p className="demo-note" role="status">
      缩放倍数 k = {fmt(k)}。边长变为原来的 {fmt(room.lengthFactor)} 倍，面积变为原来的 {fmt(room.areaFactor)} 倍（{fmt(k)} × {fmt(k)} = {fmt(room.areaFactor)}）。
      {k === 1 ? ' k = 1 时，缩放后的平面图与原图重合。' : k < 1 ? ' k 小于 1 时图形缩小，面积倍数小于边长倍数。' : ' 边长倍数与面积倍数相差 ' + fmt(room.areaFactor - room.lengthFactor) + '。'}
      {' '}若按 1:100 的比例尺画原教室，图上长 8 厘米、宽 6 厘米；这张图本身按 k 改变边长。
    </p>
  </>
}

// ---------- 6：抽样方式与样本偏差 ----------
export function SampleBiasDemo({ value, view, setView }) {
  const mode = SAMPLE_MODES.some((item) => item.id === view.mode) ? view.mode : 'front'
  const reading = sampleReading(mode, value)
  const chosen = new Set(reading.picked)
  const cell = 24
  const gap = 5
  const left = 64
  const top = 38
  const viewW = 440
  const viewH = 246
  const current = SAMPLE_MODES.find((item) => item.id === mode)
  const diff = reading.differencePoints
  const diffText = Math.abs(diff) < 0.05 ? '两者相同' : '样本比例比全班比例' + (diff > 0 ? '高 ' : '低 ') + fmt(Math.abs(diff), 1) + ' 个百分点'

  const gridW = SAMPLE_COLS * (cell + gap) - gap
  const gridH = SAMPLE_ROWS * (cell + gap) - gap
  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, { x0: left, x1: left + gridW, y0: top, y1: top + gridH })

  let hoveredSeat = null
  if (hover) {
    const c = clamp(Math.floor((hover.sx - left) / (cell + gap)), 0, SAMPLE_COLS - 1)
    const r = clamp(Math.floor((hover.sy - top) / (cell + gap)), 0, SAMPLE_ROWS - 1)
    const index = r * SAMPLE_COLS + c
    hoveredSeat = {
      r,
      c,
      index,
      walk: Boolean(SAMPLE_GRID[r]?.[c]),
      picked: chosen.has(index),
      cx: left + c * (cell + gap) + cell / 2,
      cy: top + r * (cell + gap) + cell / 2,
    }
  }

  return <>
    <div className="demo-controls" role="group" aria-label="选择抽取方式">
      {SAMPLE_MODES.map((item) => <button key={item.id} type="button" aria-pressed={mode === item.id}
        className={'btn btn-sm ' + (mode === item.id ? 'btn-primary' : 'btn-ghost')}
        onClick={() => setView({ ...view, mode: item.id })}>{item.label}</button>)}
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg secondary-v5-svg sk-interactive"
      role="img"
      aria-label={current.label + '，抽取 ' + reading.size + ' 人，其中 ' + reading.walkers + ' 人步行上学。全班 60 人中 24 人步行上学。'}
      {...handlers}
    >
      <text x={left} y="20" className="kc-plot-label sk-axis-title">前排</text>
      <text x={left} y={top + gridH + 22} className="kc-plot-label sk-axis-title">后排</text>
      <text x={left + gridW} y="20" textAnchor="end" className="secondary-v5-small">左侧较早到校 →</text>
      {SAMPLE_GRID.map((row, r) => row.map((walk, c) => {
        const index = r * SAMPLE_COLS + c
        const x = left + c * (cell + gap)
        const y = top + r * (cell + gap)
        const picked = chosen.has(index)
        const isHovered = hoveredSeat && hoveredSeat.index === index
        return <g key={index}>
          <rect x={x} y={y} width={cell} height={cell} rx="5" className={walk ? 'secondary-v5-walk' : 'secondary-v5-other'} />
          {walk ? <circle cx={x + cell / 2} cy={y + cell / 2} r="4.5" className="secondary-v5-walk-dot" /> : null}
          {picked && <rect x={x - 2.5} y={y - 2.5} width={cell + 5} height={cell + 5} rx="7" className="secondary-v5-picked" />}
          {isHovered && <rect x={x - 1} y={y - 1} width={cell + 2} height={cell + 2} rx="6" className="secondary-v5-seat-hover" />}
        </g>
      }))}
      {SAMPLE_GRID.map((_, r) => <text key={r} x={left - 10} y={top + r * (cell + gap) + cell / 2 + 4} textAnchor="end" className="secondary-v5-small">第 {r + 1} 排</text>)}

      {hoveredSeat && (
        <CalloutPill
          anchorX={hoveredSeat.cx}
          anchorY={hoveredSeat.cy}
          viewW={viewW}
          viewH={viewH}
          title={'第 ' + (hoveredSeat.r + 1) + ' 排 · 第 ' + (hoveredSeat.c + 1) + ' 列'}
          lines={[
            '通勤：' + (hoveredSeat.walk ? '步行上学' : '其他方式'),
            '抽样状态：' + (hoveredSeat.picked ? '已抽入当前样本' : '未被抽入'),
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend secondary-v5-legend" aria-label="座位图例">
      <li><i className="secondary-v5-key secondary-v5-key-walk" aria-hidden="true" />步行上学</li>
      <li><i className="secondary-v5-key secondary-v5-key-other" aria-hidden="true" />其他方式</li>
      <li><i className="secondary-v5-key secondary-v5-key-picked" aria-hidden="true" />被抽入样本</li>
    </ul>
    <ReadoutTable caption={current.label + '的样本与全班对照'} head={['范围', '人数', '步行上学', '比例']} rows={[
      ['样本', reading.size + ' 人', reading.walkers + ' 人', pct(reading.sampleShare)],
      ['全班', reading.total + ' 人', reading.population + ' 人', pct(reading.populationShare)],
    ]} />
    <p className="demo-note" role="status">{current.note} 样本 {reading.size} 人中有 {reading.walkers} 人步行上学，占 {pct(reading.sampleShare)}；全班 {pct(reading.populationShare)}。{diffText}。</p>
  </>
}

// ---------- 11：双目标权衡与可行域 ----------
export function OptimizationTradeoffDemo({ value }) {
  const w = value
  const best = bestVertices(w)
  const bestValue = best[0].value
  const viewW = 440
  const viewH = 274
  const px = (x) => 46 + x * 27
  const py = (y) => 228 - y * 25
  const bounds = { x0: px(0), x1: px(8), y0: py(8), y1: py(0) }
  const polygon = FEASIBLE_VERTICES.map((v) => px(v.x) + ',' + py(v.y)).join(' ')

  const linePoints = []
  for (const x of [0, 8]) {
    const y = (bestValue - x) / w
    if (y >= -0.01 && y <= 8.01) linePoints.push([x, Math.max(0, Math.min(8, y))])
  }
  for (const y of [0, 8]) {
    const x = bestValue - w * y
    if (x >= -0.01 && x <= 8.01) linePoints.push([Math.max(0, Math.min(8, x)), y])
  }
  const unique = linePoints.filter((point, index) => linePoints.findIndex((other) => Math.abs(other[0] - point[0]) < 1e-6 && Math.abs(other[1] - point[1]) < 1e-6) === index)
  unique.sort((a, b) => a[0] - b[0])
  const pareto = [[6, 0], [4, 4], [0, 6]]
  const paretoPoints = pareto.map(([x, y]) => px(x) + ',' + py(y)).join(' ')
  const marks = TRADEOFF_MARKS.map((mark) => ({ ...mark, use: constraintUse(mark.x, mark.y) }))
  const tie = best.length > 1

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  let hoverCoord = null
  if (hover) {
    const hx = clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 8 * 2) / 2, 0, 8)
    const hy = clamp(Math.round(((bounds.y1 - hover.sy) / (bounds.y1 - bounds.y0)) * 8 * 2) / 2, 0, 8)
    const use = constraintUse(hx, hy)
    hoverCoord = { x: hx, y: hy, use, obj: objectiveValue(hx, hy, w) }
  }

  return <>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg secondary-v5-svg sk-interactive"
      role="img"
      aria-label={'手册权重 ' + fmt(w) + '，目标线最后接触可行域于 ' + best.map((v) => '(' + v.x + ', ' + v.y + ')').join('、') + '，目标值 ' + fmt(bestValue) + '。'}
      {...handlers}
    >
      <defs>
        <pattern id="secondary-v5-feasible" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="8" className="secondary-v5-hatch" />
        </pattern>
      </defs>
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 2, 4, 6, 8].map(px)}
        minorX={[1, 3, 5, 7].map(px)}
        majorY={[0, 2, 4, 6, 8].map(py)}
        minorY={[1, 3, 5, 7].map(py)}
      />
      {[0, 2, 4, 6, 8].map((n) => (
        <g key={n}>
          <text x={px(n)} y={py(0) + 18} textAnchor="middle" className="kc-plot-label sk-tick-label">{n}</text>
          {n > 0 && <text x={px(0) - 8} y={py(n) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{n}</text>}
        </g>
      ))}
      <polygon points={polygon} className="secondary-v5-feasible" />
      <polygon points={polygon} fill="url(#secondary-v5-feasible)" />
      <line x1={px(6)} y1={py(0)} x2={px(2)} y2={py(8)} className="secondary-v5-constraint-a" />
      <line x1={px(0)} y1={py(6)} x2={px(8)} y2={py(2)} className="secondary-v5-constraint-b" />

      {/* 帕累托前沿发光底层 + 粗线 */}
      <polyline points={paretoPoints} className="sk-curve-glow" />
      <polyline points={paretoPoints} className="secondary-v5-pareto" />

      <path d={'M ' + px(0) + ' ' + py(8) + ' V ' + py(0) + ' H ' + px(8)} className="kc-plot-axis sk-axis" />
      <text x={px(0)} y="17" className="kc-plot-label sk-axis-title">手册 / 本</text>
      <text x={px(8)} y="266" textAnchor="end" className="kc-plot-label sk-axis-title">海报 / 张</text>
      <text x={px(3.2)} y={py(7.25)} className="secondary-v5-small sk-halo-label">时间 2x + y = 12</text>
      <text x={px(5.15)} y={py(3.85)} className="secondary-v5-small sk-halo-label">材料 x + 2y = 12</text>

      {unique.length >= 2 && (
        <g>
          <line x1={px(unique[0][0])} y1={py(unique[0][1])} x2={px(unique[unique.length - 1][0])} y2={py(unique[unique.length - 1][1])} className="sk-curve-glow-signal sk-anim" />
          <line x1={px(unique[0][0])} y1={py(unique[0][1])} x2={px(unique[unique.length - 1][0])} y2={py(unique[unique.length - 1][1])} className="secondary-v5-objective sk-anim" />
        </g>
      )}

      {FEASIBLE_VERTICES.filter((v) => v.x || v.y).map((v) => {
        const isBest = best.some((b) => b.x === v.x && b.y === v.y)
        return (
          <g key={v.name}>
            {isBest && <circle cx={px(v.x)} cy={py(v.y)} r="11" className="sk-point-halo-signal sk-anim" />}
            <circle cx={px(v.x)} cy={py(v.y)} r={isBest ? 6.5 : 4} className={isBest ? 'secondary-v5-best sk-anim' : 'kc-plot-hollow'} />
            <text
              x={v.y === 6 ? px(v.x) - 8 : px(v.x) + 9}
              y={v.y === 6 ? py(v.y) - 9 : v.x === 6 ? py(v.y) + 4 : py(v.y) - 10}
              textAnchor={v.y === 6 ? 'end' : 'start'}
              className="kc-plot-label sk-halo-label"
            >
              ({v.x}, {v.y})
            </text>
          </g>
        )
      })}

      {marks.map((mark) => <g key={mark.id}>
        {mark.use.feasible
          ? <rect x={px(mark.x) - 4.5} y={py(mark.y) - 4.5} width="9" height="9" rx="1.5" className="kc-plot-hollow" />
          : <path d={'M ' + (px(mark.x) - 5.5) + ' ' + (py(mark.y) - 5.5) + ' l 11 11 M ' + (px(mark.x) + 5.5) + ' ' + (py(mark.y) - 5.5) + ' l -11 11'} className="secondary-v5-infeasible" />}
        <text x={px(mark.x) + 9} y={mark.id === 'outside' ? py(mark.y) - 8 : py(mark.y) + 15} className="secondary-v5-small sk-halo-label">{mark.label} ({mark.x}, {mark.y})</text>
      </g>)}

      {/* 右侧参数读数卡片 */}
      <rect x="282" y="24" width="144" height="132" rx="9" className="sk-badge-bg" />
      <text x="294" y="45" className="kc-plot-label sk-axis-title">目标函数</text>
      <text x="294" y="65" className="secondary-v5-small">Z = x + w·y</text>
      <text x="294" y="88" className="kc-plot-label">权重 w = {fmt(w)}</text>
      <text x="294" y="110" className="secondary-v5-small">目标线斜率 −1/w</text>
      <text x="294" y="128" className="kc-plot-label">{fmt(-1 / w)}</text>
      <text x="294" y="147" className="sk-badge-signal">最大 Z = {fmt(bestValue)}</text>

      {hoverCoord && (
        <CrosshairOverlay
          x={px(hoverCoord.x)}
          y={py(hoverCoord.y)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'(' + fmt(hoverCoord.x, 1) + ', ' + fmt(hoverCoord.y, 1) + ') · ' + (hoverCoord.use.feasible ? '可行' : '不可行')}
          lines={[
            '时间：' + fmt(hoverCoord.use.time, 1) + ' / 12 h',
            '材料：' + fmt(hoverCoord.use.material, 1) + ' / 12 份',
            '目标值 Z = ' + fmt(hoverCoord.obj, 2),
          ]}
          dots={[{ x: px(hoverCoord.x), y: py(hoverCoord.y), variant: hoverCoord.use.feasible ? 'primary' : 'signal', r: 4 }]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend secondary-v5-legend" aria-label="可行域图例">
      <li><i className="secondary-v5-key secondary-v5-key-feasible" aria-hidden="true" />阴影：可行域</li>
      <li><i className="secondary-line-solid" aria-hidden="true" />粗线：可行域外边界（此消彼长前沿）</li>
      <li><i className="secondary-v5-key secondary-v5-key-objective" aria-hidden="true" />橙色线：当前目标线</li>
    </ul>
    <ReadoutTable caption="参照点的约束用量" head={['点', '时间（上限 12 小时）', '材料（上限 12 份）', '状态']} rows={marks.map((mark) => [
      mark.label + ' (' + mark.x + ', ' + mark.y + ')',
      fmt(mark.use.time) + ' 小时',
      fmt(mark.use.material) + ' 份',
      mark.use.feasible ? '可行，位于内部' : '不可行' + (!mark.use.timeOk ? '，超出时间' : '') + (!mark.use.materialOk ? '，超出材料' : ''),
    ])} />
    <p className="demo-note" role="status">
      手册权重 w = {fmt(w)}，目标值 = 海报数量 + {fmt(w)} × 手册数量。目标线最后接触可行域的位置：
      {best.map((v) => '(' + v.x + ', ' + v.y + ')').join(' 和 ')}，目标值 {fmt(bestValue)}。
      {tie ? ' 这两个顶点的目标值相同，它们之间边界上的点也达到同一目标值。' : ''}
      {' '}沿边界从 (6, 0) 到 (4, 4)，每多 2 本手册要少做 1 张海报；从 (4, 4) 到 (0, 6)，每多 1 本手册要少做 2 张海报。
    </p>
  </>
}

// ---------- 12：相位平移与叠加波动 ----------
export function PeriodicPhaseDemo({ value, view, setView }) {
  const phase = value
  const amplitude = view.amplitude ?? REFERENCE_WAVE.amplitude
  const period = view.period ?? REFERENCE_WAVE.period
  const overlay = view.overlay ?? false
  const reading = waveReading({ amplitude, period, phase })

  const viewW = 440
  const viewH = 262
  const px = (t) => 46 + (t / 24) * 366
  const py = (y) => 122 - y * 36
  const bounds = { x0: px(0), x1: px(24), y0: py(2.5), y1: py(-2.5) }
  const reference = (t) => waveValue(t, REFERENCE_WAVE.amplitude, REFERENCE_WAVE.period, REFERENCE_WAVE.phase)
  const current = (t) => waveValue(t, amplitude, period, phase)
  const path = (fn) => {
    const step = 0.25
    const parts = []
    for (let t = 0; t <= 24 + 1e-6; t += step) {
      parts.push((t === 0 ? 'M ' : 'L ') + px(t).toFixed(1) + ' ' + py(fn(t)).toFixed(1))
    }
    return parts.join(' ')
  }
  const shift = reading.shift
  const shiftText = Math.abs(shift) < 0.05 ? '与参照波的第一个波峰在同一时刻' : '比参照波的第一个波峰' + (shift > 0 ? '晚 ' : '早 ') + fmt(Math.abs(shift)) + ' 小时'

  const { svgRef, hover, handlers } = useSvgPointer(viewW, viewH, bounds)
  const hoverT = hover ? clamp(Math.round(((hover.sx - bounds.x0) / (bounds.x1 - bounds.x0)) * 24 * 2) / 2, 0, 24) : null
  const hoverRef = hoverT !== null ? reference(hoverT) : null
  const hoverCur = hoverT !== null ? current(hoverT) : null
  const hoverSum = hoverT !== null ? hoverRef + hoverCur : null

  return <>
    <div className="demo-controls secondary-v5-controls">
      <label>振幅 A
        <input type="range" min={0.5} max={2} step={0.1} value={amplitude}
          aria-valuetext={fmt(amplitude) + ' 米'}
          onChange={(event) => setView({ ...view, amplitude: +event.target.value })} />
        <b>{fmt(amplitude)} 米</b>
      </label>
      <label>周期 T
        <input type="range" min={6} max={18} step={1} value={period}
          aria-valuetext={period + ' 小时'}
          onChange={(event) => setView({ ...view, period: +event.target.value })} />
        <b>{period} 时</b>
      </label>
      <button type="button" className={'btn btn-sm ' + (overlay ? 'btn-primary' : 'btn-ghost')}
        aria-pressed={overlay} onClick={() => setView({ ...view, overlay: !overlay })}>
        {overlay ? '隐藏叠加曲线' : '显示叠加曲线'}
      </button>
    </div>
    <svg
      ref={svgRef}
      viewBox={'0 0 ' + viewW + ' ' + viewH}
      className="demo-svg secondary-v5-svg sk-interactive"
      role="img"
      aria-label={'当前波振幅 ' + fmt(amplitude) + ' 米，周期 ' + period + ' 小时，相位平移 ' + fmt(phase) + ' 小时。第一个波峰在第 ' + fmt(reading.peak) + ' 小时。'}
      {...handlers}
    >
      <SketchGrid
        x0={bounds.x0} x1={bounds.x1} y0={bounds.y0} y1={bounds.y1}
        majorX={[0, 6, 12, 18, 24].map(px)}
        minorX={[3, 9, 15, 21].map(px)}
        majorY={[-2, -1, 1, 2].map(py)}
        minorY={[-1.5, -0.5, 0.5, 1.5].map(py)}
        zeroY={py(0)}
      />
      <line x1={bounds.x0} x2={bounds.x0} y1={bounds.y0} y2={bounds.y1} className="sk-axis" />
      {[-2, -1, 0, 1, 2].map((yVal) => (
        <text key={yVal} x={bounds.x0 - 8} y={py(yVal) + 4} textAnchor="end" className="kc-plot-label sk-tick-label">{yVal}</text>
      ))}
      {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((t) => (
        <text key={t} x={px(t)} y={bounds.y1 + 16} textAnchor="middle" className="kc-plot-label sk-tick-label">{t}</text>
      ))}
      <text x={bounds.x0} y="18" className="kc-plot-label sk-axis-title">高度 / 米</text>
      <text x={bounds.x1} y={viewH - 4} textAnchor="end" className="sk-axis-title">时间 / 小时</text>

      {/* 发光底层 + 波形曲线 */}
      <path d={path(reference)} className="sk-curve-glow-b" />
      <path d={path(reference)} className="sk-series-b" />
      <path d={path(current)} className="sk-curve-glow" />
      <path d={path(current)} className="kc-plot-goal" />
      {overlay && <path d={path((t) => reference(t) + current(t))} className="secondary-v5-overlay" />}

      {/* 参照波峰与当前波峰引导线 */}
      <line x1={px(reading.referencePeak)} x2={px(reading.referencePeak)} y1={bounds.y0} y2={bounds.y1} className="kc-plot-guide" />
      <LuminousPoint cx={px(reading.referencePeak)} cy={py(REFERENCE_WAVE.amplitude)} r={4} variant="series-b" />

      <line x1={px(reading.peak)} x2={px(reading.peak)} y1={bounds.y0} y2={bounds.y1} className="sk-threshold-glow sk-anim" />
      <line x1={px(reading.peak)} x2={px(reading.peak)} y1={bounds.y0} y2={bounds.y1} className="secondary-v5-peak-guide sk-anim" />
      <LuminousPoint cx={px(reading.peak)} cy={py(amplitude)} r={5} variant="signal" />

      {hoverT !== null && (
        <CrosshairOverlay
          x={px(hoverT)}
          y={py(hoverCur)}
          bounds={bounds}
          viewW={viewW}
          viewH={viewH}
          title={'时间 t = ' + fmt(hoverT, 1) + ' 小时'}
          lines={[
            '参照波：' + fmt(hoverRef, 2) + ' 米',
            '当前波：' + fmt(hoverCur, 2) + ' 米',
            ...(overlay ? ['两波叠加：' + fmt(hoverSum, 2) + ' 米'] : []),
          ]}
          dots={[
            { x: px(hoverT), y: py(hoverCur), variant: 'primary', r: 4 },
            { x: px(hoverT), y: py(hoverRef), variant: 'series-b', r: 3.8 },
          ]}
        />
      )}
    </svg>
    <ul className="secondary-legend secondary-line-legend secondary-v5-legend" aria-label="波形图例">
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：参照波，A = 1 米，T = 12 小时，φ = 0</li>
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：当前波</li>
      <li><i className="secondary-v5-key secondary-v5-key-refpeak" aria-hidden="true" />灰色虚线：参照波首峰（第 {fmt(reading.referencePeak)} 时）</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线：当前波首峰（第 {fmt(reading.peak)} 时）</li>
      {overlay && <li><i className="secondary-v5-key secondary-v5-key-overlay" aria-hidden="true" />点划线：两波叠加</li>}
    </ul>
    <p className="demo-note" role="status">
      当前波：y = {fmt(amplitude)} × sin(2π(t − {fmt(phase)}) / {period})。
      不早于 0 时的第一个波峰在第 {fmt(reading.peak)} 小时，{shiftText}（参照波第 {fmt(reading.referencePeak)} 小时）。
      {reading.samePeriod ? ' 两条曲线周期相同，之后每个波峰都相差同样的时间。' : ' 两条曲线周期不同，之后各波峰之间的时间差会随时间改变。'}
      {overlay ? ' 叠加曲线在每个时刻等于参照波与当前波的高度之和。' : ''}
    </p>
  </>
}
