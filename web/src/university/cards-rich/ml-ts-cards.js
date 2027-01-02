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
      "expr": "\\begin{aligned} y_i &= \\beta_0 + \\sum_{j=1}^{p} \\beta_j x_{ij} + \\varepsilon_i \\\\[4pt] \\hat{\\boldsymbol{\\beta}} &= \\arg\\min_{\\boldsymbol{\\beta}} \\sum_{i=1}^{n} \\Bigl(y_i - \\beta_0 - \\sum_{j=1}^{p} \\beta_j x_{ij}\\Bigr)^2 \\end{aligned}",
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
          "meaning": "模型未解释的随机误差项（高斯-马尔可夫假设其零条件均值、同方差且无自相关；小样本 t/F 推断另需正态性）",
          "scale": "与 y 同量纲；样本中的对应量是拟合残差 e_i = y_i - ŷ_i"
        }
      ],
      "conditions": "成立前提：区分估计与推断两层条件——OLS 无偏且为最佳线性无偏估计（高斯-马尔可夫定理）要求线性可加、设计矩阵列满秩（n > p + 1，无完全多重共线性）、误差零条件均值、同方差且无自相关，但不要求正态分布；经典小样本 t/F 检验与置信区间则额外要求误差项服从正态分布（或依赖大样本渐近正态性），且无极端高杠杆污染。"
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
      "title": "5 名学生 1–5 小时学习时长与成绩拟合（与建模实验室同源）",
      "setup": "（教学示例，与建模实验室同源）记录 5 名学生学习 1–5 小时的成绩 y = [52, 58, 65, 69, 76] 分，最小二乘拟合得斜率 a = 5.9 分/小时、截距 b = 46.3 分（最小残差平方和 SSE = 1.90，R² = 0.9946）。若将第 5 位（5 小时）成绩抬高至 91 分，最优斜率立刻被拉升至 8.9 分/小时、截距降至 40.3 分、SSE 增至 97.90（R² = 0.8900）。在多元拓展场景中，则可进一步控制混杂因素、分离各变量的净边际斜率。",
      "takeaway": "过样本中心的直线有无数条能让正负残差之和为零，唯有最小化残差平方和才能确定唯一拟合直线；端点单点变动会剧烈撬动斜率，且 6 小时预测已超出观测范围属于外推，不能仅凭样本内拟合保证个体成绩。",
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
      "body": "1973 年，Francis Anscombe 构造了四组均值、方差、回归线与 R² 几乎完全相同的数据集，散点图却分别是线性、抛物线、单点离群与单杠杆点。1977 年，R. Dennis Cook 提出用“删去第 i 点后全体拟合值的综合变化”（Cook 距离）量化观测影响力，使残差诊断从看图走向可复核。",
      "source": "Francis J. Anscombe (1973), \"Graphs in Statistical Analysis\", The American Statistician, Vol. 27, No. 1, pp. 17–21；R. Dennis Cook (1977), \"Detection of Influential Observation in Linear Regression\", Technometrics, Vol. 19, No. 1, pp. 15–18"
    },
    "formula": {
      "expr": "\\begin{aligned} e_i &= y_i - \\hat{y}_i, \\qquad h_{ii} = \\bigl[\\mathbf{X}(\\mathbf{X}^\\top \\mathbf{X})^{-1}\\mathbf{X}^\\top\\bigr]_{ii} \\\\[4pt] D_i &= \\frac{r_i^2}{p+1}\\cdot\\frac{h_{ii}}{1 - h_{ii}} \\end{aligned}",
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
          "scale": "无量纲，全体样本之和等于 p+1（含截距参数数）；远高于 2(p+1)/n 提示位置偏远"
        },
        {
          "sym": "D_i",
          "meaning": "Cook 距离，综合残差与杠杆值衡量删点对全体预测值的改动",
          "scale": "无量纲非负数；明显大于 4/n 或接近 1 时需逐条核查"
        }
      ],
      "conditions": "成立前提：适用于已拟合线性回归的样本内诊断，要求设计矩阵 X 列满秩且 h_ii < 1（若 h_ii = 1 则该点独占拟合自由度，1 − h_ii = 0 导致 Cook 距离未定义）；分母 p+1 为含截距参数总数。"
    },
    "boundaries": {
      "useWhen": [
        "回归拟合后排查非线性遗漏、异方差、时间自相关或高影响力异常点",
        "评估极端记录是否主导斜率，报告中并列展示“保留 vs 剔除”敏感性对照"
      ],
      "avoidWhen": [
        "把诊断当成自动删点刷高 R² 的工具——删除真实极端值会掩盖风险",
        "对 0/1 逻辑回归照搬普通残差正态 Q-Q 图，应改用偏差残差或校准图"
      ],
      "compareWith": [
        {
          "targetId": "residual-basics",
          "targetName": "残差",
          "diff": "残差基础聚焦单条 y - ŷ；残差诊断把全体残差放入图形与杠杆指标系统排查结构缺陷。"
        },
        {
          "targetId": "outliers",
          "targetName": "稳健异常检测 IQR / MAD",
          "diff": "IQR/MAD 只看单变量边缘分布；影响点诊断关注该点是否扭曲回归斜率。"
        },
        {
          "targetId": "interaction",
          "targetName": "交互项、多项式与变换",
          "diff": "残差对拟合值图出现 U 形或喇叭口时，常靠二次项、交互项或对数变换修正。"
        }
      ]
    },
    "coreCase": {
      "title": "单条录入错误的高杠杆门店如何把广告回报斜率拉翻",
      "setup": "（教学示例）45 家门店的月广告投入与营收回归 R² = 0.78。44 家投入集中在 1–6 万元，唯独第 19 号店误把年度预算 32 万元录作单月，杠杆值 h_{19,19} ≈ 0.89（虽标准化残差 |r_{19}| ≈ 0.85 不大），Cook 距离达 D_{19} = 2.9。更正录入后斜率变动超 40%。",
      "takeaway": "高杠杆点会把回归线拉向自己，使自身原始残差偏小；只看最大残差会漏检，必须联合杠杆值与 Cook 距离复核。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "未经核实直接删除真实极端观测，导致模型在关键风险区间失灵。",
      "只画残差直方图而不画“残差 vs 拟合值”散点图，漏看弯曲与异方差。",
      "时序数据忘记画“残差 vs 时间”图，忽略自相关会严重低估标准误。"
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
      "expr": "\\begin{aligned} \\hat{\\boldsymbol{\\beta}}_{\\mathrm{Ridge}} &= \\arg\\min_{\\boldsymbol{\\beta}} \\Bigl\\{\\sum_{i=1}^{n}(y_i - \\beta_0 - \\mathbf{x}_i^\\top \\boldsymbol{\\beta})^2 + \\lambda\\sum_{j=1}^{p}\\beta_j^2\\Bigr\\} \\\\[4pt] \\hat{\\boldsymbol{\\beta}}_{\\mathrm{Lasso}} &= \\arg\\min_{\\boldsymbol{\\beta}} \\Bigl\\{\\sum_{i=1}^{n}(y_i - \\beta_0 - \\mathbf{x}_i^\\top \\boldsymbol{\\beta})^2 + \\lambda\\sum_{j=1}^{p}|\\beta_j|\\Bigr\\} \\end{aligned}",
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
      "setup": "（教学数值模拟，与配套正则化实验室默认预设同源）考察两项高度共线的标准化特征（相关系数 ρ = 0.85，相关矩阵条件数 κ ≈ 12.33），真实回归系数为 β* = (2.2, 0.8)。无惩罚 OLS（λ = 0）在微小噪声下出现剧烈系数膨胀与异号翻转，估计值偏离至 (3.67, −0.67)；在实验室内置样本缩放口径（N = 4，等效惩罚 λ_eff = λ/4 = 0.375）下施加 λ = 1.5 后，L2 岭回归把系数平滑拉回 (1.87, 0.63)，而 L1 Lasso 利用菱形约束顶点直接将较弱特征精确截断为 0，得到稀疏解 (2.73, 0)。推广到高维多传感器回归时，同样呈现 L2 群体分摊与 L1 稀疏筛变量的分野。",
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
      "expr": "\\begin{aligned} \\operatorname{logit}(p_i) &= \\ln\\frac{p_i}{1 - p_i} = \\beta_0 + \\mathbf{x}_i^\\top \\boldsymbol{\\beta} \\\\[4pt] p_i &= \\frac{1}{1 + e^{-(\\beta_0 + \\mathbf{x}_i^\\top \\boldsymbol{\\beta})}} \\end{aligned}",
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
      "setup": "（教学示例）某风电场收集 1200 台次传感器的轴承温升 x_1（℃）与振动均方根 x_2（mm/s），预测未来 7 天内是否发生故障（y ∈ {0, 1}，历史故障率 4%）。拟合逻辑回归得到温升系数 β_1 = 0.22（每升高 1℃，故障优势乘以 e^{0.22} ≈ 1.25）。",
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
      "body": "高复杂度模型几乎总能把训练误差压到接近零，但这往往只是背下噪声。1974 年 Mervyn Stone 系统提出交叉验证（CV），1975 年 Seymour Geisser 独立提出“预测性样本重用”框架，确立了用留出样本模拟未来泛化误差的准则。",
      "source": "Mervyn Stone (1974), \"Cross-Validatory Choice and Assessment of Statistical Predictions\", JRSS-B, Vol. 36, No. 2, pp. 111–147；Seymour Geisser (1975), \"The Predictive Sample Reuse Method with Applications\", JASA, Vol. 70, No. 350, pp. 320–328"
    },
    "formula": {
      "expr": "\\mathrm{CV}_{(K)} = \\frac{1}{K}\\sum_{k=1}^{K} L\\bigl(y^{(k)},\\, \\hat{f}^{(-k)}(\\mathbf{X}^{(k)})\\bigr)",
      "symbols": [
        {
          "sym": "K",
          "meaning": "交叉验证折数（常用 K = 5 或 10；K = n 即留一法 LOOCV）",
          "scale": "正整数；K 越小计算越快，K 越大训练折越接近全量但折间相关性上升"
        },
        {
          "sym": "f̂^{(-k)}",
          "meaning": "仅在除第 k 折外的训练数据上拟合的完整流水线（含插补、缩放与特征选择）",
          "scale": "严禁接触第 k 折统计量，否则构成数据泄露"
        },
        {
          "sym": "L(y, ŷ)",
          "meaning": "与业务目标一致的样本外损失函数（如 RMSE、MAE、对数损失或 F1）",
          "scale": "建议同时汇报 K 折均值与折间标准差"
        }
      ],
      "conditions": "成立前提：每折切分须复刻真实部署的独立边界（独立样本用分层 K 折，同体多行用分组 K 折，时序用前向滚动）；一切插补、标准化与特征选择严格封装在训练折内部防泄露。"
    },
    "boundaries": {
      "useWhen": [
        "多模型对比或超参数调优（如 λ、max_depth），独立样本优先分层 K 折（K = 5/10；n < 50 可考虑留一法）",
        "样本有限时降低单次切分随机波动，稳健评估样本外误差均值 ± 标准差"
      ],
      "avoidWhen": [
        "时间序列预测未来却用随机 K 折（前视泄露），须改用滚动回测",
        "同体多行（同患者/门店/设备）随机切分导致跨折串扰，须改用分组 K 折",
        "反复按测试集结果改模型，使其丧失独立终审资格"
      ],
      "compareWith": [
        {
          "targetId": "backtest",
          "targetName": "滚动回测与预测误差",
          "diff": "CV 默认样本可交换；时序须用只看历史、预测未来的滚动回测。"
        },
        {
          "targetId": "bootstrap",
          "targetName": "Bootstrap 自助法",
          "diff": "Bootstrap 有放回重抽样估参数抽样分布；CV 无放回留折估预测误差。"
        },
        {
          "targetId": "ridge",
          "targetName": "共线性、岭回归与 Lasso",
          "diff": "正则化约束复杂度，CV 在训练折内客观选定惩罚强度 λ。"
        }
      ]
    },
    "coreCase": {
      "title": "同一病患多次随访记录的“随机 K 折泄露”反例",
      "setup": "（教学示例）120 位患者的 1200 条随访记录用于预测并发症。按行随机 5 折 CV 准确率虚高达 94%，改为按患者 ID 分组（Group 5-Fold）后骤降至 76%——随机切分泄露了同一患者的前后记录。",
      "takeaway": "切分边界必须对齐上线场景：独立分层、同体分组、时序滚动，且所有预处理都封装在训练折内部。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "全量插补、标准化或特征筛选后再做 CV，造成验证分数虚高。",
      "在测试集上反复调参挑最高分，丧失独立终审意义。",
      "极度失衡分类不用分层 K 折，导致个别验证折缺少正类。"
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
      "body": "ROC 曲线源于二战雷达信号检测，用于权衡发现目标（真阳性率）与误报（假阳性率）；C. J. van Rijsbergen（1979）在信息检索中系统提出精确率与召回率的调和平均 F-measure，成为不平衡分类评价核心工具。",
      "source": "二战雷达信号检测理论与 James P. Egan (1975), Signal Detection Theory and ROC Analysis；C. J. van Rijsbergen (1979), Information Retrieval (2nd ed., Butterworths)"
    },
    "formula": {
      "expr": "\\begin{aligned} \\mathrm{Precision} &= \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FP}}, \\qquad \\mathrm{Recall} = \\frac{\\mathrm{TP}}{\\mathrm{TP}+\\mathrm{FN}} \\\\[4pt] F_1 &= \\frac{2\\,\\mathrm{Precision}\\cdot\\mathrm{Recall}}{\\mathrm{Precision}+\\mathrm{Recall}} \\\\[4pt] &= \\frac{2\\,\\mathrm{TP}}{2\\,\\mathrm{TP}+\\mathrm{FP}+\\mathrm{FN}} \\end{aligned}",
      "symbols": [
        {
          "sym": "TP, FP, FN, TN",
          "meaning": "混淆矩阵四格计数：真阳性、假阳性（误报）、假阴性（漏报）、真阴性",
          "scale": "非负整数；汇报比例前先列出四格原始计数与正类占比"
        },
        {
          "sym": "Precision / Recall",
          "meaning": "精确率衡量“报正中真”，召回率衡量“真例找回率”",
          "scale": "无量纲 [0, 1]；随决策阈值移动呈此消彼长"
        },
        {
          "sym": "ROC-AUC / PR-AUC",
          "meaning": "跨全部阈值汇总排序能力的曲线下面积",
          "scale": "无量纲 [0, 1]；极不平衡时 PR-AUC 对误报更敏感"
        }
      ],
      "conditions": "成立前提：指标基于固定阈值下的混淆矩阵。Precision 要求分母 TP+FP > 0，Recall 要求分母 TP+FN > 0；计数式 F_1 = 2TP/(2TP+FP+FN) 仅在 TP=FP=FN=0 时分母为零（例如 TP=FP=0, FN=5 时 Precision 未定义，调和式因 Precision 未定义不可直接代入，但计数式给出 F_1 = 0；若采用 scikit-learn zero_division=0 等库约定须另行注明）；比较模型须统一业务代价口径。"
    },
    "boundaries": {
      "useWhen": [
        "区分误报（FP）与漏报（FN）的不同业务代价",
        "类别不平衡场景（欺诈、故障、罕见病），规避“全猜多数类拿高准确率”陷阱"
      ],
      "avoidWhen": [
        "仅汇报单一准确率而不交代正类基准占比与四格计数",
        "概率直接用于风险定价——除 ROC-AUC 外还须检查校准曲线与 Brier 分数"
      ],
      "compareWith": [
        {
          "targetId": "logistic",
          "targetName": "逻辑回归 Logistic",
          "diff": "逻辑回归输出连续概率，分类指标评估选定阈值后的决策后果。"
        },
        {
          "targetId": "bayesian",
          "targetName": "条件概率与贝叶斯公式",
          "diff": "精确率强依赖正类先验基础率，极低患病率下仍可能偏低。"
        }
      ]
    },
    "coreCase": {
      "title": "“99% 准确率”的零作用故障检测器",
      "setup": "（教学示例）1000 件产品含 10 件缺陷品（1%）。全判“合格”的模型四格为 TP = 0, FP = 0, FN = 10, TN = 990，准确率 99%，召回率 0%；此时 TP + FP = 0，Precision 未定义，调和式因 Precision 未定义不可直接代入（若用库约定如 scikit-learn zero_division=0 须另行注明），而计数式给出 F_1 = 2·0/(2·0+0+10) = 0/10 = 0。",
      "takeaway": "指标先服从代价：漏放损失大则保召回率，误报代价高则严控精确率。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "1:99 失衡时只看 ROC-AUC，庞大的 TN 会把大量误报掩盖在极低假阳性率下。",
      "把高 ROC-AUC 当成概率准确：所有预测概率减半，AUC 不变但校准已失真。"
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
      "expr": "\\begin{aligned} \\Delta I(j, s) &= I(\\text{parent}) - \\frac{n_L}{n}I(\\text{left}) - \\frac{n_R}{n}I(\\text{right}) \\\\[4pt] F_m(\\mathbf{x}) &= F_{m-1}(\\mathbf{x}) + \\eta\\,h_m(\\mathbf{x}) \\end{aligned}",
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
          "diff": "单棵树靠剪枝与验证曲线选深；若需在回归任务（如共享单车小时租车量预测）中进一步降方差或降偏差，可用并行投票的随机森林（配合袋外 OOB 评估）或串行拟合残差的梯度提升 GBDT（配合小学习率与验证集早停）。"
        }
      ]
    },
    "coreCase": {
      "title": "共享单车高峰/平峰二分类深度剪枝（与建模实验室同源）",
      "setup": "（教学模拟，与建模实验室同源，min_samples_leaf = 1）以气温指标 x₁ 与湿度/时段适宜度 x₂ 判别共享单车高峰与平峰需求（混入约 15% 现实天气与临时活动噪声），按 Gini 准则观察最大树深从 1 增至 6 的剪刀差分叉：深度 1 时训练/验证准确率分别为 72.7% / 78.9%（欠拟合）；深度 3（8 叶）时验证准确率达到峰值 83.3%（训练 87.3%）；继续放任生长至深度 5–6（18–19 叶），训练准确率攀升至 97.3%，验证准确率却回落至 82.2%（泛化差距扩大到 15.1%）。",
      "takeaway": "未剪枝深树会为噪声样本切出碎片矩形，必须借助 max_depth、min_samples_leaf 剪枝并对照验证曲线选深；配套实验室还提供 45° 斜对角边界反例，直观暴露轴平行切分的阶梯近似局限。",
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
      "body": "无标签分群最直观的做法是交替分配样本与更新 K 个质心：该算法由 Steinhaus 与 Lloyd（1957）在量化中提出，由 MacQueen（1967）命名为 k-means。因 K-means 隐含球形等大簇假设，Ester 等人（1996）提出按局部密度连通聚类的 DBSCAN，可发现弯曲簇并识别噪声点。",
      "source": "S. P. Lloyd (1957/1982); J. MacQueen (1967); M. Ester et al. (1996), KDD-96"
    },
    "formula": {
      "expr": "\\begin{aligned} \\min_{C_1,\\dots,C_K} &\\sum_{k=1}^{K}\\sum_{\\mathbf{x}_i \\in C_k} \\|\\mathbf{x}_i - \\boldsymbol{\\mu}_k\\|_2^2 \\\\[4pt] \\text{DBSCAN core:}\\quad &|N_\\varepsilon(\\mathbf{x}_i)| \\ge \\mathrm{MinPts} \\end{aligned}",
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
      "conditions": "成立前提：经典 K-means 以欧氏距离度量样本差异，特征量纲不同时必须先标准化，并建议多次随机初始化以降低陷入局部最优的风险；簇近似球形是其聚类效果较好的有利条件，并非算法成立的必要条件。DBSCAN 基于密度划分样本，不同簇密度相近时效果更好（有利条件），密度差异很大时单一阈值可能失效；ε 与 MinPts 需配合 k-距离拐点图选定。"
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
      "setup": "（教学示例，与建模实验室同源）18 条记录按“月购书册数（1–15 册）”与“年度学习支出（2000–10500 元）”做 K = 3 聚类。未标准化时欧氏距离被年度支出主导，纯度仅 0.67（12/18）；开启 Z-score 标准化后三群完整分离，纯度升至 1.00（18/18）。迭代步进、多种子与双月牙失效对照可在配套实验室直接操作。",
      "takeaway": "聚类无标准答案，必须交代标准化口径、多粒种子 SSE 稳定性及各群业务画像。",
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
      "body": "1901 年 Karl Pearson 从几何视角提出寻找使散点垂直投影距离平方和最小的直线或平面，对称对待各坐标轴；1933 年 Harold Hotelling 从代数方差最大化独立重建该方法，并命名为“主成分分析（PCA）”。",
      "source": "Karl Pearson (1901), Philosophical Magazine; Harold Hotelling (1933), Journal of Educational Psychology"
    },
    "formula": {
      "expr": "\\begin{aligned} \\mathbf{Z} &= \\mathbf{X}_c \\mathbf{W}, \\qquad \\boldsymbol{\\Sigma}\\mathbf{w}_k = \\lambda_k \\mathbf{w}_k \\\\[4pt] \\mathbf{w}_k &= \\arg\\max_{\\|\\mathbf{w}\\|_2=1,\\, \\mathbf{w}\\perp \\mathbf{w}_{1:k-1}} \\mathbf{w}^\\top \\boldsymbol{\\Sigma} \\mathbf{w} \\end{aligned}",
      "symbols": [
        {
          "sym": "X_c",
          "meaning": "中心化（及异量纲时标准化）后的 n × p 数据矩阵",
          "scale": "异量纲须先 z-score 标准化（等价分解相关矩阵）；同量纲且方差含权重才可仅中心化"
        },
        {
          "sym": "w_k",
          "meaning": "第 k 主成分的单位载荷方向，满足 ||w_k||_2 = 1 且两两正交",
          "scale": "无量纲；整体取反（-w_k）仍代表同一主轴"
        },
        {
          "sym": "λ_k / Σ λ_j",
          "meaning": "第 k 主成分方差解释率，累计值用于选定保留维度 m",
          "scale": "无量纲 [0, 1]；按 λ_1 ≥ λ_2 ≥ … ≥ λ_p 降序排列"
        }
      ],
      "conditions": "成立前提：须按列中心化（异量纲须标准化）；用于监督建模时必须仅在训练折拟合均值、标准差与投影矩阵以防泄露；PCA 属无监督线性投影，只最大化输入方差，不保证对齐下游目标 y。"
    },
    "boundaries": {
      "useWhen": [
        "数值特征多且高度相关，需压缩降维、去共线性或做二维/三维可视化",
        "借载荷矩阵把相关指标归纳为少数正交综合维度"
      ],
      "avoidWhen": [
        "误把最大方差方向当成最能区分目标 y 的方向——关键信号可能藏在低方差后成分",
        "数据具强非线性流形（如瑞士卷、同心圆），线性投影会压叠原本分开的簇",
        "存在极端离群点，平方方差会被单点拉偏第一主成分"
      ],
      "compareWith": [
        {
          "targetId": "ridge",
          "targetName": "共线性、岭回归与 Lasso",
          "diff": "PCA 无监督合成正交新坐标；岭回归/Lasso 在目标 y 引导下收缩原系数。"
        },
        {
          "targetId": "kmeans",
          "targetName": "K-means、层次聚类与 DBSCAN",
          "diff": "PCA 压缩特征列（找正交轴），聚类划分样本行（找相似群）。"
        },
        {
          "targetId": "weighted",
          "targetName": "同向化、归一化与加权和",
          "diff": "PCA 权重纯由方差相关结构决定，客观但未必契合决策价值偏好。"
        }
      ]
    },
    "coreCase": {
      "title": "月收入（元）与工龄（年）PCA：量纲绑架如何让第一主成分偏到 0.1°？",
      "setup": "（教学示例，与建模实验室同源）60 名员工的“月收入（元）”与“工龄（年）”强相关（r ≈ 0.86）但尺度差数百倍：未标准化时 PC1 倾角仅 0.1°、载荷 [1.000, 0.001]，被月收入绑架；Z-score 标准化后恢复 45.0° 联合方向（载荷 [0.707, 0.707]），方差解释率 93.06%。投影旋转与环形失效边界可在配套实验室对照。",
      "takeaway": "汇报 PCA 须附标准化口径、载荷方向与重构误差；接监督建模时仅在训练折拟合投影矩阵。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "异量纲未标准化就分解协方差矩阵，单位最大的列独占 PC1。",
      "把主成分得分直接当排名而忽略载荷符号任意性。",
      "交叉验证前对全量数据做 PCA 降维，造成信息泄露。"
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
      "body": "1919 年 Warren M. Persons 提出将时间序列拆为趋势、周期、季节与余项；1990 年 Robert B. Cleveland 等提出基于局部加权回归（Loess）的 STL 分解，支持随时间演变的季节振幅并增强异常稳健性。",
      "source": "Warren M. Persons (1919), Review of Economic Statistics；Robert B. Cleveland, William S. Cleveland, Jean E. McRae & Irma Terpenning (1990), \"STL: A Seasonal-Trend Decomposition Procedure Based on Loess\", Journal of Official Statistics, Vol. 6, No. 1, pp. 3–73"
    },
    "formula": {
      "expr": "\\begin{aligned} y_t &= T_t + S_t + R_t \\quad (\\text{additive}) \\\\ y_t &= T_t \\cdot S_t \\cdot R_t \\iff \\ln y_t = \\ln T_t + \\ln S_t + \\ln R_t \\end{aligned}",
      "symbols": [
        {
          "sym": "T_t",
          "meaning": "长期趋势-周期项",
          "scale": "与原序列 y_t 同量纲"
        },
        {
          "sym": "S_t",
          "meaning": "固定周期 m 内的季节项",
          "scale": "加法下同量纲（均值近 0）；乘法下为无量纲比率（均值近 1，需 y_t > 0）"
        },
        {
          "sym": "R_t",
          "meaning": "扣除趋势与季节后的余项波动",
          "scale": "若仍含明显周期或趋势，说明 m 或加/乘法选型不当"
        }
      ],
      "conditions": "成立前提：采样频率稳定且周期 m ≥ 2；乘法分解及对数变换严格要求全序列 y_t > 0（含零或负值时未定义，须改用加法或核查平移）。"
    },
    "boundaries": {
      "useWhen": [
        "新序列探索诊断：辨识趋势、周期长度与振幅是否随水平放大",
        "季节调整（看剔除旺淡季后的真实走势）或定位突发异常日期"
      ],
      "avoidWhen": [
        "把居中移动平均或全序列 STL 的 T_t、S_t 直接当预测特征（偷看未来，前视泄露）",
        "序列不足 2 个完整周期就强做季节分解"
      ],
      "compareWith": [
        {
          "targetId": "smoothing",
          "targetName": "指数平滑与 Holt–Winters",
          "diff": "分解重在回看拆解历史；指数平滑单向递推，可直接外推未来。"
        },
        {
          "targetId": "arima",
          "targetName": "ARIMA 与季节 ARIMA",
          "diff": "分解显式拆出确定性结构；ARIMA 用差分与自相关刻画随机依赖。"
        }
      ]
    },
    "coreCase": {
      "title": "航空客运量：为何季节波动越长越大时应选乘法（或对数加法）分解",
      "setup": "（教学示例）6 年月度客流从 10–14 万人次（暑淡差 4 万）升至 30–42 万人次（暑淡差 12 万）。加法分解余项 R_t 呈哑铃状周期残留；改用乘法（或 ln y_t 后 STL）则季节比率稳在约 0.83–1.17，余项接近白噪声。",
      "takeaway": "振幅恒定选加法，振幅随水平成比例放大选乘法（或对数后加法）。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把居中移动平均结果直接作预测特征，引入前视泄露导致上线失效。",
      "忽略春节移动、大小月等日历效应，把错位误判为突发异常。"
    ],
    "hasLab": false
  },
  "smoothing": {
    "id": "smoothing",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "从库存补货痛点诞生的指数衰减权重",
      "body": "20 世纪 50 年代管理海量备件库存时，重新拟合回归成本过高而简单移动平均权重呆板。Brown (1956) 提出递推更新的简单指数平滑，Holt (1957) 加入线性趋势，Winters (1960) 再纳入季节项，形成供应链预测通用的 Holt–Winters 家族。",
      "source": "Robert G. Brown (1956), Exponential Smoothing for Predicting Demand；Charles C. Holt (1957), ONR Research Memorandum No. 52 (reprinted 2004, Int. J. Forecasting)；Peter R. Winters (1960), \"Forecasting Sales by Exponentially Weighted Moving Averages\", Management Science, Vol. 6, No. 3, pp. 324–342"
    },
    "formula": {
      "expr": "\\begin{aligned} \\ell_t &= \\alpha(y_t - s_{t-m}) + (1-\\alpha)(\\ell_{t-1}+b_{t-1}) \\\\[3pt] b_t &= \\beta(\\ell_t-\\ell_{t-1})+(1-\\beta)b_{t-1} \\\\[3pt] s_t &= \\gamma(y_t-\\ell_t)+(1-\\gamma)s_{t-m} \\\\[3pt] \\hat{y}_{t+h\\mid t} &= \\ell_t + h b_t + s_{t+h-m(\\lfloor (h-1)/m \\rfloor + 1)} \\end{aligned}",
      "symbols": [
        {
          "sym": "α, β, γ",
          "meaning": "水平、趋势、季节平滑系数，权衡新观测与历史记忆",
          "scale": "无量纲 (0, 1)；越近 1 响应越快但易放大噪声"
        },
        {
          "sym": "ℓ_t, b_t, s_t",
          "meaning": "t 时刻水平、趋势斜率与周期 m 季节项（加法形式）",
          "scale": "ℓ_t、s_t 同 y 量纲，b_t 为 [单位/期]；乘法 s_t 要求 y_t > 0"
        },
        {
          "sym": "h",
          "meaning": "向前预测步数",
          "scale": "正整数；中长期外推常加阻尼系数 φ ∈ (0, 1)"
        }
      ],
      "conditions": "α, β, γ ∈ [0, 1] 且周期 m 已知，预测时按周期回绕引用最近季节项（1 ≤ h ≤ m 时即取上一周期同位置季节项）；长期外推建议加阻尼系数 φ ∈ (0, 1) 防直线过冲。"
    },
    "boundaries": {
      "useWhen": [
        "中短期单变量预测（销量、负荷、补货），具清晰水平、趋势或稳定周期。",
        "需快速批量建模且状态（水平/趋势/季节）易于业务解释。"
      ],
      "avoidWhen": [
        "含零或负值却选乘法季节项，易除零或变号。",
        "未来由促销、政策等外部冲击主导，单变量平滑无法吸收外生信息。",
        "长期外推（如 3 年）却用无阻尼趋势，易直线过冲偏离容量上限。"
      ],
      "compareWith": [
        {
          "targetId": "naive",
          "targetName": "朴素法与季节朴素法",
          "diff": "α = 1 且无趋势/季节时退化为朴素法；上线前应以季节朴素法作基线。"
        },
        {
          "targetId": "arima",
          "targetName": "ARIMA",
          "diff": "指数平滑按状态递推、调参稳；ARIMA 按差分与滞后自相关刻画震荡。"
        },
        {
          "targetId": "var",
          "targetName": "外生回归与 VAR",
          "diff": "外生冲击或关联序列主导时，需扩展外生项或转多变量模型。"
        }
      ]
    },
    "coreCase": {
      "title": "便利店周销量：平滑系数权衡与阻尼防过冲",
      "setup": "（教学模拟）3 年周销具上升趋势与夏旺冬淡周期。加法 Holt–Winters 若设 α = 0.85，单周暴雨会拽低预测；经滚动验证选定 α=0.28, β=0.06, γ=0.15, φ=0.92 后，8 周滚动 RMSE 较季节朴素法降 24%，并阻尼防过冲。",
      "takeaway": "平滑系数需在“跟住转向”与“抗随机噪声”间平衡，并由滚动回测而非样本内拟合确定。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "用样本内误差挑 α = 0.99 追逐噪声，多步滚动回测反输季节朴素法。",
      "含 0 值序列硬套乘法季节模型，引发数值崩溃。",
      "结构断点（如新开竞品）后未重置平滑状态或标注干预。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）销量连涨两年后，若用无阻尼线性趋势（φ = 1）直推未来 104 周，会怎样？",
      "reasoning": "预测会严重过冲：h·b_t 无限直线放大近期斜率，超出物理接待上限。中长期应设阻尼 φ ∈ (0.8, 0.98) 让趋势收敛。"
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
      "expr": "\\begin{aligned} \\phi(B)(1 - B)^d y_t &= c + \\theta(B)\\varepsilon_t \\\\ \\phi(B) = 1 - \\sum_{i=1}^{p}\\phi_i B^i, &\\quad \\theta(B) = 1 + \\sum_{j=1}^{q}\\theta_j B^j \\end{aligned}",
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
      "conditions": "成立前提：经 d 次常规差分（及 D 次季节差分）后的序列须达到弱平稳（均值与自协方差不随时间漂移），特征根满足平稳性与可逆性条件，且拟合残差须通过白噪声（Ljung–Box）检验；跨差分阶数 d 的似然值与 AIC/AICc 不可直接比较。"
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
      "setup": "（教学模拟）某城市连续 5 年（60 个月）的月度用电量呈逐年增长且冬夏双峰。原序列高度非平稳，先做 1 次季节差分（m = 12）与 1 次常规差分（d = 1, D = 1，有效样本 n_eff = 60 − 12 − 1 = 47 期）后序列均值与方差趋于平稳。候选模型 ARIMA(1,1,1)(0,1,1)_{12} 与 ARIMA(0,1,1)(0,1,1)_{12} 的残差 Ljung–Box 检验均未见显著自相关，但后者参数更精简且在近 12 个月滚动回测中 MAE 更低，因此入选。",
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
