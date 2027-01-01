// 中学「自由实际问题 · 五步建模工作台」纯逻辑与存储核心（无 DOM 依赖，便于独立单测）
// 严格遵循大创申报书定位：工作台面向初高中学生，后台计算展示结果与图表，学生主导假设、选型、检验与修订。
import {
  MODEL_FAMILIES,
  MODEL_FAMILY_MAP,
  analyzeQueryPoint,
  computeModelEvaluation,
  deriveParameterRanges,
  evaluateModel,
  fitModelsToTrainingRows,
  formatModelEquation,
  formatNumber,
  formatSigned,
  initialParamsForRows,
  parseDelimitedData,
  rowsToCsv,
} from '../explorer/explorerMath.js'

export const OPEN_WORKBENCH_STORAGE_KEY = 'mmg_secondary_open_workbench_v1'
export const MAX_OPEN_PROBLEMS = 24

export const OPEN_STEPS = [
  {
    id: 'problem',
    index: 0,
    short: '1. 界定问题',
    title: '第 1 步 · 界定实际问题',
    question: '你要帮谁解决什么现实问题？先写下你想比较的量和初步猜想。',
    staticHints: [
      '把“想弄清楚什么”写成一句具体的问句，尽量说明使用场景和判断标准。',
      '明确横轴（自变量 x）和纵轴（因变量 y）各自代表什么，并把单位写清楚。',
      '初步猜想不需要“答对”，它用来和后面的真实数据与图表对照。',
    ],
  },
  {
    id: 'data',
    index: 1,
    short: '2. 数据与假设',
    title: '第 2 步 · 整理数据与假设',
    question: '录入或粘贴实际观测数据，勾选 1–3 个点作为「检验点」，并写下简化假设。',
    staticHints: [
      '先看原始散点图的趋势，不要急着套公式；先核对单位是否一致、有没有异常值。',
      '勾选 1–2 个观测点作为「检验点」，不让它参与拟合，待会儿用来检验模型靠不靠谱。',
      '现实问题总有次要因素被暂时忽略，把这些简化前提明确写进假设里。',
    ],
  },
  {
    id: 'model',
    index: 2,
    short: '3. 建立模型',
    title: '第 3 步 · 选择与对比模型',
    question: '自主勾选候选数学模型，就地调整参数或后台拟合，结合曲线与残差解释你的选择。',
    staticHints: [
      '同时打开 2 个模型对比，不仅看平均绝对偏差（MAE）与均方根误差（RMSE），还要看残差有没有系统性弯曲。',
      '参数越多的模型在已有数据上可能贴得更紧，但要问自己：这种贴合有现实道理吗？',
      '拖动滑块就地微调参数，观察曲线和残差怎样随之变化，确认每个参数的现实意义。',
    ],
  },
  {
    id: 'verify',
    index: 3,
    short: '4. 检验与外推',
    title: '第 4 步 · 检验预测与外推边界',
    question: '用留作检验的实测点核对预测误差，试做区间外预测，判断模型在哪些条件下会失效。',
    staticHints: [
      '对比「预测值 − 实测值」：如果检验点误差明显大于拟合点，说明可能过拟合或漏了关键因素。',
      '输入一个超出已有数据范围的 x 做外推，检查预测结果在现实里合不合理（例如会不会出现负值或无限增大）。',
      '发现偏差很大时，可以随时回到第 2 步修改假设，或回到第 3 步更换模型。',
    ],
  },
  {
    id: 'conclude',
    index: 4,
    short: '5. 回到实际',
    title: '第 5 步 · 回到实际与修订记录',
    question: '用现实语言回答第 1 步的问题，写明适用条件与局限，并保存本次修订快照。',
    staticHints: [
      '结论要回到第 1 步的实际问题，带单位给出判断或建议，不要只抄一个抽象公式。',
      '主动写清模型的适用范围和局限条件，承认边界是严谨建模的一部分。',
      '保存一版修订快照，对比初版与现在，看看是哪条证据让你保留或修改了模型。',
    ],
  },
]

// 课标分层推荐模型（不锁死，学生可自由增删对比）
export const LEVEL_MODEL_PRESETS = {
  junior: {
    label: '初中',
    recommended: ['linear', 'piecewise'],
    defaultActive: ['linear', 'piecewise'],
    note: '初中阶段建议先从「一次线性」与「分段折线」起步，用斜率、截距和转折点解释现实变化。',
  },
  senior: {
    label: '高中',
    recommended: ['linear', 'quadratic', 'exponential', 'power'],
    defaultActive: ['linear', 'exponential'],
    note: '高中阶段可结合函数单调性、凹凸性与增长率，同屏对比一次、二次、指数与幂函数模型。',
  },
}

// 自由建题起始模板（除空白自建外，提供 2 个贴近初高中生活的真实自由题起步）
export const OPEN_STARTER_TEMPLATES = [
  {
    id: 'blank',
    level: 'senior',
    tag: '自定义题目',
    title: '从空白实际问题开始',
    summary: '录入老师课堂布置的题目或你自己发现的现实问题与小数据，从零走完五步建模。',
    scenario: '',
    xName: '自变量 x',
    xUnit: '',
    yName: '因变量 y',
    yUnit: '',
    initialGuess: '',
    assumptions: '',
    dataCheckNote: '',
    rows: [
      { id: 'r1', x: 1, y: 2, holdout: false, note: '' },
      { id: 'r2', x: 2, y: 4, holdout: false, note: '' },
      { id: 'r3', x: 3, y: 6, holdout: false, note: '' },
      { id: 'r4', x: 4, y: 8, holdout: true, note: '留作检验' },
    ],
    activeModels: ['linear'],
    primaryModel: 'linear',
    queryX: 5,
  },
  {
    id: 'starter-charging',
    level: 'junior',
    tag: '初中 · 生活数据',
    title: '手机快充电量随时间怎样变化？',
    summary: '记录手机从 10% 充到接近满电的 8 个时刻电量，比较匀速充电与分段降速哪个更贴合实际。',
    scenario: '同学发现手机前 30 分钟充得特别快，到 80% 以后明显变慢。请根据实测充电记录建立模型，估计充到 45 分钟时的电量，并说明匀速公式为什么在后期会失真。',
    xName: '充电时间',
    xUnit: '分钟',
    yName: '电池电量',
    yUnit: '%',
    initialGuess: '',
    assumptions: '充电器功率与室温保持稳定，充电期间不运行高耗电游戏。',
    dataCheckNote: '横轴为累计充电分钟数，纵轴为百分比电量（理论上限 100%）。',
    rows: [
      { id: 'c1', x: 0, y: 10, holdout: false, note: '开始充电' },
      { id: 'c2', x: 5, y: 22, holdout: false, note: '' },
      { id: 'c3', x: 10, y: 35, holdout: false, note: '' },
      { id: 'c4', x: 15, y: 48, holdout: false, note: '' },
      { id: 'c5', x: 20, y: 61, holdout: false, note: '' },
      { id: 'c6', x: 25, y: 74, holdout: false, note: '' },
      { id: 'c7', x: 30, y: 83, holdout: true, note: '留作检验' },
      { id: 'c8', x: 40, y: 92, holdout: true, note: '留作检验' },
    ],
    activeModels: ['linear', 'piecewise'],
    primaryModel: 'linear',
    queryX: 50,
  },
  {
    id: 'starter-braking',
    level: 'senior',
    tag: '高中 · 校园安全',
    title: '电动自行车车速与刹车距离的关系',
    summary: '根据校园平直柏油路面的实测刹车记录，比较一次函数与二次函数模型对超速风险的刻画差异。',
    scenario: '学校希望评估校园限速 15 km/h 与 25 km/h 时的安全刹车距离。利用已有车速与刹车距离观测数据建立模型，检验较高车速时的预测偏差，并外推 30 km/h 时的风险。',
    xName: '行驶车速',
    xUnit: 'km/h',
    yName: '刹车距离',
    yUnit: '米',
    initialGuess: '',
    assumptions: '干燥柏油路面、同一辆车与同一骑行者、反应时间暂按常量或并入刹车总距。',
    dataCheckNote: '车速单位 km/h，距离单位米；实测数据不含雨天湿滑路面。',
    rows: [
      { id: 'b1', x: 10, y: 1.8, holdout: false, note: '' },
      { id: 'b2', x: 14, y: 3.1, holdout: false, note: '' },
      { id: 'b3', x: 18, y: 4.9, holdout: false, note: '' },
      { id: 'b4', x: 22, y: 7.2, holdout: false, note: '' },
      { id: 'b5', x: 26, y: 10.1, holdout: true, note: '留作检验' },
      { id: 'b6', x: 30, y: 13.5, holdout: true, note: '留作检验' },
    ],
    activeModels: ['linear', 'quadratic'],
    primaryModel: 'linear',
    queryX: 35,
  },
]

function makeId(prefix = 'open') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function normalizeRows(rows) {
  const list = Array.isArray(rows) ? rows : []
  const cleaned = []
  list.forEach((row, idx) => {
    const x = Number(row?.x)
    const y = Number(row?.y)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    cleaned.push({
      id: String(row?.id || `row-${idx + 1}`),
      x,
      y,
      holdout: Boolean(row?.holdout),
      note: String(row?.note || '').slice(0, 60),
    })
  })
  return cleaned
}

export function createProblemFromTemplate(templateId = 'starter-charging') {
  const tpl = OPEN_STARTER_TEMPLATES.find((item) => item.id === templateId) || OPEN_STARTER_TEMPLATES[0]
  const rows = normalizeRows(tpl.rows)
  const activeModels = Array.isArray(tpl.activeModels) && tpl.activeModels.length ? tpl.activeModels.slice() : ['linear']
  const baseParams = initialParamsForRows(rows)
  const fitted = fitModelsToTrainingRows(activeModels, rows, baseParams)
  const now = new Date().toISOString()
  return {
    id: makeId('prob'),
    templateId: tpl.id,
    level: tpl.level || 'senior',
    title: tpl.id === 'blank' ? '我的新建模问题' : tpl.title,
    scenario: tpl.scenario || '',
    xName: tpl.xName || '自变量 x',
    xUnit: tpl.xUnit || '',
    yName: tpl.yName || '因变量 y',
    yUnit: tpl.yUnit || '',
    initialGuess: tpl.initialGuess || '',
    assumptions: tpl.assumptions || '',
    dataCheckNote: tpl.dataCheckNote || '',
    rows,
    activeModels,
    primaryModel: tpl.primaryModel || activeModels[0],
    compareModel: activeModels[1] || '',
    modelParams: fitted.nextParams || baseParams,
    modelReason: '',
    queryX: Number.isFinite(tpl.queryX) ? tpl.queryX : '',
    verifyNote: '',
    conclusion: '',
    limitations: '',
    step: 0,
    revisions: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function loadOpenProblems(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return []
  try {
    const raw = storage.getItem(OPEN_WORKBENCH_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
      .map((item) => {
        const rows = normalizeRows(item.rows)
        const activeModels = Array.isArray(item.activeModels) && item.activeModels.length
          ? item.activeModels.filter((id) => Boolean(MODEL_FAMILY_MAP[id]))
          : ['linear']
        const primaryModel = MODEL_FAMILY_MAP[item.primaryModel] && activeModels.includes(item.primaryModel)
          ? item.primaryModel
          : activeModels[0]
        const fallbackParams = initialParamsForRows(rows)
        const modelParams = { ...fallbackParams, ...(item.modelParams && typeof item.modelParams === 'object' ? item.modelParams : {}) }
        return {
          ...createProblemFromTemplate('blank'),
          ...item,
          level: item.level === 'junior' ? 'junior' : 'senior',
          rows,
          activeModels,
          primaryModel,
          compareModel: activeModels.includes(item.compareModel) && item.compareModel !== primaryModel
            ? item.compareModel
            : (activeModels.find((id) => id !== primaryModel) || ''),
          modelParams,
          step: Number.isInteger(item.step) && item.step >= 0 && item.step <= 4 ? item.step : 0,
          revisions: Array.isArray(item.revisions) ? item.revisions.slice(0, 30) : [],
        }
      })
  } catch {
    return []
  }
}

export function saveOpenProblems(problems, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ok: false, reason: 'unavailable' }
  try {
    const trimmed = (Array.isArray(problems) ? problems : []).slice(0, MAX_OPEN_PROBLEMS)
    storage.setItem(OPEN_WORKBENCH_STORAGE_KEY, JSON.stringify(trimmed))
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: error?.message || 'quota' }
  }
}

export function computeOpenProblemMetrics(problem) {
  const rows = normalizeRows(problem?.rows)
  const activeModels = (problem?.activeModels || ['linear']).filter((id) => Boolean(MODEL_FAMILY_MAP[id]))
  const modelParams = problem?.modelParams || initialParamsForRows(rows)
  const evaluation = computeModelEvaluation(rows, activeModels, modelParams)
  const queryNum = problem?.queryX === '' || problem?.queryX == null ? null : Number(problem.queryX)
  const queryInfo = analyzeQueryPoint(rows, Number.isFinite(queryNum) ? queryNum : null, activeModels, modelParams)
  const paramRanges = deriveParameterRanges(rows)
  const trainCount = rows.filter((r) => !r.holdout).length
  const holdoutRows = rows.filter((r) => r.holdout)
  const primaryId = problem?.primaryModel || activeModels[0] || 'linear'
  const holdoutTable = holdoutRows.map((row) => {
    const pred = evaluateModel(primaryId, modelParams[primaryId], row.x)
    const diff = Number.isFinite(pred) ? pred - row.y : null
    return {
      ...row,
      pred,
      diff,
      absErr: Number.isFinite(diff) ? Math.abs(diff) : null,
    }
  })
  return {
    rows,
    activeModels,
    evaluation,
    queryInfo,
    paramRanges,
    trainCount,
    holdoutCount: holdoutRows.length,
    holdoutTable,
  }
}

// 为当前步骤与学段推荐最贴合的中学知识卡（全部来自 24 张中学课标知识卡）
export function recommendCardsForOpenStep(stepIndex, level = 'senior', activeModels = ['linear']) {
  const picks = []
  const add = (id) => { if (!picks.includes(id)) picks.push(id) }
  if (stepIndex === 0) {
    add('purchase-variables')
    if (level === 'senior') add('budget-constraints')
    else add('ratio-scale')
  } else if (stepIndex === 1) {
    add('sample-bias')
    add('purchase-variables')
    add('water-check')
  } else if (stepIndex === 2) {
    if (activeModels.includes('linear')) add('purchase-graph')
    if (activeModels.includes('piecewise')) add('tiered-pricing')
    if (activeModels.includes('exponential')) add('growth-compare')
    if (activeModels.includes('quadratic')) add('quadratic-domain-extremum')
    if (picks.length < 2) add('purchase-graph')
  } else if (stepIndex === 3) {
    add('water-check')
    add('tide-check')
    add('sample-bias')
  } else {
    add('tide-check')
    add('budget-constraints')
    add('water-check')
  }
  return picks.slice(0, 3)
}

export function createRevisionSnapshot(problem, reasonText = '') {
  const metrics = computeOpenProblemMetrics(problem)
  const primaryId = problem.primaryModel || problem.activeModels?.[0] || 'linear'
  const fam = MODEL_FAMILY_MAP[primaryId]
  const primarySummary = metrics.evaluation?.summary?.[primaryId]
  const nextVersion = (problem.revisions?.length || 0) + 1
  return {
    id: makeId('rev'),
    version: nextVersion,
    savedAt: new Date().toISOString(),
    reason: String(reasonText || '').trim() || `第 ${nextVersion} 版阶段记录`,
    assumptions: String(problem.assumptions || '').trim(),
    primaryModel: primaryId,
    primaryModelName: fam?.name || primaryId,
    equation: formatModelEquation(primaryId, problem.modelParams?.[primaryId]),
    trainMae: primarySummary?.calibrationMad ?? null,
    holdoutMae: primarySummary?.holdoutCount ? (primarySummary?.holdoutMad ?? null) : null,
    r2: primarySummary?.calibrationR2 ?? null,
    conclusion: String(problem.conclusion || '').trim(),
  }
}

export function importCsvIntoProblem(problem, csvText) {
  const parsed = parseDelimitedData(csvText)
  if (!parsed.rows.length || parsed.rows.length < 2) {
    const detail = (parsed.errors && parsed.errors.length > 0)
      ? `${parsed.errors.slice(0, 2).join('；')}（提示：数字列请不要带单位；若本列单位是 %，把 35% 写成 35；若按小数比例计算则写成 0.35）`
      : (parsed.warnings?.[0] || '至少需要 2 行有效的数值数据（每行两列：x, y）。')
    return { ok: false, error: detail, warnings: parsed.warnings || [] }
  }
  const rows = parsed.rows.map((r, idx) => ({
    id: makeId('r') + idx,
    x: r.x,
    y: r.y,
    holdout: Boolean(r.holdout),
    note: r.note || '',
  }))
  // 若导入数据没有标记任何检验点且点数 >= 5，自动保留最后 1 个点为检验点方便学生体验检验
  let autoHoldoutMarked = false
  if (rows.length >= 5 && !rows.some((r) => r.holdout)) {
    rows[rows.length - 1].holdout = true
    rows[rows.length - 1].note = rows[rows.length - 1].note || '检验点'
    autoHoldoutMarked = true
  }
  const baseParams = initialParamsForRows(rows)
  const fitted = fitModelsToTrainingRows(problem.activeModels || ['linear'], rows, baseParams)
  const extraWarnings = [...(parsed.warnings || [])]
  if (parsed.errors?.length) extraWarnings.push(`已跳过 ${parsed.errors.length} 行非数值记录：${parsed.errors[0]}`)
  if (autoHoldoutMarked) extraWarnings.push('已默认将最后一个点标为「检验点」，可在表中随时改选。')
  return {
    ok: true,
    warnings: extraWarnings,
    problem: {
      ...problem,
      xName: parsed.xLabel || problem.xName,
      yName: parsed.yLabel || problem.yName,
      rows,
      modelParams: fitted.nextParams || baseParams,
      updatedAt: new Date().toISOString(),
    },
  }
}

export function exportProblemCsv(problem) {
  const xLabel = problem.xUnit ? `${problem.xName}(${problem.xUnit})` : problem.xName
  const yLabel = problem.yUnit ? `${problem.yName}(${problem.yUnit})` : problem.yName
  return rowsToCsv(normalizeRows(problem.rows), xLabel, yLabel)
}

export function buildOpenProblemMarkdown(problem) {
  const metrics = computeOpenProblemMetrics(problem)
  const primaryId = problem.primaryModel || problem.activeModels?.[0] || 'linear'
  const fam = MODEL_FAMILY_MAP[primaryId]
  const xTitle = problem.xUnit ? `${problem.xName}（${problem.xUnit}）` : problem.xName
  const yTitle = problem.yUnit ? `${problem.yName}（${problem.yUnit}）` : problem.yName
  const lines = [
    `# 中学数学建模报告：${problem.title || '未命名问题'}`,
    '',
    `- 学段：${problem.level === 'junior' ? '初中' : '高中'}`,
    `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    '## 1. 界定实际问题',
    problem.scenario || '（尚未填写）',
    '',
    `- 自变量 x：${xTitle}`,
    `- 因变量 y：${yTitle}`,
    `- 初步猜想：${problem.initialGuess || '（尚未填写）'}`,
    '',
    '## 2. 原始数据与简化假设',
    `- 简化假设：${problem.assumptions || '（尚未填写）'}`,
    `- 数据与单位核查：${problem.dataCheckNote || '（尚未填写）'}`,
    '',
    `| 序号 | ${xTitle} | ${yTitle} | 用途 | 备注 |`,
    '| --- | --- | --- | --- | --- |',
    ...metrics.rows.map((r, i) => `| ${i + 1} | ${r.x} | ${r.y} | ${r.holdout ? '检验点' : '拟合点'} | ${r.note || '—'} |`),
    '',
    '## 3. 模型建立与多模型对比',
    `- 当前主选模型：${fam?.name || primaryId}（${formatModelEquation(primaryId, problem.modelParams?.[primaryId])}）`,
    `- 选用理由：${problem.modelReason || '（尚未填写）'}`,
    '',
    '| 模型 | 公式表达式 | 拟合平均偏差 (MAE) | 拟合均方根偏差 (RMSE) | 拟合度 R² | 检验平均偏差 (MAE) |',
    '| --- | --- | --- | --- | --- | --- |',
    ...metrics.activeModels.map((id) => {
      const m = MODEL_FAMILY_MAP[id]
      const ev = metrics.evaluation?.summary?.[id]
      return `| ${m?.name || id} | ${formatModelEquation(id, problem.modelParams?.[id])} | ${formatNumber(ev?.calibrationMad)} | ${formatNumber(ev?.calibrationRmse)} | ${formatNumber(ev?.calibrationR2, 3)} | ${ev?.holdoutCount ? formatNumber(ev.holdoutMad) : '无检验点'} |`
    }),
    '',
    '## 4. 检验点误差与外推检查',
  ]
  if (metrics.holdoutTable.length) {
    lines.push(`| ${xTitle} | 实测 ${yTitle} | 预测值 | 误差（预测−实测） |`)
    lines.push('| --- | --- | --- | --- |')
    metrics.holdoutTable.forEach((row) => {
      lines.push(`| ${row.x} | ${row.y} | ${formatNumber(row.pred)} | ${formatSigned(row.diff)} |`)
    })
  } else {
    lines.push('（尚未勾选留作检验的实测点）')
  }
  if (metrics.queryInfo?.x != null) {
    const pred = metrics.queryInfo.predictions?.[primaryId]
    lines.push('', `- 外推/查询点：x = ${metrics.queryInfo.x}（${metrics.queryInfo.isExtrapolation ? '区间外外推' : '区间内插值'}），主选模型预测 y ≈ ${formatNumber(pred)}`)
  }
  lines.push(`- 检验分析：${problem.verifyNote || '（尚未填写）'}`)
  lines.push('', '## 5. 回到实际与局限说明')
  lines.push(`- 最终回答：${problem.conclusion || '（尚未填写）'}`)
  lines.push(`- 适用条件与局限：${problem.limitations || '（尚未填写）'}`)

  if (problem.revisions?.length) {
    lines.push('', '## 修订历程')
    problem.revisions.forEach((rev) => {
      lines.push(`- **第 ${rev.version} 版**（${rev.primaryModelName}，拟合 MAE=${formatNumber(rev.trainMae)}，检验 MAE=${rev.holdoutMae != null ? formatNumber(rev.holdoutMae) : '—'}）：${rev.reason}`)
    })
  }
  return lines.join('\n')
}

export { MODEL_FAMILIES, MODEL_FAMILY_MAP }
