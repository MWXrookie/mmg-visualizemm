import React, { useState } from 'react'

const TIDE_VIEW = {
  title: '案例原始观测数据',
  xLabel: '时刻 / 时', yLabel: '潮高 / 米', xUnit: ' 时', yUnit: ' 米',
  xName: '时刻', yName: '潮高',
  note: '时刻从当天 0 时开始计算。',
  caption: '原始观测值：时刻（时）与潮高（米）。标有「检验」的数据留到最后检验模型。',
  holdoutLabel: '留作检验的观测', fitLabel: '可用于调整参数的观测', holdoutTag: '检验',
  ariaPrefix: '原始潮高观测散点图。',
}

function fmtTick(value) {
  return String(Math.round(value * 100) / 100)
}

// 建模前只展示案例给出的原始观测，不展示模型预测，也不替学生判断规律。
export default function CaseObservations({ caseData, initialOpen = true }) {
  const [open, setOpen] = useState(initialOpen)
  const observations = caseData.observations || []
  if (!observations.length) return null
  const view = { ...TIDE_VIEW, ...(caseData.observationView || {}) }
  const isTide = !caseData.observationView

  const width = 760, height = 250
  const left = 52, right = 738, top = 30, bottom = 208
  const minT = Math.min(...observations.map((o) => o.t))
  const maxT = Math.max(...observations.map((o) => o.t))
  const heights = observations.map((o) => o.h)
  const span = Math.max(...heights) - Math.min(...heights)
  const stepY = isTide ? 0.5 : span > 2000 ? 500 : span > 800 ? 200 : span > 300 ? 100 : span > 60 ? 20 : span > 20 ? 5 : 2
  const low = isTide ? Math.floor(Math.min(...heights) * 2) / 2 : Math.max(0, Math.floor(Math.min(...heights) / stepY) * stepY - (Math.min(...heights) > stepY * 2 ? stepY : 0))
  const high = Math.max(low + stepY, Math.ceil(Math.max(...heights) / stepY) * stepY)
  const x = (t) => left + 12 + ((t - minT) / Math.max(1, maxT - minT)) * (right - left - 24)
  const y = (h) => bottom - 10 - ((h - low) / (high - low)) * (bottom - top - 20)
  const ticks = []
  for (let h = low; h <= high + 1e-9; h += stepY) ticks.push(Math.round(h * 1000) / 1000)
  const xTicks = isTide
    ? observations.filter((o, i) => i % 2 === 0 || i === observations.length - 1).map((o) => o.t)
    : observations.map((o) => o.t)
  const perRow = isTide ? 7 : Math.min(observations.length, 8)
  const summary = isTide
    ? '案例原始观测数据（' + observations.length + ' 个观测点）'
    : view.title + '（' + observations.length + ' 条记录）'
  const hasWait = observations.some((o) => Number.isFinite(o.wait))
  const pointText = (o) => fmtTick(o.t) + view.xUnit + '：' + o.h + view.yUnit + (Number.isFinite(o.wait) ? '（候车 ' + fmtTick(o.wait) + ' 分钟）' : '')

  return <details className="scw-observations" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{summary}</summary>
    {open && <div>
      <p className="scw-source">{caseData.source} {view.note}</p>
      <figure className="scw-chart">
        <svg viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={(isTide ? view.ariaPrefix : '原始' + view.yName + '记录散点图。') + observations.map((o) => fmtTick(o.t) + view.xUnit + ' ' + o.h + view.yUnit).join('，')}>
          <text x={left} y={15} className="scw-axis-label">{view.yLabel}</text>
          {ticks.map((h) => <g key={h}>
            <line x1={left} x2={right} y1={y(h)} y2={y(h)} className="scw-grid" />
            <text x={left - 8} y={y(h) + 4} textAnchor="end" className="scw-tick">{fmtTick(h)}</text>
          </g>)}
          <line x1={left} x2={left} y1={top} y2={bottom} className="scw-axis" />
          <line x1={left} x2={right} y1={bottom} y2={bottom} className="scw-axis" />
          {xTicks.map((t) =>
            <text key={t} x={x(t)} y={bottom + 18} textAnchor="middle" className="scw-tick">{fmtTick(t)}</text>)}
          <text x={(left + right) / 2} y={height - 5} textAnchor="middle" className="scw-axis-label">{view.xLabel}</text>
          {observations.map((o) => o.holdout
            ? <rect key={o.t} x={x(o.t) - 5} y={y(o.h) - 5} width="10" height="10" className="scw-holdout"><title>{pointText(o) + '（' + view.holdoutLabel + '）'}</title></rect>
            : <circle key={o.t} cx={x(o.t)} cy={y(o.h)} r="4.5" className="scw-obs"><title>{pointText(o)}</title></circle>)}
        </svg>
        <figcaption className="scw-legend">
          <span><i className="scw-obs" aria-hidden="true" />{view.fitLabel}</span>
          <span><i className="scw-holdout" aria-hidden="true" />{view.holdoutLabel}</span>
        </figcaption>
      </figure>
      <table className="scw-original-data">
        <caption>{view.caption}</caption>
        <tbody>
          {Array.from({ length: Math.ceil(observations.length / perRow) }, (_, i) => observations.slice(i * perRow, i * perRow + perRow)).map((group, index) => <React.Fragment key={index}>
            <tr>
              <th scope="row">{view.xName}（{view.xUnit.trim()}）</th>
              {Array.from({ length: perRow }, (_, i) => <td key={i}>{group[i] ? group[i].t : ''}</td>)}
            </tr>
            {hasWait && <tr>
              <th scope="row">当天候车（分钟）</th>
              {Array.from({ length: perRow }, (_, i) => <td key={i}>{group[i] && Number.isFinite(group[i].wait) ? fmtTick(group[i].wait) : ''}</td>)}
            </tr>}
            <tr className="scw-original-end">
              <th scope="row">{view.yName}（{view.yUnit.trim()}）</th>
              {Array.from({ length: perRow }, (_, i) => {
                const o = group[i]
                return <td key={i}>{o ? <>{isTide ? o.h.toFixed(2) : fmtTick(o.h)}{o.holdout && <small>{view.holdoutTag}</small>}</> : ''}</td>
              })}
            </tr>
          </React.Fragment>)}
        </tbody>
      </table>
    </div>}
  </details>
}
