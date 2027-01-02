/**
 * 大学建模方法库 · 深度知识卡片内容（第 8–11 章：评价、优化、机理与随机仿真）
 * 严格遵循《MMG 知识卡片板块全局设计总纲》三维自由区分原则与质量底线。
 * 注意：故意跳过 simulated-annealing（由并行分支维护）。
 */

export const RICH_CARDS_OPT_SIM = {
  "ahp": {
    "id": "ahp",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "把“说不清几分重要”拆成两两比较",
      "body": "1970 年代，美国运筹学家 Thomas L. Saaty 在美国军控与裁军署及宾夕法尼亚大学沃顿商学院参与复杂政策与资源分配问题时发现：决策者很难一次性给七八个定性指标打准百分比权重，却比较容易判断“甲比乙明显更重要”。他在 1977 年《Journal of Mathematical Psychology》论文与 1980 年专著中提出层次分析法（Analytic Hierarchy Process，AHP），将目标拆成“目标—准则—方案”层级，用 1–9 标度记录成对比较矩阵，并引入一致性比率 CR 检验专家判断是否自相矛盾。",
      "source": "Thomas L. Saaty (1977), \"A Scaling Method for Priorities in Hierarchical Structures\", Journal of Mathematical Psychology; Saaty (1980), The Analytic Hierarchy Process, McGraw-Hill."
    },
    "formula": {
      "expr": "A w = \\lambda_{\\max} w,\\quad CI = \\frac{\\lambda_{\\max} - n}{n - 1},\\quad CR = \\frac{CI}{RI(n)} < 0.10",
      "symbols": [
        {
          "sym": "A = (a_{ij})_{n\\times n}",
          "meaning": "正互反成对比较矩阵，满足 a_ij > 0、a_ji = 1/a_ij、a_ii = 1",
          "scale": "Saaty 1–9 标度（1 同等重要，3 略重要，5 明显重要，7 强烈重要，9 极端重要；无量纲比值）"
        },
        {
          "sym": "w, \\lambda_{\\max}",
          "meaning": "矩阵 A 的最大特征值及对应的归一化正特征向量（即各指标权重）",
          "scale": "sum(w_i) = 1，w_i > 0；对完全一致矩阵有 λ_max = n"
        },
        {
          "sym": "CI, RI(n), CR",
          "meaning": "一致性指标、同阶随机矩阵平均一致性指标（如 n=3 时 RI≈0.58，n=4 时 RI≈0.90）与一致性比率",
          "scale": "无量纲；工程与竞赛惯例要求 CR < 0.10，否则需返工修改成对判断"
        }
      ],
      "conditions": "成立前提：判断矩阵 A 为正互反矩阵（a_ij > 0, a_ji = 1/a_ij, a_ii = 1），同层比较维度建议不超过 7±2 项；n ≥ 3 时须通过一致性检验 CR < 0.10（n = 1, 2 时 RI = 0 恒一致），且增删方案须核查秩反转。"
    },
    "boundaries": {
      "useWhen": [
        "评价准则包含定性维度（如美观、安全性、政策导向），缺少历史客观标签或样本量极少，必须借助专家或决策者偏好定权",
        "指标之间天然具有“总目标 → 一级准则 → 二级指标”的树状分层结构，且每层同级元素不超过 7–9 个",
        "需要对外公开“权重是怎么商量出来的”并给出逻辑自洽证据（CR 检验）"
      ],
      "avoidWhen": [
        "同一层级指标数量过多（如超过 10 个），成对比较次数 n(n−1)/2 剧增，打分者容易疲劳且难以通过 CR < 0.10",
        "已有充足的客观观测数据或明确的货币/物理换算关系（例如全部成本都能直接折算成元），强行主观打分会引入人为偏差",
        "底层准则之间存在强烈相互依赖或反馈环路（此时需转向网络分析法 ANP 或系统动力学，而非树状 AHP）"
      ],
      "compareWith": [
        {
          "targetId": "entropy-weight",
          "targetName": "熵权法",
          "diff": "AHP 反映决策者主观重视程度；熵权法仅按样本数据离散度客观赋权，常在综合评价中做主客观组合赋权并做灵敏度检验。"
        },
        {
          "targetId": "topsis",
          "targetName": "TOPSIS 优劣解距离法",
          "diff": "AHP 核心产出是“权重”（也可一路算到方案排序）；TOPSIS 本身不产权重，拿到权重后用与正负理想解的几何距离排序。"
        },
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "加权和直接假设权重已知；AHP 解决的是“权重本身从哪来且逻辑是否自洽”的前置环节。"
        }
      ]
    },
    "coreCase": {
      "title": "校园自习室改造方案的三准则定权与一致性返工",
      "setup": "某高校在“安静度、插座密度、通风采光”三项准则上给自习室改造定权。初版矩阵填成：安静度比插座略重要（3）、插座比通风略重要（3），但安静度比通风只填了 2，导致传递性冲突（3×3=9 与 2 差距过大）。算出 λ_max ≈ 3.257，CI ≈ 0.128，CR ≈ 0.221 ≥ 0.10，一致性不通过。",
      "takeaway": "CR < 0.10 不是“证明专家是对的”，只是检验偏好没有前后打架。把“安静度 vs 通风”复核修正为 5 后，λ_max ≈ 3.039、CR ≈ 0.033 < 0.10，权重落定为 [0.637, 0.258, 0.105]；严谨报告还应附上不同评审群体的权重分歧与灵敏度区间。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把“CR < 0.10”当成客观真理：一群有系统偏见的打分者同样可以构造出 CR = 0 的完全一致矩阵。",
      "单层塞入十几个指标硬凑矩阵，为了过检验反复机械调数，违背“先分层再比较”的初衷。",
      "增删候选方案时忽略秩反转（Rank Reversal）现象，未对排序稳定性做说明。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）若 3 位评审专家各自提交的判断矩阵都满足 CR < 0.05，但专家甲最看重安静度（0.70）、专家乙最看重通风（0.70），直接把两人的权重取算术平均就能证明“群体偏好一致”吗？",
      "reasoning": "不能。CR < 0.10 只检验单张矩阵内部的传递自洽，完全不检验群体共识。把严重分歧的权重直接平均会掩盖立场冲突，导致折中方案两头不讨好；正确做法是先核查群组一致性（几何平均聚合）并报告分歧区间与灵敏度。"
    }
  },
  "topsis": {
    "id": "topsis",
    "depth": "medium",
    "entryAngle": "counterexample",
    "origin": {
      "title": "距“理想解”近，就一定离“最差解”远吗？",
      "body": "在多属性决策中，如果只衡量各方案到“每项指标都取最好值的虚拟理想点”的距离，两个到理想点等距的方案可能一个靠近最差解、另一个远离最差解。1981 年，Ching-Lai Hwang 与 Kwangsun Yoon 在 Springer 出版的《Multiple Attribute Decision Making》专著中系统提出 TOPSIS（Technique for Order Preference by Similarity to Ideal Solution）：同时构造正理想解 A+ 与负理想解 A−，要求选出的方案既尽量贴近 A+、又尽量远离 A−。",
      "source": "Ching-Lai Hwang & Kwangsun Yoon (1981), Multiple Attribute Decision Making: Methods and Applications, Lecture Notes in Economics and Mathematical Systems Vol. 186, Springer-Verlag."
    },
    "formula": {
      "expr": "\\begin{aligned}\nD_i^+ &= \\sqrt{\\sum_{j=1}^m w_j (z_{ij} - z_j^+)^2},\\quad D_i^- = \\sqrt{\\sum_{j=1}^m w_j (z_{ij} - z_j^-)^2} \\\\\nC_i &= \\frac{D_i^-}{D_i^+ + D_i^-}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "z_{ij}",
          "meaning": "第 i 方案在第 j 项正向化指标上的归一化值",
          "scale": "向量归一化或极差归一化至 [0,1]，须声明口径"
        },
        {
          "sym": "z_j^+, z_j^-",
          "meaning": "正向化后的正/负理想解（列最大与最小值）",
          "scale": "无量纲；常数列时 z_j+ = z_j−"
        },
        {
          "sym": "w_j, C_i",
          "meaning": "指标权重与相对贴近度",
          "scale": "w_j ≥ 0、sum(w_j) = 1；C_i 要求分母 D_i⁺ + D_i⁻ > 0，此时 C_i ∈ [0,1]，越大越优"
        }
      ],
      "conditions": "成立前提：指标须先同向化（极小型如成本用 max−x 或 1/x 正向化、区间型按理想区间转换）并规范化，w_j ≥ 0 且 sum(w_j) = 1，并要求 D_i⁺ + D_i⁻ > 0（若所有方案完全相同，分母为 0，C_i 未定义）；默认理想解取自当前集合极值，仅作集合内相对排序，跨批次须改用外生固定标杆以防逆序。"
    },
    "boundaries": {
      "useWhen": [
        "多维定量指标且已获权重（如 AHP、熵权法或业务规则）",
        "需在贴近标杆与规避短板间折中排序，兼顾正负理想解距离",
        "含极大型、极小型与区间型指标（先正向化再统一算距）"
      ],
      "avoidWhen": [
        "存在一票否决硬门槛（连续距离会允许高分补偿致命短板）",
        "候选池频繁增删且要求绝对分不变（极值移动会引发逆序 Rank Reversal）",
        "指标高度共线却直接用欧氏距离等权计入（重复计分）"
      ],
      "compareWith": [
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "加权和为线性累加；TOPSIS 为正负理想解距离比值，对短板更敏感。"
        },
        {
          "targetId": "ahp",
          "targetName": "层次分析法 AHP",
          "diff": "AHP 负责定权；TOPSIS 给定权重后排序，常串联为 AHP-TOPSIS。"
        },
        {
          "targetId": "sensitivity",
          "targetName": "灵敏度分析",
          "diff": "排名依赖归一化与权重，输出后应检验权重波动下的翻转临界。"
        }
      ]
    },
    "coreCase": {
      "title": "新增极差方案后，原前两名排名为何发生逆序？",
      "setup": "（教学示例，向量归一化、等权 w=[0.5, 0.5]）两款电池的正向化得分为甲(10, 2)（成本优势）与乙(3, 7)（寿命优势）：仅比甲、乙时 C_甲=0.494 < C_乙=0.506（乙居首）；加入极差丙(1, 1)后分母与 A− 被拉偏，重算得 C_甲=0.561 > C_乙=0.557 > C_丙=0，甲反超乙。",
      "takeaway": "TOPSIS 默认相对当前集合极值打分，增删方案可能逆序；跨批次比较须改用固定外生标杆 A+/A− 并先做硬门槛初筛。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "忘记将极小型/成本型或区间型指标正向化，直接按列取 max 当正理想解。",
      "各方案取值几乎一致时 D_i+ + D_i− 趋近 0，贴近度数值不稳定。",
      "未排查强相关重复指标，直接套欧氏距离造成重复计分。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）若把“成本（元/kWh，越低越好）”忘记正向化，直接与“循环寿命”一起按 z_j^+ = max_i z_{ij} 计算，排序会怎样？",
      "reasoning": "排序会严重失真甚至完全颠倒：未正向化时，“成本最高”会被当成正理想解 A+、“最便宜”反成负理想解 A−，把昂贵错算作优势。"
    }
  },
  "entropy-weight": {
    "id": "entropy-weight",
    "depth": "medium",
    "entryAngle": "counterexample",
    "origin": {
      "title": "从香农通信熵到“离散度越大，权重越高”",
      "body": "1948 年，Claude E. Shannon 在《Bell System Technical Journal》发表《A Mathematical Theory of Communication》，用信息熵 H = −∑ p_i ln p_i 度量随机信源的不确定性。后来综合评价领域借用这一形式提出熵权法：把某个指标在 n 个评价对象上的归一化占比视作概率分布——如果所有对象在该指标上得分几乎一样，熵值接近上限 1，说明该指标几乎提供不了区分信息，权重应接近 0；反之，对象间差距越大、熵值越小，权重越高。",
      "source": "Claude E. Shannon (1948), \"A Mathematical Theory of Communication\", Bell System Technical Journal, Vol. 27, pp. 379–423 & 623–656."
    },
    "formula": {
      "expr": "p_{ij} = \\frac{y_{ij}}{\\sum_{i=1}^n y_{ij}},\\quad e_j = -\\frac{1}{\\ln n}\\sum_{i=1}^n p_{ij}\\ln p_{ij},\\quad w_j = \\frac{1 - e_j}{\\sum_{k=1}^m (1 - e_k)}",
      "symbols": [
        {
          "sym": "y_{ij}",
          "meaning": "正向化及零/负值非负平移后的数值",
          "scale": "须 y_ij ≥ 0 且列和 > 0；零值约定 0·ln 0 = 0 或微正平移"
        },
        {
          "sym": "e_j",
          "meaning": "第 j 项指标的归一化信息熵",
          "scale": "e_j ∈ [0,1]；要求样本数 n ≥ 2"
        },
        {
          "sym": "d_j = 1 - e_j, w_j",
          "meaning": "差异系数与客观离散度权重",
          "scale": "w_j ∈ [0,1]、sum(w_j) = 1；≠ 业务重要度"
        }
      ],
      "conditions": "成立前提：n ≥ 2，指标经正向化与零/负值平移后非负且列和 > 0（约定 0·ln 0 = 0）；熵权仅刻画统计离散度而不等于业务重要度，平移常数与常数列（e_j = 1 → w_j = 0）均须核查。"
    },
    "boundaries": {
      "useWhen": [
        "样本充足（通常 n ≥ 10）且为同口径定量数据，需客观赋权",
        "识别当前样本中最能拉开差距的指标，常组为熵权-TOPSIS",
        "作为客观基准权重，与 AHP 等主观权重对照"
      ],
      "avoidWhen": [
        "样本过少（如 3–4 个），单个离群点即可拉偏熵值夺走权重",
        "核心底线指标在样本中都很高且差异小（如 98.5%–99.2%），会被误赋近零权重",
        "含高度相关重复列或噪声列（无法去重，会重复赋权）"
      ],
      "compareWith": [
        {
          "targetId": "ahp",
          "targetName": "层次分析法 AHP",
          "diff": "熵权看数据离散度，AHP 看主观重要度；底线指标须结合主观约束。"
        },
        {
          "targetId": "pca",
          "targetName": "主成分分析 PCA",
          "diff": "PCA 通过协方差正交去共线性；熵权逐列独立计算。"
        },
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "熵权法只产权重 w，须接入加权和或 TOPSIS 才能排序。"
        }
      ]
    },
    "coreCase": {
      "title": "为何“设备合格率”权重不足 0.01%，而“外观评分”占去 99.99%？",
      "setup": "（教学示例）12 家入围供应商中，设备合格率均匀分布在 98.5%–99.2%，外观评分分布在 40–95。按原值比例归一化后，合格率熵值 e ≈ 0.999999（1−e ≈ 9.9×10⁻⁷），外观评分 e ≈ 0.9866（1−e ≈ 0.0134），双指标熵权结果为合格率 0.007%、外观 99.993%；若改用极差归一化则抹平原始量级差异并受平移常数影响。",
      "takeaway": "离散度权重 ≠ 业务重要度。使用前须做异常值与平移灵敏度检查，并说明是否采用主客观组合赋权。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "极差归一化含 0 或数据含负值时，平移常数（如 +1e−6 与 +1）会剧烈撬动 p_ij ln p_ij 与权重。",
      "将离群值造出的低熵误读为“信息量高”，未先做异常值诊断。",
      "极小样本（仅 3 个方案）也宣称熵权结果“完全客观”。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）12 家供应商的“安全合规达标率”全部都是 100%（完全无差异），送入熵权法后 e_j 与 w_j 会怎样？",
      "reasoning": "每家占比均为 p_ij = 1/12，e_j = 1、1 − e_j = 0，该关键指标被赋 0 权重（若所有指标都无差异则分母为 0 未定义）。这表明熵权法只度量离散度，不能替代业务底线。"
    }
  },
  "integer-programming": {
    "id": "integer-programming",
    "depth": "deep",
    "entryAngle": "counterexample",
    "origin": {
      "title": "为什么四舍五入连可行解都保不住？",
      "body": "1950 年代单纯形法已能高效求解大型连续线性规划，但工厂排班、选址开仓、车辆指派里大量变量只能取整数或 0–1 开关。直接求连续松弛解再四舍五入，往往既违反约束又远离真实整数最优解。1958 年 Ralph E. Gomory 提出割平面法（Cutting Planes），1960 年 A. H. Land 与 A. G. Doig 在《Econometrica》发表分支定界法（Branch and Bound），二者融合而成的分支切割框架（Branch-and-Cut）至今仍是现代混合整数规划（MILP）求解器的核心引擎。",
      "source": "A. H. Land & A. G. Doig (1960), \"An Automatic Method of Solving Discrete Programming Problems\", Econometrica, Vol. 28, No. 3, pp. 497–520; Ralph E. Gomory (1958), Bulletin of the AMS."
    },
    "formula": {
      "expr": "\\begin{aligned}\n\\min\\; c^\\top x + d^\\top y \\quad \\text{s.t.}\\quad & Ax + By \\le b,\\; x \\in \\mathbb{R}_+^p,\\; y \\in \\mathbb{Z}_+^q \\\\\n\\text{Gap} &= \\frac{|UB - LB|}{|UB| + \\varepsilon}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "x, y",
          "meaning": "连续决策变量（如运量、时长）与整数/0–1 决策变量（如建站开关、班次数）",
          "scale": "必须逐一写明物理单位与整数域；0–1 变量无量纲"
        },
        {
          "sym": "LB, UB",
          "meaning": "当前全局最优下界（来自 LP 松弛与割平面）与当前最优整数可行解上界（Incumbent，以最小化为例）",
          "scale": "与目标函数同单位（如元、小时）"
        },
        {
          "sym": "\\text{Gap}",
          "meaning": "相对最优性间隙（MIP Gap），衡量当前整数可行解距理论最优至多差多少比例",
          "scale": "无量纲百分比；Gap = 0% 代表已证明全局最优，限时求解时必须报告 Gap 而非直接宣称最优"
        }
      ],
      "conditions": "成立前提：目标函数与所有约束对决策变量均为线性函数（MILP），连续变量 x ≥ 0、整数变量 y ∈ Z_+；求解终止须同时报告最优性间隙 Gap 与可行域非空性（若约束冲突则模型不可行，无最优解）。"
    },
    "boundaries": {
      "useWhen": [
        "问题含不可分割的数量（人数、设备台数）或逻辑开关（选址是否建设、批次是否启停、互斥约束）",
        "目标与约束均为线性（或可经大 M 法/分段线性化转为线性），且需要可验证的最优性边界（LB/UB/Gap）",
        "变量规模在现代求解器（HiGHS、CBC、SCIP、Gurobi）可接受范围内（常见数千至数万整数变量视结构紧度而定）"
      ],
      "avoidWhen": [
        "变量天然连续或规模极大且舍入误差可忽略（例如生产 10,000 吨原料，10,000.3 吨与 10,000 吨差 0.003%），直接用连续 LP 速度高几个数量级",
        "约束包含难以线性化的强非凸项或黑盒仿真目标，MILP 无法直接表达",
        "在极短在线响应时间内求解超大规模 NP 难组合调度且不要求证明最优界，需结合启发式或分解算法"
      ],
      "compareWith": [
        {
          "targetId": "linear-programming",
          "targetName": "线性规划",
          "diff": "LP 可在多项式时间求解且最优解必在顶点；MILP 去掉整数条件即得 LP 松弛，用 LP 松弛提供分支定界的全局下界。"
        },
        {
          "targetId": "dynamic-programming",
          "targetName": "贪心与动态规划 DP",
          "diff": "DP 依靠显式阶段与低维状态转移精确求解；当约束多维交织、状态空间爆炸时，MILP 用线性约束 + 分支切割更易建模。"
        },
        {
          "targetId": "routing",
          "targetName": "调度、车辆路径与启发式搜索",
          "diff": "小中规模调度与路径问题可用 MILP 求精确解并给下界；超大规模 VRP 常以启发式快速出可行解，再与 MILP 下界对标。"
        }
      ]
    },
    "coreCase": {
      "title": "连续解 (8/3, 8/3) 四舍五入反而违约，分支定界如何锁死 (3, 2)？",
      "setup": "生产甲、乙两产品件数 x, y ∈ Z_+，受两条资源约束 2x + y ≤ 8 与 x + 2y ≤ 8，最大化收益 3x + 2y。连续 LP 最优解为 (8/3, 8/3) ≈ (2.67, 2.67)，目标上界 40/3 ≈ 13.33。若直接四舍五入成 (3, 3)，代入 2(3)+3 = 9 > 8 立刻违约！按 x ≤ 2 与 x ≥ 3 分支：左支最优 (2, 3) 得 12，右支最优 (3, 2) 得 13；因 13 已是 ≤ 13.33 的最大整数，无需继续展开即可证明全局最优。",
      "takeaway": "整数规划的价值不仅在于找到可行整数解，更在于用松弛上/下界（Gap）证明“不可能再有更好的解”。模型紧度（如收紧大 M 常数）往往比换硬件更决定求解速度。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "逻辑约束里随手写 M = 10^9，导致 LP 松弛极度松散、分支树爆炸，还会引发求解器数值容差误判。",
      "设了 60 秒超时后直接把返回解写成“全局最优解”，却不报告 MIP Gap 和当前下界。",
      "未利用全幺模矩阵（如运输问题、网络流）天然输出整数解的性质，白白声明大量整数变量拖慢求解。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "infeasible",
      "prompt": "（选做·可跳过）在甲、乙两产品生产模型（2x + y ≤ 8, x + 2y ≤ 8, x, y ∈ Z_+）中，若临时新增一条硬性订单要求 x + y ≥ 6，连续松弛与整数规划各自会得到什么结果？",
      "reasoning": "两条资源约束相加得 3(x + y) ≤ 16，即 x + y ≤ 5.333；因此新增 x + y ≥ 6 后，连连续松弛可行域都为空集，模型不可行（infeasible），不存在任何满足全部约束的生产方案，必须先放宽资源上限或协商拆单。"
    }
  },
  "convex": {
    "id": "convex",
    "depth": "deep",
    "entryAngle": "problem",
    "origin": {
      "title": "从“找驻点”到“凸性才是真正的分水岭”",
      "body": "微积分课教我们令梯度为零找极值，但一旦出现不等式约束（资源有上限、用量非负），最优点往往卡在边界上，梯度并不为零。1939 年 William Karush 在硕士论文中给出不等式约束的一阶必要条件，1951 年 Harold W. Kuhn 与 Albert W. Tucker 在第二届伯克利数理统计与概率研讨会上独立重现并系统化，形成著名的 KKT 条件。更重要的是，20 世纪下半叶优化界逐渐达成共识：决定一个优化问题“好不好解”的分水岭不是线性与非线性，而是凸与非凸——在凸问题里，任何局部最优就是全局最优。",
      "source": "William Karush (1939), Master’s thesis, University of Chicago; H. W. Kuhn & A. W. Tucker (1951), \"Nonlinear Programming\", Proceedings of the Second Berkeley Symposium on Mathematical Statistics and Probability."
    },
    "formula": {
      "expr": "\\begin{aligned}\n&\\min_{x \\in \\mathbb{R}^n}\\; f(x) \\quad \\text{s.t.}\\quad g_i(x) \\le 0,\\; h_j(x) = 0 \\\\\n&\\nabla f(x^*) + \\sum_i \\lambda_i \\nabla g_i(x^*) + \\sum_j \\nu_j \\nabla h_j(x^*) = 0 \\\\\n&\\lambda_i \\ge 0,\\quad \\lambda_i g_i(x^*) = 0\n\\end{aligned}",
      "symbols": [
        {
          "sym": "f(x), g_i(x), h_j(x)",
          "meaning": "目标函数、不等式约束函数与等式约束函数；凸问题要求 f 与 g_i 均为凸函数，h_j 为仿射函数",
          "scale": "各变量若量级相差悬殊（如 10^-3 与 10^6），须先做变量无量纲缩放以改善 Hessian 条件数"
        },
        {
          "sym": "\\lambda_i \\ge 0, \\nu_j",
          "meaning": "KKT 拉格朗日乘子（影子价格），衡量对应约束放松 1 单位时最优目标的边际改善率",
          "scale": "单位为「目标单位 / 对应约束单位」"
        },
        {
          "sym": "\\lambda_i g_i(x^*) = 0",
          "meaning": "互补松弛条件：约束未紧绷（g_i < 0）时其乘子必为 0；乘子严格大于 0 时该约束必取等号",
          "scale": "凸问题且满足 Slater 条件时，KKT 为全局最优充分必要条件"
        }
      ],
      "conditions": "成立前提：可行域须为凸集（不等式约束 g_i 为凸函数、等式约束 h_j 为仿射函数），目标 f 为凸函数（二次可微时等价于海森矩阵半正定 ∇²f(x) ≽ 0）；在 Slater 等约束规范下，KKT 才成为全局最优充分必要条件。"
    },
    "boundaries": {
      "useWhen": [
        "目标或约束含平滑曲线关系（如二次成本、对数效用、功率损耗、方差风险最小化），连续变量可微",
        "需要先判断问题是否凸（检查二阶导/Hessian 半正定、或用凸函数保凸运算规则组合），从而确定能否直接用内点法、SQP 或梯度类方法求全局最优",
        "需要借助对偶乘子 λ_i 解释资源瓶颈的边际价值（灵敏度与定价）"
      ],
      "avoidWhen": [
        "目标与约束全是线性的——直接用线性规划更稳更快，不必杀鸡用牛刀",
        "目标函数高度非凸、不连续、不可微或含大量离散开关变量，单点梯度法极易陷在初始点附近的局部谷底",
        "未做可行域检查与数值缩放就直接调用黑盒求解器，梯度步长可能震荡发散"
      ],
      "compareWith": [
        {
          "targetId": "linear-programming",
          "targetName": "线性规划",
          "diff": "LP 是凸优化的特例（目标与约束皆仿射）；一般凸优化的最优解可以落在光滑边界曲线甚至可行域内部，不必在顶点。"
        },
        {
          "targetId": "genetic-algorithm",
          "targetName": "遗传算法",
          "diff": "凸且可微问题用梯度/内点法能秒级求到高精度全局解；只有面对黑盒、强非凸或复杂编码空间时才轮到遗传算法等元启发式。"
        },
        {
          "targetId": "roots",
          "targetName": "方程求根与线性方程组",
          "diff": "无约束光滑极值可通过求解 ∇f(x)=0 化为求根，但仅凭驻点无法区分极小、极大与鞍点，有不等式约束时更须靠 KKT 与凸性。"
        }
      ]
    },
    "coreCase": {
      "title": "同一约束下，凸目标“一锤定音”与非凸目标“多起点落入不同谷底”",
      "setup": "（教学数值模拟）在总预算 x_1 + x_2 ≤ 10、x_1, x_2 ≥ 0 下分配两项投放预算。若总损耗为凸函数 f(x) = (x_1 − 4)^2 + 2(x_2 − 3)^2（Hessian 为对角阵 diag(2, 4)，特征值恒正），从任意初值出发，内点法都收敛到唯一全局最优 (4, 3) 且预算约束未紧绷（λ = 0）；若因阶梯折扣出现非凸项 −3 cos(2x_1) + 5，从 (1, 1) 与 (7, 1) 出发的局部梯度法会分别落入 (3.27, 3)（目标值约 2.63）与 (5.93, 3)（目标值约 6.44）两个不同局部谷底。",
      "takeaway": "动手调求解器前先花两分钟判别凸性：确认为凸问题，即可安心追求全局最优解（若目标函数进一步严格凸，则全局最优解唯一）；若为非凸问题，必须采用多初值重启、变量缩放与约束残差核验，并如实报告为“当前最优可行解”。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "把非凸求解器返回的“收敛成功（status = 0）”误读为“全局最优”，其实只是满足了局部一阶驻点容差。",
      "忽略变量量级差（例如一个变量是毫米、另一个是亿元），导致梯度方向严重扭曲、步长失效。",
      "只看目标值下降却不回代核对最大约束违约量（primal residual）。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）对非凸目标 f(x) = (x_1 − 4)^2 + 2(x_2 − 3)^2 − 3 cos(2x_1) + 5 找到一个满足一阶 KKT 条件的点 x* 后，能否据此断定 x* 是全局最优解？",
      "reasoning": "不能。对非凸问题，KKT 条件仅是一阶必要条件而非全局充分条件，满足 KKT 的点可能是局部极小值、鞍点甚至局部极大值；必须做多初值重启并核查二阶条件与目标值对比，不能宣称全局最优。"
    }
  },
  "shortest-path": {
    "id": "shortest-path",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "咖啡馆二十分钟构思出的 3 页经典论文",
      "body": "1956 年，荷兰学者 Edsger W. Dijkstra 在咖啡馆构想出城市间最短路算法，并于 1959 年发表在仅 3 页的经典论文中。同期 Ford 与 Fulkerson（1956）建立最大流—最小割定理，共同奠定了网络优化“路—流—费”三大支柱。",
      "source": "E. W. Dijkstra (1959), Numerische Mathematik; L. R. Ford & D. R. Fulkerson (1956), Canadian Journal of Mathematics."
    },
    "formula": {
      "expr": "\\begin{aligned} \\text{最短路：} &\\; d(v) = \\min_{(u,v)\\in E}\\{d(u)+c_{uv}\\} \\\\ \\text{流守恒：} &\\; \\sum_{v} f_{uv} - \\sum_{v} f_{vu} = b_u,\\quad 0 \\le f_{uv} \\le u_{uv} \\end{aligned}",
      "symbols": [
        {
          "sym": "c_{uv}",
          "meaning": "有向边 (u, v) 的单位距离、时间或单位运费",
          "scale": "Dijkstra 严格要求 c_uv ≥ 0；含负权边须改用 Bellman–Ford 或 SPFA，且不能有负权环"
        },
        {
          "sym": "f_{uv}, u_{uv}",
          "meaning": "边 (u, v) 上的实际流量与容量上限",
          "scale": "同流量单位（如辆/小时、吨/天、Gbps）"
        },
        {
          "sym": "b_u",
          "meaning": "节点 u 的净供给量（源点 b_u > 0，汇点 b_u < 0，中转点 b_u = 0）",
          "scale": "全网须满足总供需平衡 sum_u b_u = 0"
        }
      ],
      "conditions": "成立前提：Dijkstra 算法严格要求所有边权非负（c_uv ≥ 0，含负权边将失效，须改用 Bellman–Ford）；最大流与最小费用流要求有向边容量 u_uv ≥ 0 且除源汇外所有节点满足流量守恒。"
    },
    "boundaries": {
      "useWhen": [
        "最短路：寻找单条从起点到终点的最小时间/距离/费用路径，且边权与路径上流量无关",
        "最大流：评估管网、通信或疏散通道从源到汇的最大吞吐能力，并借助最小割定位全网瓶颈边",
        "最小费用流：同时满足多源多汇供需守恒与边容量上限，追求全网总运费最低（天然具有整数解性质）"
      ],
      "avoidWhen": [
        "图中存在负权边却盲目套用 Dijkstra——已标记“确定”的节点后续可能被负边刷新，结果直接错误",
        "问题是“一辆车依次访问 20 个客户再回仓库”（TSP/VRP）或带时间窗车辆路径——这属于 NP 难组合巡回，不是简单最短路",
        "边的通行时间随自身流量非线性拥堵上升（如交通配流 BPR 函数），需升级为凸网络流或交通均衡模型"
      ],
      "compareWith": [
        {
          "targetId": "routing",
          "targetName": "调度、车辆路径与启发式搜索",
          "diff": "最短路只关心“点到点怎么走最快”（多项式时间）；路径规划 VRP/TSP 要求“多点按序覆盖且配车”，需用 MILP 或启发式。"
        },
        {
          "targetId": "linear-programming",
          "targetName": "线性规划",
          "diff": "最大流与最小费用流本质都是特殊结构的线性规划，其约束矩阵全幺模，容量为整数时自动产出整数流且专用图算法更快。"
        },
        {
          "targetId": "dynamic-programming",
          "targetName": "贪心与动态规划 DP",
          "diff": "Dijkstra 是基于非负权的贪心扩展；DAG 上的最短路和 Bellman–Ford 则是典型的动态规划松弛。"
        }
      ]
    },
    "coreCase": {
      "title": "5 节点有向路网含负权边反例：Dijkstra 为何错报 6 而真实最优是 4？",
      "setup": "实验室同源 5 节点路网含负权边 B→A(−3)。Dijkstra 先将 A（距离 4）永久锁死，错报 S→A→T = 6；Bellman-Ford 全边松弛发现经负边反超的路径 S→B→A→T = 4，比 Dijkstra 少 2。逐步松弛、负权环与不可达边界可在配套实验室直接演示。",
      "takeaway": "只要存在负权边，Dijkstra“出队即锁死”前提即破，须改用 Bellman-Ford 并检测负权环；网络建模还需区分最短路、最大流与最小费用流。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "用最小费用流求解时忘记检查总供给是否等于总需求，导致无可行解却误以为代码写错。",
      "在无向图做最大流或最短路时，忘记拆成双向有向边或混淆双向共享容量与各自独立容量。",
      "用单条最短路结果直接做多点巡检路线，忽略了节点必须全覆盖的约束。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）某配送网络中，走某条高速通道可获政府补贴，建模时把该边费用记为负权 −5 元，直接跑标准 Dijkstra 算法求最低费用路径会发生什么？",
      "reasoning": "Dijkstra 算法会失效（给出错误路径）。Dijkstra 的贪心前提是“已弹出最小距离节点不可能再被更远节点通过非负边缩短”；一旦出现负权边，后续路径可能把已锁定的节点费用拉低，必须改用 Bellman–Ford（并检测负权环）。"
    }
  },
  "dynamic-programming": {
    "id": "dynamic-programming",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "一个为了躲过“讨厌数学的国防部长”而起的名字",
      "body": "1950 年秋季，数学家 Richard Bellman 在兰德公司（RAND）研究多阶段决策过程。他在 1984 年自传《Eye of the Hurricane》中回忆：当时美国国防部长 Charles Wilson 对“research”和“mathematical”字眼极为反感，Bellman 为了让资助方听起来无可挑剔，特意挑选了充满行动感的 “dynamic”（动态的、多阶段的）和运筹领域常用的 “programming”（规划排程），合称 Dynamic Programming，并在 1957 年专著《Dynamic Programming》中正式提出最优化原理（Principle of Optimality）。",
      "source": "Richard Bellman (1957), Dynamic Programming, Princeton University Press; Richard Bellman (1984), Eye of the Hurricane: An Autobiography, World Scientific, p. 159."
    },
    "formula": {
      "expr": "V_t(s) = \\min_{a \\in \\mathcal{A}(s)} \\Bigl\\{ c_t(s, a) + V_{t+1}\\bigl(f_t(s, a)\\bigr) \\Bigr\\},\\qquad V_{T+1}(s) = g(s)",
      "symbols": [
        {
          "sym": "t, s",
          "meaning": "阶段编号（如第 t 期、前 t 件物品）与状态变量（概括过去决策对未来产生影响的充分信息）",
          "scale": "状态 s 必须满足无后效性：给定当前 s，后续最优决策与如何到达 s 无关"
        },
        {
          "sym": "a \\in \\mathcal{A}(s), c_t(s, a)",
          "meaning": "在状态 s 下的可行决策动作及当期即时成本/收益",
          "scale": "与总目标函数同单位（如元、分钟）"
        },
        {
          "sym": "V_t(s)",
          "meaning": "值函数（从阶段 t 的状态 s 出发到终点的最优累计代价），逆推或顺推填表复用子问题",
          "scale": "状态总数为各维离散网格之积，易受“维数灾难”制约"
        }
      ],
      "conditions": "成立前提：问题必须同时具备“最优子结构”与“无后效性”（未来决策仅依赖当前状态 s 而与到达路径无关）；若状态维度过高引发维数灾难，须改用近似动态规划或启发式方法。"
    },
    "boundaries": {
      "useWhen": [
        "问题可自然拆成若干先后阶段，且存在大量重复子问题与最优子结构（如背包、库存补货、设备更新、路径分段调度）",
        "状态维度较低（通常 1–3 维离散状态），状态转移表可以在内存与时间预算内完整算完",
        "贪心策略存在反例（眼前最省会破坏后续选择空间），必须保留各状态下的历史最优值以待全局结算"
      ],
      "avoidWhen": [
        "状态维度过高（如同时追踪 15 种商品的连续库存），网格点数呈指数爆炸（维数灾难），需改用 MILP、近似动态规划或启发式",
        "子问题之间没有重叠，或当前决策的成本依赖整个历史路径而无法压缩进有限状态（不满足无后效性）",
        "已能严格证明贪心选择性质（如区间最大不相交调度、最小生成树 Kruskal/Prim），直接贪心更简洁且复杂度更低"
      ],
      "compareWith": [
        {
          "targetId": "integer-programming",
          "targetName": "整数与混合整数规划 MILP",
          "diff": "DP 适合阶段清晰、状态低维且可含非线性阶段成本的问题；MILP 适合高维线性耦合约束，无需手工设计低维状态压缩。"
        },
        {
          "targetId": "shortest-path",
          "targetName": "最短路、最大流与最小费用流",
          "diff": "确定性有限状态 DP 的状态转移图本质就是有向无环图（DAG）上的最短路问题。"
        },
        {
          "targetId": "markov-chain",
          "targetName": "马尔可夫链",
          "diff": "当状态转移从确定函数 f(s,a) 变成概率分布 P(s′|s,a)，动态规划就自然升级为马尔可夫决策过程（MDP）。"
        }
      ]
    },
    "coreCase": {
      "title": "0–1 背包容量 W = 6 反例：为何按性价比贪心只得 7，而 DP 拿到 10？",
      "setup": "在实验室同源的 0–1 背包预算配置中，总容量 W = 6，有 3 个不可拆分的候选项目：项目 A（重量 4、价值 7，性价比 1.75）、项目 B（重量 3、价值 5，性价比 1.67）、项目 C（重量 3、价值 5，性价比 1.67）。贪心策略按性价比先选项目 A，剩余容量仅 2，装不下 B 或 C，总收益停在 7；而动态规划按状态转移 dp[i][w] = max(dp[i−1][w], dp[i−1][w−w_i] + v_i) 逐格填表并回溯，在 w = 6 时选出 B + C（总重 6、总价值 10），直接击败贪心 3 分。",
      "takeaway": "遇到不可拆分的分阶段决策，第一步先用小容量反例检验“贪心是否安全”；一旦贪心翻车，立刻明确要把“已考察物品数 i 与剩余容量 w”记进状态表，用无后效性递推求全局最优。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "状态定义漏掉关键余量（例如只记“已到第 t 天”却忘了记“当前剩余电量/库存”），直接破坏无后效性。",
      "边界条件 V_0 或不可达状态初始化错（如求最小值却全初始化为 0，导致合法转移被 0 掩盖）。",
      "把连续状态粗暴离散成极细网格，未先估算状态总数就写多重循环导致超时或爆内存。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）在校园路径规划中，若通行时间不仅取决于当前所在路口 s，还取决于“此前是否已经经过图书馆”（经过后需背负重物导致后续所有路段耗时翻倍），仅以路口编号 s 作为状态做 DP 能否得到最优解？",
      "reasoning": "不能（无后效性被破坏，状态定义失效）。同一路口 s 下“背书”与“未背书”的未来耗时不同，必须把状态扩充为二元组 (s, hasBooks ∈ {0, 1}) 才能恢复无后效性并正确递推。"
    }
  },
  "dimension": {
    "id": "dimension",
    "depth": "light",
    "entryAngle": "definition",
    "origin": {
      "title": "不解微分方程，先框出物理公式的骨架",
      "body": "1914 年 Edgar Buckingham 提出 Π 定理：任何量纲齐次的物理关系都可压缩为无量纲组合之间的函数，是检查公式与做无量纲化的低成本安全网。",
      "source": "Edgar Buckingham (1914), Physical Review, Vol. 4, pp. 345–376."
    },
    "formula": {
      "expr": "[Q] = L^{\\alpha} M^{\\beta} T^{\\gamma},\\qquad k = n - r \\text{ 个独立无量纲数 } \\Pi_1, \\dots, \\Pi_k",
      "symbols": [
        {
          "sym": "L, M, T",
          "meaning": "基本量纲（可扩充货币、人数等）",
          "scale": "等式/加减须同量纲；超越函数自变量须无量纲"
        },
        {
          "sym": "n, r, k",
          "meaning": "物理量数 n、量纲矩阵秩 r 与独立 Π 数 k = n − r",
          "scale": "整数计数；k 越小，幂律形式越紧"
        }
      ],
      "conditions": "成立前提：方程须量纲齐次（加减同量纲，超越函数自变量无量纲）；Π 定理仅给出独立无量纲数个数，比例常数须由实验或理论确定。"
    },
    "boundaries": {
      "useWhen": [
        "公式推导或写代码后，快速核对等式与加减项单位是否自洽",
        "对多参数模型无量纲化，降低拟合与灵敏度维度"
      ],
      "avoidWhen": [
        "指望仅靠量纲分析求出无量纲常数（如单摆中的 2π）",
        "漏掉关键变量却强套 Π 定理（齐次但关系残缺）"
      ],
      "compareWith": [
        {
          "targetId": "dictionary",
          "targetName": "数据字典、主键与单位",
          "diff": "数据字典管字段口径；量纲分析管公式推演。"
        },
        {
          "targetId": "balance-equations",
          "targetName": "守恒、平衡与差分递推",
          "diff": "守恒式须核验“通量 × 时间 = 存量变化”。"
        }
      ]
    },
    "coreCase": {
      "title": "单摆周期与“存量 − 速率”笔误",
      "setup": "（教学示例）单摆周期 τ(T)、摆长 l(L)、重力加速度 g(L·T⁻²)、质量 m(M)：n=4、r=3、k=1，推出 m 不出现且 τ = C·sqrt(l/g)（常数 C = 2π 须另求）。排错时，“剩余库存 = 上期库存 − 需求速率”混用了件与件/天，应补乘 Δt。",
      "takeaway": "量纲对不上的模型一定错；单位检查是成本最低的第一道防线。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "百分比与小数混用（5 vs 0.05），量纲相同却差 100 倍。",
      "exp(−k·t) 中改了 t 的单位却忘了同步换算衰减率 k。"
    ],
    "hasLab": false
  },
  "differential-equation": {
    "id": "differential-equation",
    "depth": "deep",
    "entryAngle": "nature",
    "origin": {
      "title": "从传染病阈值定理看“已知变化率，还原演化轨线”",
      "body": "当系统随时间连续演化、且我们更容易说清“此刻变化有多快”（如冷却速率正比于温差、感染速率正比于易感者与感染者接触频率）而非直接写出总量公式时，常微分方程（ODE）便成为自然语言。1927 年，生物化学家 William O. Kermack 与军医 Anderson G. McKendrick 在《Proceedings of the Royal Society A》发表经典的 SIR 仓室微分方程模型，首次在数学上严格证明了传染病爆发存在临界阈值（即现代基本再生数 R_0 = 1）：只有当初始易感比例越过阈值，疫情才会大规模暴发，否则自然消退。",
      "source": "William O. Kermack & Anderson G. McKendrick (1927), \"A Contribution to the Mathematical Theory of Epidemics\", Proceedings of the Royal Society of London, Series A, Vol. 115, No. 772, pp. 700–721."
    },
    "formula": {
      "expr": "\\frac{dS}{dt} = -\\beta \\frac{SI}{N},\\quad \\frac{dI}{dt} = \\beta \\frac{SI}{N} - \\gamma I,\\quad \\frac{dR}{dt} = \\gamma I,\\qquad R_0 = \\frac{\\beta}{\\gamma}",
      "symbols": [
        {
          "sym": "S, I, R",
          "meaning": "t 时刻的易感者、感染者与康复者人数，满足总量守恒 S + I + R = N",
          "scale": "单位为「人」（或归一化为总人口比例 s+i+r = 1）"
        },
        {
          "sym": "\\beta, \\gamma",
          "meaning": "有效接触传染率（单位时间单名感染者致病速率）与康复率（1/γ 为平均感染期）",
          "scale": "单位均为「时间^−1」（如 天^−1）；必须与时间步长 t 的单位严格一致"
        },
        {
          "sym": "R_0 = \\beta / \\gamma",
          "meaning": "基本再生数：在全易感人群中，一名感染者平均在病程内传染的新增人数",
          "scale": "无量纲；R_0 > 1 时初期 dI/dt > 0 出现疫情峰，R_0 < 1 时感染人数单调衰减"
        }
      ],
      "conditions": "成立前提：系统状态随连续时间平滑演化、人群/存量总量守恒（S+I+R=N）且满足均匀混合假设；无量纲基本再生数 R_0 = β/γ 决定临界阈值（R_0 > 1 且 S(0)/N > 1/R_0 时才会出现感染高峰），数值求解须检验步长稳定性。"
    },
    "boundaries": {
      "useWhen": [
        "系统按连续时间演化，且存在清晰的物理、生态、化学或传播守恒机理（流入 − 流出 = 存量变化率）",
        "不仅关心短期拟合，更关心平衡点位置、稳定性分界（如 R_0 = 1 或容纳量 K）以及干预参数改变后的长期趋势",
        "总体规模足够大，可用连续均值近似个体随机涨落（宏观平均场视角）"
      ],
      "avoidWhen": [
        "系统规模很小（例如只有 15 个人的封闭群体），个体随机事件主导灭绝或爆发，连续 ODE 会抹掉随机波动，应转向随机过程或离散事件仿真",
        "过程本质是按固定账期跳变的离散结算（如按月还贷、按日盘点），直接写差分递推更贴合实际",
        "存在显著空间扩散或异质位置差异（需偏微分方程 PDE 或多节点网络 ODE）"
      ],
      "compareWith": [
        {
          "targetId": "balance-equations",
          "targetName": "守恒、平衡与差分递推",
          "diff": "差分方程刻画离散步长 Δt 的跳变，ODE 是 Δt → 0 的连续极限；步长过大时显式差分可能出现原 ODE 不存在的数值震荡。"
        },
        {
          "targetId": "finite-difference",
          "targetName": "数值积分与有限差分",
          "diff": "绝大多数非线性 ODE 没有初等解析解，必须借助 Runge–Kutta（RK4/RK45）或刚性求解器（BDF）数值积分，并做步长收敛检验。"
        },
        {
          "targetId": "interpolation",
          "targetName": "插值、拟合与参数估计",
          "diff": "ODE 提供机理结构，β、γ 等未知参数往往要通过数值求解与观测数据的最小二乘拟合反演出来。"
        }
      ]
    },
    "coreCase": {
      "title": "校园流感 SIR 演化：R_0 = 2.4 与隔离干预降到 0.85 的两种命运",
      "setup": "（教学数值模拟）10,000 人校园初始出现 10 例流感（平均病程 5 天，故 γ = 0.2 天^−1）。不干预时 β = 0.48 天^−1（R_0 = 2.4），感染人数在第 26 天前后冲上约 2,190 人的高峰，随后因易感者耗尽（S/N < 1/R_0 ≈ 41.7%）自然回落；若通过早筛与隔离把 β 压至 0.17 天^−1（R_0 = 0.85 < 1），感染曲线从第 1 天起便单调衰减，无高峰爆发。",
      "takeaway": "解 ODE 之前先做定性分析：找平衡点（令导数为 0）、查总量守恒、判临界阈值（如 R_0 = 1）；数值求解时务必把步长减半复算一遍，区分“真实系统发散”与“显式欧拉步长过大导致的数值爆炸”。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "用大步长显式欧拉法硬算刚性方程，把数值振荡误判为系统自带周期波动。",
      "忽视参数可识别性：仅凭初期指数增长段只能定出 β − γ，无法独立区分 β 和 γ。",
      "忘记检查守恒量（如 S + I + R 是否全程等于 N）与非负性边界。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）用显式欧拉法数值求解校园 SIR 模型（γ = 0.2 天^−1, β = 0.48 天^−1）时，为了省算力把时间步长设成 Δt = 5 天，模拟曲线会出现什么异常？",
      "reasoning": "显式欧拉法步长 Δt = 5 天时 γ·Δt = 1，处于稳定边界，会把感染峰值严重高估至约 2,888 人并推迟到第 40 天（RK4 准确值为第 25.8 天约 2,190 人）；若步长进一步加大或初始感染人数更高，还会出现剧烈振荡甚至负人数。应缩小步长（如 Δt ≤ 0.1 天）或改用 RK4 并做步长减半复核。"
    }
  },
  "markov-chain": {
    "id": "markov-chain",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "两万个普希金诗句字母，打破“独立性”的教条",
      "body": "20 世纪初，俄国数学家 Pavel Nekrasov 宣称大数定律成立的前提必须是随机事件彼此独立。为了反驳这一论断，圣彼得堡数学家 Andrey Andreyevich Markov 于 1906 年提出相依随机变量链理论；1913 年 1 月 23 日，他在皇家科学院宣读论文，手工统计了普希金长诗《叶甫盖尼·奥涅金》开头 20,000 个字母中元音与辅音的交替频次，证明即便“下一个字母显著依赖上一个字母”，序列的长期频率依然稳定收敛——这正是世界上首个实证马尔可夫链。",
      "source": "Andrey A. Markov (1906), Izvestiya Fiziko-Matematicheskogo Obshchestva pri Kazanskom Universitete; Markov (1913), \"An Example of Statistical Investigation of the Text Eugene Onegin Concerning the Connection of Samples in Chains\", Bulletin of the Imperial Academy of Sciences of St. Petersburg."
    },
    "formula": {
      "expr": "\\begin{aligned} \\mathbb{P}(X_{t+1} = j \\mid X_t = i, X_{t-1}, \\dots, X_0) &= P_{ij}, \\qquad \\sum_{j=1}^K P_{ij} = 1 \\\\ \\pi^{(t)} = \\pi^{(0)} P^t, &\\qquad \\pi^* P = \\pi^* \\end{aligned}",
      "symbols": [
        {
          "sym": "P = (P_{ij})_{K\\times K}",
          "meaning": "一步状态转移概率矩阵，采用行随机（row-stochastic）约定：第 i 行第 j 列表示从状态 i 跳到状态 j 的概率",
          "scale": "每项 P_ij ∈ [0, 1] 且每一行之和严格等于 1；务必在文档开头写明行随机还是列随机，避免转置出错"
        },
        {
          "sym": "\\pi^{(t)}",
          "meaning": "第 t 期各状态的概率分布行向量（或群体占比向量）",
          "scale": "各分量非负且 sum_i π_i^(t) = 1，无量纲比例"
        },
        {
          "sym": "\\pi^*",
          "meaning": "平稳分布（稳态分布），满足 π* P = π*；对不可约且非周期的有限链唯一存在且与初始分布无关",
          "scale": "若存在吸收态（某行对角元 P_kk = 1），长期分布将被吸收态吸干，需改算吸收概率与期望吸收步数"
        }
      ],
      "conditions": "成立前提：满足一阶无记忆性（马尔可夫性）与时间齐次性（转移矩阵 P 在考察期内恒定），行随机矩阵每行元素非负且和严格为 1；唯一稳态收敛要求有限链不可约且非周期（含吸收态或周期振荡时不收敛至单一正稳态）。"
    },
    "boundaries": {
      "useWhen": [
        "系统在有限个离散状态间按固定周期转移（如用户活跃度分层、设备健康等级、信用评级、校园社团留存）",
        "下一步状态分布只需知道“现在处于什么状态”即可充分刻画（无记忆性/马尔可夫性），且转移概率在考察期内近似平稳",
        "需要预测中期状态占比演化 π^(t)、长期稳态结构 π*，或评估提升某个转移概率（如低活跃召回率）对长期留存的杠杆效应"
      ],
      "avoidWhen": [
        "转移概率强烈依赖“在当前状态待了多久”（如刚流失 1 周与已流失 1 年的回流率截然不同），此时一阶马尔可夫性被破坏，需扩充状态或改用半马尔可夫/生存分析",
        "转移矩阵随季节、促销或政策剧烈时变（非齐次链），直接求 π* P = π* 得到的稳态毫无现实意义",
        "存在确定周期振荡（例如二分图交替跳转），虽有平稳分布 π*，但实际逐期分布 π^(t) 永远来回跳动而不收敛到 π*"
      ],
      "compareWith": [
        {
          "targetId": "discrete-events",
          "targetName": "离散事件仿真",
          "diff": "马尔可夫链按固定离散步长做矩阵乘法，解析清晰；若涉及复杂排队规则、多资源抢占或非指数停留时长，需用离散事件仿真。"
        },
        {
          "targetId": "queuing-theory",
          "targetName": "排队论与 Little 定律",
          "diff": "经典 M/M/1、M/M/c 排队系统的底层正是连续时间生灭马尔可夫链，稳态队长分布就是其平衡方程解。"
        },
        {
          "targetId": "balance-equations",
          "targetName": "守恒、平衡与差分递推",
          "diff": "马尔可夫链演化 π^(t+1) = π^(t) P 是线性的概率守恒差分方程，总概率恒为 1。"
        }
      ]
    },
    "coreCase": {
      "title": "3 状态用户留存转移矩阵稳态演化：遍历态 vs 吸收态对照",
      "caseKind": "teaching-simulation",
      "setup": "（教学数值模拟，与配套马尔可夫链实验室默认预设同源）追踪某产品每月用户在「高活跃 / 低活跃 / 流失」3 个状态间的转移。在允许召回回流的遍历态矩阵下：高活跃下月按 [0.72, 0.22, 0.06] 转移，低活跃按 [0.30, 0.50, 0.20] 转移，流失用户经召回按 [0.08, 0.22, 0.70] 转移。无论初始是从 100% 高活跃 [1, 0, 0] 起步还是从高流失 [0.10, 0.20, 0.70] 起步，迭代约 20–30 期后都收敛到同一唯一稳态分布 [40.9%, 30.6%, 28.5%]；对照实验：一旦关闭召回通道，把流失行改为吸收态 [0, 0, 1]，任何初始高活跃群体最终都会不可逆地全部滑向 [0%, 0%, 100%] 流失。",
      "takeaway": "稳态结构由转移矩阵 P 的通道连通性决定，而不是由“一开始拉来多少新用户”决定。先判别链是遍历态还是含吸收态，再谈稳态预测与运营干预；可在配套「马尔可夫链实验室」中切换遍历态与吸收态预设并对比双初值曲线。"
    },
    "pitfalls": [
      "把行随机矩阵与列随机矩阵混用，算成 P·π 而不是 π·P，导致特征向量与直觉完全相反。",
      "看到算出一个 π* 就断言“系统一定会收敛到 π*”，漏检了周期性与可约（多吸收类）结构。",
      "仅凭短期 1 期样本估计转移矩阵，把小样本零频次误当成“绝对不可能转移（P_ij = 0）”，人为造出假吸收态。"
    ],
    "hasLab": true,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "unchanged",
      "prompt": "（选做·可跳过）在配套马尔可夫实验室的遍历态矩阵 [[0.72,0.22,0.06],[0.30,0.50,0.20],[0.08,0.22,0.70]] 下，运营团队斥资做了一次开学拉新，把初始分布从 [0.34, 0.33, 0.33] 强行推高到全员高活跃 [1, 0, 0]，但不改变转移矩阵 P。长期稳态的高活跃占比会提高吗？",
      "reasoning": "不会，长期稳态保持不变（依然精确收敛到 [40.9%, 30.6%, 28.5%]）。不可约非周期链的稳态 π* 完全由转移矩阵 P 本身决定，与初始分布 π^(0) 无关；一次性拉新只带来短期波动，唯有改善转移概率（如提升低活跃向高活跃的回流率）才能抬高长期稳态。"
    }
  },
  "monte-carlo": {
    "id": "monte-carlo",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "病床上的纸牌游戏与洛斯阿拉莫斯的秘密代号",
      "body": "1946 年 Stanislaw Ulam 玩单人纸牌时想到：用大量随机试验统计胜率比硬算组合公式更直接。他与 von Neumann、Metropolis 将此法用于 ENIAC 模拟中子扩散，借蒙特卡洛赌场命名，并于 1949 年正式发表奠基论文。",
      "source": "N. Metropolis & S. Ulam (1949), \"The Monte Carlo Method\", JASA."
    },
    "formula": {
      "expr": "\\begin{aligned}\n\\hat{\\mu}_N &= \\frac{1}{N}\\sum_{k=1}^N g(X^{(k)}),\\qquad \\mathrm{SE}(\\hat{\\mu}_N) = \\frac{s_g}{\\sqrt{N}} \\\\\n\\hat{p}_N &= \\frac{1}{N}\\sum_{k=1}^N \\mathbf{1}\\{g(X^{(k)}) > \\tau\\}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "X^{(k)}",
          "meaning": "从联合分布独立抽取的第 k 组随机样本",
          "scale": "输入相关时必须联合抽样而非各自独立"
        },
        {
          "sym": "N, \\mathrm{SE}(\\hat{\\mu}_N)",
          "meaning": "模拟次数 N 与标准误（s_g 为输出样本标准差）",
          "scale": "按 1/√N 收敛：误差减半需 4 倍样本量"
        },
        {
          "sym": "\\hat{p}_N",
          "meaning": "超过风险阈值 τ 的概率估计",
          "scale": "无量纲 ∈ [0,1]；极小概率需方差缩减"
        }
      ],
      "conditions": "成立前提：伪随机源可靠、抽样服从真实联合分布（含相关性与尾部）且方差有限以保证 O(1/√N) 收敛；报告须附 N、随机种子与标准误。"
    },
    "boundaries": {
      "useWhen": [
        "多维随机输入经非线性模型传递，解析分布难求",
        "关注 95% 分位数、超限概率等尾部风险区间",
        "高维积分（d > 5），避开网格法维数灾难"
      ],
      "avoidWhen": [
        "有简洁解析解或低维（1–2 维）光滑积分",
        "未核实分布与相关性就套独立正态假设",
        "估计 10⁻⁵ 罕见事件却只跑 1,000 次朴素模拟"
      ],
      "compareWith": [
        {
          "targetId": "scenarios",
          "targetName": "情景分析与误差传播",
          "diff": "情景分析选少数典型点；蒙特卡洛输出连续风险分布。"
        },
        {
          "targetId": "convergence",
          "targetName": "大数定律与模拟误差",
          "diff": "大数定律保收敛，CLT 给 ±1.96·s/√N 误差带。"
        },
        {
          "targetId": "bootstrap",
          "targetName": "Bootstrap 自助法",
          "diff": "Bootstrap 对已有样本重抽样；蒙特卡洛从设定分布生成样本。"
        }
      ]
    },
    "coreCase": {
      "title": "抗力-荷载失效率 P(R < S)：相关性如何改写尾部风险？",
      "setup": "（教学数值模拟）抗力 R ~ N(100, 12²) 与荷载 S ~ N(80, 10²) 联合抽样，评估失效率 P(R < S)：独立（r = 0）为 10.02%，正相关（r = 0.55）降至 2.94%，负相关（r = −0.50）升至 14.73%。",
      "takeaway": "可信度既靠样本量 N，更取决于联合分布与相关性；报告须附 N、种子与标准误。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "只报点估计而不附标准误或随机种子，无法复现。",
      "把相关风险因子当独立抽样，严重误估尾部概率。",
      "误差想缩 10 倍却未预留 100 倍样本量（或改用方差缩减）。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）若把模拟次数从 N = 10,000 增至 1,000,000，却保留“两项成本独立”的错误假设，结果可信度提高了吗？",
      "reasoning": "没有提高，反而得到高精度但有偏的误导结果。N 扩大 100 倍仅将随机标准误缩小 10 倍，无法消除相关性漏设偏差（如主案例 r = −0.50 时真实失效率 14.73% 仍被错估为 10.02%）。"
    }
  },
  "queuing-theory": {
    "id": "queuing-theory",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "哥本哈根电话交换机：排队为什么会在 85% 利用率附近突然爆炸？",
      "body": "1909 年丹麦数学家 A. K. Erlang 为规划电话交换机容量，证明随机呼入服从泊松过程并创立排队论；1961 年 John D. C. Little 严格证明跨分布普适恒等式 L = λW，成为所有服务系统排班与容量规划的基石。",
      "source": "A. K. Erlang (1909), Nyt Tidsskrift for Matematik; J. D. C. Little (1961), Operations Research."
    },
    "formula": {
      "expr": "\\begin{aligned} &L = \\lambda W,\\quad L_q = \\lambda W_q,\\quad W = W_q + \\frac{1}{\\mu} \\\\ &\\text{M/M/1 稳态}(\\rho=\\tfrac{\\lambda}{\\mu}<1):\\; W_q = \\frac{\\rho}{\\mu(1 - \\rho)} \\end{aligned}",
      "symbols": [
        {
          "sym": "\\lambda, \\mu",
          "meaning": "有效到达率与单台服务率（1/μ 为平均服务时长）",
          "scale": "须统一时间单位（人/小时或人/分钟）；多台为 ρ = λ/(cμ)"
        },
        {
          "sym": "L, L_q",
          "meaning": "在系统总人数与纯排队人数",
          "scale": "单位「人/件」，L = L_q + λ/μ，切勿混用"
        },
        {
          "sym": "W, W_q, \\rho",
          "meaning": "平均逗留时间、纯排队时间与利用率",
          "scale": "时间单位须与 λ 一致；ρ → 1⁻ 时等待按 1/(1−ρ) 激增"
        }
      ],
      "conditions": "成立前提：Little 定律 L = λW 仅需长期稳态；M/M/1 闭式解严格要求泊松到达、指数服务、单服务台且 ρ = λ/μ < 1（ρ ≥ 1 时稳态不存在，队长发散），且 λ、μ、W 须统一时间单位。"
    },
    "boundaries": {
      "useWhen": [
        "快速估算窗口、门诊、坐席或线程池的平均队长与等待时间",
        "用 Little 定律核对观测吞吐量口径（不限分布）",
        "解释为何不能按 99% 利用率排班，须留随机缓冲"
      ],
      "avoidWhen": [
        "短时高峰 λ ≥ cμ 非稳态积压（稳态公式失效，改用离散事件仿真）",
        "存在显著放弃/止步、多级串联或复杂优先级抢占",
        "需要“90% 顾客能否 5 分钟内排到”等分位数保证（均值不够）"
      ],
      "compareWith": [
        {
          "targetId": "discrete-events",
          "targetName": "离散事件仿真",
          "diff": "闭式公式算敏感性快；时变高峰与放弃行为须用仿真。"
        },
        {
          "targetId": "poisson",
          "targetName": "泊松计数与指数等待",
          "diff": "两者分别是 M/M/c 中到达与服务的无记忆概率基础。"
        },
        {
          "targetId": "markov-chain",
          "targetName": "马尔可夫链",
          "diff": "M/M/1 稳态由连续时间生灭马尔可夫链平衡方程推出。"
        }
      ]
    },
    "coreCase": {
      "title": "利用率从 70% 升到 92%，排队为何飙升近 5 倍？",
      "setup": "（教学示例）单窗口服务率 μ = 20 人/小时（单次平均 3 分钟）：常规 λ = 14 人/小时（ρ = 0.70）时 W_q = 0.1167 小时 = 7.0 分钟、L_q = 1.63 人；高峰 λ = 18.4 人/小时（ρ = 0.92）时 W_q = 0.575 小时 = 34.5 分钟（4.93 倍）、L_q = 10.58 人；若 ρ = 1.10 则稳态发散。",
      "takeaway": "警惕 1/(1 − ρ) 拐点（越过 80%–85% 急剧放大）；严守时间单位一致并区分 (L_q, W_q) 与 (L, W)，ρ ≥ 1 禁套稳态公式。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "混用在系统人数 L 与排队人数 L_q，错写 L = λW_q。",
      "λ 未取“实际进入的有效到达率”，混入了被拒顾客。",
      "λ ≥ cμ 过载时段硬套稳态公式，得出负数等待未察觉。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）沿用主案例 μ = 20 人/小时，若高峰突增至 λ = 21 人/小时（ρ = 1.05），代入 M/M/1 稳态公式会算出什么？",
      "reasoning": "公式会算出荒谬的 −1.05 小时（−63 分钟）——实际上 ρ ≥ 1 时稳态不存在，公式未定义。队列会随时间无限积压，须改用瞬态分析或增开窗口使 ρ < 1。"
    }
  }
}
