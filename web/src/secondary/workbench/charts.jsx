import React from 'react'
import { tideHeight } from './cases.js'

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
