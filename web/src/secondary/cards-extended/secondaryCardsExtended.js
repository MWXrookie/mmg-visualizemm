// 中学区核心建模知识卡扩展模块（独立零冲突扩展，schema 完全兼容 ../catalog.js 的 SECONDARY_CARDS 与 lessons）
// 设计准绳：《MMG 知识卡片板块全局设计总纲》与课标先备门槛约束。
// - 学段严格区分：junior（初中 6 张）/ senior（高中 6 张），绝不越级塞入大学方法
// - 三维自由区分：light-concept（轻概念）/ contrast-counterexample（对照反例）/ modeling-tool（建模工具）
// - 通用知识卡可脱离特定课堂案例独立使用；换情境练习默认折叠、可跳过、不强制打分

export const SECONDARY_BANNED_WORDING = [
  '猜一猜',
  '猜测',
  '你真聪明',
  '是不是很神奇',
  '太棒了',
  '真厉害',
  '好棒',
  '哇塞',
  '很神奇',
  '一目了然',
  '显而易见',
  '众所周知',
  '不难发现',
]

// 大学阶段专属方法/术语护栏：中学区知识卡不得越级强塞
export const UNIVERSITY_FORBIDDEN_JARGON = [
  '梯度下降',
  '偏导数',
  '雅可比',
  '海森矩阵',
  '拉格朗日乘子',
  '马尔可夫链',
  '蒙特卡洛',
  '极大似然',
  '贝叶斯后验分布',
  '奇异值分解',
  '特征向量',
  '单纯形法',
  '拉普拉斯变换',
  '傅里叶变换',
  '主成分分析',
]

// 初中课标护栏：初中卡不出现高中及以上专属概念
export const JUNIOR_FORBIDDEN_JARGON = [
  '导数',
  '定积分',
  '对数函数',
  '条件概率公式',
  '全概率公式',
  '数学期望',
  '正态分布',
  '相关系数 r',
  '定义域',
  '闭区间',
  '古典概型',
  '量纲',
]

export const CARD_SHAPES = ['light-concept', 'contrast-counterexample', 'modeling-tool']

export const SECONDARY_EXTENDED_CARDS = [
  // ==================== 初中（6 张） ====================
  {
    id: 'central-tendency-outliers',
    demo: 'central-tendency-outliers',
    level: 'junior',
    title: '平均数、中位数与众数的选型',
    topic: '统计描述',
    cardShape: 'contrast-counterexample',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '七至八年级（数据的集中趋势）',
      prerequisites: ['算术平均数计算', '数据排序与中位数定义', '频数与众数概念'],
      avoidsUniversityMethods: true,
    },
    definition: '平均数把所有数据总和平均分摊，中位数是按大小排好后正中间的数，众数是出现次数最多的数。三者都能概括一组数据的集中位置，但对极端值的敏感程度不同。',
    applications: '估算总支出或总人数时常用平均数；描述收入、阅读时长等容易出现极高或极低值的数据时常用中位数；确定服装尺码、热门菜品备货量时常用众数。',
    boundary: '只要出现少数极端偏大或偏小的数据，平均数就会被明显拉向极端值一侧，此时单看平均数容易误判大多数个体的真实水平。',
    example: '加入 1 个极端值后的平均数与中位数',
    activity: '切换是否包含极端值，比较平均数和中位数的变化幅度。',
    options: ['不含极端值（9 人）', '加入 1 名 25 小时极端值（10 人）'],
    results: [
      { labels: ['平均数', '中位数'], values: [5, 5], unit: '小时', answer: '数据较均衡时，平均数与中位数均为 5 小时，两者一致。' },
      { labels: ['平均数', '中位数'], values: [7, 5], unit: '小时', answer: '仅加入 1 个 25 小时极端值，平均数被拉高到 7 小时，中位数仍为 5 小时。' },
    ],
    context: '教学模拟 / 示例数据：某社团 9 名成员一周阅读时长（单位：小时）为 3, 4, 4, 4, 5, 5, 6, 6, 8；第 10 名成员因备考突击读了 25 小时。',
    formulaSpecs: [
      {
        expression: 'x̄ = (x₁ + x₂ + … + xₙ) / n',
        symbols: [
          { symbol: 'x̄', meaning: '算术平均数', unit: '与原数据相同（如小时）' },
          { symbol: 'xᵢ', meaning: '第 i 个观测值', unit: '与原数据相同（如小时）' },
          { symbol: 'n', meaning: '数据个数', unit: '个（正整数）' },
        ],
        domain: 'n ≥ 1，且所有 xᵢ 使用同一单位和统计口径',
      },
    ],
    workedExample: {
      scenario: '比较加入极端值前后的阅读时长代表值',
      givens: ['原 9 人数据：3, 4, 4, 4, 5, 5, 6, 6, 8（小时）', '新增第 10 人：25 小时'],
      calculation: '原 9 人总和 45 小时，平均数 45 ÷ 9 = 5 小时，中位数（第 5 个）= 5 小时；加入 25 小时后总和 70 小时，平均数 70 ÷ 10 = 7 小时，中位数 = (5 + 5) ÷ 2 = 5 小时。',
      conclusion: '10 人中有 8 人低于 7 小时，平均数 7 小时不能代表多数成员，应改用中位数 5 小时。',
    },
    counterexample: {
      title: '被单个高值拉高的「平均水平」',
      setup: '某组 9 人阅读 3–8 小时，第 10 人阅读 25 小时。',
      wrongMove: '直接用平均数 7 小时作为「大多数成员的日常阅读时长」。',
      whyItFails: '平均数对总和负责，单个 25 小时的增量被分摊到所有人身上，把均值抬高了 2 小时，反而高于 80% 的成员。',
      correction: '先排序检查是否存在极端值；描述「多数人水平」时并列报告中位数与平均数。',
    },
    modelChoiceBoundary: {
      whenToUse: '需要从一组数据中选出一个代表值来概括集中位置时。',
      whenNotToUse: '只看集中趋势而忽略数据离散程度（波动大小）时，单靠三个量不足以比较稳定性。',
      alternative: '若需比较稳定性，应配合极差或偏离程度指标一起判断。',
    },
  },
  {
    id: 'range-and-spread',
    demo: 'range-and-spread',
    level: 'junior',
    title: '极差与数据波动',
    topic: '衡量离散',
    cardShape: 'light-concept',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '八年级（数据的波动程度）',
      prerequisites: ['最大值与最小值识别', '平均数计算'],
      avoidsUniversityMethods: true,
    },
    definition: '极差等于一组数据中的最大值减去最小值，用来快速衡量数据的跨度与波动范围。平均数相同的两组数据，波动程度可以相差很大。',
    applications: '比较两地昼夜温差、两名队员的比赛发挥稳定性、两台机器加工零件的尺寸跨度。',
    boundary: '极差只依赖最大值和最小值两个数，容易受单个异常读数影响；若要看全部数据的离散情况，不能只看极差。',
    example: '平均环数相同的两名队员',
    activity: '在平均环数与极差之间切换，比较两人的稳定程度。',
    options: ['看平均环数', '看极差（最大 − 最小）'],
    results: [
      { labels: ['甲', '乙'], values: [8, 8], unit: '环', answer: '两人 5 枪平均环数均为 8 环，单看均值分不出稳定性差异。' },
      { labels: ['甲', '乙'], values: [2, 5], unit: '环', answer: '甲极差 2 环（7–9 环），乙极差 5 环（5–10 环），甲发挥更平稳。' },
    ],
    context: '教学模拟 / 示例数据：甲 5 枪成绩（环）：8, 8, 8, 9, 7；乙 5 枪成绩（环）：5, 10, 6, 9, 10。',
    formulaSpecs: [
      {
        expression: 'R = x_max − x_min',
        symbols: [
          { symbol: 'R', meaning: '极差', unit: '与原数据相同（如环、℃）' },
          { symbol: 'x_max', meaning: '组内最大值', unit: '与原数据相同' },
          { symbol: 'x_min', meaning: '组内最小值', unit: '与原数据相同' },
        ],
        domain: '数据个数 n ≥ 2，且满足 R ≥ 0',
      },
    ],
    workedExample: {
      scenario: '比较甲、乙 5 次射击成绩的稳定性',
      givens: ['甲：8, 8, 8, 9, 7（环）', '乙：5, 10, 6, 9, 10（环）'],
      calculation: '甲平均数 = 40 ÷ 5 = 8 环，极差 = 9 − 7 = 2 环；乙平均数 = 40 ÷ 5 = 8 环，极差 = 10 − 5 = 5 环。',
      conclusion: '平均水平相同时，极差更小的甲波动范围更窄。',
    },
    counterexample: {
      title: '单个失误放大极差',
      setup: '丙 5 枪成绩为 9, 9, 9, 9, 4（环），极差同样为 9 − 4 = 5 环。',
      wrongMove: '因为丙与乙极差都是 5 环，就认为两人整体波动方式完全相同。',
      whyItFails: '极差只看两端，看不到中间数据的聚集情况：丙有 4 枪稳定在 9 环，乙则每次大幅起伏。',
      correction: '先用极差做快速筛查，发现极端点时再结合数据分布图或逐项偏差查看。',
    },
    modelChoiceBoundary: {
      whenToUse: '样本量较小、需要快速衡量整体跨度或检查是否超限时。',
      whenNotToUse: '存在孤立录入错误或需要精细衡量每个数据到均值的平均偏离时。',
      alternative: '需综合所有数据点时，可进一步计算各点与均值的偏离程度（如方差或标准差）。',
    },
  },
  {
    id: 'unit-dimensional-check',
    demo: 'unit-dimensional-check',
    level: 'junior',
    title: '比例、换算率与单位一致性检查',
    topic: '建模检验',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '七至九年级（比例与实际应用题）',
      prerequisites: ['分数乘除', '常见长度/时间/质量单位换算', '路程 = 速度 × 时间'],
      avoidsUniversityMethods: true,
    },
    definition: '列式计算时，不仅数字参与运算，单位也同步参与乘除约分。等号两边的单位必须一致，加减运算只能在完全相同的单位下进行。',
    applications: '行程问题中的千米/时与米/秒换算、配液浓度、材料密度与单价总价核算，都能用单位约分快速查出列式错误。',
    boundary: '数字算对但单位未统一，结果可能差出 60 倍或 1000 倍；单位约分后的结果若与目标量的单位不符，说明公式本身列反了。',
    example: '骑行速度计算中的时间单位换算',
    activity: '切换是否先统一时间单位，比较算出的数值与实际时速。',
    options: ['未统一时间单位（直接 6 ÷ 20）', '先换算为小时（6 ÷ (20/60)）'],
    results: [
      { labels: ['直接相除得数', '实际时速'], values: [0.3, 18], unit: '千米/时', answer: '6 千米 ÷ 20 分钟 = 0.3 千米/分钟，误写为千米/时会低估 60 倍。' },
      { labels: ['换算后计算', '实际时速'], values: [18, 18], unit: '千米/时', answer: '20 分钟 = 1/3 小时，6 ÷ (1/3) = 18 千米/时，单位与数值均自洽。' },
    ],
    context: '教学模拟 / 示例数据：某同学骑行 6 千米用时 20 分钟，需要以「千米/时」为单位汇报平均速度。',
    formulaSpecs: [
      {
        expression: 'v = s / t',
        symbols: [
          { symbol: 'v', meaning: '平均速度', unit: '千米/时（km/h）' },
          { symbol: 's', meaning: '路程', unit: '千米（km）' },
          { symbol: 't', meaning: '时间', unit: '小时（h），且 1 h = 60 min' },
        ],
        domain: 't > 0，代入前 s 与 t 的单位必须与目标速度单位匹配',
      },
    ],
    workedExample: {
      scenario: '用单位约分核对骑行平均速度',
      givens: ['路程 s = 6 千米', '用时 t = 20 分钟'],
      calculation: 't = 20 分钟 × (1 小时 / 60 分钟) = 1/3 小时；v = 6 千米 ÷ (1/3 小时) = 18 千米/时。',
      conclusion: '带着单位写式子，分钟与分钟约掉后剩下「千米/时」，可防止漏乘 60。',
    },
    counterexample: {
      title: '把「每分钟千米数」当成「每小时千米数」',
      setup: '路程 6 千米，用时 20 分钟。',
      wrongMove: '直接算 6 ÷ 20 = 0.3，随后顺手写上「0.3 千米/时」。',
      whyItFails: '0.3 千米/时意味着 1 小时只走 300 米，远慢于步行；错误根源在于时间仍为分钟却套了小时的单位。',
      correction: '先做单位一致性核对（目标单位是什么），再用换算因子 60 分钟 = 1 小时统一单位后再除。',
    },
    modelChoiceBoundary: {
      whenToUse: '任何涉及多物理量乘除、跨单位换算或复合指标（单价、速度、密度、能耗）的建模计算前。',
      whenNotToUse: '单位一致只能排除明显列式错误，无法替代对常数系数（如 1/2、π）是否正确的校验。',
      alternative: '完成单位一致性检查后，还需用边界特例（如 t 翻倍时 s 是否翻倍）核对比例系数。',
    },
  },
  {
    id: 'ordered-enumeration',
    demo: 'ordered-enumeration',
    level: 'junior',
    title: '有序分类与不重不漏枚举',
    topic: '方案计数',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '七至九年级（分类讨论与列举法）',
      prerequisites: ['整数加减乘除', '有序数对与表格记录'],
      avoidsUniversityMethods: true,
    },
    definition: '当可行方案数量有限时，先选定一个清晰的分类标准（如按最大面额或第一环节排序），再在每一类内按递增或递减顺序逐一列出，称为有序枚举。',
    applications: '凑整付款方案、值日排班组合、有限路线选择、比赛赛程安排，都可用有序分类确保既不重复也不遗漏。',
    boundary: '分类标准必须互不重叠、不漏情况；若方案总数达到成百上千，逐一枚举会过于繁琐，应改用规则归纳或分步乘法。',
    example: '用 1 元、2 元、5 元硬币凑出 7 元',
    activity: '对比无序硬凑与按 5 元枚数有序分类的计数结果。',
    options: ['无序硬凑（常见漏算）', '按 5 元枚数有序分类'],
    results: [
      { labels: ['5元1枚类', '5元0枚类'], values: [2, 3], unit: '种', answer: '不按顺序穷举时，5 元 0 枚类常漏掉全用 1 元的 (0,0,7) 或 (0,3,1)。' },
      { labels: ['5元1枚类', '5元0枚类'], values: [2, 4], unit: '种', answer: '固定 5 元枚数后按 2 元枚数递减排齐：2 + 4 = 6 种，不重不漏。' },
    ],
    context: '教学模拟 / 示例数据：现有足量 1 元、2 元、5 元硬币（每种可取 0 枚），需要凑出恰好 7 元，求不同硬币枚数组合数。',
    formulaSpecs: [
      {
        expression: '5a + 2b + c = 7',
        symbols: [
          { symbol: 'a', meaning: '5 元硬币枚数', unit: '枚（非负整数）' },
          { symbol: 'b', meaning: '2 元硬币枚数', unit: '枚（非负整数）' },
          { symbol: 'c', meaning: '1 元硬币枚数', unit: '枚（非负整数）' },
        ],
        domain: 'a 只能取 0 或 1，确定 a 与 b 后 c = 7 − 5a − 2b ≥ 0 唯一确定',
      },
    ],
    workedExample: {
      scenario: '按最大面额 a 分类枚举 5a + 2b + c = 7 的全部非负整数解',
      givens: ['面额：5 元、2 元、1 元', '目标金额：7 元'],
      calculation: '类 1（a = 1）：余 2 元，b 可取 1, 0 → (1,1,0), (1,0,2)，共 2 种；类 2（a = 0）：余 7 元，b 可取 3, 2, 1, 0 → (0,3,1), (0,2,3), (0,1,5), (0,0,7)，共 4 种。合计 2 + 4 = 6 种。',
      conclusion: '从系数最大的变量开始分类，能最快缩小分支数并锁定边界。',
    },
    counterexample: {
      title: '把「2+5」和「5+2」算作两种，或漏掉取 0 的边界',
      setup: '求凑出 7 元的硬币组合数。',
      wrongMove: '想到一个写一个，既把 (1枚5元, 1枚2元) 按顺序写了两次，又漏了 7 枚 1 元。',
      whyItFails: '缺少统一的有序表示 (a, b, c)，既无法检验重复，也无法确认何时结束。',
      correction: '先约定有序记录格式 (a, b, c)，再按 a 从大到小、b 从大到小依次列出，最后逐项回代核对总和为 7 元。',
    },
    modelChoiceBoundary: {
      whenToUse: '约束条件含非负整数限制且可行方案数在几十种以内时。',
      whenNotToUse: '方案规模极大（如上万种）或变量连续取值时。',
      alternative: '规模较大时先枚举小规模找规律，或用列表法、树状图等方法归纳计数（以及高中将学的计数原理）。',
    },
  },
  {
    id: 'frequency-probability-estimate',
    demo: 'frequency-probability-estimate',
    level: 'junior',
    title: '频率稳定性与概率估计',
    topic: '随机现象',
    cardShape: 'contrast-counterexample',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '九年级（用频率估计概率）',
      prerequisites: ['分数与百分数', '频数与频率定义'],
      avoidsUniversityMethods: true,
    },
    definition: '在相同条件下重复试验，事件发生的次数与总试验次数之比叫频率。试验次数较少时频率起伏很大；当重复次数足够大时，频率会逐渐稳定在某个常数附近，可用这个稳定值估计概率。',
    applications: '估计种子发芽率、工厂零件合格率、投篮命中率、降雨出现比例等无法靠对称性直接算出的概率问题。',
    boundary: '「大样本下频率趋稳」不代表下一次必然发生某种结果；同样，仅凭几次或十几次试验的频率就下概率结论并不可靠。',
    example: '抛均匀硬币 10 次与 500 次的正面频率',
    activity: '切换试验次数，比较试验频率与理论概率 50% 的偏差。',
    options: ['小样本（10 次试验）', '大样本（500 次试验）'],
    results: [
      { labels: ['试验频率', '理论概率'], values: [70, 50], unit: '%', threshold: 50, answer: '10 次中出现 7 次正面（70%），偏离 20 个百分点，不能据此判断硬币不均匀。' },
      { labels: ['试验频率', '理论概率'], values: [49.2, 50], unit: '%', threshold: 50, answer: '500 次中出现 246 次正面（49.2%），与 50% 仅差 0.8 个百分点。' },
    ],
    context: '教学模拟 / 示例数据：对一枚质地均匀的硬币在相同条件下重复抛掷，对比 10 次与 500 次的正面出现频率。',
    formulaSpecs: [
      {
        expression: 'f = m / n',
        symbols: [
          { symbol: 'f', meaning: '事件发生的频率', unit: '无单位（常用 % 表示）' },
          { symbol: 'm', meaning: '事件发生的次数（频数）', unit: '次（0 ≤ m ≤ n）' },
          { symbol: 'n', meaning: '相同条件下的总试验次数', unit: '次（正整数）' },
        ],
        domain: '0 ≤ f ≤ 1，每次试验须在相同条件下重复进行且互不影响',
      },
    ],
    workedExample: {
      scenario: '对比不同试验规模下的频率偏差',
      givens: ['10 次试验正面 7 次', '500 次试验正面 246 次', '理论概率 50%'],
      calculation: '小样本频率 = 7 ÷ 10 = 70%，偏差 +20 个百分点；大样本频率 = 246 ÷ 500 = 49.2%，偏差 −0.8 个百分点。',
      conclusion: '试验次数足够大时，偶然波动被摊薄，频率更接近真实概率。',
    },
    counterexample: {
      title: '连出 4 次正面后认为「第 5 次一定出反面」',
      setup: '抛均匀硬币前 4 次均为正面。',
      wrongMove: '认为为了把频率拉回 50%，第 5 次出现反面的概率会大于 50%。',
      whyItFails: '硬币没有记忆，第 5 次抛掷与前 4 次互不影响，正反面概率仍各为 50%；频率趋稳靠的是后续大量试验稀释前期偏差，而不是单次补偿。',
      correction: '区分「单次试验的概率」与「大量重复后的频率均值」，不把总体趋势强加到下一次结果。',
    },
    modelChoiceBoundary: {
      whenToUse: '对象不具备等可能对称性（如发芽率、合格率），只能通过重复观测估计概率时。',
      whenNotToUse: '试验条件在过程中发生变化（如机器磨损、天气突变）或样本量极小时。',
      alternative: '若试验结果有限且等可能（如均匀骰子、抽签），可直接用列举法（等可能事件的概率）计算理论概率。',
    },
  },
  {
    id: 'quadratic-domain-extremum',
    demo: 'quadratic-domain-extremum',
    level: 'junior',
    title: '二次函数最值与现实取值范围约束',
    topic: '函数建模',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '初中',
      gradeBand: '九年级（二次函数实际应用）',
      prerequisites: ['二次函数顶点式', '开口方向与增减性', '一元一次不等式求自变量范围'],
      avoidsUniversityMethods: true,
    },
    definition: '二次函数 y = a(x − h)² + k 在顶点 x = h 处取得抛物线的全局最值。但在实际建模中，自变量 x 受场地、预算或成本限制只能在范围 x_min ≤ x ≤ x_max 内取值，必须先检查对称轴是否落在这个取值范围内。',
    applications: '围栏最大面积、商品定价最大利润、投篮或喷泉抛物线高度评估。',
    boundary: '如果对称轴 x = h 落在可行取值范围之外，顶点对应的解在现实中不可行，此时最值只能在可行范围的端点处取得。',
    example: '20 米篱笆靠墙围矩形花圃的最大面积',
    activity: '切换场地对花圃宽度的限制，比较顶点面积与实际可行最大面积。',
    options: ['宽允许 1–8 米（含对称轴 x=5）', '宽限 1–3 米（不含对称轴）'],
    results: [
      { labels: ['顶点面积 S(5)', '范围内最大面积'], values: [50, 50], unit: '平方米', answer: 'x = 5 米满足 1 ≤ x ≤ 8，顶点解可行，最大面积为 50 平方米。' },
      { labels: ['顶点面积 S(5)', '范围内最大面积'], values: [50, 42], unit: '平方米', answer: 'x = 5 米超出 1 ≤ x ≤ 3，函数在 1 ≤ x ≤ 3 内随 x 增大而增大，最大面积在端点 x = 3 处取得：42 平方米。' },
    ],
    context: '教学模拟 / 示例数据：用 20 米篱笆靠墙围矩形花圃（宽 x 米，长 20 − 2x 米），面积 S(x) = x(20 − 2x) = −2(x − 5)² + 50。',
    formulaSpecs: [
      {
        expression: 'S(x) = x(20 − 2x) = −2(x − 5)² + 50',
        symbols: [
          { symbol: 'x', meaning: '矩形花圃垂直于墙的宽', unit: '米（m）' },
          { symbol: '20 − 2x', meaning: '矩形花圃平行于墙的长', unit: '米（m）' },
          { symbol: 'S(x)', meaning: '花圃面积', unit: '平方米（m²）' },
        ],
        domain: '基本几何约束 0 < x < 10；叠加场地限制后按实际取值范围 x_min ≤ x ≤ x_max 截取',
      },
    ],
    workedExample: {
      scenario: '对比对称轴在取值范围内与范围外时的最大面积',
      givens: ['篱笆总长 20 米', '面积公式 S(x) = −2(x − 5)² + 50', '受限范围 1 ≤ x ≤ 3（单位：米）'],
      calculation: '抛物线开口向下，对称轴 x = 5 在 1 ≤ x ≤ 3 右侧，故在 1 ≤ x ≤ 3 内随 x 增大而增大；代入右端点 x = 3，得长 20 − 6 = 14 米，S(3) = 3 × 14 = 42 平方米。',
      conclusion: '求实际问题最值必须先写自变量取值范围，再判断对称轴与范围的位置关系。',
    },
    counterexample: {
      title: '忽略场地宽度上限直接报顶点值',
      setup: '通道限制花圃宽度不能超过 3 米（x ≤ 3）。',
      wrongMove: '配方得到顶点 (5, 50) 后，直接作答「最大面积 50 平方米」。',
      whyItFails: 'x = 5 米会占掉 2 米通道，方案根本无法施工。',
      correction: '每次配出顶点后，先把 x = h 与现实自变量取值范围比对；若不在范围内，改为比较两端点处的函数值。',
    },
    modelChoiceBoundary: {
      whenToUse: '目标量可表示为单个决策变量的二次函数且具有明确上下界约束时。',
      whenNotToUse: '变量之间是线性关系或涉及多个相互制约的变量时。',
      alternative: '线性单变量最值直接看取值范围端点；多变量线性约束问题可借助可行域分析。',
    },
  },

  // ==================== 高中（6 张） ====================
  {
    id: 'linear-trend-and-residual',
    demo: 'linear-trend-and-residual',
    level: 'senior',
    title: '散点趋势、经验直线与残差检查',
    topic: '数据拟合',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高一至高二（成对数据的统计分析）',
      prerequisites: ['一次函数图像与斜率', '平面直角坐标系散点图', '绝对值与平方运算'],
      avoidsUniversityMethods: true,
    },
    definition: '面对带有随机波动的观测散点，经验直线用来刻画整体的线性趋势。第 i 个观测点的残差 eᵢ = yᵢ − ŷᵢ 按「实测值 − 预测值」计算（正值表示实测高于预测、模型估低，负值表示模型估高；注意与「预测/估计值 − 实测值」的误差口径方向相反，读数前须先核对减法顺序）；直接把各点残差相加会因正负相抵而掩盖大偏差，因此常先平方再求和（残差平方和 SSE）衡量整体贴合度，并结合残差正负分布检查拟合是否偏斜。',
    applications: '分析学习时长与完成题数、气温与日用电量、弹簧拉力与伸长量等近似呈直线关系的观测数据。',
    boundary: '只穿过首尾两点的直线往往会牺牲中间点的拟合质量；若残差按横坐标呈现明显的「先正后负再正」弯曲规律，说明数据本身可能不是线性关系。',
    example: '首尾连线与顾及全部 5 点的经验直线对比',
    activity: '切换两条备选直线或拖动斜率、截距滑块，观察各点残差与 SSE 的变化。',
    options: ['首尾连线 A（y = 3.75x + 2.25）', '整体经验直线 B（y = 3.5x + 2.5）'],
    results: [
      { labels: ['首尾连线 A', '整体直线 B'], values: [5.375, 3.5], unit: '道²', answer: '首尾连线 A（y = 3.75x + 2.25）强行过首尾两点，第 4 点残差达 −2.25 道，SSE = 5.375 道²。' },
      { labels: ['首尾连线 A', '整体直线 B'], values: [5.375, 3.5], unit: '道²', answer: '整体经验直线 B（y = 3.5x + 2.5）最大 |eᵢ| 为 1.50 道，SSE 降至 3.50 道²，整体更均衡。' },
    ],
    context: '教学模拟 / 示例数据：5 组示例观测数据 (学习小时 x, 完成题数 y)：(1,6), (2,10), (3,13), (4,15), (5,21)。对比首尾连线 A（y = 3.75x + 2.25）与整体直线 B（y = 3.5x + 2.5）。',
    formulaSpecs: [
      {
        expression: 'eᵢ = yᵢ − ŷᵢ，SSE = Σ eᵢ²',
        symbols: [
          { symbol: 'eᵢ', meaning: '第 i 个观测点的残差（eᵢ > 0 表示实测高于预测，eᵢ < 0 表示实测低于预测）', unit: '与 y 相同（如道）' },
          { symbol: 'yᵢ', meaning: '第 i 个实测值', unit: '与 y 相同（如道）' },
          { symbol: 'ŷᵢ', meaning: '直线在 xᵢ 处的预测值', unit: '与 y 相同（如道）' },
          { symbol: 'Σ', meaning: '求和符号（把所有 i 对应的项相加）', unit: '运算符号' },
          { symbol: 'SSE', meaning: '残差平方和', unit: 'y 单位的平方（如道²）' },
        ],
        domain: '观测对数 n ≥ 3，且散点图整体大致呈直线分布',
      },
    ],
    workedExample: {
      scenario: '逐点计算并对比两条备选直线的残差',
      givens: ['数据：(1,6), (2,10), (3,13), (4,15), (5,21)', '直线 A：y = 3.75x + 2.25', '直线 B：y = 3.5x + 2.5'],
      calculation: '直线 A 残差依次为 0, +0.25, −0.5, −2.25, 0，SSE = 0 + 0.0625 + 0.25 + 5.0625 + 0 = 5.375 道²；直线 B 残差依次为 0, +0.5, 0, −1.5, +1.0，SSE = 0 + 0.25 + 0 + 2.25 + 1.0 = 3.50 道²。',
      conclusion: '直线 B 虽然不强求经过第 5 个点，但使全部观测点的整体残差平方和显著下降。',
    },
    counterexample: {
      title: '用两个端点直接定直线',
      setup: '5 个观测点中有轻微随机波动，第 5 个点略偏高。',
      wrongMove: '直接用 (1, 6) 和 (5, 21) 两点求直线方程并当作整体趋势。',
      whyItFails: '端点本身的随机误差会被整条直线放大并传递到中间点，导致中间点残差系统性偏负。',
      correction: '先画散点图观察整体走向，再用全部点的残差平方和与残差正负分布综合比较模型。',
    },
    modelChoiceBoundary: {
      whenToUse: '散点图呈现近似直线趋势，需要从多条备选直线中定量比较贴合度时。',
      whenNotToUse: '散点明显呈抛物线、指数加速或周期起伏时，强行套直线会产生系统性残差模式。',
      alternative: '先检查残差图；若残差呈弯曲规律，应改用二次、指数或周期模型。',
    },
  },
  {
    id: 'extrapolation-boundary',
    demo: 'extrapolation-boundary',
    level: 'senior',
    title: '内插与外推的适用边界',
    topic: '预测判断',
    cardShape: 'contrast-counterexample',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高一至高二（函数模型的应用与检验）',
      prerequisites: ['一次函数与分段函数', '定义域与实际背景约束'],
      avoidsUniversityMethods: true,
    },
    definition: '利用已有数据区间内部的规律估计区间内未知点的值叫内插；把规律延伸到已有观测区间之外进行预测叫外推。外推隐含着「原有变化机制在区间外仍然不变」的强假设。',
    applications: '人口与销量趋势预测、气温随海拔变化估算、青少年生长曲线与材料冷却过程建模。',
    boundary: '观测区间内拟合得很好的直线或曲线，一旦超出原区间，遇到饱和上限、物理下限或阶段转折时，外推误差会迅速放大甚至得出荒谬值。',
    example: '青少年身高线性模型的内插与外推',
    activity: '切换预测年龄，比较区间内插与区间外推的偏差。',
    options: ['区间内插（13 岁）', '区间外推（30 岁）'],
    results: [
      { labels: ['线性预测', '模拟参考'], values: [158, 159], unit: '厘米', answer: '（教学模拟）13 岁在观测区间 [10, 16] 内，线性预测与模拟参考仅差 1 厘米。' },
      { labels: ['线性预测', '模拟参考'], values: [260, 178], unit: '厘米', answer: '（教学模拟）外推到 30 岁得出 260 厘米，比成年趋稳参考 178 厘米偏高 82 厘米，因忽略了成年后停止增高的规律。' },
    ],
    context: '教学模拟 / 示例数据：根据某男生 10–16 岁身高模拟观测数据拟合出近似公式 h(t) = 6t + 80（单位：厘米，t 为年龄），成年后身高趋稳参考值取 178 厘米。',
    formulaSpecs: [
      {
        expression: 'h(t) = 6t + 80',
        symbols: [
          { symbol: 't', meaning: '年龄', unit: '岁' },
          { symbol: 'h(t)', meaning: '预测身高', unit: '厘米（cm）' },
          { symbol: '6', meaning: '生长期年均增高速率', unit: '厘米/岁' },
        ],
        domain: '仅适用于生长期观测区间 10 ≤ t ≤ 16，不可直接外推至成年阶段',
      },
    ],
    workedExample: {
      scenario: '对比 13 岁内插与 30 岁外推结果',
      givens: ['拟合式 h(t) = 6t + 80（适用 10 ≤ t ≤ 16）', '教学模拟参考值：13 岁 159 厘米，30 岁成年趋稳参考 178 厘米'],
      calculation: '内插：h(13) = 6 × 13 + 80 = 158 厘米（误差 −1 厘米）；外推：h(30) = 6 × 30 + 80 = 260 厘米（误差 +82 厘米）。',
      conclusion: '同一公式在区间内准确、在区间外失效，报告预测时必须写明适用范围。',
    },
    counterexample: {
      title: '用前 5 分钟降温速率线性外推 20 分钟水温',
      setup: '室温 25 ℃ 下，热水前 5 分钟从 85 ℃ 降到 65 ℃（每分钟降 4 ℃）。',
      wrongMove: '直接外推第 20 分钟水温为 85 − 4 × 20 = 5 ℃。',
      whyItFails: '自然冷却的水温不可能低于室温 25 ℃；越接近室温，降温速率越慢，线性机制在后期失效。',
      correction: '外推前先检查物理上下限与饱和机制，超过原观测区间时明确标注「外推假设」或改用带上限/下限的模型。',
    },
    modelChoiceBoundary: {
      whenToUse: '需要评估一个经验模型能否用于未来时段或未观测区间的预测时。',
      whenNotToUse: '已明确存在规律中途拐弯（如遇到上限或规则变化）或政策突变，却仍不做修正直接外推时。',
      alternative: '做短期外推时应结合留出检验点评估误差，并给出机制边界说明。',
    },
  },
  {
    id: 'conditional-probability-base-rate',
    demo: 'conditional-probability-base-rate',
    level: 'senior',
    title: '条件概率与基率效应',
    topic: '随机决策',
    cardShape: 'contrast-counterexample',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高二（条件概率与全概率思想）',
      prerequisites: ['概率基本性质', '列联表与自然频数统计'],
      avoidsUniversityMethods: true,
    },
    definition: '条件概率 P(A|B) 表示在事件 B 已经发生的条件下事件 A 发生的概率。P(A|B) 与 P(B|A) 方向相反，数值通常不相等；当背景发生率（基率）很低时，即便检测准确率很高，阳性结果中误报仍可能占多数。',
    applications: '校园健康快筛解读、工厂质检复核、垃圾邮件或异常交易告警的误报评估。',
    boundary: '把「患病时检出阳性的比例 P(阳性|患病)」直接当成「阳性时真正患病的比例 P(患病|阳性)」，是统计推理中最常见的方向混淆错误。',
    example: '1000 人校园流感快筛的真阳性与误报',
    activity: '切换条件方向，对比 P(阳性|患病) 与 P(患病|阳性) 的巨大差异。',
    options: ['患病条件下检出阳性 P(阳性|患病)', '阳性条件下真正患病 P(患病|阳性)'],
    results: [
      { labels: ['检出阳性', '漏检阴性'], values: [90, 10], unit: '%', answer: '20 名真患者中，有 18 人被检出阳性，真患者检出率（灵敏度）为 90%。' },
      { labels: ['真正患病', '健康误报'], values: [26.9, 73.1], unit: '%', answer: '67 名阳性者中仅 18 人真患病（26.9%），其余 49 人为健康误报（73.1%）。' },
    ],
    context: '教学模拟 / 示例数据：某校 1000 人参与快筛：实际患病率 2%（20 人患病，980 人健康）；试纸对患者检出率 90%，对健康人误报率 5%。',
    formulaSpecs: [
      {
        expression: 'P(A|B) = n(A ∩ B) / n(B)',
        symbols: [
          { symbol: 'P(A|B)', meaning: '在 B 发生条件下 A 的概率', unit: '不带单位（0 到 1 或 %）' },
          { symbol: 'n(A ∩ B)', meaning: 'A 与 B 同时发生的频数', unit: '人（或件）' },
          { symbol: 'n(B)', meaning: '条件事件 B 发生的频数', unit: '人（或件）' },
        ],
        domain: 'n(B) > 0；列 1000 人自然频数表可直接核对分子与分母所属人群',
      },
    ],
    workedExample: {
      scenario: '用 1000 人自然频数表拆解快筛阳性结果',
      givens: ['总人数 1000 人，患病率 2% → 20 人患病、980 人健康', '真患者检出率 90%，健康人误报率 5%'],
      calculation: '真阳性 = 20 × 90% = 18 人；假阳性 = 980 × 5% = 49 人；总阳性 = 18 + 49 = 67 人；故 P(患病|阳性) = 18 ÷ 67 ≈ 26.9%。',
      conclusion: '健康基数高达 980 人，即使 5% 的低误报率也会产生 49 例假阳性，压过 18 例真阳性。',
    },
    counterexample: {
      title: '看见「90% 检出率」就断定阳性者有九成患病',
      setup: '某人快筛呈阳性，试纸说明书写着「真患者检出率（灵敏度）90%，误报率 5%」。',
      wrongMove: '直接认为自己患病的概率是 90%（或 95%）。',
      whyItFails: '忽略了人群整体患病率只有 2%（基率很低），把分母从「全体阳性者 67 人」错换成了「全体患者 20 人」。',
      correction: '先列出 2×2 自然频数表，把条件事件对应的人群总数放进分母，再决定是否需要二次复检。',
    },
    modelChoiceBoundary: {
      whenToUse: '需要根据检测、告警或观测迹象反向推断真实状态，且背景发生率偏高或偏低时。',
      whenNotToUse: '只知道单向检出率却完全缺少人群基率估计时，无法直接算出反向概率。',
      alternative: '缺少精确基率时，可代入高中低三档基率做情景对照，说明结论对基率的敏感性。',
    },
  },
  {
    id: 'expected-value-vs-risk',
    demo: 'expected-value-vs-risk',
    level: 'senior',
    title: '数学期望与单次风险权衡',
    topic: '决策建模',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高二（离散型随机变量的均值与方差）',
      prerequisites: ['概率分布列', '加权平均计算'],
      avoidsUniversityMethods: true,
    },
    definition: '离散型随机变量的数学期望 E(X) 是各可能结果按概率加权的平均值，反映大量独立重复后的平均水平。但现实决策往往只执行一次，必须同时权衡期望收益与最坏情况下的可承受风险。',
    applications: '校园义卖备货、活动雨天保险选择、小额创业或竞赛策略中的收益—风险取舍。',
    boundary: '期望高并不自动意味着方案更优：如果方案只执行一次，且最坏亏损超出预算底线，即使期望略高也不应盲目采用。',
    example: '校园义卖日的稳健备货与激进备货',
    activity: '在数学期望与雨天最坏收益之间切换，比较两个方案的取舍。',
    options: ['比较数学期望（长期均值）', '比较雨天最坏收益'],
    results: [
      { labels: ['方案甲（稳健）', '方案乙（激进）'], values: [96, 98], unit: '元', answer: '按晴天 0.7、雨天 0.3 计算，方案乙期望仅比方案甲高 2 元（98 元 vs 96 元）。' },
      { labels: ['方案甲（稳健）', '方案乙（激进）'], values: [40, -140], unit: '元', threshold: 0, answer: '若遇雨天，方案甲仍赚 40 元，方案乙却净亏 140 元，单次执行风险悬殊。' },
    ],
    context: '教学模拟 / 示例数据：义卖日晴天概率 0.7、雨天概率 0.3。方案甲：晴赚 120 元、雨赚 40 元；方案乙：晴赚 200 元、雨亏 140 元。',
    formulaSpecs: [
      {
        expression: 'E(X) = Σ xᵢ · pᵢ',
        symbols: [
          { symbol: 'E(X)', meaning: '随机变量 X 的数学期望', unit: '与结果 xᵢ 相同（如元）' },
          { symbol: 'xᵢ', meaning: '第 i 种情景下的收益或损失', unit: '元（亏损取负值）' },
          { symbol: 'pᵢ', meaning: '第 i 种情景发生的概率', unit: '不带单位（0 ≤ pᵢ ≤ 1）' },
          { symbol: 'Σ', meaning: '求和符号（把所有 i 对应的项相加）', unit: '运算符号' },
        ],
        domain: '所有不重叠、无遗漏的可能结果的概率之和 Σ pᵢ = 1',
      },
    ],
    workedExample: {
      scenario: '计算两套备货方案的期望收益并核对最坏亏损',
      givens: ['P(晴) = 0.7，P(雨) = 0.3', '甲：(120, 40) 元；乙：(200, −140) 元'],
      calculation: 'E(甲) = 0.7 × 120 + 0.3 × 40 = 84 + 12 = 96 元；E(乙) = 0.7 × 200 + 0.3 × (−140) = 140 − 42 = 98 元。',
      conclusion: '方案乙为多挣 2 元期望收益，承担了 140 元亏损风险；若班费不能承受亏损，应选方案甲。',
    },
    counterexample: {
      title: '只按期望大小拍板一次性高风险方案',
      setup: '班费底线要求义卖不能亏损，方案乙期望 98 元略高于方案甲 96 元。',
      wrongMove: '仅因 98 > 96 就选择方案乙。',
      whyItFails: '数学期望刻画的是多次重复后的平均结果，而义卖只办一天，有 30% 概率触发 −140 元亏损，违背资金底线。',
      correction: '决策表同时列出期望值、最坏情景与亏损概率，先用风险底线筛掉不可承受方案，再比较期望。',
    },
    modelChoiceBoundary: {
      whenToUse: '面临不确定情景，需要在多个有限结果方案之间做定量权衡时。',
      whenNotToUse: '各情景概率完全拍脑袋估计且未做敏感性检查时。',
      alternative: '对概率把握不大时，可画出「晴天概率从 0 到 1 变化」的期望对照线，找出两方案的盈亏转折概率。',
    },
  },
  {
    id: 'correlation-not-causation',
    demo: 'correlation-not-causation',
    level: 'senior',
    title: '相关性与因果关系的区分',
    topic: '归因判断',
    cardShape: 'contrast-counterexample',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高二（成对数据相关性与统计归因）',
      prerequisites: ['散点图与正负相关判断', '控制变量思想'],
      avoidsUniversityMethods: true,
    },
    definition: '两个变量同步增大或同步减小，说明它们之间存在相关性；但这并不意味着其中一个导致了另一个。常见原因之一是存在未被观测的第三变量（背后共同起作用的第三因素），同时驱动了两者变化。',
    applications: '解读社会调查、校园学习习惯与成绩统计、消费与气象数据，避免把伴随现象当成干预手段。',
    boundary: '仅凭观测数据的高度相关不能直接下因果结论；判断因果需要结合机理分析，或在控制第三变量的条件下做对照比较。',
    example: '冷饮销量与海滩救生次数的控制变量对照',
    activity: '切换跨气温对比与固定 34 ℃ 控制变量对比，观察结论如何改变。',
    options: ['跨气温对比（22℃ vs 34℃）', '固定 34℃ 控制变量对比'],
    results: [
      { labels: ['22℃ 救生次数', '34℃ 救生次数'], values: [2, 14], unit: '次/天', answer: '34 ℃ 时冷饮销量（480 杯）与救生次数（14 次）同时高于 22 ℃（120 杯、2 次），呈现强正相关。' },
      { labels: ['34℃ 正常售卖', '34℃ 限售冷饮'], values: [14, 13], unit: '次/天', answer: '（教学模拟）固定气温为 34 ℃ 后，限售冷饮使销量降为 180 杯，救生次数按预设扰动（0 或 −1 次，由限售档位奇偶性决定）记为 13 次；模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果。' },
    ],
    context: '教学模拟 / 示例数据：假设某海滨城市记录了 22 ℃ 凉爽日、34 ℃ 正常酷暑日与 34 ℃ 限售冷饮日的冷饮销量及海滩救生出动次数（固定 34 ℃ 限售数据含预设的 0 或 −1 次扰动，模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果）。',
    formulaSpecs: [
      {
        expression: 'Z → X 且 Z → Y  ⇏  X → Y',
        symbols: [
          { symbol: 'X', meaning: '观测变量一（如冷饮日销量）', unit: '杯/天' },
          { symbol: 'Y', meaning: '观测变量二（如救生出动次数）', unit: '次/天' },
          { symbol: 'Z', meaning: '第三变量（背后共同起作用的第三因素，如日最高气温）', unit: '℃' },
        ],
        domain: '验证 X 对 Y 的因果作用时，须在 Z 相同或受控的组内比较 Y 的变化',
      },
    ],
    workedExample: {
      scenario: '教学模拟：按气温分层演示冷饮销量与救生次数的混杂变量关系',
      givens: ['教学模拟数据：22 ℃ 冷饮 120 杯、救生 2 次', '34 ℃ 正常：冷饮 480 杯、救生 14 次', '34 ℃ 限售：冷饮 180 杯、救生 13 次（含预设的 0 或 −1 次扰动，由限售档位奇偶性决定）'],
      calculation: '不分层时救生次数随冷饮增加从 2 次升至 14 次（+12 次）；在教学模拟中固定 34 ℃ 后冷饮减少 300 杯，救生次数仅因预设扰动变化 −1 次（14 → 13 次）。',
      conclusion: '该教学模拟中「气温升高导致下海人数剧增」是预设的共同驱动因素；注意模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果。',
    },
    counterexample: {
      title: '凭相关系数高直接出台干预措施',
      setup: '教学模拟：示例数据显示冷饮销量与海滩救生次数高度正相关。',
      wrongMove: '建议海滩禁止售卖冷饮以降低救生出动次数。',
      whyItFails: '切断非因果的相关变量无法消除真正驱动因素（高温与下海人流）。',
      correction: '看到高相关时先列出可能的第三变量，通过分层对照或小范围控制变量试验检验因果方向。',
    },
    modelChoiceBoundary: {
      whenToUse: '从观测统计结果中提出解释或制定干预建议前，必须先做相关与因果区分。',
      whenNotToUse: '若目标仅仅是用易测变量 X 预测难以直测的 Y（且环境机制不变），相关关系本身可用于预测，但仍不可当作干预依据。',
      alternative: '需要确认干预效果时，应设计控制变量对照或分层抽样比较。',
    },
  },
  {
    id: 'discrete-vs-continuous-rounding',
    demo: 'discrete-vs-continuous-rounding',
    level: 'senior',
    title: '连续近似与离散取整检验',
    topic: '模型落地',
    cardShape: 'modeling-tool',
    usageScope: 'general',
    curriculum: {
      stage: '高中',
      gradeBand: '高一至高二（不等式与整数规划思想）',
      prerequisites: ['一元一次不等式', '向上取整与向下取整', '约束可行性检验'],
      avoidsUniversityMethods: true,
    },
    definition: '建模求解时常先把人数、车辆、箱数当作连续实数算出理论解，再取整落地。但现实中的取整方向由约束的不等号决定，不能一律按「四舍五入」处理，取整后必须代回全部约束重新验算。',
    applications: '研学租车数量、教室座位编排、物资装箱与预算内最大采购件数核算。',
    boundary: '「至少满足」类下界约束（如全员有座）通常要向上取整；「不能超过」类上界约束（如不超预算）通常要向下取整；多约束并存时甚至需要检查相邻多个整数点。',
    example: '135 人研学租用 32 座大巴的取整检验',
    activity: '切换四舍五入与向上取整方案，检验最大载客量是否满足 135 人约束。',
    options: ['四舍五入取 4 辆', '向上取整取 5 辆'],
    results: [
      { labels: ['4 辆最大载客', '研学总人数'], values: [128, 135], unit: '人', threshold: 135, answer: '4 辆最多载 128 人，少载 7 人，违反全员乘车约束，方案不可行。' },
      { labels: ['5 辆最大载客', '研学总人数'], values: [160, 135], unit: '人', threshold: 135, answer: '向上取整取 5 辆可载 160 人，满足约束，实际租金按 5 × 800 = 4000 元核算。' },
    ],
    context: '教学模拟 / 示例数据：135 名师生参加研学，每辆大巴限载 32 人，单车租金 800 元。连续计算得 x = 135 ÷ 32 ≈ 4.22 辆。',
    formulaSpecs: [
      {
        expression: '32x ≥ 135  ⇒  x = ⌈135 / 32⌉ = 5',
        symbols: [
          { symbol: 'x', meaning: '租用大巴数量', unit: '辆（正整数）' },
          { symbol: '32', meaning: '单车最大载客量', unit: '人/辆' },
          { symbol: '⌈u⌉', meaning: '不小于 u 的最小整数（向上取整）', unit: '不带单位的整数' },
        ],
        domain: 'x 为正整数；若约束为上界型（如 18x ≤ 100），则应改用向下取整 ⌊100/18⌋ = 5',
      },
    ],
    workedExample: {
      scenario: '比较四舍五入与按约束取整的可行性及费用',
      givens: ['总人数 135 人，单车载客 32 人，单车租金 800 元'],
      calculation: '连续解 x = 135 ÷ 32 = 4.21875 辆；代回 4 辆：4 × 32 = 128 < 135（不可行）；代回 5 辆：5 × 32 = 160 ≥ 135（可行），总租金 5 × 800 = 4000 元。',
      conclusion: '离散问题不能只看小数点后第一位四舍五入，必须以约束可行性为第一准则。',
    },
    counterexample: {
      title: '用连续解 4.22 辆直接乘租金或四舍五入为 4 辆',
      setup: '135 人租 32 座大巴，单车 800 元。',
      wrongMove: '按四舍五入报 4 辆（3200 元），或按连续解报 (135 ÷ 32) × 800 = 3375 元。',
      whyItFails: '大巴不能租 0.22 辆；租 4 辆会让 7 名师生没有座位，3200 元与 3375 元都不是可执行预算。',
      correction: '先明确决策变量是否必须取整，按约束不等号方向取整并代回核对全部约束与总费用。',
    },
    modelChoiceBoundary: {
      whenToUse: '决策变量为人数、车辆、件数、班次等不可分割的离散量时。',
      whenNotToUse: '大批量连续物资（如吨级散装原料、小时级连续时长）且误差在允许范围内时，可直接使用连续解。',
      alternative: '若同时存在多个整数变量与多条约束，应在小数解附近挨着的几个整数方案中逐一检验可行性与目标值。',
    },
  },
]

export const SECONDARY_EXTENDED_LESSONS = {
  'central-tendency-outliers': {
    task: '初中',
    prompt: '只有 1 个人收入特别高时，还能用平均数代表大家吗？',
    question: '某小店 5 名员工月薪（元）分别为 4000, 4200, 4500, 4500, 12800。平均数和中位数分别是多少？哪个数更能反映多数员工的收入？',
    answer: '平均数 = (4000 + 4200 + 4500 + 4500 + 12800) ÷ 5 = 30000 ÷ 5 = 6000 元；排序后中位数是第 3 个数 4500 元。5 人中有 4 人低于 6000 元，中位数 4500 元更能反映多数员工水平。',
    skippable: true,
    defaultCollapsed: true,
  },
  'range-and-spread': {
    task: '初中',
    prompt: '平均数完全一样，怎么看出哪组数据更稳？',
    question: 'A 城连续 5 天昼夜温差（℃）为 6, 7, 8, 7, 7；B 城为 3, 11, 7, 4, 10。两城平均温差都是 7 ℃，哪座城市温差更平稳？',
    answer: 'A 城极差 = 8 − 6 = 2 ℃，B 城极差 = 11 − 3 = 8 ℃。两城均值相同，但 A 城极差明显更小，昼夜温差更平稳。',
    skippable: true,
    defaultCollapsed: true,
  },
  'unit-dimensional-check': {
    task: '初中',
    prompt: '把厘米和米直接放进同一个比例里，会发生什么？',
    question: '一根均匀铜棒长 2 米、重 17.8 千克。同材质另一段铜棒长 50 厘米，质量是多少千克？',
    answer: '先统一长度单位：50 厘米 = 0.5 米。每米质量 = 17.8 ÷ 2 = 8.9 千克/米，故 0.5 米铜棒质量 = 8.9 × 0.5 = 4.45 千克。若直接乘 50 会错大 100 倍。',
    skippable: true,
    defaultCollapsed: true,
  },
  'ordered-enumeration': {
    task: '初中',
    prompt: '怎样列出所有凑钱方案，才不会漏掉或数重？',
    question: '用足量的 2 元和 5 元纸币（每种可取 0 张）凑出恰好 16 元，一共有几种组合？',
    answer: '按 5 元张数有序分类：5 元取 0 张→2 元 8 张（可行）；5 元取 1 张→余 11 元（奇数不可行）；5 元取 2 张→余 6 元，2 元 3 张（可行）；5 元取 3 张→余 1 元（不可行）。共 2 种组合。',
    skippable: true,
    defaultCollapsed: true,
  },
  'frequency-probability-estimate': {
    task: '初中',
    prompt: '只测 5 个样本得到的比例，能当成整批产品的合格率吗？',
    question: '质检员先随机抽测 5 个零件发现 1 个次品（次品率 20%），继续随机抽测至 200 个时共检出 8 个次品（次品率 4%）。哪一个数字更适合用来估计整批零件的次品率？',
    answer: '4% 更稳健。5 个样本过小，多出现 1 个次品就会让频率跳变 20 个百分点；抽测到 200 个后偶然波动被摊薄，频率 4% 更接近真实次品概率。',
    skippable: true,
    defaultCollapsed: true,
  },
  'quadratic-domain-extremum': {
    task: '初中',
    prompt: '抛物线顶点超出了允许的定价范围，最大利润在哪里取？',
    question: '某文具每件进价 10 元，售价 p 元时日销量 q = 40 − p 件，日利润 L(p) = (p − 10)(40 − p) = −(p − 25)² + 225。若规定售价不超过 22 元（10 ≤ p ≤ 22），最大日利润是多少？',
    answer: '抛物线开口向下，对称轴 p = 25 在 10 ≤ p ≤ 22 右侧，故在 10 ≤ p ≤ 22 内随 p 增大而增大。最大日利润在端点 p = 22 处取得：L(22) = (22 − 10)(40 − 22) = 12 × 18 = 216 元。',
    skippable: true,
    defaultCollapsed: true,
  },
  'linear-trend-and-residual': {
    task: '高中',
    prompt: '一条直线刚好穿过首尾两点，就能说明它拟合得最好吗？',
    question: '4 组数据为 (1, 3), (2, 5), (3, 7), (4, 11)。若只连首尾两点得直线 y = (8/3)x + 1/3，它在 x = 2 和 x = 3 处的残差有什么特点？说明了什么？',
    answer: '在 x = 2 处预测 17/3 ≈ 5.67，残差约 −0.67；在 x = 3 处预测 25/3 ≈ 8.33，残差约 −1.33。中间点残差持续为负，说明首尾连线受第 4 个高点拉偏，整体偏高，应检查全部点的残差分布。',
    skippable: true,
    defaultCollapsed: true,
  },
  'extrapolation-boundary': {
    task: '高中',
    prompt: '把前 5 分钟的降温速度直接往后推 20 分钟，会发生什么？',
    question: '室温 25 ℃ 下，一杯热水前 5 分钟从 85 ℃ 匀速降到 65 ℃（每分钟降 4 ℃）。若按同一线性模型外推到第 20 分钟，结果是多少？为什么不可信？',
    answer: '线性外推得 85 − 4 × 20 = 5 ℃，比室温 25 ℃ 还低 20 ℃，违背热传递规律。水温越接近室温降温越慢，说明原线性近似不能外推到 20 分钟。',
    skippable: true,
    defaultCollapsed: true,
  },
  'conditional-probability-base-rate': {
    task: '高中',
    prompt: '检测仪误报率只有 2%，被判次品的产品就几乎一定是次品吗？',
    question: '1000 件产品中有 10 件真次品（次品率 1%）。检测仪能检出全部 10 件次品，但也会把 2% 的合格品误判为次品。被标为次品的产品中，真正是次品的比例大约是多少？',
    answer: '真次品被检出 10 件；990 件合格品中约有 990 × 2% = 19.8 ≈ 20 件被误判。被标为次品的约 30 件里，真次品仅占 10 ÷ 30 ≈ 33.3%，远低于 98%。',
    skippable: true,
    defaultCollapsed: true,
  },
  'expected-value-vs-risk': {
    task: '高中',
    prompt: '两套校园义卖文创活动方案的期望净收益一样，单次举办时风险一样吗？',
    question: '（教学模拟）校园义卖推出两套文创盲盒认购方案，每份成本均为 10 元（与正文义卖净收益口径一致，均先扣除成本）：方案甲 50% 概率兑出标价 20 元的文创套装、50% 概率兑出无抵价纪念贴纸（计 0 元）；方案乙 1% 概率兑出标价 1000 元的社团主题礼盒、99% 概率兑出无抵价纪念贴纸（计 0 元）。扣除 10 元成本后，两套方案的期望净收益各是多少？单次参与有何区别？',
    answer: '方案甲扣除成本后的净收益为：50% 概率 20 − 10 = +10 元、50% 概率 0 − 10 = −10 元，期望净收益 = 0.5 × 10 + 0.5 × (−10) = 0 元；方案乙净收益为：1% 概率 1000 − 10 = +990 元、99% 概率 0 − 10 = −10 元，期望净收益 = 0.01 × 990 + 0.99 × (−10) = 9.9 − 9.9 = 0 元。两套方案期望净收益均为 0 元，但方案乙有 99% 概率亏损 10 元成本，单次结果波动极大，须结合风险承受底线取舍。',
    skippable: true,
    defaultCollapsed: true,
  },
  'correlation-not-causation': {
    task: '高中',
    prompt: '鞋码越大的学生阅读速度越快，能靠换大码鞋提高阅读吗？',
    question: '（教学模拟）假设对一所中小学联合抽样，示例数据显示学生鞋码与阅读速度呈明显正相关。可能存在什么第三变量？怎样初步检验鞋码与阅读速度的关系？',
    answer: '第三变量是「年龄/年级」：年长学生脚更大，同时识字量和阅读训练更多。在教学模拟与实际分析中，可先在同龄同年级学生内部（控制年龄不变）重新比较；但要记住，控制单一变量只是排查混杂变量的一步，不等于真实世界仅控制该变量就已证明完全无因果（或有因果）。',
    skippable: true,
    defaultCollapsed: true,
  },
  'discrete-vs-continuous-rounding': {
    task: '高中',
    prompt: '预算上限约束下算得 5.56 本，能四舍五入买 6 本吗？',
    question: '用 100 元购买单价 18 元的笔记本，连续计算 100 ÷ 18 ≈ 5.56 本。最多能买几本？为什么不能四舍五入？',
    answer: '买 6 本需 6 × 18 = 108 元，超出 100 元预算上限，不可行。面对「不超过预算」的上界约束，必须向下取整为 5 本（花费 90 元，结余 10 元）。',
    skippable: true,
    defaultCollapsed: true,
  },
}

export const SECONDARY_EXTENDED_CARD_IDS = SECONDARY_EXTENDED_CARDS.map((card) => card.id)

export function findExtendedSecondaryCard(id) {
  return SECONDARY_EXTENDED_CARDS.find((card) => card.id === id) || null
}

export function getExtendedCardsByLevel(level) {
  return SECONDARY_EXTENDED_CARDS.filter((card) => card.level === level)
}

// 供集成阶段使用的纯函数合并器：不修改原数组与对象，按 id 去重合并。
export function mergeExtendedSecondaryCatalog(baseCards = [], baseLessons = {}) {
  const seen = new Set(baseCards.map((c) => c.id))
  const cards = [...baseCards]
  for (const card of SECONDARY_EXTENDED_CARDS) {
    if (!seen.has(card.id)) {
      cards.push(card)
      seen.add(card.id)
    }
  }
  const lessons = { ...baseLessons }
  for (const [id, lesson] of Object.entries(SECONDARY_EXTENDED_LESSONS)) {
    if (!(id in lessons)) lessons[id] = lesson
  }
  return { cards, lessons }
}
