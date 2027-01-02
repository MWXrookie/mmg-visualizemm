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
    "judgmentGoal": "均值相等时用标准差或 IQR 判稳健度，按偏态与极值选口径。",
    "origin": {
      "angle": "现实痛点",
      "title": "均等 6 分钟为何体验悬殊",
      "summary": "均值掩盖波动：Pearson（1894）提出标准差，Fisher（1918）命名方差；强偏态或含极值时，Tukey 的 IQR 更稳健。",
      "source": "Pearson (1894); Fisher (1918); Tukey (1977)."
    },
    "formula": "s = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}, \\qquad \\mathrm{IQR} = Q_{0.75} - Q_{0.25}",
    "premises": [
      "各组同物理量纲；样本方差除 n−1（总体除 N），偏态改报 IQR。"
    ],
    "symbols": [
      {
        "sym": "x_i, \\bar{x}",
        "latex": "x_i,\\;\\bar{x}",
        "meaning": "观测值与样本均值",
        "scale": "同原物理量纲（如分钟、元）"
      },
      {
        "sym": "n",
        "latex": "n",
        "meaning": "样本量（n−1 校正）",
        "scale": "正整数 n ≥ 2；总体取 N"
      },
      {
        "sym": "s, s^2",
        "latex": "s,\\;s^2",
        "meaning": "标准差与样本方差",
        "scale": "s 同单位；s² 为单位平方"
      },
      {
        "sym": "IQR",
        "latex": "\\mathrm{IQR}",
        "meaning": "中间 50% 跨度",
        "scale": "同原单位，抗单侧极值"
      }
    ],
    "boundaries": {
      "useWhen": [
        "对称无极值时配均值报标准差 s。",
        "右偏或含极值时配中位数报 IQR。"
      ],
      "avoidWhen": [
        "均值近 0 或可负时硬算 CV=s/x̄。",
        "双峰混合群体仅报单一标准差。"
      ],
      "compareWith": [
        {
          "id": "quantile",
          "title": "分位数",
          "diff": "分位数看位置与尾部，标准差与 IQR 看离散程度。"
        },
        {
          "id": "outliers",
          "title": "异常检测",
          "diff": "本卡总结整体离散度，异常检测以 IQR/MAD 筛极值。"
        }
      ]
    },
    "coreCase": {
      "title": "同均等 6 分钟两队对照（同源）",
      "scenario": "甲队均等 6 分钟（[6,6,6,6,6]，σ=0）；实验室默认乙队 [3,5,6,7,9]，拉大对照 [2,5,6,7,10]。",
      "slice": "默认乙队总体标准差 σ=2.00 分钟（方差 4.00 分钟²，按总体 N=5 计算；若按样本 n−1=4 计算，s ≈ 2.24 分钟）；拉大两端后 σ 升至 2.61 分钟（方差 6.80 分钟²），波动显著加剧。备注：小墨引导课采用偏离 1 分钟与 5 分钟两组 [5,5,6,7,7]（σ=0.89）与 [1,5,6,7,11]（σ=3.22）做对照。",
      "takeaway": "均值相同不代表稳定；分钟换秒时标准差×60、方差×3600，必附单位。"
    },
    "pitfalls": [
      {
        "title": "方差与均值直接加减",
        "detail": "方差为原单位平方，仅标准差能与均值同量纲比较。"
      },
      {
        "title": "右偏硬报均值±2s",
        "detail": "s > x̄ 时下界成负耗时，应改报中位数与 IQR。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "6 件包裹耗时 [2,3,3,4,4,32] 分钟（32 为设备故障）。",
      "question": "常态波动报标准差还是 IQR？换秒变几倍？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "IQR=1 分钟（Q1=3, Q3=4，含端点分位法）准确刻画常态；样本标准差 s≈11.78 分钟（除 n−1）被故障拉爆；换秒均×60。",
      "failureCase": "直接删 32 分钟会掩盖故障风险，应并列报告常态与故障尾部。"
    },
    "hasLab": true
  },
  "contingency": {
    "id": "contingency",
    "depth": "light",
    "entryAngle": "counterexample",
    "judgmentGoal": "区分交叉表行/列比例分母，并借分层表识别辛普森悖论。",
    "origin": {
      "angle": "反例切入",
      "title": "分院系持平为何全校更低",
      "summary": "1973 年伯克利录取汇总男 44% 高于女 35%，按院系拆层后各院系女生多持平或略高：院系混杂引发辛普森（1951）悖论。",
      "source": "Bickel et al. (1975); Simpson (1951)."
    },
    "formula": "\\hat{P}(A \\mid B) = \\frac{n_{AB}}{n_B} = \\sum_{k=1}^{K} \\hat{P}(A \\mid B, C_k)\\, \\hat{P}(C_k \\mid B)",
    "premises": [
      "个体独立且互斥归格，报百分比必附分母 n_B；P̂ 表示样本比例，区别于理论概率 P。构成悬殊须先分层。"
    ],
    "symbols": [
      {
        "sym": "n_{AB}, n_B",
        "latex": "n_{AB},\\;n_B",
        "meaning": "联合与条件边际频数",
        "scale": "非负整数；报比例附分母"
      },
      {
        "sym": "\\hat{P}(A \\mid B)",
        "latex": "\\hat{P}(A \\mid B)",
        "meaning": "给定 B 下 A 的样本条件比例（理论条件概率 P(A | B) 的估计）",
        "scale": "无量纲 [0,1]；分母 n_B > 0；≠P̂(B|A)"
      },
      {
        "sym": "C_k",
        "latex": "C_k",
        "meaning": "第 k 个互斥混杂分层",
        "scale": "总比例即各层加权平均"
      }
    ],
    "boundaries": {
      "useWhen": [
        "多分类变量需呈现频数与条件转化率。",
        "人群构成悬殊时拆层排查汇总扭曲。"
      ],
      "avoidWhen": [
        "连续变量硬切两三段进表，结果随切点漂移。",
        "不看因果盲目分层：混杂应分，中介不可乱分。"
      ],
      "compareWith": [
        {
          "id": "hypothesis-test",
          "title": "卡方与 Fisher",
          "diff": "本卡算准条件比例与分层；卡方检验差异是否超随机波动。"
        },
        {
          "id": "bayesian",
          "title": "贝叶斯更新",
          "diff": "行列互换即 P(A|B) 与 P(B|A)，贝叶斯给出精确换算。"
        }
      ]
    },
    "coreCase": {
      "title": "两诊所治愈率汇总与分层反转",
      "scenario": "教学示例：甲重症 70/100(70%)、轻症 19/20(95%)，总计 74.2%；乙重症 12/20(60%)、轻症 90/100(90%)，总计 85.0%。",
      "slice": "甲两层均高 5–10 百分点，因重症占比高，汇总反而落后乙 10.8 百分点。",
      "takeaway": "总体比例是各层加权平均；构成悬殊时汇总排名可与每层相反。"
    },
    "pitfalls": [
      {
        "title": "看反行与列百分比",
        "detail": "易混 P(达标|新法) 与 P(新法|达标)，表头须明写分母。"
      },
      {
        "title": "只报比例隐藏分母",
        "detail": "分母仅 2 人时 100% 无说服力，须同步给出原始频数。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "系统 A 零基础 100/200、有基础 40/50；B 为 18/40 与 150/200。",
      "question": "算总体完课率，判是否翻转及应报哪层？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "总计 A 56% < B 70%，但 A 两层均高 5 百分点属辛普森悖论，应按基础分层。",
      "failureCase": "若基础系用系统后划分，盲目分层会错控中介变量致失真。"
    },
    "hasLab": false
  },
  "correlation": {
    "id": "correlation",
    "depth": "medium",
    "entryAngle": "counterexample",
    "judgmentGoal": "结合散点图区分线性关联（Pearson r）与单调关联（Spearman ρ），明确“r = 0 不代表独立”及“高相关≠因果”。",
    "origin": {
      "angle": "反直觉反例",
      "title": "精确服从 y = x² − 8 的 17 个点，相关系数为何是 0",
      "summary": "Galton 与 Pearson（1895）建立度量直线共变的积矩相关 r；Spearman（1904）提出抗离群、刻画单调关系的秩相关 ρ。Anscombe（1973）四重奏证明：完全相同的 r ≈ 0.816 可对应直线、抛物线、单点离群与垂直线——不看散点图只看 r 极易误判。",
      "source": "Karl Pearson (1895), Proc. R. Soc. Lond., 58, 240–242; C. Spearman (1904), Am. J. Psychol., 15(1), 72–101; F. J. Anscombe (1973), Am. Stat., 27(1), 17–21."
    },
    "formula": "\\begin{aligned} r &= \\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum_{i=1}^{n}(x_i - \\bar{x})^2 \\sum_{i=1}^{n}(y_i - \\bar{y})^2}} \\\\ \\rho_S &= r\\big(\\mathrm{rank}(x),\\, \\mathrm{rank}(y)\\big) \\end{aligned}",
    "premises": [
      "成对观测 (x_i, y_i) 须对应同一对象与时刻，且两列方差均非零。",
      "只要两列方差均非零（且有限），Pearson r 即有定义；关系近似线性且无高杠杆极值时，r 才能如实反映关联强度。Spearman ρ 在两列秩的方差均非零时有定义，适合衡量单调关联。"
    ],
    "symbols": [
      {
        "sym": "r",
        "latex": "r",
        "meaning": "Pearson 样本线性相关系数",
        "scale": "无量纲 [-1, 1]；正线性变换不变；任一列恒定时分母为 0 无定义"
      },
      {
        "sym": "\\rho_S",
        "latex": "\\rho_S",
        "meaning": "Spearman 秩相关（排序秩的 Pearson r）",
        "scale": "无量纲 [-1, 1]；严格单调递增变换不变，抗离群点"
      },
      {
        "sym": "x_i, y_i",
        "latex": "x_i,\\;y_i",
        "meaning": "同一对象同一时刻的成对样本值",
        "scale": "x 与 y 可带不同物理单位（如℃ 与 kWh）"
      }
    ],
    "boundaries": {
      "useWhen": [
        "散点近似直线且无高杠杆极值时，用 Pearson r。",
        "单调弯曲、含离群点或有序等级时，改用 Spearman ρ（或 Kendall τ）。"
      ],
      "avoidWhen": [
        "U 形、倒 U 形或周期关系：r 与 ρ 均可近 0，改用非线性回归或距离相关。",
        "混杂多子群体直接算总相关，忽略组间结构。",
        "把观测高相关直接解读为“x 导致 y”。"
      ],
      "compareWith": [
        {
          "id": "linear-regression",
          "title": "线性回归",
          "diff": "相关无量纲且对称；回归区分 x→y，给出带物理单位的斜率与预测式。"
        },
        {
          "id": "experiment",
          "title": "观察研究与随机对照",
          "diff": "相关仅刻画统计伴随；确认因果需随机对照或因果识别策略排混杂。"
        }
      ]
    },
    "coreCase": {
      "title": "17 点对称曲线与单调弯曲对照（与建模实验室同源）",
      "scenario": "教学示例（与建模实验室同源）：固定 17 点 x ∈ [-4, 4]（步长 0.5），生成线性 y = 2x、单调弯曲 y = x³/8、对称 U 形 y = x² − 8 与水平线 y = 3。",
      "slice": "线性组 r=1, ρ=1；单调弯曲组 r≈0.919, ρ=1；U 形组虽精确确定，因对称抵消 r=0, ρ=0；水平线组 y 方差为零，两者均无定义。",
      "takeaway": "r = 0 仅说明无线性趋势，绝不代表独立；算相关系数前必画散点图。"
    },
    "pitfalls": [
      {
        "title": "把“r = 0”等同于“两变量独立”",
        "detail": "独立（二阶矩存在时）必有 r=0，反之不成立，对称非线性也可得精确 0。"
      },
      {
        "title": "单个离群点拉出假高相关",
        "detail": "随机散点加 1 个右上角极端点可令 r 飙升超 0.8，而 ρ 几乎不变。"
      },
      {
        "title": "把 p < 0.05 等同于关系很强",
        "detail": "n = 10000 时 r = 0.03 亦极显著，却几乎无实际解释力。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "将 y = x² − 8 限定于右半支 x ∈ [0, 4]（9 点），重算 Pearson r 与 Spearman ρ。",
      "question": "两者是否都等于 1？若把右端点 y=8 误录为 80，谁变化更剧烈？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "右半支严格递增，故 ρ = 1；因轨迹弯曲非直线，r ≈ 0.962 < 1。若右端点误录为 80，r 骤降至约 0.661，而排序未变 ρ 仍为 1。",
      "failureCase": "把 ρ = 1 当成正比直线外推，在 x > 4 处会严重低估抛物线的加速增长。"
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
    "formula": "\\begin{aligned} &\\frac{\\bar{X}_n - \\mu}{\\sigma / \\sqrt{n}} \\xrightarrow{d} \\mathcal{N}(0, 1) \\quad (n \\to \\infty) \\\\ &\\text{经典 Lindeberg–Lévy 前提：}X_1,\\dots,X_n\\text{ 独立同分布且 }0 < \\sigma^2 < \\infty \\end{aligned}",
    "premises": [
      "经典 Lindeberg–Lévy 形式要求随机变量 X_1,…,X_n 独立同分布（i.i.d.）且总体方差有限（0 < σ² < ∞）；独立但不同分布时，须满足 Lyapunov 或 Lindeberg 条件。",
      "CLT 仅近似样本均值或总量的抽样分布，不改变单个观测本身形态。"
    ],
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
    "judgmentGoal": "能根据“独立增量、到达率恒定、无同时批量到达”三条前提判断是否适用泊松分布与指数等待间隔，并能用“方差/均值比（过离散检验）”排查泊松假设是否破产。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从法庭误判到普鲁士骑兵马踢事故",
      "summary": "1837 年法国数学家 Siméon Denis Poisson 在研究陪审团判决概率时，将二项分布中“试验次数 n 很大、单次发生概率 p 很小、乘积 np = λ 保持常数”的极限形式写成泊松分布。1898 年 Ladislaus Bortkiewicz 统计了普鲁士军队 10 个骑兵团连续 20 年（共 200 个团·年）被马踢死的罕见事故频数，发现观测频数与 λ ≈ 0.61 的泊松分布高度吻合，使其成为排队、通信、可靠性与流行病计数建模的基石。",
      "source": "S.-D. Poisson (1837), Recherches sur la probabilité des jugements; L. von Bortkiewicz (1898), Das Gesetz der kleinen Zahlen."
    },
    "formula": "\\begin{aligned} P(N = k) &= \\frac{\\lambda^k e^{-\\lambda}}{k!} \\quad (k = 0,1,2,\\dots) \\\\ f_T(t) &= \\mu e^{-\\mu t} \\quad (t \\ge 0,\\; \\lambda = \\mu \\Delta t) \\end{aligned}",
    "premises": [
      "齐次泊松过程要求不相交时间区间内的计数为独立增量、到达率恒定，且无同时批量到达（极短窗口内不出现两个及以上事件）。",
      "理论方差等于均值；若观测方差远大于均值（过离散）则泊松假设失效。"
    ],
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
    "premises": [
      "采样前须锁定零假设 H₀、显著性水平 α 与最小重要效应，且样本相互独立。",
      "双侧 z 检验要求总体 σ 已知且近似正态（或大样本）；σ 未知改用 t 检验。"
    ],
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
      "scenario": "教学示例（与建模实验室同源）：生产线标称每袋装量 100 克，已知单袋装量独立服从正态分布且总体标准差 σ = 10 克。抽检样本均值始终为 102 克（偏差 +2 克），分别考察样本量 n = 25 与 n = 100。",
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
      "reasoning": "统计上显著（p ≈ 0.004 < 0.05），因为每组 100 万的超大样本让极小的 +0.07 个百分点变化也超出了随机波动（合并标准误下 z ≈ 2.89，p ≈ 0.0039）。但在业务上不应上线：效应量（+0.07 个百分点）对应的年化收益 25 万元低于 80 万元成本，属于“统计显著但经济不划算”。",
      "failureCase": "若团队仅凭“p < 0.01 必须全量上线”的机械规定拍板，就会在统计显著的掩护下做出净亏损决策。"
    },
    "hasLab": true
  },
  "power": {
    "id": "power",
    "depth": "medium",
    "entryAngle": "painpoint",
    "judgmentGoal": "采样前按最小重要效应、噪声标准差与 α/β 预算样本量，避免做出注定检不出的低功效实验。",
    "origin": {
      "angle": "现实痛点",
      "title": "花了大价钱做实验却得出“无显著差异”，究竟是真没效还是样本太少",
      "summary": "Neyman 与 Pearson（1933）建立两类错误框架后，Cohen（1962）发现大量已发表研究功效不足 50%——即便真有效也极易漏检。Cohen（1988）确立了事前功效分析规范，使“先算样本量再采样”成为实验设计门槛。",
      "source": "J. Neyman & E. S. Pearson (1933); J. Cohen (1962), J. Abnorm. Soc. Psychol., 65(3), 145–153; J. Cohen (1988), Statistical Power Analysis for the Behavioral Sciences (2nd ed.)."
    },
    "formula": "\\begin{aligned} \\text{Power} &= 1 - \\beta = P(\\text{拒绝 } H_0 \\mid H_1 \\text{ 为真}) \\\\ n_{\\text{每组}} &\\approx \\frac{2\\,(z_{1-\\alpha/2} + z_{1-\\beta})^2\\,\\sigma^2}{\\delta^2} \\end{aligned}",
    "premises": [
      "须在采样前基于业务容忍度与历史数据预估最小重要效应 δ 与标准差 σ。",
      "近似公式假设两组独立、方差相近且满足大样本正态近似。"
    ],
    "symbols": [
      {
        "sym": "\\alpha, \\beta",
        "latex": "\\alpha,\\;\\beta",
        "meaning": "假阳性率 α 与假阴性率 β（基线 α=0.05、功效 1−β=0.80）",
        "scale": "无量纲 (0, 1)；压低 α 或提高功效均会增加样本量"
      },
      {
        "sym": "\\delta",
        "latex": "\\delta",
        "meaning": "最小可检出真实差异（MDE）",
        "scale": "同指标量纲；样本量 ∝ 1/δ²，δ 减半需 4 倍样本"
      },
      {
        "sym": "\\sigma",
        "latex": "\\sigma",
        "meaning": "预期单次观测总体标准差",
        "scale": "同指标量纲；标准化效应量 d = δ/σ 无量纲"
      }
    ],
    "boundaries": {
      "useWhen": [
        "开展问卷、A/B 测试或对照实验前，核验预算样本量能否检出目标效应。",
        "向合作方论证“15 人小样本为何难可靠检出微弱提升”。"
      ],
      "avoidWhen": [
        "实验后用观测差异反算“事后功效”——它只是 p 值的映射，应改报置信区间。",
        "毫无业务依据地机械套用 d = 0.5。"
      ],
      "compareWith": [
        {
          "id": "significance",
          "title": "假设检验、p 值与效应量",
          "diff": "显著性检验在数据后评估反常度；功效分析在采样前控假阴性率 β。"
        },
        {
          "id": "experiment",
          "title": "观察研究与随机对照",
          "diff": "功效决定样本规模；随机对照与区组配对通过降噪 σ 提升功效。"
        }
      ]
    },
    "coreCase": {
      "title": "教学改革试点班的样本量预算",
      "scenario": "教学示例：检验新课能否将均分提高 δ=5 分（历史 σ=15 分，d=1/3），双侧 α=0.05、目标功效 80%（z₀.₉₇₅≈1.96, z₀.₈₀≈0.84）。",
      "slice": "n_每组 ≈ 2×(1.96+0.84)²×15²/5² ≈ 141.1（向上取整 142 人/组，共 284 人；精确 z 得 141.3 同样取整 142）。若每组仅 25 人，真提分 5 分时精确 t 检验功效仅约 21.1%（正态近似 21.8%）。",
      "takeaway": "小样本做 d=1/3 独立组对比近八成概率漏检；应扩容或改用配对设计压低方差。"
    },
    "pitfalls": [
      {
        "title": "忽略 δ² 的平方反比代价",
        "detail": "想检出的最小提升从 4 分收紧至 2 分，样本量需增至 4 倍而非翻倍。"
      },
      {
        "title": "拿“事后功效低”为不显著辩解",
        "detail": "实验后应直接报告均值差 95% 置信区间，判断区间是否涵盖业务重要效应。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "测新咖啡配方能否把评分（满分 10 分，σ=1.6 分）提高 0.4 分，α=0.05、功效 80%。",
      "question": "每组约需多少名独立顾客？若预算仅够每组 40 人应如何调整？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "按 2.80 算得 250.9（取整 251 人/组，精确 z 得 251.2 取整 252 人/组，共约 502–504 人）。每组 40 人远不足；应改用同批人盲品两杯的配对设计去个体偏置，或诚实放宽 MDE。",
      "failureCase": "明知不足仍强测，若偶得 p<0.05 会严重高估真实提分（胜者诅咒 / Type M 误差）。"
    },
    "hasLab": false
  },
  "multiplicity": {
    "id": "multiplicity",
    "depth": "medium",
    "entryAngle": "counterexample",
    "judgmentGoal": "多项检验或筛选时能估算家族错误率膨胀，按风险容忍度选用 FWER（Bonferroni/Holm）或 FDR（BH）。",
    "origin": {
      "angle": "反直觉反例",
      "title": "同时测 20 项完全无效的独立指标，至少出现一次误报的概率约为 64.2%",
      "summary": "20 项独立无效检验均用 α=0.05 时，至少误报一次的家族错误率 FWER = 1−0.95²⁰ ≈ 64.2%。Bonferroni 取 α/m 保守控 FWER，Holm（1979）逐步校正更具功效；Benjamini 与 Hochberg（1995）提出控错误发现率 FDR，平衡检出率与误报比例。",
      "source": "S. Holm (1979), Scand. J. Stat., 6(2), 65–70; Y. Benjamini & Y. Hochberg (1995), J. R. Stat. Soc. B, 57(1), 289–300."
    },
    "formula": "\\begin{aligned} \\mathrm{FWER} &= 1 - (1 - \\alpha)^m \\;\\; (\\text{真零假设且独立}), \\qquad \\alpha_{\\mathrm{Bonf}} = \\frac{\\alpha}{m} \\\\ p_{(k)} &\\le \\frac{k}{m} q \\;\\; (\\mathrm{BH\\text{-}FDR}) \\end{aligned}",
    "premises": [
      "m 须计入同一分析中全部实际执行过的检验（含未报告项）。",
      "Bonferroni 不要求独立；BH-FDR 要求独立或正回归依赖（PRDS）。"
    ],
    "symbols": [
      {
        "sym": "m",
        "latex": "m",
        "meaning": "同一批分析实际执行的假设检验总数",
        "scale": "正整数，含未写入报告的隐性检验"
      },
      {
        "sym": "\\alpha_{\\mathrm{Bonf}}",
        "latex": "\\alpha_{\\mathrm{Bonf}}",
        "meaning": "Bonferroni 单次显著性门槛",
        "scale": "无量纲概率；不依赖独立但 m 大时过保守"
      },
      {
        "sym": "p_{(k)}, q",
        "latex": "p_{(k)},\\;q",
        "meaning": "排序第 k 个 p 值与目标 FDR 上限 q",
        "scale": "无量纲；找最大 k* 满足 p_(k)≤(k/m)q，拒绝前 k* 项"
      }
    ],
    "boundaries": {
      "useWhen": [
        "验证性结论对假阳性零容忍且 m 较小时，用 Holm–Bonferroni 控 FWER。",
        "探索性高维筛选（容忍少量误报待复验），用 BH 控 FDR。"
      ],
      "avoidWhen": [
        "跑完 50 个子群只报最小 p 值却宣称仅做 1 次检验。",
        "成千上万项检验机械套用 Bonferroni，错杀全部候选。"
      ],
      "compareWith": [
        {
          "id": "anova",
          "title": "方差分析 ANOVA",
          "diff": "先用 ANOVA 全局 F 检验控膨胀；事后两两比较仍需 Tukey/Holm 校正。"
        },
        {
          "id": "validation",
          "title": "训练集、验证集与测试集",
          "diff": "多重校正防统计推断选出偶然显著；留测试集防建模过拟合，同属抗选择偏差。"
        }
      ]
    },
    "coreCase": {
      "title": "20 个用户分群里冒出的“唯一显著”促销效果",
      "scenario": "教学模拟：未检出整体提升（p=0.62，不等于证明无提升），再按 20 城独立检验，仅丙城 p=0.018，其余均 > 0.10。",
      "slice": "Bonferroni 门槛 0.05/20 = 0.0025；BH（q=0.05）最小 p 门槛亦为 (1/20)×0.05 = 0.0025。0.018 未通过多重检验门槛，证据不足以支持『丙城存在真实提升』（也不能据此反推其极可能是假阳性，需独立新样本复验）。",
      "takeaway": "20 个独立真零假设均按 α=0.05 检验时，至少出现一次误报的概率为 1 − 0.95²⁰ ≈ 64.2%（并非必然，但整体误报率已远高于 5%）；须按总尝试次数 m 校正或用新样本复验。"
    },
    "pitfalls": [
      {
        "title": "按“写入报告的 m”而非“实际跑过的 m”校正",
        "detail": "试 30 个变量只留 3 个入表，多重比较压力仍来自 m = 30。"
      },
      {
        "title": "把 FDR=0.05 误解为“无假阳性”",
        "detail": "FDR 控的是被宣布显著项中假阳性的期望占比 ≤ 5%，而非零误报概率。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "探索筛查 5 项指标，排序 p 值：0.008、0.019、0.042、0.210、0.650。",
      "question": "按 Bonferroni（α=0.05）与 BH-FDR（q=0.05）各有哪些显著？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "Bonferroni 门槛 0.010 仅第 1 项显著；BH 门槛 [0.010, 0.020, 0.030, 0.040, 0.050]，前两项达标、第 3 项 0.042>0.030，故 k*=2，前 2 项显著，检出率高于 Bonferroni。",
      "failureCase": "若 5 项强烈负相关且样本极小，标准 BH 保证减弱，须改用更保守的 Benjamini–Yekutieli 校正。"
    },
    "hasLab": false
  },
  "paired": {
    "id": "paired",
    "depth": "light",
    "entryAngle": "painpoint",
    "judgmentGoal": "识别前后测或同质配对结构，用配对差值消除个体基线差异，避免错用独立样本 t 检验导致功效骤降。",
    "origin": {
      "angle": "现实痛点",
      "title": "前后测混成独立组，进步为何看不见",
      "summary": "1908 年 William Sealy Gosset 以笔名 Student 发表 t 分布论文，首例即比较 10 名患者服两种安眠药的睡眠增量。对同一人作差 d_i = y_i − x_i 抵消个体基线，即可化归单样本 t 检验。",
      "source": "Student [W. S. Gosset] (1908), \"The Probable Error of a Mean\", Biometrika, 6(1), 1–25."
    },
    "formula": "d_i = y_i - x_i, \\qquad t = \\frac{\\bar{d} - \\mu_{d,0}}{s_d / \\sqrt{n}} \\sim t_{n-1} \\quad (\\text{在 } H_0:\\,\\mu_d = \\mu_{d,0} \\text{ 下})",
    "premises": [
      "两列须源于同一对象前后测或 1:1 配对设计（n 为有效配对数，df = n - 1）。",
      "各对差值 d_i 之间相互独立，小样本下要求 d_i 近似正态（对内正相关并非检验前提，但能减小差值方差、提高功效）。"
    ],
    "symbols": [
      {
        "sym": "d_i",
        "latex": "d_i",
        "meaning": "第 i 对差值（后减前）",
        "scale": "同原量纲，标明方向"
      },
      {
        "sym": "\\bar{d}, s_d",
        "latex": "\\bar{d},\\;s_d",
        "meaning": "差值均值与样本标准差",
        "scale": "同原量纲；小样本下要求 d_i 近似正态"
      },
      {
        "sym": "n - 1",
        "latex": "n - 1",
        "meaning": "自由度 df = n - 1（非 2n）",
        "scale": "正整数（n ≥ 2）；对间差值须独立"
      }
    ],
    "boundaries": {
      "useWhen": [
        "同一对象干预前后各测一次，或按特征 1:1 精准配对。",
        "差值 d_i 近似对称且无极端离群点。"
      ],
      "avoidWhen": [
        "两组独立却强行配对，白损一半自由度。",
        "无对照前后测存时间趋势或练习效应混杂。",
        "差值含明显离群点或偏离正态：若差值分布仍近似对称可改用 Wilcoxon 符号秩检验；若强偏态不对称，应改用符号检验或配对置换/Bootstrap。"
      ],
      "compareWith": [
        {
          "id": "welch",
          "title": "Welch 检验",
          "diff": "用于独立样本；配对 t 消基线噪声。"
        },
        {
          "id": "ranks",
          "title": "符号秩检验",
          "diff": "符号秩检验差值中位数，抗离群点但仍要求差值分布近似对称；强偏态时应改用符号检验或置换检验。"
        }
      ]
    },
    "coreCase": {
      "title": "12 名同学阅读工具前后对比",
      "scenario": "教学模拟：原速 200–450 字/分（标准差 80）；用后每人提速 15–25 字/分（d̄=+20，s_d=6）。",
      "slice": "错用独立 t 标准误 32.7（t=0.61，不显著）；配对消基线后 SE=1.73（df = n - 1 = 11，t=11.55，p<0.001）。",
      "takeaway": "配对不是翻倍样本量，而是从方差中直接减掉个体基线噪声。"
    },
    "pitfalls": [
      {
        "title": "检原值正态却忘了检差值",
        "detail": "原分双峰但差值对称仍适用配对 t。"
      },
      {
        "title": "单组前后测直下因果结论",
        "detail": "有试题变易或自然恢复时难归因干预。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "10 人训练前后跑 1000 米，9 人快 4–8 秒，第 10 人感冒慢 45 秒。",
      "question": "直接跑配对 t 有何问题？怎么处理？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "+45 秒拉偏 d̄ 并放大 s_d。应核查感冒原因，并列报含/不含该点及 Wilcoxon 符号秩结果。",
      "failureCase": "不披露原因直接删点换 p<0.01 属挑样本，须报两口径。"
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
    "formula": "\\begin{aligned} \\chi^2 &= \\sum_{i=1}^{R}\\sum_{j=1}^{C} \\frac{(O_{ij} - E_{ij})^2}{E_{ij}} \\\\ E_{ij} &= \\frac{R_i C_j}{N}, \\qquad \\mathrm{df} = (R-1)(C-1) \\end{aligned}",
    "premises": [
      "各观测个体相互独立且落入唯一格，公式须代入原始计数 O_ij 而非百分比。",
      "Pearson 卡方近似常规要求期望频数 E_ij ≥ 5；小样本须改用 Fisher 精确检验。"
    ],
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
      "reasoning": "不能。这 100 个格次来自同一批 50 名学生的重复测量，违反了 Pearson 卡方“所有观测相互独立”的核心前提。应使用配对分类数据的 McNemar 检验，仅比较状态发生改变的两格（16 vs 4），对应二项精确双侧 p ≈ 0.012（0.0118）。",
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
    "formula": "\\begin{aligned} F &= \\frac{\\mathrm{MSB}}{\\mathrm{MSW}} \\sim F_{k-1,\\,N-k} \\\\ \\mathrm{MSB} &= \\frac{1}{k - 1}\\sum_{j=1}^{k} n_j (\\bar{y}_j - \\bar{y})^2 \\\\ \\mathrm{MSW} &= \\frac{1}{N - k}\\sum_{j=1}^{k}\\sum_{i=1}^{n_j} (y_{ij} - \\bar{y}_j)^2 \\end{aligned}",
    "premises": [
      "典型用于 k ≥ 3（数学上 k ≥ 2，k=2 退化为等方差两样本 t 检验）；各组观测相互独立，小样本下要求组内残差近似正态，且各组方差大致齐性。",
      "方差悬殊且样本量不均改用 Welch ANOVA；严重偏态改用 Kruskal–Wallis 检验。"
    ],
    "symbols": [
      {
        "sym": "k, n_j, N",
        "latex": "k,\\;n_j,\\;N",
        "meaning": "分组数 k（典型用于 k ≥ 3；数学上 k ≥ 2，k=2 退化为等方差两样本 t 检验）、第 j 组样本量 n_j 与总样本量 N = Σ n_j",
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
      "scenario": "教学模拟：将 30 块同质试验田随机均分为 3 组（每组 10 块），分别采用方案 A、B、C，测得平均亩产分别为 510、545、520 kg/亩，组内标准差均约 20 kg/亩。",
      "slice": "组间均方 MSB = 10 × [(510−525)² + (545−525)² + (520−525)²] / 2 = 3250 (kg/亩)²，组内均方 MSW ≈ 400 (kg/亩)²，得 F(2, 27) ≈ 8.125（p ≈ 0.0017），η² ≈ 0.376。再做 Tukey HSD 事后检验，可定位主要是 B 显著高于 A（+35 kg/亩）与 C（+25 kg/亩），而 A 与 C 差异不显著。",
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
    "formula": "\\begin{aligned} \\min_{w,\\,b,\\,\\xi} \\quad &\\frac{1}{2}\\|w\\|_2^2 + C \\sum_{i=1}^{n}\\xi_i \\\\ \\text{s.t.} \\quad &y_i(w^\\top \\phi(x_i) + b) \\ge 1 - \\xi_i,\\;\\; \\xi_i \\ge 0 \\end{aligned}",
    "premises": [
      "训练标签编码为 y_i ∈ {-1, +1}（不是 {0, 1}）；训练前必须仅在训练集上完成连续特征标准化，防止大尺度特征主导内积与间隔。",
      "惩罚系数 C 与核参数 γ 须通过交叉验证在对数网格上联合调优。"
    ],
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
    "judgmentGoal": "搭建严格按时间推进的滚动原点回测，并按业务对大错与非对称错的惩罚选用 MAE、RMSE 或分位数损失。",
    "origin": {
      "angle": "反直觉反例",
      "title": "同一组预测，为何 MAE 说甲更准、RMSE 却说乙更准",
      "summary": "时间序列随机 K 折会把未来信息漏进训练。Tashman（2000）确立滚动原点评估规范，只用过去预测未来；Hyndman 与 Koehler（2006）指出不同误差指标隐含不同损失：MAE 线性计价，RMSE 平方重罚大错，MAPE 在真值近零时爆炸。",
      "source": "L. J. Tashman (2000), IJF, 16(4), 437–450; R. J. Hyndman & A. B. Koehler (2006), IJF, 22(4), 679–688."
    },
    "formula": "\\begin{aligned} \\mathrm{MAE} &= \\frac{1}{H}\\sum_{t=1}^{H}|y_t - \\hat{y}_t| \\\\ \\mathrm{RMSE} &= \\sqrt{\\frac{1}{H}\\sum_{t=1}^{H}(y_t - \\hat{y}_t)^2} \\\\ \\mathrm{sMAPE} &= \\frac{100\\%}{H}\\sum_{t=1}^{H}\\frac{2|y_t - \\hat{y}_t|}{|y_t| + |\\hat{y}_t|} \\end{aligned}",
    "premises": [
      "切分必须严格沿时间单向推进，禁止随机打乱或用全期统计量缩放。",
      "多原点评估须固定步长 H，并以季节朴素法为最低基线；sMAPE 要求每个计入的时点满足 |y_t| + |ŷ_t| > 0，若 y_t = ŷ_t = 0 须事先约定将该项记为 0 或剔除并说明。"
    ],
    "symbols": [
      {
        "sym": "y_t, \\hat{y}_t",
        "latex": "y_t,\\;\\hat{y}_t",
        "meaning": "第 t 期真值与仅基于历史生成的样本外预测",
        "scale": "同业务原量纲（件、兆瓦、万元）"
      },
      {
        "sym": "H",
        "latex": "H",
        "meaning": "单次滚动测试窗口预测步长",
        "scale": "正整数；汇报须标明 H（如 H=1 vs H=7）"
      },
      {
        "sym": "\\mathrm{MAE}, \\mathrm{RMSE}",
        "latex": "\\mathrm{MAE},\\;\\mathrm{RMSE}",
        "meaning": "平均绝对误差与均方根误差（恒有 RMSE ≥ MAE）",
        "scale": "同 y 量纲；不可跨异量纲序列直比"
      }
    ],
    "boundaries": {
      "useWhen": [
        "存在自相关或趋势的时序预测，做多原点滚动回测并对标季节朴素法。",
        "线性惩罚选 MAE，重罚大错选 RMSE，错配不对称用分位数损失。"
      ],
      "avoidWhen": [
        "对时序随机打乱做 5 折交叉验证，造成未来信息泄漏。",
        "含零值低频序列硬用 MAPE，分母为零爆炸。",
        "仅看单一末尾窗口评优，受偶发事件支配。"
      ],
      "compareWith": [
        {
          "id": "validation",
          "title": "训练集、验证集与测试集",
          "diff": "独立数据可用随机切分；时序强依赖须用单向推进的滚动原点切分。"
        },
        {
          "id": "naive",
          "title": "朴素法与季节朴素法",
          "diff": "复杂模型若在多原点回测打不过季节朴素基线，则未学到有效信号。"
        }
      ]
    },
    "coreCase": {
      "title": "三期需求预测：MAE 与 RMSE 给出相反排名",
      "scenario": "教学示例：连续三期真值均为 10 件。甲预测 [10, 10, 16]，乙预测 [13, 13, 13]。",
      "slice": "甲 MAE = 2.0 件、RMSE ≈ 3.46 件；乙 MAE = 3.0 件、RMSE = 3.0 件。MAE 选甲，RMSE 选乙。",
      "takeaway": "误差指标是业务损失偏好的代言：选 MAE 还是 RMSE 取决于更忌讳“偶发大错”还是“次次小错”。"
    },
    "pitfalls": [
      {
        "title": "用全周期统计量做归一化或分解",
        "detail": "先全期 STL 分解或标准化再切窗，会把未来均值/趋势泄漏进过去。"
      },
      {
        "title": "忽略外生变量的预测时可得性",
        "detail": "回测用“当天实际气温”而线上只能拿到“预报气温”，误差会被低估。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "烘焙店提前一天预测需求：少烤 1 根亏 12 元，多烤 1 根亏 3 元。",
      "question": "对称 MAE/RMSE 有何缺陷？应构造何种非对称损失？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "对称指标默认错配同价，易致断货偏高；应改用 Pinball Loss（低估权重 12、高估权重 3），最优预测落在 12/(12+3) = 80% 分位数附近。",
      "failureCase": "只测最后一周恰好撞上暴雨，单窗样本太小导致非对称损失剧烈波动，须跨多季节多原点回测。"
    },
    "hasLab": false
  },
  "indicator-system": {
    "id": "indicator-system",
    "depth": "light",
    "entryAngle": "definition",
    "judgmentGoal": "先用硬约束筛不可行方案，再按不重不漏原则搭建指标体系。",
    "origin": {
      "angle": "定义速查",
      "title": "先定淘汰线，再搭计分板",
      "summary": "Keeney 与 Raiffa（1976）确立评价五原则：完备、可操作、可分解、非冗余、最小规模；须先区分硬约束与软打分。",
      "source": "Keeney & Raiffa (1976)."
    },
    "formula": "\\begin{aligned} \\mathcal{F} &= \\big\\{ a \\in \\mathcal{A} \\mid g_m(a) \\le b_m,\\;\\forall m=1,\\dots,M \\big\\} \\\\ \\mathbf{x}(a) &= \\big(x_1(a),\\dots,x_p(a)\\big), \\quad a \\in \\mathcal{F} \\end{aligned}",
    "premises": [
      "安全与法规红线须先一票否决筛选，评价指标须方向明确且不重复。"
    ],
    "symbols": [
      {
        "sym": "\\mathcal{A}, \\mathcal{F}",
        "latex": "\\mathcal{A},\\;\\mathcal{F}",
        "meaning": "候选集与可行方案集",
        "scale": "离散集合；硬约束不可抵消"
      },
      {
        "sym": "g_m(a) \\le b_m",
        "latex": "g_m(a) \\le b_m",
        "meaning": "第 m 条可行性硬约束",
        "scale": "保持原物理或法规单位"
      },
      {
        "sym": "x_j(a)",
        "latex": "x_j(a)",
        "meaning": "方案第 j 项评价指标值",
        "scale": "明示方向与单位并去冗余"
      }
    ],
    "boundaries": {
      "useWhen": [
        "选址、评优等多维异质排序起步阶段。",
        "指标超 10 项且重叠时做去冗余瘦身。"
      ],
      "avoidWhen": [
        "单一货币目标与硬约束（直接优化勿拼打分）。",
        "把安全红线塞进加权和让低价违规者胜出。"
      ],
      "compareWith": [
        {
          "id": "weighted",
          "title": "加权和",
          "diff": "本卡筛方案定指标；下一卡去量纲并加权合成总分。"
        },
        {
          "id": "ahp",
          "title": "AHP",
          "diff": "骨架定好后，缺标签接 AHP 主观赋权，有数据接熵权。"
        }
      ]
    },
    "coreCase": {
      "title": "停车点选址：先筛红线再建指标",
      "scenario": "教学示例：12 个备选点选 3 处，硬约束为不占消防通道且改造费 ≤ 5 万元。",
      "slice": "先淘汰 3 处违约点；余下 9 处按日停放量、步行秒数、维护费建表，剔除重复的宿舍人数。",
      "takeaway": "不先淘汰红线会让违约低价点登顶；不剔重复项等于暗中翻倍权重。"
    },
    "pitfalls": [
      {
        "title": "塞入高度共线派生指标",
        "detail": "同放营收、利润、人均营收等权相加，暗中放大规模权重。"
      },
      {
        "title": "只放好拿数据漏关键项",
        "detail": "迁就数据可得性会系统偏斜结论，须明示缺失维度。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "评 8 家冷链商：温控 ≥ 99%、单吨运费、每公里运费、准点率。",
      "question": "清单有哪两处结构隐患？怎么改？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "温控 ≥ 99% 属红线应前置淘汰；单吨与每公里运费重叠，应合并为单吨·公里运费。",
      "failureCase": "若温控仅占 15% 权重，温控 92% 的低价商可能排第一致变质。"
    },
    "hasLab": false
  },
  "weighted": {
    "id": "weighted",
    "depth": "light",
    "entryAngle": "counterexample",
    "judgmentGoal": "正确同向化三类指标，并核查极差归一化导致的排名翻转。",
    "origin": {
      "angle": "反例切入",
      "title": "同数据同权重为何换归一化翻盘",
      "summary": "多指标合成前须先同向化再去量纲；但极差归一化受极值拉扯，增删无关劣势方案即可改写相对间距并引发排名翻转。",
      "source": "Hwang & Yoon (1981); Triantaphyllou (2000)."
    },
    "formula": "\\begin{aligned} x'_{ij} &= \\frac{x_{ij} - \\min_i x_{ij}}{\\max_i x_{ij} - \\min_i x_{ij}} \\quad (\\text{极大型}) \\\\ x'_{ij} &= \\frac{\\max_i x_{ij} - x_{ij}}{\\max_i x_{ij} - \\min_i x_{ij}} \\quad (\\text{极小型}) \\\\ S_i &= \\sum_{j=1}^{p} w_j x'_{ij} \\end{aligned}",
    "premises": [
      "异向指标须先同向化且 max > min，权重满足 w_j ≥ 0, Σw_j = 1。"
    ],
    "symbols": [
      {
        "sym": "x'_{ij}",
        "latex": "x'_{ij}",
        "meaning": "同向化并极差归一化得分",
        "scale": "[0,1]；max=min 须剔除"
      },
      {
        "sym": "w_j",
        "latex": "w_j",
        "meaning": "指标权重（非负且和为 1）",
        "scale": "无量纲；绑归一化跨度"
      },
      {
        "sym": "S_i",
        "latex": "S_i",
        "meaning": "方案线性加权综合总分",
        "scale": "无量纲；仅当前池可比"
      }
    ],
    "boundaries": {
      "useWhen": [
        "指标允许线性补偿且同池横向排序。",
        "配合极差与向量归一化对照核查稳健性。"
      ],
      "avoidWhen": [
        "单点极值（如 200 万 vs 10–15 万）把其余全挤进狭缝。",
        "区间型指标（如水温 24–26℃ 最佳）硬按极大型处理。"
      ],
      "compareWith": [
        {
          "id": "topsis",
          "title": "TOPSIS",
          "diff": "加权和线性累加；TOPSIS 用欧氏距离衡距正负理想解贴近度。"
        },
        {
          "id": "sensitivity",
          "title": "敏感性分析",
          "diff": "加权和给单组权重排序；敏感性分析反求不翻转的安全权重区间。"
        }
      ]
    },
    "coreCase": {
      "title": "加入垫底方案致前两名排名反转",
      "scenario": "教学示例：两极大型指标等权，甲 (90,60)、乙 (80,75)，极差归一化下两者均得 0.50 打平。",
      "slice": "新增垫底丙 (10,58) 后，指标 1 跨度拉宽，重算得分变为 0.559 vs 0.938，乙反超甲。",
      "takeaway": "极差归一化受候选池极值支配，增删无关方案即改写权重效力，须固定标尺。"
    },
    "pitfalls": [
      {
        "title": "成本型指标未正向化",
        "detail": "价格（越小越好）与评分直接相加，会把最贵方案捧上第一。"
      },
      {
        "title": "极差归零后取对数",
        "detail": "极差归一化必生 0 值，直接进熵权法或几何平均会报错归零。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "室温最佳 [22,26]℃、界 [16,32]℃（M=6℃），三教室 A 24、B 19、C 30℃。",
      "question": "如何正向化为 [0,1]？三教室各得几分？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "区间内得 1，偏离按 1 − 偏离/6 扣分：A=1.00、B=0.50、C=0.33。",
      "failureCase": "若误把室温当极小型指标，16℃ 冻人教室反而拿满分 1.00。"
    },
    "hasLab": false
  },
  "sensitivity": {
    "id": "sensitivity",
    "depth": "medium",
    "entryAngle": "painpoint",
    "judgmentGoal": "先用帕累托支配淘汰劣势方案，再求首选翻转的临界参数 w* 以检验结论稳健性。",
    "origin": {
      "angle": "现实痛点",
      "title": "专家对权重各执一词，结论究竟稳不稳",
      "summary": "多目标常相互冲突，Pareto（1906）界定了“无法在不损害他项下改进任一项”的帕累托前沿。权重为估计值时，须用敏感性分析反求令排名翻转的临界点，而非把单组权重结果当绝对真理。",
      "source": "V. Pareto (1906), Manuale di economia politica; E. Triantaphyllou & A. Sánchez (1997), Decision Sci., 28(1), 151–194; A. Saltelli et al. (2008), Global Sensitivity Analysis, Wiley."
    },
    "formula": "S_A(w) = w\\,a_1 + (1-w)\\,a_2, \\qquad S_B(w) = w\\,b_1 + (1-w)\\,b_2, \\qquad w^* = \\frac{b_2 - a_2}{(a_1 - b_1) + (b_2 - a_2)}",
    "premises": [
      "比较前须剔除被帕累托支配方案，并完成指标同向规范化。",
      "临界权重 w* 仅在其余评分固定且分母 (a_1−b_1)+(b_2−a_2) ≠ 0 时成立；多参数联动须做联合敏感性分析。"
    ],
    "symbols": [
      {
        "sym": "w, 1-w",
        "latex": "w,\\;1-w",
        "meaning": "两目标权衡中第一、二项权重",
        "scale": "无量纲 w ∈ [0,1]；多目标满足 Σw_j = 1"
      },
      {
        "sym": "w^*",
        "latex": "w^*",
        "meaning": "方案 A 与 B 得分相等的临界翻转权重",
        "scale": "无量纲；要求分母 (a_1−b_1)+(b_2−a_2) ≠ 0，为零时两方案得分之差不随 w 变化（要么恒等、要么一方恒胜）；w* ∉ [0,1] 说明全权重范围内一方案恒胜"
      },
      {
        "sym": "\\text{帕累托支配}",
        "latex": "a \\succ b",
        "meaning": "a 在所有目标不劣于 b 且至少一项严格更优",
        "scale": "对单调变换不变；被支配者任何正权重下均非唯一最优"
      }
    ],
    "boundaries": {
      "useWhen": [
        "权重、折现率或弹性存不确定性，须定量评估结论耐受边界。",
        "方案众多时先筛帕累托前沿，清晰呈现权衡边界。"
      ],
      "avoidWhen": [
        "只做单因素局部微调（OAT），忽略双参数同向恶化的交互效应。",
        "参数合理区间跨过 w* 仍硬报唯一“最优”而不给条件分界。"
      ],
      "compareWith": [
        {
          "id": "weighted",
          "title": "同向化、归一化与加权和",
          "diff": "加权和给单组权重排序；敏感性分析反求名次不变的安全权重区间。"
        },
        {
          "id": "scenarios",
          "title": "情景分析与误差传播",
          "diff": "敏感性定位关键临界参数；情景分析打包成套外部环境做压力测试。"
        }
      ]
    },
    "coreCase": {
      "title": "两处自习室的便利与经济权重临界点（与建模实验室同源）",
      "scenario": "教学示例（与建模实验室同源）：两处自习室便利与经济归一化得分甲 (90, 60)、乙 (70, 80)，互不支配。设便利权重 w、经济权重 1−w。",
      "slice": "S_甲(w)=60+30w，S_乙(w)=80−10w，联立得临界 w*=0.50。w 从 0.40 升至 0.60 时首选由乙翻甲；若调研稳定落在 [0.55, 0.65] 则恒选甲。",
      "takeaway": "敏感性分析把“权重争论 0.58 还是 0.62”转化为可核验问题：“是否跨过 0.50？”"
    },
    "pitfalls": [
      {
        "title": "加权和扫前沿漏掉非凸中间方案",
        "detail": "三方案构成凹折线时，线性加权仅扫两端点，须改用 ε-约束法。"
      },
      {
        "title": "忽略评分本身也有测量误差",
        "detail": "即使权重安全区未跨 0.50，若 90 分含 ±10 分误差，临界点也会漂移。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "在甲 (90,60)、乙 (70,80) 外新增丙 (85,75) 与丁 (65,78)。",
      "question": "丙、丁谁被帕累托支配？w = 0.5 时甲、乙、丙谁居首？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "丁 (65,78) 两项均劣于乙 (70,80)，被支配应剔除；甲、乙、丙构成前沿。w=0.5 时 S_甲=75、S_乙=75、S_丙=80，丙居首。",
      "failureCase": "若把被支配的丁留在极差归一化池中，它会把便利最小值拉低至 65，暗中扭曲甲乙丙间距。"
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
    "formula": "\\begin{aligned} \\text{原问题：}\\quad \\max_{x \\in \\mathbb{R}^n} \\; c^\\top x &\\quad \\text{s.t.}\\;\\; A x \\le b,\\;\\; x \\ge 0 \\\\ \\text{对偶问题：}\\quad \\min_{y \\in \\mathbb{R}^m} \\; b^\\top y &\\quad \\text{s.t.}\\;\\; A^\\top y \\ge c,\\;\\; y \\ge 0 \\end{aligned}",
    "premises": [
      "决策变量连续；x ≥ 0 是标准形式的写法，不受非负限制的自由变量可拆为 x = x⁺ − x⁻（x⁺ ≥ 0，x⁻ ≥ 0）。目标函数与所有约束均严格满足线性比例与可加性。",
      "对偶影子价格仅在最优基不变的右端项容许区间内有效。"
    ],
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
      "scenario": "教学示例（与建模实验室同源）：甲、乙两种原料用量 x, y（单位：吨）可连续取值，满足总量 x + y ≤ 8 吨，产能上限 0 ≤ x ≤ 5 吨、0 ≤ y ≤ 6 吨，目标最大化总收益 Z = a·x + 2y（单位：万元；a 与乙单位收益的单位均为万元/吨，乙单位收益固定为 2 万元/吨）。",
      "slice": "可行域五边形有五个顶点（坐标单位：吨）：(0,0)、(5,0)、(5,3)、(2,6)、(0,6)。当 a = 3 万元/吨（大于乙的 2 万元/吨）时，目标等值线推到最右上顶点 x = 5 吨、y = 3 吨，最大收益 Z = 21 万元；此时总量与甲上限为紧约束，乙上限 y ≤ 6 吨有 3 吨松弛（影子价格为 0）。当 a = 2 万元/吨与乙相等时，目标等值线与边 x + y = 8 吨完全平行，从 (2, 6) 到 (5, 3) 整条线段上无穷多个点均达到最大收益 Z = 16 万元。",
      "takeaway": "LP 的全局最优只需盯紧顶点与紧约束：松弛的资源（如还有 3 吨富余的乙上限）多给再多也不会提升利润，真正值钱的是影子价格大于 0 的紧约束。"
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
      "scenario": "在上面原料案例中，固定 a = 3（唯一最优顶点 (5, 3)，Z = 21）。现市场允许以单价 1.5 万元/吨购买额外的总量配额（将 x + y ≤ 8 放宽为 8 + Δ），或以单价 0.5 万元/吨扩充乙原料上限（将 y ≤ 6 放宽为 6 + Δ）。",
      "question": "哪一种扩充值得买？如果改为要求 x、y 必须按整箱（整数）采购，当 a = 2 时最优线段上还剩多少个可行整数解？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "在 (5, 3) 处，乙原料上限 y ≤ 6 尚未用满（3 < 6），其影子价格为 0，哪怕花 0.5 万元/吨扩充也毫无收益；而总量约束 x + y ≤ 8 每放宽 1 吨（在 Δ ≤ 3 范围内）可将解移向 (5, 3+Δ)，收益增加乙的单位收益 2 万元，高于 1.5 万元的配额成本，值得购买（净赚 0.5 万元/吨，最多买 3 吨）。当 a = 2 且要求整数时，线段 x + y = 8（2 ≤ x ≤ 5）上仅剩 4 组整数解：(2,6)、(3,5)、(4,4)、(5,3)。",
      "failureCase": "若在总配额扩充时一口气买了 5 吨（b 从 8 升到 13），超过 Δ = 3 后会撞上乙上限 y ≤ 6（顶点停在 (5, 6)），多买的最后 2 吨配额完全浪费、净亏 3 万元。"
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
    "formula": "\\begin{aligned} P_{\\text{select}}(i) &= \\frac{f(x_i)}{\\sum_{j=1}^{M} f(x_j)} \\\\ f_{\\text{pen}}(x) &= f(x) - \\lambda \\max\\big(0,\\, g(x) - B\\big) \\end{aligned}",
    "premises": [
      "候选解须具备合法编码与快速可行性修复或罚函数机制，并固定评估预算 M × G；轮盘赌选择要求所有个体 f(x_i) ≥ 0 且 sum_j f(x_j) > 0。",
      "属随机启发式搜索，无法证明全局最优，须多种子复验并与精确解或下界对照。"
    ],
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
        "scale": "单位为 [目标函数 f 单位 / 约束 g 单位]；λ 过小会让算法停在违规不可行解上，λ 过大则会扼杀穿越边界的探索路径"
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
      "scenario": "教学示例（与建模实验室同源）：6 件物品重量依次为 [2, 3, 4, 5, 6, 7]，价值依次为 [4, 5, 8, 9, 12, 13]，背包容量上限 12。用 6 位 0/1 串编码，每代保留 1 名最优精英，从前 4 名选亲代做单点交叉与逐位变异，超重时随机移除物品直至可行。",
      "slice": "采用精英保留（Elitism）保证历代最佳可行收益单调不降（不会因变异把已找到的好方案弄丢）；该小规模实例穷举 64 种组合核对，唯一最优组合为 [1, 0, 1, 0, 1, 0]（重 2+4+6=12，价值 4+8+12=24）。但若把变异率降为 0，种群很快全员雷同在次优解 22 附近停滞。",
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
    "judgmentGoal": "识别 TSP/VRP 的组合爆炸结构，用“构造启发式 + 2-opt 局部改进 + 数学下界核验”评估方案质量。",
    "origin": {
      "angle": "数学史与名称由来",
      "title": "从油罐车配送到组合优化“维数灾难”",
      "summary": "1959 年 Dantzig 与 Ramser 研究油罐车配送时提出 VRP，推广了 TSP。客户从 10 增至 30 时回路数按 (n−1)!/2 暴涨至 10³⁰ 量级，暴力穷举失效，遂演化出“小规模精确割平面 + 大规模构造与 2-opt 改进 + 下界检验”范式。",
      "source": "G. B. Dantzig & J. H. Ramser (1959), \"The Truck Dispatching Problem\", Management Science, 6(1), 80–91; S. Lin (1965), Bell System Technical Journal, 44(10), 2245–2269 (k-opt)."
    },
    "formula": "\\begin{aligned} \\min &\\sum_{k=1}^{K}\\sum_{i \\neq j} c_{ij} x_{ijk} \\\\ \\text{s.t.}\\;\\; &\\sum_{k}\\sum_{i} x_{ijk} = 1,\\;\\; \\sum_{j} d_j \\sum_{i} x_{ijk} \\le Q_k,\\;\\; \\text{消除子回路 (SECs)} \\end{aligned}",
    "premises": [
      "成本矩阵 c_ij 须对齐真实路网，单点需求不超单车上限（d_j ≤ Q_k）。",
      "整数规划须含子回路消除约束（SECs），并报告相对下界的间隙。"
    ],
    "symbols": [
      {
        "sym": "x_{ijk}",
        "latex": "x_{ijk} \\in \\{0, 1\\}",
        "meaning": "车辆 k 是否从 i 直驶 j 的 0-1 决策变量",
        "scale": "无量纲；每点恰服务一次且满足流守恒"
      },
      {
        "sym": "c_{ij}",
        "latex": "c_{ij}",
        "meaning": "i 到 j 的行驶距离、时间或费用",
        "scale": "带单位（km/分/元）；路网常不对称（c_ij ≠ c_ji）"
      },
      {
        "sym": "d_j, Q_k",
        "latex": "d_j,\\;Q_k",
        "meaning": "客户 j 需求与车辆 k 载重上限",
        "scale": "同量纲；d_j > Q_k 且禁拆单则不可行"
      }
    ],
    "boundaries": {
      "useWhen": [
        "配送排线、巡检、排产等需同时决定“分配与顺序”的组合决策。",
        "规模较大（n > 40）时先用最近邻/节约法构造初解，再用 2-opt 改进。"
      ],
      "avoidWhen": [
        "仅求两点最短路（用 Dijkstra），无须动用 VRP 启发式。",
        "建模漏写子回路消除约束（SECs），会产出不相连的孤立小圈。",
        "只跑一次贪心就交卷，既不做 2-opt 也不算下界。"
      ],
      "compareWith": [
        {
          "id": "shortest-path",
          "title": "最短路与网络流",
          "diff": "最短路多项式可解；VRP 需多车覆盖全点并满足容量/时间窗，属 NP-hard。"
        },
        {
          "id": "genetic-algorithm",
          "title": "遗传算法",
          "diff": "2-opt 等启发式利用几何与容量结构，在 VRP 上常比通用二进制遗传算法更快更稳。"
        }
      ]
    },
    "coreCase": {
      "title": "6 栋宿舍配送：贪心陷阱与 2-opt 解交叉",
      "scenario": "教学模拟：配送员从食堂覆盖 6 栋宿舍返回。最近邻贪心长途折返，总里程 4.6 km 且路线呈“X 形交叉”。",
      "slice": "在对称的欧氏/度量距离下（c_ij = c_ji 且满足三角不等式），消除回路两条边的交叉点后，反转中间段的 2-opt 由三角不等式保证必缩短，4.6 km → 3.8 km (2-opt)，省 17.4%；相对 MST 下界 3.4 km 间隙至多 11.8%。",
      "takeaway": "贪心只给起点，2-opt 局部改进与下界比对（Gap）才是方案可靠性的证据。"
    },
    "pitfalls": [
      {
        "title": "用直线距离替代真实路网",
        "detail": "单行道与跨河路网可达直线 1.5–2 倍，高峰路阻会让最短变超时。"
      },
      {
        "title": "无下界参照仅靠肉眼看路线",
        "detail": "可用 MST、总需求/单车容量上取整或 LP 松弛给出硬下界。"
      }
    ],
    "transferPractice": {
      "skippable": true,
      "scenario": "8 个驿站总需求 21 吨，单车限重 8 吨，启发式给出 4 辆车方案。",
      "question": "容量下界最少几辆车？若某站需求 9 吨且禁拆单会怎样？",
      "reasoningCollapsedByDefault": true,
      "reasoning": "最小车数下界 ceil(21/8) = 3 辆，4 车方案仍有压缩空间。单点 9 吨 > 8 吨且禁拆单则模型不可行，须拆单或换大车。",
      "failureCase": "漏做单点容量检查可能导致构造器死循环或漏单。"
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
    "formula": "\\begin{aligned} \\text{随机规划：}\\quad &\\min_{x} \\; c^\\top x + \\mathbb{E}_{\\xi}[Q(x, \\xi)] \\\\ \\text{稳健优化：}\\quad &\\min_{x} \\; c^\\top x \\quad \\text{s.t.}\\;\\; a_i^\\top x \\le b_i,\\;\\forall a_i \\in \\mathcal{U}_i(\\Gamma) \\end{aligned}",
    "premises": [
      "两阶段随机规划要求已知情景概率分布或充足代表性历史情景。",
      "稳健优化要求不确定集 U_i(Γ) 贴合实际波动，避免盒式极值过保守致无解。"
    ],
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
