import React from 'react'
import {
  RATIO_ROOM, scaledRoom, formatNumber,
  SAMPLE_GRID, SAMPLE_ROWS, SAMPLE_COLS, SAMPLE_MODES, sampleReading,
  TRADEOFF, FEASIBLE_VERTICES, TRADEOFF_MARKS, constraintUse, objectiveValue, bestVertices,
  REFERENCE_WAVE, waveValue, waveReading,
} from './demos-v5.js'

// v5 新增 4 张中学知识卡的互动示例。组件约定与 demos.jsx 相同：{ card, option, value, view, setView }。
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

// ---------- 比例缩放与地图尺 ----------
export function RatioScaleDemo({ value }) {
  const k = value
  const room = scaledRoom(k)
  const unit = 8.2
  const originX = 62
  const baseY = 222
  const rect = (length, width) => ({ x: originX, y: baseY - width * unit, w: length * unit, h: width * unit })
  const base = rect(RATIO_ROOM.length, RATIO_ROOM.width)
  const scaled = rect(room.length, room.width)
  const maxFactor = 9
  const barX = 318
  const barW = 92
  const bar = (factor) => Math.max(2, Math.min(factor, maxFactor) / maxFactor * barW)
  return <>
    <svg viewBox="0 0 440 268" className="demo-svg secondary-v5-svg" role="img"
      aria-label={'缩放倍数 ' + fmt(k) + '，缩放后长 ' + fmt(room.length) + ' 米、宽 ' + fmt(room.width) + ' 米，面积 ' + fmt(room.area) + ' 平方米，是原面积的 ' + fmt(room.areaFactor) + ' 倍。'}>
      <defs>
        <pattern id="secondary-v5-grid" width={unit} height={unit} patternUnits="userSpaceOnUse" x={originX} y={baseY}>
          <path d={'M ' + unit + ' 0 L 0 0 0 ' + unit} className="secondary-v5-gridline" />
        </pattern>
      </defs>
      <rect x={scaled.x} y={scaled.y} width={scaled.w} height={scaled.h} fill="url(#secondary-v5-grid)" className="secondary-v5-scaled" />
      <rect x={base.x} y={base.y} width={base.w} height={base.h} className="secondary-v5-original" />
      {/* 门与窗，帮助看出这是一张教室平面图 */}
      <path d={'M ' + (originX + 6) + ' ' + baseY + ' h ' + unit * 1.1} className="secondary-v5-door" />
      <text x={originX} y="18" className="kc-plot-label">教室平面图 · 每格 1 米</text>
      <text x={scaled.x + scaled.w / 2} y={baseY + 18} textAnchor="middle" className="kc-plot-label">长 {fmt(room.length)} 米</text>
      <text x={originX - 10} y={scaled.y + scaled.h / 2 - 2} textAnchor="end" className="kc-plot-label">宽</text>
      <text x={originX - 10} y={scaled.y + scaled.h / 2 + 15} textAnchor="end" className="kc-plot-label">{fmt(room.width)} 米</text>
      {k >= 1.5
        ? <text x={scaled.x + 8} y={scaled.y + 18} className="kc-plot-label">缩放后 {fmt(room.area)} 平方米</text>
        : <text x={scaled.x + scaled.w + 8} y={scaled.y + 14} className="kc-plot-label">缩放后 {fmt(room.area)} 平方米</text>}
      {k > 1 && <text x={base.x + 6} y={baseY - 8} className="secondary-v5-small">原图 48 平方米</text>}
      {k < 1 && <text x={base.x + 6} y={base.y + 16} className="secondary-v5-small">原图 48 平方米</text>}

      <text x={barX} y="40" className="kc-plot-label">倍数对照</text>
      <text x={barX} y="66" className="secondary-v5-small">边长倍数 k</text>
      <rect x={barX} y="72" width={bar(room.lengthFactor)} height="16" rx="3" className="secondary-v5-bar-length" />
      <text x={barX + bar(room.lengthFactor) + 5} y="85" className="kc-plot-label">{fmt(room.lengthFactor)}</text>
      <text x={barX} y="112" className="secondary-v5-small">面积倍数 k²</text>
      <rect x={barX} y="118" width={bar(room.areaFactor)} height="16" rx="3" className="secondary-v5-bar-area" />
      <text x={Math.min(barX + bar(room.areaFactor) + 5, 414)} y="131" className="kc-plot-label">{fmt(room.areaFactor)}</text>
      <line x1={barX + bar(1)} x2={barX + bar(1)} y1="68" y2="140" className="kc-plot-guide" />
      <text x={barX} y="160" className="secondary-v5-small">虚线：1 倍（原图）</text>
      <text x={barX} y="182" className="secondary-v5-small">横条最长对应 9 倍</text>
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

// ---------- 抽样方式与样本偏差 ----------
export function SampleBiasDemo({ value, view, setView }) {
  const mode = SAMPLE_MODES.some((item) => item.id === view.mode) ? view.mode : 'front'
  const reading = sampleReading(mode, value)
  const chosen = new Set(reading.picked)
  const cell = 24
  const gap = 5
  const left = 58
  const top = 40
  const current = SAMPLE_MODES.find((item) => item.id === mode)
  const diff = reading.differencePoints
  const diffText = Math.abs(diff) < 0.05 ? '两者相同' : '样本比例比全班比例' + (diff > 0 ? '高 ' : '低 ') + fmt(Math.abs(diff), 1) + ' 个百分点'
  return <>
    <div className="demo-controls" role="group" aria-label="选择抽取方式">
      {SAMPLE_MODES.map((item) => <button key={item.id} type="button" aria-pressed={mode === item.id}
        className={'btn btn-sm ' + (mode === item.id ? 'btn-primary' : 'btn-ghost')}
        onClick={() => setView({ ...view, mode: item.id })}>{item.label}</button>)}
    </div>
    <svg viewBox="0 0 440 236" className="demo-svg secondary-v5-svg" role="img"
      aria-label={current.label + '，抽取 ' + reading.size + ' 人，其中 ' + reading.walkers + ' 人步行上学。全班 60 人中 24 人步行上学。'}>
      <text x={left} y="16" className="kc-plot-label">前排</text>
      <text x={left} y="232" className="kc-plot-label">后排</text>
      <text x={left + SAMPLE_COLS * (cell + gap) + 4} y="16" textAnchor="end" className="secondary-v5-small">左侧较早到校 →</text>
      {SAMPLE_GRID.map((row, r) => row.map((walk, c) => {
        const index = r * SAMPLE_COLS + c
        const x = left + c * (cell + gap)
        const y = top + r * (cell + gap)
        const picked = chosen.has(index)
        return <g key={index}>
          <rect x={x} y={y} width={cell} height={cell} rx="5" className={walk ? 'secondary-v5-walk' : 'secondary-v5-other'} />
          {walk ? <circle cx={x + cell / 2} cy={y + cell / 2} r="4.5" className="secondary-v5-walk-dot" /> : null}
          {picked && <rect x={x - 2.5} y={y - 2.5} width={cell + 5} height={cell + 5} rx="7" className="secondary-v5-picked" />}
        </g>
      }))}
      {SAMPLE_GRID.map((_, r) => <text key={r} x={left - 10} y={top + r * (cell + gap) + cell / 2 + 4} textAnchor="end" className="secondary-v5-small">第 {r + 1} 排</text>)}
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

// ---------- 双目标权衡与可行域 ----------
export function OptimizationTradeoffDemo({ value }) {
  const w = value
  const best = bestVertices(w)
  const bestValue = best[0].value
  const px = (x) => 46 + x * 27
  const py = (y) => 226 - y * 25
  const polygon = FEASIBLE_VERTICES.map((v) => px(v.x) + ',' + py(v.y)).join(' ')
  // 目标线 x + w y = bestValue，画到坐标范围 [0, 8] 内。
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
  const marks = TRADEOFF_MARKS.map((mark) => ({ ...mark, use: constraintUse(mark.x, mark.y) }))
  const tie = best.length > 1
  return <>
    <svg viewBox="0 0 440 270" className="demo-svg secondary-v5-svg" role="img"
      aria-label={'手册权重 ' + fmt(w) + '，目标线最后接触可行域于 ' + best.map((v) => '(' + v.x + ', ' + v.y + ')').join('、') + '，目标值 ' + fmt(bestValue) + '。'}>
      <defs>
        <pattern id="secondary-v5-feasible" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="8" className="secondary-v5-hatch" />
        </pattern>
      </defs>
      {[0, 2, 4, 6, 8].map((n) => <g key={n}>
        <line x1={px(n)} x2={px(n)} y1={py(0)} y2={py(8)} className="secondary-v5-gridline" />
        <line x1={px(0)} x2={px(8)} y1={py(n)} y2={py(n)} className="secondary-v5-gridline" />
        <text x={px(n)} y={py(0) + 18} textAnchor="middle" className="kc-plot-label">{n}</text>
        {n > 0 && <text x={px(0) - 8} y={py(n) + 4} textAnchor="end" className="kc-plot-label">{n}</text>}
      </g>)}
      <polygon points={polygon} className="secondary-v5-feasible" />
      <polygon points={polygon} fill="url(#secondary-v5-feasible)" />
      <line x1={px(6)} y1={py(0)} x2={px(2)} y2={py(8)} className="secondary-v5-constraint-a" />
      <line x1={px(0)} y1={py(6)} x2={px(8)} y2={py(2)} className="secondary-v5-constraint-b" />
      <polyline points={pareto.map(([x, y]) => px(x) + ',' + py(y)).join(' ')} className="secondary-v5-pareto" />
      <path d={'M ' + px(0) + ' ' + py(8) + ' V ' + py(0) + ' H ' + px(8)} className="kc-plot-axis" />
      <text x={px(0)} y="16" className="kc-plot-label">手册 / 本</text>
      <text x={px(8)} y="264" textAnchor="end" className="kc-plot-label">海报 / 张</text>
      <text x={px(3.3)} y={py(7.3)} className="secondary-v5-small">时间 2x + y = 12</text>
      <text x={px(5.3)} y={py(1.15)} className="secondary-v5-small">材料 x + 2y = 12</text>
      {unique.length >= 2 && <line x1={px(unique[0][0])} y1={py(unique[0][1])} x2={px(unique[unique.length - 1][0])} y2={py(unique[unique.length - 1][1])} className="secondary-v5-objective" />}
      {FEASIBLE_VERTICES.filter((v) => v.x || v.y).map((v) => <g key={v.name}>
        <circle cx={px(v.x)} cy={py(v.y)} r={best.some((b) => b.x === v.x && b.y === v.y) ? 7 : 4} className={best.some((b) => b.x === v.x && b.y === v.y) ? 'secondary-v5-best' : 'kc-plot-hollow'} />
        <text x={v.y === 6 ? px(v.x) - 8 : px(v.x) + 9} y={v.y === 6 ? py(v.y) - 9 : v.x === 6 ? py(v.y) + 4 : py(v.y) - 10} textAnchor={v.y === 6 ? 'end' : 'start'} className="kc-plot-label">({v.x}, {v.y})</text>
      </g>)}
      {marks.map((mark) => <g key={mark.id}>
        {mark.use.feasible
          ? <rect x={px(mark.x) - 5} y={py(mark.y) - 5} width="10" height="10" className="kc-plot-hollow" />
          : <path d={'M ' + (px(mark.x) - 6) + ' ' + (py(mark.y) - 6) + ' l 12 12 M ' + (px(mark.x) + 6) + ' ' + (py(mark.y) - 6) + ' l -12 12'} className="secondary-v5-infeasible" />}
        <text x={mark.id === 'outside' ? px(mark.x) + 10 : px(mark.x) + 9} y={mark.id === 'outside' ? py(mark.y) - 8 : py(mark.y) + 16} className="secondary-v5-small">{mark.label} ({mark.x}, {mark.y})</text>
      </g>)}
      <text x="292" y="40" className="kc-plot-label">目标值</text>
      <text x="292" y="60" className="secondary-v5-small">x + w·y</text>
      <text x="292" y="84" className="kc-plot-label">w = {fmt(w)}</text>
      <text x="292" y="112" className="secondary-v5-small">目标线斜率</text>
      <text x="292" y="132" className="kc-plot-label">−1/w = {fmt(-1 / w)}</text>
    </svg>
    <ul className="secondary-legend secondary-line-legend secondary-v5-legend" aria-label="可行域图例">
      <li><i className="secondary-v5-key secondary-v5-key-feasible" aria-hidden="true" />阴影：可行域</li>
      <li><i className="secondary-line-solid" aria-hidden="true" />粗线：可行域外边界中两个数量此消彼长的部分</li>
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

// ---------- 相位平移与叠加波动 ----------
export function PeriodicPhaseDemo({ value, view, setView }) {
  const phase = value
  const amplitude = view.amplitude ?? REFERENCE_WAVE.amplitude
  const period = view.period ?? REFERENCE_WAVE.period
  const overlay = view.overlay ?? false
  const reading = waveReading({ amplitude, period, phase })
  const px = (t) => 42 + t * 12.2
  const py = (y) => 118 - y * 24
  const samples = Array.from({ length: 193 }, (_, i) => i * 0.125)
  const path = (fn) => samples.map((t, i) => (i ? 'L ' : 'M ') + px(t) + ' ' + py(fn(t))).join(' ')
  const reference = (t) => waveValue(t, REFERENCE_WAVE.amplitude, REFERENCE_WAVE.period, REFERENCE_WAVE.phase)
  const current = (t) => waveValue(t, amplitude, period, phase)
  const shiftText = Math.abs(reading.shift) < 1e-9 ? '与参照波的第一个波峰在同一时刻'
    : '比参照波的第一个波峰' + (reading.shift > 0 ? '晚 ' : '早 ') + fmt(Math.abs(reading.shift)) + ' 小时'
  return <>
    <div className="demo-controls secondary-v5-controls">
      <label>振幅 A <input type="range" min="0.5" max="2" step="0.5" value={amplitude} aria-valuetext={fmt(amplitude) + ' 米'} onChange={(event) => setView({ ...view, amplitude: +event.target.value })} /><b>{fmt(amplitude)} 米</b></label>
      <label>周期 T <input type="range" min="6" max="24" step="1" value={period} aria-valuetext={period + ' 小时'} onChange={(event) => setView({ ...view, period: +event.target.value })} /><b>{period} 小时</b></label>
      <button type="button" className={'btn btn-sm ' + (overlay ? 'btn-primary' : 'btn-ghost')} aria-pressed={overlay}
        onClick={() => setView({ ...view, overlay: !overlay })}>{overlay ? '隐藏叠加曲线' : '显示叠加曲线'}</button>
    </div>
    <svg viewBox="0 0 440 236" className="demo-svg secondary-v5-svg" role="img"
      aria-label={'当前波振幅 ' + fmt(amplitude) + ' 米，周期 ' + period + ' 小时，相位平移 ' + fmt(phase) + ' 小时。第一个波峰在第 ' + fmt(reading.peak) + ' 小时。'}>
      {[-2, -1, 0, 1, 2].map((y) => <g key={y}>
        <line x1={px(0)} x2={px(24)} y1={py(y)} y2={py(y)} className={y === 0 ? 'kc-plot-axis' : 'secondary-v5-gridline'} />
        <text x={px(0) - 6} y={py(y) + 4} textAnchor="end" className="kc-plot-label">{y}</text>
      </g>)}
      {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((t) => <text key={t} x={px(t)} y="222" textAnchor="middle" className="kc-plot-label">{t}</text>)}
      <text x={px(0)} y="14" className="kc-plot-label">高度 / 米</text>
      <text x={px(24) + 4} y="204" textAnchor="end" className="secondary-v5-small">时间 / 小时</text>
      <path d={path(reference)} className="kc-plot-series" />
      <path d={path(current)} className="kc-plot-goal" />
      {overlay && <path d={path((t) => reference(t) + current(t))} className="secondary-v5-overlay" />}
      <line x1={px(reading.referencePeak)} x2={px(reading.referencePeak)} y1={py(2.3)} y2={py(-2.3)} className="kc-plot-guide" />
      <circle cx={px(reading.referencePeak)} cy={py(REFERENCE_WAVE.amplitude)} r="4" className="kc-plot-hollow" />
      <line x1={px(reading.peak)} x2={px(reading.peak)} y1={py(2.3)} y2={py(-2.3)} className="secondary-v5-peak-guide" />
      <circle cx={px(reading.peak)} cy={py(amplitude)} r="5" className="kc-plot-point" />
      
    </svg>
    <ul className="secondary-legend secondary-line-legend secondary-v5-legend" aria-label="波形图例">
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：参照波，A = 1 米，T = 12 小时，φ = 0</li>
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：当前波</li>
      <li><i className="secondary-v5-key secondary-v5-key-refpeak" aria-hidden="true" />灰色虚线标记：参照波第一个波峰，第 {fmt(reading.referencePeak)} 小时</li>
      <li><i className="secondary-v5-key secondary-v5-key-curpeak" aria-hidden="true" />橙色虚线标记：当前波第一个波峰，第 {fmt(reading.peak)} 小时</li>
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
