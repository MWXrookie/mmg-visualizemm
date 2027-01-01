/**
 * 大学知识卡片富内容：第二批 20 张核心现役卡（零冲突独立模块）
 *
 * 设计准绳：《MMG 知识卡片板块全局设计总纲》（2026-12-27）
 * Schema 对齐：完全兼容 web/src/university/RichCardBody.jsx
 *   - origin: { angle, title, summary, source }
 *   - formula: LaTeX string（KaTeX 渲染）
 *   - symbols: [{ sym, latex, meaning, scale }]
 *   - boundaries: { useWhen, avoidWhen, compareWith: [{ id, title, diff }] }
 *   - coreCase: { title, scenario, slice, takeaway }
 *   - pitfalls: [{ title, detail }]
 *   - transferPractice: { skippable, scenario, question, reasoningCollapsedByDefault, reasoning, failureCase }
 *   - 附加元信息: id, depth ('light'|'medium'|'deep'), entryAngle, judgmentGoal, hasLab
 *
 * 零重叠承诺：与首批 36 张卡（stats/ml-ts/opt-sim）及 simulated-annealing 完全零重叠。
 */

export const BATCH2_RICH_CARDS = {
  "variance": {
    "id": "variance",
    "depth": "light",
    "entryAngle": "painpoint",
    "judgmentGoal": "在两组数据均值相近甚至相等时，能用标准差或四分位距（IQR）独立判断哪组更稳定，并依据分布是否偏态或含极端值决定该报标准差还是 IQR。",
    "origin": {
      "angle": "现实痛点",
      "title": "平均等待都是 6 分钟，为何用户体验天差地别",
      "summary": "仅看平均数会把“每人稳定等 6 分钟”和“一半人等 1 分钟、一半人等 11 分钟”混为一谈。为了量化观测值围绕中心的分散程度，Karl Pearson 在 1894 年引入“标准差（standard deviation）”一词，Ronald Fisher 在 1918 年将平方偏差的平均命名为“方差（variance）”；而在长尾或含极端值的场景中，John Tukey 推广的四分位距（IQR = Q3 − Q1）则提供了不被个别离群点拉爆的稳健离散度。",
      "source": "Karl Pearson (1894), Philosophical Transactions of the Royal Society A, 185, 71–110; R. A. Fisher (1918), Transactions of the Royal Society of Edinburgh, 52, 399–433; John W. Tukey (1977), Exploratory Data Analysis."
    },
    "formula": "s = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}, \\qquad \\mathrm{IQR} = Q_{0.75} - Q_{0.25}",
    "symbols": [
      {
        "sym": "x_i, \\bar{x}",
        "latex": "x_i,\\;\\bar{x}",
        "meaning": "第 i 个观测值与样本均值",
        "scale": "保持原始物理量纲（如分钟、元、毫米）"
      },
      {
        "sym": "n",
        "latex": "n",
        "meaning": "样本量；样本方差分母取 n − 1（Bessel 校正）以使 s² 成为总体方差的无偏估计",
        "scale": "正整数，至少 n ≥ 2；若掌握全部总体而非抽样则分母取 N"
      },
      {
        "sym": "s, s^2",
        "latex": "s,\\;s^2",
        "meaning": "样本标准差与样本方差",
        "scale": "s 与原数据同量纲；s² 为原量纲的平方，跨量纲不可直接比数值"
      },
      {
        "sym": "IQR",
        "latex": "\\mathrm{IQR}",
        "meaning": "四分位距，覆盖排序后中间 50% 观测的跨度",
        "scale": "与原数据同量纲，崩溃点 25%，对单侧极端长尾高度稳健"
      }
    ],
    "boundaries": {
      "useWhen": [
        "数据近似对称且无严重离群值时，配合均值报告标准差 s，便于后续接入正态近似、置信区间与方差分解。",
        "数据明显右偏（如等待时间、收入、理赔额）或含未确认极端值时，配合中位数报告 IQR。"
      ],
      "avoidWhen": [
        "仅用变异系数 CV = s / x̄ 比较稳定性，却忽略均值接近 0 或可取负值（如摄氏温度、净收益率）——分母趋近零会导致 CV 爆炸失真。",
        "数据呈明显双峰（两类异质群体混在一起），单一标准差或 IQR 都会掩盖“组内集中、组间分裂”的结构。"
      ],
      "compareWith": [
        {
          "id": "quantile",
          "title": "均值、中位数与分位数",
          "diff": "分位数与均值回答“典型水平或尾部阈值在哪”，方差、标准差与 IQR 回答“数据围绕中心散得有多开”。"
        },
        {
          "id": "outliers",
          "title": "稳健异常检测 IQR / MAD",
          "diff": "本卡用标准差与 IQR 总结整体离散程度；异常检测进一步以 IQR 或 MAD 为标尺筛查可疑极端点。"
        }
      ]
    },
    "coreCase": {
      "title": "同为平均等待 6 分钟的两支窗口队列（与建模实验室同源）",
      "scenario": "窗口甲 5 位顾客的等待时间均为 6 分钟（[6, 6, 6, 6, 6]）；窗口乙 5 位顾客的等待时间为 [2, 5, 6, 7, 10] 分钟。两队样本均值完全相同，均为 6 分钟。",
      "slice": "窗口甲的总体标准差为 0 分钟；窗口乙两端向两侧拉开后，偏差平方和增大，总体标准差升至约 2.61 分钟（样本标准差约 2.92 分钟），说明乙队体验波动明显更大。",
      "takeaway": "均值只决定“总耗时的平均摊派”，标准差与 IQR 才决定排队体验是否可预期；如果把单位从分钟换成秒，标准差放大 60 倍而方差放大 3600 倍，因此汇报离散度必须附带单位。"
    },
    "pitfalls": [
      {
        "title": "直接拿方差数值与均值加减",
        "detail": "方差的单位是原单位的平方（如分钟²），不能写“6 ± 方差”，只有开方后的标准差才能与均值同量纲比较。"
      },
      {
        "title": "在严重右偏数据中只报“均值 ± 标准差”",
        "detail": "当标准差大于均值时，按正态直觉画出的“均值 − 2s”会出现负等待时间或负收入，此时应改报中位数与 IQR。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某校园快递站记录某时段 6 件包裹的取件耗时（单位：分钟）：[2, 3, 3, 4, 4, 32]，其中 32 分钟源于货架扫码枪临时故障。",
      "question": "如果要向同学说明“平时取件一般波动多大”，应该优先报告标准差还是 IQR？如果把单位换算成秒，两者各如何变化？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "排序后 Q1 = 3、Q3 = 4，IQR = 1 分钟，准确刻画了正常取件的集中波动；而样本标准差约为 11.78 分钟，几乎完全被 32 分钟这一故障点主导。单位从分钟换为秒后，IQR 变为 60 秒、标准差放大 60 倍，两者均为线性尺度变换。",
      "failureCase": "若不加核查直接删掉 32 分钟并宣称“取件耗时绝不超过 4 分钟”，则会掩盖设备故障风险；更严谨的做法是同时保留故障记录、分别汇报正常态（中位数与 IQR）与故障态尾部耗时。"
    },
    "hasLab": true
  },
  "contingency": {
    "id": "contingency",
    "depth": "light",
    "entryAngle": "counterexample",
    "judgmentGoal": "在阅读分类交叉表时，能区分行比例、列比例与联合比例的分母，并能通过分层交叉表识别混杂变量引发的辛普森悖论。",
    "origin": {
      "angle": "反直觉反例",
      "title": "大多数院系女生录取率持平或更高，全校汇总为何反而更低",
      "summary": "1973 年加州大学伯克利分校研究生录取数据汇总显示，男性总体录取率约 44%、女性约 35%；但按院系拆开交叉表后，绝大多数院系女性录取率与男性持平甚至略高。原因在于女性更多申请了录取率极低的热门院系，院系构成了强烈的混杂变量。这种“分层结论与合并结论方向相反”的现象，由 Edward H. Simpson（1951）与更早的 Karl Pearson（1899）、Udny Yule（1903）系统阐述，被称为辛普森悖论。",
      "source": "P. J. Bickel, E. A. Hammel, & J. W. O'Connell (1975), \"Sex Bias in Graduate Admissions: Data from Berkeley\", Science, 187(4175), 398–404; E. H. Simpson (1951), JRSS-B, 13(2), 238–241."
    },
    "formula": "P(A \\mid B) = \\frac{n_{AB}}{n_B} = \\sum_{k=1}^{K} P(A \\mid B, C_k)\\, P(C_k \\mid B)",
    "symbols": [
      {
        "sym": "n_{AB}, n_B",
        "latex": "n_{AB},\\;n_B",
        "meaning": "同时落入类别 A 与 B 的频数，以及条件群体 B 的边际频数",
        "scale": "非负整数计数；汇报百分比时必须同步给出分母 n_B"
      },
      {
        "sym": "P(A \\mid B)",
        "latex": "P(A \\mid B)",
        "meaning": "在给定 B 条件下事件 A 发生的条件比例",
        "scale": "无量纲，取值区间 [0, 1]；一般不等于 P(B | A)"
      },
      {
        "sym": "C_k",
        "latex": "C_k",
        "meaning": "第 k 个分层变量类别（潜在混杂因素，如院系、病情轻重）",
        "scale": "互斥且完备的分类层；合并比例是各层条件比例按层占比 P(C_k | B) 的加权平均"
      }
    ],
    "boundaries": {
      "useWhen": [
        "两个或多个变量均为分类/离散型（如教学方案 × 是否达标、渠道 × 复购等级），需要呈现频数分布与条件转化率。",
        "怀疑总体汇总比例受人群构成差异扭曲，需要按关键背景变量拆层核查。"
      ],
      "avoidWhen": [
        "把连续变量随意切成两三段塞进交叉表，会损失大量信息且切点不同可能得出相反结论。",
        "仅凭列联表观察到辛普森翻转就机械断定“必须看分层”或“必须看合并”——究竟该用分层还是合并结论，取决于变量间的因果结构（混杂变量应分层，中介变量则不应盲目分层）。"
      ],
      "compareWith": [
        {
          "id": "hypothesis-test",
          "title": "卡方独立性与 Fisher 精确检验",
          "diff": "本卡负责把频数与条件比例算对、看清分层结构；卡方/Fisher 检验进一步判断行列差异是否超出随机抽样波动。"
        },
        {
          "id": "bayesian",
          "title": "条件概率与贝叶斯更新",
          "diff": "交叉表的行列条件比例互换对应 P(A|B) 与 P(B|A) 的区分，贝叶斯公式给出在已知边际先验时两者的精确换算。"
        }
      ]
    },
    "coreCase": {
      "title": "两家诊所的总体治愈率与分病情治愈率",
      "scenario": "教学模拟数据：诊所甲接诊 100 名重症（治愈 70 人，70%）与 20 名轻症（治愈 19 人，95%），总治愈率 89/120 ≈ 74.2%；诊所乙接诊 20 名重症（治愈 12 人，60%）与 100 名轻症（治愈 90 人，90%），总治愈率 102/120 = 85.0%。",
      "slice": "无论重症组（70% vs 60%）还是轻症组（95% vs 90%），诊所甲的治愈率都高出 5–10 个百分点；但汇总表里诊所乙反而高出 10.8 个百分点，因为乙接诊了更大比例的轻症患者。",
      "takeaway": "总体比例是各层比例按样本构成的加权平均；只要各组人群构成悬殊，直接拿汇总表排名就会得出与每层事实完全相反的判断。"
    },
    "pitfalls": [
      {
        "title": "混淆 P(达标 | 使用新方法) 与 P(使用新方法 | 达标)",
        "detail": "在 2×2 表中把行百分比和列百分比看反是最常见的口径错误，制表时应在表头显式写清“分母 = 行合计”或“分母 = 列合计”。"
      },
      {
        "title": "只报百分比、隐藏频数分母",
        "detail": "“提升至 100%”在分母为 2 人时毫无说服力；任何交叉表都应同时给出频数与比例。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某网课平台对比两套练习系统：系统 A 在“零基础学员”中完课率 50%（100/200）、在“有基础学员”中 80%（40/50）；系统 B 在零基础中 45%（18/40）、在有基础中 75%（150/200）。",
      "question": "计算两套系统的总体完课率，判断是否发生辛普森悖论；如果要向教研组汇报哪套系统更有效，应该展示哪一层数据？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "系统 A 总体完课率 = (100+40)/250 = 56%，系统 B 总体完课率 = (18+150)/240 = 70%。尽管系统 A 在两个分层中都高出 5 个百分点，总体却落后 14 个百分点，构成典型辛普森悖论。因为“学员原有基础”是分配前已存在的混杂变量，应按基础分层比较（或按统一标准人群加权）。",
      "failureCase": "若平台后续查明“基础分类”并非入学前测得，而是根据使用系统后第一周的得分划分的，那么按它分层反而会把系统的前期效果切碎（错误控制中介变量），此时分层对比同样会失真。"
    },
    "hasLab": false
  },
  "correlation": {
    "id": "correlation",
    "depth": "medium",
    "entryAngle": "counterexample",
    "judgmentGoal": "能结合散点图区分线性关联（Pearson r）与单调关联（Spearman ρ），明确“r = 0 不代表独立”以及“高相关不代表因果”。",
    "origin": {
      "angle": "反直觉反例",
      "title": "精确服从 y = x² − 8 的 17 个点，相关系数为何是 0",
      "summary": "积矩相关系数由 Francis Galton 提出概念、Karl Pearson 在 1895 年完成数学化定义，用以度量两变量沿直线的共变紧密度；Charles Spearman 在 1904 年提出基于排序（秩）的相关系数，以应对非正态或单调弯曲关系。然而，1973 年 Francis Anscombe 构造的四组著名散点（Anscombe's Quartet）证明：完全相同的 r ≈ 0.816 可以对应直线、抛物线、单点离群和垂直线四种截然不同的数据结构——不画散点图而只看 r，极易把强非线性关系误判为“毫无关系”。",
      "source": "Karl Pearson (1895), Proceedings of the Royal Society of London, 58, 240–242; Charles Spearman (1904), American Journal of Psychology, 15(1), 72–101; F. J. Anscombe (1973), The American Statistician, 27(1), 17–21."
    },
    "formula": "r = \\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum_{i=1}^{n}(x_i - \\bar{x})^2 \\sum_{i=1}^{n}(y_i - \\bar{y})^2}}, \\qquad \\rho_S = r\\big(\\mathrm{rank}(x),\\, \\mathrm{rank}(y)\\big)",
    "symbols": [
      {
        "sym": "r",
        "latex": "r",
        "meaning": "Pearson 样本线性相关系数",
        "scale": "无量纲，取值 [-1, 1]；对 x、y 的正线性尺度变换不变；任一列恒定时分母为 0 而无定义"
      },
      {
        "sym": "\\rho_S",
        "latex": "\\rho_S",
        "meaning": "Spearman 秩相关系数（将原值替换为排序秩后再算 Pearson r）",
        "scale": "无量纲，取值 [-1, 1]；对任意严格单调递增变换不变，对离群值更稳健"
      },
      {
        "sym": "x_i, y_i",
        "latex": "x_i,\\;y_i",
        "meaning": "成对观测的第 i 个样本值，必须对应同一观测对象与同一时间口径",
        "scale": "x 与 y 可拥有完全不同的物理单位（如℃ 与 kWh）"
      }
    ],
    "boundaries": {
      "useWhen": [
        "已绘制散点图，确认两连续变量呈近似直线趋势且无极端高杠杆点时，使用 Pearson r。",
        "散点呈单调弯曲（如幂律、对数增长）、含明显离群点或变量为有序等级时，改用 Spearman ρ（或 Kendall τ）。"
      ],
      "avoidWhen": [
        "散点呈 U 形、倒 U 形或周期波动（非单调关系）：Pearson r 与 Spearman ρ 都可能接近 0，此时需改用非线性回归、分段建模或互信息/距离相关。",
        "将多个不同子群体混在一起直接算总相关，忽略分组结构（可能因组间差异制造虚假强相关）。",
        "把观测数据的 r 很高直接表述为“x 导致 y”。"
      ],
      "compareWith": [
        {
          "id": "linear-regression",
          "title": "线性回归",
          "diff": "相关系数对称度量共变紧密度，不区分自变量与因变量且无量纲；线性回归区分 x → y 并给出带物理单位的斜率与预测方程。"
        },
        {
          "id": "experiment",
          "title": "观察研究与随机对照",
          "diff": "相关系数只能刻画统计伴随；要确认因果效应，需要随机对照设计或严谨的因果识别策略来排除混杂因素。"
        }
      ]
    },
    "coreCase": {
      "title": "17 点对称曲线与单调弯曲对照（与建模实验室同源）",
      "scenario": "固定 17 个对称横坐标 x ∈ [-4, 4]（步长 0.5），分别生成四组曲线：线性 y = 2x、单调弯曲 y = x³/8、对称 U 形 y = x² − 8 与水平线 y = 3。",
      "slice": "线性组 r = 1, ρ = 1；单调弯曲组虽然不是直线（r ≈ 0.919 < 1），但排序完全一致，故 ρ = 1；U 形组虽能由 x 精确算出 y，却因左右对称点偏差乘积正好抵消，导致 r = 0、ρ = 0；水平线组因 y 方差为零，两者均无定义。",
      "takeaway": "r = 0 只能说明“没有线性趋势”，绝不能推出两个变量统计独立；计算相关系数前必须先画散点图。"
    },
    "pitfalls": [
      {
        "title": "把“r = 0”等同于“两变量独立”",
        "detail": "独立一定推出线性相关为 0（在二阶矩存在前提下），但反过来完全不成立——对称非线性关系可以给出精确为 0 的相关系数。"
      },
      {
        "title": "单个极端离群点把无关散点拉出假高相关",
        "detail": "在 15 个随机散点外加 1 个右上角极端点，Pearson r 可瞬间飙升到 0.8 以上，而 Spearman ρ 几乎不受影响。"
      },
      {
        "title": "把相关系数显著（p < 0.05）等同于关系很强",
        "detail": "当样本量 n = 10000 时，r = 0.03 也能给出极小的 p 值，却几乎没有实际解释力。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "若把 U 形关系 y = x² − 8 的观测区间限制在右半支 x ∈ [0, 4]（共 9 个点），重新计算 Pearson r 和 Spearman ρ。",
      "question": "这两个系数此时都会等于 1 吗？如果把其中一个点 y 误录为原值的 10 倍，哪个系数变化更剧烈？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "在 x ∈ [0, 4] 上 y = x² − 8 严格递增，排序完全一致，因此 Spearman ρ = 1；但 9 个点落在抛物线而非直线上，因此 Pearson r < 1（约为 0.96）。若某点 y 误录为 10 倍，Pearson r 会被平方偏差显著拉偏，而只要该点仍保持最大排序，Spearman ρ 仍保持为 1。",
      "failureCase": "若误把 Spearman ρ = 1 当成“y 与 x 成正比直线关系”并拿去做线性外推，则在 x > 4 处会严重低估抛物线的加速增长。"
    },
    "hasLab": true
  },
  "clt": {
    "id": "clt",
    "depth": "deep",
    "entryAngle": "history",
    "judgmentGoal": "能判断何时可以借助中心极限定理对样本均值做正态近似，以及何时因重尾分布、强相关性或样本量过小导致正态近似失效。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "为什么大量独立随机波动相加后，总爱聚成钟形曲线",
      "summary": "1733 年 Abraham de Moivre 在计算抛硬币二项分布的高阶概率时，首次用指数函数逼近二项分布；1810 年 Pierre-Simon Laplace 将其推广到一般独立同分布随机变量之和，用于解释天文测量误差的聚合规律。1901 年 Aleksandr Lyapunov 给出首个严格证明，1920 年 George Pólya 将该定理命名为“中心极限定理（Central Limit Theorem）”——意指它在概率论中的核心地位，而非“向中心聚集”。",
      "source": "Abraham de Moivre (1733), Approximatio ad Summam Terminorum Binomii (a+b)^n in Seriem Expansi; P.-S. Laplace (1812), Théorie analytique des probabilités; George Pólya (1920), Mathematische Zeitschrift, 8, 171–181."
    },
    "formula": "\\frac{\\bar{X}_n - \\mu}{\\sigma / \\sqrt{n}} \\xrightarrow{d} \\mathcal{N}(0, 1) \\quad (n \\to \\infty),\\qquad \\text{前提：}X_1,\\dots,X_n\\text{ 独立同分布且 }0 < \\sigma^2 < \\infty",
    "symbols": [
      {
        "sym": "\\bar{X}_n",
        "latex": "\\bar{X}_n",
        "meaning": "n 个随机变量的样本均值 (1/n) Σ X_i",
        "scale": "与原始变量 X 同量纲；CLT 近似的是样本均值（或样本和）的分布，而非单个观测 X_i 的分布"
      },
      {
        "sym": "\\mu, \\sigma",
        "latex": "\\mu,\\;\\sigma",
        "meaning": "单个变量的总体均值与总体标准差",
        "scale": "与 X 同量纲；关键前提是总体方差 σ² 必须有限（如柯西分布方差无穷，CLT 失效）"
      },
      {
        "sym": "\\sigma / \\sqrt{n}",
        "latex": "\\sigma / \\sqrt{n}",
        "meaning": "样本均值的标准误（Standard Error），反映均值估计的抽样波动幅度",
        "scale": "与 X 同量纲；随 √n 衰减，精度提高一倍需将样本量增至 4 倍"
      }
    ],
    "boundaries": {
      "useWhen": [
        "目标关注的是大量独立同分布观测的“均值”或“总量”（如日均订单耗时、批量产品总重），且原始分布方差有限、偏态不极端。",
        "为大样本置信区间、z 检验或蒙特卡洛均值误差界提供解析近似。"
      ],
      "avoidWhen": [
        "误把 CLT 套在“单个观测值”上——即使 n = 10000，单个订单的等待时间依然服从原右偏分布，不会变成正态分布。",
        "数据来自重尾/幂律分布（方差极大或无穷，如极端金融亏损、社交网络粉丝数），此时即便 n = 1000，样本均值仍可能严重偏斜。",
        "观测之间存在强时间自相关或聚类相关（如连续 30 天的气温），有效独立样本量远小于表面 n，直接套 σ/√n 会严重低估标准误。"
      ],
      "compareWith": [
        {
          "id": "convergence",
          "title": "大数定律与模拟误差",
          "diff": "大数定律只保证样本均值在 n 增大时收敛到真值 μ；中心极限定理更进一步，刻画收敛速度为 1/√n 且标准化误差服从标准正态分布。"
        },
        {
          "id": "bootstrap",
          "title": "自助法 Bootstrap",
          "diff": "当样本量偏小、分布极度偏态或关注中位数/分位数而非均值时，CLT 近似可能不准，可用 Bootstrap 非参数重抽样估计抽样分布。"
        }
      ]
    },
    "coreCase": {
      "title": "单笔外卖配送时长右偏，但 40 单均值趋近正态",
      "scenario": "教学模拟：单笔外卖配送时长服从均值为 30 分钟、标准差为 12 分钟的右偏分布（绝大多数在 20–35 分钟，少数恶劣天气超过 60 分钟）。",
      "slice": "抽取 1 单时分布高度右偏；但将独立抽取的 n = 40 单取平均，样本均值的标准误缩为 12/√40 ≈ 1.90 分钟，其抽样分布已相当接近 N(30, 1.90²)，95% 的日均时长落在约 [26.3, 33.7] 分钟。",
      "takeaway": "CLT 让“均值估计”变得可预测，但前提是各单彼此独立；若遇到全城暴雨导致 40 单同时延误（正相关），均值波动会远大于 1.90 分钟。"
    },
    "pitfalls": [
      {
        "title": "盲信“n ≥ 30 就一定正态”",
        "detail": "n ≥ 30 只是对称或轻偏分布的经验口诀；对极端右偏或低概率二项分布（如 p = 0.005），n = 30 远不足以让正态近似成立。"
      },
      {
        "title": "混淆标准差 σ 与标准误 σ/√n",
        "detail": "描述个体离散程度用标准差 σ；描述样本均值有多准用标准误 σ/√n。样本量增大只会让标准误缩小，不会让个体差异消失。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某系统单次请求的响应时间独立同分布，均值 120 ms，标准差 60 ms（明显右偏）。工程师连续记录了某秒内并发的 36 次请求，用 CLT 算出均值标准误为 60/√36 = 10 ms。",
      "question": "1) 如果这 36 次请求确实相互独立，均值标准误 10 ms 是否合理？2) 如果这 36 次请求都在同一秒命中了同一台发生抖动的数据库，10 ms 的估计会偏大还是偏小？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "1) 若严格独立且分布偏态不极端，标准误确实为 60/√36 = 10 ms（不过仍需留意 36 次对强右偏分布的尾部近似精度）。2) 同一秒共享数据库抖动导致 36 次请求呈正相关，真实样本均值方差会大于 σ²/n，因此 10 ms 会严重低估真实不确定性。",
      "failureCase": "若据此按 120 ± 20 ms 设定告警阈值，正常并发波动就会频繁触发误报；若换成监控“第 99 百分位耗时（P99）”，更不能直接套均值 CLT 公式。"
    },
    "hasLab": false
  },
  "poisson": {
    "id": "poisson",
    "depth": "medium",
    "entryAngle": "history",
    "judgmentGoal": "能根据“独立、平稳、稀有计数”三条前提判断是否适用泊松分布与指数等待间隔，并能用“方差/均值比（过离散检验）”排查泊松假设是否破产。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从法庭误判到普鲁士骑兵马踢事故",
      "summary": "1837 年法国数学家 Siméon Denis Poisson 在研究陪审团判决概率时，将二项分布中“试验次数 n 很大、单次发生概率 p 很小、乘积 np = λ 保持常数”的极限形式写成泊松分布。1898 年 Ladislaus Bortkiewicz 统计了普鲁士军队 10 个骑兵团连续 20 年（共 200 个团·年）被马踢死的罕见事故频数，发现观测频数与 λ ≈ 0.61 的泊松分布高度吻合，使其成为排队、通信、可靠性与流行病计数建模的基石。",
      "source": "S.-D. Poisson (1837), Recherches sur la probabilité des jugements; L. von Bortkiewicz (1898), Das Gesetz der kleinen Zahlen."
    },
    "formula": "P(N = k) = \\frac{\\lambda^k e^{-\\lambda}}{k!} \\quad (k = 0,1,2,\\dots), \\qquad f_T(t) = \\mu e^{-\\mu t} \\quad (t \\ge 0,\\; \\lambda = \\mu \\Delta t)",
    "symbols": [
      {
        "sym": "N, k",
        "latex": "N,\\;k",
        "meaning": "给定时间窗 Δt（或空间区域）内事件发生的非负整数次数",
        "scale": "无量纲计数 k ∈ {0, 1, 2, …}；泊松分布强制满足 E[N] = Var(N) = λ"
      },
      {
        "sym": "\\lambda",
        "latex": "\\lambda",
        "meaning": "单位观测窗口内的平均发生次数（速率参数）",
        "scale": "无量纲正数（与窗口长度 Δt 成正比：λ = μ·Δt）；更换时间窗口必须同步缩放 λ"
      },
      {
        "sym": "T, \\mu",
        "latex": "T,\\;\\mu",
        "meaning": "相邻两次泊松到达之间的等待时间 T，以及单位时间到达率 μ",
        "scale": "T 带时间量纲（如分钟），μ 单位为 [次/时间]；平均间隔 E[T] = 1/μ，且具无记忆性"
      }
    ],
    "boundaries": {
      "useWhen": [
        "事件在连续时间或空间中独立随机发生、单位时段内平均速率恒定、且极短时间内同时发生两次的概率可忽略（如平峰期客服来电、低频设备故障）。",
        "需要把“每小时来多少人（泊松计数）”与“前后两人隔多久来（指数间隔）”互换建模。"
      ],
      "avoidWhen": [
        "样本方差远大于样本均值（过离散，如团购集中下单、传染病聚集暴发），泊松分布会严重低估极端高峰概率，应改用负二项分布或复合泊松过程。",
        "到达率随时间剧烈变化（如午高峰与凌晨混为一谈），必须按时段切分或改用非齐次泊松过程 λ(t)。",
        "事件存在明显“老化/磨损”或“刚发生过短期内不再发生”的记忆效应（此时等待间隔不再服从指数分布，需考虑 Weibull 或更新过程）。"
      ],
      "compareWith": [
        {
          "id": "binomial",
          "title": "二项分布与伯努利试验",
          "diff": "二项分布存在明确试验总上限 n；泊松分布没有硬上限，适合在连续时间/空间窗口内统计稀有事件次数，也是 n 大 p 小的二项极限。"
        },
        {
          "id": "queuing-theory",
          "title": "排队论 M/M/1",
          "diff": "M/M/1 排队模型中的第一个 M 正代表“泊松到达（指数间隔）”；若实际到达呈聚集突发，排队论默认公式会低估队长。"
        }
      ]
    },
    "coreCase": {
      "title": "校园报修热线的平峰到达率与过离散体检",
      "scenario": "教学模拟：某校网络报修热线在工作日上午 9:00–11:00 平均每小时接到 4 通电话（λ = 4 次/小时），各宿舍独立报修。",
      "slice": "在泊松假设下，某一小时零来电的概率为 e⁻⁴ ≈ 1.83%，接到 8 通及以上电话的概率约 5.11%，相邻来电的平均间隔为 15 分钟。但一旦主干交换机宕机，10 分钟内瞬间涌入 40 通电话，方差远超均值，独立性瞬间失效。",
      "takeaway": "检验泊松假设的第一步不是背公式，而是算观测窗口的“方差 / 均值”：若比值远大于 1，说明存在聚集或时段混杂，直接套泊松会低估拥堵风险。"
    },
    "pitfalls": [
      {
        "title": "忘记同步换算窗口尺度 λ = μ·Δt",
        "detail": "把“每小时 4 次”直接代进“每 15 分钟”的泊松公式而不除以 4，会让所有概率计算错位。"
      },
      {
        "title": "把指数分布的“无记忆性”误解为“等得越久越快到”",
        "detail": "若到达服从泊松过程，已经等了 10 分钟还没来下一通电话，未来还要等的期望时间依然是 1/μ，而非变短。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某小型打印店统计了 50 个平峰 10 分钟窗口的顾客到达数，得到样本均值 2.4 人、样本方差 6.8 人²。",
      "question": "能否直接用 λ = 2.4 的泊松分布估算“10 分钟来 6 人以上”的概率来决定是否加开一台打印机？为什么？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "不能直接套用。泊松分布要求方差等于均值，此处方差/均值 ≈ 2.83，存在明显过离散（例如同学常三五成群在下课瞬间结伴来打印）。直接套泊松会严重低估 6 人以上的突发拥堵概率，导致低配打印机数量。",
      "failureCase": "若硬套 λ = 2.4 泊松公式，算出 P(N ≥ 6) ≈ 3.6%，老板据此不增配设备；实际因结伴到达导致排队高频爆发，应改用负二项分布或分“课间/课中”时段建模。"
    },
    "hasLab": false
  },
  "significance": {
    "id": "significance",
    "depth": "deep",
    "entryAngle": "history",
    "judgmentGoal": "能准确说出 p 值的条件概率定义，同时报告效应量与置信区间，避免把“统计显著”等同于“业务重要”或把“p ≥ 0.05”等同于“原假设为真”。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "Fisher 的显著性证据与 Neyman–Pearson 的决策框架",
      "summary": "现代假设检验其实是两派思想的历史融合：1925 年 Ronald Fisher 在《研究工作者的统计方法》中用 p 值度量“假定零假设成立时，观测数据有多反常”，将之视为连续证据；1933 年 Jerzy Neyman 与 Egon Pearson 则引入备择假设 H₁、显著性水平 α（第一类错误率）与功效 1−β（控制第二类错误），将其改造成长期重复抽样下的决策规则。2016 年美国统计学会（ASA）发表罕见官方声明，警示将 p < 0.05 当作唯一真理门槛的滥用。",
      "source": "R. A. Fisher (1925), Statistical Methods for Research Workers; J. Neyman & E. S. Pearson (1933), Phil. Trans. R. Soc. A, 231, 289–337; R. L. Wasserstein & N. A. Lazar (2016), The American Statistician, 70(2), 129–133."
    },
    "formula": "z = \\frac{\\bar{x} - \\mu_0}{\\sigma / \\sqrt{n}}, \\qquad p = 2\\,\\Phi(-|z|) = P\\big(|Z| \\ge |z_{\\mathrm{obs}}| \\mid H_0\\big)",
    "symbols": [
      {
        "sym": "\\mu_0",
        "latex": "\\mu_0",
        "meaning": "零假设 H₀ 设定的基准总体均值（待质疑的基准）",
        "scale": "与观测指标 x 同量纲（如 100 克）"
      },
      {
        "sym": "\\sigma / \\sqrt{n}",
        "latex": "\\sigma / \\sqrt{n}",
        "meaning": "样本均值的标准误；仅在总体标准差 σ 已知时用 z 检验，未知 σ 时改用样本标准差 s 与 t 分布",
        "scale": "与 x 同量纲；n 增大 4 倍，标准误减半，相同均值差会得到翻倍的 |z|"
      },
      {
        "sym": "p",
        "latex": "p",
        "meaning": "双侧 p 值：假定 H₀ 与所有模型前提成立时，出现至少与当前样本同样极端结果的概率",
        "scale": "无量纲概率，取值 [0, 1]；不是“H₀ 为真的概率”，也不是效应大小"
      }
    ],
    "boundaries": {
      "useWhen": [
        "事先明确了待检验的基准假设 H₀、显著性水平 α 以及具备实际意义的最小差异（最小重要效应），需要评估观测偏差是否可能只是随机抽样噪声。",
        "配合点估计、置信区间与业务成本阈值一起呈现决策依据。"
      ],
      "avoidWhen": [
        "总体标准差 σ 未知且样本量较小，却硬套已知 σ 的 z 检验（应改用 t 检验或置换检验）。",
        "面对海量样本（如 n = 100000）仅凭 p < 0.001 宣布“效果巨大”——微不足道的 0.1% 差异在超大样本下也会极度显著。",
        "先看数据挑出看起来差异最大的一组，再回头对同一组数据算 p 值（数据窥探/p-hacking 会让名义 α 完全失真）。"
      ],
      "compareWith": [
        {
          "id": "interval",
          "title": "点估计、标准误与置信区间",
          "diff": "显著性检验只给“是否拒绝基准”的证据强度；置信区间同时告诉你效应方向、大小范围以及估计精度，信息量更大。"
        },
        {
          "id": "power",
          "title": "检验功效与样本量",
          "diff": "显著性检验控制“无中生有”的假阳性率 α；功效分析在实验前控制“真有效却没检出”的假阴性率 β。"
        }
      ]
    },
    "coreCase": {
      "title": "包装机平均装量是否偏离 100 克（与建模实验室同源）",
      "scenario": "生产线标称每袋装量 100 克，已知单袋装量独立服从正态分布且总体标准差 σ = 10 克。抽检样本均值始终为 102 克（偏差 +2 克），分别考察样本量 n = 25 与 n = 100。",
      "slice": "当 n = 25 时，标准误为 10/√25 = 2 克，z = 1.0，双侧 p ≈ 0.3173（不拒绝 H₀）；当 n = 100 时，同样 +2 克偏差对应的标准误缩为 1 克，z = 2.0，双侧 p ≈ 0.0455（在 α = 0.05 下显著）。",
      "takeaway": "p 值同时混杂了“真实差异有多大”和“样本量有多大”两件事。即便大样本把 0.2 克的偏差检成 p < 0.01，是否停机换设备仍取决于允许公差与改造成本，而不是 p 值本身。"
    },
    "pitfalls": [
      {
        "title": "把 p = 0.03 翻译成“原假设为真的概率只有 3%”",
        "detail": "p 值是 P(数据如此极端 | H₀ 为真)，不是 P(H₀ 为真 | 数据)；要算后者需要贝叶斯先验。"
      },
      {
        "title": "把 p = 0.18 翻译成“证明两组完全没有差异”",
        "detail": "不拒绝 H₀ 只能说明当前证据不足（很可能是样本量太小、功效不够），绝不等于证明差异为零。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某电商将按钮颜色微调后做了每组 100 万次（共 200 万次）曝光的 A/B 实验，转化率从 3.00% 升至 3.07%，双侧检验 p ≈ 0.004。但改版需额外承担每年 80 万元的设计与维护成本，+0.07 个百分点的提升预计每年仅带来 25 万元毛利。",
      "question": "这项改动“统计显著”吗？应该直接上线吗？请说明判断依据。",
      "reasoningCollapsedByDefault": true,
      "reasoning": "统计上显著（p ≈ 0.004 < 0.05），因为每组 100 万的超大样本让极小的 +0.07 个百分点变化也超出了随机波动（z ≈ 2.90）。但在业务上不应上线：效应量（+0.07 个百分点）对应的年化收益 25 万元低于 80 万元成本，属于“统计显著但经济不划算”。",
      "failureCase": "若团队仅凭“p < 0.01 必须全量上线”的机械规定拍板，就会在统计显著的掩护下做出净亏损决策。"
    },
    "hasLab": true
  },
  "power": {
    "id": "power",
    "depth": "medium",
    "entryAngle": "painpoint",
    "judgmentGoal": "在动手采样或开展实验之前，能根据最小重要效应、噪声标准差与 α/β 权衡估算所需样本量，避免做出注定“看不出效果”的低功效实验。",
    "origin": {
      "angle": "现实痛点",
      "title": "花了大价钱做实验却得出“无显著差异”，究竟是真没效还是样本太少",
      "summary": "在 Neyman 与 Pearson（1933）建立两类错误框架后，心理学家 Jacob Cohen 在 1962 年系统调查了领域内已发表的实证论文，震惊地发现大量研究的统计功效甚至不足 50%——意味着即便真实效应存在，做实验也和抛硬币一样大概率检不出来。Cohen 在 1988 年专著中确立了事前功效分析（a priori power analysis）的标准流程，把“先算样本量再采样”变成实验设计的必备门槛。",
      "source": "J. Neyman & E. S. Pearson (1933); Jacob Cohen (1962), Journal of Abnormal and Social Psychology, 65(3), 145–153; Jacob Cohen (1988), Statistical Power Analysis for the Behavioral Sciences (2nd ed.)."
    },
    "formula": "\\text{Power} = 1 - \\beta = P(\\text{拒绝 } H_0 \\mid H_1 \\text{ 为真}), \\qquad n_{\\text{每组}} \\approx \\frac{2\\,(z_{1-\\alpha/2} + z_{1-\\beta})^2\\,\\sigma^2}{\\delta^2}",
    "symbols": [
      {
        "sym": "\\alpha, \\beta",
        "latex": "\\alpha,\\;\\beta",
        "meaning": "第一类错误率（假阳性）与第二类错误率（假阴性）；常用基线 α = 0.05、功效 1−β = 0.80",
        "scale": "无量纲概率，取值 (0, 1)；降低 α 或提高功效都会增大所需样本量"
      },
      {
        "sym": "\\delta",
        "latex": "\\delta",
        "meaning": "业务上认为值得检出的最小真实差异（Minimum Detectable Effect, MDE）",
        "scale": "与观测指标同量纲；样本量与 δ² 成反比——想检出减半的效应，样本量需增至 4 倍"
      },
      {
        "sym": "\\sigma",
        "latex": "\\sigma",
        "meaning": "单次观测的预期总体标准差（来自历史数据或预实验）",
        "scale": "与观测指标同量纲；标准化效应量 Cohen's d = δ / σ 无量纲"
      }
    ],
    "boundaries": {
      "useWhen": [
        "准备开展问卷调查、A/B 测试、工艺对比或教学对照实验之前，预算有限时用来评估“能凑到的样本量是否足以检出目标效应”。",
        "需要向合作方解释“为什么 15 个样本不可能可靠检验出 3% 的转化率提升”。"
      ],
      "avoidWhen": [
        "实验结束后把“观测到的样本差异”代回公式算所谓“事后观测功效（observed post-hoc power）”——它是 p 值的一一对应函数，不提供任何新信息，不如直接看效应置信区间。",
        "缺乏对 σ 或 δ 的任何现实依据，胡乱套用“d = 0.5”而不结合业务容忍度。"
      ],
      "compareWith": [
        {
          "id": "significance",
          "title": "假设检验、p 值与效应量",
          "diff": "假设检验在拿到数据后回答“证据有多反常”；功效分析在采集数据前回答“需要多少样本才不至于漏掉真实效应”。"
        },
        {
          "id": "experiment",
          "title": "观察研究与随机对照",
          "diff": "功效分析决定样本规模；随机对照与区组配对则通过降低组内噪声 σ 或消除混杂，从源头提高功效。"
        }
      ]
    },
    "coreCase": {
      "title": "教学改革试点班的样本量预算",
      "scenario": "某课程希望检验新实验课能否将期末均分至少提高 δ = 5 分（历史成绩标准差 σ = 15 分，对应 d = 1/3），双侧 α = 0.05、目标功效 80%（z₀.₉₇₅ ≈ 1.96, z₀.₈₀ ≈ 0.84）。",
      "slice": "代入两独立组近似公式：n_每组 ≈ 2 × (1.96 + 0.84)² × 15² / 5² ≈ 141 人，两组共需约 282 人。若学校只批准了每组 25 人的小班试点，在真提分 5 分的情况下，检出显著的概率（功效）仅约 21%。",
      "takeaway": "每组 25 人去做 d = 1/3 的独立组对比，即使新方法真的有效，也有近 80% 的概率得到“不显著”；此时要么扩大样本，要么改用前后测配对设计压低方差。"
    },
    "pitfalls": [
      {
        "title": "忽略 δ² 的平方反比代价",
        "detail": "把想检出的最小提升从 4 分收紧到 2 分，所需样本量不是翻倍，而是暴增为 4 倍。"
      },
      {
        "title": "把“事后功效低”当成“本来就有效只是样本不够”的借口",
        "detail": "实验结束后应直接报告均值差的 95% 置信区间，看区间是否涵盖有业务意义的效应，而不是拿事后功效自圆其说。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某咖啡馆想测试新配方能否把顾客评分（满分 10 分，历史标准差 σ = 1.6 分）提高 0.4 分，设定 α = 0.05、功效 80%。",
      "question": "每组大约需要多少名独立试喝顾客？如果预算最多只够请每组 40 人，团队应如何调整设计而不是硬做？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "n_每组 ≈ 2 × (2.80)² × 1.6² / 0.4² ≈ 251 人（两组约 502 人）。每组 40 人远不够独立组检验；可行调整包括：改用同一批顾客随机顺序盲品两杯的“配对设计”以消去个体打分偏置，或诚实放宽最小可检出效应 MDE。",
      "failureCase": "若明知每组只有 40 人仍按独立组强行测试，一旦碰巧出现 p < 0.05，往往会严重高估真实提分幅度（胜者诅咒 / Type M 误差）。"
    },
    "hasLab": false
  },
  "multiplicity": {
    "id": "multiplicity",
    "depth": "medium",
    "entryAngle": "counterexample",
    "judgmentGoal": "在同时开展多项假设检验或指标筛选时，能计算家族错误率膨胀，并根据场景选择控制 FWER（Bonferroni / Holm）或 FDR（Benjamini–Hochberg）。",
    "origin": {
      "angle": "反直觉反例",
      "title": "同时测 20 项完全无效的指标，出现“显著发现”的概率高达 64%",
      "summary": "单次检验把假阳性率控在 α = 0.05 时，若对 20 项彼此独立且全部无效的指标各做一次检验，全部不误报的概率只有 0.95²⁰ ≈ 35.8%，至少误报一次的家族错误率（FWER）飙升至 64.2%。为此，Carlo Emilio Bonferroni 的不等式被用于最保守的 α/m 校正，Sture Holm（1979）给出更强效的逐步校正；而在基因表达与高维特征筛选中，Yoav Benjamini 与 Yosef Hochberg（1995）提出控制错误发现率（FDR），在检出能力与误报比例之间取得平衡。",
      "source": "S. Holm (1979), Scandinavian Journal of Statistics, 6(2), 65–70; Y. Benjamini & Y. Hochberg (1995), Journal of the Royal Statistical Society: Series B, 57(1), 289–300."
    },
    "formula": "\\mathrm{FWER} = 1 - (1 - \\alpha)^m \\quad (\\text{独立}), \\qquad \\alpha_{\\mathrm{Bonf}} = \\frac{\\alpha}{m}, \\qquad p_{(k)} \\le \\frac{k}{m} q \\;\\; (\\mathrm{BH\\text{-}FDR})",
    "symbols": [
      {
        "sym": "m",
        "latex": "m",
        "meaning": "同一批分析中同时执行的假设检验总数",
        "scale": "正整数；包括所有尝试过但未写入报告的隐性检验"
      },
      {
        "sym": "\\alpha_{\\mathrm{Bonf}}",
        "latex": "\\alpha_{\\mathrm{Bonf}}",
        "meaning": "Bonferroni 校正后的单次显著性门槛",
        "scale": "无量纲概率；不依赖各检验独立，但 m 很大时过于保守、大幅牺牲功效"
      },
      {
        "sym": "p_{(k)}, q",
        "latex": "p_{(k)},\\;q",
        "meaning": "按从小到大排序后的第 k 个 p 值，以及目标错误发现率（FDR）上限 q（如 0.05 或 0.10）",
        "scale": "无量纲；BH 过程找满足 p_(k) ≤ (k/m)q 的最大序号 k*，拒绝前 k* 项"
      }
    ],
    "boundaries": {
      "useWhen": [
        "验证性结论对哪怕一次假阳性都零容忍（如多组临床终点、关键质量仲裁），且 m 较小时，使用 Holm–Bonferroni 控制 FWER。",
        "探索性高维筛选（如从几百个特征或基因中挑候选名单，允许少量误报后续再复验），使用 Benjamini–Hochberg 控制 FDR。"
      ],
      "avoidWhen": [
        "对同一组数据跑完 50 个子群切片，只在报告里写 p 最小的 1 个，却宣称“只做了 1 次检验无需校正”。",
        "检验数成千上万时机械套用 Bonferroni，导致真正有价值的候选全部被一刀切杀掉。"
      ],
      "compareWith": [
        {
          "id": "anova",
          "title": "方差分析 ANOVA",
          "diff": "比较 k 组均值时，先用 ANOVA 做一次全局 F 检验避免两两 t 检验的多重比较膨胀；全局显著后的事后两两比较仍需 Tukey 或 Holm 校正。"
        },
        {
          "id": "validation",
          "title": "训练集、验证集与测试集",
          "diff": "多重比较校正是在统计推断中防“挑中偶然显著”；留出独立测试集是在预测建模中防“调参过拟合”，本质都是抵御选择偏差。"
        }
      ]
    },
    "coreCase": {
      "title": "20 个用户分群里冒出的“唯一显著”促销效果",
      "scenario": "教学模拟：某运营活动对整体转化率无提升（p = 0.62），团队随后按 20 个城市分别做独立检验，发现“丙城”p = 0.018，其余 19 城均大于 0.10。",
      "slice": "按 Bonferroni 校正，单城门槛应为 0.05 / 20 = 0.0025；按 BH-FDR（q = 0.05），最小 p 值门槛同样是 (1/20)×0.05 = 0.0025。0.018 远未过线，极可能是 20 次抽样里自然冒出的假阳性。",
      "takeaway": "在没有事前锁定假设的情况下，“翻遍子群找 p < 0.05”几乎必然能找到至少一个“显著”子群；必须按实际尝试的总次数 m 校正，或用新样本独立复验。"
    },
    "pitfalls": [
      {
        "title": "只按“最后写进论文的 m”而非“实际跑过的 m”校正",
        "detail": "如果先试了 30 个变量只挑 3 个放进表格，真实的多重比较压力来自 30 而非 3。"
      },
      {
        "title": "误以为 FDR = 0.05 意味着“完全没有假阳性”",
        "detail": "FDR 控制的是“被宣称显著的发现中，假阳性所占的期望比例”不超过 5%，而不是至少出现一个假阳性的概率不超过 5%。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "一项探索性研究同时筛查 5 个候选指标，排序后的 p 值依次为：0.008、0.019、0.042、0.210、0.650。",
      "question": "分别用 Bonferroni（α = 0.05）和 BH-FDR（q = 0.05）判定哪些指标显著？两者结果有何不同？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "Bonferroni 门槛为 0.05/5 = 0.010，仅第 1 项（0.008）显著。BH-FDR 门槛依次为 0.010、0.020、0.030、0.040、0.050：第 1 项 0.008 ≤ 0.010、第 2 项 0.019 ≤ 0.020、第 3 项 0.042 > 0.030，最大满足序号 k* = 2，故前 2 项显著。BH 在允许 5% 期望误发现比例下比 Bonferroni 保留了更高的检出能力。",
      "failureCase": "若这 5 个指标之间存在强烈负相关且样本量极小，标准 BH 理论保障会变弱，需改用更保守的 Benjamini–Yekutieli 校正。"
    },
    "hasLab": false
  },
  "paired": {
    "id": "paired",
    "depth": "light",
    "entryAngle": "painpoint",
    "judgmentGoal": "能识别同一对象前后测或同质配对结构，用配对差值消除个体基线差异，避免错用两独立样本 t 检验导致功效骤降。",
    "origin": {
      "angle": "现实痛点",
      "title": "为何把同一批人的前后测混成两独立组，真实进步反而看不见了",
      "summary": "1908 年，在都柏林健力士啤酒厂担任化学师的 William Sealy Gosset 以笔名 “Student” 发表了 t 分布论文，其中一个经典例证正是比较同一批 10 名患者服用两种催眠药后的睡眠时长增量。由于每个人原本的睡眠基线相差悬殊，直接比较两组均值会被个体差异淹没；而先对同一人作差 d_i = y_i − x_i，就把“人际变异”彻底抵消，转化为单样本 t 检验。",
      "source": "Student [W. S. Gosset] (1908), \"The Probable Error of a Mean\", Biometrika, 6(1), 1–25."
    },
    "formula": "d_i = y_i - x_i, \\qquad t = \\frac{\\bar{d} - \\mu_{d,0}}{s_d / \\sqrt{n}} \\sim t_{n-1} \\quad (\\text{在 } H_0:\\,\\mu_d = \\mu_{d,0} \\text{ 下})",
    "symbols": [
      {
        "sym": "d_i",
        "latex": "d_i",
        "meaning": "第 i 对观测的差值（后测减前测，或同对内处理组减对照组）",
        "scale": "与原指标同量纲；须明确减法方向并在结论中注明正负号含义"
      },
      {
        "sym": "\\bar{d}, s_d",
        "latex": "\\bar{d},\\;s_d",
        "meaning": "n 个差值的样本均值与样本标准差",
        "scale": "与原指标同量纲；关键检验前提是差值 d_i 近似正态（而非原值 x_i、y_i 各自正态）"
      },
      {
        "sym": "n - 1",
        "latex": "n - 1",
        "meaning": "t 分布自由度，n 为配对数（不是 2n 个原始读数）",
        "scale": "正整数；配对有效的前提是同一对内的两读数正相关"
      }
    ],
    "boundaries": {
      "useWhen": [
        "同一批个体/设备/地块在干预前后各测一次，或事前按关键特征（年龄、成绩、地段）一对一精准配对后再随机分配处理。",
        "配对差值 d_i 近似对称、无极端离群点（或 n 足够大）。"
      ],
      "avoidWhen": [
        "两组来自不同批独立受试者，强行按行号两两相减——人为配对毫无物理意义且会白白损失一半自由度。",
        "前后测存在明显时间趋势、练习效应或季节变化且未设同期对照组——此时配对差值把“时间自然变化”和“干预效应”混在一起，不能归因于干预。",
        "差值 d_i 呈现极端偏态或存在严重离群值（应改用 Wilcoxon 符号秩检验或置换检验）。"
      ],
      "compareWith": [
        {
          "id": "welch",
          "title": "两样本 t 检验与 Welch 校正",
          "diff": "Welch 检验用于两组彼此独立的样本；配对 t 检验专门利用成对观测的正相关性消去个体基线噪声。"
        },
        {
          "id": "ranks",
          "title": "秩和与符号秩检验",
          "diff": "当配对差值明显偏态或含极端异常点时，用 Wilcoxon 符号秩检验替代配对 t 检验。"
        }
      ]
    },
    "coreCase": {
      "title": "12 名同学使用阅读辅助工具前后的计时对比",
      "scenario": "教学模拟：12 名同学原阅读速度跨度很大（200–450 字/分，标准差约 80 字/分）。使用工具后，几乎每人稳定提速 15–25 字/分（差值均值 d̄ = +20 字/分，差值标准差 s_d = 6 字/分）。",
      "slice": "若错用两独立样本 t 检验，标准误高达 √(80²/12 + 80²/12) ≈ 32.7 字/分，t ≈ 0.61，完全不显著；改用配对 t 检验，个体基线被相减消去，标准误骤降至 6/√12 ≈ 1.73 字/分，t ≈ 11.55（p < 0.001）。",
      "takeaway": "配对不是把样本量翻倍，而是把最大的干扰项——个体固有差异——直接从方差里减掉。"
    },
    "pitfalls": [
      {
        "title": "拿前测和后测各自做正态性检验，却忘了该检的是差值 d_i",
        "detail": "即使原分数呈双峰分布，只要每人提升幅度近似对称，差值 d_i 依然满足配对 t 检验条件。"
      },
      {
        "title": "无对照单组前后测直接下因果结论",
        "detail": "统计上配对 t 检验只证明“前后平均变化不为零”，若期间发生了考试变简单、季节切换或自然恢复，仍无法归功于干预。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某体能教练测了 10 名队员训练前后的 1000 米跑秒数，有 9 人快了 4–8 秒，但第 10 人因当天感冒慢了 45 秒。",
      "question": "直接对这 10 个差值跑配对 t 检验会出现什么问题？应该如何稳健处理？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "第 10 人的 +45 秒极端离群差值会把 d̄ 剧烈拉偏、把 s_d 放大数倍，导致配对 t 检验几乎肯定不显著。应核查记录（确认感冒属于非训练因素），同时报告含/不含该异常点的敏感性结果，并辅以对极端值稳健的 Wilcoxon 符号秩检验或中位数变化。",
      "failureCase": "若不说明原因直接删掉第 10 人以换取 p < 0.01，属于事后挑样本；正确做法是透明披露异常原因与两种口径结果。"
    },
    "hasLab": false
  },
  "hypothesis-test": {
    "id": "hypothesis-test",
    "depth": "medium",
    "entryAngle": "history",
    "judgmentGoal": "在检验两个分类变量是否独立（或拟合优度）时，能根据期望频数大小正确在 Pearson 卡方检验与 Fisher 精确检验之间切换，并补充 Cramér's V 等效应量。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从 Pearson 卡方统计量到 Fisher 的“品茶女士”",
      "summary": "1900 年 Karl Pearson 提出 χ² 统计量，用以衡量观测频数与理论期望频数的整体偏离，开启了现代非参数假设检验。1935 年 Ronald Fisher 在《实验设计》一书中以“女士能否尝出奶茶是先倒茶还是先倒奶”为例，在总共仅 8 杯茶、格子频数极小的 2×2 表中，绕过大样本卡方近似，直接用超几何分布穷举所有固定边际下的极端排列，奠定了 Fisher 精确检验。",
      "source": "Karl Pearson (1900), Philosophical Magazine Series 5, 50(302), 157–175; R. A. Fisher (1935), The Design of Experiments."
    },
    "formula": "\\chi^2 = \\sum_{i=1}^{R}\\sum_{j=1}^{C} \\frac{(O_{ij} - E_{ij})^2}{E_{ij}}, \\qquad E_{ij} = \\frac{R_i C_j}{N}, \\qquad \\mathrm{df} = (R-1)(C-1)",
    "symbols": [
      {
        "sym": "O_{ij}, E_{ij}",
        "latex": "O_{ij},\\;E_{ij}",
        "meaning": "第 i 行第 j 列的观测频数与独立性假设下的期望频数",
        "scale": "必须使用原始计数频数（绝对不能把百分比或比例直接代入 χ² 公式）"
      },
      {
        "sym": "R_i, C_j, N",
        "latex": "R_i,\\;C_j,\\;N",
        "meaning": "行合计、列合计与总样本数",
        "scale": "非负整数；各观测个体必须相互独立且恰好落入唯一一个格子"
      },
      {
        "sym": "\\mathrm{df}",
        "latex": "\\mathrm{df}",
        "meaning": "卡方近似分布的自由度",
        "scale": "正整数；大样本近似的常规准入线为所有 E_ij ≥ 5（或至少 80% 格子 ≥ 5 且无格子 < 1）"
      }
    ],
    "boundaries": {
      "useWhen": [
        "两个变量均为名义分类变量，观测相互独立，且列联表各格期望频数充足（通常 E_ij ≥ 5）时，使用 Pearson 卡方独立性检验。",
        "2×2 表（或小尺寸列联表）样本量小、存在期望频数 E_ij < 5 时，改用 Fisher 精确检验。"
      ],
      "avoidWhen": [
        "数据是同一批人前后测的配对分类结果（如培训前是否及格 × 培训后是否及格）——观测不独立，不能用 Pearson 卡方，应改用 McNemar 检验。",
        "把百分数（如 60% vs 40%）当成频数代进卡方公式——样本量信息丢失，算出的是错误统计量。",
        "两个变量是有序等级（如满意度 1–5 级）却只做无序卡方检验，会丢失顺序趋势信息（宜配合趋势检验或 Spearman/Kendall 相关）。"
      ],
      "compareWith": [
        {
          "id": "contingency",
          "title": "交叉表与条件比例",
          "diff": "交叉表先展示各格频数、条件比例与潜在混杂分层；卡方与 Fisher 检验在此基础上量化“行列关联是否超出随机波动”。"
        },
        {
          "id": "proportions",
          "title": "两比例比较",
          "diff": "对 2×2 列联表，无连续性校正的 Pearson 卡方检验在数学上等价于双侧两比例 z 检验（χ² = z²），而两比例比较还直接给出比例差与置信区间。"
        }
      ]
    },
    "coreCase": {
      "title": "两种预习方式与测验通过率的 2×2 列联表",
      "scenario": "教学模拟：案例 A 样本充足，甲组 60 人通过 48 人（80%）、乙组 60 人通过 36 人（60%），总计 120 人；案例 B 为小班试点，甲组 8 人通过 7 人、乙组 8 人通过 3 人，总计 16 人。",
      "slice": "案例 A 所有格期望频数均为 42 与 18（均远大于 5），Pearson χ² = 5.714（df = 1, p ≈ 0.017），且 Cramér's V ≈ 0.218；案例 B 两个未通过格的期望频数仅为 3（< 5），大样本卡方近似不再可靠，改用双侧 Fisher 精确检验得 p ≈ 0.119（尚不足以在 0.05 下拒绝独立性）。",
      "takeaway": "先查最小期望频数 E_ij，再选卡方还是 Fisher；哪怕卡方显著，也要加报条件比例差或 Cramér's V 说明关联强度。"
    },
    "pitfalls": [
      {
        "title": "拿“观测频数 < 5”而不是“期望频数 E_ij < 5”判断是否换 Fisher",
        "detail": "卡方近似精度取决于零假设下的理论期望频数 E_ij，而不是观测频数 O_ij。"
      },
      {
        "title": "把“总体卡方显著”当成“每两个类别之间都显著”",
        "detail": "在 3×4 等多格列联表中，总体 χ² 显著只说明至少某处偏离独立，需查看标准化残差（|r_ij| > 2）并做多重比较校正才能定位具体贡献格。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某研究对同一批 50 名学生在观看科普视频前后各问一次“是否愿意参与建模实践”：前后都愿意 20 人，前不愿后愿意 16 人，前愿意后不愿 4 人，前后都不愿 10 人。",
      "question": "能否把“观看前（24 愿意 / 26 不愿）”和“观看后（36 愿意 / 14 不愿）”拼成 2×2 表直接跑 Pearson 卡方检验？为什么？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "不能。这 100 个格次来自同一批 50 名学生的重复测量，违反了 Pearson 卡方“所有观测相互独立”的核心前提。应使用配对分类数据的 McNemar 检验，仅比较状态发生改变的两格（16 vs 4），对应精确双侧 p ≈ 0.012。",
      "failureCase": "若强行按 100 个独立样本做 Pearson 卡方，不仅违背独立性假设，还会丢失个体配对结构，导致 p 值失真。"
    },
    "hasLab": false
  },
  "anova": {
    "id": "anova",
    "depth": "deep",
    "entryAngle": "history",
    "judgmentGoal": "在比较三组及以上连续变量均值时，能用单因素 ANOVA 的 F 检验避免两两 t 检验的多重比较膨胀，并能核查方差齐性、决定何时换用 Welch ANOVA 或 Kruskal–Wallis 检验。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "为什么比较“均值”的方法，名字却叫“方差分析”",
      "summary": "1920 年代，Ronald Fisher 在英国洛桑农业试验站（Rothamsted Experimental Station）面对不同肥料、品种与地块的农作物产量数据，发现直接对多组均值做两两比较会导致假阳性失控。他在 1925 年提出“方差分析（Analysis of Variance, ANOVA）”：把总平方和正交拆解为“组间变异”与“组内随机误差”，用两者的均方比值 F 判断各组均值差异是否显著超过组内自然波动。",
      "source": "R. A. Fisher (1925), Statistical Methods for Research Workers; George W. Snedecor (1934), Calculation and Interpretation of Analysis of Variance and Covariance (以 F 命名致敬 Fisher)."
    },
    "formula": "F = \\frac{\\mathrm{MSB}}{\\mathrm{MSW}} = \\frac{\\sum_{j=1}^{k} n_j (\\bar{y}_j - \\bar{y})^2 / (k - 1)}{\\sum_{j=1}^{k}\\sum_{i=1}^{n_j} (y_{ij} - \\bar{y}_j)^2 / (N - k)} \\sim F_{k-1,\\,N-k}",
    "symbols": [
      {
        "sym": "k, n_j, N",
        "latex": "k,\\;n_j,\\;N",
        "meaning": "分组数 k（k ≥ 3）、第 j 组样本量 n_j 与总样本量 N = Σ n_j",
        "scale": "正整数；各组观测须相互独立，且每组至少 n_j ≥ 2"
      },
      {
        "sym": "\\mathrm{MSB}, \\mathrm{MSW}",
        "latex": "\\mathrm{MSB},\\;\\mathrm{MSW}",
        "meaning": "组间均方（信号 + 噪声）与组内均方（纯随机噪声估计）",
        "scale": "单位均为原指标单位的平方；在零假设 μ₁ = … = μ_k 下两者期望相等，F ≈ 1"
      },
      {
        "sym": "\\eta^2",
        "latex": "\\eta^2 = \\mathrm{SSB}/\\mathrm{SST}",
        "meaning": "效应量指标，表示总变异中可由分组解释的比例",
        "scale": "无量纲，取值 [0, 1]；汇报 F 与 p 时应同步给出效应量"
      }
    ],
    "boundaries": {
      "useWhen": [
        "比较 3 个及以上独立组的连续指标均值，各组残差近似正态且各组方差大致齐性。",
        "作为全局“守门员”检验：先看 F 检验是否拒绝“全部均值相等”，显著后再做事后两两比较（如 Tukey HSD）。"
      ],
      "avoidWhen": [
        "各组方差差异悬殊且样本量不均衡——经典 ANOVA 的 F 检验假阳性率会剧烈失真，应改用 Welch ANOVA（配 Games–Howell 事后比较）。",
        "数据严重偏态、含极端离群值或仅为有序等级——应改用非参数 Kruskal–Wallis 检验。",
        "多组数据来自同一批对象的多次重复测量（如同一批学生在 3 个时间点的测验）——违反独立性，应改用重复测量 ANOVA 或线性混合效应模型。"
      ],
      "compareWith": [
        {
          "id": "welch",
          "title": "两样本 t 检验与 Welch 校正",
          "diff": "当组数 k = 2 时，经典等方差 ANOVA 与两样本等方差 t 检验完全等价（F = t²）；k ≥ 3 时必须用 ANOVA 替代多次无校正两两 t 检验。"
        },
        {
          "id": "multiplicity",
          "title": "多重比较与错误率",
          "diff": "ANOVA 的全局 F 检验只说明“至少有一对均值不同”，不指出哪两对不同；后续两两定位必须结合多重比较校正（如 Tukey HSD、Holm）。"
        }
      ]
    },
    "coreCase": {
      "title": "三种灌溉方案下的作物亩产比较",
      "scenario": "教学模拟：将 30 块同质试验田随机均分为 3 组（每组 10 块），分别采用方案 A、B、C，测得平均亩产分别为 510、545、520 kg，组内标准差均约 20 kg。",
      "slice": "组间均方 MSB = 10 × [(510−525)² + (545−525)² + (520−525)²] / 2 = 3250 kg²，组内均方 MSW ≈ 400 kg²，得 F(2, 27) ≈ 8.125（p ≈ 0.0017），η² ≈ 0.376。再做 Tukey HSD 事后检验，可定位主要是 B 显著高于 A（+35 kg）与 C（+25 kg），而 A 与 C 差异不显著。",
      "takeaway": "ANOVA 用“组间方差 / 组内方差”一次判全局，既防住了两两比较的假阳性膨胀，又把“哪两对真正不同”留给有校正的事后检验。"
    },
    "pitfalls": [
      {
        "title": "F 检验显著就直接宣称“所有组两两之间都有显著差异”",
        "detail": "全局 F 检验的备择假设只是“至少存在一对 μ_a ≠ μ_b”，不能替代事后两两比较。"
      },
      {
        "title": "在 4 组不均衡样本方差相差 5 倍时仍硬跑经典 ANOVA",
        "detail": "大方差落在小样本组时，经典 F 检验的真实第一类错误率可能从 5% 飙升到 15% 以上，应直接换 Welch ANOVA。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某团队比较 4 种算法在同一批 15 个公开测试集上的运行耗时（每个算法都在这 15 个测试集上各跑一遍），共得 60 条耗时记录。",
      "question": "能否把这 60 条记录当成 4 个独立组（每组 n = 15）直接做单因素独立 ANOVA？为什么？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "不能。4 种算法运行在完全相同的 15 个测试集上，同一测试集的难易程度会导致 4 个读数高度正相关，违反单因素独立 ANOVA 的独立性前提。正确做法是将“测试集”作为区组（随机区组方差分析 / 重复测量 ANOVA），或在耗时严重偏态时使用 Friedman 检验。",
      "failureCase": "若忽略测试集区组效应硬做独立 ANOVA，测试集间巨大的难度差异会被全盘归入组内噪声 MSW，导致 F 值被严重压低，把真正更快的算法误判为“无差异”。"
    },
    "hasLab": false
  },
  "svm": {
    "id": "svm",
    "depth": "deep",
    "entryAngle": "painpoint",
    "judgmentGoal": "能结合数据维度、样本量、可解释性与非线性边界复杂度，判断何时用最大间隔支持向量机（SVM）、何时用多层神经网络（MLP），并清楚特征标准化与核函数超参对两者的决定性影响。",
    "origin": {
      "angle": "现实痛点",
      "title": "都能把两类点分开，哪条边界在新样本上最不容易翻车",
      "summary": "面对线性可分的两类数据，存在无穷多条分类超平面，微小噪声就可能让贴近样本点的边界失效。1995 年 Corinna Cortes 与 Vladimir Vapnik 基于统计学习理论提出软间隔支持向量机（Soft-Margin SVM）：专门寻找使两类最近样本（支持向量）之间几何间隔最大化的超平面，并借核技巧（Kernel Trick）映射至高维空间处理非线性边界；而多层神经网络（MLP）沿袭 Frank Rosenblatt（1958）感知机与 Rumelhart–Hinton–Williams（1986）反向传播算法，通过多层非线性复合函数直接学习复杂表征。",
      "source": "C. Cortes & V. Vapnik (1995), \"Support-Vector Networks\", Machine Learning, 20(3), 273–297; D. E. Rumelhart, G. E. Hinton, & R. J. Williams (1986), Nature, 323, 533–536."
    },
    "formula": "\\min_{w,\\,b,\\,\\xi} \\; \\frac{1}{2}\\|w\\|_2^2 + C \\sum_{i=1}^{n}\\xi_i \\quad \\text{s.t.}\\;\\; y_i(w^\\top \\phi(x_i) + b) \\ge 1 - \\xi_i,\\;\\; \\xi_i \\ge 0",
    "symbols": [
      {
        "sym": "w, b",
        "latex": "w,\\;b",
        "meaning": "分类超平面的法向量与偏置项；最大几何间隔等于 2 / ||w||₂",
        "scale": "w 依赖各特征量纲，因此训练 SVM（以及神经网络）前必须对连续特征做标准化"
      },
      {
        "sym": "\\xi_i, C",
        "latex": "\\xi_i,\\;C",
        "meaning": "第 i 个样本的松弛变量（允许越界或错分的代价）与惩罚系数 C > 0",
        "scale": "C 无量纲但跨数量级敏感（常按对数网格 10⁻² 到 10³ 调参）；C 越大越不容忍训练错分、越易过拟合"
      },
      {
        "sym": "K(x_i, x_j)",
        "latex": "K(x_i, x_j) = \\phi(x_i)^\\top \\phi(x_j)",
        "meaning": "核函数（如 RBF 高斯核 exp(−γ||x_i−x_j||²)），无需显式构造高维映射 φ 即可算内积",
        "scale": "γ > 0 控制局部影响半径；γ 过大时边界紧紧包裹训练点，泛化能力骤降"
      }
    ],
    "boundaries": {
      "useWhen": [
        "中小样本量（数百至数万条）、中高维特征且边界呈平滑非线性时，RBF 核 SVM（凸优化，无局部极小陷阱）往往给出极稳健的基线。",
        "样本量充足且存在图像、语音、文本或高度复杂的层次特征交互时，优先采用神经网络（配合正则化与早停）。"
      ],
      "avoidWhen": [
        "特征量纲相差数个数量级（如年龄 20–60 与年收入 10⁴–10⁶）却未做标准化就送入 SVM 或神经网络——大数值特征会完全主导距离与梯度。",
        "表格型业务数据样本量很大（n > 10⁵）却硬跑非线性核 SVM——核矩阵计算与存储开销按 O(n²)–O(n³) 膨胀，此时树集成或线性/神经网络更合适。",
        "决策场景强制要求向业务方逐条解释“每增加 1 单位特征如何改变概率”（此时逻辑回归或浅层决策树更合适）。"
      ],
      "compareWith": [
        {
          "id": "logistic",
          "title": "逻辑回归 Logistic",
          "diff": "逻辑回归输出校准良好的条件概率且系数可直接解释为对数优势比；标准 SVM 只关注边界附近的支持向量并输出到超平面的有符号距离，概率需额外做 Platt 校准。"
        },
        {
          "id": "decision-tree",
          "title": "决策树与集成",
          "diff": "决策树沿坐标轴做阶梯切分、对特征单调缩放不敏感；SVM 与神经网络依赖内积和欧氏距离，对连续光滑斜边界更擅长但必须先标准化。"
        }
      ]
    },
    "coreCase": {
      "title": "工业传感器 18 维频谱特征的良品/次品分类",
      "scenario": "教学模拟：收集 600 条电机振动频谱特征（18 维连续量纲，含电压 mV 与频率 Hz）用于判别异常轴承，训练/验证/测试按 6:2:2 划分。",
      "slice": "未标准化直接跑 RBF-SVM，测试集 F1 仅 0.61（频率量纲比电压大三个数量级，掩盖了关键电压信号）；统一在训练集上做 Z-score 标准化并用交叉验证选出 C = 10、γ = 0.05 后，测试集 F1 升至 0.91，且仅依赖约 85 个支持向量；同期无正则化的 3 层全连接神经网络在 360 条训练样本上训练准确率 99.7%，测试 F1 仅 0.82（明显过拟合）。",
      "takeaway": "中小样本表格数据里，标准化 + 交叉验证调参的软间隔 SVM 往往比盲目堆层数的神经网络更抗过拟合；但若样本量扩大百倍或输入为原始波形图，深度神经网络的表征优势才真正显现。"
    },
    "pitfalls": [
      {
        "title": "在全量数据上先做标准化再切分训练/测试集",
        "detail": "把测试集的均值与方差混入缩放参数会造成数据泄漏；标准化器必须只在训练集上拟合，再变换验证集与测试集。"
      },
      {
        "title": "把 SVM 决策函数值或未校准神经网络 Softmax 置信度当成真实概率",
        "detail": "Softmax 输出 0.99 并不保证长期命中率就是 99%，用于成本敏感决策前应检查校准曲线（Calibration Curve）。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某团队用 RBF-SVM 做信用违约预测，调参后发现：当 γ = 100, C = 1000 时，训练集准确率 100%，验证集准确率却跌到 54%（接近多数类基准）。",
      "question": "为什么 γ 与 C 同时调得极大反而导致验证集崩溃？下一步应朝哪个方向调整超参？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "γ 极大意味着每个训练样本的高斯核半径极窄，模型几乎在每个正例周围画出一个孤立小岛；C 极大又禁止任何训练错分，两者叠加导致严重过拟合（高方差）。应在训练集的交叉验证中按对数网格大幅调小 γ（扩大平滑范围）并适度调小 C（允许少量噪声点越界换取更宽间隔）。",
      "failureCase": "若在调整 C、γ 时反复看着测试集分数挑参数，最终测试集分数将不再代表真实样本外泛化能力，必须在独立的嵌套交叉验证或留出测试集上做最终验收。"
    },
    "hasLab": false
  },
  "backtest": {
    "id": "backtest",
    "depth": "medium",
    "entryAngle": "counterexample",
    "judgmentGoal": "能为时间序列预测搭建严格按时间推进的滚动原点回测（Rolling-Origin Backtest），并依据业务对大错与非对称错的惩罚结构选用 MAE、RMSE 或分位数损失。",
    "origin": {
      "angle": "反直觉反例",
      "title": "同一组预测，为何 MAE 说甲更准、RMSE 却说乙更准",
      "summary": "在时间序列预测中，传统随机 K 折交叉验证会把未来观测混进训练集，制造虚高的“先知”精度；Leonard Tashman（2000）系统总结了滚动原点评估（rolling-origin evaluation）规范，要求始终只用过去信息预测未来窗口。同时，Rob Hyndman 与 Anne Koehler（2006）指出：不同误差指标隐含着不同的损失函数——MAE 对误差线性计价，RMSE 对大错平方重罚，而 MAPE 在真实值接近零时会直接爆炸。",
      "source": "L. J. Tashman (2000), \"Out-of-sample tests of forecasting accuracy: an analysis and review\", International Journal of Forecasting, 16(4), 437–450; R. J. Hyndman & A. B. Koehler (2006), IJF, 22(4), 679–688."
    },
    "formula": "\\mathrm{MAE} = \\frac{1}{H}\\sum_{t=1}^{H}|y_t - \\hat{y}_t|, \\qquad \\mathrm{RMSE} = \\sqrt{\\frac{1}{H}\\sum_{t=1}^{H}(y_t - \\hat{y}_t)^2}, \\qquad \\mathrm{sMAPE} = \\frac{100\\%}{H}\\sum_{t=1}^{H}\\frac{2|y_t - \\hat{y}_t|}{|y_t| + |\\hat{y}_t|}",
    "symbols": [
      {
        "sym": "y_t, \\hat{y}_t",
        "latex": "y_t,\\;\\hat{y}_t",
        "meaning": "第 t 期的真实观测值与仅利用 t 之前历史信息生成的样本外预测值",
        "scale": "与业务原指标同量纲（如件、兆瓦、万元）"
      },
      {
        "sym": "H",
        "latex": "H",
        "meaning": "单次滚动测试窗口的预测步长（Forecast Horizon）",
        "scale": "正整数；一步预测（H=1）的误差通常远小于多步预测（H=7 或 30），汇报时必须标明 H"
      },
      {
        "sym": "\\mathrm{MAE}, \\mathrm{RMSE}",
        "latex": "\\mathrm{MAE},\\;\\mathrm{RMSE}",
        "meaning": "平均绝对误差与均方根误差；数学上恒有 RMSE ≥ MAE，差值越大说明存在个别极端大错",
        "scale": "均与 y 同量纲；不可跨不同量纲的序列直接比较原始 MAE/RMSE"
      }
    ],
    "boundaries": {
      "useWhen": [
        "任何按时间顺序产生且存在自相关或趋势的预测任务（销量、负荷、客流、气象），必须使用扩展窗口或滑动窗口滚动回测，并与季节朴素法基线对照。",
        "损失与偏差成线性正比时选 MAE；极端大错会引发断电、爆仓等灾难后果时选 RMSE；缺货与积压代价不对称时直接定义非对称加权损失。"
      ],
      "avoidWhen": [
        "对时间序列做随机打乱（random shuffle）的 5 折交叉验证——模型偷看了紧邻的未来点，测试误差严重乐观失真。",
        "真实值包含大量 0 或极小值（如低频备件日销量 0, 0, 1）却使用 MAPE = mean(|e_t / y_t|)——分母为 0 直接报错或无穷大。",
        "只测单一预测原点（例如仅看最后一个月）就宣称模型最优——单一窗口极易受当月偶发事件支配。"
      ],
      "compareWith": [
        {
          "id": "validation",
          "title": "训练集、验证集与测试集",
          "diff": "普通独立同分布数据可用随机分层切分；时间序列因前后强依赖，必须改用严格单向时间推进的滚动原点切分。"
        },
        {
          "id": "naive",
          "title": "朴素法与季节朴素法",
          "diff": "滚动回测必须把季节朴素法作为最低基线——如果复杂模型在多原点滚动回测上连季节朴素法都打不过，就说明它没有学到有效信号。"
        }
      ]
    },
    "coreCase": {
      "title": "三期需求预测：MAE 与 RMSE 给出相反排名",
      "scenario": "教学示例：连续三期实际需求均为 10 件。模型甲预测为 [10, 10, 16]（两期零误差，第三期偏高 6 件）；模型乙预测为 [13, 13, 13]（每期稳定偏高 3 件）。",
      "slice": "模型甲的 MAE = (0+0+6)/3 = 2.0 件，RMSE = √((0+0+36)/3) ≈ 3.46 件；模型乙的 MAE = 3.0 件，RMSE = 3.0 件。按 MAE 选甲（2.0 < 3.0），按 RMSE 却选乙（3.0 < 3.46）。",
      "takeaway": "误差指标不是客观中立的裁判，而是业务损失偏好的数学代言人：选 MAE 还是 RMSE，取决于业务更能忍受“偶发一次大错”还是“每次都小错”。"
    },
    "pitfalls": [
      {
        "title": "滚动回测时用全周期统计量做归一化或季节分解",
        "detail": "如果先对整条时间序列做 STL 分解或标准化再切分窗口，未来趋势和均值已经泄漏进过去，回测结果失效。"
      },
      {
        "title": "忽略外生变量的“预测时可得性”",
        "detail": "回测用“当天实际最高气温”去预测当天用电量，但在真正提前一天预测时只能拿到“天气预报气温”，这会造成线上误差远大于回测误差。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某烘焙店提前一天预测次日法棍需求：每少烤 1 根（低估）损失 12 元毛利与顾客口碑，每多烤 1 根（高估）只损失 3 元面粉原料成本。",
      "question": "若只看对称的 MAE 或 RMSE 来挑预测模型，会有什么问题？应如何构造贴合业务的非对称损失函数？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "对称的 MAE/RMSE 把“少烤 1 根”和“多烤 1 根”同等计价，选出的模型倾向于输出条件中位数或均值，导致断货频率偏高。应改用非对称分位数损失（Pinball Loss）：低估误差乘以 12、高估误差乘以 3，对应最优预测应落在需求分布的 12/(12+3) = 80% 分位数附近。",
      "failureCase": "若在 5 年历史数据里只保留最后一周做单点评估，恰好碰上节假日暴雨，非对称损失也会因单周样本量太小而剧烈波动，必须跨至少多个完整季节周期做多原点滚动回测。"
    },
    "hasLab": false
  },
  "indicator-system": {
    "id": "indicator-system",
    "depth": "light",
    "entryAngle": "definition",
    "judgmentGoal": "在动手给候选方案打分排名之前，能先用硬约束筛掉不可行方案，再按“不重、不漏、可独立计量”原则搭建层级清晰的评价指标体系。",
    "origin": {
      "angle": "直接定义速查",
      "title": "先定“淘汰线”，再搭“计分板”",
      "summary": "多准则决策（MCDA）与系统工程评价中，Ralph Keeney 与 Howard Raiffa（1976）在《多目标决策：偏好与价值权衡》中确立了评价属性体系的五项经典准则：完备性（覆盖核心关切）、可操作性（可观测可量化）、可分解性、非冗余性（避免同一因素重复计分）与最小规模性。同样关键的是先区分“不可补偿的硬约束（一票否决）”与“可权衡的软指标（综合打分）”。",
      "source": "R. L. Keeney & H. Raiffa (1976), Decisions with Multiple Objectives: Preferences and Value Tradeoffs, Wiley."
    },
    "formula": "\\mathcal{F} = \\big\\{ a \\in \\mathcal{A} \\mid g_m(a) \\le b_m,\\;\\forall m=1,\\dots,M \\big\\}, \\qquad \\text{仅在 } \\mathcal{F} \\text{ 内构造评价向量 } \\mathbf{x}(a) = \\big(x_1(a),\\dots,x_p(a)\\big)",
    "symbols": [
      {
        "sym": "\\mathcal{A}, \\mathcal{F}",
        "latex": "\\mathcal{A},\\;\\mathcal{F}",
        "meaning": "全部候选方案集合与通过所有硬约束后的可行方案子集",
        "scale": "离散方案集合；硬约束（如预算上限、安全国标、合规红线）不可用其他维度高分抵消"
      },
      {
        "sym": "g_m(a) \\le b_m",
        "latex": "g_m(a) \\le b_m",
        "meaning": "第 m 条可行性硬约束及其允许阈值",
        "scale": "各自保持原物理或法规单位（如排放 ≤ 50 mg/m³、总价 ≤ 200 万元）"
      },
      {
        "sym": "x_j(a)",
        "latex": "x_j(a)",
        "meaning": "可行方案 a 在第 j 个评价指标上的观测值",
        "scale": "须标明指标方向（极大型/极小型/区间型）、单位与数据来源，避免重复计量同一本质因素"
      }
    ],
    "boundaries": {
      "useWhen": [
        "选址、供应商准入、方案评优、区域综合发展评估等需要综合多个异质维度做排序或分级的建模起步阶段。",
        "指标动辄二三十个且高度重叠时，需要做结构化梳理与降维瘦身。"
      ],
      "avoidWhen": [
        "存在明确的单一货币目标与硬约束（如总成本最小化）——直接建优化模型求解即可，没必要强行拼凑打分体系。",
        "把“是否满足安全底线”做成权重 10% 的普通打分项——这会允许一个严重超标的不安全方案靠“价格极便宜”拿到总分第一。"
      ],
      "compareWith": [
        {
          "id": "weighted",
          "title": "同向化、归一化与加权和",
          "diff": "本卡解决“筛掉谁、选哪几个指标、怎么分层不重复”；下一卡解决“选好指标后怎么去量纲、怎么定权合成总分”。"
        },
        {
          "id": "ahp",
          "title": "层次分析法 AHP",
          "diff": "指标体系搭建好“目标—准则—指标”骨架后，若缺少客观标签需主观赋权，可衔接 AHP；若有充足样本波动数据可衔接熵权法或 TOPSIS。"
        }
      ]
    },
    "coreCase": {
      "title": "校园共享单车投放点选址：先筛可行性再建指标",
      "scenario": "教学模拟：备选 12 个校园点位，需挑出最适合新建停车区的 3 处。硬约束为“不得占用消防通道”且“改造费用 ≤ 5 万元”。",
      "slice": "先做可行性筛选，直接淘汰 2 处占道点位与 1 处超预算点位；在剩余 9 个可行点位上，围绕“需求覆盖（日均停放量）”“通达便利（距教学楼步行秒数）”“运维成本（年维护费）”3 个独立维度建指标，剔除与“日均停放量”高度重复的“周边宿舍人数”。",
      "takeaway": "不先做可行性淘汰，便宜但占消防通道的点位可能凭高性价比排第一；不剔除重复指标，相当于暗中把需求维度权重翻了倍。"
    },
    "pitfalls": [
      {
        "title": "把高度共线的派生指标同时塞进评价表（隐性重复加权）",
        "detail": "同时放入“总营收”“净利润”“人均营收”三个高度相关指标并等权相加，实质上让规模维度暗中拿走了 3 倍权重。"
      },
      {
        "title": "“数据好拿就放进去，关键维度难测就假装不存在”",
        "detail": "受限于可得性只放易获取指标，会让评价体系系统性偏向表面量化的次要因素，必须在局限性中显式说明缺失维度。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某小组评价 8 家冷链物流供应商，初步列了 5 个指标：1) 冷藏车温控达标率（法规要求 ≥ 99%）；2) 单吨运费；3) 每公里运费；4) 准点率；5) 历史货损率。",
      "question": "这份指标清单存在哪两处结构性隐患？应该如何修订？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "隐患一：“温控达标率 ≥ 99%”属于法规与食品安全硬红线，应移出加权打分表改为前置可行性筛选，一票否决不达标者。隐患二：“单吨运费”与“每公里运费”在相同线路上高度重叠，会暗中把成本权重放大一倍，应合并为统一口径的“单吨·公里综合运费”。",
      "failureCase": "若把温控红线留在加权和里并仅赋权 15%，一家温控仅 92% 但运费极低的供应商就可能综合排名第一，直接引发冷链变质事故。"
    },
    "hasLab": false
  },
  "weighted": {
    "id": "weighted",
    "depth": "light",
    "entryAngle": "counterexample",
    "judgmentGoal": "能正确处理极大型、极小型与区间型指标的同向化，并理解极差归一化、向量归一化与 Z-score 标准化会如何改变综合排序，懂得做方法稳健性对照。",
    "origin": {
      "angle": "反直觉反例",
      "title": "同样的原始数据、同样的权重，换一种归一化排名竟然翻转了",
      "summary": "把“万元”“小时”“百分比”等不同量纲指标合成一个总分之前，必须先同向化（统一为越大越好）再去量纲（归一化）。然而多属性决策研究表明：极差归一化（Min-Max）受单个极值点强烈拉扯，Z-score 受整体方差影响，且在新增或删除一个非最优候选方案时，极差归一化可能改变原有方案的相对间距，引发著名的“排名翻转（Rank Reversal）”。",
      "source": "C.-L. Hwang & K. Yoon (1981), Multiple Attribute Decision Making: Methods and Applications, Springer; E. Triantaphyllou (2000), Multi-Criteria Decision Making Methods: A Comparative Study."
    },
    "formula": "x'_{ij} = \\frac{x_{ij} - \\min_i x_{ij}}{\\max_i x_{ij} - \\min_i x_{ij}} \\;\\;(\\text{极大型}), \\qquad x'_{ij} = \\frac{\\max_i x_{ij} - x_{ij}}{\\max_i x_{ij} - \\min_i x_{ij}} \\;\\;(\\text{极小型}), \\qquad S_i = \\sum_{j=1}^{p} w_j x'_{ij}",
    "symbols": [
      {
        "sym": "x'_{ij}",
        "latex": "x'_{ij}",
        "meaning": "第 i 个方案在第 j 个指标上同向化并极差归一化后的得分",
        "scale": "无量纲，取值 [0, 1]；若某指标所有方案取值相同（max = min），分母为 0 须剔除该无区分度指标"
      },
      {
        "sym": "w_j",
        "latex": "w_j",
        "meaning": "第 j 个指标的综合权重，满足 w_j ≥ 0 且 Σ w_j = 1",
        "scale": "无量纲比例；权重反映的是“单位归一化跨度”的交换率，而非原始物理单位的交换率"
      },
      {
        "sym": "S_i",
        "latex": "S_i",
        "meaning": "第 i 个方案的线性加权综合得分（默认各指标间可线性相互补偿）",
        "scale": "无量纲；仅在当前归一化口径与权重设定下具有相对排序意义"
      }
    ],
    "boundaries": {
      "useWhen": [
        "指标间允许线性补偿（一项略弱可用另一项更强弥补），且所有方案在同一评价池中横向比较。",
        "配合多种归一化口径（如极差 vs 向量归一化）与权重扰动检查排名是否稳定。"
      ],
      "avoidWhen": [
        "某指标存在极端离群方案（如 9 家公司成本在 10–15 万，第 10 家为 200 万）——极差归一化会把前 9 家全挤在 [0.97, 1.00] 的狭小缝隙里，彻底丧失区分度。",
        "存在区间型指标（如水温 24–26℃ 最佳、过高过低都差）却直接按极大型或极小型处理。",
        "把“权重 0.5”解读为“该指标本身重要度占 50%”，忽略极差归一化下权重其实取决于样本极差（max − min）。"
      ],
      "compareWith": [
        {
          "id": "topsis",
          "title": "TOPSIS 优劣解距离法",
          "diff": "加权和直接按线性求和排序；TOPSIS 基于向量归一化与欧氏距离同时衡量距正理想解与负理想解的相对贴近度。"
        },
        {
          "id": "sensitivity",
          "title": "帕累托支配与敏感性分析",
          "diff": "加权和给出一组特定权重下的唯一排序；敏感性分析进一步检验“权重在多大范围内变动时，第一名依然不变”。"
        }
      ]
    },
    "coreCase": {
      "title": "加入一个无关垫底方案，导致原本前两名互换位置",
      "scenario": "教学模拟：两项极大型指标等权（各 0.5）。原方案甲 (90, 60)、乙 (80, 75)。在极差归一化下甲得 (1+0)/2 = 0.50、乙得 (0+1)/2 = 0.50（打平）。",
      "slice": "现在池中新增一个极差垫底方案丙 (10, 58)。重新算极差归一化：指标 1 跨度拉大到 [10, 90]，甲乙变为 1.00 与 0.875；指标 2 跨度为 [58, 75]，甲乙变为 0.118 与 1.00。结果甲总分 0.559、乙总分 0.938，乙瞬间大幅反超甲！",
      "takeaway": "极差归一化的尺度由当前候选池的 min 和 max 决定，增删无关方案就可能改写权重实际效力；因此汇报综合排名时，必须固定基准标尺或报告跨归一化方法的排序一致性。"
    },
    "pitfalls": [
      {
        "title": "忘记把成本型（越小越好）指标先正向化就直接加权",
        "detail": "把“价格（元，越小越好）”和“评分（分，越大越好）”同向相加，会把最贵的方案捧上第一。"
      },
      {
        "title": "用 0–1 极差归一化后对 0 值取对数或算几何平均",
        "detail": "极差归一化必然在每列产生精确的 0，后续若接入熵权法（需算 p ln p）或几何加权，会直接触发 log(0) 或整体归零。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "评价室内舒适度包含指标“室温 T（℃）”，最佳区间为 [22, 26]℃，低于 16℃ 或高于 32℃ 均极度不适。三个教室实测温度为：A 24℃、B 19℃、C 30℃。",
      "question": "应如何把室温 T 同向化为 [0, 1] 区间内的正向得分？三间教室的得分分别是多少？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "区间型指标常用分段线性正向化：落在 [22, 26] 内得 1 分；低于 22℃ 按 1 − (22 − T)/M 扣分，高于 26℃ 按 1 − (T − 26)/M 扣分，其中最大容忍偏离 M = max(22−16, 32−26) = 6℃。于是 A(24℃) 得 1.00 分，B(19℃) 得 1 − 3/6 = 0.50 分，C(30℃) 得 1 − 4/6 ≈ 0.33 分。",
      "failureCase": "若偷懒把室温当成“越低越省电”的极小型指标处理，16℃ 冻人的教室反而会拿到满分 1.00。"
    },
    "hasLab": false
  },
  "sensitivity": {
    "id": "sensitivity",
    "depth": "medium",
    "entryAngle": "painpoint",
    "judgmentGoal": "在权重或关键参数存在争议时，能先用帕累托支配淘汰严格劣势方案，再通过敏感性分析求出“首选翻转的临界阈值”，据此判断当前结论是否稳健。",
    "origin": {
      "angle": "现实痛点",
      "title": "专家对权重各执一词，结论究竟稳不稳",
      "summary": "面对多个相互冲突的目标（如既要便利又要便宜），往往不存在所有维度都第一的完美方案。20 世纪初意大利经济学家 Vilfredo Pareto 在《政治经济学手册》（1906）中系统阐述了“帕累托最优（Pareto Optimality）”：不存在任何其他方案能在不使至少一个目标变差的前提下改进某个目标。在保留帕累托前沿之后，如果权重本身只是估算值，就必须借助敏感性分析（Sensitivity Analysis）找出让排名翻转的临界参数点，而不是把单一权重下的名次当成绝对真理。",
      "source": "Vilfredo Pareto (1906), Manuale di economia politica; E. Triantaphyllou & A. Sánchez (1997), Decision Sciences, 28(1), 151–194; A. Saltelli et al. (2008), Global Sensitivity Analysis: The Primer, Wiley."
    },
    "formula": "S_A(w) = w\\,a_1 + (1-w)\\,a_2, \\qquad S_B(w) = w\\,b_1 + (1-w)\\,b_2, \\qquad w^* = \\frac{b_2 - a_2}{(a_1 - b_1) + (b_2 - a_2)}",
    "symbols": [
      {
        "sym": "w, 1-w",
        "latex": "w,\\;1-w",
        "meaning": "两目标权衡中第一项与第二项指标的权重",
        "scale": "无量纲，w ∈ [0, 1]；多目标时推广为单纯形上的权重向量 Σ w_j = 1"
      },
      {
        "sym": "w^*",
        "latex": "w^*",
        "meaning": "方案 A 与方案 B 综合得分完全相等的临界翻转权重",
        "scale": "无量纲；若 w* ∉ [0, 1]，说明其中一个方案在全权重范围内始终胜出（甚至被帕累托支配）"
      },
      {
        "sym": "\\text{帕累托支配}",
        "latex": "a \\succ b",
        "meaning": "方案 a 在所有目标上不劣于 b，且至少在一个目标上严格优于 b",
        "scale": "与单调尺度变换无关；被支配方案在任何正权重下都不可能成为唯一最优"
      }
    ],
    "boundaries": {
      "useWhen": [
        "模型参数（权重、折现率、单价、需求弹性）存在主观估计误差或未来不确定性，需要知道“结论能扛住多大偏离”。",
        "多目标备选方案很多时，先做帕累托前沿筛选，向决策者直观展示“无法兼得的权衡边界”。"
      ],
      "avoidWhen": [
        "只做单因素局部微调（OAT，一次只改一个参数 ±5%），却忽略两个参数同时向不利方向变化时的叠加交互效应。",
        "在参数合理区间明显跨过临界点 w* 时，仍硬性公布唯一“最优方案”而不提示条件分界。"
      ],
      "compareWith": [
        {
          "id": "weighted",
          "title": "同向化、归一化与加权和",
          "diff": "加权和算出给定权重 w 下的名次；敏感性分析反过来求解“使名次保持不变的权重安全区间”。"
        },
        {
          "id": "scenarios",
          "title": "情景分析与误差传播",
          "diff": "敏感性分析定位哪些参数最易翻转决策临界点；情景分析则把多个联动参数打包成“乐观/基准/悲观”成套外部环境做压力测试。"
        }
      ]
    },
    "coreCase": {
      "title": "两处自习室的便利与经济权重临界点（与建模实验室同源）",
      "scenario": "两处自习室在便利、经济两项指标上的归一化得分分别为甲 (90, 60)、乙 (70, 80)。两者互不帕累托支配（甲更便利，乙更经济）。设便利权重为 w，经济权重为 1 − w。",
      "slice": "两方案得分分别为 S_甲(w) = 60 + 30w，S_乙(w) = 80 − 10w。令两者相等得 40w = 20，临界权重 w* = 0.50。当 w 从 0.40 提到 0.60 时，首选从乙翻转为甲；但若调研确定同学对便利的权重稳定落在 [0.55, 0.65]，则区间内恒选甲。",
      "takeaway": "敏感性分析把“争论权重到底是 0.58 还是 0.62”的无休止拉锯，转化为清晰可检验的问题：“真实权重是否跨过了 0.50 这条临界线？”"
    },
    "pitfalls": [
      {
        "title": "拿加权和去扫帕累托前沿，漏掉非凸前沿上的中间方案",
        "detail": "如果三方案得分在目标空间构成凹折线，线性加权无论怎么调 w 都只能扫到两端点，会漏掉折线内凹处的帕累托有效方案（此时需用 ε-约束法）。"
      },
      {
        "title": "忘了核对“评分本身也有测量误差”",
        "detail": "即便权重安全区间 [0.55, 0.65] 未跨过 0.50，若甲的便利得分 90 本身有 ±10 分的打分误差，临界点也会随之移动。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "在上面自习室案例中，新增丙自习室，便利与经济得分为 (85, 75)；同时丁自习室得分为 (65, 78)。",
      "question": "1) 丙、丁两个方案中，有没有被帕累托支配的方案？2) 当便利权重 w = 0.5 时，甲、乙、丙三者谁得分最高？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "1) 丁 (65, 78) 在两项指标上都严格差于乙 (70, 80)，被乙帕累托支配，无论正权重怎么选都不可能夺冠，可直接淘汰；甲 (90, 60)、乙 (70, 80)、丙 (85, 75) 三者互不支配，构成帕累托前沿。2) w = 0.5 时，S_甲 = 75，S_乙 = 75，S_丙 = 0.5×85 + 0.5×75 = 80，丙以均衡优势居首。",
      "failureCase": "若把已被支配的丁留在极差归一化候选池中，丁虽拿不到第一，却会拉低便利指标的最小值从 70 降至 65，间接扭曲甲乙丙之间的归一化间距。"
    },
    "hasLab": true
  },
  "linear-programming": {
    "id": "linear-programming",
    "depth": "deep",
    "entryAngle": "history",
    "judgmentGoal": "能识别线性目标与线性不等式约束，理解最优解必在凸多面体顶点（或整条边界线段）取得，并会读懂对偶变量（影子价格）与松弛量以判断哪条资源才是真瓶颈。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从胶合板厂排产到单纯形法与对偶定理",
      "summary": "1939 年苏联数学家 Leonid Kantorovich 为解决列宁格勒胶合板工厂的机台最优排产问题，首次建立了线性规划模型并提出解乘子（即后来的影子价格）；1947 年美国数学家 George Dantzig 在空军后勤调度项目中独立提出高效的单纯形法（Simplex Method），John von Neumann 随即指出其背后的对偶定理。“规划（Programming）”一词源于军方“制定日程计划（program）”，而非写计算机程序。Kantorovich 与 Tjalling Koopmans 因资源最优配置理论获 1975 年诺贝尔经济学奖。",
      "source": "L. V. Kantorovich (1939), Mathematical Methods of Organizing and Planning Production; G. B. Dantzig (1963), Linear Programming and Extensions, Princeton University Press (simplex method formulated 1947)."
    },
    "formula": "\\max_{x \\in \\mathbb{R}^n} \\; c^\\top x \\quad \\text{s.t.}\\;\\; A x \\le b,\\;\\; x \\ge 0 \\qquad \\Longleftrightarrow \\qquad \\min_{y \\in \\mathbb{R}^m} \\; b^\\top y \\quad \\text{s.t.}\\;\\; A^\\top y \\ge c,\\;\\; y \\ge 0",
    "symbols": [
      {
        "sym": "x",
        "latex": "x \\in \\mathbb{R}^n",
        "meaning": "连续决策变量向量（如各原料投入量或产品产量）",
        "scale": "各自带物理量纲（吨、小时、件）；核心前提是可任意连续细分（比例性与可加性）"
      },
      {
        "sym": "c, b",
        "latex": "c,\\;b",
        "meaning": "目标函数的单位收益系数向量 c 与资源上限右端项向量 b",
        "scale": "c 单位为 [目标单位 / x 单位]，b 与对应约束资源同单位；每条约束必须量纲自洽"
      },
      {
        "sym": "y^*",
        "latex": "y^* \\ge 0",
        "meaning": "对偶最优解（影子价格）：在基不变范围内，第 i 种资源上限 b_i 每放宽 1 单位带来的最优目标增量",
        "scale": "单位为 [目标单位 / 第 i 种资源单位]；互补松弛定理保证：未用满的非紧约束，其影子价格必为 0"
      }
    ],
    "boundaries": {
      "useWhen": [
        "决策变量可连续取值，且目标函数与所有约束都能写成变量的线性加权和（无交叉乘积 x₁x₂、无固定开机费阶跃、无边际报酬递减弯曲）。",
        "需要大规模全局精确最优解（数万变量依然毫秒级求解），并希望拿到影子价格指导资源扩充。"
      ],
      "avoidWhen": [
        "决策包含“是否建厂（0/1）”或“买几辆卡车（小整数）”——把 LP 连续最优解直接四舍五入可能违反约束，甚至远离真正的整数最优解，必须改用整数规划（MIP）。",
        "单位收益随产量递减、或成本包含平方项/乘法耦合（如单价 × 销量且两者皆为决策变量）——应转向凸优化或非线性规划。",
        "约束互相矛盾导致可行域为空（infeasible），或漏写关键上限导致目标趋向正无穷（unbounded）——求解器会直接报错，需回查模型假设。"
      ],
      "compareWith": [
        {
          "id": "integer-programming",
          "title": "整数规划与 0-1 决策",
          "diff": "LP 变量连续、多项式时间可求全局最优且有完备对偶影子价格；整数规划加入离散/0-1 约束后可行域不再凸，求解进入 NP-hard，常以 LP 松弛提供上/下界。"
        },
        {
          "id": "convex",
          "title": "凸优化与局部最优",
          "diff": "LP 是凸优化中最规整的特例（线性目标 + 多面体可行域），最优解必在边界顶点达到；一般凸优化的最优解可以落在可行域内部。"
        }
      ]
    },
    "coreCase": {
      "title": "甲乙两种原料连续配比与无穷多最优解（与建模实验室同源）",
      "scenario": "甲、乙两种原料用量 x, y 可连续取值，满足总量 x + y ≤ 8，产能上限 0 ≤ x ≤ 5、0 ≤ y ≤ 6，目标最大化总收益 Z = a·x + 2y（乙单位收益固定为 2）。",
      "slice": "可行域五边形有五个顶点：(0,0)、(5,0)、(5,3)、(2,6)、(0,6)。当 a = 3（大于乙的 2）时，目标等值线推到最右上顶点 (5, 3)，最大收益 Z = 21；此时总量与甲上限为紧约束，乙上限 y ≤ 6 有 3 单位松弛（影子价格为 0）。当 a = 2 与乙相等时，目标等值线与边 x + y = 8 完全平行，从 (2, 6) 到 (5, 3) 整条线段上无穷多个点均达到最大收益 Z = 16。",
      "takeaway": "LP 的全局最优只需盯紧顶点与紧约束：松弛的资源（如还有 3 单位富余的乙上限）多给再多也不会提升利润，真正值钱的是影子价格大于 0 的紧约束。"
    },
    "pitfalls": [
      {
        "title": "把影子价格当成在任意扩产幅度下都恒成立的常数",
        "detail": "影子价格只在“当前最优基不发生切换”的右端项容许区间内有效；扩产超过拐点后瓶颈会转移到另一条约束，影子价格随之下降甚至归零。"
      },
      {
        "title": "默认 LP 最优解一定唯一",
        "detail": "当目标函数法向量与某条紧约束边界正交时，整条边界线段（或高维面）都是最优解，此时可以引入第二优先级目标在最优面上做二次挑选。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "在上面原料案例中，固定 a = 3（唯一最优顶点 (5, 3)，Z = 21）。现市场允许以单价 1.5 元购买额外的总量配额（将 x + y ≤ 8 放宽为 8 + Δ），或以单价 0.5 元扩充乙原料上限（将 y ≤ 6 放宽为 6 + Δ）。",
      "question": "哪一种扩充值得买？如果改为要求 x、y 必须按整箱（整数）采购，当 a = 2 时最优线段上还剩多少个可行整数解？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "在 (5, 3) 处，乙原料上限 y ≤ 6 尚未用满（3 < 6），其影子价格为 0，哪怕花 0.5 元扩充也毫无收益；而总量约束 x + y ≤ 8 每放宽 1 单位（在 Δ ≤ 3 范围内）可将解移向 (5, 3+Δ)，收益增加乙的单位收益 2 元，高于 1.5 元的配额成本，值得购买（净赚 0.5 元/单位，最多买 3 单位）。当 a = 2 且要求整数时，线段 x + y = 8（2 ≤ x ≤ 5）上仅剩 4 组整数解：(2,6)、(3,5)、(4,4)、(5,3)。",
      "failureCase": "若在总配额扩充时一口气买了 5 单位（b 从 8 升到 13），超过 Δ = 3 后会撞上乙上限 y ≤ 6（顶点停在 (5, 6)），多买的最后 2 单位配额完全浪费、净亏 3 元。"
    },
    "hasLab": true
  },
  "genetic-algorithm": {
    "id": "genetic-algorithm",
    "depth": "deep",
    "entryAngle": "nature",
    "judgmentGoal": "在面对难以求导、组合爆炸或黑箱评估的优化问题时，能设计合理的染色体编码、可行性修复/惩罚机制与交叉变异参数，并清楚遗传算法“无法证明全局最优”的验证底线。",
    "origin": {
      "angle": "自然物理启发",
      "title": "把候选方案当成“种群”，借选择、交叉与变异演化求优",
      "summary": "1975 年美国计算机科学家 John H. Holland 在专著《自然与人工系统中的适应性》中系统提出遗传算法（Genetic Algorithm, GA），受达尔文自然选择与孟德尔遗传机制启发：将每个候选解编码为染色体串，通过适应度评估筛选优良亲代，借助交叉（Crossover）重组不同方案的优良积木块，再以低概率变异（Mutation）维持种群多样性，跳出局部极值。",
      "source": "John H. Holland (1975), Adaptation in Natural and Artificial Systems, University of Michigan Press; David E. Goldberg (1989), Genetic Algorithms in Search, Optimization, and Machine Learning."
    },
    "formula": "P_{\\text{select}}(i) = \\frac{f(x_i)}{\\sum_{j=1}^{M} f(x_j)}, \\qquad f_{\\text{pen}}(x) = f(x) - \\lambda \\max\\big(0,\\, g(x) - B\\big)",
    "symbols": [
      {
        "sym": "M, G",
        "latex": "M,\\;G",
        "meaning": "种群规模（每代候选方案数）与最大迭代代数；总评估预算为 M × G",
        "scale": "正整数；评估预算固定时，M 太小易早熟收敛，M 太大则迭代代数不足"
      },
      {
        "sym": "p_c, p_m",
        "latex": "p_c,\\;p_m",
        "meaning": "交叉概率（通常 0.6–0.9）与逐位变异概率（常取约 1/L，L 为编码长度）",
        "scale": "无量纲概率 ∈ [0, 1]；p_m = 0 会让种群迅速丧失基因多样性，p_m 过大则退化为纯随机搜索"
      },
      {
        "sym": "\\lambda",
        "latex": "\\lambda > 0",
        "meaning": "不可行解的罚函数系数（或改用修复算子直接把超重方案修回可行域）",
        "scale": "量纲须与目标函数匹配；λ 过小会让算法停在违规不可行解上，λ 过大则会扼杀穿越边界的探索路径"
      }
    ],
    "boundaries": {
      "useWhen": [
        "目标函数不可微、离散组合、含仿真黑箱调用或存在大量局部极值，精确求解器在时间预算内无法跑完。",
        "候选方案能清晰编码为二进制串、排列或实数向量，且能快速计算适应度并识别/修复不可行解。"
      ],
      "avoidWhen": [
        "问题本身是标准线性规划、凸二次规划或中小规模整数规划——精确求解器（单纯形/分支定界）既快得多又能给出全局最优证明，没必要上遗传算法碰运气。",
        "单次适应度评估极其昂贵（例如跑一次完整流体仿真需 20 分钟）——遗传算法动辄需要数千次评估，此时更适合贝叶斯优化或代理模型。",
        "仅跑一次随机种子、看到连续十代没改进就宣称“已找到全局最优”。"
      ],
      "compareWith": [
        {
          "id": "dynamic-programming",
          "title": "动态规划（逐阶段决策）",
          "diff": "当问题满足最优子结构且状态空间可控（如小容量 0-1 背包）时，动态规划给出精确全局最优解；状态维度爆炸时才退向遗传算法求高质量近似解。"
        },
        {
          "id": "integer-programming",
          "title": "整数规划与 0-1 决策",
          "diff": "分支定界能输出最优性间隙（MIP Gap）证明距全局最优至多差多少；遗传算法没有天然对偶上界，须靠多次独立运行与小规模穷举/松弛上界交叉核验。"
        }
      ]
    },
    "coreCase": {
      "title": "6 件物品 0-1 背包的精英保留与变异探索（与建模实验室同源）",
      "scenario": "6 件物品重量依次为 [2, 3, 4, 5, 6, 7]，价值依次为 [4, 5, 8, 9, 12, 13]，背包容量上限 12。用 6 位 0/1 串编码，每代保留 1 名最优精英，从前 4 名选亲代做单点交叉与逐位变异，超重时随机移除物品直至可行。",
      "slice": "采用精英保留（Elitism）保证历代最佳可行收益单调不降（不会因变异把已找到的好方案弄丢）；该小规模实例可穷举核对，最优组合如 [1, 0, 1, 0, 1, 0]（重 2+4+6=12，价值 4+8+12=24）。但若把变异率降为 0，种群很快全员雷同在次优解 22 附近停滞。",
      "takeaway": "“精英保留保证最好纪录不变差”与“已找到全局最优”是两回事；用遗传算法解题必须固定预算、多随机种子重复运行，并用小规模精确解或松弛上界做验算。"
    },
    "pitfalls": [
      {
        "title": "对排列编码问题（如路径规划）直接做单点切片交叉",
        "detail": "对城市访问顺序 [1,2,3,4,5] 直接截断拼接会产生重复城市和遗漏城市的非法路径，必须改用顺序交叉（OX）或部分映射交叉（PMX）。"
      },
      {
        "title": "把“连续 20 代最优值没变”写成“证明已收敛至全局最优”",
        "detail": "停滞很可能是种群提前同质化（早熟收敛）陷在局部高峰；应监控种群多样性指标（如平均汉明距离）并报告多种子下的最优/中位/最差表现。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "在上面 6 件物品背包模型中，某位同学把交叉率设为 0.8、变异率设为 0.5（每个基因位每代有 50% 概率翻转），且关闭了精英保留。",
      "question": "演化 50 代后，这个配置的表现通常会发生什么现象？为什么？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "每代每个 0/1 位都有一半概率随机翻转，相当于把上一代辛苦筛选出来的优良基因组合几乎彻底打散，算法退化为无记忆的纯随机抽样；关闭精英保留后，即使某代碰巧撞见了价值 24 的最优解，下一代也会立刻丢失，最优曲线剧烈震荡无法收敛。",
      "failureCase": "反过来，若把变异率设为 0 且初始种群所有个体在第 5 件物品上恰好都是 0，则仅靠单点交叉永远无法把第 5 位变成 1，算法在结构上被锁死在次优子空间里。"
    },
    "hasLab": true
  },
  "routing": {
    "id": "routing",
    "depth": "medium",
    "entryAngle": "history",
    "judgmentGoal": "能识别旅行商（TSP）、车辆路径（VRP）与车间调度中的组合爆炸结构，懂得用“简单构造启发式 + 局部邻域搜索（如 2-opt）+ 数学下界核验”来评估方案质量。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从 1959 年油罐车配送到组合优化的“维数灾难”",
      "summary": "1959 年 George Dantzig 与 John Ramser 为解决加油站油罐车配送路径问题，首次提出车辆路径问题（Vehicle Routing Problem, VRP），推广了经典的旅行商问题（TSP）。当客户点从 10 个增至 30 个时，TSP 回路总数按 (n−1)!/2 暴涨至 10³⁰ 量级，任何暴力穷举都无能为力；因此运筹学发展出“精确分支割平面（小规模）+ 构造启发式与 2-opt/ALNS 局部改进（大规模）+ 松弛下界检验”的工程范式。",
      "source": "G. B. Dantzig & J. H. Ramser (1959), \"The Truck Dispatching Problem\", Management Science, 6(1), 80–91; S. Lin (1965), Bell System Technical Journal, 44(10), 2245–2269 (k-opt)."
    },
    "formula": "\\min \\sum_{k=1}^{K}\\sum_{i \\neq j} c_{ij} x_{ijk} \\quad \\text{s.t.}\\;\\; \\sum_{k}\\sum_{i} x_{ijk} = 1,\\;\\; \\sum_{j} d_j \\sum_{i} x_{ijk} \\le Q_k,\\;\\; \\text{消除子回路 (SECs)}",
    "symbols": [
      {
        "sym": "x_{ijk}",
        "latex": "x_{ijk} \\in \\{0, 1\\}",
        "meaning": "第 k 辆车是否直接从节点 i 驶向节点 j 的 0-1 决策变量",
        "scale": "无量纲二元变量；每个客户点恰被服务一次，且车辆离开节点必须等于进入节点（流守恒）"
      },
      {
        "sym": "c_{ij}",
        "latex": "c_{ij}",
        "meaning": "从节点 i 到节点 j 的行驶距离、时间或运输费用",
        "scale": "带物理单位（km、分钟、元）；现实路网常不对称（单行道导致 c_ij ≠ c_ji）且需满足三角不等式核查"
      },
      {
        "sym": "d_j, Q_k",
        "latex": "d_j,\\;Q_k",
        "meaning": "客户 j 的需求量与第 k 辆车的最大载重（或时间窗/续航上限）",
        "scale": "同物理量纲（kg、件、m³）；单点需求超过单车容量 d_j > Q_k 时问题直接不可行（除非允许拆单）"
      }
    ],
    "boundaries": {
      "useWhen": [
        "配送排线、巡检路径、班车接驳、机台加工排序等需要同时决定“分配给谁”与“按什么先后顺序执行”的组合决策问题。",
        "节点数较多（如 n > 40）无法在有限时间内求精确整数解时，先用最近邻/节约法（Clarke–Wright）构造可行初解，再用 2-opt/交换邻域持续改进。"
      ],
      "avoidWhen": [
        "只问两点之间怎么走最短（无须遍历所有节点，也无多车容量分配）——那是多项式可解的最短路问题（Dijkstra），无需动用 VRP 启发式。",
        "建立 TSP/VRP 整数规划模型时漏写子回路消除约束（Subtour Elimination Constraints）——求解器会拼出几个互不相连的孤立小圈，总里程极短却根本走不通。",
        "只跑了一遍“最近邻贪心”就交卷，既不做 2-opt 交叉消解，也不算任何下界来衡量差距。"
      ],
      "compareWith": [
        {
          "id": "shortest-path",
          "title": "最短路与网络流",
          "diff": "最短路只需从起点到终点找一条最少花费通路，多项式时间精确可解；路径调度要求访问全部客户并满足容量/时间窗，属 NP-hard 组合优化。"
        },
        {
          "id": "genetic-algorithm",
          "title": "遗传算法",
          "diff": "启发式路径搜索（如 2-opt、节约法、ALNS）深度利用几何交叉与容量结构，在 VRP 上往往比通用二进制遗传算法收敛更快、解质量更稳。"
        }
      ]
    },
    "coreCase": {
      "title": "校园 6 栋宿舍楼外卖配送的贪心陷阱与 2-opt 解交叉",
      "scenario": "教学模拟：配送员从食堂出发依次覆盖 6 栋宿舍楼后返回。最近邻贪心法每次只挑眼前最近的下一栋，最后被迫从最东侧长途折返最西侧，总里程 4.6 km，且路线在平面图上出现明显“X 形自交叉”。",
      "slice": "对这条交叉路线执行一次 2-opt 邻域操作（剪断两条交叉边、反转中间段顺序重新连接），由平面三角不等式保证交叉被解开后总里程必严格缩短，一步降至 3.8 km（节省 17.4%）；与最小生成树下界（3.4 km）对照可知，该方案距理论最优至多不超 11.8%。",
      "takeaway": "贪心构造只负责快速拿到可行起点，2-opt 等局部邻域改进与下界比对（Gap 估算）才是判断路径调度方案靠不靠谱的关键证据。"
    },
    "pitfalls": [
      {
        "title": "直接用直线欧氏距离替代实际道路里程，忽略单行道与时间窗",
        "detail": "跨河或单行道街区的实际路网距离可达直线距离的 1.5–2 倍，且早高峰路阻会让“距离最短”变成“严重超时”。"
      },
      {
        "title": "没有下界参照，只靠肉眼觉得“路线看着挺顺”",
        "detail": "哪怕无法算出精确最优解，也可用最小生成树、总需求/单车容量向上取整（最小车数下界）或 LP 松弛给出硬下界，量化当前解的改进空间。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某社区需向 8 个驿站配送生鲜，总需求量 21 吨，单辆冷链车最大载重 8 吨。某启发式算法给出了 4 辆车的配送方案。",
      "question": "1) 不算具体路线，仅凭容量下界就能确定最少需要几辆车？2) 如果其中某一个驿站单点需求高达 9 吨且不允许拆车配送，问题会发生什么？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "1) 总需求 21 吨、单车上限 8 吨，最小车数下界为 ceil(21 / 8) = 3 辆车；因此 4 辆车方案仍有压缩车数的潜在空间（需结合装箱可行性与时间窗进一步核查）。2) 单点需求 9 吨 > 8 吨且禁止拆单，原模型直接不可行（infeasible），必须放宽约束允许拆单或更换更大吨位车型。",
      "failureCase": "若在程序里漏做单点容量检查，启发式构造器可能陷入死循环或静默跳过该驿站，产出看似里程很短却漏单的无效方案。"
    },
    "hasLab": false
  },
  "robust": {
    "id": "robust",
    "depth": "deep",
    "entryAngle": "painpoint",
    "judgmentGoal": "在参数存在不确定性且违约代价高昂时，能区分“名义最优”“两阶段随机规划（优化期望）”与“稳健优化（保最坏情形可行）”，并量化为抗风险付出的“稳健代价（Price of Robustness）”。",
    "origin": {
      "angle": "现实痛点",
      "title": "名义最优方案为何一遇到 5% 参数波动就直接违约崩溃",
      "summary": "经典优化默认约束系数精确无误，往往把解紧紧压在多条边界的交点上——现实中参数稍偏 1% 就会导致断供或爆仓。1955 年 George Dantzig 提出两阶段随机规划（Stochastic Programming），在已知概率分布时优化期望总成本；而当分布难以准确估计时，Allen Soyster（1973）以及 Aharon Ben-Tal 与 Arkadi Nemirovski（1998）、Dimitris Bertsimas 与 Melvyn Sim（2004）建立了现代稳健优化（Robust Optimization），要求方案在给定“不确定集”内的所有扰动下均严格可行。",
      "source": "G. B. Dantzig (1955), Management Science, 1(3–4), 197–206; A. Ben-Tal & A. Nemirovski (1998), Mathematics of Operations Research, 23(4), 769–805; D. Bertsimas & M. Sim (2004), Operations Research, 52(1), 35–53."
    },
    "formula": "\\text{随机规划：}\\min_{x} \\; c^\\top x + \\mathbb{E}_{\\xi}[Q(x, \\xi)], \\qquad \\text{稳健优化：}\\min_{x} \\; c^\\top x \\;\\; \\text{s.t.}\\;\\; a_i^\\top x \\le b_i,\\;\\forall a_i \\in \\mathcal{U}_i(\\Gamma)",
    "symbols": [
      {
        "sym": "x",
        "latex": "x",
        "meaning": "第一阶段“此时此地（here-and-now）”决策变量，必须在不确定性揭晓之前拍板",
        "scale": "带物理单位（如提前采购量、备品库存、建厂容量）"
      },
      {
        "sym": "Q(x, \\xi)",
        "latex": "Q(x, \\xi)",
        "meaning": "随机情景 ξ 揭晓后的第二阶段补救成本（如紧急加价采购、缺货违约金）",
        "scale": "与主目标同货币量纲；要求已知情景分布或足够历史情景样本"
      },
      {
        "sym": "\\mathcal{U}_i(\\Gamma)",
        "latex": "\\mathcal{U}_i(\\Gamma)",
        "meaning": "第 i 条约束参数的不确定集，保守度预算 Γ 控制同时达到最坏边界的参数个数",
        "scale": "Γ = 0 退化为确定性名义模型；Γ 越大越抗风险，但名义目标成本越高（稳健代价）"
      }
    ],
    "boundaries": {
      "useWhen": [
        "拥有较可靠的历史概率分布、决策会重复执行很多次且关注长期平均经济效益时，选用两阶段随机规划（或配合 CVaR 控制尾部风险）。",
        "缺少可靠概率分布、违约后果不可承受（如电网安全、应急物资底线、结构承载）时，选用带预算不确定集 Γ 的稳健优化。"
      ],
      "avoidWhen": [
        "直接把每个参数都同时设为历史最极端值（盒式最坏情形 Γ = n）——现实中所有最坏情况同时爆发的概率几乎为零，过度保守会让方案贵得无法落地或直接无解。",
        "用“把所有随机参数先取均值再解确定性模型”代替不确定性优化——在非对称惩罚下（如缺货赔 100 元、剩货亏 5 元），均值解往往严重次优。"
      ],
      "compareWith": [
        {
          "id": "linear-programming",
          "title": "线性规划 LP 与对偶",
          "diff": "确定性 LP 追求名义参数下的极致最优，解通常紧贴边界无余量；稳健优化通过引入不确定集主动向可行域内部退让，用可控的额外成本换取抗扰动可行性。"
        },
        {
          "id": "scenarios",
          "title": "情景分析与误差传播",
          "diff": "情景分析是先给出固定方案再去测试不同外部环境下的表现（事后体检）；随机规划与稳健优化则把不确定性直接写进目标与约束里，在求解阶段就内生出抗风险方案。"
        }
      ]
    },
    "coreCase": {
      "title": "应急供电柴油储备：名义最优、随机规划与稳健优化对比",
      "scenario": "教学模拟：某医院需提前储备专标应急柴油应对单次台风停电，实际耗油在 [80, 140] 吨近似均匀波动（均值 110 吨）。提前采购 5000 元/吨，到期未用完按残值为 0 报废（每多囤 1 吨净损 5000 元）；台风中缺油紧急调运 25000 元/吨（每少囤 1 吨净多花 20000 元，缺货与多囤的净错配代价比为 4:1）。",
      "slice": "名义均值模型按均值囤 110 吨（采购 55 万），一旦遇强台风耗油 135 吨，紧急调运 25 吨需花 62.5 万，总计 117.5 万且面临断电风险；两阶段随机规划权衡 4:1 净错配代价（报童临界分位 4/(4+1) = 0.80）后囤 80 + 0.80×60 = 128 吨，期望总成本最低；稳健优化（取最坏上限 140 吨）采购 70 万，比名义方案多花 15 万“稳健代价”，换来全区间零断电保障。",
      "takeaway": "选确定性、随机规划还是稳健优化，本质上是在“日常省钱”与“极端不断链”之间显式定价；汇报时应画出保守度 Γ 与目标成本的权衡曲线供决策者拍板。"
    },
    "pitfalls": [
      {
        "title": "误以为“稳健优化一定总能找到可行解”",
        "detail": "当不确定集画得过宽时，可能不存在任何方案能同时扛住所有极端扰动（稳健对等式直接无解），此时必须收窄不确定集或允许带违约概率的机会约束（Chance Constraints）。"
      },
      {
        "title": "只汇报稳健方案的高成本，不汇报它在极端情景下避免的损失",
        "detail": "如果不与名义解在扰动测试下的违约率/期望损失并列对照，稳健方案在纸面上永远显得“更贵、更差”。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "某供应链模型有 10 种原材料，每种价格在基准价上下波动 ±15%。若要求 10 种原料同时暴涨 15% 时总预算也不超支（Γ = 10），求解器返回“无可行解（infeasible）”。",
      "question": "为什么会出现无解？在不强行大幅追加预算的前提下，建模上应如何合理调整不确定集？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "假设 10 种相对独立的原料同时触及历史最高价属于过度保守的盒式不确定集，压缩掉了全部可行空间。应采用 Bertsimas–Sim 预算不确定集，把同时达到最坏边界的原料数量上限 Γ 调至合理水平（如 Γ = 3 或 4），并结合历史相关性核验在该 Γ 下预算超支的概率是否已降至可接受水平（如 < 2%）。",
      "failureCase": "若为了强行出解把不确定集直接清零（退回 Γ = 0 名义模型），则会把所有价格波动风险彻底隐藏起来，上线后只要两三种原料涨价即触发预算崩盘。"
    },
    "hasLab": false
  }
}
