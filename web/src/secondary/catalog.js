// 中学知识卡目录数据。组员新增或修改卡片时只改这个文件，并在 demos.js 登记互动示例。
// level 使用 junior（初中）/ senior（高中）；界面显示文字见 LEVEL_LABELS。
// 卡片地址为 #/secondary/<id>，id 一经发布不要更改。

import { mergeExtendedSecondaryCatalog } from './cards-extended/index.js'

export const LEVEL_LABELS = { junior: '初中', senior: '高中' }

export function levelLabel(level) {
  return LEVEL_LABELS[level] || level
}

export const BASE_SECONDARY_CARDS = [
  {
    id: 'purchase-variables', demo: 'comparison', level: 'junior', title: '变量与单位', topic: '描述数量',
    definition: '变量是在不同情况下可以取不同数值的量。说清变量的含义和单位，才能知道这些数值在描述什么。',
    applications: '用「路程」和「时间」描述行程，用「体积」和「用时」描述用水。比较同一种量时，先使用相同单位和口径。',
    boundary: '单位相同也可能在说不同的事。单价和总价有关，但分别回答「每单位多少钱」和「一共花多少钱」。',
    example: '比较单价与总价',
    activity: '切换比较的量，看看排序为什么会变。',
    options: ['每斤单价', '20 斤的总价'],
    results: [
      { labels: ['甲', '乙'], values: [4, 3], unit: '元/斤', answer: '同一口径下，乙每斤少 1 元。' },
      { labels: ['甲', '乙'], values: [80, 90], unit: '元', answer: '考虑 30 元配送费后，甲少付 10 元。' },
    ],
    context: '以采购 20 斤为例。甲每斤 4 元，免配送费。乙每斤 3 元，配送费 30 元。',
  },
  {
    id: 'purchase-graph', demo: 'purchase-graph', level: 'junior', title: '一次函数与图像交点', topic: '理解关系',
    definition: '一个量每增加 1，另一个量总增加同样多或减少同样多，这种关系可写作一次函数 y = k·x + b（k ≠ 0）：x 为自变量，y 为因变量，斜率 k 表示 x 每增加 1 个单位时 y 的变化量（单位为「y 的单位/x 的单位」，k > 0 表示上升、k < 0 表示下降），截距 b 为 x = 0 时的起始值（单位与 y 相同）。两条直线相交时，在同一横坐标 x 上对应的纵坐标 y 相等。',
    applications: '每分钟匀速注水、按固定速度行驶、按固定单价计费，都可以在各自适用的范围内用直线描述。',
    boundary: '速度或单价分段变化时，要分段画图。图上的交点也要落在两个关系都适用的范围内，才有实际含义。',
    example: '同一个输入，两条直线',
    activity: '移动横坐标，比较两个标记点的高度。经过交点时，它们的高度相同。',
    control: { label: '采购量', unit: '斤', min: 10, max: 50, initial: 20 },
    context: '采购示例中，设采购量 x（单位：斤，x ≥ 0），总价 y（单位：元）。甲：y = 4x（单价 4 元/斤，免配送费）；乙：y = 3x + 30（单价 3 元/斤，配送费 30 元）。在同一采购量 x 下比较总价 y。',
  },
  {
    id: 'water-check', demo: 'comparison', level: 'junior', title: '估计值、实测值与误差', topic: '比较结果',
    definition: '估计值来自已有信息或规则，实测值来自测量。本卡按「预测/估计值 − 实测值」计算误差（正值表示估高、负值表示估低），差的绝对值表示偏差有多大；注意部分统计图表中的「残差」按相反顺序记作「实测值 − 预测值」，读数前须先核对减法顺序。',
    applications: '这组概念也可用来比较预计与实际用时、估计与实测长度。比较时要说清测量对象和单位。',
    boundary: '误差能否接受取决于用途和测量精度。一条记录可以提示异常，多条记录能帮助判断偏差是否经常出现。',
    example: '用水估计与新观测',
    activity: '切换两天的记录，比较误差的方向和大小。',
    options: ['普通上课日', '举办活动日'],
    results: [
      { labels: ['估计', '实际'], values: [30, 32], unit: '升', answer: '估计比实测少 2 升，误差为 −2 升。' },
      { labels: ['估计', '实际'], values: [30, 51], unit: '升', answer: '估计比实测少 21 升，误差为 −21 升。' },
    ],
    context: '按旧记录估计每天用水 30 升。两条对照记录此前未用于估计。',
  },
  {
    id: 'tiered-pricing', demo: 'tiered-pricing', level: 'junior', title: '分段计费与转折点', topic: '分段关系',
    definition: '分段计费把用量 x（如吨、千瓦时，x ≥ 0）按阈值 x₀ 分成几段，每段按各自单价 k₁、k₂（单位：元/用量单位）计算总价 y（单位：元）：当 0 ≤ x ≤ x₀ 时 y = k₁·x；当 x > x₀ 时 y = k₁·x₀ + k₂·(x − x₀)。分段点 x₀ 即转折点，超出量 (x − x₀) 仅在 x > x₀ 时生效，图像在此处改变斜率。',
    applications: '居民阶梯电价、出租车分段计价、超过一定数量后的批发折扣，都可以用分段计费描述。',
    boundary: '超过转折点后，新的单价只适用于超出的那一部分，不是全部用量都按新单价计算。比较两段的单价时，要说清每一段从哪里开始、到哪里结束。',
    example: '两段计价的用水量',
    activity: '拖动用水量，观察总价在转折点前后怎样变化，以及超出部分单独算了多少钱。',
    control: { label: '用水量', unit: '吨', min: 0, max: 40, initial: 15 },
    context: '某地居民用水，设月用水量 x（单位：吨，x ≥ 0），总水费 y（单位：元）：0 ≤ x ≤ 20 时 y = 3x；x > 20 时 y = 60 + 4.5·(x − 20)（转折点 x₀ = 20 吨，两段单价分别为 3 元/吨与 4.5 元/吨）。',
  },
  {
    id: 'ratio-scale', demo: 'ratio-scale', level: 'junior', title: '比例缩放与地图尺', topic: '比例与缩放',
    definition: '把一个图形按比例缩放，就是把每条边长都乘以同一个正数倍数 k（k > 0），这个倍数叫缩放倍数。相似的图形形状不变，对应边长之比等于 k。',
    applications: '地图比例尺、建筑平面图、照片放大与缩小，都可以用缩放倍数描述。比例尺 1:100 表示图上 1 厘米对应实际 100 厘米。',
    boundary: '边长乘以 k 时，面积乘以 k 的平方，而不是乘以 k。只有在比较长度时，才能直接用边长倍数；比较面积、铺地面积或用料面积时，要用面积倍数。',
    example: '教室平面图的边长与面积',
    activity: '拖动缩放倍数，比较边长倍数和面积倍数，并看放大后的平面图与原图相差多少。',
    control: { label: '缩放倍数 k', unit: '倍', min: 0.5, max: 3, step: 0.5, initial: 1 },
    context: '一间教室长 8 米、宽 6 米，面积 48 平方米。缩放后的平面图与原图形状相同，各边长都乘以 k。',
  },
  {
    id: 'sample-bias', demo: 'sample-bias', level: 'junior', title: '抽样方式与样本偏差', topic: '用样本认识整体',
    definition: '从总体中抽取一部分个体进行调查，这部分个体叫样本。用样本的比例或平均数估计总体时，结果与抽到了哪些个体有关。',
    applications: '调查全班同学的出行方式、估计一批产品的合格情况、了解读者的阅读时间，都可以先抽取样本再作估计。',
    boundary: '样本量大不一定能消除偏差。如果抽取方式让某些个体更容易被抽到，样本量增大时，样本比例仍可能与总体比例有差距。比较时要说清样本是怎样抽取的。',
    example: '60 名学生的到校方式',
    activity: '选择一种抽取方式，再拖动样本量，比较样本中步行上学的比例与全班的比例。',
    control: { label: '样本量', unit: '人', min: 4, max: 24, step: 2, initial: 12 },
    context: '教学模拟数据：某班 60 名学生，座位排成 6 排 10 列。记录每名学生是否步行上学，全班共有 24 人步行上学。',
  },
  {
    id: 'budget-constraints', demo: 'budget-constraints', level: 'senior', title: '约束与可行解', topic: '理解限制',
    definition: '约束是一个方案必须满足的条件。可行解同时满足所有约束；可行集是所有可行解的集合。',
    applications: '约束可以是金额上限、出行时间限制或材料用量下限，也可以要求数量取整数。',
    boundary: '所有条件同时满足才叫可行。多个方案都可行时，要另外说明按什么标准比较优劣。',
    example: '两个约束同时生效',
    activity: '拖动预算，观察哪些方案改变了可行状态，哪些仍受另一个条件限制。',
    control: { label: '预算', unit: '元', min: 90, max: 160, initial: 120 },
    context: '至少买到 30 份。三份报价的数量、总价均已确认。',
  },
  {
    id: 'tide-cycle', demo: 'tide-cycle', level: 'senior', title: '周期和周期性', topic: '识别重复规律',
    definition: '一个规律每隔固定的间隔重复一次，就具有周期性。如果存在最小的正重复间隔，就称它为最小正周期。',
    applications: '钟摆的摆动、旋转物体的位置、潮高的起伏，都能帮助理解周期。读实际数据时，应比较多次相同的变化阶段。',
    boundary: '有起伏只说明数值在波动。判断周期要看相同的变化是否按大致相同的间隔重复。',
    example: '固定重复和不等间隔起伏',
    activity: '在两种曲线间切换，拖动标线比较同类峰值的间隔。',
    control: { label: '标线间隔', unit: '小时', min: 4, max: 12, initial: 6 },
    context: '这是简化的教学样本。圆点表示每隔 2 小时观测一次的潮高。',
  },
  {
    id: 'tide-check', demo: 'comparison', level: 'senior', title: '误差与阈值判断', topic: '理解预测边界',
    definition: '阈值是一条用来区分结果的界线。当预测值离阈值很近时，即使误差很小，实际结果也可能落到界线的另一侧。',
    applications: '水位是否达到警戒线、温度是否超出允许范围、交付是否赶上截止时间，都可以用阈值判断。',
    boundary: '既要看预测离阈值多远，也要看过去误差有多大。临近阈值时，可以增加观测或明确说明判断有不确定性。',
    example: '同样大小的误差，不同的判断',
    activity: '切换两个时刻，观察预测和实测分别位于界线的哪一侧。',
    options: ['时刻一', '时刻二'],
    results: [
      { labels: ['预测', '观测'], values: [2.4, 2.2], unit: '米', threshold: 2, answer: '两者均达到题设的 2 米。' },
      { labels: ['预测', '观测'], values: [2.1, 1.9], unit: '米', threshold: 2, answer: '预测达标，实测未达标。' },
    ],
    context: '以水位为例，本例以不低于 2 米为界线（注意：潮汐案例的活动条件是低于 2 米，方向相反）。两次预测都比实测高 0.2 米。',
  },
  {
    id: 'growth-compare', demo: 'growth-compare', level: 'senior', title: '线性增长与指数增长', topic: '比较增长方式',
    definition: '设时间 t（如月、年，t ≥ 0），初始值 y₀（y₀ > 0，与结果 y 同单位）：线性增长写作 y = y₀ + d·t，其中 d 为每单位时间的固定增量（单位：y 的单位/时间单位，d > 0 表示匀速增加、d < 0 表示匀速减少）；指数增长写作 y = y₀·rᵗ，其中 r 为每单位时间的增长倍数（不带单位的倍数，r > 1 表示加速增长、0 < r < 1 表示衰减）。两者起点相同时，前期的大小关系不一定保持到后期。',
    applications: '固定存款利息与按比例增长的利息、匀速增加的产量与按百分比增长的数量，都可以用来比较这两种增长方式。',
    boundary: '判断增长方式要看「增加多少」还是「乘以多少」。短期内看起来接近的两组数据，时间拉长后差距可能迅速变大。',
    example: '同样起点的两种增长',
    activity: '拖动时间，比较两种增长在各个时刻的数值，并记录两者大小关系发生变化的位置。',
    control: { label: '时间', unit: '月', min: 0, max: 24, initial: 6 },
    context: '设时间 t（单位：月，t ≥ 0），两方案初始值均为 y₀ = 100：方案甲（线性）y = 100 + 25t（每月增加 d = 25）；方案乙（指数）y = 100 × 1.15ᵗ（每月乘以不带单位的倍数 r = 1.15）。',
  },
  {
    id: 'optimization-tradeoff', demo: 'optimization-tradeoff', level: 'senior', title: '双目标权衡与可行域', topic: '权衡与优化',
    definition: '可行域是同时满足所有约束的方案组成的区域。同时考虑两个目标时，如果一个可行方案在两个目标上都不比另一个差，并且至少有一个目标更好，就说前者支配后者（即前者全面优于后者，后者明显不划算）。不被任何可行方案支配的方案，位于可行域的边界上。',
    applications: '在时间和预算限制下安排两种产品的数量、在成本和效果之间选择方案、分配有限的场地，都可以先画出可行域，再比较边界上的方案。',
    boundary: '边界上的方案之间往往需要权衡：增加一个目标，就要减少另一个目标。边界以外的点至少违反一个约束；可行域内部的点通常可以在不减少任一目标的情况下改进。怎样取舍取决于具体用途，需要另外说明。',
    example: '时间与材料限制下的两种展品',
    activity: '拖动目标线的倾斜程度，观察目标线与可行域最后接触的位置，并比较可行点、不可行点和边界上的点。',
    control: { label: '手册权重 w', unit: '倍', min: 0.25, max: 4, step: 0.25, initial: 1 },
    context: '制作海报和手册两种展品。每张海报需要 2 小时、1 份材料，每本手册需要 1 小时、2 份材料。时间不超过 12 小时，材料不超过 12 份。数量按连续量处理。',
  },
  {
    id: 'periodic-phase', demo: 'periodic-phase', level: 'senior', title: '相位平移与叠加波动', topic: '描述周期变化',
    definition: '正弦型曲线 y = A·sin(2π(t − φ) / T) 中：t 为时间（单位与 T、φ 一致，如小时），y 为偏离中线的位移或高度（与振幅 A 同单位，如米）；A > 0 是振幅，表示偏离中线的最大距离；T > 0 是周期，表示完整重复一次所需时间；2π(t − φ) / T 为不带单位的弧度数；φ 是相位平移，约定 φ > 0 表示曲线沿时间轴向右平移（波峰延后 φ），φ < 0 表示向左平移（波峰提前 |φ|）。',
    applications: '潮高随时间的起伏、简谐振动的位移、交流电的变化，都可以用振幅、周期和相位平移描述。两个周期相同的波动叠加后，只要两者没有恰好等幅反相完全抵消，结果仍是同一周期的波动。',
    boundary: '相位平移只改变波峰出现的时刻，不改变振幅和周期。两条周期不同的曲线，相邻波峰的时间差会随时间改变，不能只用一个平移量描述。叠加时要在同一时刻把两个数值相加。',
    example: '参照波与平移后的波',
    activity: '分别拖动振幅、周期和相位平移，比较当前波与参照波的波峰时刻；再打开叠加曲线，看同一时刻两波相加的结果。',
    control: { label: '相位平移 φ', unit: '小时', min: -6, max: 6, step: 0.5, initial: 0 },
    context: '参照波：振幅 1 米，周期 12 小时，相位平移 0 小时，可看作简化的潮高曲线。时间从 0 小时开始。',
  },
]

// 目录卡片上的引导问题、换情境练习与推理过程（基础 12 卡）。
export const BASE_SECONDARY_LESSONS = {
  'purchase-variables': {
    task: '初中', prompt: '同样写着 12，为什么不能直接相加？',
    question: '12 盒铅笔，每盒 6 支，另有 12 支散装。一共多少支？',
    answer: '把盒数换成支数，12 × 6 + 12 = 84 支。给每个数写上单位，才能发现哪些量能相加。',
  },
  'purchase-graph': {
    task: '初中', prompt: '从哪一个数量起，另一种报价更省？',
    question: '两条价格线在 30 斤处相交。买第 31 斤时，该看哪一个数？',
    answer: '在交点处总价相同。若报价规则不变，斜率较小的一方每多一斤涨得更少，因而更便宜。',
  },
  'water-check': {
    task: '初中', prompt: '差了 2 升，算不算估得准？',
    question: '实测 10 升和 100 升，都多估了 2 升，哪次相对误差更小？',
    answer: '分别用 2 除以实测值，得到 20% 和 2%。第二次相对误差小。若看容器能否装下，还得看实际差几升。',
  },
  'tiered-pricing': {
    task: '初中', prompt: '超过 20 吨以后，多出的每一吨要付多少钱？',
    question: '前 10 千米 8 元，超过部分每千米 2 元。乘车 14 千米要付多少钱？',
    answer: '前 10 千米 8 元，超出的 4 千米是 4 × 2 = 8 元，一共 16 元。不能把 14 千米都按 2 元计算。',
  },
  'budget-constraints': {
    task: '高中', prompt: '总价没超预算，方案就一定能用吗？',
    question: '预算 100 元，每份 8 元，至少需要 13 份。有可行解吗？',
    answer: '最低费用是 13 × 8 = 104 元，超过预算。可行解必须同时满足所有条件，不能靠少买一份解决。',
  },
  'tide-cycle': {
    task: '高中', prompt: '出现两次相同的高度，就算重复了吗？',
    question: '一条波浪线在上升和下降时都经过同一高度，这段时间就是周期吗？',
    answer: '两点数值相同，变化方向却不同。试着让波峰对齐，再看波谷和中间的曲线能否一起对齐。',
  },
  'tide-check': {
    task: '高中', prompt: '预测只差一点，会改变最后的决定吗？',
    question: '达到 5 米就暂停活动。预测 4.9 米，实测 5.1 米，结论变了吗？',
    answer: '预测在界线下方，实测达到暂停条件。虽然相差仅 0.2 米，两次判断却相反。应同时说明误差大小和离阈值的距离。',
  },
  'growth-compare': {
    task: '高中', prompt: '每个月都在增加，增加的数量也一样吗？',
    question: '一种数量每月增加 30，另一种每月变为原来的 1.5 倍，两者都从 60 开始。第 2 个月末分别是多少？',
    answer: '线性增长：60 + 30 × 2 = 120。指数增长：60 × 1.5 × 1.5 = 135。同样经过两个月，增加的方式不同，结果也不同。',
  },
  'ratio-scale': {
    task: '初中', prompt: '边长放大到 2 倍，面积也只放大到 2 倍吗？',
    question: '一张长方形菜地长 5 米、宽 3 米。把长和宽都放大到原来的 3 倍，面积变为原来的几倍？',
    answer: '新菜地长 15 米、宽 9 米，面积 135 平方米；原面积 15 平方米，135 ÷ 15 = 9。边长倍数是 3，面积倍数是 3 × 3 = 9。',
  },
  'sample-bias': {
    task: '初中', prompt: '问的人更多，结果就一定更接近全班吗？',
    question: '调查全校学生的早餐情况，只在校门口问最早到校的 30 名学生，和在每个班随机抽取若干名学生，两种样本可能有什么不同？',
    answer: '最早到校的学生可能在作息上有共同点，样本比例可能与全校不同。每个班都抽取时，样本覆盖的范围更广。比较前要先说清样本是怎样抽取的。',
  },
  'optimization-tradeoff': {
    task: '高中', prompt: '两个方案都可行时，怎样比较它们？',
    question: '方案甲做 3 张海报、3 本手册，方案乙做 2 张海报、2 本手册。若两种展品都希望尽量多，怎样描述这两个方案的关系？',
    answer: '方案甲的两种数量都不小于方案乙，并且都更大，所以方案甲支配方案乙。方案乙在可行域内部，还可以改进。',
  },
  'periodic-phase': {
    task: '高中', prompt: '波峰晚到了 2 小时，曲线的周期变了吗？',
    question: '参照波周期 12 小时，波峰在第 3 小时。另一条曲线振幅和周期相同，波峰在第 5 小时。它的相位平移是多少？',
    answer: '波峰向右移动了 5 − 3 = 2 小时，相位平移 φ = 2 小时。振幅和周期都没有改变，改变的只是波峰出现的时刻。',
  },
}

const MERGED_SECONDARY_CATALOG = mergeExtendedSecondaryCatalog(BASE_SECONDARY_CARDS, BASE_SECONDARY_LESSONS)

export const SECONDARY_CARDS = MERGED_SECONDARY_CATALOG.cards
export const lessons = MERGED_SECONDARY_CATALOG.lessons
export const SECONDARY_CARD_IDS = SECONDARY_CARDS.map((card) => card.id)

export function findSecondaryCard(id) {
  return SECONDARY_CARDS.find((card) => card.id === id) || null
}
