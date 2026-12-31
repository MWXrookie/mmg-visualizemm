// 中学课堂案例登记表（纯数据 + 确定性计算，可供单元测试检查）。
// 案例与环节沿用《中学建模工作台首版设计》：初中采购情境、高中潮汐案例；五个环节为
// 实际问题 → 抽象成数学问题 → 建立模型 → 模型求解 → 回到实际。
// 所有数据都是教学模拟数据，不是实测记录。
// v4 新增初中「阶梯水费与家庭节水方案」与高中「校园科普推文阅读量增长预测」，初中、高中各两个案例。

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


// ---------- 初中：阶梯水费与家庭节水方案 ----------
// 三档阶梯：0–18 吨、超过 18 吨至 30 吨、超过 30 吨。超过分界点后，新单价只用于超出的部分。
export const WATER_TIERS = [
  { id: 'tier1', name: '第一阶梯', range: '0–18 吨', from: 0, to: 18, price: 3 },
  { id: 'tier2', name: '第二阶梯', range: '超过 18 吨至 30 吨', from: 18, to: 30, price: 4.5 },
  { id: 'tier3', name: '第三阶梯', range: '超过 30 吨', from: 30, to: Infinity, price: 6 },
]

// 教学模拟的家庭月用水量（吨）。5 月、6 月留作对照，不作为确定节水目标的依据。
const WATER_OBSERVATIONS = [
  { t: 1, h: 16 }, { t: 2, h: 15 }, { t: 3, h: 19 }, { t: 4, h: 24 },
  { t: 5, h: 27, holdout: true }, { t: 6, h: 21, holdout: true },
]

// 分段水费：返回 null 表示用量不是有效的非负数。
export function tieredWaterBill(usage, tiers = WATER_TIERS) {
  if (!Number.isFinite(usage) || usage < 0) return null
  const parts = tiers.map((tier) => {
    const upper = Math.min(usage, tier.to)
    const amount = Math.max(0, upper - tier.from)
    return { id: tier.id, name: tier.name, range: tier.range, price: tier.price, amount: round2(amount), cost: round2(amount * tier.price) }
  })
  const total = round2(parts.reduce((sum, part) => sum + part.amount * part.price, 0))
  // 当前用量所在阶梯：用量恰好等于分界点时，仍属于前一个阶梯；再多用一吨才进入下一阶梯。
  const tierIndex = usage <= 18 ? 0 : usage <= 30 ? 1 : 2
  return {
    usage,
    parts,
    total,
    average: usage > 0 ? round2(total / usage) : null,
    tierIndex,
    marginal: tiers[tierIndex].price,
    nextTierPrice: usage === 18 ? tiers[1].price : usage === 30 ? tiers[2].price : tiers[tierIndex].price,
  }
}

function waterCompute(params) {
  const current = tieredWaterBill(params.usage)
  const savedUsage = Math.max(0, round2(params.usage - params.saving))
  const saved = tieredWaterBill(savedUsage)
  const months = WATER_OBSERVATIONS.map((obs) => {
    const bill = tieredWaterBill(obs.h)
    return { ...obs, total: bill.total, tier: WATER_TIERS[bill.tierIndex].name }
  })
  return {
    current,
    savedUsage,
    saved,
    savingAmount: current && saved ? round2(current.total - saved.total) : null,
    budget: params.budget,
    overBudget: current ? current.total > params.budget : false,
    savedOverBudget: saved ? saved.total > params.budget : false,
    months,
  }
}

// ---------- 高中：校园科普推文阅读量增长预测 ----------
// 教学模拟：发布后每 2 小时记录一次累计阅读量。第 8、10 小时两点留作检验。
const GROWTH_OBSERVATIONS = [
  { t: 0, h: 120 }, { t: 2, h: 210 }, { t: 4, h: 330 }, { t: 6, h: 470 },
  { t: 8, h: 640, holdout: true }, { t: 10, h: 830, holdout: true },
]
export const GROWTH_OBSERVED_END = 10

// 线性模型 y = y0 + k t；指数模型 y = y0 (1 + r)^t，r 以百分数给出。
export function linearGrowth(params, t) {
  const { y0, k } = params
  if (![y0, k, t].every(Number.isFinite)) return null
  return y0 + k * t
}

export function exponentialGrowth(params, t) {
  const { y0, r } = params
  if (![y0, r, t].every(Number.isFinite) || r <= -100) return null
  const value = y0 * (1 + r / 100) ** t
  return Number.isFinite(value) ? value : null
}

function growthCompute(params) {
  const rows = GROWTH_OBSERVATIONS.map((obs) => {
    const linear = linearGrowth(params, obs.t)
    const exponential = exponentialGrowth(params, obs.t)
    return {
      ...obs,
      linear: linear === null ? null : round2(linear),
      linearDiff: linear === null ? null : round2(linear - obs.h),
      exponential: exponential === null ? null : round2(exponential),
      exponentialDiff: exponential === null ? null : round2(exponential - obs.h),
    }
  })
  const at = params.forecastAt
  const linearAt = linearGrowth(params, at)
  const exponentialAt = exponentialGrowth(params, at)
  return {
    rows,
    forecast: {
      t: at,
      linear: linearAt === null ? null : round2(linearAt),
      exponential: exponentialAt === null ? null : round2(exponentialAt),
      extrapolated: Number.isFinite(at) && (at > GROWTH_OBSERVED_END || at < 0),
    },
  }
}

export const SECONDARY_CASES = [
  {
    id: 'junior-purchase',
    version: '1',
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
    id: 'junior-water',
    version: '1',
    level: 'junior',
    title: '阶梯水费与家庭节水方案',
    summary: '用分段计费计算家庭月水费，比较不同用水量和节水目标下的水费。',
    source: '教学模拟数据，阶梯水价和家庭月用水量均为课堂设定。',
    scenario: '小林家所在城市实行居民阶梯水价：每月用水 18 吨以内每吨 3 元，超过 18 吨至 30 吨的部分每吨 4.5 元，超过 30 吨的部分每吨 6 元。家长记录了近 6 个月的家庭用水量（教学模拟），希望了解每月水费，并考虑一个家庭节水目标。',
    deliverable: '给家长一份说明：按阶梯水价，不同用水量对应的月水费怎样计算；如果每月少用若干吨水，水费会怎样变化，并说明依据。',
    facts: [
      { id: 'tier1', label: '第一阶梯', value: '每月 0–18 吨，每吨 3 元' },
      { id: 'tier2', label: '第二阶梯', value: '每月超过 18 吨至 30 吨的部分，每吨 4.5 元' },
      { id: 'tier3', label: '第三阶梯', value: '每月超过 30 吨的部分，每吨 6 元' },
      { id: 'months', label: '用水记录', value: '1 月至 6 月的家庭月用水量' },
      { id: 'holdout', label: '留作对照的月份', value: '5 月、6 月' },
      { id: 'budget', label: '家长参考的月水费', value: '80 元' },
    ],
    variables: [
      { id: 'usage', label: '月用水量', unit: '吨', role: '自变量' },
      { id: 'bill', label: '月水费', unit: '元', role: '目标量' },
      { id: 'price', label: '各阶梯单价', unit: '元/吨', role: '已知量' },
      { id: 'break', label: '阶梯分界点', unit: '吨', role: '已知量' },
      { id: 'saving', label: '每月节约的用水量', unit: '吨', role: '可控变量' },
      { id: 'average', label: '平均每吨水费', unit: '元/吨', role: '中间量' },
    ],
    relatedCards: ['tiered-pricing', 'purchase-graph', 'purchase-variables'],
    controls: [
      { id: 'usage', label: '月用水量', unit: '吨', min: 0, max: 45, step: 1, initial: 24 },
      { id: 'saving', label: '每月节约量', unit: '吨', min: 0, max: 15, step: 1, initial: 4 },
      { id: 'budget', label: '参考月水费', unit: '元', min: 30, max: 150, step: 5, initial: 80 },
    ],
    observations: WATER_OBSERVATIONS,
    observationView: {
      title: '家庭月用水量记录',
      xLabel: '月份', yLabel: '用水量 / 吨', xUnit: '月', yUnit: '吨',
      xName: '月份', yName: '用水量',
      note: '月份按 1 月至 6 月排列。',
      caption: '原始记录：月份与家庭月用水量（吨）。标有「对照」的月份留到最后对照。',
      holdoutLabel: '留作对照的记录', fitLabel: '可用于分析的记录', holdoutTag: '对照',
    },
    compute: waterCompute,
    checks: [
      {
        id: 'boundary', title: '用水量正好是 18 吨',
        note: '用水量正好是 18 吨时，水费怎样计算？如果再多用 1 吨，这一吨按哪个单价计费？',
      },
      {
        id: 'saving-tier', title: '节水前后跨过阶梯分界点',
        note: '如果节水前的用水量在第二阶梯，节水后回到第一阶梯，节约的每一吨水减少的水费相同吗？',
      },
    ],
    chart: 'water',
    manualPlaceholder: '写下所用的用水量、各阶梯的用量和单价、计算过程，以及节水前后水费的比较。',
    modelPlaceholder: '例如按阶梯分别写出月水费与用水量的关系，并说明分界点在哪里。',
  },
  {
    id: 'senior-tide',
    version: '1',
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
  {
    id: 'senior-growth',
    version: '1',
    level: 'senior',
    title: '校园科普推文阅读量增长预测',
    summary: '比较线性增长与指数增长两种模型，用留作检验的数据检查预测。',
    source: '教学模拟数据，按发布后每 2 小时一个记录点给出，单位：小时、次。',
    scenario: '校科协发布了一篇校园科普推文，记录了发布后 0 至 10 小时的累计阅读量（教学模拟）。社团想了解阅读量随时间增长的方式，并估计之后一段时间的阅读量。',
    deliverable: '给社团一份分析：阅读量更接近哪种增长方式，依据是什么；对之后某个时刻的阅读量给出估计，并说明这个估计的适用范围和局限。',
    facts: [
      { id: 'interval', label: '记录间隔', value: '2 小时' },
      { id: 'range', label: '记录范围', value: '发布后 0 小时至 10 小时' },
      { id: 'start', label: '发布时阅读量', value: '120 次' },
      { id: 'holdout', label: '留作检验的记录', value: '第 8 小时、第 10 小时' },
      { id: 'question', label: '社团关心的时刻', value: '发布后 12 小时' },
    ],
    variables: [
      { id: 'time', label: '发布后时间 t', unit: '小时', role: '自变量' },
      { id: 'reads', label: '累计阅读量 y', unit: '次', role: '目标量' },
      { id: 'y0', label: '起始阅读量 y₀', unit: '次', role: '模型参数' },
      { id: 'k', label: '每小时增加量 k', unit: '次/小时', role: '模型参数' },
      { id: 'r', label: '每小时增长率 r', unit: '%', role: '模型参数' },
    ],
    relatedCards: ['growth-compare', 'water-check', 'tide-check'],
    controls: [
      { id: 'y0', label: '起始阅读量 y₀', unit: '次', min: 0, max: 300, step: 5, initial: 120 },
      { id: 'k', label: '每小时增加量 k', unit: '次/小时', min: 0, max: 150, step: 1, initial: 60 },
      { id: 'r', label: '每小时增长率 r', unit: '%', min: 0, max: 60, step: 1, initial: 20 },
      { id: 'forecastAt', label: '查看时刻', unit: '小时', min: 0, max: 16, step: 0.5, initial: 12 },
    ],
    observations: GROWTH_OBSERVATIONS,
    observationView: {
      title: '推文累计阅读量记录',
      xLabel: '发布后时间 / 小时', yLabel: '累计阅读量 / 次', xUnit: '小时', yUnit: '次',
      xName: '发布后时间', yName: '累计阅读量',
      note: '时间从推文发布时开始计算。',
      caption: '原始记录：发布后时间（小时）与累计阅读量（次）。标有「检验」的数据留到最后检验模型。',
      holdoutLabel: '留作检验的记录', fitLabel: '可用于调整参数的记录', holdoutTag: '检验',
    },
    compute: growthCompute,
    checks: [
      {
        id: 'holdout', title: '只看留作检验的两点',
        note: '第 8 小时和第 10 小时的记录没有用来调整参数。两个模型在这两点的「预测减观测」分别是多少？偏差的方向和大小有什么不同？',
      },
      {
        id: 'extrapolate', title: '估计发布后 12 小时及更晚的阅读量',
        note: '12 小时在已有记录的范围之外。两个模型在这里给出的估计相差多少？哪些因素可能让实际阅读量偏离模型？',
      },
    ],
    chart: 'growth',
    manualPlaceholder: '写下代入的参数和时刻、两个模型的计算过程，以及「预测减观测」的计算。',
    modelPlaceholder: '例如分别写出线性模型和指数模型的关系式，并说明每个参数的含义。',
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
