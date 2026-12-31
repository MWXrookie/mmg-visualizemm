import React from 'react'
import { tideHeight, tieredWaterBill, linearGrowth, exponentialGrowth, WATER_TIERS, GROWTH_OBSERVED_END } from './cases.js'

const fmt = (value) => (Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '—')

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
  return <figure className="scw-chart">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img"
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
      <line x1={left} x2={right} y1={y(params.budget)} y2={y(params.budget)} className="scw-threshold" />
      <text x={right - 4} y={y(params.budget) - 6} textAnchor="end" className="scw-tick">预算 {fmt(params.budget)} 元</text>
      {series.map((s) => <polyline key={s.id} points={s.points} className={s.className} />)}
      {base && <line x1={x(baseline.quantity)} x2={x(baseline.quantity)} y1={top} y2={bottom} className="scw-baseline-guide" />}
      <line x1={x(params.quantity)} x2={x(params.quantity)} y1={top} y2={bottom} className="scw-guide" />
      {current.plans.map((plan, index) => <circle key={plan.id} cx={x(params.quantity)} cy={y(plan.cost)} r="5" className={'scw-dot scw-dot-' + index} />)}
    </svg>
    <figcaption className="scw-legend">
      {series.map((s) => <span key={s.id}><i className={s.className} aria-hidden="true" />{s.name}</span>)}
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
  const ticks = []
  for (let v = minH === 0.5 ? 1 : minH; v <= maxH + 1e-9; v += 0.5) ticks.push(v)
  const curve = (p) => {
    const pts = []
    for (let t = 0; t <= 24; t += 0.25) {
      const h = tideHeight(p, t)
      if (h !== null) pts.push(x(t) + ',' + y(h))
    }
    return pts.join(' ')
  }
  return <figure className="scw-chart">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img"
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
      <text x={right - 4} y={y(params.threshold) + 16} textAnchor="end" className="scw-tick">活动条件 {fmt(params.threshold)} 米</text>
      {baseline && <polyline points={curve(baseline)} className="scw-line scw-line-base" />}
      <polyline points={curve(params)} className="scw-line scw-line-0" />
      {caseData.observations.map((obs) => obs.holdout
        ? <rect key={obs.t} x={x(obs.t) - 5} y={y(obs.h) - 5} width="10" height="10" className="scw-holdout" />
        : <circle key={obs.t} cx={x(obs.t)} cy={y(obs.h)} r="4.5" className="scw-obs" />)}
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
  const ticks = []
  for (let v = 0; v <= yMax + 1e-9; v += 30) ticks.push(v)
  const savedUsage = current.savedUsage
  return <figure className="scw-chart scw-chart-water">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img"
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
      {[18, 30].map((q) => <g key={q}>
        <line x1={x(q)} x2={x(q)} y1={top} y2={bottom} className="scw-turn" />
        <rect x={x(q) - 5} y={y(tieredWaterBill(q).total) - 5} width="10" height="10" className="scw-turn-point" transform={'rotate(45 ' + x(q) + ' ' + y(tieredWaterBill(q).total) + ')'} />
        <text x={x(q) + 6} y={top + 14} className="scw-tick">转折点 {q} 吨</text>
      </g>)}
      <line x1={left} x2={right} y1={y(params.budget)} y2={y(params.budget)} className="scw-threshold" />
      <text x={right - 4} y={y(params.budget) - 6} textAnchor="end" className="scw-tick">参考月水费 {fmt(params.budget)} 元</text>
      <polyline points={points.join(' ')} className="scw-line scw-line-0" />
      {base && <line x1={x(baseline.usage)} x2={x(baseline.usage)} y1={top} y2={bottom} className="scw-baseline-guide" />}
      {savedUsage !== params.usage && <>
        <line x1={x(savedUsage)} x2={x(savedUsage)} y1={top} y2={bottom} className="scw-saved-guide" />
        {current.saved && <circle cx={x(savedUsage)} cy={y(current.saved.total)} r="5" className="scw-saved-dot" />}
      </>}
      <line x1={x(params.usage)} x2={x(params.usage)} y1={top} y2={bottom} className="scw-guide" />
      {current.current && <circle cx={x(params.usage)} cy={y(current.current.total)} r="5.5" className="scw-dot scw-dot-0" />}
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
  const ticks = []
  for (let v = 0; v <= yMax + 1e-9; v += stepY) ticks.push(v)
  const curve = (fn, p) => {
    const pts = []
    for (let t = 0; t <= tMax; t += 0.25) {
      const v = fn(p, t)
      if (v !== null && v >= 0) pts.push(x(t) + ',' + y(v))
    }
    return pts.join(' ')
  }
  const result = caseData.compute(params)
  return <figure className="scw-chart scw-chart-growth">
    <svg viewBox={'0 0 ' + width + ' ' + height} role="img"
      aria-label={'累计阅读量记录点与线性、指数模型曲线。参数 y₀ ' + fmt(params.y0) + ' 次，k ' + fmt(params.k) + ' 次/小时，r ' + fmt(params.r) + '%。查看时刻 ' + fmt(params.forecastAt) + ' 小时' + (result.forecast.extrapolated ? '，位于观测范围之外，属于外推。' : '。')}>
      <rect x={x(GROWTH_OBSERVED_END)} y={top} width={Math.max(0, right - x(GROWTH_OBSERVED_END))} height={bottom - top} className="scw-extrap" />
      <text x={x(GROWTH_OBSERVED_END) + 6} y={top + 14} className="scw-tick">观测范围之外（外推）</text>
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
