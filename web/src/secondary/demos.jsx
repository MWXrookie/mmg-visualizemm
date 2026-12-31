import React, { useState } from 'react'
import { RatioScaleDemo, SampleBiasDemo, OptimizationTradeoffDemo, PeriodicPhaseDemo } from './demos-v5.jsx'
import { DEMO_KEYS, PERIOD_SAMPLES, PERIOD_STEP_HOURS, PERIOD_FIRST_MARK, observedPeaks, describeSecondMark, TIERED, tieredCost, GROWTH, linearValue, exponentialValue } from './demos.js'

// 中学互动示例组件。每个组件接收 { card, option, value, view, setView }：
// - option：选项按钮当前选中的下标（卡片有 options 时）
// - value：滑块当前值（卡片有 control 时）
// - view / setView：示例自己的附加状态（如周期卡的曲线类型），「恢复初始状态」会把它清回 {}

function Comparison({ result, referenceMax }) {
  const { labels, values, unit, answer, threshold } = result
  const max = Math.max(referenceMax, threshold ?? 0)
  return <div className="secondary-comparison">
    {labels.map((label, index) => (
      <div key={label}>
        <span>{label} <b>{values[index]} {unit}</b></span>
        <div className="secondary-meter" aria-hidden="true">
          <i style={{ width: values[index] / max * 100 + '%' }} />
          {threshold && <em style={{ left: threshold / max * 100 + '%' }} />}
        </div>
      </div>
    ))}
    <p role="status">{answer}</p>
    {threshold && <p className="secondary-legend"><i aria-hidden="true" />虚线：题设界线 {threshold} {unit}</p>}
  </div>
}

function ComparisonDemo({ card, option }) {
  const result = card.results?.[option]
  if (!result) return null
  const referenceMax = Math.max(1, ...card.results.filter((item) => item.unit === result.unit).flatMap((item) => item.values))
  return <Comparison result={result} referenceMax={referenceMax} />
}

function PurchaseGraph({ quantity }) {
  const x = (amount) => 42 + amount * 5.5
  const y = (price) => 182 - price * 0.57
  const quotes = [4 * quantity, 3 * quantity + 30]
  return <>
    <svg viewBox="0 0 360 222" className="demo-svg" role="img"
      aria-label={'采购 ' + quantity + ' 斤，甲 ' + quotes[0] + ' 元，乙 ' + quotes[1] + ' 元'}>
      <path d="M 42 32 V 182 H 332" className="kc-plot-axis" />
      <text x="43" y="22" className="kc-plot-label">总价 / 元</text>
      <text x="332" y="216" textAnchor="end" className="kc-plot-label">采购量 / 斤</text>
      {[0, 10, 20, 30, 40, 50].map((amount) => <text key={amount} x={x(amount)} y="200" textAnchor="middle" className="kc-plot-label">{amount}</text>)}
      {[0, 100, 200].map((price) => <text key={price} x="35" y={y(price) + 4} textAnchor="end" className="kc-plot-label">{price}</text>)}
      <line x1={x(0)} y1={y(0)} x2={x(50)} y2={y(200)} className="kc-plot-goal" />
      <line x1={x(0)} y1={y(30)} x2={x(50)} y2={y(180)} className="kc-plot-series" />
      <line x1={x(quantity)} y1="42" x2={x(quantity)} y2="182" className="kc-plot-guide" />
      <circle cx={x(quantity)} cy={y(quotes[0])} r="5" className="kc-plot-point" />
      <rect x={x(quantity) - 4} y={y(quotes[1]) - 4} width="8" height="8" className="kc-plot-hollow" />
      <text x="323" y={y(200) - 5} className="kc-plot-label">甲</text>
      <text x="323" y={y(180) + 8} className="kc-plot-label">乙</text>
    </svg>
    <p className="demo-note" role="status">买 {quantity} 斤，甲 {quotes[0]} 元，乙 {quotes[1]} 元。{quotes[0] === quotes[1] ? '两家总价相同。' : quotes[0] < quotes[1] ? '甲总价更低。' : '乙总价更低。'}</p>
    <ul className="secondary-legend secondary-line-legend" aria-label="线型图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：甲的总价（圆点标记）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：乙的总价（方块标记）</li>
    </ul>
  </>
}

function BudgetComparison({ budget }) {
  const plans = [
    { name: '甲', quantity: 26, price: 95 },
    { name: '乙', quantity: 30, price: 110 },
    { name: '丙', quantity: 36, price: 135 },
  ]
  return <div className="secondary-comparison">
    {plans.map(({ name, quantity, price }) => {
      const conditions = [quantity >= 30, price <= budget]
      return <div key={name}>
        <span>{name} · {quantity} 份 · {price} 元 <b>{conditions.every(Boolean) ? '可行' : !conditions[0] ? '数量不足' : '超预算'}</b></span>
        <div className="secondary-meter" aria-hidden="true"><i style={{ width: price / 160 * 100 + '%' }} /><em style={{ left: budget / 160 * 100 + '%' }} /></div>
      </div>
    })}
    <p className="demo-note" role="status">预算 {budget} 元。数量至少为 30 的方案才可行。</p>
    <p className="secondary-legend"><i aria-hidden="true" />虚线：当前预算上限 {budget} 元</p>
  </div>
}

function PeriodGraph({ interval, regular, onRegularChange }) {
  const heights = regular ? PERIOD_SAMPLES.regular : PERIOD_SAMPLES.irregular
  const peaks = observedPeaks(heights)
  const peakText = '峰值在第 ' + peaks.join('、').replace(/、(\d+)$/, ' 和第 $1') + ' 小时'
  const x = (hour) => 36 + hour * 18
  const y = (height) => 164 - (height - 1) * 73
  const secondMark = PERIOD_FIRST_MARK + interval
  return <>
    <div className="demo-controls" role="group" aria-label="选择变化规律">
      <button type="button" className={'btn btn-sm ' + (regular ? 'btn-primary' : 'btn-ghost')}
        aria-pressed={regular} onClick={() => onRegularChange(true)}>规则重复</button>
      <button type="button" className={'btn btn-sm ' + (!regular ? 'btn-primary' : 'btn-ghost')}
        aria-pressed={!regular} onClick={() => onRegularChange(false)}>不等间隔起伏</button>
    </div>
    <svg viewBox="0 0 360 208" className="demo-svg" role="img"
      aria-label={'模拟水位折线，' + peakText + '。标线相隔 ' + interval + ' 小时。'}>
      <path d="M 36 24 V 164 H 330" className="kc-plot-axis" />
      <text x="36" y="17" className="kc-plot-label">水位 / 米</text>
      <text x="330" y="202" textAnchor="end" className="kc-plot-label">时间 / 小时</text>
      {[1, 2, 3].map((height) => <text key={height} x="30" y={y(height) + 4} textAnchor="end" className="kc-plot-label">{height}</text>)}
      <polyline points={heights.map((height, index) => x(index * PERIOD_STEP_HOURS) + ',' + y(height)).join(' ')} className="kc-plot-goal" />
      {heights.map((height, index) => <g key={index}>
        <circle cx={x(index * PERIOD_STEP_HOURS)} cy={y(height)} r="4" className="kc-plot-point" />
        <text x={x(index * PERIOD_STEP_HOURS)} y="185" textAnchor="middle" className="kc-plot-label">{index * PERIOD_STEP_HOURS}</text>
      </g>)}
      {[PERIOD_FIRST_MARK, secondMark].map((time) => <line key={time} x1={x(time)} x2={x(time)} y1="24" y2="164" className="kc-plot-guide" />)}
    </svg>
    <p className="demo-note" role="status">标线相隔 {interval} 小时。{regular
      ? interval === 8 ? '两条标线对齐相邻的两个观测峰。' : '第二条标线尚未对齐下一个观测峰。'
      : describeSecondMark(heights, secondMark)}</p>
  </>
}

function PeriodDemo({ value, view, setView }) {
  const regular = view.regular ?? true
  return <PeriodGraph interval={value} regular={regular} onRegularChange={(next) => setView({ ...view, regular: next })} />
}


const fmtNum = (value) => String(Math.round(value * 100) / 100)

function TieredPricingDemo({ value }) {
  const cost = tieredCost(value)
  const x = (usage) => 40 + usage * 7.2
  const y = (price) => 176 - price * 1.15
  const points = [0, TIERED.breakPoint, 40].map((usage) => x(usage) + ',' + y(tieredCost(usage).total)).join(' ')
  return <>
    <svg viewBox="0 0 360 210" className="demo-svg" role="img"
      aria-label={'用水量 ' + value + ' 吨，总价 ' + fmtNum(cost.total) + ' 元。转折点在 20 吨。'}>
      <path d="M 40 20 V 176 H 340" className="kc-plot-axis" />
      <text x="40" y="14" className="kc-plot-label">总价 / 元</text>
      <text x="340" y="204" textAnchor="end" className="kc-plot-label">用水量 / 吨</text>
      {[0, 10, 20, 30, 40].map((usage) => <text key={usage} x={x(usage)} y="194" textAnchor="middle" className="kc-plot-label">{usage}</text>)}
      {[0, 50, 100, 150].map((price) => <text key={price} x="34" y={y(price) + 4} textAnchor="end" className="kc-plot-label">{price}</text>)}
      <line x1={x(TIERED.breakPoint)} x2={x(TIERED.breakPoint)} y1="24" y2="176" className="kc-plot-guide" />
      <text x={x(TIERED.breakPoint) + 4} y="34" className="kc-plot-label">转折点 20 吨</text>
      <polyline points={points} className="kc-plot-goal" />
      <circle cx={x(value)} cy={y(cost.total)} r="5" className="kc-plot-point" />
    </svg>
    <p className="demo-note" role="status">用水 {value} 吨：前 {fmtNum(cost.first)} 吨 × {TIERED.firstPrice} 元 = {fmtNum(cost.firstCost)} 元{cost.later > 0 ? '，超出的 ' + fmtNum(cost.later) + ' 吨 × ' + TIERED.laterPrice + ' 元 = ' + fmtNum(cost.laterCost) + ' 元' : ''}，总价 {fmtNum(cost.total)} 元。</p>
  </>
}

function GrowthCompareDemo({ value }) {
  const x = (month) => 40 + month * 12
  const y = (amount) => 180 - amount * 0.05
  const months = Array.from({ length: 25 }, (_, i) => i)
  const line = (fn) => months.map((m) => x(m) + ',' + y(fn(m))).join(' ')
  const linear = linearValue(value)
  const exponential = exponentialValue(value)
  return <>
    <svg viewBox="0 0 360 214" className="demo-svg" role="img"
      aria-label={'第 ' + value + ' 个月，线性增长 ' + fmtNum(linear) + '，指数增长 ' + fmtNum(exponential) + '。'}>
      <path d="M 40 20 V 180 H 340" className="kc-plot-axis" />
      <text x="40" y="14" className="kc-plot-label">数量</text>
      <text x="340" y="208" textAnchor="end" className="kc-plot-label">时间 / 月</text>
      {[0, 6, 12, 18, 24].map((m) => <text key={m} x={x(m)} y="198" textAnchor="middle" className="kc-plot-label">{m}</text>)}
      {[0, 1000, 2000, 3000].map((v) => <text key={v} x="34" y={y(v) + 4} textAnchor="end" className="kc-plot-label">{v}</text>)}
      <polyline points={line(linearValue)} className="kc-plot-goal" />
      <polyline points={line(exponentialValue)} className="kc-plot-series" />
      <line x1={x(value)} x2={x(value)} y1="20" y2="180" className="kc-plot-guide" />
      <circle cx={x(value)} cy={y(linear)} r="5" className="kc-plot-point" />
      <rect x={x(value) - 4} y={y(exponential) - 4} width="8" height="8" className="kc-plot-hollow" />
    </svg>
    <ul className="secondary-legend secondary-line-legend" aria-label="线型图例">
      <li><i className="secondary-line-solid" aria-hidden="true" />实线：方案甲，线性增长（圆点）</li>
      <li><i className="secondary-line-dashed" aria-hidden="true" />虚线：方案乙，指数增长（方块）</li>
    </ul>
    <p className="demo-note" role="status">第 {value} 个月：方案甲 {fmtNum(linear)}，方案乙 {fmtNum(exponential)}，方案乙减方案甲为 {fmtNum(exponential - linear)}。</p>
  </>
}

// 互动示例登记表：键必须与 demos.js 的 DEMO_KEYS 一致。
export const DEMO_COMPONENTS = {
  comparison: ComparisonDemo,
  'purchase-graph': ({ value }) => <PurchaseGraph quantity={value} />,
  'budget-constraints': ({ value }) => <BudgetComparison budget={value} />,
  'tide-cycle': PeriodDemo,
  'tiered-pricing': TieredPricingDemo,
  'growth-compare': GrowthCompareDemo,
  'ratio-scale': RatioScaleDemo,
  'sample-bias': SampleBiasDemo,
  'optimization-tradeoff': OptimizationTradeoffDemo,
  'periodic-phase': PeriodicPhaseDemo,
}


// v5 新卡的局部样式。颜色只用主题变量，随深浅色主题切换。
const V5_STYLE = `
.secondary-v5-svg .secondary-v5-gridline { stroke: var(--border-strong); stroke-width: 1; fill: none; }
.secondary-v5-svg .secondary-v5-small { fill: var(--muted); font-size: 11.5px; }
.secondary-v5-scaled { stroke: var(--primary-strong); stroke-width: 2.5; fill-opacity: 1; }
.secondary-v5-original { fill: color-mix(in srgb, var(--signal) 14%, transparent); stroke: var(--signal); stroke-width: 2; stroke-dasharray: 6 4; }
.secondary-v5-door { stroke: var(--surface); stroke-width: 4; }
.secondary-v5-bar-length { fill: var(--primary-strong); }
.secondary-v5-bar-area { fill: var(--signal); }
.secondary-v5-swatch { border-top: 2.5px solid var(--primary-strong) !important; }
.secondary-v5-walk { fill: color-mix(in srgb, var(--primary) 22%, var(--surface)); stroke: var(--primary); stroke-width: 1; }
.secondary-v5-walk-dot { fill: var(--primary-strong); }
.secondary-v5-other { fill: var(--surface-2); stroke: var(--border-strong); stroke-width: 1; }
.secondary-v5-picked { fill: none; stroke: var(--signal); stroke-width: 2.5; }
.secondary-v5-key { width: 14px !important; height: 14px !important; border-radius: 4px; border: 1px solid var(--border-strong); }
.secondary-v5-key-walk { background: color-mix(in srgb, var(--primary) 35%, var(--surface)); }
.secondary-v5-key-other { background: var(--surface-2); }
.secondary-v5-key-picked { background: transparent; border: 2.5px solid var(--signal) !important; }
.secondary-v5-key-feasible { background: color-mix(in srgb, var(--primary) 18%, var(--surface)); }
.secondary-v5-key-objective { border-top: 2.5px solid var(--signal) !important; height: 0 !important; border-radius: 0; width: 26px !important; }
.secondary-v5-key-overlay { border-top: 2.5px dotted var(--fg) !important; height: 0 !important; border-radius: 0; width: 26px !important; }
.secondary-v5-feasible { fill: color-mix(in srgb, var(--primary) 14%, var(--surface)); stroke: none; }
.secondary-v5-hatch { stroke: color-mix(in srgb, var(--primary) 35%, transparent); stroke-width: 1.2; }
.secondary-v5-constraint-a { stroke: var(--muted); stroke-width: 1.6; }
.secondary-v5-constraint-b { stroke: var(--muted); stroke-width: 1.6; stroke-dasharray: 6 4; }
.secondary-v5-pareto { fill: none; stroke: var(--primary-strong); stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; }
.secondary-v5-objective { stroke: var(--signal); stroke-width: 2.5; }
.secondary-v5-best { fill: var(--signal); stroke: var(--surface); stroke-width: 2; }
.secondary-v5-infeasible { stroke: var(--err); stroke-width: 2.5; fill: none; }
.secondary-v5-overlay { fill: none; stroke: var(--fg); stroke-width: 2; stroke-dasharray: 2 4; }
.secondary-v5-key-refpeak { border-left: 2px dashed var(--muted) !important; border-top: 0 !important; width: 0 !important; border-radius: 0; }
.secondary-v5-key-curpeak { border-left: 2px dashed var(--signal) !important; border-top: 0 !important; width: 0 !important; border-radius: 0; }
.secondary-v5-peak-guide { stroke: var(--signal); stroke-width: 1.6; stroke-dasharray: 4 4; }
.secondary-v5-table-wrap { margin-top: 10px; overflow-x: auto; }
.secondary-v5-table { width: 100%; border-collapse: collapse; font-size: 13px; color: var(--fg); font-variant-numeric: tabular-nums; }
.secondary-v5-table caption { text-align: left; color: var(--muted); font-size: 12.5px; margin-bottom: 4px; }
.secondary-v5-table th, .secondary-v5-table td { border-bottom: 1px solid var(--border); padding: 5px 8px; text-align: left; font-weight: 500; }
.secondary-v5-table thead th { color: var(--muted); font-weight: 600; }
.secondary-v5-controls b { min-width: 44px; }
`

export function CardExample({ card }) {
  const [option, setOption] = useState(0)
  const [value, setValue] = useState(card.control?.initial)
  const [view, setView] = useState({})
  const { control } = card
  const Demo = DEMO_COMPONENTS[card.demo]
  const changed = option !== 0 || (control && value !== control.initial) || Object.keys(view).length > 0
  function resetExample() {
    setOption(0)
    setValue(control?.initial)
    setView({})
  }
  return <div className="demo secondary-demo" data-demo={card.demo}>
    {V5_STYLE && card.demo && ['ratio-scale', 'sample-bias', 'optimization-tradeoff', 'periodic-phase'].includes(card.demo) && <style>{V5_STYLE}</style>}
    {card.options && <div className="demo-controls" role="group" aria-label={card.activity}>
      {card.options.map((label, index) => (
        <button key={label} type="button" aria-pressed={option === index}
          className={'btn btn-sm ' + (option === index ? 'btn-primary' : 'btn-ghost')} onClick={() => setOption(index)}>{label}</button>
      ))}
    </div>}
    {control && <div className="demo-controls">
      <label>{control.label} <input type="range" min={control.min} max={control.max} step={control.step ?? 1} value={value} aria-valuetext={value + ' ' + control.unit} onChange={(event) => setValue(+event.target.value)} /><b>{value} {control.unit}</b></label>
    </div>}
    {Demo ? <Demo card={card} option={option} value={value} view={view} setView={setView} />
      : <p className="demo-note">这张卡片的互动示例暂不可用。</p>}
    <div className="secondary-demo-footer">
      <button type="button" className="btn btn-ghost btn-sm secondary-reset" onClick={resetExample} disabled={!changed}>恢复初始状态</button>
    </div>
  </div>
}

// 开发期自检：登记表与组件表不一致时在控制台提示。
if (import.meta.env?.DEV) {
  const missing = DEMO_KEYS.filter((key) => !DEMO_COMPONENTS[key])
  const extra = Object.keys(DEMO_COMPONENTS).filter((key) => !DEMO_KEYS.includes(key))
  if (missing.length || extra.length) console.warn('[secondary] 互动示例登记不一致', { missing, extra })
}
