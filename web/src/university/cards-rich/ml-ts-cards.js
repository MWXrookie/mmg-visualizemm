// 大学知识卡片富内容模块：回归与解释（第 6 章）、机器学习与模型验证（第 7 章）、时间序列与预测（第 8 章）
// 严格遵循《MMG 知识卡片板块全局设计总纲》三维自由区分原则、质量底线与真实史源核查。

export const RICH_CARDS_ML_TS = {
  "linear-regression": {
    "id": "linear-regression",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "从“向平庸回归”到最小二乘直线",
      "body": "“回归（Regression）”一词并非源于几何拟合，而是来自英国学者 Francis Galton 对遗传身高的统计观察：高个子父母的子女平均身高仍高于总体均值，但往往比父母更靠近人群平均值——Galton 将这种现象称为“向平庸回归（regression towards mediocrity）”。至于把散点拟合成直线的最小二乘法，则更早由 Legendre 与 Gauss 在天文轨道测算中提出，用于把观测误差的平方和压到最小。",
      "source": "Francis Galton (1886), \"Regression Towards Mediocrity in Hereditary Stature\", Journal of the Anthropological Institute, Vol. 15, pp. 246–263；Adrien-Marie Legendre (1805)；Carl Friedrich Gauss (1809)"
    },
    "formula": {
      "expr": "y_i = \\beta_0 + \\sum_{j=1}^{p} \\beta_j x_{ij} + \\varepsilon_i, \\qquad \\hat{\\boldsymbol{\\beta}} = \\arg\\min_{\\boldsymbol{\\beta}} \\sum_{i=1}^{n} \\Bigl(y_i - \\beta_0 - \\sum_{j=1}^{p} \\beta_j x_{ij}\\Bigr)^2",
      "symbols": [
        {
          "sym": "y_i",
          "meaning": "第 i 条观测的连续型响应变量实际值",
          "scale": "保持原始业务量纲（如万元、摄氏度），截距 β_0 与残差 ε_i 与之同量纲"
        },
        {
          "sym": "x_{ij}",
          "meaning": "第 i 条观测的第 j 个自变量取值",
          "scale": "各特征可保留原单位；若直接比较不同特征的斜率大小，需先统一量纲或标准化"
        },
        {
          "sym": "β_j",
          "meaning": "其余自变量保持不变时，x_j 每增加 1 个原单位对应的 y 条件均值变化",
          "scale": "单位为 [y 单位 / x_j 单位]；仅反映条件关联，不自动代表因果效应"
        },
        {
          "sym": "ε_i",
          "meaning": "模型未解释的随机误差项，经典推断假设其均值为 0、方差齐且相互独立",
          "scale": "与 y 同量纲；样本中的对应量是拟合残差 e_i = y_i - ŷ_i"
        }
      ],
      "conditions": "成立前提：目标与特征满足近似线性可加关系，设计矩阵列满秩（无完全多重共线性且 n > p + 1）；若需经典 t/F 检验推断，还须满足误差项独立、零均值、同方差且无极端高杠杆污染。"
    },
    "boundaries": {
      "useWhen": [
        "目标变量为连续数值，且散点图或领域知识表明条件均值随自变量近似线性变化",
        "不仅需要预测数值，还需要解释单个因素在控制其他变量后的边际变化方向与置信区间",
        "样本量明显大于自变量个数（通常 n 远大于 p），且特征之间无严重多重共线性"
      ],
      "avoidWhen": [
        "响应变量是二分类（0/1）、有序等级或含大量零值的非负计数，直接套用线性回归会出现越界概率或异方差",
        "自变量与响应之间存在明显弯曲、阈值突变或高阶交互，且未引入多项式、样条或变换",
        "存在极端异常观测或强共线性特征，最小二乘平方损失会被单个高杠杆点剧烈拉偏"
      ],
      "compareWith": [
        {
          "targetId": "correlation",
          "targetName": "相关性分析",
          "diff": "相关系数只对称度量两变量线性关联的强弱与方向，不区分自变量与因变量，也不给出预测方程和边际变化量。"
        },
        {
          "targetId": "ridge",
          "targetName": "共线性、岭回归与 Lasso",
          "diff": "当特征高度相关或维度接近样本量时，普通最小二乘方差剧增甚至不可逆；岭回归与 Lasso 通过引入惩罚项换取更稳定的系数与预测。"
        },
        {
          "targetId": "logistic",
          "targetName": "逻辑回归 Logistic",
          "diff": "线性回归预测无界连续均值，逻辑回归通过对数优势把线性组合映射到 (0, 1) 概率区间，用于二分类事件。"
        }
      ]
    },
    "coreCase": {
      "title": "区域供暖能耗与室外温差、建筑面积的关系建模",
      "setup": "采集 60 栋教学楼在冬季同一周的日均供暖能耗 y（kWh）、室内外温差 x_1（℃）与建筑面积 x_2（千平方米）。单看温差时斜率看似偏大，但把建筑面积一起放入多元回归后，可分别读出“同面积下每降温 1℃ 多耗多少电”与“同温差下每增千平方米多耗多少电”。",
      "takeaway": "截距 β_0 对应 x_1 = 0, x_2 = 0 时的外推值，在实际物理范围之外不应硬给业务解释；真正决定模型是否可靠的，是拟合后的残差图与样本外预测表现，而不是单纯追求训练集 R² 接近 1。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把“R² 高”等同于“因果成立”或“外推准确”：在训练区间内拟合很好，一旦超出历史自变量范围线性假设可能迅速失效。",
      "直接按未标准化的 β_j 数值大小排“特征重要性”：把面积单位从平方米换成千平方米，斜率立刻放大 1000 倍，但变量作用并未改变。",
      "忽略遗漏变量（混杂因素）：漏掉与 x 和 y 同时相关的关键因素时，估计出的斜率会吸收混杂偏差，甚至反转符号。"
    ],
    "hasLab": true,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "infeasible",
      "prompt": "（选做·可跳过）在供暖能耗回归中，同时把“室内外温差（℃）”和“室内外温差（℉ = 1.8×℃）”两列都放进普通最小二乘模型，(X^T X)^{-1} 会发生什么？",
      "reasoning": "两列存在精确线性相关（完全多重共线性），设计矩阵 X 降秩，X^T X 奇异不可逆，OLS 唯一闭式解不存在（不可行/不唯一）。建模前必须删除冗余单位换算列，或对强相关特征改用正则化。"
    }
  },
  "residual": {
    "id": "residual",
    "depth": "medium",
    "entryAngle": "counterexample",
    "origin": {
      "title": "Anscombe 四重奏与 Cook 距离的警示",
      "body": "1973 年，统计学家 Francis Anscombe 构造了四组著名数据集：它们的均值、方差、相关系数、回归直线方程与 R² 在两位小数内完全相同，但画成散点图却分别是线性、抛物线、单点异常拉偏与垂直簇加单杠杆点。四年后，R. Dennis Cook 提出用“删去第 i 个点后全体拟合值的综合变化”来量化单个观测的影响力（Cook 距离），使残差诊断从肉眼看图走向可量化复核。",
      "source": "Francis J. Anscombe (1973), \"Graphs in Statistical Analysis\", The American Statistician, Vol. 27, No. 1, pp. 17–21；R. Dennis Cook (1977), \"Detection of Influential Observation in Linear Regression\", Technometrics, Vol. 19, No. 1, pp. 15–18"
    },
    "formula": {
      "expr": "e_i = y_i - \\hat{y}_i, \\qquad h_{ii} = \\bigl[\\mathbf{X}(\\mathbf{X}^\\top \\mathbf{X})^{-1}\\mathbf{X}^\\top\\bigr]_{ii}, \\qquad D_i = \\frac{r_i^2}{p+1}\\cdot\\frac{h_{ii}}{1 - h_{ii}}",
      "symbols": [
        {
          "sym": "e_i",
          "meaning": "第 i 个样本的原始残差（实际值减拟合值）",
          "scale": "与 y 同量纲；正值代表模型低估，负值代表模型高估"
        },
        {
          "sym": "r_i",
          "meaning": "标准化残差 e_i / (s √(1 - h_{ii}))",
          "scale": "无量纲；|r_i| > 2 或 3 常提示纵向偏离较大的离群点"
        },
        {
          "sym": "h_{ii}",
          "meaning": "第 i 个样本在自变量空间中的杠杆值，取值在 [1/n, 1]",
          "scale": "无量纲，全体样本之和等于含截距在内的参数个数 p+1；远高于 2(p+1)/n 时表示自变量位置偏远"
        },
        {
          "sym": "D_i",
          "meaning": "Cook 距离，综合残差大小与杠杆值衡量删除第 i 点对所有预测值的整体改动（分母 p+1 为含截距参数总数）",
          "scale": "无量纲非负数；D_i 明显大于 4/n 或接近 1 时需逐条核查数据来源与敏感性"
        }
      ],
      "conditions": "成立前提：适用于已拟合线性回归的样本内诊断，要求设计矩阵 X 列满秩且 h_ii < 1（若 h_ii = 1 则该点单独决定拟合值，1 − h_ii = 0 导致 Cook 距离未定义）；公式中 p+1 表示含截距在内的参数总数。"
    },
    "boundaries": {
      "useWhen": [
        "完成线性或广义回归拟合后，检验是否存在非线性遗漏、异方差、时间自相关或高影响力异常点",
        "评估某个极端记录是否主导了回归斜率，需要在报告中并列展示“保留 vs 剔除”敏感性对照"
      ],
      "avoidWhen": [
        "把残差诊断当成“自动删点刷高 R²”的工具——删除真实高杠杆观测会人为掩盖风险并虚报拟合精度",
        "面对非连续或高度离散响应（如 0/1 逻辑回归），照搬原始普通残差 e_i 的正态 Q-Q 图，应改用偏差残差或校准图"
      ],
      "compareWith": [
        {
          "targetId": "residual-basics",
          "targetName": "残差",
          "diff": "残差卡片聚焦单条记录 y - ŷ 的符号与大小含义；残差诊断把全体残差放到图与杠杆指标中系统排查结构缺陷。"
        },
        {
          "targetId": "outliers",
          "targetName": "稳健异常检测 IQR / MAD",
          "diff": "IQR/MAD 只看单变量分布边缘是否极端；影响点诊断关注的是该点在“回归关系”上是否扭曲斜率。"
        },
        {
          "targetId": "interaction",
          "targetName": "交互项、多项式与变换",
          "diff": "残差对拟合值图出现 U 形或喇叭口时，下一步往往通过加入二次项、交互项或对数变换来修正模型结构。"
        }
      ]
    },
    "coreCase": {
      "title": "单条录入错误的高杠杆门店如何把广告回报斜率拉翻",
      "setup": "某连锁品牌拟合 45 家门店的月广告投入与营收增长关系，整体 R² 为 0.78。检查残差对拟合值图与 Cook 距离时，发现 44 家门店投入集中在 1–6 万元，唯有第 19 号店因把“年度预算 32 万元”误录为单月投入，杠杆值 h_{19,19} ≈ 0.89、Cook 距离 D_{19} = 2.9。核实并更正该笔录入后，斜率变化超过 40%。",
      "takeaway": "高杠杆点本身的原始残差 e_i 反而可能很小，因为它把整条回归线都拉向了自己；仅看“残差最大是谁”容易漏掉真正扭曲模型的高杠杆影响点，必须同时查看杠杆值与 Cook 距离。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把“异常值”不经核实直接删除：若高杠杆点来自真实大客户或极端天气，删点会让模型在真正需要预警的区间完全失灵。",
      "只看残差直方图而不画“残差 vs 拟合值”散点图：弯曲趋势与异方差在直方图里常被平均掉，但在散点图上一眼可见。",
      "按时间顺序采集的数据忘记画“残差 vs 时间”图：残差连续同号意味着存在未建模的时间自相关，标准误会被严重低估。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）在含分类哑变量的线性回归中，某一类门店（如“机场旗舰店”）在样本里恰好只有 1 条记录。拟合后该样本的杠杆值 h_ii 和 Cook 距离 D_i 会出现什么情况？",
      "reasoning": "该哑变量列仅在这一条记录上为 1，回归线会精确穿过该点使残差 e_i = 0、杠杆值 h_ii = 1。此时 Cook 距离分母 1 − h_ii = 0，D_i 未定义——这说明单样本类别缺乏自由度做残差诊断，应合并稀疏类别或检查样本覆盖。"
    }
  },
  "ridge": {
    "id": "ridge",
    "depth": "deep",
    "entryAngle": "problem",
    "origin": {
      "title": "病态矩阵里的系数爆炸与“岭 / 套索”的几何解法",
      "body": "在化工工艺回归中，温度、压力与进料浓度高度相关，导致 X^T X 近似奇异，普通最小二乘求出的系数动辄正负相抵、微小噪声就能让系数翻号。1970 年，Arthur Hoerl 与 Robert Kennard 提出在 X^T X 对角线上加一道正“岭” λI（即 L2 惩罚，Ridge Regression），以引入可控小偏差换取方差大幅下降。1996 年，Robert Tibshirani 提出将平方惩罚换成绝对值惩罚（L1，Lasso：Least Absolute Shrinkage and Selection Operator），利用菱形约束在坐标轴上的尖角，把冗余特征系数精确压到 0。",
      "source": "Arthur E. Hoerl & Robert W. Kennard (1970), \"Ridge Regression: Biased Estimation for Nonorthogonal Problems\", Technometrics, Vol. 12, No. 1, pp. 55–67；Robert Tibshirani (1996), \"Regression Shrinkage and Selection via the Lasso\", Journal of the Royal Statistical Society: Series B, Vol. 58, No. 1, pp. 267–288"
    },
    "formula": {
      "expr": "\\hat{\\boldsymbol{\\beta}}_{\\mathrm{Ridge}} = \\arg\\min_{\\boldsymbol{\\beta}} \\Bigl\\{\\sum_{i=1}^{n}(y_i - \\beta_0 - \\mathbf{x}_i^\\top \\boldsymbol{\\beta})^2 + \\lambda\\sum_{j=1}^{p}\\beta_j^2\\Bigr\\}, \\qquad \\hat{\\boldsymbol{\\beta}}_{\\mathrm{Lasso}} = \\arg\\min_{\\boldsymbol{\\beta}} \\Bigl\\{\\sum_{i=1}^{n}(y_i - \\beta_0 - \\mathbf{x}_i^\\top \\boldsymbol{\\beta})^2 + \\lambda\\sum_{j=1}^{p}|\\beta_j|\\Bigr\\}",
      "symbols": [
        {
          "sym": "β_j (j ≥ 1)",
          "meaning": "各特征的回归系数（截距 β_0 不纳入惩罚项）",
          "scale": "惩罚前必须对特征做标准化 z_{ij} = (x_{ij} - μ_j) / σ_j（且仅用训练折的 μ_j, σ_j），否则量纲大的特征会被不公平地过度或过轻惩罚"
        },
        {
          "sym": "λ ≥ 0",
          "meaning": "正则化惩罚强度超参数，控制“贴合训练数据”与“压缩系数幅度”之间的权衡",
          "scale": "无固定通用数值，依赖样本量 n 与目标量级；λ = 0 退化为最小二乘，λ → ∞ 所有 β_j → 0，需由交叉验证在对数网格上选取"
        },
        {
          "sym": "Σ β_j^2 (L2)",
          "meaning": "系数的平方和惩罚，对应圆形/球形约束域",
          "scale": "可微且严格凸，倾向把高度相关特征的权重平均摊薄、连续收缩但几乎不精确归零"
        },
        {
          "sym": "Σ |β_j| (L1)",
          "meaning": "系数的绝对值和惩罚，对应菱形/多面体约束域",
          "scale": "在坐标轴处存在尖角，能在 λ 增大时把弱特征系数精确截断为 0，实现稀疏特征筛选"
        }
      ],
      "conditions": "成立前提：施加惩罚前必须仅在训练折上完成特征标准化（截距 β_0 不惩罚），否则惩罚结果依赖量纲；λ ≥ 0 为超参数，须通过交叉验证在对数网格上选取，且正则化系数有收缩偏差，不可直接套用 OLS 无偏 t 检验。"
    },
    "boundaries": {
      "useWhen": [
        "特征数量多或特征间存在明显多重共线性（如 VIF 偏高、多个传感器/指标高度同步），普通最小二乘系数剧烈抖动",
        "所有候选特征都可能贡献一部分信号且需要稳定预测时，优先考察岭回归（L2 连续收缩）",
        "预期真正起作用的驱动因素只占少数、需要可解释的精简变量集合时，优先考察 Lasso（L1 稀疏截断）或两者折中的弹性网（Elastic Net）"
      ],
      "avoidWhen": [
        "未对特征做标准化就直接施加 L1/L2 惩罚——此时惩罚结果会随单位换算（如米改厘米）而彻底改变",
        "需要传统的无偏系数与经典 OLS 置信区间做精确统计推断——正则化估计天然带有收缩偏差，不能直接套用普通 t 检验 p 值",
        "特征与目标之间存在强烈非线性关系而未做特征展开，此时应换用树模型或核方法，而不是指望线性正则化解决欠拟合"
      ],
      "compareWith": [
        {
          "targetId": "linear-regression",
          "targetName": "线性回归",
          "diff": "OLS 追求训练残差平方和最小且无偏，但在共线性下估计方差爆炸；岭回归与 Lasso 主动引入少量偏差来换取更低的样本外均方误差。"
        },
        {
          "targetId": "pca",
          "targetName": "主成分分析 PCA",
          "diff": "PCA 是无监督地按输入方差合成正交新坐标，不看目标 y；岭回归与 Lasso 在监督目标 y 的引导下直接收缩原始特征系数。"
        },
        {
          "targetId": "validation",
          "targetName": "训练、验证、测试与交叉验证",
          "diff": "惩罚强度 λ 不能靠训练集误差决定（训练集上 λ = 0 永远误差最小），必须借助交叉验证在验证折上寻找泛化最优区间。"
        }
      ]
    },
    "coreCase": {
      "title": "高共线性双特征收缩（ρ = 0.85）：L1 稀疏截断 vs L2 连续收缩",
      "caseKind": "teaching-simulation",
      "setup": "（教学数值模拟，与配套正则化实验室默认预设同源）考察两项高度共线的标准化特征（相关系数 ρ = 0.85），真实回归系数为 β* = (2.2, 0.8)。无惩罚 OLS（λ = 0）在微小噪声下出现剧烈系数膨胀与异号翻转，估计值偏离至 (3.67, −0.67)；在实验室内置样本缩放口径下施加惩罚 λ = 1.5 后，L2 岭回归把系数平滑拉回 (1.87, 0.63)，而 L1 Lasso 利用菱形约束顶点直接将较弱特征精确截断为 0，得到稀疏解 (2.73, 0)。推广到高维多传感器回归时，同样呈现 L2 群体分摊与 L1 稀疏筛变量的分野。",
      "takeaway": "选择 L1 还是 L2 本质上是“稀疏可解释性”与“相关特征稳定分摊”之间的权衡；进入配套正则化实验室拖动 λ 与 ρ，可直接观察 OLS 翻号、L2 圆形平滑收缩与 L1 菱形顶点精确归零的几何分叉。"
    },
    "pitfalls": [
      "把“Lasso 选出来的变量”当成唯一正确的因果变量：当两个特征高度相关时，换一组随机抽样，Lasso 可能选中另一个而把原来那个压到 0。",
      "先对全量数据标准化再切分交叉验证折：这会把验证折的均值和方差泄露进训练集，高估调参后的真实泛化表现。",
      "误把截距 β_0 也一起放进惩罚项，导致预测均值被硬生生往 0 拉偏。"
    ],
    "hasLab": true,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）在配套正则化实验室中把特征共线性降到近乎正交（ρ = 0.10），同时把惩罚强度一路拉高到 λ = 6.0，与 OLS 相比 L1/L2 的预测误差会变好还是变差？",
      "reasoning": "会变差。当特征近乎正交（ρ = 0.10）时，OLS 本身方差已经很低且无偏；此时施加过强的 λ = 6.0 惩罚会把真实信号系数 β* = (2.2, 0.8) 强行压向 0，引入远超方差降幅的收缩偏差，导致总体预测误差上升。"
    }
  },
  "logistic": {
    "id": "logistic",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "从人口增长 S 曲线到二元事件的对数优势回归",
      "body": "“Logistic”一词最早来自比利时数学家 Pierre François Verhulst（1838）描述受环境容量限制的人口 S 形增长曲线。1944 年，生物统计学家 Joseph Berkson 将这条 S 曲线引入生物测定实验，并把对数优势 log(p / (1 - p)) 命名为 logit；1958 年，David R. Cox 系统建立了二元序列的逻辑回归框架，用极大似然估计替代最小二乘，奠定了现代分类概率建模的基石。",
      "source": "Pierre François Verhulst (1838)；Joseph Berkson (1944), \"Application of the Logistic Function to Bio-Assay\", JASA, Vol. 39；David R. Cox (1958), \"The Regression Analysis of Binary Sequences\", JRSS-B, Vol. 20, No. 2, pp. 215–242"
    },
    "formula": {
      "expr": "\\operatorname{logit}(p_i) = \\ln\\frac{p_i}{1 - p_i} = \\beta_0 + \\mathbf{x}_i^\\top \\boldsymbol{\\beta}, \\qquad p_i = \\frac{1}{1 + e^{-(\\beta_0 + \\mathbf{x}_i^\\top \\boldsymbol{\\beta})}}",
      "symbols": [
        {
          "sym": "p_i",
          "meaning": "给定特征 x_i 时事件发生（y_i = 1）的条件概率",
          "scale": "严格落在开区间 (0, 1) 内，无量纲"
        },
        {
          "sym": "p_i / (1 - p_i)",
          "meaning": "事件发生的优势（Odds）",
          "scale": "非负无量纲；例如 p = 0.75 时优势为 3（3:1），不是概率本身"
        },
        {
          "sym": "β_j",
          "meaning": "其余特征固定时，x_j 每增 1 单位对应的对数优势变化；e^{β_j} 为条件优势比（OR）",
          "scale": "β_j 单位为 [1 / x_j 单位]；对应的概率增幅是非线性的，在 p = 0.5 附近最陡，在 p 接近 0 或 1 时趋缓"
        },
        {
          "sym": "L(β)",
          "meaning": "对数似然函数 Σ [y_i ln p_i + (1 - y_i) ln(1 - p_i)]（等价于最小化交叉熵损失）",
          "scale": "无闭式解，通过牛顿-拉夫逊（IRLS）或梯度优化迭代求解"
        }
      ],
      "conditions": "成立前提：因变量为二元独立观测 y_i ∈ {0,1}，对数优势与特征近似线性；若两类样本在特征空间完全线性可分，极大似然系数将发散至 ±∞（无有限解），须加入正则化惩罚。"
    },
    "boundaries": {
      "useWhen": [
        "结果是二元事件（违约/未违约、患病/健康、流失/留存），需要输出可解释、经过校准的发生概率而不仅是硬标签",
        "希望量化各风险因素的条件优势比（Odds Ratio），且对数优势与特征大致呈线性（或可经变换近似线性）关系"
      ],
      "avoidWhen": [
        "两类样本在特征空间中可被线性超平面“完全分离”——此时标准极大似然系数会发散到无穷大，需加入 L2/L1 正则化",
        "正负类边界呈高度非线性环状或复杂高阶交互，且未构造交互/样条特征",
        "结果是稀有事件发生次数或连续数值，应分别考虑泊松回归或线性回归"
      ],
      "compareWith": [
        {
          "targetId": "linear-regression",
          "targetName": "线性回归",
          "diff": "线性回归直接拟合连续均值且误差方差齐；逻辑回归拟合对数优势并用伯努利似然估计，保证输出概率恒在 (0, 1)。"
        },
        {
          "targetId": "classification",
          "targetName": "混淆矩阵与分类指标",
          "diff": "逻辑回归输出的是连续概率 p_i；把概率切成 0/1 决策标签时，必须结合业务误报与漏报代价，借助混淆矩阵与 ROC/PR 曲线确定阈值。"
        },
        {
          "targetId": "decision-tree",
          "targetName": "决策树、随机森林与梯度提升",
          "diff": "逻辑回归边界平滑、概率校准好且系数易解释；树集成能自动捕获非线性与高阶交互，但单看特征重要性难以读出方向与优势比。"
        }
      ]
    },
    "coreCase": {
      "title": "设备预警概率建模与决策阈值分离",
      "setup": "某风电场收集 1200 台次传感器的轴承温升 x_1（℃）与振动均方根 x_2（mm/s），预测未来 7 天内是否发生故障（y ∈ {0, 1}，历史故障率 4%）。拟合逻辑回归得到温升系数 β_1 = 0.22（每升高 1℃，故障优势乘以 e^{0.22} ≈ 1.25）。",
      "takeaway": "同样的 +1℃ 温升，当基础故障概率为 2% 时只把概率推到约 2.5%，而当基础概率已是 50% 时会推到 55.5%。同时，不要机械套用 0.5 阈值——若漏检停机损失远高于巡检成本，应把预警阈值调低至如 0.12 并用验证集核对召回率与误报率。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把优势比（Odds Ratio）直接说成“概率变成了多少倍”：仅当事件非常稀少（p 极小）时优势比才近似等于相对风险比，高发事件下两者差异巨大。",
      "默认把 0.5 当作所有二分类问题的分类阈值：类别失衡或错判代价不对称时，0.5 往往把少数类全部漏掉。",
      "在样本存在完全分离或强共线性时不加正则化，导致系数极大且标准误爆炸。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）在小型故障数据集中，凡是轴承温升 > 35℃ 的设备全部发生了故障（y = 1），凡是 ≤ 35℃ 的全部正常（y = 0）。不加正则化直接跑极大似然逻辑回归会发生什么？",
      "reasoning": "这是“完全线性可分”情形。为了把两侧概率推向精确的 1 和 0，极大似然估计会把斜率 β_1 不断推向 +∞，迭代不收敛、系数与标准误发散（估计失败）。应改用带 L2 正则化的逻辑回归或 Firth 惩罚似然。"
    }
  },
  "validation": {
    "id": "validation",
    "depth": "medium",
    "entryAngle": "counterexample",
    "origin": {
      "title": "从“样本内完美”的幻觉到交叉验证理论奠基",
      "body": "只要把多项式阶数或树深度调得足够高，几乎任何训练集都能做到误差趋近于零，但这只是背下了噪声而非学会规律。1974 年，Mervyn Stone 系统提出交叉验证（Cross-Validation）用于模型选择与预测评估；次年 Seymour Geisser 独立提出“预测性样本重用（Predictive Sample Reuse）”框架，使“不靠训练集自评、而靠留出样本模拟未来”成为现代统计学习与机器学习的通用准则。",
      "source": "Mervyn Stone (1974), \"Cross-Validatory Choice and Assessment of Statistical Predictions\", JRSS-B, Vol. 36, No. 2, pp. 111–147；Seymour Geisser (1975), \"The Predictive Sample Reuse Method with Applications\", JASA, Vol. 70, No. 350, pp. 320–328"
    },
    "formula": {
      "expr": "\\mathrm{CV}_{(K)} = \\frac{1}{K}\\sum_{k=1}^{K} L\\bigl(y^{(k)},\\, \\hat{f}^{(-k)}(\\mathbf{X}^{(k)})\\bigr)",
      "symbols": [
        {
          "sym": "K",
          "meaning": "交叉验证的折数（常用 K = 5 或 10；K = n 时称留一法 LOOCV）",
          "scale": "正整数；K 越小偏差略大但计算快，K 越大训练折越接近全量但折间相关性上升"
        },
        {
          "sym": "f̂^{(-k)}",
          "meaning": "仅使用除第 k 折以外的训练数据（含所有预处理、缩放、插补与特征选择）拟合出的完整流水线",
          "scale": "严禁接触第 k 折的任何统计量，否则构成数据泄露"
        },
        {
          "sym": "L(y, ŷ)",
          "meaning": "与业务目标一致的样本外损失函数（如 RMSE、MAE、对数损失或 F1）",
          "scale": "与响应量纲或无量纲指标一致；汇报时建议同时给出 K 折均值与折间标准差"
        }
      ],
      "conditions": "成立前提：每折切分必须复刻真实部署时的数据独立边界（独立样本用分层 K 折，同体多行用分组 K 折，时序用前向滚动）；一切插补、标准化与特征选择必须严格封装在训练折内部以防泄露。"
    },
    "boundaries": {
      "useWhen": [
        "需要比较多个候选模型结构、选择超参数（如正则化 λ、树深度）或估计样本外泛化误差",
        "样本量有限，既想充分利用数据训练，又希望比单次随机切分更稳健地评估表现"
      ],
      "avoidWhen": [
        "数据带有明确时间先后且目标是预测未来——随机 K 折会让“未来数据”混进训练集预测“过去”，必须改用时间滚动回测",
        "同一受试者、门店或设备对应多条记录——随机切分会导致同一对象同时出现在训练折和验证折，必须改用分组交叉验证（Group K-Fold）",
        "反复根据测试集结果修改模型与特征，使测试集退化为变相验证集，丧失独立终审资格"
      ],
      "compareWith": [
        {
          "targetId": "backtest",
          "targetName": "滚动回测与预测误差",
          "diff": "交叉验证默认样本独立可交换；时间序列存在先后依赖，必须用只看历史、预测未来的滚动回测替代随机 K 折。"
        },
        {
          "targetId": "bootstrap",
          "targetName": "Bootstrap 自助法",
          "diff": "Bootstrap 通过有放回重抽样估计统计量的抽样分布与置信区间；交叉验证通过无放回留出折评估模型的样本外预测误差。"
        },
        {
          "targetId": "ridge",
          "targetName": "共线性、岭回归与 Lasso",
          "diff": "正则化负责约束模型复杂度，交叉验证负责客观选定约束强度 λ，两者通常在训练流水线内部配合使用。"
        }
      ]
    },
    "coreCase": {
      "title": "同一病患多次随访记录的“随机 K 折泄露”反例",
      "setup": "某医院有 120 位患者的 1200 条随访化验单，目标预测新入院患者是否发生并发症。若直接按行做随机 5 折交叉验证，模型在验证折上准确率高达 94%；但改为按患者 ID 分组切分（Group 5-Fold）后，准确率骤降至 76%——因为随机切分让模型记住了“同一位患者上周的指标”，而非学会了跨患者的泛化规律。",
      "takeaway": "切分方式必须忠实复刻“模型上线后面对未知数据的真实边界”：独立样本用分层 K 折，多行同体用分组 K 折，未来预测用时间前向切分，且所有插补、标准化、SMOTE 与特征筛选都必须封装在每一折的训练端内部。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "先对全体数据做缺失值均值插补、标准化或相关性筛选，再做交叉验证：这是最常见的数据泄露，会让验证分数虚高。",
      "在测试集上反复调参挑最高分：测试集只应在全部建模决策定稿后打开一次，用于报告最终泛化成绩。",
      "类别极度不平衡时使用普通随机 K 折而非分层 K 折（Stratified K-Fold），导致个别验证折里几乎没有正类样本。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）对 5 年月度用电负荷做未来 6 个月预测时，若直接用随机 5 折交叉验证挑出超参数，上线后的真实未来预测误差通常会怎样？",
      "reasoning": "会显著变差。随机 K 折把“未来的月份”放进训练集去预测“过去的相邻月份”，借助时间自相关造成严重前视泄露，选出的高复杂度模型在交叉验证上看似优秀，但面对真正未知的未来时段时泛化急剧恶化。"
    }
  },
  "classification": {
    "id": "classification",
    "depth": "light",
    "entryAngle": "counterexample",
    "origin": {
      "title": "从二战雷达信号检测到信息检索的 F 指标",
      "body": "ROC 曲线（Receiver Operating Characteristic，受试者工作特征）诞生于二战时期的雷达信号检测：操作员必须在“尽可能早发现来袭目标（真阳性率）”与“减少把鸟群误报成敌机（假阳性率）”之间权衡阈值。而在文本与信息检索领域，面对海量无关文档中的极少数相关结果，C. J. van Rijsbergen（1979）系统提出了综合精确率（Precision）与召回率（Recall）的调和平均指标 F-measure，成为不平衡分类评价的核心工具。",
      "source": "二战雷达信号检测理论与 James P. Egan (1975), Signal Detection Theory and ROC Analysis；C. J. van Rijsbergen (1979), Information Retrieval (2nd ed., Butterworths)"
    },
    "formula": {
      "expr": "\\mathrm{Precision} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}}, \\qquad \\mathrm{Recall} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}}, \\qquad F_1 = \\frac{2\\,\\mathrm{Precision}\\cdot\\mathrm{Recall}}{\\mathrm{Precision}+\\mathrm{Recall}}",
      "symbols": [
        {
          "sym": "TP, FP, FN, TN",
          "meaning": "混淆矩阵四格原始计数：真阳性、假阳性（误报）、假阴性（漏报）、真阴性",
          "scale": "非负整数计数；汇报比例指标前应先列出四格原始计数与正类占比"
        },
        {
          "sym": "Precision / Recall",
          "meaning": "精确率回答“报出的正例里多少是真的”，召回率回答“所有真实正例里找回了多少”",
          "scale": "无量纲，取值 [0, 1]；随决策阈值移动呈此消彼长关系"
        },
        {
          "sym": "ROC-AUC / PR-AUC",
          "meaning": "跨全部阈值汇总排序能力的曲线下面积",
          "scale": "无量纲 [0, 1]；正类极稀少时 ROC-AUC 易偏乐观，PR-AUC 对误报变化更敏感"
        }
      ],
      "conditions": "成立前提：所有指标基于给定分类阈值下的四格混淆矩阵计算，分母 TP+FP、TP+FN 须大于 0（若模型从不预测正类，则 TP+FP = 0 导致 Precision 与 F1 未定义）；比较不同模型时须保持同一业务代价口径。"
    },
    "boundaries": {
      "useWhen": [
        "需要评估二分类或多分类模型的实际业务损益，明确区分误报（FP）与漏报（FN）的不同代价",
        "面对类别不平衡数据（如欺诈、故障、罕见病），需要绕开“全猜多数类也能拿 99% 准确率”的陷阱"
      ],
      "avoidWhen": [
        "只汇报单一的 Accuracy（准确率）而不交代正类基准比例与四格计数",
        "模型输出概率将直接用于期望收益计算或风险定价——此时仅看排序指标 ROC-AUC 不够，还需检查概率校准（如 Brier 分数、校准曲线）"
      ],
      "compareWith": [
        {
          "targetId": "logistic",
          "targetName": "逻辑回归 Logistic",
          "diff": "逻辑回归负责产出连续概率估计，混淆矩阵与分类指标负责在选定阈值下衡量决策后果并比较不同模型。"
        },
        {
          "targetId": "bayesian",
          "targetName": "条件概率与贝叶斯公式",
          "diff": "精确率 P(真实为正 | 预测为正) 强烈依赖总体正类基础率（先验），即使灵敏度与特异度很高，在极低患病率下精确率仍可能很低。"
        }
      ]
    },
    "coreCase": {
      "title": "“99% 准确率”的零作用故障检测器",
      "setup": "某产线每 1000 件产品中有 10 件缺陷品（1%）。一个什么都不检、一律判为“合格”的傻瓜模型，四格计数为 TP = 0, FP = 0, FN = 10, TN = 990，准确率高达 99%，但召回率为 0%，F_1 为 0。",
      "takeaway": "选指标前先问业务痛点：宁可多人工复检也不能漏放危险品时，优先保高召回率；每次误报都会触发昂贵停机或骚扰用户时，则要严控精确率。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "在正负样本 1:99 的场景下只看 ROC-AUC：因为 TN 极其庞大，假阳性率 FP/(FP+TN) 看起来很小，哪怕误报数量已是真实正例的 10 倍。",
      "把 ROC-AUC 高等同于“输出概率准确”：把所有预测概率都除以 2，排序与 ROC-AUC 完全不变，但概率校准已经彻底失真。"
    ],
    "hasLab": false
  },
  "decision-tree": {
    "id": "decision-tree",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "从单棵决策树到“群树协作”的两种范式",
      "body": "单棵分类与回归树（CART，由 Breiman、Friedman、Olshen 与 Stone 于 1984 年系统化）像一套直观的“如果…那么…”分诊流程，但树稍微长深一点就会对训练样本的微小扰动极其敏感（高方差）。2001 年，统计学习界同时迎来了两种里程碑式的集成思路：Leo Breiman 提出随机森林（Random Forests），通过自助抽样与随机挑特征让数百棵彼此独立的树并行投票，以多样性抵消方差；同年 Jerome Friedman 提出梯度提升机（Gradient Boosting），让新树按顺序接力拟合前一轮留下的负梯度残差，逐步压低偏差。",
      "source": "Leo Breiman et al. (1984), Classification and Regression Trees (CART)；Leo Breiman (2001), \"Random Forests\", Machine Learning, Vol. 45, pp. 5–32；Jerome H. Friedman (2001), \"Greedy Function Approximation: A Gradient Boosting Machine\", Annals of Statistics, Vol. 29, No. 5, pp. 1189–1232"
    },
    "formula": {
      "expr": "\\Delta I(j, s) = I(\\text{parent}) - \\frac{n_L}{n}I(\\text{left}) - \\frac{n_R}{n}I(\\text{right}), \\qquad F_m(\\mathbf{x}) = F_{m-1}(\\mathbf{x}) + \\eta\\,h_m(\\mathbf{x})",
      "symbols": [
        {
          "sym": "I(·)",
          "meaning": "节点不纯度指标：分类常用基尼指数 1 - Σ p_k^2 或信息熵 -Σ p_k log p_k，回归常用均方误差",
          "scale": "基尼指数取值 [0, 1 - 1/K]；树分裂只依赖特征排序顺序，对单调特征缩放不敏感"
        },
        {
          "sym": "max_depth / min_samples_leaf",
          "meaning": "控制单棵树复杂度的核心剪枝参数（最大深度、叶节点最少样本数）",
          "scale": "正整数；不加限制时单棵树可分裂到每叶 1 个样本，训练误差为 0 但严重过拟合"
        },
        {
          "sym": "η (learning_rate)",
          "meaning": "梯度提升中每棵新树 h_m 的步长缩减因子，常取 0.01–0.1",
          "scale": "无量纲 (0, 1]；较小的 η 需配合更多棵树 M 与早停（Early Stopping）共同调优"
        }
      ],
      "conditions": "成立前提：特征空间可由轴平行阶梯分段近似，无需特征单调缩放；树模型预测值始终落于训练叶节点目标的凸包范围内，因此天然不具备对历史极值之外的外推能力。"
    },
    "boundaries": {
      "useWhen": [
        "中大规模表格型数据，存在非线性关系、阈值分段效应或未知的高阶特征交互",
        "特征混合了不同量纲与偏态分布，希望免去繁琐的线性变换仍能获得稳健基线（随机森林）或高精度预测（梯度提升）",
        "需要把单棵浅树（深度 2–4）作为透明可审计的业务规则原型时"
      ],
      "avoidWhen": [
        "需要向历史数据范围之外做线性趋势外推（例如预测未来创历史新高的需求量）——树模型叶节点输出是常数均值，超出训练边界后只能水平截断",
        "样本量极小（如几十条记录）而噪声很大，复杂集成树容易拟合噪声，反而不如正则化线性模型稳健",
        "需要明确估计“控制其余变量后某因素的因果斜率与置信区间”"
      ],
      "compareWith": [
        {
          "targetId": "linear-regression",
          "targetName": "线性回归",
          "diff": "线性回归擅长全局线性外推与参数显著性解释；树模型擅长局部非线性分段与自动交互，但不能跨出训练区间外推趋势。"
        },
        {
          "targetId": "svm",
          "targetName": "支持向量机与神经网络",
          "diff": "在中小规模结构化表格数据上，梯度提升树往往比神经网络更省数据、易调参且无需特征缩放；图像、语音等非结构化数据则更适合神经网络。"
        },
        {
          "targetId": "validation",
          "targetName": "训练、验证、测试与交叉验证",
          "diff": "随机森林虽自带袋外（OOB）误差估计，梯度提升树则高度依赖独立验证折配合早停来防止轮数过多导致过拟合。"
        }
      ]
    },
    "coreCase": {
      "title": "单棵深树、随机森林与梯度提升在共享单车需求预测中的分工",
      "setup": "利用气温、湿度、是否工作日、小时段预测每小时租车量。单棵未剪枝回归树在训练集 R² = 0.99，但验证集 R² 跌至 0.68；改用 200 棵随机森林后验证集升至 0.85，且对超参数不敏感；进一步改用小学习率（η = 0.05）梯度提升配合早停，验证集升至 0.89，但当测试期出现高于历史所有记录的极端高温时，三类树模型均无法外推出更高的峰值。",
      "takeaway": "随机森林核心在“并行降方差”，几乎不因树变多而过拟合；梯度提升核心在“串行降偏差”，上限更高但必须管好学习率、树深与早停。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "把基于不纯度下降的“特征重要性”当成因果效应：高基数特征（如连续噪声或大量类别 ID）更容易获得更多切分机会，从而虚高其不纯度重要性；应结合置换重要性（Permutation Importance）核验。",
      "用树模型做带长期上升趋势的时间序列外推，忘记先去趋势或做差分，导致预测曲线在历史最高点处“撞天花板”。",
      "对随机森林盲目调大树深而忽略单棵树相关性，或对梯度提升不设早停把树数堆到几千棵引发验证误差反弹。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "unchanged",
      "prompt": "（选做·可跳过）共享单车训练集的历史最高气温为 36℃（对应峰值租车量 920 辆/小时）。若测试周突发 41℃ 极端高温，把气温从 36℃ 继续提高到 41℃ 时，已训练好的随机森林预测值会继续增长吗？",
      "reasoning": "几乎保持不变（被锁在历史叶节点水平）。树模型通过轴平行阈值切分特征空间，所有超过最右切分点的新样本都落入同一片叶子，预测值只能输出该叶内训练样本的均值，无法沿斜率向外推演。"
    }
  },
  "kmeans": {
    "id": "kmeans",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "无标签分群：从质心迭代（K-means）到密度连通（DBSCAN）",
      "body": "当手头没有现成类别标签、只想按相似性把对象归类时，最直观的想法是找 K 个代表中心并把每个点划给最近的中心。这一交替迭代算法最早由 Hugo Steinhaus（1956）与贝尔实验室的 Stuart Lloyd（1957 内部备忘录，1982 年正式发表）在脉冲编码量化中提出，而“k-means”一词则由 James MacQueen（1967）正式命名。然而 K-means 隐含“每个群都是球形、大小接近”的假设；1996 年，Martin Ester、Hans-Peter Kriegel、Jörg Sander 与 Xiaowei Xu 提出 DBSCAN，改按局部点密度连通来发现任意弯曲形状的簇并自动标出噪声点。",
      "source": "Stuart P. Lloyd (1957/1982), IEEE Trans. Info. Theory；James MacQueen (1967), Proc. 5th Berkeley Symposium；Martin Ester et al. (1996), \"A Density-Based Algorithm for Discovering Clusters in Large Spatial Databases with Noise\", KDD-96"
    },
    "formula": {
      "expr": "\\min_{C_1,\\dots,C_K} \\sum_{k=1}^{K}\\sum_{\\mathbf{x}_i \\in C_k} \\|\\mathbf{x}_i - \\boldsymbol{\\mu}_k\\|_2^2, \\qquad \\text{DBSCAN core: } |N_\\varepsilon(\\mathbf{x}_i)| \\ge \\mathrm{MinPts}",
      "symbols": [
        {
          "sym": "||x_i - μ_k||_2",
          "meaning": "样本 x_i 到第 k 群质心 μ_k 的欧氏距离",
          "scale": "高度依赖各特征量纲！聚类前必须统一缩放（如 z-score 或稳健缩放），否则数值跨度大的特征会完全主导距离"
        },
        {
          "sym": "K",
          "meaning": "K-means 预先指定的簇个数",
          "scale": "正整数；需结合业务含义、肘部图（SSE）与轮廓系数（Silhouette，取值 [-1, 1]）综合权衡，而非只看 SSE 越小越好"
        },
        {
          "sym": "ε, MinPts",
          "meaning": "DBSCAN 的邻域半径与核心点最少邻居数",
          "scale": "ε 与缩放后距离同量纲，可借 k-距离排序图拐点初选；MinPts 常取 ≥ 维度 + 1"
        }
      ],
      "conditions": "成立前提：K-means 依赖欧氏距离与球形簇假设，聚类前必须对异量纲特征做标准化并多次随机初始化；DBSCAN 要求不同簇具有相近密度，ε 与 MinPts 需配合 k-距离拐点图选定。"
    },
    "boundaries": {
      "useWhen": [
        "数据没有真实标签，希望探索客户分群、区域类型或传感器工况等潜在结构",
        "簇近似紧凑凸形且数量大致可预估时用 K-means；需要观察不同粒度下的嵌套层级时用层次聚类；簇呈条带/环状且混有离群噪声时用 DBSCAN"
      ],
      "avoidWhen": [
        "已经有明确监督标签却用聚类替代分类——无监督距离未必对齐业务目标类别",
        "数据包含大量未编码的类别变量或高维稀疏特征，直接套用欧氏距离 K-means 会遭遇“维数灾难”（点间距离趋同）",
        "簇间密度相差悬殊时直接用单一全局 ε 的 DBSCAN，可能把稀疏簇全判成噪声或把稠密簇粘成一团"
      ],
      "compareWith": [
        {
          "targetId": "pca",
          "targetName": "主成分分析 PCA",
          "diff": "PCA 是沿着特征维度把列压缩成少数正交主成分；聚类是沿着样本维度把行分成若干相似群组，高维场景常先降维或去冗余再聚类。"
        },
        {
          "targetId": "outliers",
          "targetName": "稳健异常检测 IQR / MAD",
          "diff": "K-means 对极端离群点非常敏感（质心会被拽偏），DBSCAN 则天然把低密度孤立点标为噪声，可与异常检测互为印证。"
        }
      ]
    },
    "coreCase": {
      "title": "购书册数与学习支出聚类：未标准化为何让纯度从 1.00 跌至 0.67？",
      "setup": "对实验室同源的 18 组学生学习消费记录按“月购书册数（1–15 册）”与“年度学习支出（2000–10500 元）”做 K = 3 聚类（含低购书中低支出、高购书中低支出、中购书高支出三类真实群体）。由于两列量纲相差数百倍，未标准化直接算欧氏距离时，平方距离超过 99.99% 被年度支出支配，前两类购书量截然不同的群体被按支出高度横切混在一起，聚类纯度仅 0.67（12/18）；开启 Z-score 标准化后，三类群体立刻清晰分离，纯度升至 1.00（18/18）。配套实验室还内置“紧凑三群自习室记录”演示初始质心敏感性与“双月牙流形”展示非凸边界下 K-means 的硬切割失效。",
      "takeaway": "聚类没有“标准答案标签”，每次聚类都必须交代三件事：距离度量与标准化口径、多次随机初始化（如 k-means++ 多粒种子）的 SSE 稳定性，以及每群在原始业务指标上的可解释画像。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "忘记标准化就直接算欧氏距离，让量级大的列吞并量级小的列。",
      "只跑一次 K-means 就下结论：K-means 目标函数非凸，易陷局部最优，应采用 k-means++ 初始化并多次重跑取最优，同时核查群划分稳定性。",
      "把“轮廓系数最高的 K”当成唯一真理：若 K = 2 的轮廓系数最高但业务上需要细化 4 类运营策略，应结合层次树状图与业务可操作性共同判断。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）对公交站点数据做 K-means 时，若忘记标准化，直接把“日均客流（500–25000 人次）”和“换乘线路数（1–12 条）”拼在一起算欧氏距离，分群结果会怎样？",
      "reasoning": "分群结构严重失真（变差）。客流量的平方差量级在 10^8，而线路数的平方差不足 10^2，欧氏距离超过 99.99% 被客流量垄断，换乘线路数几乎完全失去作用，等同于只按客流量做一维分段。"
    }
  },
  "pca": {
    "id": "pca",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "从“最贴合点云的直线与平面”到正交主成分",
      "body": "1901 年，现代统计学奠基人 Karl Pearson 在《哲学杂志》发表论文，提出一个纯几何问题：如何为高维空间中的散点云找到一条直线或一个平面，使所有点到它的垂直投影距离平方和最小？这一解法与最小二乘回归（最小化竖直距离）不同，它对称地对待所有坐标轴。1933 年，Harold Hotelling 从代数方差最大化角度独立重建了这套方法，并正式命名为“主成分分析（Principal Components Analysis）”。",
      "source": "Karl Pearson (1901), \"On Lines and Planes of Closest Fit to Systems of Points in Space\", Philosophical Magazine, Series 6, Vol. 2, No. 11, pp. 559–572；Harold Hotelling (1933), \"Analysis of a Complex of Statistical Variables into Principal Components\", Journal of Educational Psychology, Vol. 24, pp. 417–441 & 498–520"
    },
    "formula": {
      "expr": "\\mathbf{Z} = \\mathbf{X}_c \\mathbf{W}, \\qquad \\mathbf{w}_k = \\arg\\max_{\\|\\mathbf{w}\\|_2=1,\\, \\mathbf{w}\\perp \\mathbf{w}_{1:k-1}} \\mathbf{w}^\\top \\boldsymbol{\\Sigma} \\mathbf{w}, \\qquad \\boldsymbol{\\Sigma}\\mathbf{w}_k = \\lambda_k \\mathbf{w}_k",
      "symbols": [
        {
          "sym": "X_c",
          "meaning": "中心化（及通常标准化）后的 n × p 数据矩阵",
          "scale": "各特征量纲不同时必须先做 z-score 标准化（等价于对相关系数矩阵分解）；同量纲且方差大小本身代表信息权重时才可仅中心化"
        },
        {
          "sym": "w_k",
          "meaning": "第 k 个主成分的单位方向向量（载荷方向），满足 ||w_k||_2 = 1 且两两正交",
          "scale": "无量纲；符号整体取反（-w_k）代表同一条主轴，不改变信息"
        },
        {
          "sym": "λ_k / Σ λ_j",
          "meaning": "第 k 个主成分的方差解释率，累计和用于决定保留前 m 维",
          "scale": "无量纲 [0, 1]；主成分按 λ_1 ≥ λ_2 ≥ … ≥ λ_p 降序排列"
        }
      ],
      "conditions": "成立前提：对原始矩阵 X 必须先按列中心化（异量纲时还须标准化为相关矩阵）；PCA 是无监督线性正交投影，只最大化输入方差，不保证前几个主成分与下游监督目标 y 高度相关。"
    },
    "boundaries": {
      "useWhen": [
        "数值特征众多且高度相关，需要压缩维度以消除多重共线性、降低存储计算成本或做二维/三维散点可视化",
        "希望通过查看载荷矩阵（Loadings）把十几个相关指标归纳为 2–3 个互相正交的综合维度"
      ],
      "avoidWhen": [
        "直接认为“方差最大的方向一定最能区分类别”——PCA 是无监督方法，不看响应变量 y，有时真正区分两类的关键信号恰恰藏在方差较小的后几个主成分里",
        "数据存在强烈非线性流形结构（如瑞士卷、同心圆），线性投影会把原本分开的簇压叠在一起",
        "数据里混有极端离群点——方差对平方偏差极其敏感，单个异常点可以把第一主成分方向整体拉偏"
      ],
      "compareWith": [
        {
          "targetId": "ridge",
          "targetName": "共线性、岭回归与 Lasso",
          "diff": "两者都可应对特征共线性：PCA 先无监督合成新主成分（牺牲原变量直觉），岭回归/Lasso 直接在监督目标 y 下收缩原特征系数。"
        },
        {
          "targetId": "kmeans",
          "targetName": "K-means、层次聚类与 DBSCAN",
          "diff": "PCA 压缩的是特征列（找正交坐标轴），聚类划分的是样本行（找相似群体）。"
        },
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "PCA 权重完全由样本内部方差与相关结构决定，客观但未必符合决策者的价值偏好；多指标评价若强调政策权重，不可机械照搬主成分得分。"
        }
      ]
    },
    "coreCase": {
      "title": "月收入（元）与工龄（年）PCA：量纲绑架如何让第一主成分偏到 0.1°？",
      "setup": "对实验室同源的 60 名员工样本按“月收入（元）”与“工龄（年）”做二维 PCA（两特征高度正相关，但数值尺度相差数百倍）。未标准化直接分解协方差矩阵时，第一主成分倾角仅 0.1°、载荷向量 [1.000, 0.001]、表面方差解释率高达 99.99997%，几乎完全被月收入一列绑架；切换 Z-score 标准化后，第一主成分恢复至均衡的 45.0° 联合方向（载荷 [0.707, 0.707]），方差解释率 93.06%。配套实验室还提供“身高 vs 臂展”（同量纲 44.2° 解释 97.08%）与“同心圆环”（非线性流形，PC1 仅 50.67%、直线投影失效）对照。",
      "takeaway": "做完 PCA 后不能只报“累计方差解释率”，还必须给出标准化口径、载荷向量方向与重构误差；若后续接监督建模，务必只在训练折上拟合 PCA 投影矩阵再变换验证折。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "不同量纲变量未标准化就对协方差矩阵做 PCA，导致数值单位最大的那一列独占第一主成分。",
      "把 PCA 主成分得分直接当成“综合实力排名”而忽略正负号任意性：若第一主成分的载荷全为负，得分越高反而代表原指标越差。",
      "在交叉验证之前对全量数据做 PCA 降维，造成训练/验证信息泄露。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）某预测任务有 10 个输入特征，其中 9 个高方差传感器噪声相互关联、占总方差 92%，而真正决定标签 y 的第 10 个微弱信号方差只占 3%。先做无监督 PCA 保留 90% 累计方差再建模，效果会怎样？",
      "reasoning": "预测效果会明显变差。PCA 只按输入 X 的方差大小排序，完全不看目标 y；按“累计方差 90%”截断会直接把方差仅 3% 的关键信号丢进舍弃成分，说明无监督降维不能盲目替代面向目标的特征选择或 PLS。"
    }
  },
  "decomposition": {
    "id": "decomposition",
    "depth": "light",
    "entryAngle": "definition",
    "origin": {
      "title": "把一条波动曲线拆成“趋势 + 季节 + 余项”",
      "body": "1919 年，经济统计学家 Warren M. Persons 在分析宏观经济周期时，系统提出把时间序列拆解为长期趋势、周期波动、季节变动与不规则余项的经典分解思路。经典移动平均分解虽直观，但首尾缺值且难以应对随时间演变的季节振幅；1990 年，Robert B. Cleveland 等人提出基于局部加权回归（Loess）的 STL 分解，使季节项可以平滑变化，并对极端异常脉冲具备更强稳健性。",
      "source": "Warren M. Persons (1919), Review of Economic Statistics；Robert B. Cleveland, William S. Cleveland, Jean E. McRae & Irma Terpenning (1990), \"STL: A Seasonal-Trend Decomposition Procedure Based on Loess\", Journal of Official Statistics, Vol. 6, No. 1, pp. 3–73"
    },
    "formula": {
      "expr": "y_t = T_t + S_t + R_t \\quad (\\text{additive}), \\qquad y_t = T_t \\cdot S_t \\cdot R_t \\iff \\ln y_t = \\ln T_t + \\ln S_t + \\ln R_t",
      "symbols": [
        {
          "sym": "T_t",
          "meaning": "t 时刻的长期趋势-周期项，反映缓慢演变的水平变化",
          "scale": "与原序列 y_t 同量纲"
        },
        {
          "sym": "S_t",
          "meaning": "固定周期 m（如 7 天、12 个月）内重复出现的季节项",
          "scale": "加法下与 y_t 同量纲且单周期均值近 0；乘法下为无量纲比率且均值近 1（要求 y_t > 0）"
        },
        {
          "sym": "R_t",
          "meaning": "扣除趋势与季节后的剩余随机波动或突发冲击",
          "scale": "若 R_t 仍呈现明显周期或趋势，说明分解周期 m 或加/乘法形式选择不当"
        }
      ],
      "conditions": "成立前提：序列具有稳定采样频率与已知周期 m ≥ 2（如月度 m = 12）；乘法分解及对数变换严格要求全序列 y_t > 0，含零值或负值时乘法分解未定义，应改用加法或先做平移检查。"
    },
    "boundaries": {
      "useWhen": [
        "拿到一条新时间序列后，先做探索性诊断：判断是否存在单调趋势、周期多长、季节波动幅度是否随水平同步放大",
        "需要做“季节调整”（扣除常规旺淡季后观察真实增长势头）或定位突发异常日期"
      ],
      "avoidWhen": [
        "直接把“居中移动平均”或全序列 STL 分解得到的 T_t、S_t 当作实时预测模型的输入特征——它们用到了 t 之后的未来观测，会造成严重前视泄露",
        "序列长度不足 2 个完整周期（例如只有 14 个月的月度数据）就强行做季节分解，估计出的季节项极不稳定"
      ],
      "compareWith": [
        {
          "targetId": "smoothing",
          "targetName": "指数平滑与 Holt–Winters",
          "diff": "分解重在“回看与拆解历史结构”；指数平滑通过单向递推更新水平、趋势与季节，可直接向外滚动预测未来。"
        },
        {
          "targetId": "arima",
          "targetName": "ARIMA 与季节 ARIMA",
          "diff": "分解把确定性趋势和季节拆出来看，ARIMA 则通过差分和自回归项直接刻画随机序列相关性。"
        }
      ]
    },
    "coreCase": {
      "title": "航空客运量：为何季节波动越长越大时应选乘法（或对数加法）分解",
      "setup": "某机场连续 6 年的月度客流从早期的 10–14 万人次（暑运高出淡季 4 万）增长到第 6 年的 30–42 万人次（暑运高出淡季 12 万）。若强行用加法分解，前期与后期的余项 R_t 会呈现明显的“哑铃形”周期残留；改用乘法分解（或先取 ln y_t 再做 STL）后，季节比率稳定在约 0.85–1.18 之间，余项回归平稳白噪声。",
      "takeaway": "看原图波动振幅是否随趋势水平同步放大：振幅恒定选加法，振幅成比例放大选乘法（或取对数后用加法）。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把居中移动平均的结果直接喂给预测模型：居中窗口偷看了未来值，回测误差会虚假偏低，上线即崩溃。",
      "忽略日历效应（如春节在公历 1 月与 2 月间移动、大小月天数不同），把日历错位误读为“突发异常”。"
    ],
    "hasLab": false
  },
  "smoothing": {
    "id": "smoothing",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "从库存补货痛点诞生的指数衰减权重",
      "body": "20 世纪 50 年代，美国海军与制造业在管理数万种备件库存时遇到一个现实难题：为每种物料保存多年历史明细并重新拟合回归过于昂贵，但简单移动平均又对所有旧观测一视同仁。Robert G. Brown（1956）提出只需保留“上一期平滑值”就能递推更新的简单指数平滑；随后 Charles C. Holt（1957）加入线性趋势递推，Peter R. Winters（1960）进一步纳入季节项，形成了至今仍在供应链与运营预测中广泛使用的 Holt–Winters 家族。",
      "source": "Robert G. Brown (1956), Exponential Smoothing for Predicting Demand；Charles C. Holt (1957), ONR Research Memorandum No. 52 (reprinted 2004, Int. J. Forecasting)；Peter R. Winters (1960), \"Forecasting Sales by Exponentially Weighted Moving Averages\", Management Science, Vol. 6, No. 3, pp. 324–342"
    },
    "formula": {
      "expr": "\\ell_t = \\alpha(y_t - s_{t-m}) + (1-\\alpha)(\\ell_{t-1}+b_{t-1}), \\quad b_t = \\beta(\\ell_t-\\ell_{t-1})+(1-\\beta)b_{t-1}, \\quad s_t = \\gamma(y_t-\\ell_t)+(1-\\gamma)s_{t-m}, \\quad \\hat{y}_{t+h\\mid t} = \\ell_t + h b_t + s_{t+h-m(\\lfloor (h-1)/m \\rfloor + 1)}",
      "symbols": [
        {
          "sym": "α, β, γ",
          "meaning": "水平、趋势、季节三个平滑系数，决定新观测与历史记忆的权重分配",
          "scale": "无量纲，取值 (0, 1)；越接近 1 对近期变化反应越快但也越易放大噪声，越接近 0 越平滑稳重"
        },
        {
          "sym": "ℓ_t, b_t, s_t",
          "meaning": "t 时刻递推更新的水平、每期趋势斜率与周期 m 的季节分量（上式为加法季节形式）",
          "scale": "ℓ_t 与 s_t 同 y_t 量纲，b_t 单位为 [y 单位 / 期]；乘法季节形式下 s_t 为无量纲比率且要求 y_t > 0"
        },
        {
          "sym": "h",
          "meaning": "向前预测步数（Forecast Horizon）",
          "scale": "正整数；中长期外推时线性趋势 h b_t 容易过度乐观，常改用阻尼趋势（Damped Trend）参数 φ ∈ (0, 1)"
        }
      ],
      "conditions": "成立前提：平滑系数 α, β, γ ∈ [0, 1] 且周期 m 已知，预测式对任意步长 h ≥ 1 通过周期回绕索引引用最近一轮季节项（当 1 ≤ h ≤ m 时简写为 s_{t+h-m}）；长期外推建议加阻尼系数 φ ∈ (0, 1) 防直线过冲。"
    },
    "boundaries": {
      "useWhen": [
        "中短期单变量业务预测（如日/周/月销量、电力负荷、库存补货），具有清晰的水平、趋势或稳定周期",
        "序列长度中等、需要快速自动批量建模且模型状态（水平/趋势/季节）易于向业务方解释"
      ],
      "avoidWhen": [
        "序列中存在零值或负值却选用乘法季节项，会导致除零或符号异常",
        "未来变化主要由已知外部冲击驱动（如促销价、政策切换、天气突变），单变量指数平滑无法吸收外生信息",
        "做长期外推（如预测未来 3 年）却使用无阻尼线性趋势，直线外推极易偏离现实容量上限"
      ],
      "compareWith": [
        {
          "targetId": "naive",
          "targetName": "朴素法与季节朴素法",
          "diff": "当 α = 1 且无趋势/季节时，简单指数平滑退化为朴素法；所有指数平滑模型上线前都应以季节朴素法作基线检验是否真正带来收益。"
        },
        {
          "targetId": "arima",
          "targetName": "ARIMA 与季节 ARIMA",
          "diff": "指数平滑按“水平+趋势+季节”状态递推建模，直觉强、调参稳；ARIMA 按“差分+滞后自相关”建模，擅长刻画复杂的短期自相关与震荡结构。"
        },
        {
          "targetId": "var",
          "targetName": "外生变量回归与 VAR",
          "diff": "当促销、节假日或关联序列对预测起决定作用时，需引入外生回归项或转用多变量时序模型。"
        }
      ]
    },
    "coreCase": {
      "title": "校园便利店周销量预测：平滑系数 α 的快慢权衡与阻尼趋势防过冲",
      "setup": "某便利店连续 3 年的周度饮品销量既有年度上升趋势又有明显夏旺冬淡周期。用加法 Holt–Winters 滚动回测时，若人为把 α 设为 0.85，一次暴雨导致的单周骤降会把下周预测整体拽低；用滚动验证优化出 α = 0.28, β = 0.06, γ = 0.15 并开启阻尼趋势 φ = 0.92 后，未来 8 周的滚动 RMSE 较季节朴素法下降 24%，且避免了对明年夏季的过度直线外推。",
      "takeaway": "指数平滑不是越紧跟最新一期越好——平滑系数 α、β、γ 是在“跟得上真实转向”和“不被单期随机波动带偏”之间找平衡，且必须用滚动回测而非样本内拟合来确定。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "用单期样本内误差挑 α = 0.99，结果在多步滚动回测中因为过度追逐噪声而输给简单季节朴素法。",
      "对含 0 值（如停业日销量为 0）的序列硬套乘法季节模型，引发数值崩溃。",
      "发生结构性断点（如新开竞品或政策突变）后仍沿用旧平滑状态，未重置水平或人工标注干预。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）便利店销量因连续两年促销呈现陡峭上升，若开启无阻尼 Holt–Winters 线性趋势（φ = 1）直接外推未来 2 年（104 周），预测曲线会出现什么问题？",
      "reasoning": "预测会出现严重过冲（误差大幅变差）。无阻尼项 h·b_t 会把近期斜率无限期直线放大，很快推出超出门店物理接待上限的荒谬销量；中长期预测应加入阻尼参数 φ ∈ (0.8, 0.98) 让趋势逐步收敛。"
    }
  },
  "arima": {
    "id": "arima",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "从太阳黑子周期到 Box–Jenkins 统一建模流程",
      "body": "1927 年，英国统计学家 G. Udny Yule 在研究沃尔夫太阳黑子数时，摒弃了“严格正弦周期叠加”的旧观念，提出把当前值表示为过去若干期取值与随机冲击的线性组合，开启了自回归（AR）建模。1970 年，George E. P. Box 与 Gwilym M. Jenkins 出版经典专著《时间序列分析：预测与控制》，把差分平稳化（I）、自回归（AR）与移动平均误差（MA）整合成 ARIMA(p, d, q) 与季节 SARIMA 框架，并确立了“识别—估计—诊断检验”三步闭环工作流。",
      "source": "G. Udny Yule (1927), \"On a Method of Investigating Periodicities in Disturbed Series, with Special Reference to Wolfer's Sunspot Numbers\", Phil. Trans. R. Soc. A；George E. P. Box & Gwilym M. Jenkins (1970), Time Series Analysis: Forecasting and Control (Holden-Day)"
    },
    "formula": {
      "expr": "\\phi(B)(1 - B)^d y_t = c + \\theta(B)\\varepsilon_t, \\qquad \\phi(B) = 1 - \\sum_{i=1}^{p}\\phi_i B^i, \\qquad \\theta(B) = 1 + \\sum_{j=1}^{q}\\theta_j B^j",
      "symbols": [
        {
          "sym": "d",
          "meaning": "使序列达到平稳所需的差分阶数（如 d = 1 即看一阶增量 y_t - y_{t-1}）",
          "scale": "非负整数，实际常取 0、1 或至多 2；过度差分会人为引入负自相关并放大预测方差"
        },
        {
          "sym": "p, q",
          "meaning": "自回归阶数 p（依赖过去 p 期数值）与移动平均阶数 q（依赖过去 q 期随机扰动 ε）",
          "scale": "非负整数；短序列难以可靠估计高阶参数，常结合 ACF/PACF、AICc 与滚动回测从简选阶"
        },
        {
          "sym": "ε_t",
          "meaning": "t 时刻的独立同分布白噪声创新项，均值 0、方差 σ^2",
          "scale": "与差分后序列同量纲；模型拟合合格的必要条件是残差接近白噪声（Ljung–Box 检验无显著残留自相关）"
        },
        {
          "sym": "(P, D, Q)_m",
          "meaning": "季节 ARIMA 的周期 m 对应阶数，(1 - B^m)^D 表示按周期 m 做季节差分",
          "scale": "如月度数据 m = 12、日度周周期 m = 7；通常满足 d + D ≤ 2"
        }
      ],
      "conditions": "成立前提：经 d 次常规差分（及 D 次季节差分）后的序列须达到弱平稳（均值与自协方差不随时间漂移），特征根满足平稳性与可逆性条件，且拟合残差须通过白噪声（Ljung–Box）检验。"
    },
    "boundaries": {
      "useWhen": [
        "单变量时间序列样本量较充足（非季节至少约 30–50 期，季节序列建议至少 3–4 个完整周期），且差分后呈现出稳定的短期自相关结构",
        "不仅需要点预测，还需要基于误差传播给出的严格预测区间，并检验残差是否已抽干可预测信息"
      ],
      "avoidWhen": [
        "序列极短（如只有十几个年度点）却硬拟合高阶 ARIMA(3,1,3)，参数极不稳定且滚动误差大",
        "序列存在多重复杂周期（如同时含日内 24 小时、周内 7 天与年度 365 天周期）——标准 SARIMA 难以同时处理多周期，需考虑傅里叶项回归或专门多季节模型",
        "波动率本身随时间剧烈聚集变化（如金融收益率厚尾与波动聚集），均值 ARIMA 无法刻画条件方差演化，需配合 GARCH 类模型"
      ],
      "compareWith": [
        {
          "targetId": "smoothing",
          "targetName": "指数平滑与 Holt–Winters",
          "diff": "指数平滑用指数衰减权重直接追踪水平、趋势与季节，对短序列更稳健；ARIMA 擅长刻画平稳化后的精细滞后自相关与震荡回弹。"
        },
        {
          "targetId": "backtest",
          "targetName": "滚动回测与预测误差",
          "diff": "信息准则（AIC/BIC）只在固定差分阶数 d 下可比；比较不同 d 或比较 ARIMA 与其他模型时，必须用相同窗口的滚动回测误差裁决。"
        },
        {
          "targetId": "var",
          "targetName": "外生变量回归与 VAR",
          "diff": "纯 ARIMA 只利用自身历史；当已知外部驱动（如气温、日历）或其他关联序列滞后项能显著提升预测时，可扩展为 ARIMAX 或 VAR。"
        }
      ]
    },
    "coreCase": {
      "title": "月度用电负荷的季节差分与“残差白噪声”闭环诊断",
      "setup": "某城市连续 5 年（60 个月）的月度用电量呈逐年增长且冬夏双峰。原序列高度非平稳，先做 1 次季节差分（m = 12）与 1 次常规差分（d = 1, D = 1）后序列均值与方差趋于平稳。候选模型 ARIMA(1,1,1)(0,1,1)_{12} 与 ARIMA(0,1,1)(0,1,1)_{12} 的残差 Ljung–Box 检验均未见显著自相关，但后者参数更精简且在近 12 个月滚动回测中 MAE 更低，因此入选。",
      "takeaway": "拟合完 ARIMA 后绝不能只看系数显著就结束：必须检查残差 ACF 与 Ljung–Box 检验确认无遗漏周期信号，并用滚动回测和季节朴素法对照验证真实增益。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "直接拿 AIC 比较不同差分阶数 d 的两个 ARIMA 模型：差分改变了因变量本身与有效样本数，跨 d 的似然值与 AIC 不可直接比较。",
      "看到序列不平稳就连续做 2 次、3 次差分：过度差分会让序列方差不降反升，并制造出虚假的强负自相关。",
      "忽略样本量约束强上高阶季节 SARIMA，在 24 个月数据里估计 8 个参数，导致预测区间发散失真。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）月度用电量经 1 次常规差分（d = 1）后已经平稳，但操作者又额外多做了一次常规差分（变成 d = 2），模型的预测区间与残差结构会发生什么变化？",
      "reasoning": "属于“过度差分”（over-differencing），结果会变差。过度差分会人为引入接近 −1 的移动平均单位根、增大序列方差，使长期预测区间不必要地急剧发散；应通过单位根检验与滞后 1 期自相关（若 r_1 ≈ −0.5 往往提示过度差分）及时止步。"
    }
  }
}
