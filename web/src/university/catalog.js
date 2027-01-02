import { practice } from './practice.js'
import { briefs } from './briefs.js'
import { chapters, entries, sources } from './guide.js'
import legacy from './legacy.json' with { type: 'json' }

export const experiments = {
  variance: {
    title: '方差与标准差',
    kind: '基础概念',
    unit: '01',
    related: ['residual-basics', 'quantile', 'outliers', 'interval'],
    definition:
      '平均数给出中心。把每个观测到中心的距离平方再取平均，就得到这组数据的总体方差。开平方后，标准差回到原来的单位。',
    lab: '甲队五人都等了 6 分钟，乙队平均也等 6 分钟。设为对照后，调整乙队第 1 和第 5 人的等待时间。哪队的等待时间更稳定？',
    formula: String.raw`\sigma=\sqrt{\frac{1}{N}\sum_{i=1}^N (x_i-\mu)^2}`,
    symbols: 'N 为全部人数，μ 为平均等待时间。平方让正负偏差不会抵消。用样本估计总体方差时通常改除以 n−1。',
    predict: '均值固定时，把两端拉开，标准差会怎样？',
    options: ['保持不变', '变大', '变小'],
    correct: 1,
    why: '如果两人都离均值更远，偏差的平方就会变大。其余三人不变时，方差和标准差都会增大。',
    apply: '先确认各组测量的是同一个量、单位相同，再比较均值和标准差。说明哪些偏离会影响你的判断。',
    transfer: '把分钟换成秒，标准差和方差各变为多少倍？',
    answer: '每个偏差放大 60 倍，标准差也放大 60 倍，方差放大 3600 倍。',
  },
  correlation: {
    title: '相关性分析',
    kind: '统计方法',
    unit: '02',
    related: ['variance', 'linear-regression', 'experiment'],
    definition: '把成对观测画成散点。Pearson 关注两个量是否沿直线一起变化，Spearman 关注它们的排序是否一起变化。若两个变量独立，知道 x 的值也不会改变 y 取各个值的概率。',
    lab: '保持 17 个横坐标不变，切换图形。哪些变化会改变点的排列顺序？哪些只改变曲线的形状？',
    formula: String.raw`r=\frac{\sum (x_i-\bar x)(y_i-\bar y)}{\sqrt{\sum (x_i-\bar x)^2\sum (y_i-\bar y)^2}}`,
    symbols: '分子把每对偏差相乘后求和。左右对称的 U 形中，两侧可以恰好抵消。某列恒定时分母为零。',
    predict: '在本实验的 17 个点上，若 y = x² − 8，Pearson r 等于多少？',
    options: ['−1', '0', '1'],
    correct: 1,
    why: '横坐标互为相反数的两点高度相同，偏差乘积之和为零。虽然能由 x 精确算出 y，线性相关仍为零。零相关不能推出独立。',
    apply: '先定义每一对观测的对象和时刻。画散点并按组着色，识别曲线和离群点，再选择线性或秩相关。',
    transfer: '若只保留 U 形的右半边，两个系数都会等于 1 吗？',
    answer: '右半边严格递增，Spearman 为 1。三点以上的抛物线段并非直线，Pearson 小于 1。',
  },
  'linear-regression': {
    title: '线性回归',
    kind: '数学模型',
    unit: '03',
    related: ['residual-basics', 'correlation', 'residual', 'validation'],
    definition:
      '用直线描述输入与平均结果之间的关系。每个点到直线的竖直差叫残差，最小二乘法寻找残差平方和最小的直线。',
    lab: '用 1 至 5 小时的成绩拟合直线。设为对照后，可以单独改第 5 点、手调直线或重新拟合。6 小时的预测属于外推，无法保证实际成绩。',
    formula: String.raw`\min_{a,b}\sum_i [y_i-(a x_i+b)]^2`,
    symbols: 'a 表示每增加一小时，预测成绩改变多少分。b 是直线在零小时处的值，可能在样本范围外。',
    predict: '能让正负残差相加为零的直线有几条？',
    options: ['只有一条', '有无数条'],
    correct: 1,
    why: '任何经过样本中心的直线都满足这一条件。平方损失进一步区分偏得近和偏得远的直线。',
    apply: '明确要预测的量和解释变量，拟合后查看残差，再用未参与拟合的记录检验预测。',
    transfer: '可以用拟合直线保证学习 6 小时的成绩吗？',
    answer: '6 超出已观测的 1 至 5 小时，而且个体有波动。模型只给外推估计，无法保证个体结果。',
  },
  significance: {
    title: '假设检验',
    kind: '统计方法',
    unit: '04',
    related: ['interval', 'power', 'paired'],
    definition: '先设定一个待质疑的基准，再看假如基准成立，观察到这么极端或更极端的结果有多常见。',
    lab: '检验平均装量是否偏离 100 克。假定每次独立、装量服从正态分布、总体标准差已知为 10 克。使用双侧 z 检验。',
    formula: String.raw`z=\frac{\bar x-100}{10/\sqrt n},\quad p=2\Phi(-|z|)`,
    symbols:
      '分母是样本均值的标准误。Φ 表示标准正态分布的累积概率。两侧阴影合计为 p，虚线是给定显著性水平的临界值。',
    predict: '均值固定在 102 克，把样本量从 25 提到 100，p 值如何变化？',
    options: ['变小', '不变', '变大'],
    correct: 0,
    why: '标准误由 2 克减到 1 克。同样差 2 克，统计量由 1 变为 2，双侧 p 值由约 0.3173 降到 0.0455。',
    apply: '采样前约定显著性水平和有实际意义的最小差异。报告均值差及区间。未知总体标准差的小样本要另选方法。',
    transfer: '如果 0.2 克的偏差也显著，可以直接要求换设备吗？',
    answer: '还需比较允许误差、效应区间和调整成本。p 值没有回答偏差是否值得处理。',
  },
  'linear-programming': {
    title: '线性规划',
    kind: '数学模型',
    unit: '05',
    related: ['integer-programming', 'convex', 'sensitivity'],
    definition:
      '变量表示可调整的投入，线性不等式圈出允许的组合。平行移动目标等值线，找到它最后还能接触到的可行点。',
    lab: '甲、乙两种原料用量 x、y 可连续取值。总量不超过 8，甲最多 5，乙最多 6。比较两种原料的单位收益。',
    formula: String.raw`\max\; ax+2y,\quad x+y\le8`,
    symbols: 'a 是甲的单位收益，乙固定为 2。另有 0 ≤ x ≤ 5 和 0 ≤ y ≤ 6。图中阴影是所有可行组合。',
    predict: '当两种原料的单位收益都为 2，最优点有几个？',
    options: ['一个', '两个', '无穷多个'],
    correct: 2,
    why: '在 x + y = 8 上，目标值恒为 16。从 (2,6) 到 (5,3) 的整条线段都满足约束。',
    apply: '列出决策变量、目标和约束，检查它们能否用线性关系表示。把求出的方案代回每条约束核对。',
    transfer: '若原料只能按整包购买，刚才那条线段上还剩几个解？',
    answer: 'x 只能取 2、3、4、5，y 由 8−x 确定，只剩四组。一般整数问题需要单独求解。',
  },
  'genetic-algorithm': {
    title: '遗传算法',
    kind: '算法原理',
    unit: '06',
    related: ['routing', 'integer-programming', 'dynamic-programming'],
    definition:
      '把方案编码为一串选择，按收益挑选亲代，交叉组合再随机变异。这里保留最优个体，同时让其他方案继续探索。',
    lab: '六件物品依次重 2、3、4、5、6、7，价值为 4、5、8、9、12、13。背包容量 12。每行一个方案，填色表示装入。',
    formula: String.raw`f(b)=\sum_i v_i b_i,\quad\sum_i w_i b_i\le12`,
    symbols:
      'b 为六个 0 或 1。每代保留一名精英，从前四名选亲代，单点交叉后逐位变异。超重时随机移除物品直到可行。',
    predict: '采用精英保留，下一代的最佳可行收益会变差吗？',
    options: ['可能变差', '不会变差'],
    correct: 1,
    why: '最佳方案原样保留，保证当前纪录不会下降。不过，最优值不变并不意味着已找到全局最优。',
    apply:
      '先说明怎样编码和识别不可行方案，再固定计算预算，多次运行。用能穷举的小规模实例核对结果。',
    transfer: '连续十代没有改进，是否足以证明找到全局最优？',
    answer: '不足。种群可能失去多样性。小题可穷举验证，大题可尝试求界，或改变初始种群比较。',
  },
  sensitivity: {
    title: '灵敏度分析',
    kind: '建模思维',
    unit: '07',
    related: ['weighted', 'scenarios', 'indicator-system'],
    definition: '改变一个有争议的输入，观察输出如何变化。特别要找出让首选方案发生翻转的临界值。',
    lab: '两处自习室的便利、经济得分分别为甲 (90,60)、乙 (70,80)。把总权重在便利与经济之间分配。',
    formula: String.raw`A=60+30w,\quad B=80-10w`,
    symbols: 'w 是便利权重，经济权重是 1−w。两方案同分时 40w = 20，临界权重为 50%。',
    predict: '便利权重由 40% 提到 60%，首选怎么变？',
    options: ['始终选甲', '乙转为甲', '始终选乙'],
    correct: 1,
    why: '两条得分线在 50% 处相交。跨过交点之后，便利得分的优势超过了经济得分的劣势。',
    apply: '选一个可能影响结论的参数，在有依据的范围内改变它。记录结论何时改变，再判断这个变化是否现实。',
    transfer: '若调查只支持权重在 55% 至 65% 之间，首选还会变吗？',
    answer: '在这个区间内都选甲。该结论仍依赖评分本身不变，还需核对评分误差。',
  },
  'residual-basics': {
    title: '残差',
    kind: '轻量概念',
    unit: '08',
    related: ['linear-regression', 'variance', 'residual'],
    definition: '对同一个观测，实际值减去模型给出的拟合值，得到残差。正数表示模型估低了，负数表示模型估高了。',
    lab: '模型预测为 70 分。把实际成绩 76 分设为对照，再选 64 分。残差的正负和大小各有什么变化？',
    formula: String.raw`e_i = y_i - \hat{y}_i`,
    symbols: '这里 y 是实际成绩，ŷ 是模型的拟合成绩。残差的单位也用分。',
    apply: '找一对实际值和拟合值，说明模型在这一次估高还是估低。',
    transfer: '某天记录的用水量为 18 吨，模型拟合值为 21 吨。残差是多少？',
    answer: '18 − 21 = −3 吨。模型把当天的用水量估高了 3 吨。',
  },
}

const extra = [
  'genetic-algorithm',
  'C',
  '遗传算法',
  '保留最好的方案，还需要随机变异吗？',
  '能对候选方案编码、判定可行性并比较收益时，可尝试启发式搜索。',
  '单次收敛不能证明全局最优。小规模问题先用枚举或精确算法核对。',
  ['遗传算法', 'genetic algorithm'],
]

// Index in the offline handbook. Keep existing workspace and favorite IDs.
export const explorations = {
  'genetic-algorithm': [0, '过程推演', '遗传算法，到底“遗传”了什么？', '遗传算法是一种寻找好方案的方法。它让新方案继承旧方案的一部分，再偶尔改一处。保留表现好的，继续试。'],
  median: [1, '直观对照', '一人的收入提高，平均数和中位数如何变化？', '调整任意一人的收入，增加第六位成员，对照中间位置与平均数。'],
  'linear-regression': [2, '数据拟合', '残差之和为零，能否确定最佳拟合直线？', '用 5 名学生 1 至 5 小时学习时长与成绩 [52, 58, 65, 69, 76] 拟合最小二乘直线，修改第 5 点观察杠杆敏感性与 6 小时外推风险。'],
  correlation: [3, '反直觉实验', '相关系数为零，两个变量就独立吗？', '在引导探索中比较正负线性趋势，在进阶实验中对照直线、单调弯曲、U 形与水平线，检查对称点的贡献如何抵消。'],
  'simulated-annealing': [4, '随机搜索', '搜索最优解时，为什么有时要接受更差的方案？', '从局部低谷出发，逐步观察温度、上坡概率、随机接受和历史最优值。'],
}

export const EXPERIMENT_DEPTHS = {
  brief: '轻量概念',
  foundation: '基础理解',
  deep: '深度探索',
}

// Depth describes how much the main experiment asks students to connect.
const experimentLearning = {
  'genetic-algorithm': ['deep'],
  median: ['brief'],
  'linear-regression': ['deep'],
  correlation: ['foundation'],
  'simulated-annealing': ['deep'],
  variance: ['foundation', '对比辨析'],
  significance: ['deep', '对照实验'],
  'linear-programming': ['deep', '图解推演'],
  sensitivity: ['foundation', '问题探索'],
  'residual-basics': ['brief', '直观解释'],
}
export const CARD_STARTER_IDS = [...new Set([...Object.keys(explorations), ...Object.keys(experiments)])]
export const INLINE_INTERACTIVE_IDS = Object.freeze(['median', 'residual-basics'])
const INLINE_INTERACTIVE_SET = new Set(INLINE_INTERACTIVE_IDS)
export const LAB_CATALOG_IDS = Object.freeze(
  CARD_STARTER_IDS.filter((id) => !INLINE_INTERACTIVE_SET.has(id)),
)
export const CARD_ID_ALIASES = Object.freeze({})

export function resolveCardId(rawId) {
  if (typeof rawId !== 'string') return ''
  const key = rawId.trim()
  if (!key) return ''
  return CARD_ID_ALIASES[key] || key
}

export function isInlineInteractiveCard(id) {
  return INLINE_INTERACTIVE_SET.has(resolveCardId(id))
}

const inlineMeta = {
  median: {
    related: ['quantile', 'variance', 'outliers'],
    lab: '五人的平均工资和中位数都是 5,000 元。把小赵涨到 10 万元，或增加第六位月薪 8,000 元的成员，对照排序后的中间位置与平均数。',
    formula: String.raw`\tilde{x} = \begin{cases} x_{((n+1)/2)}, & n\text{ 为奇数} \\ \dfrac{x_{(n/2)} + x_{(n/2+1)}}{2}, & n\text{ 为偶数} \end{cases}`,
    symbols: '这里 x_(1) ≤ … ≤ x_(n) 是从小到大排序后的观测值，n 为样本量。中位数与原数据保持相同单位（如元、分钟）。',
    apply: '核对你的数据是否存在明显极值：需要代表典型水平，还是必须还原总量？',
  },
}

const additions = [
  ['median','A','中位数','','希望描述排序后的中间水平，且少受极端数值大小影响时使用。','中位数不能还原总量，也不反映尾部的等待时间。',['中位数','median']],
  ['simulated-annealing','C','模拟退火','','能定义成本并构造相邻可行方案时，可用随机搜索尝试离开局部最优。','有限步数不保证全局最优。记录历史最优，比较不同初温与降温策略。',['模拟退火','simulated annealing']],
]
const exercises = {
  median: ['四个等待时间为 2、3、7、20 分钟，中位数是多少？','取中间两项的平均，得到 5 分钟。'],
  'simulated-annealing': ['成本上升 2，温度为 8，接受的概率是多少？','exp(−2/8) 约为 77.9%。接受与否还要看随机抽样。'],
}
// 手册原有的每章六组保留章节编号，补充概念独立插入。
const rows = entries.map((row, i) => [Math.floor(i / 6), ...row])
rows.splice(rows.findIndex(([, id]) => id === 'linear-regression'), 0, [
  5, 'residual-basics', 'A', '残差', '模型估了 70 分，实际得了 76 分，为什么是 +6？',
  '比较同一条记录的实际值和拟合值，检查偏差的方向和大小。',
  '一个点的残差为零，只能说明模型恰好拟合了这个点。评价预测能力还要看新数据。',
  ['残差', 'residual', '拟合值'],
])
rows.push([9, ...extra], ...additions.map(row => [row[0] === 'median' ? 1 : 9, ...row]))
export const cards = rows.map(([chapter, id, level, title, question, when, cautions, terms]) => {
  const lesson = explorations[id]
  const group = chapters[chapter]
  const exp = experiments[id]
  const [concept, example] = briefs[id] || []
  const task = id === 'residual-basics' ? [exp.transfer, exp.answer] : exercises[id] || practice[id]
  const [depth, approach] = experimentLearning[id] || []
  return {
    id,
    level,
    chapter,
    tag: group.title,
    title: exp?.title || title,
    question: lesson?.[2] || question,
    lesson,
    learning: depth ? { depth, approach: lesson?.[1] || approach } : undefined,
    when,
    cautions,
    terms: [...new Set([title, ...terms, exp?.title].filter(Boolean))],
    definition: ({ median: "排序后取中间项，偶数个观测通常取中间两项的平均。", "simulated-annealing": "在邻域搜索中按温度以一定概率接受变差的方案，并逐步降低温度。" })[id] || exp?.definition || concept,
    example,
    note: exp?.apply || task[1],
    practice: task,
    demoGuide: lesson?.[3] || exp?.lab,
    sourceBrief: '大学生统计学与数学建模方法手册 · ' + group.title,
    src: group.refs.map((n) => sources[n - 1][0]).join('、'),
    exp,
    inlineInteractive: INLINE_INTERACTIVE_SET.has(id),
    inlineExp: inlineMeta[id],
  }
})
export const PROBLEM_TRAITS = [
  { id: 'data-test', label: '数据整理与检验', chapters: [0, 1, 2, 3, 4] },
  { id: 'predict-fit', label: '预测与拟合', chapters: [5, 7] },
  { id: 'classify-cluster', label: '分类与聚类', chapters: [6] },
  { id: 'optimize-decide', label: '优化与决策', chapters: [9] },
  { id: 'evaluate-rank', label: '评价与排序', chapters: [8] },
  { id: 'evolve-simulate', label: '演化与模拟', chapters: [10, 11] },
]
const TRAIT_BY_CHAPTER = new Map(
  PROBLEM_TRAITS.flatMap((trait) => trait.chapters.map((chapterIndex) => [chapterIndex, trait])),
)
export function getCardTrait(card) {
  const c = typeof card === 'string' ? CARD_BY_ID.get(resolveCardId(card)) : card
  return c ? TRAIT_BY_CHAPTER.get(c.chapter) || null : null
}
export function matchesProblemTrait(card, traitId) {
  if (!traitId) return true
  return getCardTrait(card)?.id === traitId
}
export const CARD_BY_ID = new Map(cards.map((c) => [c.id, c]))
export const archivedTitles = legacy
export const companion = {
  'random-forest': 'decision-tree',
  greedy: 'dynamic-programming',
  tsp: 'routing',
  'multi-objective': 'sensitivity',
  'lexicographic-ordering': 'sensitivity',
  'scheduling-bound': 'routing',
  'joint-optimization': 'convex',
  'asymmetric-loss': 'scenarios',
  'loss-interval': 'integer-programming',
  'hill-climbing-a-star': 'routing',
}
export function getCardWorkflow(card) {
  const c = typeof card === 'string' ? CARD_BY_ID.get(resolveCardId(card)) : card
  if (!c) return null
  return {
    signal: c.when,
    idea: c.studentNote?.trim() || '',
    firstStep: c.exp?.apply || c.when,
    method: c.cautions,
  }
}
export function methodThinkingPrompt(id) {
  const resolved = resolveCardId(id)
  const card = CARD_BY_ID.get(resolved)
  return card
    ? card.cautions + ' 在这道题里，你准备用什么证据检验这个方法？'
    : legacy[resolved]
      ? '已归档 · ' + legacy[id] + '。保留原方案，请核对使用条件。'
      : ''
}
export function findConceptMatches(text = '', threshold = 2) {
  const input = String(text || '')
    .toLowerCase()
    .replace(/(?:暂不|无需|不必|不建议|不宜|不)(?:采用|使用|考虑|选择)[^，。！？；：、\n]*/gu, '')
  return cards
    .map(({ id, terms }) => {
      if (id === 'residual-basics' && input.includes('残差诊断')) return { id, keywords: [], score: 0 }
      if (id === "quantile" && input.includes("中位数") && !/分位数|均值/.test(input)) return { id, keywords: [], score: 0 }
      const keywords = terms.filter((t) =>
        /^[a-z]+$/i.test(t) ? new RegExp('\\b' + t + '\\b', 'i').test(input) : input.includes(t.toLowerCase()),
      )
      return { id, keywords, score: keywords.length * 2 }
    })
    .filter((x) => x.score >= threshold && x.keywords.length)
    .sort((a, b) => b.score - a.score)
}
export const findConcepts = (text, threshold) => findConceptMatches(text, threshold).map((c) => c.id)
export const findConcept = (text) => findConcepts(text)[0] || null

export function parseCardDeepLink(hash = '') {
  const raw = String(hash || '').replace(/^#\//, '')
  const [viewPart, queryPart = ''] = raw.split('?')
  if (!queryPart) return null
  if (viewPart && viewPart !== 'university' && viewPart !== 'university/experiments') return null
  const params = new URLSearchParams(queryPart)
  const rawCardId = params.get('cardId') || params.get('card')
  if (!rawCardId) return null
  const cardId = resolveCardId(rawCardId)
  if (!CARD_BY_ID.has(cardId)) return null
  const fromLab = viewPart === 'university/experiments'
  const redirectedFromLab = fromLab && INLINE_INTERACTIVE_SET.has(cardId)
  return {
    view: redirectedFromLab ? 'university' : viewPart || 'university',
    cardId,
    redirectedFromLab,
  }
}
