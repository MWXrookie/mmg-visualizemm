import React, { useState } from 'react'

// 建模前只展示案例给出的原始观测，不展示模型预测，也不替学生判断规律。
export default function CaseObservations({ caseData, initialOpen = true }) {
  const [open, setOpen] = useState(initialOpen)
  const observations = caseData.observations || []
  if (!observations.length) return null

  const width = 760, height = 250
  const left = 52, right = 738, top = 30, bottom = 208
  const minT = Math.min(...observations.map((o) => o.t))
  const maxT = Math.max(...observations.map((o) => o.t))
  const heights = observations.map((o) => o.h)
  const low = Math.floor(Math.min(...heights) * 2) / 2
  const high = Math.max(low + 0.5, Math.ceil(Math.max(...heights) * 2) / 2)
  const x = (t) => left + 12 + ((t - minT) / Math.max(1, maxT - minT)) * (right - left - 24)
  const y = (h) => bottom - 10 - ((h - low) / (high - low)) * (bottom - top - 20)
  const ticks = []
  for (let h = low; h <= high + 1e-9; h += 0.5) ticks.push(h)

  return <details className="scw-observations" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>案例原始观测数据（{observations.length} 个观测点）</summary>
    {open && <div>
      <p className="scw-source">{caseData.source} 时刻从当天 0 时开始计算。</p>
      <figure className="scw-chart">
        <svg viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label={'原始潮高观测散点图。' + observations.map((o) => o.t + ' 时 ' + o.h + ' 米').join('，')}>
          <text x={left} y={15} className="scw-axis-label">潮高 / 米</text>
          {ticks.map((h) => <g key={h}>
            <line x1={left} x2={right} y1={y(h)} y2={y(h)} className="scw-grid" />
            <text x={left - 8} y={y(h) + 4} textAnchor="end" className="scw-tick">{h}</text>
          </g>)}
          <line x1={left} x2={left} y1={top} y2={bottom} className="scw-axis" />
          <line x1={left} x2={right} y1={bottom} y2={bottom} className="scw-axis" />
          {observations.filter((o, i) => i % 2 === 0 || i === observations.length - 1).map((o) =>
            <text key={o.t} x={x(o.t)} y={bottom + 18} textAnchor="middle" className="scw-tick">{o.t}</text>)}
          <text x={(left + right) / 2} y={height - 5} textAnchor="middle" className="scw-axis-label">时刻 / 时</text>
          {observations.map((o) => o.holdout
            ? <rect key={o.t} x={x(o.t) - 5} y={y(o.h) - 5} width="10" height="10" className="scw-holdout"><title>{o.t + ' 时：' + o.h + ' 米（留作检验）'}</title></rect>
            : <circle key={o.t} cx={x(o.t)} cy={y(o.h)} r="4.5" className="scw-obs"><title>{o.t + ' 时：' + o.h + ' 米'}</title></circle>)}
        </svg>
        <figcaption className="scw-legend">
          <span><i className="scw-obs" aria-hidden="true" />可用于调整参数的观测</span>
          <span><i className="scw-holdout" aria-hidden="true" />留作检验的观测</span>
        </figcaption>
      </figure>
      <table className="scw-original-data">
        <caption>原始观测值：时刻（时）与潮高（米）。标有「检验」的数据留到最后检验模型。</caption>
        <tbody>
          {Array.from({ length: Math.ceil(observations.length / 7) }, (_, i) => observations.slice(i * 7, i * 7 + 7)).map((group, index) => <React.Fragment key={index}>
            <tr>
              <th scope="row">时刻（时）</th>
              {Array.from({ length: 7 }, (_, i) => <td key={i}>{group[i] ? group[i].t : ''}</td>)}
            </tr>
            <tr className="scw-original-end">
              <th scope="row">潮高（米）</th>
              {Array.from({ length: 7 }, (_, i) => {
                const o = group[i]
                return <td key={i}>{o ? <>{o.h.toFixed(2)}{o.holdout && <small>检验</small>}</> : ''}</td>
              })}
            </tr>
          </React.Fragment>)}
        </tbody>
      </table>
    </div>}
  </details>
}
