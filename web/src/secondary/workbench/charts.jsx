import React from 'react'
import { axisTicks } from './axisTicks.js'
import { tideHeight, tieredWaterBill, linearGrowth, exponentialGrowth, WATER_TIERS, GROWTH_OBSERVED_END, COMMUTE_OPTIONS, commuteOptionTime, COOLING_ENV_TEMP, COOLING_OBSERVED_END, COOLING_COMFORT_BAND, newtonCooling, linearCooling } from './cases.js'

const fmt = (value) => (Number.isFinite(value) ? String(Math.abs(value) > 0 && Math.abs(value) < 0.2 ? Math.round(value * 1000) / 1000 : Math.round(value * 100) / 100) : '—')

function estimateTextWidth(text, fontSize = 11.5) {
  let width = 0
  for (const ch of String(text)) {
    width += ch.charCodeAt(0) > 255 ? fontSize * 1.02 : fontSize * 0.6
  }
  return width
}

// 共享指针钩子：桌面悬停跟随、移动端轻触定位、移出收起；初始未交互时不渲染额外 SVG 节点。
function useCaseChartPointer({ width, height, left, right, top, bottom }) {
  const [pointer, setPointer] = React.useState(null)
  const updateFromEvent = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const svgX = ((event.clientX - rect.left) / rect.width) * width
    const svgY = ((event.clientY - rect.top) / rect.height) * height
    if (svgX < left - 10 || svgX > right + 10 || svgY < top - 10 || svgY > bottom + 10) {
      setPointer(null)
      return
    }
    const clampedX = Math.max(left, Math.min(right, svgX))
    const clampedY = Math.max(top, Math.min(bottom, svgY))
    setPointer({ x: clampedX, y: clampedY })
  }
  const handlers = {
    onPointerMove: (event) => {
      if (event.pointerType === 'touch') return
      updateFromEvent(event)
    },
    onPointerDown: updateFromEvent,
    onPointerLeave: () => setPointer(null),
  }
  return { pointer, handlers }
}

// SVG 内部防裁切读数浮层；打印时由 .scw-hover-layer 隐藏。
function CaseHoverCallout({ x, y, left, right, top, bottom, title, lines, dots = [] }) {
  const padX = 10
  const padY = 8
  const titleSize = 12
  const lineSize = 11.5
  const titleH = 17
  const lineH = 16
  const maxTextW = Math.max(
    estimateTextWidth(title, titleSize),
    ...lines.map((item) => estimateTextWidth(typeof item === 'string' ? item : item.text, lineSize)),
  )
  const boxW = Math.min(Math.max(140, Math.ceil(maxTextW + padX * 2)), Math.max(140, right - left - 8))
  const boxH = padY * 2 + titleH + lines.length * lineH
  let boxX = x + 12
  if (boxX + boxW > right - 2) boxX = x - 12 - boxW
  boxX = Math.max(left + 2, Math.min(right - boxW - 2, boxX))
  const anchorY = Number.isFinite(y) ? y - boxH / 2 : top + 10
  const boxY = Math.max(top + 2, Math.min(bottom - boxH - 2, anchorY))
  return <g className="scw-hover-layer" pointerEvents="none" aria-hidden="true">
    <line x1={x} x2={x} y1={top} y2={bottom} className="scw-hover-line" />
    {dots.map((dot, idx) => Number.isFinite(dot.cy) && dot.cy >= top && dot.cy <= bottom
      ? <circle key={dot.key || idx} cx={dot.cx ?? x} cy={dot.cy} r="3.8" className={'scw-hover-dot ' + (dot.className || '')} />
      : null)}
    <rect x={boxX} y={boxY} width={boxW} height={boxH} rx="7" className="scw-hover-box" />
    <text x={boxX + padX} y={boxY + padY + 12} className="scw-hover-title">{title}</text>
    {lines.map((item, idx) => {
      const text = typeof item === 'string' ? item : item.text
      const isMuted = typeof item === 'object' && item?.muted
      return <text key={idx} x={boxX + padX} y={boxY + padY + titleH + idx * lineH + 12} className={isMuted ? 'scw-hover-muted' : 'scw-hover-text'}>{text}</text>
    })}
  </g>
}

// 计算同价重叠圆点的水平对称错开偏移（纵坐标相差 <= 3px 归为一组）。
function spreadDotOffsets(items, yFn) {
  const dots = items.map((item, index) => ({ ...item, index, cy: yFn(item.value), dx: 0 }))
  const sorted = [...dots].sort((a, b) => a.cy - b.cy || a.index - b.index)
  const groups = []
  for (const dot of sorted) {
    const last = groups[groups.length - 1]
    if (last && Math.abs(dot.cy - last[last.length - 1].cy) <= 3) last.push(dot)
    else groups.push([dot])
  }
  for (const group of groups) {
    const size = group.length
    if (size > 1) {
      group.forEach((dot, idxInGroup) => {
        dot.dx = (idxInGroup - (size - 1) / 2) * 10
      })
    }
  }
  return dots
}

function formatComfortWindow(win) {
  if (!win || !win.reachable) return '在当前参数下不会落入 45–55 °C 区间'
  return fmt(win.start) + '–' + fmt(win.end) + ' 分钟（持续约 ' + fmt(win.duration) + ' 分钟）'
}

// 初中采购：三家总价随采购量变化的折线。只画客观数值，不标出「最佳方案」。
export function PurchaseChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 56, right = 610, top = 24, bottom = 290
  const qMin = 0, qMax = 50, yMax = 220
  const x = (q) => left + ((q - qMin) / (qMax - qMin)) * (right - left)
  const y = (v) => bottom - (Math.min(v, yMax) / yMax) * (bottom - top)
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  const qs = []
  for (let q = 0; q <= 50; q += 1) qs.push(q)
  const series = current.plans.map((plan, index) => ({
    id: plan.id,
    name: plan.name,
    className: 'scw-line scw-line-' + index,
    points: qs.map((q) => x(q) + ',' + y(caseData.compute({ ...params, quantity: q }).plans[index].cost)).join(' '),
  }))
  const turnQ = 20, turnCost = 72
  const turnLabelText = '丙转折点 20 斤（72 元）'
  const turnLabelW = estimateTextWidth(turnLabelText, 12) + 8
  const budgetY = y(params.budget)
  const guideXs = [x(params.quantity), ...(base ? [x(baseline.quantity)] : [])]
  const hitsGuide = (xStart, xEnd, pad = 8) => guideXs.some((gx) => gx >= xStart - pad && gx <= xEnd + pad)
  const rightTurnX = x(turnQ) + 10
  const leftTurnX = x(turnQ) - 10
  const rightSafe = rightTurnX + turnLabelW <= right - 2 && !hitsGuide(rightTurnX, rightTurnX + turnLabelW)
  const leftSafe = leftTurnX - turnLabelW >= left + 2 && !hitsGuide(leftTurnX - turnLabelW, leftTurnX)
  let turnLabelX = rightTurnX
  let turnLabelAnchor = 'start'
  let turnLabelY = y(turnCost) + 22
  if (rightSafe) {
    if (Math.abs(budgetY - turnLabelY) < 22) {
      turnLabelY = Math.min(bottom - 10, Math.max(236, budgetY + 22))
    }
  } else if (leftSafe) {
    turnLabelX = leftTurnX
    turnLabelAnchor = 'end'
    // 左侧 x <= 267.6 时三条折线均在 y >= 184 下方，放上方可同时避开折线与竖线。
    turnLabelY = 169
    if (Math.abs(budgetY - turnLabelY) < 20) {
      turnLabelY = Math.max(top + 16, budgetY >= turnLabelY ? budgetY - 18 : budgetY - 14)
    }
  } else {
    // 极端双竖线夹击（如当前量与对照量分列转折点两侧）时，选离所有竖线最远的画布端槽位。
    const fallbackCandidates = [
      { x: right - 6, anchor: 'end', start: right - 6 - turnLabelW, end: right - 6, y: 225 },
      { x: left + 8, anchor: 'start', start: left + 8, end: left + 8 + turnLabelW, y: 169 },
    ]
    const minDist = (c) => Math.min(...guideXs.map((gx) => (gx < c.start ? c.start - gx : gx > c.end ? gx - c.end : 0)))
    const picked = fallbackCandidates.sort((a, b) => minDist(b) - minDist(a))[0]
    turnLabelX = picked.x
    turnLabelAnchor = picked.anchor
    turnLabelY = picked.y
    if (Math.abs(budgetY - turnLabelY) < 22) {
      turnLabelY = picked.y >= 200
        ? Math.min(bottom - 10, Math.max(236, budgetY + 22))
        : Math.max(top + 16, budgetY >= turnLabelY ? budgetY - 18 : budgetY - 14)
    }
  }
  const currentDots = spreadDotOffsets(current.plans.map((plan, index) => ({ id: plan.id, index, value: plan.cost })), y)
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawQ = qMin + ((pointer.x - left) / (right - left)) * (qMax - qMin)
    const q = Math.max(qMin, Math.min(qMax, Math.round(rawQ)))
    const hoverData = caseData.compute({ ...params, quantity: q })
    const hoverDots = spreadDotOffsets(hoverData.plans.map((plan, index) => ({ key: plan.id, index, value: plan.cost })), y)
    hover = {
      x: x(q),
      y: pointer.y,
      title: '采购量 ' + q + ' 斤',
      lines: hoverData.plans.map((plan) => {
        const cmp = plan.cost === params.budget
          ? '等于预算'
          : plan.overBudget
            ? '高于预算 ' + fmt(plan.cost - params.budget) + ' 元'
            : '低于预算 ' + fmt(params.budget - plan.cost) + ' 元'
        return plan.name + '：' + fmt(plan.cost) + ' 元（' + cmp + '）'
      }),
      dots: hoverDots.map((dot) => ({ key: dot.key, cx: x(q) + dot.dx, cy: dot.cy, className: 'scw-dot-' + dot.index })),
    }
  }
  return <figure className="scw-chart">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'三家总价随采购量变化的折线图。采购 ' + params.quantity + ' 斤时，' + current.plans.map((p) => p.name + ' ' + fmt(p.cost) + ' 元').join('，')}>
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {[0, 50, 100, 150, 200].map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 10, 20, 30, 40, 50].map((q) => <text key={q} x={x(q)} y={bottom + 20} textAnchor="middle" className="scw-tick">{q}</text>)}
      <text x={left} y={14} className="scw-axis-label">总价 / 元</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">采购量 / 斤</text>
      <line x1={x(turnQ)} x2={x(turnQ)} y1={top} y2={bottom} className="scw-turn" />
      <line x1={left} x2={right} y1={y(params.budget)} y2={y(params.budget)} className="scw-threshold" />
      <text x={right - 4} y={y(params.budget) + 16} textAnchor="end" className="scw-tick scw-halo-text">预算 {fmt(params.budget)} 元</text>
      {series.map((s) => <polyline key={s.id} points={s.points} className={s.className} />)}
      <rect x={x(turnQ) - 5} y={y(turnCost) - 5} width="10" height="10" className="scw-turn-point" transform={'rotate(45 ' + x(turnQ) + ' ' + y(turnCost) + ')'} />
      <text x={turnLabelX} y={turnLabelY} textAnchor={turnLabelAnchor} className="scw-tick scw-halo-text">{turnLabelText}</text>
      {base && <line x1={x(baseline.quantity)} x2={x(baseline.quantity)} y1={top} y2={bottom} className="scw-baseline-guide" />}
      <line x1={x(params.quantity)} x2={x(params.quantity)} y1={top} y2={bottom} className="scw-guide" />
      {currentDots.map((dot) => <circle key={dot.id} cx={x(params.quantity) + dot.dx} cy={dot.cy} r="5" className={'scw-dot scw-dot-' + dot.index} />)}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      {series.map((s) => <span key={s.id}><i className={s.className} aria-hidden="true" />{s.name}</span>)}
      <span><i className="scw-turn-point" aria-hidden="true" />丙批发 20 斤转折点</span>
      <span><i className="scw-threshold" aria-hidden="true" />预算上限</span>
      <span><i className="scw-guide" aria-hidden="true" />当前采购量</span>
      {base && <span><i className="scw-baseline-guide" aria-hidden="true" />对照采购量 {baseline.quantity} 斤</span>}
    </figcaption>
  </figure>
}

export function PurchaseReadings({ caseData, params, baseline }) {
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  return <table className="scw-table">
    <caption>采购 {params.quantity} 斤时的总价{base ? '（对照：' + baseline.quantity + ' 斤，预算 ' + fmt(baseline.budget) + ' 元）' : ''}</caption>
    <thead><tr><th>供应商</th><th>计价规则</th><th>总价</th><th>与预算比较</th>{base && <th>对照总价</th>}</tr></thead>
    <tbody>
      {current.plans.map((plan, index) => <tr key={plan.id}>
        <td>{plan.name}</td>
        <td>{plan.rule}</td>
        <td>{fmt(plan.cost)} 元</td>
        <td>{plan.cost === params.budget ? '正好等于预算' : plan.overBudget ? '高于预算 ' + fmt(plan.cost - params.budget) + ' 元' : '低于预算 ' + fmt(params.budget - plan.cost) + ' 元'}</td>
        {base && <td>{fmt(base.plans[index].cost)} 元</td>}
      </tr>)}
    </tbody>
  </table>
}

// 高中潮汐：观测散点与学生设定参数的周期曲线。
export function TideChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 52, right = 612, top = 24, bottom = 290
  const x = (t) => left + (t / 24) * (right - left)
  // 默认保留原有刻度；当前曲线或对照曲线超出范围时扩展纵轴，避免曲线画出绘图区。
  let minH = 0.5, maxH = 3.5
  for (const p of baseline ? [params, baseline] : [params]) {
    if (tideHeight(p, 0) === null) continue
    minH = Math.min(minH, Math.floor((p.mean - Math.abs(p.amplitude)) * 2) / 2)
    maxH = Math.max(maxH, Math.ceil((p.mean + Math.abs(p.amplitude)) * 2) / 2)
  }
  const y = (h) => bottom - ((h - minH) / (maxH - minH)) * (bottom - top)
  const ticks = axisTicks(minH === 0.5 ? 1 : minH, maxH, 0.5)
  const curve = (p) => {
    const pts = []
    for (let t = 0; t <= 24; t += 0.25) {
      const h = tideHeight(p, t)
      if (h !== null) pts.push(x(t) + ',' + y(h))
    }
    return pts.join(' ')
  }
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawT = ((pointer.x - left) / (right - left)) * 24
    const t = Math.max(0, Math.min(24, Math.round(rawT * 2) / 2))
    const pred = tideHeight(params, t)
    const obs = caseData.observations.find((o) => Math.abs(o.t - t) < 1e-9)
    const lines = ['模型预测：' + fmt(pred) + ' 米']
    if (obs) {
      lines.push('观测潮高：' + fmt(obs.h) + ' 米' + (obs.holdout ? '（检验点）' : ''))
      lines.push('预测减观测：' + fmt(pred === null ? null : pred - obs.h) + ' 米')
    }
    if (t >= params.windowStart && t <= params.windowEnd) lines.push({ text: '在计划活动时段内', muted: true })
    hover = {
      x: x(t),
      y: pointer.y,
      title: '时刻 ' + fmt(t) + ' 时',
      lines,
      dots: pred !== null ? [{ key: 'tide', cy: y(pred), className: 'scw-dot-0' }] : [],
    }
  }
  return <figure className="scw-chart">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'潮高观测点与模型曲线。当前参数 D ' + fmt(params.mean) + ' 米，A ' + fmt(params.amplitude) + ' 米，T ' + fmt(params.period) + ' 小时，t₀ ' + fmt(params.peak) + ' 小时。'}>
      <rect x={x(params.windowStart)} y={top} width={Math.max(0, x(params.windowEnd) - x(params.windowStart))} height={bottom - top} className="scw-window" />
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {ticks.map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 4, 8, 12, 16, 20, 24].map((t) => <text key={t} x={x(t)} y={bottom + 20} textAnchor="middle" className="scw-tick">{t}</text>)}
      <text x={left} y={14} className="scw-axis-label">潮高 / 米</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">时刻 / 时</text>
      <line x1={left} x2={right} y1={y(params.threshold)} y2={y(params.threshold)} className="scw-threshold" />
      <text x={right - 4} y={y(params.threshold) + 16} textAnchor="end" className="scw-tick scw-halo-text">活动条件 {fmt(params.threshold)} 米</text>
      {baseline && <polyline points={curve(baseline)} className="scw-line scw-line-base" />}
      <polyline points={curve(params)} className="scw-line scw-line-0" />
      {caseData.observations.map((obs) => obs.holdout
        ? <rect key={obs.t} x={x(obs.t) - 5} y={y(obs.h) - 5} width="10" height="10" className="scw-holdout" />
        : <circle key={obs.t} cx={x(obs.t)} cy={y(obs.h)} r="4.5" className="scw-obs" />)}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      <span><i className="scw-obs" aria-hidden="true" />观测点</span>
      <span><i className="scw-holdout" aria-hidden="true" />留作检验的观测</span>
      <span><i className="scw-line scw-line-0" aria-hidden="true" />当前模型曲线</span>
      {baseline && <span><i className="scw-line scw-line-base" aria-hidden="true" />对照模型曲线</span>}
      <span><i className="scw-window" aria-hidden="true" />活动时段</span>
      <span><i className="scw-threshold" aria-hidden="true" />活动条件</span>
    </figcaption>
  </figure>
}

export function TideReadings({ caseData, params, baseline }) {
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  return <>
    <table className="scw-table">
      <caption>观测与预测（预测减观测，单位：米）</caption>
      <thead><tr><th>时刻</th><th>观测</th><th>预测</th><th>预测减观测</th>{base && <th>对照预测</th>}<th>用途</th></tr></thead>
      <tbody>
        {current.rows.map((row, index) => <tr key={row.t} className={row.holdout ? 'is-holdout' : ''}>
          <td>{row.t} 时</td>
          <td>{fmt(row.h)}</td>
          <td>{fmt(row.predicted)}</td>
          <td>{fmt(row.diff)}</td>
          {base && <td>{fmt(base.rows[index].predicted)}</td>}
          <td>{row.holdout ? '留作检验' : '可用于调整参数'}</td>
        </tr>)}
      </tbody>
    </table>
    <p className="scw-reading" role="status">
      活动时段 {fmt(params.windowStart)}–{fmt(params.windowEnd)} 时：每 0.5 小时取一个点，共 {current.windowCount} 个点，其中模型预测潮高低于 {fmt(params.threshold)} 米的有 {current.belowCount} 个
      {base ? '；对照参数下为 ' + base.belowCount + ' 个' : ''}。
      {params.windowEnd < params.windowStart ? ' 结束时刻早于开始时刻，请检查时段。' : ''}
    </p>
  </>
}

// 初中阶梯水费：分段计费折线、阶梯转折点、当前用水量与节水后用水量。只画客观数值，不标出「应选方案」。
export function WaterChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 56, right = 610, top = 24, bottom = 290
  const qMax = 45
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  let yMax = 180
  for (let q = 0; q <= qMax; q += 1) {
    const bill = tieredWaterBill(q)
    if (bill) yMax = Math.max(yMax, Math.ceil(bill.total / 30) * 30)
  }
  yMax = Math.max(yMax, Math.ceil(params.budget / 30) * 30)
  const x = (q) => left + (Math.max(0, Math.min(q, qMax)) / qMax) * (right - left)
  const y = (v) => bottom - (Math.min(Math.max(v, 0), yMax) / yMax) * (bottom - top)
  const points = []
  for (let q = 0; q <= qMax; q += 0.5) points.push(x(q) + ',' + y(tieredWaterBill(q).total))
  const ticks = axisTicks(0, yMax, 30)
  const savedUsage = current.savedUsage
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawQ = ((pointer.x - left) / (right - left)) * qMax
    const q = Math.max(0, Math.min(qMax, Math.round(rawQ * 2) / 2))
    const bill = tieredWaterBill(q)
    const tier = bill ? WATER_TIERS[bill.tierIndex] : null
    hover = {
      x: x(q),
      y: pointer.y,
      title: '月用水量 ' + fmt(q) + ' 吨',
      lines: bill ? [
        '对应水费：' + fmt(bill.total) + ' 元',
        '所在阶梯：' + tier.name,
        '该档单价：' + fmt(bill.marginal) + ' 元/吨',
      ] : ['无效用水量'],
      dots: bill ? [{ key: 'water', cy: y(bill.total), className: 'scw-dot-0' }] : [],
    }
  }
  return <figure className="scw-chart scw-chart-water">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'阶梯水费随月用水量变化的折线图，转折点在 18 吨和 30 吨。月用水量 ' + fmt(params.usage) + ' 吨时水费 ' + fmt(current.current?.total) + ' 元；每月节约 ' + fmt(params.saving) + ' 吨后为 ' + fmt(savedUsage) + ' 吨，水费 ' + fmt(current.saved?.total) + ' 元。'}>
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {ticks.map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 6, 12, 18, 24, 30, 36, 42].map((q) => <text key={q} x={x(q)} y={bottom + 20} textAnchor="middle" className="scw-tick">{q}</text>)}
      <text x={left} y={14} className="scw-axis-label">月水费 / 元</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">月用水量 / 吨</text>
      {[18, 30].map((q) => {
        const label = '转折点 ' + q + ' 吨'
        const lw = estimateTextWidth(label, 12) + 6
        const vLines = [x(params.usage), ...(savedUsage !== params.usage ? [x(savedUsage)] : []), ...(base ? [x(baseline.usage)] : [])]
        const rightHit = vLines.some((gx) => gx >= x(q) + 2 && gx <= x(q) + 6 + lw + 6)
        const leftHit = vLines.some((gx) => gx >= x(q) - 6 - lw - 6 && gx <= x(q) - 2)
        const putLeft = rightHit && !leftHit && x(q) - 6 - lw >= left + 2
        return <g key={q}>
          <line x1={x(q)} x2={x(q)} y1={top} y2={bottom} className="scw-turn" />
          <rect x={x(q) - 5} y={y(tieredWaterBill(q).total) - 5} width="10" height="10" className="scw-turn-point" transform={'rotate(45 ' + x(q) + ' ' + y(tieredWaterBill(q).total) + ')'} />
          <text x={putLeft ? x(q) - 6 : x(q) + 6} y={top + 14} textAnchor={putLeft ? 'end' : 'start'} className="scw-tick scw-halo-text">{label}</text>
        </g>
      })}
      <line x1={left} x2={right} y1={y(params.budget)} y2={y(params.budget)} className="scw-threshold" />
      <text x={right - 4} y={y(params.budget) - 6} textAnchor="end" className="scw-tick scw-halo-text">参考月水费 {fmt(params.budget)} 元</text>
      <polyline points={points.join(' ')} className="scw-line scw-line-0" />
      {base && <line x1={x(baseline.usage)} x2={x(baseline.usage)} y1={top} y2={bottom} className="scw-baseline-guide" />}
      {savedUsage !== params.usage && <>
        <line x1={x(savedUsage)} x2={x(savedUsage)} y1={top} y2={bottom} className="scw-saved-guide" />
        {current.saved && <circle cx={x(savedUsage)} cy={y(current.saved.total)} r="5" className="scw-saved-dot" />}
      </>}
      <line x1={x(params.usage)} x2={x(params.usage)} y1={top} y2={bottom} className="scw-guide" />
      {current.current && <circle cx={x(params.usage)} cy={y(current.current.total)} r="5.5" className="scw-dot scw-dot-0" />}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      <span><i className="scw-line scw-line-0" aria-hidden="true" />阶梯水费</span>
      <span><i className="scw-turn-point" aria-hidden="true" />阶梯转折点（18 吨、30 吨）</span>
      <span><i className="scw-guide" aria-hidden="true" />当前月用水量</span>
      <span><i className="scw-saved-guide" aria-hidden="true" />节水后月用水量</span>
      <span><i className="scw-threshold" aria-hidden="true" />参考月水费</span>
      {base && <span><i className="scw-baseline-guide" aria-hidden="true" />对照用水量 {fmt(baseline.usage)} 吨</span>}
    </figcaption>
  </figure>
}

function budgetText(total, budget) {
  if (!Number.isFinite(total)) return '—'
  if (total === budget) return '正好等于参考月水费'
  return total > budget ? '高于参考月水费 ' + fmt(total - budget) + ' 元' : '低于参考月水费 ' + fmt(budget - total) + ' 元'
}

export function WaterReadings({ caseData, params, baseline }) {
  const result = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  const bill = result.current
  const tier = bill ? WATER_TIERS[bill.tierIndex] : null
  return <>
    <table className="scw-table">
      <caption>月用水量 {fmt(params.usage)} 吨时，各阶梯的用量与水费</caption>
      <thead><tr><th>阶梯</th><th>范围</th><th>单价</th><th>本阶梯用量</th><th>本阶梯水费</th></tr></thead>
      <tbody>
        {(bill?.parts || []).map((part) => <tr key={part.id}>
          <td>{part.name}</td>
          <td>{part.range}</td>
          <td>{fmt(part.price)} 元/吨</td>
          <td>{fmt(part.amount)} 吨</td>
          <td>{fmt(part.cost)} 元</td>
        </tr>)}
      </tbody>
    </table>
    <p className="scw-reading" role="status">
      {bill ? <>
        月水费合计 <b>{fmt(bill.total)} 元</b>，平均每吨 {bill.average === null ? '—' : fmt(bill.average) + ' 元'}；
        当前用量位于{tier.name}，这一阶梯的单价为 {fmt(bill.marginal)} 元/吨
        {(bill.usage === 18 || bill.usage === 30) && <>，再多用 1 吨将按 {fmt(bill.nextTierPrice)} 元/吨计费</>}。
        {' '}{budgetText(bill.total, params.budget)}。
      </> : '当前用水量不是有效数值。'}
    </p>
    <p className="scw-reading">
      每月节约 {fmt(params.saving)} 吨后，月用水量为 {fmt(result.savedUsage)} 吨，月水费 {fmt(result.saved?.total)} 元
      {result.savingAmount !== null && <>，比当前少 {fmt(result.savingAmount)} 元</>}
      {result.saved && <>；{budgetText(result.saved.total, params.budget)}</>}。
      {params.saving > params.usage && ' 节约量大于当前用水量，节水后的用水量按 0 吨计算。'}
    </p>
    {base && <p className="scw-reading">
      对照：月用水量 {fmt(baseline.usage)} 吨时水费 {fmt(base.current?.total)} 元；对照的每月节约量 {fmt(baseline.saving)} 吨，节水后水费 {fmt(base.saved?.total)} 元。
    </p>}
    <table className="scw-table">
      <caption>各月记录的用水量与对应月水费（按当前阶梯水价计算）</caption>
      <thead><tr><th>月份</th><th>用水量</th><th>月水费</th><th>所在阶梯</th><th>用途</th></tr></thead>
      <tbody>
        {result.months.map((row) => <tr key={row.t} className={row.holdout ? 'is-holdout' : ''}>
          <td>{row.t} 月</td>
          <td>{fmt(row.h)} 吨</td>
          <td>{fmt(row.total)} 元</td>
          <td>{row.tier}</td>
          <td>{row.holdout ? '留作对照' : '可用于分析'}</td>
        </tr>)}
      </tbody>
    </table>
  </>
}

// 高中阅读量增长：记录点与线性、指数两条模型曲线；观测范围之外用底色标为外推区。
export function GrowthChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 56, right = 612, top = 24, bottom = 290
  const tMax = 16
  const x = (t) => left + (t / tMax) * (right - left)
  const observations = caseData.observations
  let yMax = Math.max(...observations.map((o) => o.h))
  const sets = baseline ? [params, baseline] : [params]
  for (const p of sets) {
    for (let t = 0; t <= tMax; t += 0.5) {
      const a = linearGrowth(p, t)
      const b = exponentialGrowth(p, t)
      if (a !== null) yMax = Math.max(yMax, a)
      if (b !== null) yMax = Math.max(yMax, b)
    }
  }
  const stepY = yMax > 2400 ? 500 : yMax > 1200 ? 250 : 200
  yMax = Math.max(stepY, Math.ceil(yMax / stepY) * stepY)
  const y = (v) => bottom - (Math.max(0, Math.min(v, yMax)) / yMax) * (bottom - top)
  const ticks = axisTicks(0, yMax, stepY)
  const curve = (fn, p) => {
    const pts = []
    for (let t = 0; t <= tMax; t += 0.25) {
      const v = fn(p, t)
      if (v !== null && v >= 0) pts.push(x(t) + ',' + y(v))
    }
    return pts.join(' ')
  }
  const result = caseData.compute(params)
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawT = ((pointer.x - left) / (right - left)) * tMax
    const t = Math.max(0, Math.min(tMax, Math.round(rawT * 2) / 2))
    const lin = linearGrowth(params, t)
    const exp = exponentialGrowth(params, t)
    const obs = observations.find((o) => Math.abs(o.t - t) < 1e-9)
    const lines = [
      '线性预测：' + fmt(lin) + ' 次',
      '指数预测：' + fmt(exp) + ' 次',
    ]
    if (obs) lines.push('实测记录：' + fmt(obs.h) + ' 次' + (obs.holdout ? '（检验点）' : ''))
    if (t > GROWTH_OBSERVED_END) lines.push({ text: '超过 ' + GROWTH_OBSERVED_END + ' 小时（外推）', muted: true })
    const dots = []
    if (lin !== null && lin >= 0) dots.push({ key: 'lin', cy: y(lin), className: 'scw-dot-0' })
    if (exp !== null && exp >= 0) dots.push({ key: 'exp', cy: y(exp), className: 'scw-dot-1' })
    hover = {
      x: x(t),
      y: pointer.y,
      title: '发布后 ' + fmt(t) + ' 小时',
      lines,
      dots,
    }
  }
  return <figure className="scw-chart scw-chart-growth">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'累计阅读量记录点与线性、指数模型曲线。参数 y₀ ' + fmt(params.y0) + ' 次，k ' + fmt(params.k) + ' 次/小时，r ' + fmt(params.r) + '%。查看时刻 ' + fmt(params.forecastAt) + ' 小时' + (result.forecast.extrapolated ? '，位于观测范围之外，属于外推。' : '。')}>
      <rect x={x(GROWTH_OBSERVED_END)} y={top} width={Math.max(0, right - x(GROWTH_OBSERVED_END))} height={bottom - top} className="scw-extrap" />
      {(() => {
        const extrapLabel = '观测范围之外（外推）'
        const lw = estimateTextWidth(extrapLabel, 12) + 6
        const vLines = [
          ...(Number.isFinite(params.forecastAt) ? [x(params.forecastAt)] : []),
          ...(baseline && Number.isFinite(baseline.forecastAt) ? [x(baseline.forecastAt)] : []),
        ]
        const rightEndHit = vLines.some((gx) => gx >= right - 4 - lw - 6 && gx <= right + 2)
        const leftStartHit = vLines.some((gx) => gx >= x(GROWTH_OBSERVED_END) + 2 && gx <= x(GROWTH_OBSERVED_END) + 6 + lw + 6)
        const useLeft = rightEndHit && !leftStartHit
        return <text x={useLeft ? x(GROWTH_OBSERVED_END) + 6 : right - 4} y={top + 14} textAnchor={useLeft ? 'start' : 'end'} className="scw-tick scw-halo-text">{extrapLabel}</text>
      })()}
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {ticks.map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 2, 4, 6, 8, 10, 12, 14, 16].map((t) => <text key={t} x={x(t)} y={bottom + 20} textAnchor="middle" className="scw-tick">{t}</text>)}
      <text x={left} y={14} className="scw-axis-label">累计阅读量 / 次</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">发布后时间 / 小时</text>
      {baseline && <>
        <polyline points={curve(linearGrowth, baseline)} className="scw-line scw-line-base" />
        <polyline points={curve(exponentialGrowth, baseline)} className="scw-line scw-line-base" />
      </>}
      <polyline points={curve(linearGrowth, params)} className="scw-line scw-line-0" />
      <polyline points={curve(exponentialGrowth, params)} className="scw-line scw-line-1" />
      {Number.isFinite(params.forecastAt) && <line x1={x(params.forecastAt)} x2={x(params.forecastAt)} y1={top} y2={bottom} className="scw-guide" />}
      {observations.map((obs) => obs.holdout
        ? <rect key={obs.t} x={x(obs.t) - 5} y={y(obs.h) - 5} width="10" height="10" className="scw-holdout" />
        : <circle key={obs.t} cx={x(obs.t)} cy={y(obs.h)} r="4.5" className="scw-obs" />)}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      <span><i className="scw-obs" aria-hidden="true" />记录点</span>
      <span><i className="scw-holdout" aria-hidden="true" />留作检验的记录</span>
      <span><i className="scw-line scw-line-0" aria-hidden="true" />线性模型 y₀ + k·t</span>
      <span><i className="scw-line scw-line-1" aria-hidden="true" />指数模型 y₀(1 + r)ᵗ</span>
      {baseline && <span><i className="scw-line scw-line-base" aria-hidden="true" />对照参数下的两条曲线</span>}
      <span><i className="scw-guide" aria-hidden="true" />查看时刻</span>
      <span><i className="scw-extrap" aria-hidden="true" />观测范围之外（外推）</span>
    </figcaption>
  </figure>
}

export function GrowthReadings({ caseData, params, baseline }) {
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  const f = current.forecast
  return <>
    <table className="scw-table">
      <caption>记录与两个模型的预测（预测减观测，单位：次）</caption>
      <thead><tr>
        <th>时间</th><th>记录</th><th>线性预测</th><th>线性：预测减观测</th><th>指数预测</th><th>指数：预测减观测</th>
        {base && <th>对照线性</th>}{base && <th>对照指数</th>}<th>用途</th>
      </tr></thead>
      <tbody>
        {current.rows.map((row, index) => <tr key={row.t} className={row.holdout ? 'is-holdout' : ''}>
          <td>{row.t} 小时</td>
          <td>{fmt(row.h)}</td>
          <td>{fmt(row.linear)}</td>
          <td>{fmt(row.linearDiff)}</td>
          <td>{fmt(row.exponential)}</td>
          <td>{fmt(row.exponentialDiff)}</td>
          {base && <td>{fmt(base.rows[index].linear)}</td>}
          {base && <td>{fmt(base.rows[index].exponential)}</td>}
          <td>{row.holdout ? '留作检验' : '可用于调整参数'}</td>
        </tr>)}
      </tbody>
    </table>
    <p className="scw-reading" role="status">
      发布后 {fmt(f.t)} 小时：线性模型 {fmt(f.linear)} 次，指数模型 {fmt(f.exponential)} 次
      {base ? '；对照参数下分别为 ' + fmt(base.forecast.linear) + ' 次、' + fmt(base.forecast.exponential) + ' 次' : ''}。
      {f.extrapolated && <strong className="scw-extrap-note"> 这个时刻在已有记录范围（0–{GROWTH_OBSERVED_END} 小时）之外，属于外推，实际阅读量可能明显偏离模型。</strong>}
    </p>
  </>
}


// 初中上学通勤：步行、骑行、公交三条总耗时随距离变化的直线，标出交点、当前距离与到校时限。
export function CommuteChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 56, right = 612, top = 24, bottom = 290
  const dMin = 0, dMax = 8
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  let yMax = Math.max(50, params.deadline + 10)
  for (const p of baseline ? [params, baseline] : [params]) {
    for (const opt of COMMUTE_OPTIONS) {
      const atMax = commuteOptionTime(opt, dMax, p.busWait)
      if (atMax) yMax = Math.max(yMax, Math.min(atMax.total, 100))
    }
  }
  const stepY = yMax > 80 ? 20 : 10
  yMax = Math.ceil(yMax / stepY) * stepY
  const x = (d) => left + ((d - dMin) / (dMax - dMin)) * (right - left)
  const y = (v) => bottom - (Math.max(0, Math.min(v, yMax)) / yMax) * (bottom - top)
  const ticks = axisTicks(0, yMax, stepY)
  const ds = []
  for (let d = 0; d <= dMax + 1e-9; d += 0.25) ds.push(d)
  const series = COMMUTE_OPTIONS.map((opt, index) => ({
    id: opt.id,
    name: opt.name,
    className: 'scw-line scw-line-' + index,
    points: ds.map((d) => {
      const t = commuteOptionTime(opt, d, params.busWait)
      return t && t.total <= yMax ? x(d) + ',' + y(t.total) : null
    }).filter(Boolean).join(' '),
  }))
  const deadlineText = (opt) => opt.overDeadline ? '超时 ' + fmt(opt.total - params.deadline) + ' 分钟' : '余量 ' + fmt(params.deadline - opt.total) + ' 分钟'
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawD = dMin + ((pointer.x - left) / (right - left)) * (dMax - dMin)
    const d = Math.max(dMin, Math.min(dMax, Math.round(rawD * 4) / 4))
    const details = COMMUTE_OPTIONS.map((opt, index) => ({
      id: opt.id,
      name: opt.name,
      index,
      detail: commuteOptionTime(opt, d, params.busWait),
    }))
    hover = {
      x: x(d),
      y: pointer.y,
      title: '家校距离 ' + fmt(d) + ' 公里',
      lines: details.map((item) => item.name + '：' + fmt(item.detail?.total) + ' 分钟'),
      dots: details.filter((item) => item.detail && item.detail.total <= yMax).map((item) => ({ key: item.id, cy: y(item.detail.total), className: 'scw-dot-' + item.index })),
    }
  }
  return <figure className="scw-chart scw-chart-commute">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'三种通勤方式总耗时随距离变化的直线图。距离 ' + fmt(params.distance) + ' 公里、候车 ' + fmt(params.busWait) + ' 分钟时，' + current.options.map((o) => o.name + ' ' + fmt(o.total) + ' 分钟（' + deadlineText(o) + '）').join('，')}>
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {ticks.map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => <text key={d} x={x(d)} y={bottom + 20} textAnchor="middle" className="scw-tick">{d}</text>)}
      <text x={left} y={14} className="scw-axis-label">总耗时 / 分钟</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">家校距离 / 公里</text>
      <line x1={left} x2={right} y1={y(params.deadline)} y2={y(params.deadline)} className="scw-threshold" />
      <text x={right - 4} y={y(params.deadline) - 6} textAnchor="end" className="scw-tick scw-halo-text">到校时限 {fmt(params.deadline)} 分钟</text>
      {series.map((s) => <polyline key={s.id} points={s.points} className={s.className} />)}
      {(() => {
        const vLines = [x(params.distance), ...(base ? [x(baseline.distance)] : [])]
        const deadlineW = Math.max(130, estimateTextWidth('到校时限 ' + fmt(params.deadline) + ' 分钟', 12) + 6)
        const placed = [{ start: right - deadlineW, end: right, ly: y(params.deadline) - 6 }]
        return current.intersections.filter((pt) => pt.time <= yMax).map((pt) => {
          const cx = x(pt.distance)
          const cy = y(pt.time)
          const label = fmt(pt.distance) + ' km'
          const lw = estimateTextWidth(label, 12) + 4
          const rightHit = cx + 8 + lw > right - 2 || vLines.some((gx) => gx >= cx + 2 && gx <= cx + 8 + lw + 6)
          const leftHit = cx - 8 - lw < left + 2 || vLines.some((gx) => gx >= cx - 8 - lw - 6 && gx <= cx - 2)
          const putLeft = rightHit && !leftHit
          const lx = putLeft ? cx - 8 : cx + 8
          const lStart = putLeft ? lx - lw : lx
          let ly = cy - 8
          if (placed.some((prev) => Math.abs(prev.ly - ly) < 15 && lStart < prev.end + 4 && lStart + lw > prev.start - 4)) {
            ly = Math.min(bottom - 6, cy + 16)
          }
          placed.push({ start: lStart, end: lStart + lw, ly })
          return <g key={pt.id}>
            <circle cx={cx} cy={cy} r="6" className="scw-intersect">
              <title>{pt.label + '交点：' + fmt(pt.distance) + ' 公里，' + fmt(pt.time) + ' 分钟'}</title>
            </circle>
            <text x={lx} y={ly} textAnchor={putLeft ? 'end' : 'start'} className="scw-tick scw-halo-text">{label}</text>
          </g>
        })
      })()}
      {base && <line x1={x(baseline.distance)} x2={x(baseline.distance)} y1={top} y2={bottom} className="scw-baseline-guide" />}
      <line x1={x(params.distance)} x2={x(params.distance)} y1={top} y2={bottom} className="scw-guide" />
      {current.options.map((opt, index) => opt.total <= yMax && <circle key={opt.id} cx={x(params.distance)} cy={y(opt.total)} r="5" className={'scw-dot scw-dot-' + index} />)}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      {series.map((s) => <span key={s.id}><i className={s.className} aria-hidden="true" />{s.name}</span>)}
      <span><i className="scw-intersect" aria-hidden="true" />直线交点</span>
      <span><i className="scw-threshold" aria-hidden="true" />到校时限</span>
      <span><i className="scw-guide" aria-hidden="true" />当前距离 {fmt(params.distance)} 公里</span>
      {base && <span><i className="scw-baseline-guide" aria-hidden="true" />对照距离 {fmt(baseline.distance)} 公里</span>}
    </figcaption>
  </figure>
}

export function CommuteReadings({ caseData, params, baseline }) {
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  const marginText = (opt) => opt.total === params.deadline
    ? '正好等于到校时限'
    : opt.overDeadline
      ? '超出时限 ' + fmt(opt.total - params.deadline) + ' 分钟'
      : '比时限少 ' + fmt(params.deadline - opt.total) + ' 分钟'
  return <>
    <table className="scw-table">
      <caption>家校距离 {fmt(params.distance)} 公里、公交候车 {fmt(params.busWait)} 分钟时的耗时构成（单位：分钟）</caption>
      <thead><tr>
        <th>方式</th><th>步行 / 准备</th><th>候车</th><th>骑行 / 乘车</th><th>总耗时</th><th>与时限比较</th>
        {base && <th>对照总耗时</th>}
      </tr></thead>
      <tbody>
        {current.options.map((opt, index) => <tr key={opt.id}>
          <td>{opt.name}</td>
          <td>{fmt(opt.walk)}</td>
          <td>{fmt(opt.wait)}</td>
          <td>{fmt(opt.ride)}</td>
          <td>{fmt(opt.total)} 分钟</td>
          <td>{marginText(opt)}</td>
          {base && <td>{fmt(base.options[index].total)} 分钟</td>}
        </tr>)}
      </tbody>
    </table>
    <p className="scw-reading" role="status">
      当前候车 {fmt(params.busWait)} 分钟时，0–8 公里内的图像交点：
      {current.intersections.length
        ? current.intersections.map((pt) => pt.label + '（' + fmt(pt.distance) + ' 公里，' + fmt(pt.time) + ' 分钟）').join('；')
        : '当前范围内无交点'}。
    </p>
    <table className="scw-table">
      <caption>4 公里早高峰公交 6 次记录与模型预测对照（当前候车 {fmt(params.busWait)} 分钟下模型预测 {fmt(current.records[0]?.predicted)} 分钟）</caption>
      <thead><tr><th>记录</th><th>当天候车</th><th>记录总耗时</th><th>模型预测</th><th>预测减记录</th><th>用途</th></tr></thead>
      <tbody>
        {current.records.map((row) => <tr key={row.t} className={row.holdout ? 'is-holdout' : ''}>
          <td>第 {row.t} 次</td>
          <td>{fmt(row.wait)} 分钟</td>
          <td>{fmt(row.h)} 分钟</td>
          <td>{fmt(row.predicted)} 分钟</td>
          <td>{fmt(row.diff)} 分钟</td>
          <td>{row.holdout ? '留作对照' : '可用于分析'}</td>
        </tr>)}
      </tbody>
    </table>
  </>
}

// 高中水温冷却：测温记录点、牛顿指数冷却曲线与线性降温曲线，标出适口饮水区间（45–55 °C）、室温线与 45 分钟外推区。
export function CoolingChart({ caseData, params, baseline }) {
  const width = 640, height = 340
  const left = 56, right = 612, top = 24, bottom = 290
  const tMax = 70
  const x = (t) => left + (t / tMax) * (right - left)
  const observations = caseData.observations
  const tEnv = Number.isFinite(params.tEnv) ? params.tEnv : COOLING_ENV_TEMP
  let yMin = 0, yMax = 100
  const sets = baseline ? [params, baseline] : [params]
  for (const p of sets) {
    if (Number.isFinite(p.t0)) yMax = Math.max(yMax, Math.ceil(p.t0 / 10) * 10)
    const endLin = linearCooling(p, tMax)
    if (endLin !== null && endLin < 0) yMin = Math.min(yMin, Math.floor(endLin / 20) * 20)
  }
  const stepY = 20
  const y = (v) => bottom - ((Math.max(yMin, Math.min(v, yMax)) - yMin) / (yMax - yMin)) * (bottom - top)
  const ticks = axisTicks(yMin, yMax, stepY)
  const curve = (fn, p) => {
    const pts = []
    for (let t = 0; t <= tMax; t += 1) {
      const v = fn(p, t)
      if (v !== null && v >= yMin && v <= yMax) pts.push(x(t) + ',' + y(v))
    }
    return pts.join(' ')
  }
  const result = caseData.compute(params)
  const { pointer, handlers } = useCaseChartPointer({ width, height, left, right, top, bottom })
  let hover = null
  if (pointer) {
    const rawT = ((pointer.x - left) / (right - left)) * tMax
    const t = Math.max(0, Math.min(tMax, Math.round(rawT)))
    const nVal = newtonCooling(params, t)
    const lVal = linearCooling(params, t)
    const obs = observations.find((o) => Math.abs(o.t - t) < 1e-9)
    const inBand = (v) => v !== null && v >= COOLING_COMFORT_BAND.low && v <= COOLING_COMFORT_BAND.high
    const lines = [
      '牛顿预测：' + fmt(nVal) + ' °C' + (inBand(nVal) ? '（45–55 °C 内）' : ''),
      '线性预测：' + fmt(lVal) + ' °C' + (inBand(lVal) ? '（45–55 °C 内）' : ''),
    ]
    if (obs) lines.push('测温记录：' + fmt(obs.h) + ' °C' + (obs.holdout ? '（检验点）' : ''))
    if (t > COOLING_OBSERVED_END) lines.push({ text: '超过 ' + COOLING_OBSERVED_END + ' 分钟（外推）', muted: true })
    const dots = []
    if (nVal !== null && nVal >= yMin && nVal <= yMax) dots.push({ key: 'newton', cy: y(nVal), className: 'scw-dot-0' })
    if (lVal !== null && lVal >= yMin && lVal <= yMax) dots.push({ key: 'linear', cy: y(lVal), className: 'scw-dot-1' })
    hover = {
      x: x(t),
      y: pointer.y,
      title: '经过 ' + fmt(t) + ' 分钟',
      lines,
      dots,
    }
  }
  return <figure className="scw-chart scw-chart-cooling">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img" {...handlers}
      aria-label={'敞口杯水温测温记录与牛顿冷却、线性降温曲线。参数 T₀ ' + fmt(params.t0) + ' °C，k ' + fmt(params.k) + '，m ' + fmt(params.m) + ' °C/分钟。查看时刻 ' + fmt(params.forecastAt) + ' 分钟' + (result.forecast.extrapolated ? '，位于观测范围之外，属于外推。' : '。')}>
      <rect x={left} y={y(COOLING_COMFORT_BAND.high)} width={right - left} height={Math.max(0, y(COOLING_COMFORT_BAND.low) - y(COOLING_COMFORT_BAND.high))} className="scw-comfort-band" />
      <text x={left + 6} y={y(COOLING_COMFORT_BAND.high) + 12} className="scw-tick">适口饮水区间 {COOLING_COMFORT_BAND.low}–{COOLING_COMFORT_BAND.high} °C</text>
      <rect x={x(COOLING_OBSERVED_END)} y={top} width={Math.max(0, right - x(COOLING_OBSERVED_END))} height={bottom - top} className="scw-extrap" />
      {(() => {
        const extrapLabel = '观测范围之外（外推）'
        const lw = estimateTextWidth(extrapLabel, 12) + 6
        const vLines = [
          ...(Number.isFinite(params.forecastAt) ? [x(params.forecastAt)] : []),
          ...(baseline && Number.isFinite(baseline.forecastAt) ? [x(baseline.forecastAt)] : []),
        ]
        const leftStartHit = vLines.some((gx) => gx >= x(COOLING_OBSERVED_END) + 2 && gx <= x(COOLING_OBSERVED_END) + 6 + lw + 6)
        const rightEndHit = vLines.some((gx) => gx >= right - 4 - lw - 6 && gx <= right + 2)
        const useRight = leftStartHit && !rightEndHit
        return <text x={useRight ? right - 4 : x(COOLING_OBSERVED_END) + 6} y={top + 14} textAnchor={useRight ? 'end' : 'start'} className="scw-tick scw-halo-text">{extrapLabel}</text>
      })()}
      <line x1={left} y1={top} x2={left} y2={bottom} className="scw-axis" />
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="scw-axis" />
      {ticks.map((v) => <g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} className="scw-grid" />
        <text x={left - 8} y={y(v) + 4} textAnchor="end" className="scw-tick">{v}</text>
      </g>)}
      {[0, 10, 20, 30, 40, 50, 60, 70].map((t) => <text key={t} x={x(t)} y={bottom + 20} textAnchor="middle" className="scw-tick">{t}</text>)}
      <text x={left} y={14} className="scw-axis-label">水温 / °C</text>
      <text x={right} y={height - 8} textAnchor="end" className="scw-axis-label">经过时间 / 分钟</text>
      <line x1={left} x2={right} y1={y(tEnv)} y2={y(tEnv)} className="scw-threshold" />
      <text x={right - 4} y={y(tEnv) - 5} textAnchor="end" className="scw-tick scw-halo-text">室温 {tEnv} °C</text>
      {baseline && <>
        <polyline points={curve(newtonCooling, baseline)} className="scw-line scw-line-base" />
        <polyline points={curve(linearCooling, baseline)} className="scw-line scw-line-base" />
      </>}
      <polyline points={curve(newtonCooling, params)} className="scw-line scw-line-0" />
      <polyline points={curve(linearCooling, params)} className="scw-line scw-line-1" />
      {Number.isFinite(params.forecastAt) && <line x1={x(params.forecastAt)} x2={x(params.forecastAt)} y1={top} y2={bottom} className="scw-guide" />}
      {observations.map((obs) => obs.holdout
        ? <rect key={obs.t} x={x(obs.t) - 5} y={y(obs.h) - 5} width="10" height="10" className="scw-holdout"><title>{obs.t + ' 分钟：' + obs.h + ' °C（留作检验）'}</title></rect>
        : <circle key={obs.t} cx={x(obs.t)} cy={y(obs.h)} r="4.5" className="scw-obs"><title>{obs.t + ' 分钟：' + obs.h + ' °C'}</title></circle>)}
      {hover && <CaseHoverCallout {...hover} left={left} right={right} top={top} bottom={bottom} />}
    </svg>
    <figcaption className="scw-legend">
      <span><i className="scw-obs" aria-hidden="true" />调参记录点</span>
      <span><i className="scw-holdout" aria-hidden="true" />留作检验的记录</span>
      <span><i className="scw-line scw-line-0" aria-hidden="true" />牛顿冷却模型</span>
      <span><i className="scw-line scw-line-1" aria-hidden="true" />线性降温模型</span>
      {baseline && <span><i className="scw-line scw-line-base" aria-hidden="true" />对照参数下的两条曲线</span>}
      <span><i className="scw-comfort-band" aria-hidden="true" />适口饮水区间（45–55 °C）</span>
      <span><i className="scw-threshold" aria-hidden="true" />室温 {tEnv} °C</span>
      <span><i className="scw-guide" aria-hidden="true" />查看时刻</span>
      <span><i className="scw-extrap" aria-hidden="true" />观测范围之外（外推）</span>
    </figcaption>
  </figure>
}

export function CoolingReadings({ caseData, params, baseline }) {
  const current = caseData.compute(params)
  const base = baseline ? caseData.compute(baseline) : null
  const f = current.forecast
  return <>
    <table className="scw-table">
      <caption>测温记录与两个模型的预测（预测减观测，单位：°C）</caption>
      <thead><tr>
        <th>时刻</th><th>观测水温</th><th>牛顿预测</th><th>牛顿：预测减观测</th><th>线性预测</th><th>线性：预测减观测</th>
        {base && <th>对照牛顿</th>}{base && <th>对照线性</th>}<th>用途</th>
      </tr></thead>
      <tbody>
        {current.rows.map((row, index) => <tr key={row.t} className={row.holdout ? 'is-holdout' : ''}>
          <td>{row.t} 分钟</td>
          <td>{fmt(row.h)}</td>
          <td>{fmt(row.newton)}</td>
          <td>{fmt(row.newtonDiff)}</td>
          <td>{fmt(row.linear)}</td>
          <td>{fmt(row.linearDiff)}</td>
          {base && <td>{fmt(base.rows[index].newton)}</td>}
          {base && <td>{fmt(base.rows[index].linear)}</td>}
          <td>{row.holdout ? '留作检验' : '可用于调整参数'}</td>
        </tr>)}
      </tbody>
    </table>
    <p className="scw-reading" role="status">
      经过 {fmt(f.t)} 分钟：牛顿冷却模型 {fmt(f.newton)} °C{f.newtonInComfort ? '（在 45–55 °C 适口区间内）' : ''}，线性降温模型 {fmt(f.linear)} °C{f.linearInComfort ? '（在 45–55 °C 适口区间内）' : ''}
      {base ? '；对照参数下分别为 ' + fmt(base.forecast.newton) + ' °C、' + fmt(base.forecast.linear) + ' °C' : ''}。
      {f.linearBelowEnv && ' 注意：当前线性模型预测已低于室温 ' + current.tEnv + ' °C，与敞口冷却的物理边界矛盾。'}
      {f.extrapolated && <strong className="scw-extrap-note"> 这个时刻在已有测温范围（0–{COOLING_OBSERVED_END} 分钟）之外，属于外推，实际水温会受室温波动与杯盖开合影响。</strong>}
    </p>
    <p className="scw-reading scw-comfort-reading">
      45–55 °C 适饮时间区间：牛顿冷却模型 {formatComfortWindow(current.comfortWindow?.newton)}；线性降温模型 {formatComfortWindow(current.comfortWindow?.linear)}。
      {base && <> 对照参数下：牛顿冷却模型 {formatComfortWindow(base.comfortWindow?.newton)}；线性降温模型 {formatComfortWindow(base.comfortWindow?.linear)}。</>}
    </p>
  </>
}
