// 课堂 5 页汇报幻灯片与学术小报告预览的数据组装层（纯函数、严格客观、不替学生下结论）。
import { initialParams } from './cases.js'
import { reviewChanges, revisionEntries } from './revisions.js'
import { caseVersion } from './taskLink.js'

export const BLANK_PLACEHOLDER = '尚未填写'

const LEVEL_LABELS = { junior: '初中', senior: '高中' }

const TIDE_OBS_VIEW = {
  title: '原始潮高观测记录',
  xName: '时刻',
  yName: '潮高',
  xUnit: '时',
  yUnit: '米',
  holdoutLabel: '留作检验',
  fitLabel: '调整参数',
}

export function formatPresenterValue(value) {
  if (!Number.isFinite(value)) return '—'
  if (Object.is(value, -0) || Math.abs(value) < 1e-12) return '0'
  const abs = Math.abs(value)
  const rounded = abs > 0 && abs < 0.2 ? Math.round(value * 1000) / 1000 : Math.round(value * 100) / 100
  return String(Object.is(rounded, -0) ? 0 : rounded)
}

function cleanText(text) {
  return typeof text === 'string' && text.trim() ? text.trim() : ''
}

function textOrBlank(text) {
  return cleanText(text) || BLANK_PLACEHOLDER
}

function meanAbs(values) {
  const nums = values.filter((v) => Number.isFinite(v)).map((v) => Math.abs(v))
  if (!nums.length) return null
  return nums.reduce((sum, v) => sum + v, 0) / nums.length
}

function maxAbs(values) {
  const nums = values.filter((v) => Number.isFinite(v)).map((v) => Math.abs(v))
  if (!nums.length) return null
  return Math.max(...nums)
}

function signedFmt(value, unit = '') {
  if (!Number.isFinite(value)) return '—'
  const formatted = formatPresenterValue(value)
  const prefix = value > 0 && formatted !== '0' ? '+' : ''
  return prefix + formatted + (unit ? ' ' + unit : '')
}

function buildDataOverview(caseData) {
  const observations = Array.isArray(caseData.observations) ? caseData.observations : []
  if (!observations.length) {
    return {
      hasObservations: false,
      title: '案例给定条件',
      count: caseData.facts.length,
      holdoutCount: 0,
      source: caseData.source,
      headers: ['条件项', '给定数值'],
      rows: caseData.facts.slice(0, 6).map((f) => ({ cells: [f.label, f.value], holdout: false })),
    }
  }
  const view = caseData.observationView ? { ...TIDE_OBS_VIEW, ...caseData.observationView } : TIDE_OBS_VIEW
  const xUnit = String(view.xUnit || '').trim()
  const yUnit = String(view.yUnit || '').trim()
  const holdoutCount = observations.filter((o) => o.holdout).length
  const sample = observations.length <= 6
    ? observations
    : [...observations.slice(0, 4), ...observations.slice(-2)]
  return {
    hasObservations: true,
    title: view.title,
    count: observations.length,
    holdoutCount,
    source: caseData.source,
    headers: [
      view.xName + (xUnit ? '（' + xUnit + '）' : ''),
      view.yName + (yUnit ? '（' + yUnit + '）' : ''),
      '用途',
    ],
    rows: sample.map((o) => ({
      cells: [
        formatPresenterValue(o.t),
        formatPresenterValue(o.h),
        o.holdout ? (view.holdoutTag || '留作检验') : '用于调整',
      ],
      holdout: Boolean(o.holdout),
    })),
  }
}

export function summarizeCaseReadings(caseData, params) {
  const result = caseData.compute(params)

  if (caseData.chart === 'purchase') {
    const within = result.plans.filter((p) => !p.overBudget)
    const minPlan = result.plans.reduce((best, p) => (!best || p.cost < best.cost ? p : best), null)
    return {
      headline: `当前采购 ${formatPresenterValue(params.quantity)} 本，预算上限 ${formatPresenterValue(params.budget)} 元，${within.length} 个方案不高于预算上限`,
      metrics: [
        { label: '采购数量', value: formatPresenterValue(params.quantity) + ' 本', detail: '当前滑块设定' },
        { label: '预算上限', value: formatPresenterValue(params.budget) + ' 元', detail: `${within.length} / ${result.plans.length} 个方案未超预算` },
        { label: '最低总价读数', value: minPlan ? formatPresenterValue(minPlan.cost) + ' 元' : '—', detail: minPlan ? minPlan.name : '—' },
      ],
      table: {
        headers: ['采购方案', '当前总价（元）', '与预算上限对比'],
        rows: result.plans.map((plan) => ({
          cells: [
            plan.name,
            formatPresenterValue(plan.cost),
            plan.overBudget
              ? '高于预算 ' + formatPresenterValue(plan.cost - params.budget) + ' 元'
              : '低于或等于预算（余 ' + formatPresenterValue(params.budget - plan.cost) + ' 元）',
          ],
          holdout: Boolean(plan.overBudget),
        })),
      },
    }
  }

  if (caseData.chart === 'water') {
    const bill = result.current || { total: 0, average: null, parts: [] }
    const saved = result.saved || { total: 0 }
    return {
      headline: `月用水 ${formatPresenterValue(params.usage)} 吨 → 水费 ${formatPresenterValue(bill.total)} 元；节水 ${formatPresenterValue(params.saving)} 吨后为 ${formatPresenterValue(saved.total)} 元`,
      metrics: [
        { label: '当前月水费', value: formatPresenterValue(bill.total) + ' 元', detail: '平均每吨 ' + formatPresenterValue(bill.average) + ' 元' },
        { label: '节水后月水费', value: formatPresenterValue(saved.total) + ' 元', detail: `用水降至 ${formatPresenterValue(result.savedUsage)} 吨` },
        { label: '预计月省费用', value: formatPresenterValue(result.savingAmount) + ' 元', detail: `预算上限 ${formatPresenterValue(params.budget)} 元` },
      ],
      table: {
        headers: ['月份', '月用水量（吨）', '阶梯月水费（元）', '用途'],
        rows: (result.months || []).map((row) => ({
          cells: [
            row.t + ' 月',
            formatPresenterValue(row.h),
            formatPresenterValue(row.total),
            row.holdout ? '留作对照' : '参考月份',
          ],
          holdout: Boolean(row.holdout),
        })),
      },
    }
  }

  if (caseData.chart === 'commute') {
    const fitRows = result.records.filter((r) => !r.holdout)
    const holdoutRows = result.records.filter((r) => r.holdout)
    const withinCount = result.options.filter((o) => !o.overDeadline).length
    const interSummary = result.intersections.length
      ? result.intersections.map((pt) => `${formatPresenterValue(pt.distance)} km`).join('、')
      : '0–8 km 内无交点'
    return {
      headline: `家校 ${formatPresenterValue(params.distance)} km（候车 ${formatPresenterValue(params.busWait)} 分钟）· ${withinCount} 种方式不高于 ${formatPresenterValue(params.deadline)} 分钟时限`,
      metrics: [
        { label: '各方式当前耗时', value: result.options.map((o) => formatPresenterValue(o.total)).join(' / ') + ' 分', detail: result.options.map((o) => o.name).join(' / ') },
        { label: '直线交点距离', value: interSummary, detail: '两种方式耗时相等的位置' },
        { label: '对照记录平均 |误差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.diff))) + ' 分', detail: `前 4 次平均 |误差| ${formatPresenterValue(meanAbs(fitRows.map((r) => r.diff)))} 分` },
      ],
      table: {
        headers: ['4 km 样本', '记录耗时（分）', '模型预测（分）', '预测减记录（分）', '用途'],
        rows: result.records.map((row) => ({
          cells: [
            '第 ' + row.t + ' 次',
            formatPresenterValue(row.h),
            formatPresenterValue(row.predicted),
            signedFmt(row.diff),
            row.holdout ? '留作对照' : '拟合样本',
          ],
          holdout: Boolean(row.holdout),
        })),
      },
    }
  }

  if (caseData.chart === 'cooling') {
    const fitRows = result.rows.filter((r) => !r.holdout)
    const holdoutRows = result.rows.filter((r) => r.holdout)
    const f = result.forecast
    return {
      headline: `经过 ${formatPresenterValue(f.t)} 分钟：牛顿模型 ${formatPresenterValue(f.newton)} °C，线性模型 ${formatPresenterValue(f.linear)} °C${f.extrapolated ? '（外推时刻）' : ''}`,
      metrics: [
        { label: '牛顿 · 检验点平均 |残差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.newtonDiff))) + ' °C', detail: `拟合 |残差| ${formatPresenterValue(meanAbs(fitRows.map((r) => r.newtonDiff)))} °C` },
        { label: '线性 · 检验点平均 |残差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.linearDiff))) + ' °C', detail: `拟合 |残差| ${formatPresenterValue(meanAbs(fitRows.map((r) => r.linearDiff)))} °C` },
        { label: `${formatPresenterValue(f.t)} 分钟读数`, value: `${formatPresenterValue(f.newton)} / ${formatPresenterValue(f.linear)} °C`, detail: f.linearBelowEnv ? `线性已低于室温 ${result.tEnv} °C` : `室温 ${result.tEnv} °C` },
      ],
      table: {
        headers: ['时刻', '观测', '牛顿', '牛顿差', '线性', '线性差', '用途'],
        rows: result.rows.map((row) => ({
          cells: [
            formatPresenterValue(row.t),
            formatPresenterValue(row.h),
            formatPresenterValue(row.newton),
            signedFmt(row.newtonDiff),
            formatPresenterValue(row.linear),
            signedFmt(row.linearDiff),
            row.holdout ? '检验' : '调参',
          ],
          holdout: Boolean(row.holdout),
        })),
      },
    }
  }

  if (caseData.chart === 'growth') {
    const fitRows = result.rows.filter((r) => !r.holdout)
    const holdoutRows = result.rows.filter((r) => r.holdout)
    const f = result.forecast
    return {
      headline: `发布后 ${formatPresenterValue(f.t)} 小时：线性模型 ${formatPresenterValue(f.linear)} 次，指数模型 ${formatPresenterValue(f.exponential)} 次${f.extrapolated ? '（外推时刻）' : ''}`,
      metrics: [
        { label: '线性 · 检验点平均 |残差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.linearDiff))) + ' 次', detail: `拟合点平均 |残差| ${formatPresenterValue(meanAbs(fitRows.map((r) => r.linearDiff)))} 次` },
        { label: '指数 · 检验点平均 |残差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.exponentialDiff))) + ' 次', detail: `拟合点平均 |残差| ${formatPresenterValue(meanAbs(fitRows.map((r) => r.exponentialDiff)))} 次` },
        { label: `${formatPresenterValue(f.t)} 小时估计`, value: `${formatPresenterValue(f.linear)} / ${formatPresenterValue(f.exponential)}`, detail: f.extrapolated ? '位于已有观测范围之外' : '位于已有观测范围之内' },
      ],
      table: {
        headers: ['时刻', '记录', '线性', '线性差', '指数', '指数差', '用途'],
        rows: result.rows.map((row) => ({
          cells: [
            formatPresenterValue(row.t),
            formatPresenterValue(row.h),
            formatPresenterValue(row.linear),
            signedFmt(row.linearDiff),
            formatPresenterValue(row.exponential),
            signedFmt(row.exponentialDiff),
            row.holdout ? '检验' : '调参',
          ],
          holdout: Boolean(row.holdout),
        })),
      },
    }
  }

  // 默认：senior-tide
  const fitRows = result.rows.filter((r) => !r.holdout)
  const holdoutRows = result.rows.filter((r) => r.holdout)
  return {
    headline: `活动时段 ${formatPresenterValue(params.windowStart)}–${formatPresenterValue(params.windowEnd)} 时共 ${result.windowCount} 个采样点，其中 ${result.belowCount} 个低于 ${formatPresenterValue(params.threshold)} 米`,
    metrics: [
      { label: '拟合点平均 |残差|', value: formatPresenterValue(meanAbs(fitRows.map((r) => r.diff))) + ' 米', detail: `最大 |残差| ${formatPresenterValue(maxAbs(fitRows.map((r) => r.diff)))} 米` },
      { label: '检验点平均 |残差|', value: formatPresenterValue(meanAbs(holdoutRows.map((r) => r.diff))) + ' 米', detail: `最大 |残差| ${formatPresenterValue(maxAbs(holdoutRows.map((r) => r.diff)))} 米` },
      { label: '时段低于界线点数', value: `${result.belowCount} / ${result.windowCount}`, detail: `界线 ${formatPresenterValue(params.threshold)} 米` },
    ],
    table: {
      headers: ['时刻（时）', '观测潮高（米）', '模型预测（米）', '预测减观测（米）', '用途'],
      rows: result.rows.map((row) => ({
        cells: [
          formatPresenterValue(row.t),
          formatPresenterValue(row.h),
          formatPresenterValue(row.predicted),
          signedFmt(row.diff),
          row.holdout ? '留作检验' : '调整参数',
        ],
        holdout: Boolean(row.holdout),
      })),
    },
  }
}

function buildParamItems(caseData, params) {
  const defaults = initialParams(caseData)
  return caseData.controls.map((control) => {
    const val = params?.[control.id]
    const def = defaults[control.id]
    return {
      id: control.id,
      label: control.label,
      unit: control.unit,
      valueText: formatPresenterValue(val),
      defaultText: formatPresenterValue(def),
      changed: Number.isFinite(val) && Math.abs(val - def) > 1e-9,
    }
  })
}

function buildRevisionsSummary(caseData, draft) {
  const revisions = Array.isArray(draft.revisions) ? draft.revisions : []
  return revisions.map((rev, index) => {
    const entries = revisionEntries(caseData, rev.content).filter((e) => cleanText(e.value))
    return {
      index: index + 1,
      note: cleanText(rev.note) || '未填写修改说明',
      entries: entries.slice(0, 3).map((e) => ({ label: e.label, value: cleanText(e.value) })),
    }
  })
}

function buildCompletionSummary(draft) {
  const checks = [
    { key: 'problem', label: '第 1 步 · 问题界定' },
    { key: 'assumptions', label: '第 2/5 步 · 模型假设' },
    { key: 'model', label: '第 3 步 · 数学模型' },
    { key: 'evidence', label: '第 5 步 · 检验依据' },
    { key: 'conclusion', label: '第 5 步 · 回到实际的结论' },
  ]
  const missingLabels = checks.filter((c) => !cleanText(draft[c.key])).map((c) => c.label)
  return {
    filledCount: checks.length - missingLabels.length,
    totalCount: checks.length,
    missingLabels,
  }
}

export function buildPresentationDeck(caseData, draft, meta = {}) {
  const levelText = LEVEL_LABELS[caseData.level] || caseData.level
  const knownFacts = caseData.facts.filter((item) => draft.known?.includes(item.id))
  const selectedVariables = caseData.variables.filter((item) => draft.variables?.includes(item.id))
  const checksSeen = caseData.checks.filter((item) => draft.checksSeen?.includes(item.id))
  const params = buildParamItems(caseData, draft.params)
  const baselineParams = draft.baseline ? buildParamItems(caseData, draft.baseline) : null
  const readings = summarizeCaseReadings(caseData, draft.params)
  const revisions = buildRevisionsSummary(caseData, draft)
  const pendingReview = reviewChanges(caseData, draft)
  const completion = buildCompletionSummary(draft)
  const dataOverview = buildDataOverview(caseData)

  const presenterName = cleanText(meta.presenterName)
  const className = cleanText(meta.className)
  const dateText = cleanText(meta.dateText)

  const slides = [
    {
      id: 'cover',
      number: 1,
      shortLabel: '封面',
      kicker: '01 · 封面与实际问题',
      title: caseData.title,
      levelText,
      summary: caseData.summary,
      scenario: caseData.scenario,
      deliverable: caseData.deliverable,
      presenterName,
      className,
      dateText,
      studentProblem: textOrBlank(draft.problem),
      studentProblemFilled: Boolean(cleanText(draft.problem)),
    },
    {
      id: 'assumptions',
      number: 2,
      shortLabel: '假设与数据',
      kicker: '02 · 变量、原始数据与建模假设',
      title: '从实际情境抽象出的已知条件、变量与假设',
      knownFacts,
      allFactsCount: caseData.facts.length,
      selectedVariables,
      allVariablesCount: caseData.variables.length,
      variableNotes: textOrBlank(draft.variableNotes),
      variableNotesFilled: Boolean(cleanText(draft.variableNotes)),
      assumptions: textOrBlank(draft.assumptions),
      assumptionsFilled: Boolean(cleanText(draft.assumptions)),
      dataOverview,
    },
    {
      id: 'model',
      number: 3,
      shortLabel: '模型与参数',
      kicker: '03 · 数学模型与当前参数',
      title: '选定的数学关系与当前试算参数',
      modelText: textOrBlank(draft.model),
      modelFilled: Boolean(cleanText(draft.model)),
      modelReason: textOrBlank(draft.modelReason),
      modelReasonFilled: Boolean(cleanText(draft.modelReason)),
      manualCalculation: cleanText(draft.manualCalculation),
      params,
      baselineParams,
    },
    {
      id: 'chart',
      number: 4,
      shortLabel: '图表与检验',
      kicker: '04 · 交互图表与客观检验读数',
      title: '模型图像、拟合与留作检验点读数',
      chartKey: caseData.chart,
      readings,
      evidence: textOrBlank(draft.evidence),
      evidenceFilled: Boolean(cleanText(draft.evidence)),
      checksSeen: checksSeen.map((c) => c.title),
    },
    {
      id: 'conclusion',
      number: 5,
      shortLabel: '结论与反思',
      kicker: '05 · 回到实际：结论、边界与反思',
      title: '回到原问题的回答、适用范围与修订历程',
      conclusion: textOrBlank(draft.conclusion),
      conclusionFilled: Boolean(cleanText(draft.conclusion)),
      validity: textOrBlank(draft.validity),
      validityFilled: Boolean(cleanText(draft.validity)),
      evidence: textOrBlank(draft.evidence),
      evidenceFilled: Boolean(cleanText(draft.evidence)),
      revisions,
      pendingReview,
      completion,
    },
  ]

  return {
    meta: {
      caseId: caseData.id,
      title: caseData.title,
      levelText,
      version: caseVersion(caseData),
      source: caseData.source,
      presenterName,
      className,
      dateText,
    },
    slides,
  }
}

export function buildAcademicReportModel(caseData, draft, meta = {}) {
  const deck = buildPresentationDeck(caseData, draft, meta)
  const [s1, s2, s3, s4, s5] = deck.slides
  const selectedIds = new Set(draft.variables || [])

  return {
    meta: {
      ...deck.meta,
      authorDisplay: deck.meta.presenterName || '（未署名小组 / 学生）',
      classDisplay: deck.meta.className || '中学数学建模课堂',
      dateDisplay: deck.meta.dateText || '课堂汇报草稿',
      revisionCount: s5.revisions.length,
      completion: s5.completion,
    },
    sections: [
      {
        id: 'background',
        number: '一',
        title: '问题背景与界定',
        scenario: s1.scenario,
        deliverable: s1.deliverable,
        studentProblem: s1.studentProblem,
        studentProblemFilled: s1.studentProblemFilled,
      },
      {
        id: 'assumptions',
        number: '二',
        title: '模型假设与符号说明',
        assumptions: s2.assumptions,
        assumptionsFilled: s2.assumptionsFilled,
        variableNotes: s2.variableNotes,
        variableNotesFilled: s2.variableNotesFilled,
        knownFacts: s2.knownFacts,
        allFacts: caseData.facts,
        variables: caseData.variables.map((v) => ({
          ...v,
          selected: selectedIds.has(v.id),
        })),
        dataOverview: s2.dataOverview,
      },
      {
        id: 'model',
        number: '三',
        title: '数学模型与参数设定',
        modelText: s3.modelText,
        modelFilled: s3.modelFilled,
        modelReason: s3.modelReason,
        modelReasonFilled: s3.modelReasonFilled,
        manualCalculation: s3.manualCalculation,
        params: s3.params,
        baselineParams: s3.baselineParams,
      },
      {
        id: 'results',
        number: '四',
        title: '图表展示与客观检验残差',
        readings: s4.readings,
        evidence: s4.evidence,
        evidenceFilled: s4.evidenceFilled,
        checksSeen: s4.checksSeen,
        figureCaption: `图 1  ${caseData.title}当前参数下的模型图像与观测对比（${s4.readings.headline}）`,
      },
      {
        id: 'conclusion',
        number: '五',
        title: '回到实际的结论与修订历程',
        conclusion: s5.conclusion,
        conclusionFilled: s5.conclusionFilled,
        validity: s5.validity,
        validityFilled: s5.validityFilled,
        revisions: s5.revisions,
        pendingReview: s5.pendingReview,
      },
    ],
  }
}
