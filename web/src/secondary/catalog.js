// 中学知识卡目录数据。组员新增或修改卡片时只改这个文件，并在 demos.js 登记互动示例。
// level 使用 junior（初中）/ senior（高中）；界面显示文字见 LEVEL_LABELS。
// 卡片地址为 #/secondary/<id>，id 一经发布不要更改。

export const LEVEL_LABELS = { junior: '初中', senior: '高中' }

export function levelLabel(level) {
  return LEVEL_LABELS[level] || level
}

export const SECONDARY_CARDS = [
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
    definition: '一个量每增加 1，另一个量总增加同样多或减少同样多，这种关系可以用直线表示。两条线相交时，在同一个横坐标上对应的纵坐标相等。',
    applications: '每分钟匀速注水、按固定速度行驶、按固定单价计费，都可以在各自适用的范围内用直线描述。',
    boundary: '速度或单价分段变化时，要分段画图。图上的交点也要落在两个关系都适用的范围内，才有实际含义。',
    example: '同一个输入，两条直线',
    activity: '移动横坐标，比较两个标记点的高度。经过交点时，它们的高度相同。',
    control: { label: '采购量', unit: '斤', min: 10, max: 50, initial: 20 },
    context: '采购示例中，甲每斤 4 元，乙每斤 3 元另加 30 元配送费。在同一采购量下比较总价。',
  },
  {
    id: 'water-check', demo: 'comparison', level: 'junior', title: '估计值、实测值与误差', topic: '比较结果',
    definition: '估计值来自已有信息或规则，实测值来自测量。用估计值减去同一次的实测值，可以看出估高还是估低，差的绝对值表示偏差有多大。',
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
    definition: '分段计费把用量分成几段，每一段按各自的单价计算。分段点就是计费规则改变的转折点，总价随用量变化的图像在这里改变倾斜程度。',
    applications: '居民阶梯电价、出租车分段计价、超过一定数量后的批发折扣，都可以用分段计费描述。',
    boundary: '超过转折点后，新的单价只适用于超出的那一部分，不是全部用量都按新单价计算。比较两段的单价时，要说清每一段从哪里开始、到哪里结束。',
    example: '两段计价的用水量',
    activity: '拖动用水量，观察总价在转折点前后怎样变化，以及超出部分单独算了多少钱。',
    control: { label: '用水量', unit: '吨', min: 0, max: 40, initial: 15 },
    context: '某地居民用水：每月 20 吨以内每吨 3 元，超过 20 吨的部分每吨 4.5 元。',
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
    context: '以水位为例，界线设为 2 米。两次预测都比实测高 0.2 米。',
  },
  {
    id: 'growth-compare', demo: 'growth-compare', level: 'senior', title: '线性增长与指数增长', topic: '比较增长方式',
    definition: '线性增长每经过相同时间增加相同的数量；指数增长每经过相同时间乘以相同的倍数。两者起点相同时，前期的大小关系不一定保持到后期。',
    applications: '固定存款利息与按比例增长的利息、匀速增加的产量与按百分比增长的数量，都可以用来比较这两种增长方式。',
    boundary: '判断增长方式要看「增加多少」还是「乘以多少」。短期内看起来接近的两组数据，时间拉长后差距可能迅速变大。',
    example: '同样起点的两种增长',
    activity: '拖动时间，比较两种增长在各个时刻的数值，并记录两者大小关系发生变化的位置。',
    control: { label: '时间', unit: '月', min: 0, max: 24, initial: 6 },
    context: '方案甲：起始 100，每月增加 25。方案乙：起始 100，每月变为原来的 1.15 倍。',
  },
]

export const SECONDARY_CARD_IDS = SECONDARY_CARDS.map((card) => card.id)

export function findSecondaryCard(id) {
  return SECONDARY_CARDS.find((card) => card.id === id) || null
}

// 目录卡片上的引导问题、换情境练习与推理过程。
export const lessons = {
  'purchase-variables': {
    task: '初中', prompt: '同样写着 12，为什么不能直接相加？',
    question: '12 盒铅笔，每盒 6 支，另有 12 支散装。一共多少支？',
    answer: '把盒数换成支数，12 × 6 + 12 = 84 支。给每个数写上单位，才能发现哪些量能相加。',
  },
  'purchase-graph': {
    task: '初中', prompt: '从哪一个数量起，另一种报价更省？',
    question: '两条价格线在 30 件处相交。买第 31 件时，该看哪一个数？',
    answer: '在交点处总价相同。若报价规则不变，斜率较小的一方每多一件涨得更少，因而更便宜。',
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
}
