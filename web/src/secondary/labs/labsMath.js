// 中学原理微实验室 · 纯确定性数学计算引擎（无随机、无自动替学生下结论）

export const LAB_DEFINITIONS = [
  {
    id: 'pareto',
    title: '多目标权衡与帕累托前沿',
    eyebrow: '权衡与优化 · 双目标空间',
    summary: '在「总成本」与「有效覆盖人数」二维目标空间中，观察候选方案的支配关系、帕累托前沿折线与被支配区域。',
    relatedCards: [
      { id: 'optimization-tradeoff', title: '双目标权衡与可行域', level: '高中' },
    ],
    prompts: [
      '把补水点、遮阳棚、志愿组调到任意组合：何时你的方案落入阴影「被支配区」，能找到既更省钱又覆盖更多人的既有方案？',
      '当你的方案位于帕累托前沿上时，若想再多覆盖 50 人，总成本大约需要增加多少？不同位置上的增量是否一样？',
      '把当前方案「设为对照」后再调整预算参考线与参数，观察哪些既有前沿方案落在两条参考线围成的区域内。',
    ],
  },
  {
    id: 'simpson',
    title: '抽样偏差与辛普森悖论反转',
    eyebrow: '抽样与权重 · 分组对照',
    summary: '教学模拟 / 示例数据：拖动基础班与进阶班的样本占比与达标率，观察「每组内部 B 都高于 A，但合并总计却是 A 高于 B」的分组加权反转（又称辛普森悖论）现象。',
    relatedCards: [
      { id: 'sample-bias', title: '抽样方式与样本偏差', level: '初中' },
    ],
    prompts: [
      '保持基础班和进阶班的达标率不变，只拖动「方案 B 中进阶班占比」从 20% 逐步提高到 85%，合并总计的胜负在何处翻转？',
      '观察下方加权支点图：为什么总达标率总是落在该方案「基础班」与「进阶班」两点之间的线段上？支点位置由什么决定？',
      '如果只看合并总计而不看分组样本结构，可能忽略哪些关键信息？写出你会补充核对的数据项。',
    ],
  },
  {
    id: 'wave-growth',
    title: '双波叠加与容量受限增长',
    eyebrow: '高中核心 · 周期叠加与有上限演化',
    summary: '教学模拟 / 示例数据：在同一微实验室中切换探索两类经典演化——双周期波的相位差 Δφ 叠加，以及有上限的增长（每步增长系数 r 决定从平稳 S 型饱和到交替振荡的变化；周期分裂现象属高中建模拓展）。',
    relatedCards: [
      { id: 'periodic-phase', title: '相位平移与叠加波动', level: '高中' },
      { id: 'growth-compare', title: '线性增长与指数增长', level: '高中' },
    ],
    prompts: [
      '在双波叠加中，先令 T₁ = T₂ = 12 小时，拖动相位差 Δφ（两波步调错开的角度，单位：度；不同于《相位平移与叠加波动》卡片中按时间轴平移的量）从 0° 到 180°，记录合成波峰振幅的变化幅度。',
      '切换到「周期相近时的合成起伏波」（T₁ = 12 小时, T₂ = 13.5 小时），对比合成波在前半段与后半段的波峰高度为何不再保持一致。',
      '切换到「有上限的增长（S 型与波动）」，将每步增长系数 r（不同于《线性增长与指数增长》卡片中指数公式底数的增长倍数，无上限对照的底数对应 1 + r）从 0.55 依次调到 1.6、2.2、2.7，观察曲线从 S 型饱和演变为交替振荡（高中拓展）和敏感波动的临界区间。',
    ],
  },
  {
    id: 'monte-carlo',
    title: '随机模拟与大数收敛',
    eyebrow: '初中起步 / 高中进阶 · 频率趋稳与误差收窄',
    summary: '教学模拟 / 示例数据：用第 1~5 组可复现模拟试验撒点估算圆周率 π 或不规则池塘面积：先观察采样点数 N 增大时频率趋稳的过程，再对照指定模型下的近似波动范围（非每次必然落入），定量感受误差随样本量增大而收窄的规律。',
    relatedCards: [
      { id: 'frequency-probability-estimate', title: '频率稳定性与概率估计', level: '初中' },
      { id: 'water-check', title: '估计值、实测值与误差', level: '初中' },
      { id: 'sample-bias', title: '抽样方式与样本偏差', level: '初中' },
    ],
    prompts: [
      '把样本量 N 从 100 提高到 400，再提高到 1600：每次样本量变为 4 倍时，指定模型下的近似波动半宽大约缩小到原来的几分之几？',
      '开启「显示 3 组独立重复试验收敛轨迹」，对比 N=80 与 N=3000 时三条曲线的离散程度，说明为何小样本单次读数容易偏离真值。',
      '切换到「不规则池塘面积估算」，思考当边界没有初等面积公式时，撒点命中率如何把面积测量转化为比例统计。',
    ],
  },
  {
    id: 'queueing',
    title: '食堂窗口排队与利用率拐点',
    eyebrow: '排队论 · 曲棍球棒效应',
    summary: '调节午高峰到达率 λ、单窗服务率 μ 与开放窗口数 c，对比 M/M/c 稳态等待曲线与 60 分钟队列演化，直击 ρ 逼近 100% 时的排队暴涨拐点。',
    relatedCards: [
      { id: 'budget-constraints', title: '约束与可行解', level: '高中' },
      { id: 'growth-compare', title: '线性增长与指数增长', level: '高中' },
    ],
    prompts: [
      '保持 3 个窗口与 μ=2.5 不变，对比利用率 ρ 从 56% 升至 80%，再从 80% 升至 95% 时，平均等待时间 Wq 的增幅为何呈现急剧上翘？',
      '点击「增开 1 个窗口对照」，观察仅把窗口从 3 个增加到 4 个（运力增加 33%），平均等待时间却下降了多少比例。',
      '切换到「过载积压 (ρ≥105%)」，观察 60 分钟内排队人数总体是上升还是回落？它和 ρ 的大小有什么关系？',
    ],
  },
  {
    id: 'network-flow',
    title: '校园应急路径与网络瓶颈',
    eyebrow: '图论最短路 · 断路韧性',
    summary: '在 9 节点校园路网中直接点击任意道路切换「畅通 / 拥堵(2×) / 封闭」，实时求解 Dijkstra 最短路、次优备选路与关键瓶颈边。',
    relatedCards: [
      { id: 'ratio-scale', title: '比例缩放与地图尺', level: '初中' },
      { id: 'optimization-tradeoff', title: '双目标权衡与可行域', level: '高中' },
    ],
    prompts: [
      '在「正常畅通」状态下，直接点击当前绿线最短路上的某条路段将其设为「拥堵(2×)」或「封闭」，观察最短路是否改变。',
      '观察右侧「关键瓶颈边」读数：为什么封闭某些路段只增加 1–2 分钟，而封闭关键连接边却会导致大幅绕行，甚至使起点与终点之间无路可达？',
      '尝试用最少的「封闭」路段数切断「校门 → 应急仓库」的所有通路，思考校园应急规划应如何布置冗余通道。',
    ],
  },
]

export const LAB_IDS = LAB_DEFINITIONS.map((item) => item.id)

export function clamp(value, min, max) {
  const num = Number(value)
  if (!Number.isFinite(num)) return min
  return Math.min(max, Math.max(min, num))
}

export function roundTo(value, digits = 2) {
  const factor = 10 ** digits
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor
}

// ============================================================================
// 1. 帕累托前沿多目标权衡（Pareto Frontier）
// ============================================================================

export const PARETO_DEFAULT_PARAMS = {
  waterStations: 6,
  shadeTents: 4,
  volunteerTeams: 3,
  budgetLimit: 2800,
  minCoverage: 550,
}

export const PARETO_PRESETS = [
  {
    id: 'balanced',
    label: '均衡起步',
    params: { waterStations: 6, shadeTents: 4, volunteerTeams: 3, budgetLimit: 2800, minCoverage: 550 },
  },
  {
    id: 'low-cost',
    label: '低成本紧凑',
    params: { waterStations: 4, shadeTents: 2, volunteerTeams: 2, budgetLimit: 2200, minCoverage: 450 },
  },
  {
    id: 'high-cover',
    label: '高覆盖配置',
    params: { waterStations: 10, shadeTents: 7, volunteerTeams: 5, budgetLimit: 4200, minCoverage: 780 },
  },
  {
    id: 'dominated-demo',
    label: '偏科被支配示例',
    params: { waterStations: 2, shadeTents: 10, volunteerTeams: 8, budgetLimit: 4000, minCoverage: 650 },
  },
]

export function computeParetoMetrics(waterStations, shadeTents, volunteerTeams) {
  const cost = 180 * waterStations + 260 * shadeTents + 120 * volunteerTeams
  // 边际递减覆盖模型 + 补水点与遮阳棚协同加成（确定性、单调有界）
  const rawCover = 890 * (1 - Math.exp(-0.155 * waterStations - 0.115 * shadeTents - 0.08 * volunteerTeams)) + 16 * Math.min(waterStations, shadeTents)
  const coverage = Math.round(clamp(rawCover, 120, 940))
  return { cost, coverage }
}

const PARETO_BASE_SPECS = [
  { id: 'P1', name: '方案 A · 轻量补水', waterStations: 3, shadeTents: 2, volunteerTeams: 2 },
  { id: 'P2', name: '方案 B · 紧凑均衡', waterStations: 5, shadeTents: 2, volunteerTeams: 2 },
  { id: 'P3', name: '方案 C · 偏重棚位', waterStations: 2, shadeTents: 6, volunteerTeams: 2 },
  { id: 'P4', name: '方案 D · 常规主力', waterStations: 6, shadeTents: 3, volunteerTeams: 3 },
  { id: 'P5', name: '方案 E · 志愿偏多', waterStations: 3, shadeTents: 3, volunteerTeams: 8 },
  { id: 'P6', name: '方案 F · 扩展覆盖', waterStations: 8, shadeTents: 4, volunteerTeams: 3 },
  { id: 'P7', name: '方案 G · 冗余棚组', waterStations: 4, shadeTents: 8, volunteerTeams: 5 },
  { id: 'P8', name: '方案 H · 全场保障', waterStations: 9, shadeTents: 6, volunteerTeams: 3 },
  { id: 'P9', name: '方案 I · 高配冗余', waterStations: 4, shadeTents: 9, volunteerTeams: 6 },
  { id: 'P10', name: '方案 J · 峰值满配', waterStations: 10, shadeTents: 7, volunteerTeams: 3 },
]

// 10 个确定性校园运动会防暑物资候选方案（由与滑块完全一致的公式计算，确保坐标严格重合）
export const PARETO_BASE_PLANS = PARETO_BASE_SPECS.map((spec) => {
  const { cost, coverage } = computeParetoMetrics(spec.waterStations, spec.shadeTents, spec.volunteerTeams)
  return {
    ...spec,
    cost,
    coverage,
    note: `${spec.waterStations} 补水点 + ${spec.shadeTents} 遮阳棚 + ${spec.volunteerTeams} 志愿组`,
  }
})

export function dominatesPlan(a, b) {
  return a.cost <= b.cost && a.coverage >= b.coverage && (a.cost < b.cost || a.coverage > b.coverage)
}

export function computeParetoFrontier(plans = PARETO_BASE_PLANS) {
  const frontier = []
  const dominated = []
  for (const plan of plans) {
    const dominators = plans.filter((other) => other.id !== plan.id && dominatesPlan(other, plan))
    if (dominators.length === 0) {
      frontier.push(plan)
    } else {
      dominated.push({ ...plan, dominatedBy: dominators.map((d) => d.id) })
    }
  }
  frontier.sort((a, b) => a.cost - b.cost || b.coverage - a.coverage)
  return { frontier, dominated }
}

export function computeCustomParetoPlan(rawParams = {}) {
  const waterStations = Math.round(clamp(rawParams.waterStations ?? PARETO_DEFAULT_PARAMS.waterStations, 2, 12))
  const shadeTents = Math.round(clamp(rawParams.shadeTents ?? PARETO_DEFAULT_PARAMS.shadeTents, 1, 10))
  const volunteerTeams = Math.round(clamp(rawParams.volunteerTeams ?? PARETO_DEFAULT_PARAMS.volunteerTeams, 1, 8))
  const budgetLimit = Math.round(clamp(rawParams.budgetLimit ?? PARETO_DEFAULT_PARAMS.budgetLimit, 1200, 4600))
  const minCoverage = Math.round(clamp(rawParams.minCoverage ?? PARETO_DEFAULT_PARAMS.minCoverage, 250, 900))

  const { cost, coverage } = computeParetoMetrics(waterStations, shadeTents, volunteerTeams)

  return {
    id: 'CUSTOM',
    name: '当前手动方案',
    waterStations,
    shadeTents,
    volunteerTeams,
    budgetLimit,
    minCoverage,
    cost,
    coverage,
    unitCostPerPerson: roundTo(cost / Math.max(1, coverage), 2),
  }
}

export function evaluateParetoState(rawParams = {}, basePlans = PARETO_BASE_PLANS) {
  const custom = computeCustomParetoPlan(rawParams)
  const baseSplit = computeParetoFrontier(basePlans)
  const dominatedBy = basePlans.filter((p) => dominatesPlan(p, custom))
  const dominatesList = basePlans.filter((p) => dominatesPlan(custom, p))
  const onFrontier = dominatedBy.length === 0
  const combined = computeParetoFrontier([...basePlans, custom])
  const withinBothRefs = baseSplit.frontier.filter(
    (p) => p.cost <= custom.budgetLimit && p.coverage >= custom.minCoverage
  )

  return {
    custom,
    basePlans,
    baseFrontier: baseSplit.frontier,
    baseDominated: baseSplit.dominated,
    combinedFrontier: combined.frontier,
    onFrontier,
    dominatedBy,
    dominatesList,
    meetsBudget: custom.cost <= custom.budgetLimit,
    meetsCoverage: custom.coverage >= custom.minCoverage,
    frontierCountWithinRefs: withinBothRefs.length,
    frontierWithinRefs: withinBothRefs,
  }
}

// ============================================================================
// 2. 抽样偏差与辛普森悖论反转（Simpson's Paradox）
// ============================================================================

export const SIMPSON_TOTAL_N = 200

export const SIMPSON_DEFAULT_PARAMS = {
  shareA2: 85, // 方案 A 中进阶班占比（%）
  shareB2: 20, // 方案 B 中进阶班占比（%）
  rateBaseA: 42, // 基础班 · 方案 A 达标率（%）
  rateBaseB: 50, // 基础班 · 方案 B 达标率（%）
  rateAdvA: 84, // 进阶班 · 方案 A 达标率（%）
  rateAdvB: 90, // 进阶班 · 方案 B 达标率（%）
}

export const SIMPSON_PRESETS = [
  {
    id: 'paradox-b-to-a',
    label: '典型反转（组内 B 高 · 合并 A 高）',
    params: { ...SIMPSON_DEFAULT_PARAMS },
  },
  {
    id: 'balanced-sample',
    label: '均衡抽样（两组占比均为 50%）',
    params: { shareA2: 50, shareB2: 50, rateBaseA: 42, rateBaseB: 50, rateAdvA: 84, rateAdvB: 90 },
  },
  {
    id: 'paradox-a-to-b',
    label: '反向反转（组内 A 高 · 合并 B 高）',
    params: { shareA2: 18, shareB2: 82, rateBaseA: 52, rateBaseB: 44, rateAdvA: 91, rateAdvB: 85 },
  },
]

export function evaluateSimpsonState(rawParams = {}) {
  const shareA2 = Math.round(clamp(rawParams.shareA2 ?? SIMPSON_DEFAULT_PARAMS.shareA2, 5, 95))
  const shareB2 = Math.round(clamp(rawParams.shareB2 ?? SIMPSON_DEFAULT_PARAMS.shareB2, 5, 95))
  const rateBaseA = Math.round(clamp(rawParams.rateBaseA ?? SIMPSON_DEFAULT_PARAMS.rateBaseA, 10, 85))
  const rateBaseB = Math.round(clamp(rawParams.rateBaseB ?? SIMPSON_DEFAULT_PARAMS.rateBaseB, 10, 85))
  const rateAdvA = Math.round(clamp(rawParams.rateAdvA ?? SIMPSON_DEFAULT_PARAMS.rateAdvA, 25, 98))
  const rateAdvB = Math.round(clamp(rawParams.rateAdvB ?? SIMPSON_DEFAULT_PARAMS.rateAdvB, 25, 98))

  const shareA1 = 100 - shareA2
  const shareB1 = 100 - shareB2

  const nA2 = Math.round((SIMPSON_TOTAL_N * shareA2) / 100)
  const nA1 = SIMPSON_TOTAL_N - nA2
  const nB2 = Math.round((SIMPSON_TOTAL_N * shareB2) / 100)
  const nB1 = SIMPSON_TOTAL_N - nB2

  const wA1 = nA1 / SIMPSON_TOTAL_N
  const wA2 = nA2 / SIMPSON_TOTAL_N
  const wB1 = nB1 / SIMPSON_TOTAL_N
  const wB2 = nB2 / SIMPSON_TOTAL_N

  const combinedA = wA1 * rateBaseA + wA2 * rateAdvA
  const combinedB = wB1 * rateBaseB + wB2 * rateAdvB

  const diffBase = rateBaseB - rateBaseA // B - A
  const diffAdv = rateAdvB - rateAdvA // B - A
  const diffCombined = combinedB - combinedA // B - A

  const bHigherInBoth = diffBase > 0 && diffAdv > 0
  const aHigherInBoth = diffBase < 0 && diffAdv < 0
  let paradoxDirection = 'none'
  if (bHigherInBoth && diffCombined < 0) paradoxDirection = 'B-in-groups-A-overall'
  else if (aHigherInBoth && diffCombined > 0) paradoxDirection = 'A-in-groups-B-overall'

  const isParadox = paradoxDirection !== 'none'

  // 计算保持 A 占比与各组达标率不变时，B 的进阶班占比达到多少时合并总计恰好打平（理论翻转阈值）
  let flipThresholdB2 = null
  if (rateAdvB !== rateBaseB) {
    const rawThreshold = ((combinedA - rateBaseB) / (rateAdvB - rateBaseB)) * 100
    if (rawThreshold >= 5 && rawThreshold <= 95) {
      flipThresholdB2 = roundTo(rawThreshold, 1)
    }
  }

  return {
    params: { shareA2, shareB2, rateBaseA, rateBaseB, rateAdvA, rateAdvB },
    counts: { total: SIMPSON_TOTAL_N, nA1, nA2, nB1, nB2 },
    shares: { shareA1, shareA2, shareB1, shareB2, wA1, wA2, wB1, wB2 },
    rates: {
      baseA: rateBaseA,
      baseB: rateBaseB,
      advA: rateAdvA,
      advB: rateAdvB,
      combinedA: roundTo(combinedA, 1),
      combinedB: roundTo(combinedB, 1),
      combinedAExact: combinedA,
      combinedBExact: combinedB,
    },
    diffs: {
      base: roundTo(diffBase, 1),
      adv: roundTo(diffAdv, 1),
      combined: roundTo(diffCombined, 1),
    },
    isParadox,
    paradoxDirection,
    flipThresholdB2,
  }
}

// ============================================================================
// 3. 双波相位叠加与容量受限 Logistic 增长（Wave Superposition & Logistic）
// ============================================================================

export const WAVE_DEFAULT_PARAMS = {
  amp1: 1.2,
  period1: 12.0,
  amp2: 0.9,
  period2: 13.5,
  phaseDeg: 45,
}

export const WAVE_PRESETS = [
  {
    id: 'beat-envelope',
    label: '周期相近时的合成起伏波（12h + 13.5h）',
    params: { amp1: 1.2, period1: 12.0, amp2: 0.9, period2: 13.5, phaseDeg: 45 },
  },
  {
    id: 'constructive',
    label: '同频相长干涉（Δφ = 0°）',
    params: { amp1: 1.1, period1: 12.0, amp2: 0.9, period2: 12.0, phaseDeg: 0 },
  },
  {
    id: 'destructive',
    label: '同频相消干涉（Δφ = 180°）',
    params: { amp1: 1.1, period1: 12.0, amp2: 0.9, period2: 12.0, phaseDeg: 180 },
  },
  {
    id: 'harmonic',
    label: '倍频复合波（12h + 6h）',
    params: { amp1: 1.3, period1: 12.0, amp2: 0.7, period2: 6.0, phaseDeg: 90 },
  },
]

export function evaluateWaveState(rawParams = {}) {
  const amp1 = roundTo(clamp(rawParams.amp1 ?? WAVE_DEFAULT_PARAMS.amp1, 0.3, 2.0), 2)
  const period1 = roundTo(clamp(rawParams.period1 ?? WAVE_DEFAULT_PARAMS.period1, 4, 18), 1)
  const amp2 = roundTo(clamp(rawParams.amp2 ?? WAVE_DEFAULT_PARAMS.amp2, 0.3, 2.0), 2)
  const period2 = roundTo(clamp(rawParams.period2 ?? WAVE_DEFAULT_PARAMS.period2, 4, 18), 1)
  const phaseDeg = Math.round(clamp(rawParams.phaseDeg ?? WAVE_DEFAULT_PARAMS.phaseDeg, 0, 360))
  const phaseRad = (phaseDeg * Math.PI) / 180

  const horizon = 48 // 48 小时，足够看清拍频包络与周期演化
  const steps = 240
  const points = []
  let maxSum = -Infinity
  let minSum = Infinity
  let peakTime = 0

  for (let i = 0; i <= steps; i++) {
    const t = roundTo((horizon * i) / steps, 2)
    const y1 = amp1 * Math.sin((2 * Math.PI * t) / period1)
    const y2 = amp2 * Math.sin((2 * Math.PI * t) / period2 + phaseRad)
    const ySum = y1 + y2
    if (ySum > maxSum) {
      maxSum = ySum
      peakTime = t
    }
    if (ySum < minSum) minSum = ySum
    points.push({ t, y1, y2, ySum })
  }

  const envelopeMax = roundTo(amp1 + amp2, 2)
  const envelopeMin = roundTo(Math.abs(amp1 - amp2), 2)
  const peakAmp = roundTo(Math.max(Math.abs(maxSum), Math.abs(minSum)), 2)
  const interferenceRatio = roundTo(peakAmp / Math.max(1e-6, envelopeMax), 2)
  const samePeriod = Math.abs(period1 - period2) < 1e-6

  return {
    params: { amp1, period1, amp2, period2, phaseDeg },
    horizon,
    points,
    summary: {
      maxSum: roundTo(maxSum, 2),
      minSum: roundTo(minSum, 2),
      peakTime: roundTo(peakTime, 1),
      peakAmp,
      envelopeMax,
      envelopeMin,
      interferenceRatio,
      samePeriod,
    },
  }
}

export const LOGISTIC_DEFAULT_PARAMS = {
  r: 0.55,
  K: 800,
  n0: 60,
  steps: 30,
}

export const LOGISTIC_PRESETS = [
  {
    id: 'smooth-s',
    label: 'S 型平稳饱和（r = 0.55）',
    params: { r: 0.55, K: 800, n0: 60, steps: 30 },
  },
  {
    id: 'damped',
    label: '阻尼振荡趋近（r = 1.65）',
    params: { r: 1.65, K: 800, n0: 60, steps: 30 },
  },
  {
    id: 'period-2',
    label: '周期 2 交替振荡（r = 2.25，高中拓展）',
    params: { r: 2.25, K: 800, n0: 60, steps: 30 },
  },
  {
    id: 'chaotic',
    label: '非周期敏感波动（r = 2.75）',
    params: { r: 2.75, K: 800, n0: 60, steps: 30 },
  },
]

export function classifyLogisticRegime(r) {
  if (r <= 1.0) return { code: 'monotonic', label: '单调 S 型趋近容纳量 K' }
  if (r <= 2.0) return { code: 'damped', label: '阻尼振荡后收敛到 K' }
  if (r < 2.4495) return { code: 'period-2', label: '周期 2 交替振荡（高中拓展）' }
  if (r < 2.5699) return { code: 'multi-period', label: '多周期交替振荡（高中拓展）' }
  return { code: 'chaotic', label: '非周期波动（对初值高度敏感）' }
}

export function evaluateLogisticState(rawParams = {}) {
  const r = roundTo(clamp(rawParams.r ?? LOGISTIC_DEFAULT_PARAMS.r, 0.1, 2.85), 2)
  const K = Math.round(clamp(rawParams.K ?? LOGISTIC_DEFAULT_PARAMS.K, 200, 1200))
  const n0 = Math.round(clamp(rawParams.n0 ?? LOGISTIC_DEFAULT_PARAMS.n0, 20, Math.min(300, Math.floor(K * 0.9))))
  const steps = Math.round(clamp(rawParams.steps ?? LOGISTIC_DEFAULT_PARAMS.steps, 16, 40))

  const series = []
  let current = n0
  let maxVal = n0
  let minTail = Infinity
  let maxTail = -Infinity
  const tailStart = Math.max(1, steps - 10)

  for (let t = 0; t <= steps; t++) {
    const expRaw = n0 * (1 + r) ** t
    const expVal = Number.isFinite(expRaw) ? Math.min(expRaw, K * 3) : K * 3
    series.push({
      t,
      logistic: roundTo(current, 1),
      exponential: roundTo(expVal, 1),
      expOverflow: expRaw > K * 1.6,
    })
    if (current > maxVal) maxVal = current
    if (t >= tailStart) {
      if (current < minTail) minTail = current
      if (current > maxTail) maxTail = current
    }
    const next = current + r * current * (1 - current / K)
    current = clamp(next, 0, K * 1.6)
  }

  // 确定性分叉扫频小图（r ∈ [1.4, 2.85]，每步取稳态后最后 10 个点）
  const bifurcationDots = []
  const rSamples = 58
  for (let i = 0; i <= rSamples; i++) {
    const rProbe = 1.4 + ((2.85 - 1.4) * i) / rSamples
    let x = n0 / K
    for (let k = 0; k < 70; k++) {
      x = clamp(x + rProbe * x * (1 - x), 0, 1.5)
    }
    const seen = []
    for (let k = 0; k < 12; k++) {
      x = clamp(x + rProbe * x * (1 - x), 0, 1.5)
      const q = roundTo(x, 3)
      if (!seen.includes(q)) {
        seen.push(q)
        bifurcationDots.push({ r: roundTo(rProbe, 3), ratio: q })
      }
    }
  }

  const regime = classifyLogisticRegime(r)
  const finalValue = series[series.length - 1].logistic
  const tailSwing = roundTo(maxTail - minTail, 1)

  return {
    params: { r, K, n0, steps },
    series,
    bifurcationDots,
    regime,
    summary: {
      finalValue,
      finalRatioPct: roundTo((finalValue / K) * 100, 1),
      maxVal: roundTo(maxVal, 1),
      tailSwing,
    },
  }
}

export * from './labsMathExtra.js'
