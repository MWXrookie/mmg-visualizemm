// 学生案例草稿导出为标准小组方案 JSON 包（轻量纯函数，不引入教师讲评演示包 compareDemoPacks）。
import { initialParams } from './cases.js'

export const GROUP_SCHEMA = 'mmg_secondary_group_v1'
export const MAX_NAME_LEN = 40
export const MAX_TEXT_LEN = 600

function cleanText(value, maxLen = MAX_TEXT_LEN) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLen)
}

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
