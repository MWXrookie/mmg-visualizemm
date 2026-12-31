// 中学教师备课与试课台：教案节奏、课前检查清单、确定性数值核对与匿名课后问卷。
// 所有数值核对均直接调用案例的确定性计算函数，不写死过期数字。
import {
  CASE_STEPS,
  SECONDARY_CASES,
  WATER_TIERS,
  findSecondaryCase,
  initialParams,
  tideHeight,
  tieredWaterBill,
  linearGrowth,
  exponentialGrowth,
  COMMUTE_OPTIONS,
  commuteOptionTime,
  commuteIntersections,
  newtonCooling,
  linearCooling,
} from '../workbench/cases.js'

export const TEACHER_CHECKLIST_STORAGE_KEY = 'mmg_secondary_teacher_checks_v1'

export const TEACHER_CHECKLIST_ITEMS = [
  {
    id: 'offline-ready',
    title: '确认本机离线可用',
    detail: '断网或无外部模型时，打开案例页并拖动参数，确认图表、数据表和静态提示均正常显示。',
    action: 'open-case',
  },
  {
    id: 'projection-tested',
    title: '预演课堂投屏模式',
    detail: '用投屏模式打开当前案例，检查教室后排字号、图表坐标轴与数据表是否清晰，熟悉 Esc 退出方式。',
    action: 'open-projection',
  },
  {
    id: 'worksheet-printed',
    title: '印制 A4 纸质课堂任务单',
    detail: '在学生案例页点击「打印任务单（A4）」，检查五步留白、原始数据表与分页是否整齐，备齐分组纸质稿。',
    action: 'open-case',
  },
  {
    id: 'task-link-ready',
    title: '复制并核对学生任务直达链接',
    detail: '复制带版本号的任务链接分发给学生端，确认打开后直接进入第 1 步且不会清空学生既有草稿。',
    action: 'copy-link',
  },
  {
    id: 'scaffold-mode-decided',
    title: '确定静态提示或可选 AI 追问模式',
    detail: '课前明确本节课使用「只用静态提示」还是「可选 AI 追问」；若启用 AI，提前确认模型可用及回退说明。',
    action: 'open-case',
  },
]

const round2 = (value) => Math.round(value * 100) / 100

export const LESSON_PLANS = [
  {
    caseId: 'junior-purchase',
    totalMinutes: 45,
    targetGrade: '初中（八年级）',
    classroomGoal: '引导学生从生活采购情境中辨识可控变量与约束条件，建立一次函数与分段计价关系并依据预算给出采购建议。',
    prerequisites: ['一次函数表达式与图像读取', '分段计价的分界点计算', '预算上限不等式比较'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '三家供应商报价对照板书'],
    boardSummary: '总价 y 与采购量 x：甲 y = 4x；乙 y = 3x + 30；丙分段（x ≤ 20 为 3.6x，x > 20 为 72 + 2(x - 20)）。先算分界点，再核预算 120 元。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '班委要向谁交代这份采购建议？最终必须写清哪几项信息才算回答了问题？',
          '题目里给了全班 40 人、计划买 30 斤和预算 120 元，哪些直接决定总价？',
        ],
        commonStickingPoints: [
          '学生容易只写「选最便宜的」，忽略「买够 30 斤」和「不超过 120 元」两个条件。',
          '把「40 人」误当作采购量代入单价计算。',
        ],
        classroomPivots: [
          '请两位学生分别读出「任务对象」和「交付要求」，在黑板上把数量要求与预算上限圈出来。',
          '提醒学生勾选「给定条件」后再动笔写一句话目标。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '如果采购量从 30 斤变成其他数量，哪些量会跟着变，哪些量保持不变？',
          '三家报价里，哪一家的计价规则不是固定单价？需要做哪些简化假设（如水果品质一致）？',
        ],
        commonStickingPoints: [
          '把「配送费 30 元」和「单价 3 元/斤」混为一谈，或漏写单位。',
          '忽略「默认三家水果质量相同、不考虑损耗」等隐含前提。',
        ],
        classroomPivots: [
          '用表格区分「可控变量 / 已知量 / 目标量 / 限制条件」，对照右侧关联知识卡核对单位。',
          '若小组写不出简化假设，可追问「如果甲超市苹果更小或运输有损耗，只比总价还公平吗？」。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '请分别写出甲、乙、丙三家总价关于采购量 x 的关系式，丙批发为什么必须分两段写？',
          '在丙批发的规则里，买 25 斤时，前 20 斤和后 5 斤分别按什么单价算？',
        ],
        commonStickingPoints: [
          '丙批发超过 20 斤时误按全部数量每斤 2 元计算（漏算前 20 斤的 72 元）。',
          '只写算式不写适用条件，未标明 x ≤ 20 与 x > 20 的分界点。',
        ],
        classroomPivots: [
          '先让学生口算 20 斤与 21 斤的丙批发总价，再打开「分段计费与转折点」知识卡对照。',
          '强调「超过部分按新单价」，请学生在草稿里补上分界点说明。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '在 30 斤、预算 120 元时，三家总价各是多少？谁在预算内、谁刚好压线？',
          '如果把采购量调到 10 斤或 20 斤，三家的排序会怎样变化？交点代表什么含义？',
        ],
        commonStickingPoints: [
          '只看 30 斤单点结果，不观察折线交点，导致无法回答「数量变化时结论还成立吗」。',
          '忘记记录手算步骤，直接照抄页面数值。',
        ],
        classroomPivots: [
          '要求每组先在纸上算出 30 斤时的三家总价，再投屏拖动滑块核对 10 斤、20 斤、30 斤三个关键点。',
          '用「乙果园取消配送费」做反例检验，让学生体会条件改变如何影响在所选标准下的选择。',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '除了总价最低，向班委汇报时还要交代哪些前提和局限（如起送要求、临时增减人数）？',
          '如果有同学修改了采购量或预算，前后两版方案的差异应该怎样在修订记录里说明？',
        ],
        commonStickingPoints: [
          '结论只有「选丙批发」四个字，没有给出具体金额对比与适用边界。',
          '改了前面参数后没有重新检查结论是否一致。',
        ],
        classroomPivots: [
          '展示 1–2 份含「数据依据 + 适用条件」的学生课堂小报告，对照五步完整度做点评。',
          '课尾留 2 分钟让学生保存修订记录并填写匿名课后问卷。',
        ],
      },
    ],
  },
  {
    caseId: 'junior-water',
    totalMinutes: 45,
    targetGrade: '初中（八、九年级）',
    classroomGoal: '通过居民阶梯水价实例理解分段计费的连续性与边际单价跳变，量化家庭节水跨过分界点前后的水费变化。',
    prerequisites: ['分段函数概念与图像读数', '平均数与边际变化量的区分', '表格数据对比分析'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '三档阶梯水价分区示意图'],
    boardSummary: '三档水价：0–18 吨（3 元/吨）、18–30 吨（4.5 元/吨）、30 吨以上（6 元/吨）。18 吨处总水费 54 元，第 19 吨多花 4.5 元；30 吨处 108 元，第 31 吨多花 6 元。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '家长想从这份说明里知道哪两件事？80 元参考水费在问题中起什么作用？',
          '近 6 个月用水记录里，为什么把 5 月和 6 月单独标为「留作对照」？',
        ],
        commonStickingPoints: [
          '把「参考月水费 80 元」当成强制不可超出的硬上限，忽略不同月份用水波动。',
          '急着把 6 个月用水量求平均，未先明确问题目标。',
        ],
        classroomPivots: [
          '先投屏展开原始月用水记录表，请学生指出 1–4 月与 5–6 月在用途上的区别。',
          '明确目标：先算清不同用水量的水费规则，再评估节水目标的效果。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '自变量、目标量和控制量分别是什么？它们的单位怎样对应？',
          '阶梯规则中「超过 18 吨至 30 吨的部分」这句话怎样转化为数学区间？',
        ],
        commonStickingPoints: [
          '误认为用水 24 吨时全部 24 吨都按 4.5 元计费。',
          '混淆「月用水量」「每月节约量」与「节水后用水量」三个量。',
        ],
        classroomPivots: [
          '在黑板上画数轴标出 0、18、30 三个刻度，用不同颜色标出三段长度。',
          '引导学生写清简化假设（如按月单独结算、不考虑季节调价与基础排污费）。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '当用水量恰好为 18 吨和 30 吨时，两段公式算出的结果是否衔接？为什么？',
          '如果当前用水 24 吨、计划每月节水 4 吨，节约的每一吨省下的钱都一样吗？',
        ],
        commonStickingPoints: [
          '写出第二段公式时漏加第一阶梯的 54 元，或第三段漏加前两阶梯的 108 元。',
          '把「平均每吨水费」和「多用一吨的边际水费」混为一谈。',
        ],
        classroomPivots: [
          '让学生分别计算 18 吨、19 吨、24 吨的水费，观察折线在 18 吨与 30 吨处斜率变陡。',
          '结合右侧「分段计费与转折点」知识卡，强调「超额累进」只对超出部分加价。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '用水 24 吨时水费是多少？若每月节约 4 吨降到 20 吨，省了多少钱？若节约 8 吨降到 16 吨呢？',
          '用 5 月（27 吨）和 6 月（21 吨）留作对照的记录检验：同样的节水吨数，在哪个月省钱更多？',
        ],
        commonStickingPoints: [
          '以为跨过 18 吨分界点后，每节约 1 吨仍按 4.5 元减少。',
          '只看总水费数值，不对比 80 元参考线。',
        ],
        classroomPivots: [
          '在投屏上对比「24 吨 → 20 吨（全在第二阶梯，省 18 元）」与「24 吨 → 16 吨（跨分界点，6 吨省 27 元 + 2 吨省 6 元 = 33 元）」。',
          '请学生在手算区写明分段明细，再与图表核对。',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '给家长的节水建议里，应该怎样同时说明「省下多少水」和「省下多少钱」？',
          '阶梯水价的设计意图是什么？哪些家庭用水习惯最容易让月用水量跨入第二、三阶梯？',
        ],
        commonStickingPoints: [
          '提出的节水目标脱离生活实际（如把 24 吨直接降到 5 吨）。',
          '没有利用 5 月、6 月对照数据来说明结论的稳健性。',
        ],
        classroomPivots: [
          '邀请小组汇报自己选定的合理节水目标（如每月 3–5 吨）及其对应的水费变化。',
          '总结分段计费的通用思路：找分界点 → 写分段式 → 验边界与跨段变化。',
        ],
      },
    ],
  },
  {
    caseId: 'junior-commute',
    totalMinutes: 45,
    targetGrade: '初中（八、九年级）',
    classroomGoal: '通过步行、骑行、公交三种上学方式的一次函数对比，理解常数项（固定准备/候车时间）与斜率（每公里耗时）如何共同决定图像交点与适用距离范围。',
    prerequisites: ['一次函数表达式与斜率、截距含义', '速度与时间的单位换算（km/h 与分钟/公里）', '两条直线求交点'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '4 公里早高峰公交记录表'],
    boardSummary: '步行 T = 12d；骑行 T = 4 + 4d；公交 T = 6 + w + 2.5d。当 w = 4 分钟时，骑行与公交恰好在 d = 4 公里、20 分钟相交；候车每增加 3 分钟，交点右移 2 公里。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '同班同学住得远近不同，为什么不能用一句话给所有人推荐同一种上学方式？',
          '到校时限 25 分钟和 4 公里早高峰 6 次记录在问题里分别起什么作用？',
        ],
        commonStickingPoints: [
          '只凭个人直觉说「骑车最快」或「公交省力」，忽略居住距离与候车波动。',
          '忘记把第 5、6 次早高峰记录单独标出留作对照。',
        ],
        classroomPivots: [
          '先投屏展开 6 次早高峰公交记录，请学生注意同一 4 公里路线耗时从 19 分钟到 26 分钟的波动。',
          '明确交付物：按距离与候车时间给出三种方式的耗时对比说明，不替他人硬选唯一方案。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '题目给出的速度单位是 km/h，而准备和候车时间单位是分钟，怎样统一单位？',
          '为了先建立可算的基线模型，红绿灯、堵车和天气等因素先怎样写进简化假设？',
        ],
        commonStickingPoints: [
          '直接把 15 km/h 当成每公里 15 分钟，忘记用 60 ÷ v 换算。',
          '把公交「往返站点步行 6 分钟」漏掉，只算候车加乘车时间。',
        ],
        classroomPivots: [
          '在黑板演示 60 ÷ 5 = 12、60 ÷ 15 = 4、60 ÷ 24 = 2.5（分钟/公里），请全班核对单位。',
          '板书三段拆解：固定步行/准备时间 + 候车时间 + 骑行/乘车时间。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '分别写出步行、骑行、公交的总耗时表达式，指出各自的常数项和斜率。',
          '早高峰候车时间 w 增大时，公交对应的直线在图上发生什么变化？',
        ],
        commonStickingPoints: [
          '把候车时间 w 乘在了距离 d 上，误写成斜率项。',
          '认为骑行有 4 分钟取车停放耗时，因此近距离也一定比步行快。',
        ],
        classroomPivots: [
          '请两组学生对比「w = 4 分钟」与「w = 7 分钟」时公交直线的截距变化，确认斜率 2.5 不变。',
          '引导学生先手解 4 + 4d = 6 + w + 2.5d，再回图验证交点坐标。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '在 d = 4.5 公里、w = 4 分钟时，三种方式各自耗时多少？与 25 分钟到校时限相比余量分别是多少？',
          '用 4 公里第 5 次记录（候车 10 分钟、总耗时 26 分钟）检验固定 w = 4 的模型，误差说明了什么？',
        ],
        commonStickingPoints: [
          '只读交点横坐标，不检查交点纵坐标是否已经超过 25 分钟到校时限。',
          '忽略第 5 次对照记录超出时限 1 分钟的情况，仍按固定候车 w = 4 分钟下结论。',
        ],
        classroomPivots: [
          '投屏拖动候车时间 w 从 4 分钟到 10 分钟，现场观察骑行与公交交点从 4 公里右移到 8 公里。',
          '请学生在手算区写清三段耗时之和，并与右侧读数表逐项核对。',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '面对早高峰候车波动，给家长和同学的说明应该怎样同时交代「常规情况」和「候车偏长时的预留时间」？',
          '除了耗时，还有哪些现实因素会影响选择，但不在本模型的计算里？',
        ],
        commonStickingPoints: [
          '写成绝对化结论「超过 4 公里就必须坐公交」，未写清前提是候车不超过 4 分钟。',
          '忘记说明 1–8 公里之外或雨雪天模型的局限。',
        ],
        classroomPivots: [
          '请代表展示分距离区间的说明模板，强调「条件（距离与候车范围）+ 数据依据 + 风险提醒」。',
          '总结一次函数对比模型的通用方法：统一单位 → 拆分截距与斜率 → 找交点并拿波动记录检验。',
        ],
      },
    ],
  },
  {
    caseId: 'senior-tide',
    totalMinutes: 45,
    targetGrade: '高中（高一）',
    classroomGoal: '借助港口潮汐观测数据建立余弦周期函数模型，明确四参数物理意义，用留作检验点评估偏差并判断赶海时段可行性。',
    prerequisites: ['余弦函数图像与参数（振幅、周期、相位、平移）', '残差（预测减观测）的基本概念', '区间条件判断'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '潮汐 0–24 时散点观测表'],
    boardSummary: '模型 h(t) = D + A cos(2π(t - t₀)/T)。参考初值 D = 2.2 m，A = 0.8 m，T = 12 h，t₀ = 4 h；用 16 时、18 时留作检验点核对「预测减观测」，再查 19–23 时是否低于 2 m。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '海洋社团需要一个怎样的判断？「潮高低于 2 米」是指某一个时刻，还是整个 19 时至 23 时？',
          '为什么原始数据里特意留出 16 时和 18 时两点不用于调参？',
        ],
        commonStickingPoints: [
          '忽略活动时段是连续区间 19–23 时，只看 20 时或 22 时两个离散观测点就下结论。',
          '把留作检验的两点混入前面用来凑参数。',
        ],
        classroomPivots: [
          '明确「留作检验」的纪律：先用其余点定参数，最后再拿 16 时、18 时检验模型预测能力。',
          '核对数据单位（小时、米）与时间起点（0 时）。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '观察 0–24 时的散点图，潮高随时间呈现出什么规律？相邻两个波峰大约间隔多少小时？',
          '用单一周期函数描述潮汐时，我们简化了哪些真实海况因素（如风向、气压、不等半日潮）？',
        ],
        commonStickingPoints: [
          '从表中读错波峰与波谷位置，或把半周期（波峰到波谷约 6 小时）当成整周期。',
          '漏写简化假设，默认数学模型和真实潮高完全一致。',
        ],
        classroomPivots: [
          '在第 2 步展开原始观测散点图，引导学生先找最高点（4 时，3.0 m）和最低点（10 时，1.4 m）。',
          '板书四参数对应关系：D 对应中线，A 对应半峰谷差，T 对应相邻同相位间隔，t₀ 对应峰值时刻。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '依据最高 3.0 米、最低 1.4 米，平均潮高 D 和振幅 A 分别应该怎样计算？',
          '如果只看 0–14 时的散点，峰值时刻 t₀ 选 4 时、周期 T 选 12 小时或 12.4 小时，各自依据是什么？',
        ],
        commonStickingPoints: [
          '把振幅 A 算成最高减最低（1.6 m），忘记除以 2。',
          '把峰值时刻 t₀ 与余弦公式中的 (t - t₀) 符号写反。',
        ],
        classroomPivots: [
          '让学生在第 3 步先手算 D = (3.0 + 1.4)/2 = 2.2、A = (3.0 - 1.4)/2 = 0.8，填入初始参数。',
          '打开关联知识卡「周期和周期性」，确认每个参数的几何意义与单位。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '在 T = 12 小时与 T = 12.4 小时两种参数下，16 时和 18 时两点的「预测减观测」分别是多少？',
          '查看 19 时至 23 时每半小时的预测潮高：哪些时刻高于或接近 2 米？活动时段是否全程安全？',
        ],
        commonStickingPoints: [
          '只看曲线「看起来很贴合」，不读取检验点的具体残差正负号。',
          '未注意 19 时到 20 时之间潮高可能仍接近或略高于 2 米。',
        ],
        classroomPivots: [
          '投屏演示把周期从 12.0 调到 12.4 小时，对照 16 时、18 时残差变化（后者明显缩小），引导体会天文半日潮约 12.42 小时的规律。',
          '提醒学生勾选「只看留作检验的两点」和「把周期改长 0.4 小时」两项检验。',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '如果把模型误差（约 0.05–0.2 米）和现场安全余量考虑进去，你会建议社团把赶海时段怎么微调？',
          '如果你修改过周期或其他参数，哪条证据支持你保留或放弃修改后的版本？',
        ],
        commonStickingPoints: [
          '把模型预测当成绝对精确值，在 19 时刚压 2 米线时就贸然判定全程安全。',
          '没有保留初版与修订版对比，无法说明修改理由。',
        ],
        classroomPivots: [
          '请两组分别展示「按 19–23 时原时段」与「建议延后至 20–23 时留安全余量」的报告，讨论工程安全边界。',
          '引导学生在「修订记录」中保存初版与修订版，并完成匿名反馈记录。',
        ],
      },
    ],
  },
  {
    caseId: 'senior-growth',
    totalMinutes: 45,
    targetGrade: '高中（高一、高二）',
    classroomGoal: '对比线性增长与指数增长两类函数模型，通过留作检验点残差与外推差异，辨析短期拟合与长期外推的适用边界。',
    prerequisites: ['一次函数与指数函数性质', '增长量与增长率的区分', '外推预测的风险意识'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '0–10 小时阅读量记录表'],
    boardSummary: '线性 y = y₀ + k t（等差增量）；指数 y = y₀(1 + r)^t（等比倍率）。用 0–6 小时定参，用 8、10 小时检验残差，再对比 12 小时外推差距并讨论传播上限。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '校科协既想判断「增长方式」，又想估计「12 小时的阅读量」，这两个问题之间有什么联系？',
          '已有数据只到第 10 小时，预测第 12 小时为什么需要特别标注「外推」？',
        ],
        commonStickingPoints: [
          '只关注 12 小时算出的具体数字，不关心增长机制是否合理。',
          '未区分「已有观测范围（0–10 小时）」与「范围外预测（12 小时及以后）」。',
        ],
        classroomPivots: [
          '投屏展示 0–10 小时数据表，请学生口算相邻每 2 小时的增量（+90、+120、+140），直觉感受增速在加快。',
          '强调第 8、10 小时留作检验，不参与最初的定参。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '时间起点 t = 0 对应什么时刻？累计阅读量 y 能否随时间下降？',
          '校园推文传播会受到哪些现实因素制约（如全校总人数、作息时间、二次转发衰减）？',
        ],
        commonStickingPoints: [
          '把「每 2 小时增加量」直接当作「每小时增加量 k」。',
          '忽略全校师生人数有限这一现实上限，导致后续盲目相信指数无限增长。',
        ],
        classroomPivots: [
          '核对单位：时间 t 的单位是小时，观测间隔是 2 小时，换算每小时增量 k 时必须除以时间差。',
          '引导学生在假设栏写明「短期内传播环境稳定，未达到校园人数上限」。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '线性模型 y = y₀ + k t 和指数模型 y = y₀(1 + r)^t 分别假设了什么不变？',
          '只用 0–6 小时的数据（120 → 210 → 330 → 470），怎样分别估出合理的 k 与每小时增长率 r？',
        ],
        commonStickingPoints: [
          '把 2 小时增长率直接填成每小时增长率 r（导致指数曲线飙升过快）。',
          '忘记两个模型都应从相同起点 y₀ = 120 出发再比较。',
        ],
        classroomPivots: [
          '带领学生算一次：从 0 到 6 小时平均每小时增加 (470 - 120)/6 ≈ 58.3 次；若按每小时 r ≈ 20%–25%，先代入 2、4、6 小时核对量级。',
          '打开「线性增长与指数增长」知识卡，对比「固定增量」与「固定比例」的图像弯曲方向。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '在初始参数（y₀ = 120, k = 60, r = 20%）下，第 8 小时和第 10 小时两个检验点的「预测减观测」分别是多少？',
          '把查看时刻滑到 12 小时甚至 14 小时，两个模型的估计值相差多少？再回头看两个模型在第 8、10 小时检验点上的残差方向和大小。',
        ],
        commonStickingPoints: [
          '看到指数模型在 10 小时略高就全盘否定，或只看某一点误差忽略整体趋势。',
          '在 12 小时外推时未标出「外推」风险，把预测当成确定事实。',
        ],
        classroomPivots: [
          '投屏展示两个模型在 t = 8、t = 10 的残差对照表，引导学生分别描述两个模型残差的方向和变化。',
          '追问：「如果推文发到第 24 小时，指数模型给出的数字还符合校园人数规模吗？」',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '结合检验点误差和校园实际，你会如何向科协同时交代「短期更接近哪种增长」和「长期为何不能无限外推」？',
          '如果希望进一步改进模型，下一阶段需要补充收集什么数据？',
        ],
        commonStickingPoints: [
          '非黑即白地宣称「阅读量永远是指数增长」或「永远是线性增长」。',
          '未引用第 8、10 小时检验点的数值偏差作为支撑证据。',
        ],
        classroomPivots: [
          '引导学生在结论中同时写出：0–10 小时增长趋势判断 + 12 小时估计区间 + 超过校园受众上限后的饱和提醒。',
          '保存版本并完成匿名课后问卷，记录学生最容易卡住的换算环节。',
        ],
      },
    ],
  },
  {
    caseId: 'senior-cooling',
    totalMinutes: 45,
    targetGrade: '高中（高一、高二）',
    classroomGoal: '通过敞口杯热水冷却的 10 次测温数据，对比牛顿指数冷却与线性降温在留作检验三点及外推区间的表现，体会渐近线与物理边界对模型选择和外推的约束。',
    prerequisites: ['指数函数与自然常数 e 的单调性与渐近线', '一次函数斜率与匀速变化假设', '留作检验集与残差分析'],
    materials: ['投影设备与本机 MMG 案例页', '每组 1 份 A4 纸质任务单', '0–45 分钟水温测温表'],
    boardSummary: '室温 T_env = 22 °C；牛顿冷却 T(t) = 22 + (T₀ - 22)e^(-kt) 趋近室温；线性降温 T(t) = T₀ - mt 速率恒定。默认 T₀ = 90、k = 0.025、m = 1.25 时，留作检验三点（30、38、45 分钟）牛顿残差在 ±0.1 °C 内，线性残差扩大到 -10.35 °C；60 分钟外推线性跌破室温至 15 °C。',
    stages: [
      {
        id: 'intro',
        stageIndex: 0,
        title: '导入情境',
        minutes: 5,
        studentStep: CASE_STEPS[0].title,
        teacherPrompts: [
          '这组 0–45 分钟的水温记录中，为什么把第 30、38、45 分钟三点标为「留作检验」？',
          '除了判断哪个模型更贴合前段数据，同学还关心哪两个实际问题？',
        ],
        commonStickingPoints: [
          '把全部 10 个点混在一起看，没有区分调参区间（0–25 分钟）与检验区间（30–45 分钟）。',
          '只关注单点温度，忽略 45–55 °C 适口饮水区间与 45 分钟后的外推边界。',
        ],
        classroomPivots: [
          '先投屏展开原始测温散点图，请学生对比前 10 分钟降温 15 °C 与 15–25 分钟降温 10.3 °C 的差别。',
          '明确课堂任务：用前 7 点建两个模型，用后 3 点检验，再审视外推合理性。',
        ],
      },
      {
        id: 'abstract',
        stageIndex: 1,
        title: '读题与抽象',
        minutes: 8,
        studentStep: CASE_STEPS[1].title,
        teacherPrompts: [
          '为什么室温 T_env = 22 °C 必须进入模型？如果时间足够长，水温最终会趋近什么值？',
          '有哪些现实因素（杯盖开合、倒水、教室开关门）在本问中被先简化为恒定条件？',
        ],
        commonStickingPoints: [
          '把指数冷却直接写成 T₀·e^(-kt)，忘记减去室温 T_env 导致最终趋近 0 °C。',
          '未记录「室温恒定 22 °C、敞口静置」等前提假设。',
        ],
        classroomPivots: [
          '板书温差 ΔT(t) = T(t) - T_env，说明「温差越大散热越快」对应的正是温差按指数衰减。',
          '请学生在抽象环节写明 7 条调参记录与 3 条检验记录的分工。',
        ],
      },
      {
        id: 'model',
        stageIndex: 2,
        title: '建立模型与定参',
        minutes: 12,
        studentStep: CASE_STEPS[2].title,
        teacherPrompts: [
          '只利用 0–25 分钟的 7 条记录，分别怎样确定线性速率 m 和牛顿冷却系数 k？',
          '两个模型在 0–25 分钟内看起来都很贴近数据，这是否说明它们在 30–45 分钟也会同样接近？',
        ],
        commonStickingPoints: [
          '调参时偷看第 30、38、45 分钟的检验点反推 k 或 m。',
          '混淆冷却系数 k（1/分钟）与线性速率 m（°C/分钟）的单位与含义。',
        ],
        classroomPivots: [
          '示范用 t = 0 和 t = 25 算出 m ≈ (90 - 58.4) / 25 ≈ 1.26 °C/分钟，以及 k ≈ -ln((58.4 - 22)/68) / 25 ≈ 0.025。',
          '提醒学生先记下参数组为基线，再进入求解检验。',
        ],
      },
      {
        id: 'solve',
        stageIndex: 3,
        title: '求解与检验',
        minutes: 12,
        studentStep: CASE_STEPS[3].title,
        teacherPrompts: [
          '在留作检验的第 30、38、45 分钟三点上，牛顿模型和线性模型的「预测减观测」分别是多少？',
          '把查看时刻拖到 55 分钟和 60 分钟的外推区，线性模型给出了什么数值？为什么与物理常识矛盾？',
        ],
        commonStickingPoints: [
          '把残差正负号算反（写成观测减预测），导致高估与低估方向说反。',
          '只看 30 分钟单点误差较小，没有追踪 38、45 分钟误差迅速扩大的趋势。',
        ],
        classroomPivots: [
          '投屏把查看时刻拉到 60 分钟，直观展示线性降温跌破室温 22 °C 线（到 15 °C），而牛顿曲线平滑贴近 22 °C。',
          '引导学生在图上对照 45–55 °C 适口饮水区间带，读出两个模型给出的饮水时段差异。',
        ],
      },
      {
        id: 'review',
        stageIndex: 4,
        title: '回到实际与讨论',
        minutes: 8,
        studentStep: CASE_STEPS[4].title,
        teacherPrompts: [
          '结合检验三点残差与 60 分钟外推结果，你会怎样向同学说明两个模型的适用范围？',
          '如果换成盖紧盖子的杯子，或者教室开空调降温，牛顿模型的参数会怎样变化？',
        ],
        commonStickingPoints: [
          '得出绝对化结论「牛顿模型永远完全精确」，忽略了蒸发散热与室温漂移。',
          '结论中未引用留作检验三点的具体残差作为依据。',
        ],
        classroomPivots: [
          '要求学生结论同时包含：检验点残差依据 + 适口饮水时段读数 + 外推前提与失效条件。',
          '完成版本保存后整理课堂小报告，并收集匿名课后反馈问卷。',
        ],
      },
    ],
  },
]

export function findLessonPlan(caseId) {
  return LESSON_PLANS.find((plan) => plan.caseId === caseId) || null
}

// 确定性教师数值核对算例：全部由案例实际计算函数实时计算。
export function computeTeacherVerification(caseId) {
  const caseData = findSecondaryCase(caseId)
  if (!caseData) return null
  const defaults = initialParams(caseData)

  if (caseId === 'junior-purchase') {
    const quantities = [
      { quantity: 10, note: '小批量对照（丙批发仍在第一段）' },
      { quantity: 20, note: '丙批发分段转折点' },
      { quantity: 30, note: '默认计划采购量（甲、乙同为 120 元）' },
      { quantity: 35, note: '超预算对照（检验预算上限约束）' },
    ]
    const rows = quantities.map(({ quantity, note }) => {
      const result = caseData.compute({ quantity, budget: defaults.budget })
      const byId = Object.fromEntries(result.plans.map((p) => [p.id, p]))
      const lowest = [...result.plans].sort((a, b) => a.cost - b.cost)[0]
      return {
        label: quantity + ' 斤',
        note,
        planA: byId.a.cost,
        planB: byId.b.cost,
        planC: byId.c.cost,
        withinBudget: result.plans.filter((p) => !p.overBudget).map((p) => p.name).join('、') || '无',
        lowestName: lowest.name + '（' + lowest.cost + ' 元）',
      }
    })
    return {
      caseId,
      title: '三家供应商关键采购量与预算核对表（预算上限 ' + defaults.budget + ' 元）',
      summary: '用于课前核对 10 斤、20 斤转折点、30 斤默认采购量及 35 斤超预算情境下的各家总价。',
      columns: ['采购量', '情境说明', '甲超市（元）', '乙果园（元）', '丙批发（元）', '预算内方案', '最低报价'],
      rows: rows.map((r) => [r.label, r.note, r.planA, r.planB, r.planC, r.withinBudget, r.lowestName]),
      raw: { defaults, rows },
    }
  }

  if (caseId === 'junior-water') {
    const sampleUsages = [
      { usage: 0, note: '零用水边界' },
      { usage: 18, note: '第一/二阶梯分界点' },
      { usage: 19, note: '跨过 18 吨后的第一吨' },
      { usage: 20, note: '默认 24 吨节约 4 吨后' },
      { usage: 24, note: '默认月用水量' },
      { usage: 30, note: '第二/三阶梯分界点' },
      { usage: 31, note: '跨过 30 吨后的第一吨' },
    ]
    const boundaryRows = sampleUsages.map(({ usage, note }) => {
      const bill = tieredWaterBill(usage)
      return {
        usage,
        note,
        tier: WATER_TIERS[bill.tierIndex].name,
        total: bill.total,
        average: bill.average === null ? '—' : bill.average,
        marginal: bill.marginal,
        nextTierPrice: bill.nextTierPrice,
      }
    })
    const defaultResult = caseData.compute(defaults)
    const holdoutMonths = defaultResult.months.filter((m) => m.holdout)
    return {
      caseId,
      title: '阶梯水费分界点、边际单价与默认节水核对表',
      summary: '默认参数：月用水 ' + defaults.usage + ' 吨、节水 ' + defaults.saving + ' 吨 → 节水后 ' + defaultResult.savedUsage + ' 吨，水费由 ' + defaultResult.current.total + ' 元降至 ' + defaultResult.saved.total + ' 元（省 ' + defaultResult.savingAmount + ' 元）；留作对照月份：' + holdoutMonths.map((m) => m.t + ' 月 ' + m.h + ' 吨（' + m.total + ' 元）').join('、') + '。',
      columns: ['月用水量', '核对要点', '所在阶梯', '总水费（元）', '均价（元/吨）', '当前档单价', '再多用 1 吨单价'],
      rows: boundaryRows.map((r) => [r.usage + ' 吨', r.note, r.tier, r.total, r.average, r.marginal + ' 元', r.nextTierPrice + ' 元']),
      raw: { defaults, defaultResult, boundaryRows, holdoutMonths },
    }
  }

  if (caseId === 'senior-tide') {
    const baseResult = caseData.compute(defaults)
    const shiftedParams = { ...defaults, period: round2(defaults.period + 0.4) }
    const shiftedResult = caseData.compute(shiftedParams)
    const holdouts = baseResult.rows.filter((r) => r.holdout)
    const shiftedHoldouts = shiftedResult.rows.filter((r) => r.holdout)
    const checkPoints = [0, 4, 10, 16, 18, 20, 22].map((t) => {
      const obsRow = baseResult.rows.find((r) => r.t === t)
      const shiftRow = shiftedResult.rows.find((r) => r.t === t)
      const exactBase = round2(tideHeight(defaults, t))
      return {
        t,
        obs: obsRow.h,
        holdout: Boolean(obsRow.holdout),
        basePred: exactBase,
        baseDiff: obsRow.diff,
        shiftPred: shiftRow.predicted,
        shiftDiff: shiftRow.diff,
      }
    })
    return {
      caseId,
      title: '潮汐默认参数（T = ' + defaults.period + ' h）与调参对照（T = ' + shiftedParams.period + ' h）核对表',
      summary: '活动时段 ' + defaults.windowStart + '–' + defaults.windowEnd + ' 时（阈值 < ' + defaults.threshold + ' m）：默认参数满足点数 ' + baseResult.belowCount + '/' + baseResult.windowCount + '，调长 0.4 h 后满足点数 ' + shiftedResult.belowCount + '/' + shiftedResult.windowCount + '。留作检验点（16 时、18 时）默认残差分别为 ' + holdouts.map((r) => (r.diff >= 0 ? '+' : '') + r.diff + ' m').join('、') + '；调参后为 ' + shiftedHoldouts.map((r) => (r.diff >= 0 ? '+' : '') + r.diff + ' m').join('、') + '。',
      columns: ['时刻 t', '性质', '观测潮高（m）', 'T=12h 预测（m）', 'T=12h 残差', 'T=12.4h 预测（m）', 'T=12.4h 残差'],
      rows: checkPoints.map((p) => [
        p.t + ' 时',
        p.holdout ? '留作检验' : '调参参考',
        p.obs,
        p.basePred,
        (p.baseDiff >= 0 ? '+' : '') + p.baseDiff,
        p.shiftPred,
        (p.shiftDiff >= 0 ? '+' : '') + p.shiftDiff,
      ]),
      raw: { defaults, shiftedParams, baseResult, shiftedResult, holdouts, shiftedHoldouts, checkPoints },
    }
  }

  if (caseId === 'senior-growth') {
    const baseResult = caseData.compute(defaults)
    const holdouts = baseResult.rows.filter((r) => r.holdout)
    const forecast12 = baseResult.forecast
    const forecast14 = {
      t: 14,
      linear: round2(linearGrowth(defaults, 14)),
      exponential: round2(exponentialGrowth(defaults, 14)),
      extrapolated: true,
    }
    const tableRows = [
      ...baseResult.rows.map((r) => [
        r.t + ' 小时',
        r.holdout ? '留作检验' : '调参参考',
        r.h,
        r.linear,
        (r.linearDiff >= 0 ? '+' : '') + r.linearDiff,
        r.exponential,
        (r.exponentialDiff >= 0 ? '+' : '') + r.exponentialDiff,
      ]),
      [
        forecast12.t + ' 小时',
        '外推估计',
        '—',
        forecast12.linear,
        '—',
        forecast12.exponential,
        '—',
      ],
      [
        forecast14.t + ' 小时',
        '远期外推对照',
        '—',
        forecast14.linear,
        '—',
        forecast14.exponential,
        '—',
      ],
    ]
    return {
      caseId,
      title: '线性模型（k = ' + defaults.k + '）与指数模型（r = ' + defaults.r + '%）检验残差及外推核对表',
      summary: '留作检验点（8 时、10 时）线性残差：' + holdouts.map((r) => (r.linearDiff >= 0 ? '+' : '') + r.linearDiff).join('、') + '；指数残差：' + holdouts.map((r) => (r.exponentialDiff >= 0 ? '+' : '') + r.exponentialDiff).join('、') + '。12 小时外推：线性 ' + forecast12.linear + ' 次 vs 指数 ' + forecast12.exponential + ' 次（相差 ' + round2(Math.abs(forecast12.exponential - forecast12.linear)) + ' 次）。',
      columns: ['时刻 t', '性质', '观测阅读量', '线性预测', '线性残差', '指数预测', '指数残差'],
      rows: tableRows,
      raw: { defaults, baseResult, holdouts, forecast12, forecast14 },
    }
  }

  if (caseId === 'junior-commute') {
    const scenarios = [
      { distance: 2, busWait: defaults.busWait, note: '近距离对照（2 公里，候车 4 分钟）' },
      { distance: 4, busWait: defaults.busWait, note: '骑行与公交交点（4 公里，同为 20 分钟）' },
      { distance: defaults.distance, busWait: defaults.busWait, note: '默认家校距离（4.5 公里，候车 4 分钟）' },
      { distance: 4, busWait: 10, note: '高候车波动对照（4 公里，候车 10 分钟，对应第 5 次记录）' },
    ]
    const intersections = commuteIntersections(defaults.busWait, 8)
    const rows = scenarios.map((item) => {
      const walk = commuteOptionTime(COMMUTE_OPTIONS[0], item.distance, item.busWait)
      const bike = commuteOptionTime(COMMUTE_OPTIONS[1], item.distance, item.busWait)
      const bus = commuteOptionTime(COMMUTE_OPTIONS[2], item.distance, item.busWait)
      return [
        item.distance + ' 公里 / 候车 ' + item.busWait + ' 分',
        item.note,
        walk.total + ' 分钟',
        bike.total + ' 分钟',
        bus.total + ' 分钟',
      ]
    })
    return {
      caseId,
      title: '三种通勤方式代表距离与候车时间核对表（到校时限 ' + defaults.deadline + ' 分钟）',
      summary: '候车 ' + defaults.busWait + ' 分钟时，0–8 公里交点：' + intersections.map((pt) => pt.label + ' ' + pt.distance + ' 公里（' + pt.time + ' 分钟）').join('；') + '。',
      columns: ['条件', '教学对照意义', '步行总耗时', '骑行总耗时', '公交总耗时'],
      rows,
      raw: { defaults, intersections },
    }
  }

  if (caseId === 'senior-cooling') {
    const baseResult = caseData.compute(defaults)
    const holdouts = baseResult.rows.filter((r) => r.holdout)
    const forecast55 = {
      t: 55,
      newton: round2(newtonCooling(defaults, 55)),
      linear: round2(linearCooling(defaults, 55)),
    }
    const forecast60 = {
      t: 60,
      newton: round2(newtonCooling(defaults, 60)),
      linear: round2(linearCooling(defaults, 60)),
    }
    const tableRows = [
      ...baseResult.rows.map((r) => [
        r.t + ' 分钟',
        r.holdout ? '留作检验' : '调参参考',
        r.h,
        r.newton,
        (r.newtonDiff >= 0 ? '+' : '') + r.newtonDiff,
        r.linear,
        (r.linearDiff >= 0 ? '+' : '') + r.linearDiff,
      ]),
      [
        forecast55.t + ' 分钟',
        '外推估计',
        '—',
        forecast55.newton,
        '—',
        forecast55.linear,
        '—',
      ],
      [
        forecast60.t + ' 分钟',
        '外推（线性跌破室温）',
        '—',
        forecast60.newton,
        '—',
        forecast60.linear,
        '—',
      ],
    ]
    return {
      caseId,
      title: '牛顿冷却（k = ' + defaults.k + '）与线性降温（m = ' + defaults.m + '）检验残差及外推核对表',
      summary: '留作检验三点（30、38、45 分钟）牛顿残差：' + holdouts.map((r) => (r.newtonDiff >= 0 ? '+' : '') + r.newtonDiff).join('、') + '；线性残差：' + holdouts.map((r) => (r.linearDiff >= 0 ? '+' : '') + r.linearDiff).join('、') + '。60 分钟外推：牛顿 ' + forecast60.newton + ' °C vs 线性 ' + forecast60.linear + ' °C（低于室温 ' + baseResult.tEnv + ' °C）。',
      columns: ['时刻 t', '性质', '观测水温 (°C)', '牛顿预测', '牛顿残差', '线性预测', '线性残差'],
      rows: tableRows,
      raw: { defaults, baseResult, holdouts, forecast55, forecast60 },
    }
  }

  return null
}

// ---------- 课前准备检查清单持久化 ----------
function normalizeChecks(raw) {
  if (!raw || typeof raw !== 'object') return {}
  const validCases = new Set(SECONDARY_CASES.map((c) => c.id))
  const validItems = new Set(TEACHER_CHECKLIST_ITEMS.map((item) => item.id))
  const out = {}
  for (const [caseId, value] of Object.entries(raw)) {
    if (!validCases.has(caseId) || !value || typeof value !== 'object') continue
    const clean = {}
    for (const [itemId, checked] of Object.entries(value)) {
      if (validItems.has(itemId) && checked === true) clean[itemId] = true
    }
    if (Object.keys(clean).length > 0) out[caseId] = clean
  }
  return out
}

export function loadTeacherChecks(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TEACHER_CHECKLIST_STORAGE_KEY)
    if (!raw) return {}
    return normalizeChecks(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function saveTeacherChecks(checks, storage = globalThis.localStorage) {
  const clean = normalizeChecks(checks)
  try {
    storage?.setItem(TEACHER_CHECKLIST_STORAGE_KEY, JSON.stringify(clean))
    return true
  } catch {
    return false
  }
}

export function countCaseChecks(checks, caseId) {
  const map = checks?.[caseId] || {}
  const done = TEACHER_CHECKLIST_ITEMS.filter((item) => map[item.id] === true).length
  return { done, total: TEACHER_CHECKLIST_ITEMS.length }
}

// ---------- 匿名课后反馈问卷 ----------
export const CARD_FIT_OPTIONS = [
  '很贴合，学生能直接对照解题',
  '基本贴合，需教师口头补充示例',
  '部分偏难或偏长，建议精简',
  '本节课未展开使用知识卡',
]

export const PACING_OPTIONS = [
  '45 分钟节奏刚好，五步均能走完',
  '前松后紧，第 4–5 步讨论时间偏紧',
  '前紧后松，读题与建模阶段耗时较长',
  '需拆分为两课时或课前预习',
]

export function emptyFeedbackForm() {
  return {
    stuckSteps: [],
    cardFit: CARD_FIT_OPTIONS[0],
    pacing: PACING_OPTIONS[0],
    scaffoldUsed: '只用静态提示',
    notes: '',
  }
}

export function buildFeedbackMarkdown(caseData, form = emptyFeedbackForm()) {
  const clean = form || emptyFeedbackForm()
  const stuckTitles = Array.isArray(clean.stuckSteps) && clean.stuckSteps.length > 0
    ? clean.stuckSteps
        .map((id) => {
          const idx = CASE_STEPS.findIndex((s) => s.id === id)
          return idx >= 0 ? '第 ' + (idx + 1) + ' 步·' + CASE_STEPS[idx].title : null
        })
        .filter(Boolean)
    : []

  const lines = [
    '# 匿名课后反馈问卷 · ' + (caseData?.title || '中学建模课堂案例'),
    '',
    '> 匿名 / 去标识化教学记录：本问卷不采集教师姓名、学生姓名、学号或班级个人标识，仅用于改进课堂节奏、案例提示与知识卡适切性。',
    '',
    '- 对应案例：' + (caseData?.title || '未指定') + (caseData?.id ? '（' + caseData.id + '）' : ''),
    '- 适用学段：' + (caseData?.level === 'senior' ? '高中' : '初中'),
    '- 提示支架模式：' + (clean.scaffoldUsed || '只用静态提示'),
    '',
    '## 1. 学生最容易卡住的环节',
    stuckTitles.length > 0 ? '- ' + stuckTitles.join('；') : '- （尚未勾选，打印后可手写勾选：' + CASE_STEPS.map((s, i) => '□ ' + (i + 1) + '.' + s.title).join('  ') + '）',
    '',
    '## 2. 关联知识卡适切性',
    '- ' + (clean.cardFit || '未填写'),
    '',
    '## 3. 45 分钟课堂节奏适配度',
    '- ' + (clean.pacing || '未填写'),
    '',
    '## 4. 教师观察与改进建议（开放记录）',
    clean.notes && clean.notes.trim() ? clean.notes.trim() : '（留空：可记录学生典型表述、板书调整或下轮试课改动点）',
    '',
  ]
  return lines.join('\n')
}
