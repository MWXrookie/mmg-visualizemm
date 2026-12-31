// 课堂任务链接：教师把指定案例、版本和环节发给学生。
// 形如 #/secondary/cases/<案例 id>?v=<版本>&step=<n>。打开链接只决定进入哪个案例和环节，
// 学生本机已有的草稿照常恢复，不会因为链接里的版本而被清空或改写。
import { CASE_STEPS } from './cases.js'

export function caseVersion(caseData) {
  return typeof caseData?.version === 'string' && caseData.version ? caseData.version : '1'
}

export function formatTaskLink(caseData, step) {
  const params = new URLSearchParams()
  params.set('v', caseVersion(caseData))
  if (Number.isInteger(step) && step >= 0 && step < CASE_STEPS.length) params.set('step', String(step + 1))
  return '#/secondary/cases/' + caseData.id + '?' + params.toString()
}

// 复制到剪贴板的完整地址：当前页面地址 + 任务链接。
export function absoluteTaskLink(caseData, step, locationLike = globalThis.location) {
  const hash = formatTaskLink(caseData, step)
  if (!locationLike) return hash
  return String(locationLike.origin || '') + String(locationLike.pathname || '') + String(locationLike.search || '') + hash
}

// 链接版本与当前案例版本的关系：none（未带版本）、match、mismatch。
export function taskLinkVersionStatus(caseData, version) {
  if (!version) return 'none'
  return version === caseVersion(caseData) ? 'match' : 'mismatch'
}
