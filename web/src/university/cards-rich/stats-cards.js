// 大学知识卡片富内容：统计与推断（第 0–4 章，12 张核心卡）
// 遵循《MMG 知识卡片板块全局设计总纲》三维自由度与质量底线

export const RICH_CARDS_STATS = {
  "population": {
    "id": "population",
    "depth": "light",
    "entryAngle": "counterexample",
    "origin": {
      "title": "240 万份问卷为何败给 5 万份样本",
      "body": "1936 年美国大选前，《文学文摘》（The Literary Digest）寄出约 1000 万张问卷、收回约 240 万份，预测兰登获胜，结果罗斯福以 60.8% 普选票大胜。核心败因不是样本太小，而是抽样框取自电话簿与汽车登记名单，叠加低回复率下的无回答偏差，系统性漏掉了大量低收入选民；同期盖洛普仅抽样约 5 万人，却因抽样框更接近目标总体而判断正确。",
      "source": "Peverill Squire (1988), \"Why the 1936 Literary Digest Poll Failed\", Public Opinion Quarterly, 52(1), 125–133."
    },
    "formula": null,
    "boundaries": {
      "useWhen": [
        "抽样或建模立项前，先核对抽样框覆盖率（名单人数 / 目标总体人数）与回复率（经验上常以 < 60% 作排查参考线，但无回答偏差取决于失访是否与目标指标相关），明确可推广边界。",
        "数据来自线上扫码问卷、平台日志或志愿报名等非概率渠道时，先排查覆盖遗漏（undercoverage）与自选择偏差，再决定是否加权或收窄结论范围。"
      ],
      "avoidWhen": [
        "已获得研究范围内的全部普查记录且无测量遗漏时，无需再把普查当作抽样样本处理。",
        "仅做单组内部描述而不准备外推至更大总体时，不要强行构造虚假的总体边界。"
      ],
      "compareWith": [
        {
          "targetId": "sampling",
          "targetName": "简单随机与分层抽样",
          "diff": "本卡界定「名单覆盖谁」（抽样框），分层抽样解决「在给定名单里怎么抽、怎么加权还原」。"
        },
        {
          "targetId": "data-cleaning",
          "targetName": "缺失机制与插补",
          "diff": "抽样框遗漏是对象压根未进入名单；缺失数据是对象已在样本中但部分字段未记录。"
        }
      ]
    },
    "coreCase": {
      "title": "校园食堂满意度扫码调查的抽样框缺口",
      "setup": "某校有 20000 名本科生，调查只在午高峰一楼窗口放二维码，回收 1800 份问卷。大四实习生、常去二楼或外卖就餐的学生几乎没有机会扫码。",
      "takeaway": "样本量扩大十倍也修不好抽样框缺口；报告结论时须把适用范围收窄为「午高峰一楼就餐群体」，或改用学号名册作为抽样框重新抽样。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把「样本量大」等同于「有代表性」——有偏抽样框只会把偏差估计得更精确。",
      "分析结束后才写总体定义，导致结论悄然从「扫码受访者」外推成「全校学生」。"
    ],
    "hasLab": false
  },
  "sampling": {
    "id": "sampling",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "从「凭经验挑典型」到 Neyman 分层随机抽样",
      "body": "20 世纪初，社会调查曾流行「立意抽样」（purposive selection），由专家凭经验挑选「最像平均水平」的地区代表全国。1934 年，耶日·奈曼（Jerzy Neyman）在英国皇家统计学会发表里程碑论文，从数学上证明按已知辅助特征分层并在层内随机抽样不仅可量化抽样误差，还能按各层规模与层内离散程度做最优样本量分配，大幅压缩估计方差。",
      "source": "Jerzy Neyman (1934), \"On the Two Different Aspects of the Representative Method: The Method of Stratified Sampling and the Method of Purposive Selection\", Journal of the Royal Statistical Society, 97(4), 558–625."
    },
    "formula": {
      "expr": "\\hat{\\mu}_{\\mathrm{st}} = \\sum_{h=1}^{H} W_h \\bar{y}_h, \\qquad W_h = \\frac{N_h}{N}, \\qquad n_h^{\\mathrm{Neyman}} \\propto N_h S_h",
      "symbols": [
        {
          "sym": "H",
          "meaning": "总层数（各层互斥且并集覆盖整个抽样框）",
          "scale": "正整数，通常 2–10 层，每层样本量 n_h ≥ 2 才可估计层内方差"
        },
        {
          "sym": "N_h, N",
          "meaning": "第 h 层的总体规模与总体总规模",
          "scale": "无量纲计数；权重 W_h ∈ (0,1) 且 ΣW_h = 1"
        },
        {
          "sym": "\\bar{y}_h",
          "meaning": "第 h 层样本均值",
          "scale": "与观测指标 y 同单位（如元、分、百分比）"
        },
        {
          "sym": "S_h",
          "meaning": "第 h 层的层内总体标准差（预估或历史值）",
          "scale": "与 y 同单位；波动越大的层应分配越多样本"
        }
      ],
      "conditions": "成立前提：各层互斥且并集完整覆盖目标抽样框（ΣW_h = 1），层内采用概率随机抽样；均值无偏估计需每层 n_h ≥ 1，估计层内方差与标准误须 n_h ≥ 2。Neyman 最优分配还假定各层单位抽样成本相同且总样本量 n 固定（若分配结果超出 N_h 须设为普查后重配），并需事先预估各层标准差 S_h。"
    },
    "boundaries": {
      "useWhen": [
        "总体内部存在明显的已知异质分组（如校区、年级、城市等级），且抽样前就能查到各层总体占比 W_h。",
        "小规模子群（如占比仅 5% 的特殊用户）也需要单独给出可靠估计，需过抽样后再加权还原。"
      ],
      "avoidWhen": [
        "分层变量与目标指标几乎无关时，分层带来的方差缩减微乎其微，反而增加组织与加权成本。",
        "抽样前无法获知每层的总体规模 N_h 或无法把名单按层切分，此时分层加权权重无从落地。"
      ],
      "compareWith": [
        {
          "targetId": "population",
          "targetName": "总体、样本与抽样框",
          "diff": "分层抽样要求抽样框本身已完整覆盖目标总体，并附带准确的分层标签。"
        },
        {
          "targetId": "interval",
          "targetName": "点估计、标准误与置信区间",
          "diff": "分层后的标准误须按层内方差加权合成，直接套简单随机抽样公式会高估或低估区间宽度。"
        }
      ]
    },
    "coreCase": {
      "title": "双校区等额抽样为何不能直接求平均",
      "setup": "甲校区占全校 80%（8000 人），乙校区占 20%（2000 人）。两校区各随机抽取 100 人，测得班车满意率分别为 60% 与 90%。",
      "takeaway": "等权平均给出 (60%+90%)/2 = 75%，把乙校区权重从 20% 人为放大到 50%（绝对权重放大 2.5 倍，相对甲校区的权重比放大 4 倍）；按总体占比加权还原得 0.8×60% + 0.2×90% = 66%，才是全校满意率的无偏估计。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "采用不等比例分层抽样后忘记按 W_h 加权，直接把所有样本混在一起算算术平均。",
      "把「整群抽样」（随机抽几个班再全班调查）误当成「分层抽样」（每个班都抽几个人），前者通常会放大方差。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）若把双校区学生分成 6 个学院，为省交通费随机抽 2 个学院做全院调查，再按简单随机抽样公式 s/√n 计算总体均值的标准误，结果会怎样？",
      "reasoning": "这属于“整群抽样”而非“分层抽样”。当同一学院内部学生背景更相似（组内正相关，ICC > 0）时，设计效应 DEFF > 1，实际抽样方差通常远大于简单随机抽样；仍套用 s/√n 会系统性低估标准误，导致区间偏窄、误判风险变差（若极端呈组内负相关则方向相反）。"
    }
  },
  "experiment": {
    "id": "experiment",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "从「品茶女士」到现代随机对照试验",
      "body": "在观察数据里，接受新方案的对象往往本来就与对照组不同（混杂偏倚）。1935 年，罗纳德·费希尔（R. A. Fisher）在《实验设计》一书中确立了随机化、重复与局部控制三大原则，用「女士品茶」说明随机化如何把未知混杂转化为可计算的随机误差。1948 年，英国医学研究理事会（MRC）开展链霉素治疗肺结核试验，首次在医学临床中完整采用随机分组与盲法评估，奠定了现代随机对照试验（RCT）的范式。",
      "source": "R. A. Fisher (1935), The Design of Experiments; Medical Research Council (1948), \"Streptomycin Treatment of Pulmonary Tuberculosis\", British Medical Journal, 2(4582), 769–782."
    },
    "formula": null,
    "boundaries": {
      "useWhen": [
        "需要回答因果问题（「换用方案 A 是否导致指标变化」），且研究者能够主动、随机地分配干预。",
        "存在难以观测的潜在混杂因素（如学生自律程度、用户活跃习惯），希望通过随机化在期望意义上平衡两组基线。"
      ],
      "avoidWhen": [
        "干预涉及伦理、法律或物理不可行（如强制分配吸烟或城市气候条件），只能转用观察研究配合混杂控制。",
        "处理组与对照组之间存在强烈溢出/串扰（spillover，如社交网络传播或同一班级共享资料），违背稳定个体处理值假设（SUTVA）。"
      ],
      "compareWith": [
        {
          "targetId": "factorial",
          "targetName": "区组与析因设计",
          "diff": "完全随机对照把所有对象混合随机分组；区组与析因设计进一步在已知背景层内随机化，或同时考察多因素交互效应。"
        },
        {
          "targetId": "correlation",
          "targetName": "相关性分析",
          "diff": "相关系数只度量两变量的统计伴随关系，无法区分因果方向与第三变量混杂；随机对照通过干预机制识别因果效应。"
        }
      ]
    },
    "coreCase": {
      "title": "自愿报名「新习题册」的成绩提升能否归因于教材",
      "setup": "学校提供新版数模辅导册供学生自愿申领，期末统计发现申领组均分比未申领组高 7.5 分。然而申领组入学摸底成绩原本就高 6.2 分，且每周自习时长多出 3 小时。",
      "takeaway": "观察研究里的组间差混入了学习动机与基础水平；只有对同一批愿意参与的学生按随机号分配新旧教材（并尽量对阅卷老师设盲），才能把教材本身的净效应分离出来。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "随机分组后因部分实验组对象未按要求执行而把他们直接删掉，破坏了随机化平衡（应以意向性分析 ITT 为主分析）。",
      "样本量很小时误以为「随机分配就一定保证基线完全一致」——随机化只在平均意义上平衡，小样本仍应检查基线差异或改用区组随机。",
      "把观察研究里的「统计显著」直接写成「因果效应」。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）在同一间大教室里把 80 名学生随机分为 A/B 两组，A 组发新版辅导册、B 组不发，但允许课下自由借阅与共享笔记。期末比较两组均分能否准确识别教材净效应？",
      "reasoning": "不能。对照组通过借阅间接接受了干预（溢出/串扰效应），违背稳定个体处理值假设（SUTVA）。两组观测差会被大幅稀释甚至归零，因果识别失败；应改为按班级或宿舍楼做整群随机化。"
    }
  },
  "data-cleaning": {
    "id": "data-cleaning",
    "depth": "medium",
    "entryAngle": "problem",
    "origin": {
      "title": "缺失本身也是信息：Rubin 的三种缺失机制",
      "body": "早期数据分析常把带空值的整行直接删掉，或随手填上列均值。1976 年，唐纳德·鲁宾（Donald B. Rubin）在 Biometrika 发表奠基论文，严格界定了三种缺失机制：完全随机缺失（MCAR，缺失与任何值无关）、随机缺失（MAR，缺失仅依赖已观测到的其他变量）与非随机缺失（MNAR，缺失依赖未观测到的真实值本身）。这一分类表明，选什么插补策略不取决于编程方便，而取决于「值为什么没被记下来」。",
      "source": "Donald B. Rubin (1976), \"Inference and Missing Data\", Biometrika, 63(3), 581–592."
    },
    "formula": null,
    "boundaries": {
      "useWhen": [
        "数据表中出现空白、NA、-999 等占位符，必须先核实其业务含义（是「真实为零」还是「未观测」）再决定清洗或插补。",
        "缺失比例较高（例如超过 5%–10%）且疑似与观测变量相关（MAR）时，采用多重插补或模型法以保留不确定性。"
      ],
      "avoidWhen": [
        "缺失属于 MNAR（例如高收入者刻意拒答收入、传感器超量程断流）却直接套用均值插补或简单删除，这会系统性扭曲总体估计。",
        "把「未发生的事件」（如未购买用户的客单价）硬插补成均值，制造不存在的观测记录。"
      ],
      "compareWith": [
        {
          "targetId": "dictionary",
          "targetName": "数据字典、主键与单位",
          "diff": "数据字典先查清空白、0 与特殊编码的语义定义；缺失机制再判断为何漏测及如何估计。"
        },
        {
          "targetId": "outliers",
          "targetName": "稳健异常检测 IQR / MAD",
          "diff": "缺失是没有观测值；异常值是已观测但极端偏离主体的数值，两者处理前都要先追溯采集源头。"
        }
      ]
    },
    "coreCase": {
      "title": "气象站降雨量表里的「空白」是无雨还是故障",
      "setup": "某流域 30 天日降雨量记录中，有 6 天为空白。核对设备日志发现：其中 4 天晴天无雨被记成空白（实为 0 mm），另 2 天暴雨导致翻斗雨量计堵塞断传（真实值极高，属 MNAR）。",
      "takeaway": "若把 6 个空白一刀切填 0 或填 24 天均值，不仅会压低平均与总降雨量，还会在最大暴雨恰逢断传日时漏掉真实峰值；正确做法是先按业务日志把晴天还原为 0 mm，再对 2 天故障日用邻近雨量站空间插补并标注不确定性区间。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "用单次列均值填充大量缺失值，会人为压扁样本方差、抬高后续检验的假显著率。",
      "在划分训练集与测试集之前对全量数据做插补，导致测试集信息泄漏进训练阶段。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）某毕业生起薪问卷缺失率达 22%，且事后核查发现月薪高于 1.5 万元的受访者更倾向于留空。若用已填答样本的列均值统一填补空白，总体平均起薪与方差估计会发生什么变化？",
      "reasoning": "这是典型的非随机缺失（MNAR）。用已填答均值填补不仅会系统性低估总体真实平均起薪，还会把 22% 的观测强行钉在均值处、人为压扁方差，使后续假设检验的假阳性率显著变差。"
    }
  },
  "quantile": {
    "id": "quantile",
    "depth": "light",
    "entryAngle": "definition",
    "origin": {
      "title": "从 Galton 的排序位置到统计软件的 9 种分位数定义",
      "body": "高尔顿（Francis Galton）在 19 世纪末引入四分位数与百分位数，用排序位置刻画不易受极端值拉偏的典型水平。有限样本插值口径因软件而异；1996 年 Hyndman 与 Fan 在 The American Statistician 梳理了 9 种样本分位数定义（R quantile 的 type=1..9 即源于此）。",
      "source": "Rob J. Hyndman & Yanan Fan (1996), \"Sample Quantiles in Statistical Packages\", The American Statistician, 50(4), 361–365."
    },
    "formula": {
      "expr": "Q(p) = \\inf\\{x \\in \\mathbb{R} : F(x) \\ge p\\}, \\qquad p \\in (0, 1)",
      "symbols": [
        {
          "sym": "p",
          "meaning": "目标分位概率（如 p = 0.5 为中位数，p = 0.95 为 95% 分位数）",
          "scale": "无量纲，取值范围 (0, 1)"
        },
        {
          "sym": "F(x)",
          "meaning": "累计分布函数（样本中对应经验分布函数 F_n(x)）",
          "scale": "无量纲，单调不减，值域 [0, 1]"
        },
        {
          "sym": "Q(p)",
          "meaning": "第 p 分位数",
          "scale": "与原始观测 x 同单位（如分钟、元、毫秒）"
        }
      ],
      "conditions": "成立前提：定量数据可按阶梯或插值口径（须注明，如 Hyndman–Fan type 1–9）计算；仅具序数尺度时应取阶梯定义（type 1）而避免数值插值；高分位（P95/P99）要求样本量足够大以控制尾部波动。"
    },
    "boundaries": {
      "useWhen": [
        "数据明显右偏或含极端尾部（如收入、等待时间、接口延迟），需要同时刻画典型水平（P50）与尾部服务水平（P90/P95/P99）。",
        "业务关注「大多数人经历什么」而非「总量按人数均摊是多少」。"
      ],
      "avoidWhen": [
        "业务核心是总成本、总能耗或总等待人时（总量 = 样本量 × 均值），此时只看中位数会忽略尾部对总量的巨大贡献。",
        "样本量极小（如 n < 10）却报告 P95 或 P99，高分位数几乎只由最大一两个观测决定，抽样波动极大。"
      ],
      "compareWith": [
        {
          "targetId": "median",
          "targetName": "中位数",
          "diff": "中位数是 p = 0.5 的特例；分位数把同一思想推广到任意比例位置（如 P25、P75、P95）。"
        },
        {
          "targetId": "variance",
          "targetName": "方差与标准差",
          "diff": "均值配合标准差刻画对称分布的中心与波动；中位数配合四分位距（P75−P25）刻画偏态分布更稳健。"
        }
      ]
    },
    "coreCase": {
      "title": "食堂窗口排班看均值还是看 P90 等待时间",
      "setup": "某窗口 5 位顾客等待时间为 2、3、3、4、28 分钟。均值为 8 分钟，中位数（P50）为 3 分钟，80% 的顾客等待不超过 4 分钟。",
      "takeaway": "均值 8 分钟对应总等待人时 40 人·分钟，适合估算整体损失；中位数 3 分钟适合刻画典型体验。实际制定 P90 服务承诺时，仍须扩大样本（n=5 下高分位波动极大）。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "小样本下直接比较 Excel、NumPy 与 R 算出的四分位数却未声明插值方法（如 linear 与 midpoint 差异）。",
      "用「中位数不变」推论「总体总量不变」，忽视尾部极端值对总预算的冲击。"
    ],
    "hasLab": false
  },
  "distribution": {
    "id": "distribution",
    "depth": "light",
    "entryAngle": "history",
    "origin": {
      "title": "Pearson 的直方图与 Tukey 的箱线图",
      "body": "1895 年，卡尔·皮尔逊（Karl Pearson）在伦敦皇家学会论文中首次造出「histogram」（直方图）一词，用来展示连续变量在不同区间上的频数密度。近八十年后，约翰·图基（John W. Tukey）在探索性数据分析（1970 年讲义、1977 年专著）中发明了箱线图（box-and-whisker plot），仅用中位数、上下四分位数与须线就能在有限空间内并排对比十几组分布的中心、离散与偏态。",
      "source": "Karl Pearson (1895), Philosophical Transactions of the Royal Society A, 186, 343–414; John W. Tukey (1977), Exploratory Data Analysis, Addison-Wesley."
    },
    "formula": null,
    "boundaries": {
      "useWhen": [
        "建模前快速诊断分布形态：直方图看单峰/双峰与偏态，箱线图做多组并排对比，经验分布函数（ECDF）直接读任意阈值以下的累计比例。",
        "向读者呈现完整分布而不依赖「数据近似正态」的先验假设。"
      ],
      "avoidWhen": [
        "数据呈明显双峰（如两个子群体混在一起）却只画箱线图——箱线图会完全隐藏双峰谷底，此时应叠加直方图、小提琴图或原始散点。",
        "样本量很小（如 n < 20）仍画多组距直方图，分箱边界微调就会让图形面目全非，直接画点图或 ECDF 更诚实。"
      ],
      "compareWith": [
        {
          "targetId": "quantile",
          "targetName": "均值、中位数与分位数",
          "diff": "分位数给出离散的数值摘要，ECDF 与箱线图则是这些分位点在图形上的完整呈现。"
        },
        {
          "targetId": "outliers",
          "targetName": "稳健异常检测 IQR / MAD",
          "diff": "箱线图须线外的孤立点本质上就是 Tukey 的 1.5×IQR 异常标记规则的可视化。"
        }
      ]
    },
    "coreCase": {
      "title": "同一批响应时间数据，为什么三幅图各讲各的话",
      "setup": "某系统 200 次请求的响应时间含 160 次正常请求（1–4 秒）与 40 次缓存未命中（12–15 秒）。",
      "takeaway": "直方图一眼暴露「双峰」结构；箱线图会把 40 个缓存未命中点画成须线外离群点簇，仍难看出它们构成独立第二峰与中间空档（两峰占比接近时更会完全遮蔽双峰）；ECDF 无需选分箱宽度，直接读出「5 秒内完成比例为 80%」。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "直方图随意调整分箱数（bins）以迎合预设形态，且纵轴未标明是频数、比例还是概率密度。",
      "仅凭箱线图对称就断定数据服从正态分布（均匀分布与对称双峰分布的箱线图同样对称）。"
    ],
    "hasLab": false
  },
  "outliers": {
    "id": "outliers",
    "depth": "medium",
    "entryAngle": "counterexample",
    "origin": {
      "title": "当异常点自己污染了均值与标准差：IQR 与 MAD 的稳健性",
      "body": "「均值 ± 3σ」受极端值遮蔽效应影响：混入极端大值会同时拉高均值和标准差，反而将异常点包进正常范围。Tukey（1977）提出 1.5×IQR 栅栏（崩溃点 25%）；Hampel（1974）证明中位数绝对偏差（MAD）崩溃点达 50%，即使近半数据受污染仍不失效。",
      "source": "John W. Tukey (1977), Exploratory Data Analysis; Frank R. Hampel (1974), \"The Influence Curve and Its Role in Robust Estimation\", JASA, 69(346), 383–393."
    },
    "formula": {
      "expr": "\\begin{aligned}\n\\mathrm{IQR} &= Q_3 - Q_1, \\quad [Q_1 - 1.5\\,\\mathrm{IQR},\\; Q_3 + 1.5\\,\\mathrm{IQR}] \\\\\n\\mathrm{MAD} &= \\mathrm{median}(|x_i - \\tilde{x}|) \\\\\nz_i^{\\mathrm{rob}} &= \\frac{0.6745\\,(x_i - \\tilde{x})}{\\mathrm{MAD}}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "Q_1, Q_3",
          "meaning": "样本下四分位数（P25）与上四分位数（P75）",
          "scale": "与原始观测 x 同单位；IQR ≥ 0"
        },
        {
          "sym": "\\tilde{x}",
          "meaning": "样本中位数（P50）",
          "scale": "与 x 同单位，崩溃点 50%"
        },
        {
          "sym": "\\mathrm{MAD}",
          "meaning": "各点到样本中位数的绝对偏差的中位数",
          "scale": "与 x 同单位；系数 0.6745 = Φ⁻¹(0.75) 用于在正态分布下使 MAD/0.6745 与 σ 一致"
        },
        {
          "sym": "z_i^{\\mathrm{rob}}",
          "meaning": "修正 Z 分数（常以 |z_i^rob| > 3.5 作为筛查警戒线）",
          "scale": "无量纲；仅当 MAD > 0 时有定义"
        }
      ],
      "conditions": "成立前提：极端污染占比须低于各自崩溃点（IQR 为 25%，MAD 为 50%）；1.5×IQR 与 |z_i^rob| > 3.5 是近似单峰轻尾（如正态）分布下的经验筛查线。若超半数观测取相同值，MAD = 0 导致修正 Z 分数未定义。"
    },
    "boundaries": {
      "useWhen": [
        "单变量连续样本（n ≥ 10）近似单峰轻尾且污染占比低于 25%（IQR）或 50%（MAD）时，用 1.5×IQR 或 |z_i^rob| > 3.5 筛查候选点。",
        "均值偏离中位数或标准差远大于 1.4826×MAD 时，提示 3σ 准则可能被遮蔽污染，宜切换稳健标尺复核。"
      ],
      "avoidWhen": [
        "高度离散且超半数取值相同（MAD = 0，修正 Z 分数分母为零失效）。",
        "分布天然重尾或强右偏（客流、极端降雨等），直接套等系数栅栏会误标真实高峰——应先变换或结合业务机制判断。"
      ],
      "compareWith": [
        {
          "targetId": "variance",
          "targetName": "方差与标准差",
          "diff": "标准差对极端值呈平方级敏感（崩溃点 0%）；IQR（崩溃点 25%）与 MAD（崩溃点 50%）抗污染能力更强。"
        },
        {
          "targetId": "residual",
          "targetName": "残差诊断与影响点",
          "diff": "本卡检测单变量边缘分布里的极端点；回归里还需区分高杠杆点与强影响点（如 Cook 距离），单看一维边缘会漏检多维组合异常。"
        }
      ]
    },
    "coreCase": {
      "title": "10 笔订单里混入 1 笔误录金额：3σ 为何漏网而 MAD 命中",
      "setup": "某店铺 10 笔订单为 48、50、51、52、53、54、55、56、58、520 元（第 10 笔漏打小数点，实为 52.0 元）。样本均值被拉到 99.7 元、样本标准差高达 147.7 元，520 元的常规 Z 分数仅 2.85（小于 3）。",
      "takeaway": "改用稳健尺度：中位数 53.5 元、线性插值分位数 Q1 = 51.25 元、Q3 = 55.75 元、IQR = 4.5 元（上栅栏 62.5 元）、MAD = 2.5 元（520 元的修正 Z 分数达 125.9）。筛出后须核对流水确认是误录还是真实大单，而非直接删除。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把「统计筛查标记为异常」直接等同于「自动删除该样本」，误删真实高峰或关键风险事件。",
      "在强右偏分布上不作变换就套等系数 1.5×IQR 或对称 MAD 栅栏，把正常长尾观测成批剔除。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "undefined",
      "prompt": "（选做·可跳过）某小型零件质检记录了 100 件产品的划痕条数，其中 68 件为 0 条、25 件为 1 条、7 件为 5–12 条。直接套用修正 Z 分数 M_i = 0.6745(x_i − median)/MAD 筛异常值会发生什么？",
      "reasoning": "样本中位数为 0，且超过半数观测都等于 0，导致中位数绝对偏差 MAD = 0，修正 Z 分数分母为零而未定义。对大量零堆积或高度离散的计数数据，不能机械套用 MAD 阈值，应改用分位数规则或零膨胀计数模型。"
    }
  },
  "bayesian": {
    "id": "bayesian",
    "depth": "deep",
    "entryAngle": "counterexample",
    "origin": {
      "title": "从 Bayes 的遗稿到 Laplace 的普遍形式",
      "body": "18 世纪的学者已经能从「已知原因」推导「结果出现的概率」，但如何反过来「由观测到的结果反推原因的概率」却悬而未决。英国牧师兼数学家托马斯·贝叶斯（Thomas Bayes）生前写下解法手稿却未发表，由好友理查德·普莱斯（Richard Price）整理并于 1763 年刊登在《伦敦皇家学会哲学汇刊》。1774 年，皮埃尔-西蒙·拉普拉斯（Pierre-Simon Laplace）独立提出并给出了今天广泛使用的离散与连续贝叶斯公式形式。",
      "source": "Thomas Bayes & Richard Price (1763), \"An Essay towards Solving a Problem in the Doctrine of Chances\", Philosophical Transactions of the Royal Society, 53, 370–418; Pierre-Simon Laplace (1774), \"Mémoire sur la probabilité des causes par les événements\"."
    },
    "formula": {
      "expr": "P(D \\mid +) = \\frac{P(+\\mid D)\\,P(D)}{P(+\\mid D)\\,P(D) + P(+\\mid \\neg D)\\,P(\\neg D)}",
      "symbols": [
        {
          "sym": "P(D)",
          "meaning": "先验概率（检测前的基线患病率或故障率）",
          "scale": "无量纲概率，取值 [0, 1]；且 P(¬D) = 1 − P(D)"
        },
        {
          "sym": "P(+\\mid D)",
          "meaning": "灵敏度 / 真阳性率（确有目标状态时呈阳性的概率）",
          "scale": "无量纲概率，取值 [0, 1]"
        },
        {
          "sym": "P(+\\mid \\neg D)",
          "meaning": "假阳性率（无目标状态时误报阳性的概率，等于 1 − 特异度）",
          "scale": "无量纲概率，取值 [0, 1]"
        },
        {
          "sym": "P(D \\mid +)",
          "meaning": "后验概率（观察到阳性结果后，确实处于目标状态的更新概率）",
          "scale": "无量纲概率，取值 [0, 1]；可作为下一次独立检测的新先验"
        }
      ],
      "conditions": "成立前提：事件 D 与 ¬D 互斥完备，总阳性率分母 P(+) = P(+|D)P(D) + P(+|¬D)P(¬D) > 0；多轮序贯更新把上一轮后验当作下一轮先验时，必须满足各次检测在给定真实状态下条件独立。"
    },
    "boundaries": {
      "useWhen": [
        "需要在已有先验比例（如罕见病患病率、设备基线故障率）的基础上，结合新证据（检测、告警、抽查）动态更新判断。",
        "涉及多轮序贯证据更新：把第一轮后验直接作为第二轮先验，逐步收敛对隐状态的认识。"
      ],
      "avoidWhen": [
        "多轮检测共享同一误差来源（例如同批次试剂交叉反应或同一传感器的系统漂移）却仍假设各次检测条件独立，会严重高估第二次阳性后的后验概率。",
        "先验概率与假阳性率完全缺乏依据却随意拍脑袋赋值，导致后验结果对主观假设过度敏感而不作灵敏度核查。"
      ],
      "compareWith": [
        {
          "targetId": "contingency",
          "targetName": "交叉表与条件比例",
          "diff": "用 1000 人自然频数四格表展开贝叶斯公式，本质上就是按行与按列求条件比例。"
        },
        {
          "targetId": "classification",
          "targetName": "混淆矩阵与分类指标",
          "diff": "分类评估中的精确率（PPV）正是贝叶斯后验 P(D|+)，灵敏度对应召回率（Recall），二者在类别极不平衡时会剧烈分离。"
        }
      ]
    },
    "coreCase": {
      "title": "1000 人罕见病初筛：假阳性陷阱与序贯复检",
      "caseKind": "teaching-simulation",
      "setup": "（教学数值模拟，与配套贝叶斯实验室默认预设同源）假设 1000 人筛查场景中，目标状态的先验患病率 p₀ = 1%（10 人患病、990 人健康）。试剂灵敏度 TPR = 95%（期望真阳性 9.5 人、漏检 0.5 人），假阳性率 FPR = 5%（健康人群中期望误报 49.5 人）。",
      "takeaway": "首次呈阳性时，真患者仅占 9.5 / (9.5 + 49.5) ≈ 16.1%（超过八成阳性是误报）；若改用条件独立的复检再次呈阳性，后验概率跃升至 78.5%，连续三次独立阳性达 98.6%；反之若第二次复检为阴性，后验会直接回落至 1.0%。在「贝叶斯实验室」中可直接拖动 p₀、TPR 与 FPR 观察 1000 人四格点阵与序贯曲线。"
    },
    "pitfalls": [
      "犯「基线率忽略」（base-rate fallacy）：把「患病时测出阳性的概率 95%」误读成「测出阳性时患病的概率 95%」。",
      "把同一份样本用同一试剂重测当成「条件独立证据」连续代入贝叶斯公式，虚增后验把握度。"
    ],
    "hasLab": true,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "unchanged",
      "prompt": "（选做·可跳过）沿用 1000 人筛查默认参数（先验 1%、灵敏度 95%、假阳性率 5%）：若某受检者初筛呈阳性（后验升至 9.5/59 ≈ 16.1%），随后换用另一批号且与初筛误差条件独立的试剂复检却呈阴性，后验患病概率会变为多少？",
      "reasoning": "把精确后验概率 9.5/59（≈ 16.1%）作为新先验，阴性似然比 LR− = (1 − 0.95) / (1 − 0.05) = 0.05 / 0.95 = 1/19，与首次阳性似然比 LR+ = 19 恰好互为倒数！因此一阳一阴之后，后验概率精确回落到 1.0%，与检测前的先验基准率保持不变；若直接用四舍五入后的 16.1% 计算，结果约为 0.9999%，仅有约 0.0001 个百分点的舍入差异。"
    }
  },
  "binomial": {
    "id": "binomial",
    "depth": "light",
    "entryAngle": "history",
    "origin": {
      "title": "从 Jacob Bernoulli 的《猜度术》到独立二元试验",
      "body": "雅各布·伯努利（Jacob Bernoulli）的遗作《猜度术》（1713）系统刻画了固定次数、独立同概率的二元试验，给出了成功次数的二项分布，并证明了历史上第一个大数定律。",
      "source": "Jacob Bernoulli (1713), Ars Conjectandi, Basel: Thurnisius."
    },
    "formula": {
      "expr": "\\begin{aligned} P(X = k) &= \\binom{n}{k} p^k (1 - p)^{n-k} \\\\ \\mathbb{E}[X] &= np, \\qquad \\mathrm{Var}(X) = np(1-p) \\end{aligned}",
      "symbols": [
        {
          "sym": "n",
          "meaning": "固定试验总次数",
          "scale": "正整数"
        },
        {
          "sym": "k",
          "meaning": "成功总次数",
          "scale": "整数，取值 0, 1, …, n"
        },
        {
          "sym": "p",
          "meaning": "单次试验的成功概率（各次相同且相互独立）",
          "scale": "无量纲概率，取值 [0, 1]"
        }
      ],
      "conditions": "成立前提：试验次数 n 事先固定、每次仅有两种互斥结果、各次相互独立且成功率 p ∈ [0, 1] 恒定；有限总体无放回抽样经验上常在抽样比 n/N < 5% 时用二项近似超几何分布。"
    },
    "boundaries": {
      "useWhen": [
        "试验次数 n 事先固定、每次仅有两种互斥结果（合格/不合格、点击/未点击）、各次相互独立且成功率 p 恒定。",
        "有限总体无放回抽样时，若抽样比例很小（通常 n/N < 5%），可用二项分布近似超几何分布。"
      ],
      "avoidWhen": [
        "从很小的批次中无放回抽检（如从 20 件里抽 8 件），每次抽走都会显著改变剩余合格率，应改用超几何分布。",
        "各次试验存在传染、排队拥堵或批次漂移导致独立性或 p 恒定性失效（出现过离散 overdispersion），此时二项方差 np(1−p) 会低估真实波动。"
      ],
      "compareWith": [
        {
          "targetId": "poisson",
          "targetName": "泊松计数与指数等待",
          "diff": "二项分布的试验次数 n 固定且有限；当 n 很大、p 很小且 λ = np 适中时，二项分布趋近泊松分布（用于无固定上限的时段计数）。"
        },
        {
          "targetId": "proportions",
          "targetName": "两比例比较",
          "diff": "二项分布描述单个二元过程的抽样分布；两比例比较则用于检验或估计两个独立二项过程成功率之差。"
        }
      ]
    },
    "coreCase": {
      "title": "合格率 95% 的产线抽检 20 件，恰有 2 件不合格有多常见",
      "setup": "某产线单件独立不合格概率 p = 0.05，随机抽检 n = 20 件，期望不合格数为 20×0.05 = 1 件。",
      "takeaway": "代入二项公式得 P(X=2) = C(20,2)×0.05²×0.95¹⁸ ≈ 18.9%，P(X≥2) ≈ 26.4%——即便产线正常，平均约每四批就有超过一批出现至少 2 件不合格，不宜仅凭一次出现 2 件次品就草率停线。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把「恰好 k 次成功」的 P(X=k) 错当成「至少 k 次成功」的尾部概率 P(X≥k)。",
      "忽略独立性假设，把同一台故障机器连续产出的 20 件零件当作 20 次独立伯努利试验。"
    ],
    "hasLab": false
  },
  "interval": {
    "id": "interval",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "Neyman 1937：随机的是区间，不是固定真值",
      "body": "1937 年，耶日·奈曼（Jerzy Neyman）在《伦敦皇家学会哲学汇刊》正式建立了置信区间理论。他刻意区分了「对未知固定参数的概率判断」与「区间构造规则的长期覆盖率」：在频率学派框架下，总体真值 μ 是固定常数，真正随抽样变化的是每次算出来的区间 [L, U]。95% 置信水平描述的是这套构造方法在重复独立抽样中覆盖真值的长期比例，而非「当前算出的这一条具体区间有 95% 概率包含真值」。",
      "source": "Jerzy Neyman (1937), \"Outline of a Theory of Statistical Estimation Based on the Classical Theory of Probability\", Philosophical Transactions of the Royal Society A, 236(767), 333–380."
    },
    "formula": {
      "expr": "\\bar{x} \\pm t_{\\alpha/2,\\,n-1}\\cdot \\mathrm{SE}, \\qquad \\mathrm{SE} = \\frac{s}{\\sqrt{n}}",
      "symbols": [
        {
          "sym": "\\bar{x}",
          "meaning": "样本均值（总体均值 μ 的点估计）",
          "scale": "与原始观测同单位"
        },
        {
          "sym": "\\mathrm{SE}",
          "meaning": "样本均值的标准误，衡量估计量在重复抽样中的波动",
          "scale": "与观测同单位；随 1/√n 缩小，样本量增至 4 倍区间才窄一半"
        },
        {
          "sym": "s, n",
          "meaning": "样本标准差（分母 n−1）与独立样本量",
          "scale": "s 与观测同单位；n 为正整数（≥ 2）"
        },
        {
          "sym": "t_{\\alpha/2,\\,n-1}",
          "meaning": "自由度 n−1 的 t 分布上侧 α/2 分位数（等于累计分布 1−α/2 分位；95% 置信度对应 α = 0.05，n = 30 时 t_{0.025,29} ≈ 2.045）",
          "scale": "无量纲正数；大样本时趋近 1.96"
        }
      ],
      "conditions": "成立前提：样本独立同分布（无时间自相关与整群相关），总体近似正态或样本量足够大以满足中心极限定理；置信度 1−α 刻画的是“重复抽样下区间覆盖真值的长期频率”，而非单次区间内真值的后验概率。"
    },
    "boundaries": {
      "useWhen": [
        "需要同时报告效应大小（点估计）与不确定性宽度，并判断该效应是否达到实际业务阈值（如「至少节省 1 分钟」）。",
        "样本独立且来自近似正态总体，或样本量足够大使得样本均值经中心极限定理近似正态。"
      ],
      "avoidWhen": [
        "样本量很小且原始分布严重偏态或存在极端值，直接套对称 t 区间会偏离名义覆盖率（应考虑 Bootstrap 区间或变换）。",
        "数据存在时间自相关或整群相关（如同一用户的连续多条记录），直接用 s/√n 会严重低估标准误、造出虚假过窄的区间。"
      ],
      "compareWith": [
        {
          "targetId": "significance",
          "targetName": "假设检验",
          "diff": "双侧 95% 置信区间不包含零等价于 α=0.05 下拒绝零假设，但置信区间额外给出了效应量级与精度宽度，能区分「统计显著」与「业务重要」。"
        },
        {
          "targetId": "bootstrap",
          "targetName": "Bootstrap 自助法",
          "diff": "经典 t 区间依赖解析标准误与渐近正态；对中位数、分位数或复杂比值等难写解析公式的统计量，可改用 Bootstrap 构造区间。"
        }
      ]
    },
    "coreCase": {
      "title": "统计显著却不达上线门槛：0.4 分钟的 95% 置信区间",
      "setup": "某流程优化在大样本测试中平均节省 0.4 分钟，95% 置信区间为 [0.2, 0.6] 分钟；而工程上线要求至少节省 1.0 分钟才值得改造。",
      "takeaway": "双侧 95% 区间完全在 0 右侧，等价于双侧零假设检验 μ = 0 在 α = 0.05 下显著（p < 0.05）；但整个区间远低于 1.0 分钟的业务门槛，结论应是「效果真实存在，但远未达到上线收益标准」。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "把「95% 置信区间 [0.2, 0.6]」误解为「95% 的个体观测值落在 0.2 到 0.6 之间」（那是预测区间/分位数区间，混淆了标准差 s 与标准误 s/√n）。",
      "误以为「两组各自的 95% 置信区间略有重叠就一定不显著」——两独立组差值的标准误是 √(SE₁²+SE₂²)，小于 SE₁+SE₂。",
      "只盯区间是否含 0，忽略区间端点对应的实际业务含义。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）收集同一位用户连续 30 天的每日学习时长，直接按 n = 30 套用经典公式 x̄ ± t_{0.025,29} · s/√30（上侧 2.5% 分位，约 2.045）构造 95% 置信区间，该区间的真实覆盖率还能达到 95% 吗？",
      "reasoning": "不能。相邻日期的学习时长通常存在正自相关，30 条记录包含的“有效独立样本量”远小于 30。直接套用 s/√n 会严重低估标准误，使区间过窄、名义 95% 覆盖率失效，应改用时序自相关稳健标准误（如 Newey–West）或块自助法。"
    }
  },
  "bootstrap": {
    "id": "bootstrap",
    "depth": "deep",
    "entryAngle": "history",
    "origin": {
      "title": "Efron 1979：「揪着自己的靴带把自己提起来」",
      "body": "传统统计推断要求为每个统计量推导解析标准误公式，遇到样本中位数、截尾均值、相关系数或复杂模型输出时往往无从下手。1979 年，布拉德利·埃夫隆（Bradley Efron）在《统计学年鉴》发表开创性论文，提出把现有样本本身当作「经验总体」，借助计算机反复有放回地重抽样来直接模拟统计量的抽样分布。他借用英语谚语「pull oneself up by one’s bootstraps」（自拔靴带，源自《敏豪生奇遇记》的文学典故）为其命名，开启了计算机密集型统计时代。",
      "source": "Bradley Efron (1979), \"Bootstrap Methods: Another Look at the Jackknife\", The Annals of Statistics, 7(1), 1–26."
    },
    "formula": {
      "expr": "\\begin{aligned}\n\\widehat{\\mathrm{SE}}_{\\mathrm{boot}} &= \\sqrt{\\frac{1}{B - 1}\\sum_{b=1}^{B}\\left(\\hat{\\theta}^{*(b)} - \\bar{\\theta}^*\\right)^2} \\\\\n\\bar{\\theta}^* &= \\frac{1}{B}\\sum_{b=1}^{B}\\hat{\\theta}^{*(b)}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "B",
          "meaning": "有放回重抽样次数（每次抽取与原样本同容量 n 的自助样本）",
          "scale": "正整数；估标准误通常 B ≥ 1000，估分位点区间建议 B ≥ 2000–5000"
        },
        {
          "sym": "\\hat{\\theta}^{*(b)}",
          "meaning": "第 b 个自助样本上计算出的目标统计量（如中位数、R²、比值）",
          "scale": "与原统计量 θ̂ 同单位"
        },
        {
          "sym": "\\bar{\\theta}^*",
          "meaning": "B 次自助统计量的蒙特卡洛均值",
          "scale": "与 θ̂ 同单位"
        },
        {
          "sym": "\\widehat{\\mathrm{SE}}_{\\mathrm{boot}}",
          "meaning": "统计量 θ̂ 的自助标准误估计",
          "scale": "与 θ̂ 同单位；仅度量抽样波动，不修复原样本本身的系统偏差"
        }
      ],
      "conditions": "成立前提：原样本代表目标总体且观测间独立（时序/整群数据须改用块自助或群组自助），目标统计量须足够平滑（满足渐近线性/可微等正则条件；对 max/min 等边界极值，标准非参数自助会失效）。"
    },
    "boundaries": {
      "useWhen": [
        "关注复杂统计量（中位数、P90、相关系数、两指标比值或回归系数函数），没有简洁可靠的解析标准误公式。",
        "样本独立且具备一定代表性（通常 n ≥ 20–30），分布形态偏态或未知，希望以最少分布假设评估估计不确定性。"
      ],
      "avoidWhen": [
        "样本量极小（如 n < 10）或关注样本最大值/最小值等边界极值——重抽样永远造不出超出原样本范围的新值，经验分布对尾部刻画严重失真。",
        "观测之间存在时间序列自相关或整群相关却直接做逐行独立重抽样（会打碎时间/群组结构，应改用块自助 Block Bootstrap 或按群组重抽样）。"
      ],
      "compareWith": [
        {
          "targetId": "permutation",
          "targetName": "置换检验",
          "diff": "Bootstrap 有放回重抽样，核心用于估计标准误与置信区间；置换检验无放回打乱分组标签，核心用于在零假设下构造精确或近似 p 值。"
        },
        {
          "targetId": "interval",
          "targetName": "点估计、标准误与置信区间",
          "diff": "经典参数区间靠分布假设与公式求标准误；Bootstrap 用计算模拟经验分布，在偏态场景下建议配合 BCa（偏差校正加速）区间。"
        }
      ]
    },
    "coreCase": {
      "title": "单次调查 40 名学生通勤时间，如何给中位数加上不确定性区间",
      "setup": "调查 40 名走读生单程通勤时间呈明显右偏，样本中位数为 26 分钟，难以直接套用正态均值公式给中位数算 95% 区间。",
      "takeaway": "从这 40 条记录中有放回抽取 40 条、重复 B = 2000 次，每次记录自助样本的中位数。2000 个自助中位数的标准差即标准误，取其 2.5% 与 97.5% 分位点（中位数非平滑且小样本易跳变，推荐配合 BCa 校正或光滑自助）即可得到 95% 置信区间；提升 B 只降低蒙特卡洛模拟误差，无法弥补原样本 n = 40 的信息上限。",
      "caseKind": "teaching-simulation"
    },
    "pitfalls": [
      "误以为「把重抽样次数 B 设成 10 万次，就能把小样本变成大样本」——Bootstrap 不会凭空创造新信息，若原样本有偏，重抽样只会忠实复制偏差。",
      "对时间序列直接打散单个时间点做独立重抽样，破坏自相关结构导致区间严重偏窄。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "failure",
      "prompt": "（选做·可跳过）样本 X_1, …, X_n 来自区间 [0, θ] 上的均匀分布，想用样本最大值 T = max(X_i) 估计未知上界 θ，并直接做 2000 次普通非参数 Bootstrap 取分位数区间，能覆盖真值 θ 吗？",
      "reasoning": "不能，标准非参数 Bootstrap 在边界极值统计量上会失效。有放回重抽样永远采不出比原样本最大值更大的数，且有 1 − (1 − 1/n)^n（大样本趋近 1 − e⁻¹ ≈ 63.2%）的自助样本其最大值恰好等于原样本最大值，置信区间上界被锁死在原最大值处，几乎必然漏掉真值 θ。"
    }
  },
  "welch": {
    "id": "welch",
    "depth": "medium",
    "entryAngle": "history",
    "origin": {
      "title": "从吉尼斯酒厂的「Student」到 Welch 放宽等方差假设",
      "body": "1908 年，吉尼斯酒厂化学家 Gosset 因公司禁止署名，以笔名「Student」发表小样本 t 分布；经典双样本 Student t 检验假定两组方差相等。1947 年，Welch 放宽该假设，配合 Satterthwaite 近似自由度形成如今默认推荐的两独立样本 Welch t 检验。",
      "source": "Student [W. S. Gosset] (1908), \"The Probable Error of a Mean\", Biometrika, 6(1), 1–25; B. L. Welch (1947), \"The Generalization of 'Student's' Problem when Several Different Population Variances are Involved\", Biometrika, 34(1–2), 28–35."
    },
    "formula": {
      "expr": "\\begin{aligned}\nt &= \\frac{\\bar{x}_1 - \\bar{x}_2}{\\sqrt{\\frac{s_1^2}{n_1} + \\frac{s_2^2}{n_2}}} \\\\\n\\nu &\\approx \\frac{\\left(\\frac{s_1^2}{n_1} + \\frac{s_2^2}{n_2}\\right)^2}{\\frac{(s_1^2/n_1)^2}{n_1 - 1} + \\frac{(s_2^2/n_2)^2}{n_2 - 1}}\n\\end{aligned}",
      "symbols": [
        {
          "sym": "\\bar{x}_1, \\bar{x}_2",
          "meaning": "两组独立样本的样本均值",
          "scale": "与观测指标同单位"
        },
        {
          "sym": "s_1^2, s_2^2",
          "meaning": "两组各自的样本方差（分别独立估计，不强行合并）",
          "scale": "原单位的平方"
        },
        {
          "sym": "n_1, n_2",
          "meaning": "两组的独立样本量",
          "scale": "均须为 ≥ 2 的整数"
        },
        {
          "sym": "\\nu",
          "meaning": "Welch–Satterthwaite 近似自由度（通常为非整数，介于 min(n₁,n₂)−1 与 n₁+n₂−2 之间）",
          "scale": "无量纲正实数"
        }
      ],
      "conditions": "成立前提：两组观测彼此独立（非配对/前后测）；小样本时要求各组总体近似正态，大样本依赖中心极限定理（无极端重尾）。不要求两组方差相等，也不要求样本量相等。"
    },
    "boundaries": {
      "useWhen": [
        "比较两独立群体连续均值时，默认优先用 Welch t 检验（尤其人数不等或离散度可能不同时）。",
        "小样本各组近似正态，或大样本满足中心极限定理且无极端重尾。"
      ],
      "avoidWhen": [
        "数据来自同一批对象前后测或自然配对（违背独立性假设；正相关时降低功效，负相关时膨胀误报率，应改用配对 t 检验）。",
        "小样本且存在极端异常值或强重尾偏态（宜改用秩和检验或中位数置换/Bootstrap 比较）。"
      ],
      "compareWith": [
        {
          "targetId": "paired",
          "targetName": "配对 t 检验",
          "diff": "Welch 检验要求两组对象彼此独立；同一批人前后测或同胞配对须先逐对求差再用配对检验。"
        },
        {
          "targetId": "ranks",
          "targetName": "秩和与符号秩检验",
          "diff": "Welch 检验比较两组均值差；当分布严重偏态或仅具序数尺度时，秩和检验通过排序位置比较随机占优趋势。"
        },
        {
          "targetId": "anova",
          "targetName": "方差分析 ANOVA",
          "diff": "Welch t 检验用于两组比较；三组及以上同时比较时直接两两做多次 t 检验会膨胀误报率，应改用方差分析（方差不等时用 Welch ANOVA）配合多重比较校正。"
        }
      ]
    },
    "coreCase": {
      "title": "两班人数与波动悬殊时，等方差合并为何会误判",
      "setup": "甲班 40 人成绩稳定（均值 78 分，标准差 4 分），乙班 12 人成绩两极分化（均值 83 分，标准差 14 分）。",
      "takeaway": "等方差合并方差被大样本低波动的甲班拉低，得出 t ≈ −2.04（df = 50，双侧 p ≈ 0.047）造成假显著；Welch 检验按各自 s²/n 合成（SE ≈ 4.09 分，t ≈ −1.22，ν ≈ 11.5，双侧 p ≈ 0.246），客观呈现小样本高波动组的不确定性。",
      "caseKind": "teaching-example"
    },
    "pitfalls": [
      "先做方差齐性检验（如 Levene/F 检验）再决定用 Student 还是 Welch——两阶段预检验反而会扭曲整体第一类错误率，统计文献普遍建议默认直接用 Welch。",
      "把同一组学生的两次测试硬拆成两组做独立样本 Welch t 检验，忽略了个体基线相关性。"
    ],
    "hasLab": false,
    "transferPractice": {
      "optional": true,
      "defaultCollapsed": true,
      "outcomeKind": "worse",
      "prompt": "（选做·可跳过）招募 24 名学生测试午睡前后的注意力得分，分析时不小心把“午睡前 24 条”与“午睡后 24 条”拆成两组做独立样本 Welch t 检验，与正确的配对 t 检验相比结果会怎样？",
      "reasoning": "同一批学生前后测违背独立性假设且通常高度正相关。直接做独立 Welch 检验时，差值方差少减去了 2Cov(X_前, X_后)，导致标准误虚高、|t| 变小、统计功效明显变差，可能漏检真实改善（若罕见呈负相关则反而膨胀假阳性率）。"
    }
  }
}
