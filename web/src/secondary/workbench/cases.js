// 中学课堂案例登记表（纯数据 + 确定性计算，可供单元测试检查）。
// 案例与环节沿用《中学建模工作台首版设计》：初中采购情境、高中潮汐案例；五个环节为
// 实际问题 → 抽象成数学问题 → 建立模型 → 模型求解 → 回到实际。
// 所有数据都是教学模拟数据，不是实测记录。

export const CASE_STEPS = [
  { id: 'problem', title: '实际问题', hint: '要回答谁的什么问题，最后要交付什么？' },
  { id: 'abstract', title: '抽象成数学问题', hint: '选哪些量、单位和数据，保留哪些因素，提出什么简化假设？' },
  { id: 'model', title: '建立模型', hint: '用什么数学关系，为什么适用，参数或规则怎样确定？' },
  { id: 'solve', title: '模型求解', hint: '在什么条件下计算，怎样读图或解释一个中间量？' },
  { id: 'review', title: '回到实际', hint: '拿什么检验结果，修改什么，最后怎样回答原问题？' },
]

const round2 = (value) => Math.round(value * 100) / 100

// ---------- 初中：班级秋游水果采购 ----------
const PURCHASE_PLANS = [
  { id: 'a', name: '甲超市', rule: '每斤 4 元，不收配送费', cost: (q) => 4 * q },
  { id: 'b', name: '乙果园', rule: '每斤 3 元，另收 30 元配送费', cost: (q) => 3 * q + 30 },
  {
    id: 'c', name: '丙批发', rule: '前 20 斤每斤 3.6 元，超过 20 斤的部分每斤 2 元',
    cost: (q) => 3.6 * Math.min(q, 20) + 2 * Math.max(q - 20, 0),
  },
]

function purchaseCompute(params) {
  const q = params.quantity
  return {
    quantity: q,
    plans: PURCHASE_PLANS.map((plan) => {
      const cost = round2(plan.cost(q))
      return { id: plan.id, name: plan.name, rule: plan.rule, cost, overBudget: cost > params.budget }
    }),
  }
}

// ---------- 高中：港口潮汐与赶海活动 ----------
// 教学模拟观测：每 2 小时一次，单位米。第 18、22 小时两点留作检验，不作为调整参数的依据。
const TIDE_OBSERVATIONS = [
  { t: 0, h: 1.85 }, { t: 2, h: 2.62 }, { t: 4, h: 3.0 }, { t: 6, h: 2.62 },
  { t: 8, h: 1.85 }, { t: 10, h: 1.4 }, { t: 12, h: 1.71 }, { t: 14, h: 2.48 },
  { t: 16, h: 2.98, holdout: true }, { t: 18, h: 2.75, holdout: true }, { t: 20, h: 2.0 },
  { t: 22, h: 1.44 }, { t: 24, h: 1.59 },
]

export function tideHeight(params, t) {
  const { mean, amplitude, period, peak } = params
  if (![mean, amplitude, period, peak, t].every(Number.isFinite) || period <= 0) return null
  return mean + amplitude * Math.cos((2 * Math.PI * (t - peak)) / period)
}

function tideCompute(params) {
  const rows = TIDE_OBSERVATIONS.map((obs) => {
    const predicted = tideHeight(params, obs.t)
    return { ...obs, predicted: predicted === null ? null : round2(predicted), diff: predicted === null ? null : round2(predicted - obs.h) }
  })
  const window = []
  for (let t = params.windowStart; t <= params.windowEnd + 1e-9; t += 0.5) {
    const predicted = tideHeight(params, t)
    window.push({ t: round2(t), predicted: predicted === null ? null : round2(predicted) })
  }
  const below = window.filter((item) => item.predicted !== null && item.predicted < params.threshold)
  return { rows, window, belowCount: below.length, windowCount: window.length }
}

export const SECONDARY_CASES = [
  {
    id: 'junior-purchase',
    level: 'junior',
    title: '班级秋游水果采购',
    summary: '比较三家报价，在预算内为全班采购同样数量的水果。',
    source: '教学模拟数据，报价为课堂设定。',
    scenario: '初二（3）班准备秋游，班委要为全班 40 名同学采购苹果。三家供应商的计价规则不同，班费中可用于水果的预算有上限。',
    deliverable: '给班委一份采购建议：在满足数量要求和预算的前提下，说明选择哪家、依据是什么。',
    facts: [
      { id: 'people', label: '全班人数', value: '40 人' },
      { id: 'need', label: '计划采购量', value: '30 斤' },
      { id: 'budget', label: '水果预算', value: '120 元' },
      { id: 'quote-a', label: '甲超市', value: '每斤 4 元，不收配送费' },
      { id: 'quote-b', label: '乙果园', value: '每斤 3 元，另收 30 元配送费' },
      { id: 'quote-c', label: '丙批发', value: '前 20 斤每斤 3.6 元，超过 20 斤的部分每斤 2 元' },
    ],
    variables: [
      { id: 'quantity', label: '采购量', unit: '斤', role: '可控变量' },
      { id: 'unit-price', label: '每斤单价', unit: '元/斤', role: '已知量' },
      { id: 'delivery', label: '配送费', unit: '元', role: '已知量' },
      { id: 'total', label: '总价', unit: '元', role: '目标量' },
      { id: 'budget', label: '预算上限', unit: '元', role: '限制条件' },
      { id: 'people', label: '全班人数', unit: '人', role: '背景信息' },
    ],
    relatedCards: ['purchase-variables', 'purchase-graph', 'tiered-pricing', 'budget-constraints'],
    controls: [
      { id: 'quantity', label: '采购量', unit: '斤', min: 5, max: 50, step: 1, initial: 30 },
      { id: 'budget', label: '预算上限', unit: '元', min: 60, max: 200, step: 5, initial: 120 },
    ],
    compute: purchaseCompute,
    checks: [
      {
        id: 'delivery-change', title: '乙果园取消配送费',
        note: '如果乙果园改为不收配送费，原来的比较还成立吗？想一想哪些结论依赖「配送费 30 元」这个条件。',
      },
      {
        id: 'small-quantity', title: '只买 10 斤',
        note: '如果实际只需要 10 斤，各家的总价排序会怎样变化？分段计价的规则在这个数量上怎样计算？',
      },
    ],
    chart: 'purchase',
  },
  {
    id: 'senior-tide',
    level: 'senior',
    title: '港口潮汐与赶海活动',
    summary: '用周期函数描述一天的潮高变化，判断活动时段的潮高条件。',
    source: '教学模拟数据，按每 2 小时一个观测点给出，单位：小时、米。',
    scenario: '海洋社团计划在某港口附近的滩涂开展赶海活动。老师提供了一天从 0 时起、每隔 2 小时记录一次的潮高数据（教学模拟）。活动需要潮高低于 2 米。',
    deliverable: '给社团一份判断：在计划的活动时段内，潮高是否满足低于 2 米的条件，并说明模型的依据和局限。',
    facts: [
      { id: 'interval', label: '观测间隔', value: '2 小时' },
      { id: 'range', label: '观测范围', value: '0 时至 24 时' },
      { id: 'threshold', label: '活动条件', value: '潮高低于 2 米' },
      { id: 'window', label: '计划活动时段', value: '19 时至 23 时' },
      { id: 'holdout', label: '留作检验的观测', value: '16 时、18 时' },
    ],
    variables: [
      { id: 'time', label: '时刻 t', unit: '小时', role: '自变量' },
      { id: 'height', label: '潮高 h', unit: '米', role: '目标量' },
      { id: 'mean', label: '平均潮高 D', unit: '米', role: '模型参数' },
      { id: 'amplitude', label: '振幅 A', unit: '米', role: '模型参数' },
      { id: 'period', label: '周期 T', unit: '小时', role: '模型参数' },
      { id: 'peak', label: '峰值时刻 t₀', unit: '小时', role: '模型参数' },
    ],
    relatedCards: ['tide-cycle', 'tide-check', 'growth-compare', 'water-check'],
    controls: [
      { id: 'mean', label: '平均潮高 D', unit: '米', min: 1.5, max: 3, step: 0.05, initial: 2.2 },
      { id: 'amplitude', label: '振幅 A', unit: '米', min: 0, max: 1.5, step: 0.05, initial: 0.8 },
      { id: 'period', label: '周期 T', unit: '小时', min: 6, max: 18, step: 0.1, initial: 12 },
      { id: 'peak', label: '峰值时刻 t₀', unit: '小时', min: 0, max: 12, step: 0.5, initial: 4 },
      { id: 'windowStart', label: '活动开始', unit: '时', min: 0, max: 23, step: 0.5, initial: 19 },
      { id: 'windowEnd', label: '活动结束', unit: '时', min: 1, max: 24, step: 0.5, initial: 23 },
    ],
    constants: { threshold: 2 },
    observations: TIDE_OBSERVATIONS,
    compute: tideCompute,
    checks: [
      {
        id: 'holdout', title: '只看留作检验的两点',
        note: '16 时和 18 时的观测没有用来调整参数。模型在这两点的「预测减观测」是多少？偏差出现在曲线的哪一段？',
      },
      {
        id: 'longer', title: '把周期改长 0.4 小时',
        note: '把周期 T 增加 0.4 小时后，前半天和后半天的拟合有什么不同？一天的数据能区分多大的周期差别？',
      },
    ],
    chart: 'tide',
  },
]

export function findSecondaryCase(id) {
  return SECONDARY_CASES.find((item) => item.id === id) || null
}

export function initialParams(caseData) {
  const params = { ...(caseData.constants || {}) }
  for (const control of caseData.controls) params[control.id] = control.initial
  return params
}

export function casesUsingCard(cardId) {
  return SECONDARY_CASES.filter((item) => item.relatedCards.includes(cardId))
}
