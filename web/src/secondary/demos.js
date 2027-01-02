// 中学互动示例登记表（纯数据，可供单元测试检查）。
// 每个键对应 demos.jsx 里的一个互动组件；卡片通过 catalog.js 的 demo 字段引用这里的键。
// 新增互动示例：先在这里登记键，再到 demos.jsx 的 DEMO_COMPONENTS 里挂上组件。
export const DEMO_KEYS = [
  'comparison',
  'purchase-graph',
  'budget-constraints',
  'tide-cycle',
  'tiered-pricing',
  'growth-compare',
  'ratio-scale',
  'sample-bias',
  'optimization-tradeoff',
  'periodic-phase',
  'quadratic-domain-extremum',
  'linear-trend-and-residual',
  'conditional-probability-base-rate',
  'central-tendency-outliers',
  'frequency-probability-estimate',
  'extrapolation-boundary',
  'range-and-spread',
  'unit-dimensional-check',
  'ordered-enumeration',
  'expected-value-vs-risk',
  'correlation-not-causation',
  'discrete-vs-continuous-rounding',
]

// 周期卡的教学样本：每隔 2 小时一个观测点。
export const PERIOD_SAMPLES = {
  regular: [1.6, 2.2, 2.7, 2.2, 1.6, 2.2, 2.7, 2.2, 1.6],
  irregular: [1.6, 2.2, 2.7, 2.2, 2.6, 2.0, 2.3, 2.7, 1.6],
}
export const PERIOD_STEP_HOURS = 2
export const PERIOD_FIRST_MARK = 4

// 观测峰：比前后两个观测点都高的点（端点不算）。
export function observedPeaks(heights, step = PERIOD_STEP_HOURS) {
  const peaks = []
  for (let i = 1; i < heights.length - 1; i++) {
    if (heights[i] > heights[i - 1] && heights[i] > heights[i + 1]) peaks.push(i * step)
  }
  return peaks
}

// 不等间隔模式下只描述第二条标线落在哪里，不替学生判断这段数据有没有固定周期。
export function describeSecondMark(heights, secondMark, step = PERIOD_STEP_HOURS) {
  const peaks = observedPeaks(heights, step)
  if (peaks.includes(secondMark)) return '第二条标线落在第 ' + secondMark + ' 小时的观测峰上。'
  const index = secondMark / step
  if (Number.isInteger(index) && index >= 0 && index < heights.length) {
    return '第二条标线落在第 ' + secondMark + ' 小时的观测点上，这里不是观测峰。'
  }
  const before = Math.floor(index) * step
  const after = before + step
  return '第二条标线落在第 ' + secondMark + ' 小时，位于第 ' + before + ' 小时和第 ' + after + ' 小时的两个观测点之间。'
}

// 分段计费卡：20 吨以内每吨 3 元，超出部分每吨 4.5 元。
export const TIERED = { breakPoint: 20, firstPrice: 3, laterPrice: 4.5 }
export function tieredCost(usage, tier = TIERED) {
  const first = Math.min(usage, tier.breakPoint)
  const later = Math.max(usage - tier.breakPoint, 0)
  return { first, later, firstCost: first * tier.firstPrice, laterCost: later * tier.laterPrice, total: first * tier.firstPrice + later * tier.laterPrice }
}

// 线性增长与指数增长卡：都从 100 开始，线性每月加 25，指数每月乘 1.15。
export const GROWTH = { start: 100, linearStep: 25, ratio: 1.15 }
export function linearValue(month, g = GROWTH) { return g.start + g.linearStep * month }
export function exponentialValue(month, g = GROWTH) { return g.start * g.ratio ** month }

// v5 新增 4 张卡片的数据与计算，集中放在 demos-v5.js。
export * from './demos-v5.js'
// 扩展 6 张专属交互概念图的纯数据与计算，集中放在 demos-extended.js。
export * from './demos-extended.js'
// 扩展后 6 张专属交互概念图（实现 12/12 扩展卡全专属交互化）。
export * from './demos-extended-junior2.js'
export * from './demos-extended-senior2.js'
