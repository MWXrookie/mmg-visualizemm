// 课堂多组模型同屏对比台：方案包 JSON 规范、校验、示例小组与客观对照计算（纯 JS，可供单测检查）。
// 严格保持中性客观：只展示各组参数、曲线、预测减观测和文字记录，绝不打分、排名或判定胜负。

import {
  SECONDARY_CASES,
  WATER_TIERS,
  findSecondaryCase,
  initialParams,
} from '../workbench/cases.js'

export {
  CLASSROOM_DEMO_NOTICE,
  CLASSROOM_DEMO_PACKS_BY_CASE,
  getClassroomDemoPack,
} from './compareDemoPacks.js'

export const GROUP_SCHEMA = 'mmg_secondary_group_v1'
export const MAX_GROUPS = 6
export const MAX_JSON_BYTES = 32768
export const MAX_NAME_LEN = 40
export const MAX_TEXT_LEN = 600

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function hasDangerousOwnKey(obj) {
  if (!obj || typeof obj !== 'object') return false
  for (const key of Object.keys(obj)) {
    if (DANGEROUS_KEYS.has(key)) return true
  }
  return false
}

// 6 组区分度高的颜色与虚实线型（浅色/深色通过 CSS 变量 --sgc-g0..g5 控制）
export const GROUP_STYLES = [
  { id: 'g0', cssVar: 'var(--sgc-g0)', dash: '', dashLabel: '实线' },
  { id: 'g1', cssVar: 'var(--sgc-g1)', dash: '8 4', dashLabel: '长虚线' },
  { id: 'g2', cssVar: 'var(--sgc-g2)', dash: '3 3', dashLabel: '短虚线' },
  { id: 'g3', cssVar: 'var(--sgc-g3)', dash: '10 4 2 4', dashLabel: '点划线' },
  { id: 'g4', cssVar: 'var(--sgc-g4)', dash: '12 3 2 3 2 3', dashLabel: '双点线' },
  { id: 'g5', cssVar: 'var(--sgc-g5)', dash: '5 2', dashLabel: '密虚线' },
]

const round2 = (v) => Math.round(v * 100) / 100

function cleanText(value, maxLen = MAX_TEXT_LEN) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

function formatNum(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const text = value.toFixed(2)
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

// 冷却系数 k 通常在 0.005–0.06 之间，保留 3 位小数避免 0.025 被显示成 0.03
function formatK(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return String(Math.round(value * 1000) / 1000)
}

function formatSigned(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  const absText = formatNum(Math.abs(value))
  if (absText === '0') return '0'
  return (value > 0 ? '+' : '-') + absText
}

// 从案例草稿打包标准小组方案 JSON 对象
export function buildGroupPackage(caseData, draft = {}, groupName = '本组方案') {
  if (!caseData) throw new Error('缺少案例信息，无法导出小组方案包。')
  const base = initialParams(caseData)
  const rawParams = draft && typeof draft.params === 'object' && draft.params ? draft.params : {}
  const params = {}
  for (const key of Object.keys(base)) {
    const candidate = Number(rawParams[key])
    params[key] = Number.isFinite(candidate) ? candidate : base[key]
  }
  const safeName = cleanText(groupName, MAX_NAME_LEN) || '本组方案'
  return {
    schema: GROUP_SCHEMA,
    exportedAt: new Date().toISOString().slice(0, 10),
    groupName: safeName,
    caseId: caseData.id,
    caseVersion: caseData.version || '1',
    params,
    assumptions: cleanText(draft.assumptions),
    modelDesc: cleanText(draft.model),
    conclusion: cleanText(draft.conclusion),
    evidence: cleanText(draft.evidence),
  }
}

// 校验并规范化外部粘贴或上传的小组 JSON 方案包
export function validateGroupPackage(rawInput, expectedCaseId = null) {
  let obj = rawInput
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim()
    if (!trimmed) {
      return { ok: false, error: '请先粘贴小组方案 JSON 内容或选择 .json 文件。' }
    }
    if (trimmed.length > MAX_JSON_BYTES) {
      return { ok: false, error: `方案内容超过 ${MAX_JSON_BYTES} 字符上限，请精简后再导入。` }
    }
    try {
      obj = JSON.parse(trimmed)
    } catch {
      return { ok: false, error: 'JSON 格式有误，请检查括号、引号或逗号是否完整。' }
    }
  } else if (rawInput && typeof rawInput === 'object') {
    try {
      const serialized = JSON.stringify(rawInput)
      if (serialized.length > MAX_JSON_BYTES) {
        return { ok: false, error: `方案内容超过 ${MAX_JSON_BYTES} 字符上限，请精简后再导入。` }
      }
    } catch {
      return { ok: false, error: '方案对象无法序列化，请检查数据结构。' }
    }
  } else {
    return { ok: false, error: '方案数据无效，请提供标准 JSON 文本或对象。' }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: '方案 JSON 根节点必须是对象（花括号包裹）。' }
  }
  if (hasDangerousOwnKey(obj)) {
    return { ok: false, error: '方案 JSON 包含不被允许的保留属性名，已拦截导入。' }
  }

  if (obj.schema !== GROUP_SCHEMA) {
    return {
      ok: false,
      error: `方案格式标识不匹配（需要 "${GROUP_SCHEMA}"），请确认是通过案例工作台「导出小组 JSON」生成的文件。`,
    }
  }

  const caseData = typeof obj.caseId === 'string' ? findSecondaryCase(obj.caseId) : null
  if (!caseData) {
    return { ok: false, error: `未识别的案例标识「${String(obj.caseId || '空')}」，无法载入该方案。` }
  }

  if (expectedCaseId && caseData.id !== expectedCaseId) {
    const expectedCase = findSecondaryCase(expectedCaseId)
    const expectedName = expectedCase ? expectedCase.title : expectedCaseId
    return {
      ok: false,
      error: `该方案属于「${caseData.title}」，与当前所选案例「${expectedName}」不一致，请先切换案例或导入对应方案。`,
    }
  }

  const groupName = cleanText(obj.groupName, MAX_NAME_LEN)
  if (!groupName) {
    return { ok: false, error: '方案缺少小组名称（groupName），请填写后再导入。' }
  }

  if (!obj.params || typeof obj.params !== 'object' || Array.isArray(obj.params)) {
    return { ok: false, error: '方案缺少有效的参数对象（params）。' }
  }
  if (hasDangerousOwnKey(obj.params)) {
    return { ok: false, error: '方案参数对象包含不被允许的保留属性名，已拦截导入。' }
  }

  const base = initialParams(caseData)
  const params = {}
  for (const control of caseData.controls) {
    const raw = Object.prototype.hasOwnProperty.call(obj.params, control.id) ? obj.params[control.id] : undefined
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return {
        ok: false,
        error: `参数「${control.label}（${control.id}）」必须是有限数字。`,
      }
    }
    // 领域安全边界检查
    if (caseData.id === 'senior-tide' && control.id === 'period' && raw <= 0) {
      return { ok: false, error: '潮汐模型的周期 T 必须大于 0。' }
    }
    if (caseData.id === 'senior-growth' && control.id === 'r' && raw <= -100) {
      return { ok: false, error: '指数模型的每小时增长率 r 必须大于 -100%。' }
    }
    if ((caseData.id === 'junior-purchase' && control.id === 'quantity' && raw < 0) ||
        (caseData.id === 'junior-water' && (control.id === 'usage' || control.id === 'saving') && raw < 0)) {
      return { ok: false, error: `参数「${control.label}」不能为负数。` }
    }
    const min = typeof control.min === 'number' && Number.isFinite(control.min) ? control.min : -Infinity
    const max = typeof control.max === 'number' && Number.isFinite(control.max) ? control.max : Infinity
    if (raw < min || raw > max) {
      return {
        ok: false,
        error: `参数「${control.label}（${control.id}）」超出允许范围 [${min}, ${max}]。`,
      }
    }
    params[control.id] = raw
  }

  // 合并常量参数（如 threshold）
  for (const [k, v] of Object.entries(caseData.constants || {})) {
    const raw = Object.prototype.hasOwnProperty.call(obj.params, k) ? obj.params[k] : undefined
    params[k] = typeof raw === 'number' && Number.isFinite(raw) ? raw : v
  }

  // 额外检查节水案例：节水量不应超过原月用水量
  if (caseData.id === 'junior-water' && params.saving > params.usage) {
    params.saving = params.usage
  }

  // 额外检查潮汐时段顺序
  if (caseData.id === 'senior-tide' && params.windowStart >= params.windowEnd) {
    return { ok: false, error: '潮汐案例的活动开始时刻必须早于结束时刻。' }
  }

  return {
    ok: true,
    group: {
      schema: GROUP_SCHEMA,
      groupName,
      caseId: caseData.id,
      caseVersion: typeof obj.caseVersion === 'string' ? obj.caseVersion.trim().slice(0, 32) || (caseData.version || '1') : (caseData.version || '1'),
      params,
      assumptions: cleanText(obj.assumptions),
      modelDesc: cleanText(obj.modelDesc),
      conclusion: cleanText(obj.conclusion),
      evidence: cleanText(obj.evidence),
      revisionNote: cleanText(obj.revisionNote),
      isDemo: Boolean(obj.isDemo),
    },
  }
}

// 6 个课堂案例的内置教学示例小组（各 3 组，清晰标注「课堂示例小组」，一键即可讲评演示）
export const DEMO_GROUPS_BY_CASE = {
  'senior-tide': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-tide-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 12.4h 周期拟合',
      caseId: 'senior-tide',
      params: { mean: 2.2, amplitude: 0.8, period: 12.4, peak: 4, windowStart: 19, windowEnd: 23, threshold: 2 },
      assumptions: '忽略风力与气压扰动，假设当天潮高呈稳定单一余弦周期变化。',
      modelDesc: 'h(t) = 2.2 + 0.8·cos(2π(t − 4) / 12.4)',
      evidence: '由 4 时峰高 3.0 m 和 10 时谷低 1.4 m 得 D=2.2、A=0.8；结合 20–24 时观测把周期调到 12.4 小时，检验点 16 时、18 时偏差较小。',
      conclusion: '按 12.4 小时周期模型，19–23 时中约 20 时以后潮高低于 2.0 m，可安排在该子时段开展活动并留出安全余量。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-tide-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 12h 整周期简化',
      caseId: 'senior-tide',
      params: { mean: 2.2, amplitude: 0.8, period: 12, peak: 4, windowStart: 19, windowEnd: 23, threshold: 2 },
      assumptions: '将半日潮周期近似为整 12 小时，便于口算与快速估计。',
      modelDesc: 'h(t) = 2.2 + 0.8·cos(2π(t − 4) / 12)',
      evidence: '前 12 小时与观测贴合较好，但到检验点 16 时、18 时曲线相位偏早，18 时预测比观测偏低。',
      conclusion: '整 12 小时简化便于前期心算，但外推到傍晚时段存在相位偏移，活动开始时间需以实际潮位复核。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-tide-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 偏高振幅试算',
      caseId: 'senior-tide',
      params: { mean: 2.25, amplitude: 0.9, period: 12.5, peak: 4.5, windowStart: 19, windowEnd: 23, threshold: 2 },
      assumptions: '考虑傍晚可能出现略大涨落，适当提高平均潮高与振幅进行保守估计。',
      modelDesc: 'h(t) = 2.25 + 0.9·cos(2π(t − 4.5) / 12.5)',
      evidence: '振幅 0.9 m 使波峰高于 3.0 m，但在 16 时、18 时检验点上高估了潮高，退潮更晚。',
      conclusion: '保守抬高振幅会让满足低于 2.0 m 的窗口缩短，适合讨论安全冗余与贴合观测之间的取舍。',
    },
  ],
  'junior-purchase': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-purchase-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 30 斤常规预算',
      caseId: 'junior-purchase',
      params: { quantity: 30, budget: 120 },
      assumptions: '水果品质与损耗率一致，只比较三家商家的总采购费用。',
      modelDesc: '甲：4q；乙：3q+30；丙：q≤20 时 3.6q，q>20 时 72+2(q−20)',
      evidence: 'q=30 斤时，甲 120 元（刚好触及预算）、乙 120 元、丙 92 元，均未超出 120 元预算。',
      conclusion: '在 30 斤采购量下，丙批发总费用最低（92 元），距离 120 元预算还有 28 元余量。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-purchase-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 22 斤分界点附近',
      caseId: 'junior-purchase',
      params: { quantity: 22, budget: 100 },
      assumptions: '按实际报名人数缩减采购量至 22 斤，预算同步调为 100 元。',
      modelDesc: '重点观察 q=20 斤转折点附近丙批发与甲超市的费用差变化。',
      evidence: 'q=22 斤时，甲 88 元、乙 96 元、丙 76 元；乙果园因 30 元固定配送费反而高于甲超市。',
      conclusion: '采购量刚超过 20 斤时，固定配送费会抬高乙果园成本，丙批发的分段优惠已经显现。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-purchase-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 42 斤大宗采购',
      caseId: 'junior-purchase',
      params: { quantity: 42, budget: 150 },
      assumptions: '包含老师与备用水果，采购量增至 42 斤，预算设为 150 元。',
      modelDesc: '对比高采购量下固定配送费被摊薄后的乙果园与丙批发。',
      evidence: 'q=42 斤时，甲 168 元（超预算 18 元）、乙 156 元（超预算 6 元）、丙 116 元（在预算内）。',
      conclusion: '当采购量达到 42 斤时，只有丙批发控制在 150 元预算内，若需改用乙果园则要减少约 2 斤。',
    },
  ],
  'junior-water': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-water-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 24 吨同档节水',
      caseId: 'junior-water',
      params: { usage: 24, saving: 4, budget: 80 },
      assumptions: '按 4 月用水量 24 吨作为基准，计划每月节水 4 吨，单价规则不变。',
      modelDesc: '分段水费：0–18 吨 3 元/吨；18–30 吨超出部分 4.5 元/吨；>30 吨超出部分 6 元/吨。',
      evidence: '24 吨水费 81 元（略超 80 元参考线）；节水 4 吨降至 20 吨后为 63 元，节省 18 元，每吨省 4.5 元。',
      conclusion: '节水前后都在第二阶梯内，少用 4 吨即可将月水费降到 80 元以下。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-water-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 22 吨跨档节水',
      caseId: 'junior-water',
      params: { usage: 22, saving: 6, budget: 80 },
      assumptions: '以 22 吨为基线，测试节水 6 吨跨过 18 吨分界点时的边际变化。',
      modelDesc: '前 4 吨按 4.5 元/吨减少，跨过 18 吨后的 2 吨按 3 元/吨减少。',
      evidence: '22 吨水费 72 元；节水 6 吨降至 16 吨后为 48 元，共省 24 元（4×4.5 + 2×3）。',
      conclusion: '跨过 18 吨分界点后，继续节水每吨节省的水费从 4.5 元降到 3 元，并非每吨相同。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-water-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 34 吨夏季高用水',
      caseId: 'junior-water',
      params: { usage: 34, saving: 6, budget: 120 },
      assumptions: '模拟夏季用水高峰 34 吨（进入第三阶梯），目标节水 6 吨。',
      modelDesc: '检验从第三阶梯（6 元/吨）回落到第二阶梯（4.5 元/吨）的费用变化。',
      evidence: '34 吨水费 132 元（超 120 元参考线）；节水 6 吨至 28 吨为 99 元，节省 33 元（4×6 + 2×4.5）。',
      conclusion: '高用水家庭优先压掉第三阶梯部分，单位节水带来的费用降幅更明显。',
    },
  ],
  'senior-growth': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-growth-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 指数贴合前 6h',
      caseId: 'senior-growth',
      params: { y0: 120, k: 58, r: 22, forecastAt: 12 },
      assumptions: '前 6 小时处于转发扩散期，用 0–6 小时观测分别确定线性与指数参数。',
      modelDesc: '线性 y = 120 + 58t；指数 y = 120 × 1.22^t',
      evidence: '在检验点 8 时、10 时，线性模型明显低估，指数模型 r=22% 在 8 时偏低、10 时接近，12 时外推两者相差较大。',
      conclusion: '8–10 小时阶段增长呈加速趋势，但 12 小时后受校园人数上限限制，指数外推不能无限延续。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-growth-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 提高线性斜率对照',
      caseId: 'senior-growth',
      params: { y0: 120, k: 70, r: 19, forecastAt: 12 },
      assumptions: '尝试增大线性每小时增量 k=70，同时放缓指数增长率 r=19%，观察检验点偏差。',
      modelDesc: '线性 y = 120 + 70t；指数 y = 120 × 1.19^t',
      evidence: '线性 k=70 在 2–4 小时偏高，但缩小了 8–10 小时检验点的负偏差；指数 r=19% 在 10 小时仍偏低。',
      conclusion: '单一线性斜率难以同时兼顾前期缓慢和后期加速，需要结合传播阶段讨论模型边界。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-growth-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 14h 外推风险观察',
      caseId: 'senior-growth',
      params: { y0: 125, k: 65, r: 21, forecastAt: 14 },
      assumptions: '微调起始阅读量 y0=125，将观察时刻延伸到 14 小时外推区。',
      modelDesc: '线性 y = 125 + 65t；指数 y = 125 × 1.21^t（外推至 14 小时）',
      evidence: '14 小时外推处，线性给出 1035 次，指数给出 1803 次，两者分歧超过 760 次。',
      conclusion: '超出观测区间越远，两类模型的外推结果分化越剧烈，外推结论必须标明前提与失效条件。',
    },
  ],
  'junior-commute': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-commute-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 平均候车 4 分钟',
      caseId: 'junior-commute',
      params: { distance: 4.5, busWait: 4, deadline: 25 },
      assumptions: '假设三种方式速度恒定，公交候车取前 4 次早高峰记录的平均水平约 4 分钟。',
      modelDesc: '步行 T = 12d；骑行 T = 4 + 4d；公交 T = 6 + w + 2.5d（w = 4）',
      evidence: '在 d = 4.5 公里处分别计算三种方式总耗时，并与 25 分钟到校时限比较余量。',
      conclusion: '按平均候车 4 分钟，公交在较远距离更省时；但结论依赖候车时间稳定这一前提。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-commute-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 候车 7 分钟偏保守',
      caseId: 'junior-commute',
      params: { distance: 4.5, busWait: 7, deadline: 25 },
      assumptions: '考虑早高峰候车波动，取第 4 次记录的 7 分钟作为偏保守的候车估计。',
      modelDesc: '公交 T = 6 + 7 + 2.5d，步行与骑行关系式不变',
      evidence: '候车增加后公交总耗时整体上移，骑行与公交的交点距离向远处移动。',
      conclusion: '候车偏长时，中等距离下骑行可能比公交更快，建议按候车时间分段讨论。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-commute-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 对照第 5 次长候车',
      caseId: 'junior-commute',
      params: { distance: 4, busWait: 10, deadline: 25 },
      assumptions: '以留作对照的第 5 次记录（候车 10 分钟）检验固定候车模型。',
      modelDesc: '公交 T = 6 + 10 + 2.5 × 4 = 26 分钟',
      evidence: '4 公里处第 5 次实测总耗时 26 分钟，超过 25 分钟时限；第 6 次为 20 分钟。',
      conclusion: '固定平均候车会低估个别早晨的总耗时，通勤建议应留出候车波动的余量。',
    },
  ],
  'senior-cooling': [
    {
      schema: GROUP_SCHEMA,
      id: 'demo-cooling-1',
      isDemo: true,
      visible: true,
      groupName: '示例一组 · 牛顿冷却贴合调参',
      caseId: 'senior-cooling',
      params: { t0: 90, k: 0.025, m: 1.25, forecastAt: 55, tEnv: 22 },
      assumptions: '教室室温恒为 22 °C，杯子散热速率与水温高于室温的差值成正比。',
      modelDesc: '牛顿冷却 T(t) = 22 + (90 − 22)e^(−0.025t)；线性 T(t) = 90 − 1.25t',
      evidence: '用 0–25 分钟的 7 次记录调参，再比较第 30、38、45 分钟三点的「预测减观测」。',
      conclusion: '牛顿冷却在检验三点上偏差较小；线性模型随时间推移逐渐偏低。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-cooling-2',
      isDemo: true,
      visible: true,
      groupName: '示例二组 · 偏快冷却系数',
      caseId: 'senior-cooling',
      params: { t0: 90, k: 0.03, m: 1.4, forecastAt: 55, tEnv: 22 },
      assumptions: '认为敞口散热更快，取较大的冷却系数与线性降温速率。',
      modelDesc: '牛顿冷却 T(t) = 22 + 68e^(−0.03t)；线性 T(t) = 90 − 1.4t',
      evidence: '前期与记录接近，但到检验三点时预测水温普遍低于观测。',
      conclusion: '冷却系数偏大时模型降温过快，适口区间的到达时刻会被估计得偏早。',
    },
    {
      schema: GROUP_SCHEMA,
      id: 'demo-cooling-3',
      isDemo: true,
      visible: true,
      groupName: '示例三组 · 60 分钟外推边界',
      caseId: 'senior-cooling',
      params: { t0: 89.5, k: 0.024, m: 1.2, forecastAt: 60, tEnv: 22 },
      assumptions: '初始水温取 89.5 °C，并把查看时刻放到 60 分钟的外推区。',
      modelDesc: '牛顿冷却 T(t) = 22 + 67.5e^(−0.024t)；线性 T(t) = 89.5 − 1.2t',
      evidence: '60 分钟处牛顿模型仍高于室温，线性模型继续下降，两者差距随外推扩大。',
      conclusion: '超过 45 分钟的外推需要说明前提；线性模型可能跌破室温，不符合实际冷却规律。',
    },
  ],
}

export function getDemoGroups(caseId) {
  const list = DEMO_GROUPS_BY_CASE[caseId] || []
  return list.map((g, idx) => ({
    ...g,
    params: { ...g.params },
    styleIndex: idx % GROUP_STYLES.length,
  }))
}

function summarizeResiduals(rows, diffKey) {
  const valid = rows.filter((r) => typeof r[diffKey] === 'number' && Number.isFinite(r[diffKey]))
  if (!valid.length) return { count: 0, meanAbs: null, maxAbs: null, points: [] }
  const absVals = valid.map((r) => Math.abs(r[diffKey]))
  const meanAbs = round2(absVals.reduce((a, b) => a + b, 0) / absVals.length)
  const maxAbs = round2(Math.max(...absVals))
  const points = valid.map((r) => ({ t: r.t, diff: r[diffKey], text: `t=${r.t}: ${formatSigned(r[diffKey])}` }))
  return { count: valid.length, meanAbs, maxAbs, points }
}

// 用各案例真实确定性计算器，统一生成客观多组对照结果（无评分、无排名）
export function computeGroupComparison(caseData, groups) {
  if (!caseData || !Array.isArray(groups)) return []
  return groups.map((group, idx) => {
    const result = caseData.compute(group.params)
    const style = GROUP_STYLES[(group.styleIndex ?? idx) % GROUP_STYLES.length]
    const p = group.params

    if (caseData.id === 'senior-tide') {
      const fitRows = result.rows.filter((r) => !r.holdout)
      const holdoutRows = result.rows.filter((r) => r.holdout)
      const fitStats = summarizeResiduals(fitRows, 'diff')
      const holdoutStats = summarizeResiduals(holdoutRows, 'diff')
      return {
        group,
        style,
        result,
        formulaText: `h(t) = ${formatNum(p.mean)} + ${formatNum(p.amplitude)}·cos(2π(t − ${formatNum(p.peak)}) / ${formatNum(p.period)})`,
        paramChips: [
          `D=${formatNum(p.mean)}m`,
          `A=${formatNum(p.amplitude)}m`,
          `T=${formatNum(p.period)}h`,
          `t₀=${formatNum(p.peak)}h`,
          `时段 ${formatNum(p.windowStart)}–${formatNum(p.windowEnd)}时`,
        ],
        metrics: [
          { label: '拟合点平均绝对偏差（11点）', value: fitStats.meanAbs !== null ? `${formatNum(fitStats.meanAbs)} m` : '—' },
          { label: '检验点平均绝对偏差（2点）', value: holdoutStats.meanAbs !== null ? `${formatNum(holdoutStats.meanAbs)} m` : '—', highlight: true },
          { label: '检验点「预测减观测」', value: holdoutStats.points.map((pt) => pt.text + 'm').join('；') || '—' },
          { label: '活动时段低于 2m 采样点', value: `${result.belowCount} / ${result.windowCount}` },
        ],
        fitStats,
        holdoutStats,
      }
    }

    if (caseData.id === 'senior-growth') {
      const fitRows = result.rows.filter((r) => !r.holdout)
      const holdoutRows = result.rows.filter((r) => r.holdout)
      const linFit = summarizeResiduals(fitRows, 'linearDiff')
      const linHoldout = summarizeResiduals(holdoutRows, 'linearDiff')
      const expFit = summarizeResiduals(fitRows, 'exponentialDiff')
      const expHoldout = summarizeResiduals(holdoutRows, 'exponentialDiff')
      return {
        group,
        style,
        result,
        formulaText: `线性 ${formatNum(p.y0)}+${formatNum(p.k)}t ｜ 指数 ${formatNum(p.y0)}×(1+${formatNum(p.r)}%)^t`,
        paramChips: [
          `y₀=${formatNum(p.y0)}`,
          `k=${formatNum(p.k)}/h`,
          `r=${formatNum(p.r)}%`,
          `观察 ${formatNum(p.forecastAt)}h`,
        ],
        metrics: [
          { label: '线性 · 检验点「预测减观测」', value: linHoldout.points.map((pt) => pt.text).join('；') || '—' },
          { label: '指数 · 检验点「预测减观测」', value: expHoldout.points.map((pt) => pt.text).join('；') || '—', highlight: true },
          { label: '拟合/检验平均绝对偏差（线性）', value: `${formatNum(linFit.meanAbs)} / ${formatNum(linHoldout.meanAbs)} 次` },
          { label: '拟合/检验平均绝对偏差（指数）', value: `${formatNum(expFit.meanAbs)} / ${formatNum(expHoldout.meanAbs)} 次` },
          {
            label: `t=${formatNum(p.forecastAt)}h 估计（${result.forecast.extrapolated ? '外推' : '区内'}）`,
            value: `线性 ${formatNum(result.forecast.linear)} ｜ 指数 ${formatNum(result.forecast.exponential)}`,
          },
        ],
        linFit,
        linHoldout,
        expFit,
        expHoldout,
      }
    }

    if (caseData.id === 'junior-purchase') {
      const planText = result.plans
        .map((pl) => `${pl.name} ${formatNum(pl.cost)}元${pl.overBudget ? '（超预算）' : ''}`)
        .join(' ｜ ')
      return {
        group,
        style,
        result,
        formulaText: `采购量 q = ${formatNum(p.quantity)} 斤，预算上限 ${formatNum(p.budget)} 元`,
        paramChips: [`q=${formatNum(p.quantity)}斤`, `预算=${formatNum(p.budget)}元`],
        metrics: [
          { label: '三方案总费用对照', value: planText, highlight: true },
          ...result.plans.map((pl) => ({
            label: `${pl.name}（${pl.rule}）`,
            value: `${formatNum(pl.cost)} 元（与预算差 ${formatSigned(round2(pl.cost - p.budget))} 元）`,
          })),
        ],
      }
    }

    if (caseData.id === 'junior-commute') {
      const opts = result.options || []
      const fitRows = (result.records || []).filter((r) => !r.holdout)
      const holdoutRows = (result.records || []).filter((r) => r.holdout)
      const fitStats = summarizeResiduals(fitRows, 'diff')
      const holdoutStats = summarizeResiduals(holdoutRows, 'diff')
      const bikeBus = (result.intersections || []).find((it) => it.id === 'bike-bus')
      return {
        group,
        style,
        result,
        formulaText: '步行 12d ｜ 骑行 4+4d ｜ 公交 6+' + formatNum(p.busWait) + '+2.5d（d = ' + formatNum(p.distance) + ' 公里）',
        paramChips: ['d=' + formatNum(p.distance) + '公里', '候车 w=' + formatNum(p.busWait) + '分钟', '时限 ' + formatNum(p.deadline) + '分钟'],
        metrics: [
          {
            label: '三种方式总耗时（与时限余量）',
            value: opts.map((o) => o.name + ' ' + formatNum(o.total) + ' 分钟（余量 ' + formatSigned(o.margin) + (o.overDeadline ? '，超时限' : '') + '）').join(' ｜ ') || '—',
            highlight: true,
          },
          ...opts.map((o) => ({
            label: o.name + '耗时构成',
            value: '固定 ' + formatNum(o.walk) + ' + 候车 ' + formatNum(o.wait) + ' + 路程 ' + formatNum(o.ride) + ' = ' + formatNum(o.total) + ' 分钟',
          })),
          { label: '骑行与公交交点距离', value: bikeBus ? formatNum(bikeBus.distance) + ' 公里（约 ' + formatNum(bikeBus.time) + ' 分钟）' : '8 公里内无交点' },
          {
            label: formatNum(result.recordDistance) + ' 公里公交模型与实测「预测减观测」（对照第 5、6 次）',
            value: holdoutStats.points.map((pt) => pt.text.replace('t=', '第 ') + ' 次').join('；') || '—',
          },
        ],
        fitStats,
        holdoutStats,
      }
    }

    if (caseData.id === 'senior-cooling') {
      const rows = result.rows || []
      const fitRows = rows.filter((r) => !r.holdout)
      const holdoutRows = rows.filter((r) => r.holdout)
      const nFit = summarizeResiduals(fitRows, 'newtonDiff')
      const nHoldout = summarizeResiduals(holdoutRows, 'newtonDiff')
      const lFit = summarizeResiduals(fitRows, 'linearDiff')
      const lHoldout = summarizeResiduals(holdoutRows, 'linearDiff')
      const fc = result.forecast || {}
      const envNote = (v, below) => (v === null || v === undefined ? '—' : formatNum(v) + ' °C' + (below ? '（低于室温）' : ''))
      return {
        group,
        style,
        result,
        formulaText: '牛顿 ' + formatNum(result.tEnv) + '+(' + formatNum(p.t0) + '−' + formatNum(result.tEnv) + ')e^(−' + formatK(p.k) + 't) ｜ 线性 ' + formatNum(p.t0) + '−' + formatNum(p.m) + 't',
        paramChips: ['T₀=' + formatNum(p.t0) + '°C', 'k=' + formatK(p.k) + '/分钟', 'm=' + formatNum(p.m) + '°C/分钟', '查看 ' + formatNum(p.forecastAt) + ' 分钟'],
        metrics: [
          { label: '牛顿冷却 · 检验点「预测减观测」', value: nHoldout.points.map((pt) => pt.text + '°C').join('；') || '—', highlight: true },
          { label: '线性降温 · 检验点「预测减观测」', value: lHoldout.points.map((pt) => pt.text + '°C').join('；') || '—' },
          { label: '拟合/检验平均绝对偏差（牛顿）', value: formatNum(nFit.meanAbs) + ' / ' + formatNum(nHoldout.meanAbs) + ' °C' },
          { label: '拟合/检验平均绝对偏差（线性）', value: formatNum(lFit.meanAbs) + ' / ' + formatNum(lHoldout.meanAbs) + ' °C' },
          {
            label: '查看时刻的温度估计',
            value: 't=' + formatNum(p.forecastAt) + ' 分钟（' + (fc.extrapolated ? '外推' : '区内') + '）：牛顿 ' + envNote(fc.newton, false) + (fc.newtonInComfort ? '（适口区）' : '') + ' ｜ 线性 ' + envNote(fc.linear, fc.linearBelowEnv) + (fc.linearInComfort ? '（适口区）' : ''),
          },
        ],
        newtonFit: nFit,
        newtonHoldout: nHoldout,
        linearFit: lFit,
        linearHoldout: lHoldout,
      }
    }

    // junior-water
    const cur = result.current
    const sav = result.saved
    const curTier = cur ? WATER_TIERS[cur.tierIndex].name : '—'
    const savTier = sav ? WATER_TIERS[sav.tierIndex].name : '—'
    return {
      group,
      style,
      result,
      formulaText: `基线 ${formatNum(p.usage)} 吨 → 节水 ${formatNum(p.saving)} 吨后 ${formatNum(result.savedUsage)} 吨（参考 ${formatNum(p.budget)} 元）`,
      paramChips: [`基线 ${formatNum(p.usage)}吨`, `节水 ${formatNum(p.saving)}吨`, `参考 ${formatNum(p.budget)}元`],
      metrics: [
        { label: '节水前月水费与阶梯', value: cur ? `${formatNum(cur.total)} 元（${curTier}${result.overBudget ? '，超参考线' : ''}）` : '—' },
        { label: '节水后月水费与阶梯', value: sav ? `${formatNum(sav.total)} 元（${savTier}${result.savedOverBudget ? '，超参考线' : ''}）` : '—', highlight: true },
        { label: '月度节省水费', value: result.savingAmount !== null ? `${formatNum(result.savingAmount)} 元` : '—' },
        {
          label: '节水前后均价',
          value: `${cur?.average != null ? formatNum(cur.average) : '—'} → ${sav?.average != null ? formatNum(sav.average) : '—'} 元/吨`,
        },
      ],
    }
  })
}

// 导出课堂多组讲评汇总 Markdown（纯客观对照，不含打分或排名）
export function formatComparisonMarkdown(caseData, groups) {
  if (!caseData) return ''
  const visibleGroups = (groups || []).filter((g) => g.visible !== false)
  const items = computeGroupComparison(caseData, visibleGroups)
  const lines = [
    `# 课堂多组模型同屏对比记录：${caseData.title}`,
    '',
    `- 案例标识：${caseData.id}`,
    `- 参与对比小组数：${items.length} 组`,
    `- 说明：本汇总仅用于课堂并列讲评，客观呈现各组参数、读数、残差与论述，不作评分或排序。`,
    '',
    '## 一、参数与客观读数对照',
    '',
  ]

  if (!items.length) {
    lines.push('（当前未勾选展示任何小组。）', '')
  } else {
    for (const item of items) {
      const tag = item.group.isDemo ? '（课堂示例小组）' : '（导入方案）'
      lines.push(`### ${item.group.groupName}${tag}`, '')
      lines.push(`- 模型/参数：${item.formulaText}`)
      for (const m of item.metrics) {
        lines.push(`- ${m.label}：${m.value}`)
      }
      lines.push('')
    }

    lines.push('## 二、假设、检验依据与结论并列记录', '')
    for (const item of items) {
      lines.push(`### ${item.group.groupName}`, '')
      lines.push(`- 模型描述：${item.group.modelDesc || '（未填写）'}`)
      lines.push(`- 模型假设：${item.group.assumptions || '（未填写）'}`)
      lines.push(`- 检验依据：${item.group.evidence || '（未填写）'}`)
      lines.push(`- 小组结论：${item.group.conclusion || '（未填写）'}`)
      lines.push('')
    }
  }

  return lines.join('\n')
}

function computeQuantile(sorted, q) {
  if (!sorted.length) return null
  if (sorted.length === 1) return sorted[0]
  const pos = (sorted.length - 1) * q
  const baseIdx = Math.floor(pos)
  const rest = pos - baseIdx
  const next = sorted[baseIdx + 1]
  return next !== undefined ? sorted[baseIdx] + rest * (next - sorted[baseIdx]) : sorted[baseIdx]
}

function getPrimaryMetricConfig(caseData, options = {}) {
  if (!caseData) return null
  if (caseData.id === 'senior-tide') {
    return {
      label: '检验点平均绝对残差（MAE）',
      unit: 'm',
      note: '16h 与 18h 留出检验点 |预测 − 观测| 均值，仅作客观离散对照',
      extract: (item) => item.holdoutStats?.meanAbs,
    }
  }
  if (caseData.id === 'senior-growth') {
    const useLin = options.growthMode === 'lin'
    return {
      label: useLin ? '线性检验点平均绝对残差（MAE）' : '指数检验点平均绝对残差（MAE）',
      unit: '次',
      note: '8h 与 10h 留出检验点 |预测 − 观测| 均值，仅作客观离散对照',
      extract: (item) => (useLin ? item.linHoldout?.meanAbs : item.expHoldout?.meanAbs),
    }
  }
  if (caseData.id === 'senior-cooling') {
    return {
      label: '牛顿冷却检验点平均绝对残差（MAE）',
      unit: '℃',
      note: '30 min 与 40 min 留出检验点 |预测 − 观测| 均值，仅作客观离散对照',
      extract: (item) => item.newtonHoldout?.meanAbs,
    }
  }
  if (caseData.id === 'junior-commute') {
    return {
      label: '公交对照点平均绝对偏差（MAE）',
      unit: '分钟',
      note: '第 5、6 次实测对照点 |预测 − 观测| 均值，仅作客观离散对照',
      extract: (item) => item.holdoutStats?.meanAbs,
    }
  }
  if (caseData.id === 'junior-purchase') {
    return {
      label: '最低方案采购总费用',
      unit: '元',
      note: '各组当前采购量下三商家中的最低总费用分布，便于对照规模与预算边界',
      extract: (item) => {
        const costs = (item.result?.plans || []).map((pl) => pl.cost).filter((v) => typeof v === 'number' && Number.isFinite(v))
        return costs.length ? Math.min(...costs) : null
      },
    }
  }
  if (caseData.id === 'junior-water') {
    return {
      label: '节水后月水费',
      unit: '元',
      note: '各组节水方案执行后的月度总水费分布，便于对照跨档节费幅度',
      extract: (item) => item.result?.saved?.total,
    }
  }
  return null
}

// 计算全班各组核心量化指标的分布统计（最小值、最大值、中位数、四分位区间与离散跨度）
export function computeGroupDistribution(caseData, compared = [], options = {}) {
  const cfg = getPrimaryMetricConfig(caseData, options)
  if (!cfg || !Array.isArray(compared) || compared.length === 0) {
    return {
      label: cfg?.label || '核心量化指标',
      unit: cfg?.unit || '',
      note: cfg?.note || '',
      count: 0,
      min: null,
      max: null,
      median: null,
      q1: null,
      q3: null,
      spread: null,
      iqr: null,
      points: [],
    }
  }

  const rawPoints = []
  for (const item of compared) {
    const val = cfg.extract(item)
    if (typeof val === 'number' && Number.isFinite(val)) {
      rawPoints.push({ item, value: round2(val) })
    }
  }

  if (!rawPoints.length) {
    return {
      label: cfg.label,
      unit: cfg.unit,
      note: cfg.note,
      count: 0,
      min: null,
      max: null,
      median: null,
      q1: null,
      q3: null,
      spread: null,
      iqr: null,
      points: [],
    }
  }

  const sorted = rawPoints.map((p) => p.value).sort((a, b) => a - b)
  const min = sorted[0]
  const max = sorted[sorted.length - 1]
  const median = round2(computeQuantile(sorted, 0.5))
  const q1 = round2(computeQuantile(sorted, 0.25))
  const q3 = round2(computeQuantile(sorted, 0.75))
  const spread = round2(max - min)
  const iqr = round2(q3 - q1)

  const points = rawPoints.map(({ item, value }) => {
    const delta = round2(value - median)
    return {
      id: item.group.id,
      groupName: item.group.groupName,
      style: item.style,
      styleIndex: item.group.styleIndex ?? 0,
      isDemo: Boolean(item.group.isDemo),
      isClassroomPack: Boolean(item.group.isClassroomPack),
      value,
      valueText: formatNum(value) + (cfg.unit ? ' ' + cfg.unit : ''),
      deltaFromMedian: delta,
      deltaText: formatSigned(delta) + (cfg.unit ? ' ' + cfg.unit : ''),
      formulaText: item.formulaText,
    }
  })

  return {
    label: cfg.label,
    unit: cfg.unit,
    note: cfg.note,
    count: points.length,
    min,
    max,
    median,
    q1,
    q3,
    spread,
    iqr,
    minText: formatNum(min) + (cfg.unit ? ' ' + cfg.unit : ''),
    maxText: formatNum(max) + (cfg.unit ? ' ' + cfg.unit : ''),
    medianText: formatNum(median) + (cfg.unit ? ' ' + cfg.unit : ''),
    spreadText: formatNum(spread) + (cfg.unit ? ' ' + cfg.unit : ''),
    points,
  }
}

// CSV 单元格安全转义：防表格公式注入（=、+、-、@、Tab、CR 开头加单引号）并按 RFC-4180 包裹引号
export function escapeCsvCell(value) {
  let str = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str
  }
  if (/[",\n\r]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"'
  }
  return str
}

// 导出课堂多组客观对照 CSV（含公式注入防护）
export function formatComparisonCsv(caseData, groups, options = {}) {
  if (!caseData) return ''
  const visibleGroups = (groups || []).filter((g) => g.visible !== false)
  const items = computeGroupComparison(caseData, visibleGroups)
  const dist = computeGroupDistribution(caseData, items, options)
  const distById = new Map(dist.points.map((pt) => [pt.id, pt]))

  const header = [
    '小组名称',
    '数据来源',
    '模型与参数',
    dist.label,
    '与全班中位数差',
    '模型假设',
    '检验依据',
    '小组结论',
    '修订记录',
  ]
  const rows = [header.map(escapeCsvCell).join(',')]
  for (const item of items) {
    const pt = distById.get(item.group.id)
    const sourceLabel = item.group.isClassroomPack
      ? '教学模拟演示数据'
      : item.group.isDemo
        ? '课堂示例小组'
        : '导入方案'
    rows.push(
      [
        item.group.groupName,
        sourceLabel,
        item.formulaText,
        pt ? pt.valueText : '—',
        pt ? pt.deltaText : '—',
        item.group.assumptions || '',
        item.group.evidence || '',
        item.group.conclusion || '',
        item.group.revisionNote || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    )
  }
  return rows.join('\n')
}
