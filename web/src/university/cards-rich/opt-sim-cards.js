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
      "expr": "D_i^+ = \\sqrt{\\sum_{j=1}^m w_j (z_{ij} - z_j^+)^2},\\quad D_i^- = \\sqrt{\\sum_{j=1}^m w_j (z_{ij} - z_j^-)^2},\\quad C_i = \\frac{D_i^-}{D_i^+ + D_i^-}",
      "symbols": [
        {
          "sym": "z_{ij}",
          "meaning": "第 i 个方案在第 j 项同向化（正向化）指标上的归一化数值",
          "scale": "常用向量归一化 z_ij = x_ij / sqrt(sum_i x_ij^2) 或极差归一化到 [0, 1]；必须明确声明口径"
        },
        {
          "sym": "z_j^+, z_j^-",
          "meaning": "正理想解（各列最大值）与负理想解（各列最小值），均在同向化后取定",
          "scale": "无量纲，与 z_ij 同尺度；若所有方案在某列完全相等，则 z_j+ = z_j−"
        },
        {
          "sym": "w_j, C_i",
          "meaning": "第 j 项指标权重与第 i 个方案的相对接近度（贴近度）",
          "scale": "w_j ≥ 0 且 sum(w_j) = 1；C_i ∈ [0, 1]，越接近 1 表示越贴近正理想解且远离负理想解"
        }
      ],
      "conditions": "成立前提：各指标须先同向化（成本型/区间型转为效益型）并完成规范化，权重向量满足 w_j ≥ 0 且 Σw_j = 1；默认理想解 A+/A− 取自当前候选集极值，仅支持集合内相对排序，跨批次比较须改用外生固定标杆。"
    },
    "boundaries": {
      "useWhen": [
        "各候选方案都具备可量化的多维指标（如成本、时效、可靠性），且已通过 AHP、熵权法或业务规则获得权重",
        "需要在“贴近标杆”与“规避短板”之间做几何折中排序，而不希望单一极端值完全掩盖整体表现",
        "指标同时包含极大型、极小型与区间型（经正向化预处理后统一进入距离计算）"
      ],
      "avoidWhen": [
        "存在一票否决的硬门槛（如安全指标不达标必须直接淘汰），TOPSIS 的连续距离会允许高分指标补偿致命短板",
        "候选方案池会频繁增删且绝对评分必须保持不变——因为 A+ 与 A− 依赖当前样本极值，加入一个极差方案就可能改变原方案的相对排序（秩反转）",
        "指标之间高度共线却直接用欧氏距离等权计入，会导致重复计分同一信息维度"
      ],
      "compareWith": [
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "加权和是线性投影（沿权重方向直接累加），TOPSIS 是到正负理想点的非线性欧氏距离比值，对极端短板更敏感。"
        },
        {
          "targetId": "ahp",
          "targetName": "层次分析法 AHP",
          "diff": "AHP 擅长把定性偏好转成权重；TOPSIS 擅长在权重给定后对大批定量方案快速排序，两者常串联为“AHP + TOPSIS”。"
        },
        {
          "targetId": "sensitivity",
          "targetName": "灵敏度分析",
          "diff": "TOPSIS 排序依赖归一化方式与权重选择，输出排名后应配合灵敏度分析检验排名翻转临界点。"
        }
      ]
    },
    "coreCase": {
      "title": "新增一个极差候选方案后，原前两名排名为何翻转？",
      "setup": "比较甲、乙两款储能电池（成本越低越好、循环寿命越高越好，等权）。原本仅有甲、乙时，两者互为正负理想解边界，C_甲 与 C_乙 接近；随后引入一款高成本、低寿命的极差方案丙，向量归一化分母与负理想解 A− 同时被拉偏，结果原排第二的方案因离新 A− 更远而反超第一。",
      "takeaway": "TOPSIS 的“理想解”默认取自当前候选集内部极值，因此本质是相对排序而非绝对打分。若需跨批次比较，应改用行业固定标杆作为外生 A+/A−，并先做硬约束初筛。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "忘记先把成本型（越小越好）或区间型指标正向化，直接按列取 max 当正理想解。",
      "所有方案在全部指标上取值几乎无差异时，D_i+ + D_i− 趋近 0 造成数值不稳定。",
      "把欧氏距离隐含的“各维度正交独立”当成理所当然，未排查高度相关的重复指标。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）在储能电池评选中，若把“成本（元/kWh，越低越好）”忘记同向化，直接和“循环寿命（次，越高越好）”一起套用正理想解 z_j^+ = max_i z_{ij}，排序结果会怎样？",
      "reasoning": "排序会严重失真（变差甚至完全颠倒）。未同向化时，算法会把“成本最高”的方案当成成本维度的正理想解 A+、把“最便宜”的方案当成负理想解 A−，把昂贵当成了优点。"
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
          "meaning": "第 i 个对象在第 j 项指标经正向化与非负平移后的数值",
          "scale": "要求 y_ij ≥ 0 且列和 > 0；工程上若出现 y_ij = 0，约定 0·ln 0 = 0（或加极小正平移 ε 防止取对数异常）"
        },
        {
          "sym": "e_j",
          "meaning": "第 j 项指标的归一化信息熵，分母 ln n 保证 e_j ∈ [0, 1]",
          "scale": "无量纲；要求样本数 n ≥ 2，否则 ln n = 0 无定义"
        },
        {
          "sym": "d_j = 1 - e_j, w_j",
          "meaning": "第 j 项指标的差异系数（信息效用值）与最终客观权重",
          "scale": "w_j ∈ [0, 1] 且 sum(w_j) = 1；仅衡量统计区分度，不衡量业务价值"
        }
      ],
      "conditions": "成立前提：样本数 n ≥ 2，各指标经同向化与非负化处理后列和严格大于 0；约定 0·ln 0 = 0，但当某列所有样本取值完全相同（p_ij = 1/n）时 e_j = 1、该指标权重自动归 0，须核查异常值与业务底线。"
    },
    "boundaries": {
      "useWhen": [
        "评价对象数量充足（通常 n ≥ 10），各指标均为同口径定量数据，希望排除纯主观拍脑袋赋权",
        "目标是找出“哪些指标在当前这批对象里最能拉开差距”，常与 TOPSIS 组合形成“熵权-TOPSIS”",
        "作为客观基准权重，与专家主观权重（如 AHP）对照检查差异来源"
      ],
      "avoidWhen": [
        "样本数极少（如只有 3–4 个方案），单个异常值就能把某列方差拉大并夺走大半权重",
        "某项核心安全/底线指标在各方案上刚好都达到 98%–99%（差异极小），熵权法会给它分配接近 0 的权重，与真实决策重要性背道而驰",
        "存在多列高度相关的噪声或重复指标，熵权法无法去重，会把权重反复分给同一组波动维度"
      ],
      "compareWith": [
        {
          "targetId": "ahp",
          "targetName": "层次分析法 AHP",
          "diff": "熵权法只看数据“有没有差别”，AHP 只看决策者“在不在乎”；两者逻辑正交，遇到底线指标需结合主观约束。"
        },
        {
          "targetId": "pca",
          "targetName": "主成分分析 PCA",
          "diff": "PCA 利用协方差矩阵提取正交主成分、能消除指标共线性；熵权法逐列独立算熵，不处理列间相关性。"
        },
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "熵权法本身只输出权重向量 w，后续仍需接入加权和或 TOPSIS 才能得到方案综合得分。"
        }
      ]
    },
    "coreCase": {
      "title": "为何“设备合格率”只拿到 2% 权重，而“外观评分”拿到 48%？",
      "setup": "对 12 家供应商做综合评价：所有入围供应商的“设备合格率”都在 98.5%–99.2% 之间，按原值比例（或固定 [0,100] 标尺）归一化后信息熵 e ≈ 0.999；而“外包装美观度”从 40 分到 95 分参差不齐，信息熵明显偏低。套用熵权法后，最关键的合格率几乎归零，次要的外包装反而成了决定排名的头号指标。",
      "takeaway": "熵权法测的是“数据里的区分度”，不是“业务上的重要性”。使用时必须先做异常值检查与平移灵敏度核对，并明确说明是否采用主客观组合赋权。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "极差归一化后最小值为 0，直接加大幅平移（如 +1）或极小平移（+1e-6）会显著改变 p_ij ln p_ij 从而剧烈撬动权重。",
      "把单列离群点带来的低熵误读为“该指标信息量极高”，未先做箱线图或 IQR 诊断。",
      "样本仅 3 个方案就套用熵权法并宣称“完全客观”。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）12 家入围供应商的“安全合规达标率”全部都是 100%（完全无差异），直接把这一列送进熵权法计算信息熵 e_j 与权重 w_j 会发生什么？",
      "reasoning": "该列标准化后每家占比均为 p_ij = 1/12，信息熵精确等于 e_j = 1，差异系数 1 − e_j = 0，熵权法会给“安全合规”分配 0 权重（若所有指标都无差异则分母为 0 而未定义）。这再次说明熵权法只能度量离散度，不能替代一票否决的业务底线。"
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
      "expr": "\\min\\; c^\\top x + d^\\top y \\quad \\text{s.t.}\\quad A x + B y \\le b,\\; x \\in \\mathbb{R}_+^p,\\; y \\in \\mathbb{Z}_+^q,\\quad \\text{Gap} = \\frac{|UB - LB|}{|UB| + \\varepsilon}",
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
      "expr": "\\min_{x \\in \\mathbb{R}^n}\\; f(x) \\quad \\text{s.t.}\\quad g_i(x) \\le 0,\\; h_j(x) = 0;\\qquad \\nabla f(x^*) + \\sum_i \\lambda_i \\nabla g_i(x^*) + \\sum_j \\nu_j \\nabla h_j(x^*) = 0,\\; \\lambda_i \\ge 0,\\; \\lambda_i g_i(x^*) = 0",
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
      "conditions": "成立前提：KKT 条件在约束规范（如 Slater 条件）下为局部最优必要条件；仅当目标函数 f 与不等式约束 g_i 均为凸函数、等式约束 h_j 为仿射函数时，KKT 点才保证是全局最优解。"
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
      "setup": "在总预算 x_1 + x_2 ≤ 10、x_1, x_2 ≥ 0 下分配两项投放预算。若总损耗为凸函数 f(x) = (x_1 − 4)^2 + 2(x_2 − 3)^2（Hessian 为对角阵 diag(2, 4)，特征值恒正），从任意初值出发，内点法都收敛到唯一全局最优 (4, 3) 且预算约束未紧绷（λ = 0）；若因阶梯折扣出现非凸项 −3 cos(2x_1) + 5，从 (1, 1) 与 (7, 1) 出发的局部梯度法会分别落入 (3.27, 3)（目标值约 2.63）与 (5.93, 3)（目标值约 6.44）两个不同局部谷底。",
      "takeaway": "动手调求解器前先花两分钟判别凸性：确认为凸问题，即可安心追求全局唯一解；若为非凸问题，必须采用多初值重启、变量缩放与约束残差核验，并如实报告为“当前最优可行解”。",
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
      "body": "1956 年，荷兰计算机科学家 Edsger W. Dijkstra 为了向公众演示新计算机 ARMAC 的能力，在阿姆斯特丹一家咖啡馆与未婚妻喝咖啡的约 20 分钟内，构想出求荷兰城市间最短路线的算法，并于 1959 年发表在《Numerische Mathematik》（全文仅 3 页，题为《A Note on Two Problems in Connexion with Graphs》）。几乎同期，L. R. Ford Jr. 与 D. R. Fulkerson（1956）建立最大流—最小割定理，奠定了网络优化“路—流—费”三大支柱。",
      "source": "Edsger W. Dijkstra (1959), \"A Note on Two Problems in Connexion with Graphs\", Numerische Mathematik, Vol. 1, pp. 269–271; L. R. Ford Jr. & D. R. Fulkerson (1956), \"Maximal Flow Through a Network\", Canadian Journal of Mathematics, Vol. 8, pp. 399–404."
    },
    "formula": {
      "expr": "\\text{最短路: } d(v) = \\min_{(u,v)\\in E}\\{d(u)+c_{uv}\\};\\quad \\text{流守恒: } \\sum_{v} f_{uv} - \\sum_{v} f_{vu} = b_u,\\; 0 \\le f_{uv} \\le u_{uv}",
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
      "setup": "在实验室同源的 5 节点有向路网（S、A、B、C、T）中，边权为 S→A(4)、S→B(5)、B→A(−3)、A→T(2)、B→C(2)、C→T(6)。Dijkstra 从 S 出发，先弹出当前距离最小的 A（dist = 4）并将其永久锁死，由此经 A→T 报告最短路 S→A→T = 6；而 Bellman-Ford 对全部边松弛 |V|−1 = 4 轮后，发现经负权边 B→A(−3) 反超的路径 S→B→A→T = 5 + (−3) + 2 = 4，真实最优比 Dijkstra 少 2。实验室同时提供正权标准路网（S→B→A→T = 6）、负权环不可解与目标不可达边界供对照。",
      "takeaway": "只要存在负权边，Dijkstra“出队即锁死”的贪心前提即告失效，必须改用 Bellman-Ford 或 SPFA 并检验负权环；在更大图建模场景中，还需先区分最短路、最大流与最小费用流三类结构。",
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
      "title": "不解微分方程，也能先框出物理公式的骨架",
      "body": "1914 年，美国国家标准局物理学家 Edgar Buckingham 在《Physical Review》发表论文，系统阐述并用符号 Π 命名了量纲分析的基本定理（Buckingham Π 定理）：任何量纲齐次的物理关系都可等价压缩为若干无量纲组合之间的函数。大到流体力学的雷诺数、小到建模竞赛里检查自写公式有没有漏乘时间步长，量纲分析都是成本最低的一道安全网。",
      "source": "Edgar Buckingham (1914), \"On Physically Similar Systems; Illustrations of the Use of Dimensional Equations\", Physical Review, Vol. 4, pp. 345–376."
    },
    "formula": {
      "expr": "[Q] = L^{\\alpha} M^{\\beta} T^{\\gamma},\\qquad k = n - r \\text{ 个独立无量纲数 } \\Pi_1, \\dots, \\Pi_k",
      "symbols": [
        {
          "sym": "L, M, T",
          "meaning": "长度、质量、时间等基本量纲（工程与经济模型中还可扩充货币、人数等基本量纲）",
          "scale": "加减号与等号两侧各项必须严格同量纲；指数、对数、三角函数的自变量必须无量纲"
        },
        {
          "sym": "n, r, k",
          "meaning": "涉及的物理量个数 n、量纲矩阵的秩 r 与可构造的独立无量纲 Π 组合数 k = n − r",
          "scale": "整数计数；k 越小，仅靠量纲就能锁定越具体的幂律关系"
        }
      ],
      "conditions": "成立前提：物理/业务方程两边量纲必须齐次（只能对同量纲量加减，超越函数自变量必须无量纲）；Buckingham Π 定理给出无量纲组合的独立个数 k = n − r，具体无量纲常数须由实验或理论补充确定。"
    },
    "boundaries": {
      "useWhen": [
        "刚推导出新公式或写完数值代码，花 30 秒核对等号与加减号两边单位是否自洽",
        "面对新领域缺少精确机理方程，先用无量纲化与数量级估计（费米估算）筛掉明显荒谬的参数范围",
        "对多参数模型做无量纲化，合并冗余参数以减少后续拟合与灵敏度分析的维度"
      ],
      "avoidWhen": [
        "指望仅靠量纲分析求出精确的无量纲比例常数（如单摆周期中的 2π）——常数必须靠实验数据或机理推导确定",
        "漏掉了关键影响变量却强行套 Π 定理，量纲虽然齐次但物理关系仍然残缺"
      ],
      "compareWith": [
        {
          "targetId": "dictionary",
          "targetName": "数据字典、主键与单位",
          "diff": "数据字典解决表字段单位记录与口径对齐；量纲分析进一步在公式推演与模型无量纲化层面把关。"
        },
        {
          "targetId": "balance-equations",
          "targetName": "守恒、平衡与差分递推",
          "diff": "写守恒方程时“通量 × 时间 = 存量变化”是最常见的量纲校验场景，两者几乎总是配合使用。"
        },
        {
          "targetId": "sensitivity",
          "targetName": "灵敏度分析",
          "diff": "先无量纲化再做灵敏度分析，能避免因单位选择不同（如米 vs 千米）扭曲参数导数的大小比较。"
        }
      ]
    },
    "coreCase": {
      "title": "单摆周期公式与“存量 − 速率”的常见建模笔误",
      "setup": "考察单摆周期 τ（T）与摆长 l（L）、重力加速度 g（L·T^−2）、摆球质量 m（M）的关系：4 个量、3 个基本量纲，k = 1，立刻推出质量 m 必不出现且 τ = C·sqrt(l/g)（仅差无量纲常数 C = 2π）。日常建模中更常见的受益是排错：写出“剩余库存 = 上期库存 − 需求速率”时，一查量纲发现“件”与“件/天”不能相减，立刻补上时间步长 Δt。",
      "takeaway": "量纲正确不保证模型一定对，但量纲对不上，模型一定错。把单位检查当成建模第一步，能拦下大量低级公式与代码错误。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把“百分比”与“小数”混用（如年利率填 5 而不是 0.05），量纲都无量纲却差了 100 倍。",
      "在 exp(−k·t) 里把 t 从秒改成小时却忘了同步换算衰减率 k 的单位（s^−1 → h^−1）。"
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
          "sym": "S(t), I(t), R(t)",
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
      "reasoning": "显式欧拉法步长过大时会发生数值不稳定甚至算出负人数（如 S < 0 或 I 剧烈震荡），这是纯粹的数值离散失败而非真实疫情规律；应缩小步长（如 Δt ≤ 0.1 天）或改用四阶龙格–库塔（RK4）并做步长减半复核。"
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
      "expr": "\\mathbb{P}(X_{t+1} = j \\mid X_t = i, X_{t-1}, \\dots, X_0) = P_{ij},\\quad \\sum_{j=1}^K P_{ij} = 1,\\quad \\pi^{(t)} = \\pi^{(0)} P^t,\\quad \\pi^* P = \\pi^*",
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
      "body": "1946 年，数学家 Stanislaw Ulam 在病后休养玩单人纸牌（Solitaire）时想到：与其费力用组合公式硬算赢牌概率，不如直接玩一百局统计胜率——这个念头很快被他和 John von Neumann、Nicholas Metropolis 用来在早期电子计算机 ENIAC 上模拟核反应中的中子随机扩散。因为项目涉密，Metropolis 借 Ulam 叔叔常去的摩纳哥蒙特卡洛赌场为其起代号，并于 1949 年与 Ulam 在《Journal of the American Statistical Association》联名发表奠基论文《The Monte Carlo Method》。",
      "source": "Nicholas Metropolis & Stanislaw Ulam (1949), \"The Monte Carlo Method\", Journal of the American Statistical Association, Vol. 44, No. 247, pp. 335–341."
    },
    "formula": {
      "expr": "\\hat{\\mu}_N = \\frac{1}{N}\\sum_{k=1}^N g(X^{(k)}),\\qquad \\mathrm{SE}(\\hat{\\mu}_N) = \\frac{s_g}{\\sqrt{N}},\\qquad \\hat{p}_N = \\frac{1}{N}\\sum_{k=1}^N \\mathbf{1}\\{g(X^{(k)}) > \\tau\\}",
      "symbols": [
        {
          "sym": "X^{(k)}",
          "meaning": "从输入变量的联合分布独立抽取的第 k 组随机样本（可为多维相关随机向量）",
          "scale": "需与真实物理/业务口径一致；若输入变量彼此相关，必须抽联合分布而非各自独立抽样"
        },
        {
          "sym": "N, \\mathrm{SE}(\\hat{\\mu}_N)",
          "meaning": "模拟次数 N 与蒙特卡洛标准误（s_g 为输出样本标准差）",
          "scale": "误差按 1/√N 收敛：想把估计误差减半，样本量必须扩大到 4 倍"
        },
        {
          "sym": "\\hat{p}_N",
          "meaning": "输出超过风险阈值 τ 的超限概率估计（如工期延误率、破产概率）",
          "scale": "无量纲概率 ∈ [0, 1]；极端小概率事件（如 10^−4）直接粗抽方差极大，需重要性抽样等方差缩减技术"
        }
      ],
      "conditions": "成立前提：随机数生成器质量可靠且各次独立抽样服从真实联合分布（含输入相关性与尾部形态），期望方差有限以保证收敛速率 O(1/√N)；报告必须附样本量 N、随机种子与模拟标准误。"
    },
    "boundaries": {
      "useWhen": [
        "模型包含多维随机输入与非线性传递规则（如项目工期网络、金融组合风险、复杂物理积分），解析求分布几乎不可能",
        "不仅关心平均值，更关心 95% 分位数、极端超限概率与尾部风险区间",
        "输入维度高（d > 5），传统网格数值积分遭遇维数灾难，而蒙特卡洛收敛阶 O(N^−1/2) 与维度无关"
      ],
      "avoidWhen": [
        "存在简洁精确的解析公式或 1–2 维光滑积分（高斯求积/辛普森法用几十个点就能远超百万次随机抽样精度）",
        "未核实输入变量的分布族与相关性就直接拍脑袋套“独立正态分布”，结果只是把错误假设放大了一万遍",
        "需要估计 10^−5 量级的罕见灾难概率却只跑 1,000 次朴素模拟（几乎必然得出“0 次发生”的虚假安全感）"
      ],
      "compareWith": [
        {
          "targetId": "scenarios",
          "targetName": "情景分析与误差传播",
          "diff": "情景分析挑“基准/乐观/悲观”少数几个典型组合做压力测试；蒙特卡洛给输入赋予完整概率分布，直接输出连续风险分布。"
        },
        {
          "targetId": "convergence",
          "targetName": "大数定律与模拟误差",
          "diff": "大数定律保证蒙特卡洛均值收敛，中心极限定理给出 ±1.96·s/√N 的误差漏斗，两者共同决定 N 要抽多大。"
        },
        {
          "targetId": "bootstrap",
          "targetName": "Bootstrap 自助法",
          "diff": "Bootstrap 是对已有观测样本做有放回重抽样以估计统计量不确定性；蒙特卡洛是从设定好的参数模型/分布生成新随机输入。"
        }
      ]
    },
    "coreCase": {
      "title": "结构抗力-荷载超限风险 P(R < S)：相关性假设如何改写尾部失效率？",
      "setup": "在实验室同源的工程可靠性场景中，结构抗力 R ~ N(100, 12²) 与外部荷载 S ~ N(80, 10²) 联合抽样，评估失效率 P(R < S)。若错误假设二者独立（r = 0），真实超限概率约为 10.02%；若二者呈同向正相关（默认 r = 0.55，如强荷载区同步采用加强设计），抗力与荷载差值方差收窄，失效率降至 2.94%；反之若呈负相关（r = −0.50，极端环境下荷载升高伴随抗力退化），失效率飙升至 14.73%。实验室同时以“单位圆面积估计 π/4 ≈ 0.7854”展示多组随机种子的 ±1.96σ/√N 收敛包络。",
      "takeaway": "蒙特卡洛的可信度不仅取决于样本量 N，更取决于输入联合分布与相关性假设是否贴合实际；每次报告必须同时写清样本量 N、随机种子、多组运行均值±标准差与模拟误差带。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "只报一个点估计（如“平均利润 12.3 万”），既不给模拟标准误也不固定随机种子，结果无法复现。",
      "把现实中高度正相关的风险因子当独立变量抽样，严重低估尾部同时爆雷的概率。",
      "想把误差缩小 10 倍却忘了需要 100 倍样本量，或未尝试对偶变量/拉丁超立方抽样降低方差。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）在工程成本蒙特卡洛模拟中，发现超预算概率的 95% 误差带过宽，于是有人把模拟次数从 N = 10,000 增加到 N = 1,000,000，却依然保留了“两项成本相互独立”的错误假设。结果的可信度提高了吗？",
      "reasoning": "没有提高，反而给出了一个“极高精度但方向错误”的误导结果（决策风险变差）。把 N 扩大 100 倍只能把随机抽样标准误缩小 10 倍，无法消除忽略变量相关性带来的模型设定偏差（例如在主案例抗力-荷载情景中，当真实相关系数为 r = −0.50 时，实际失效率 14.73% 仍会被独立假设低估在 10.02%）。"
    }
  },
  "queuing-theory": {
    "id": "queuing-theory",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "哥本哈根电话交换机：排队为什么会在 85% 利用率附近突然爆炸？",
      "body": "1909 年，丹麦数学家 Agner Krarup Erlang 在哥本哈根电话公司工作期间，为回答“一条中继线配多少部交换机才不会让通话频繁占线”，发表论文《The Theory of Probabilities and Telephone Conversations》，首次证明随机呼入服从泊松分布并创立排队论。半个世纪后，John D. C. Little 在 1961 年《Operations Research》中给出跨越分布假设的普适恒等式 L = λW（Little 定律），成为所有服务系统排班与容量规划的基石。",
      "source": "Agner Krarup Erlang (1909), \"The Theory of Probabilities and Telephone Conversations\", Nyt Tidsskrift for Matematik; John D. C. Little (1961), \"A Proof for the Queuing Formula: L = λW\", Operations Research, Vol. 9, No. 3, pp. 383–387."
    },
    "formula": {
      "expr": "L = \\lambda W,\\quad L_q = \\lambda W_q,\\quad W = W_q + \\frac{1}{\\mu};\\qquad \\text{M/M/1 稳态}(\\rho=\\tfrac{\\lambda}{\\mu}<1):\\; W_q = \\frac{\\rho}{\\mu(1 - \\rho)}",
      "symbols": [
        {
          "sym": "\\lambda, \\mu",
          "meaning": "有效到达率与单服务台服务率（1/μ 为平均单次服务时长）",
          "scale": "必须同时间单位（如 人/分钟 或 单/小时）；多服务台 c 个窗口时利用率为 ρ = λ / (cμ)"
        },
        {
          "sym": "L, L_q",
          "meaning": "系统内平均总人数（含正在接受服务者）与队列中平均等待人数（不含正在服务者）",
          "scale": "单位为「人/件」；口径切忌混用，L = L_q + λ/μ"
        },
        {
          "sym": "W, W_q, \\rho",
          "meaning": "平均在系统逗留时间、平均纯排队等待时间与系统利用率",
          "scale": "W 与 W_q 同 λ 的时间单位；当 ρ → 1− 时，分母 (1 − ρ) → 0 导致等待时间呈曲棍球棒式非线性激增"
        }
      ],
      "conditions": "成立前提：Little 定律 L = λW 仅要求系统长期稳态（到达率等于离开率），不限分布形态；但 M/M/1 解析式 W_q = ρ / [μ(1−ρ)] 严格要求泊松到达、指数服务、单服务台且系统利用率 ρ = λ/μ < 1（ρ ≥ 1 时稳态不存在，队长无限发散）。"
    },
    "boundaries": {
      "useWhen": [
        "需要快速估算食堂窗口、门诊挂号、客服坐席、服务器线程池在不同到达强度下的平均队长与等待时间",
        "用 Little 定律 L = λW 核对观测数据口径是否自洽（不要求泊松到达或指数服务，只要系统稳态且无中途丢失即可）",
        "向决策者直观解释为何“不能按 99% 利用率排班”，必须留出抗随机波动的容量缓冲"
      ],
      "avoidWhen": [
        "系统处于明显非稳态高峰冲击（如午休 12:00–12:20 短时到达率 λ > cμ 持续积压），稳态 M/M/c 公式会直接失效（分母 ≤ 0），需改用流体近似或离散事件仿真",
        "存在大量耐心耗尽中途离开（放弃/止步）、多级串联排队或复杂优先级抢占规则，经典闭式公式不再适用",
        "只靠平均值 L、W 回答“90% 的顾客能否在 5 分钟内排到”——分位数保证必须看等待时间分布或仿真输出"
      ],
      "compareWith": [
        {
          "targetId": "discrete-events",
          "targetName": "离散事件仿真",
          "diff": "排队论闭式公式几秒出解析敏感性曲线，但依赖平稳与简化分布；遇到时变高峰、复杂排班与放弃行为时改用离散事件仿真。"
        },
        {
          "targetId": "poisson",
          "targetName": "泊松计数与指数等待",
          "diff": "泊松到达与指数服务时长正是 M/M/c 排队模型里两个 “M”（Memoryless）的直接概率基础。"
        },
        {
          "targetId": "markov-chain",
          "targetName": "马尔可夫链",
          "diff": "M/M/1 与 M/M/c 的稳态队长公式全部由连续时间生灭马尔可夫链的局部平衡方程推导而来。"
        }
      ]
    },
    "coreCase": {
      "title": "食堂窗口利用率从 70% 升到 92%，排队时间为何飙升近 5 倍？",
      "setup": "在实验室同源的单窗口食堂场景中，服务率 μ = 20 人/小时（c = 1）。常规时段到达率 λ = 14 人/小时（ρ = 0.70）时，M/M/1 平均排队等待时间 W_q = 0.117 小时（7.0 分钟）、平均排队人数 L_q = 1.63 人、系统总人数 L = 2.33 人；午高峰来客仅增至 λ = 18.4 人/小时（ρ = 0.92），平均等待时间瞬间飙升至 W_q = 0.575 小时（34.5 分钟，约为常规的 4.93 倍！），平均排队人数跃至 10.58 人（系统总人数 11.50 人）。若进一步超载至 ρ = 1.10，稳态公式发散、队列持续积压。",
      "takeaway": "排队系统的核心反直觉规律是 1/(1 − ρ) 非线性拐点：利用率一旦越过 80%–85%，哪怕客流只增加一点点，等待时间也会剧烈放大；分析时务必把“排队中（L_q, W_q）”和“在系统中（L, W）”分开记账，并在 ρ ≥ 1 时停止套用稳态公式。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把“在系统人数 L”与“排队人数 L_q”混用，用 L = λW_q 算出自相矛盾的吞吐量。",
      "忽视到达率 λ 必须取“实际进入系统的有效到达率”，把被满员拒之门外的顾客也算进 λ。",
      "在 λ ≥ cμ 的过载时段强行套用稳态 M/M/c 公式，得出负数等待时间却未察觉前提已破。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）沿用主案例中单通道速率 μ = 20 人/小时，若午高峰短时突增至 λ = 21 人/小时（ρ = 1.05）。此时把 ρ = 1.05 代入 M/M/1 稳态公式 W_q = ρ / [μ(1 − ρ)] 会算出什么？",
      "reasoning": "会算出荒谬的负数 −1.05 小时——实际上当 ρ ≥ 1 时稳态根本不存在，该公式未定义！此时到达速率持续超过服务速率，队列会随时间线性无限增长，必须改用瞬态/有限时段排队分析或立即增开通道使 ρ < 1。"
    }
  }
}
