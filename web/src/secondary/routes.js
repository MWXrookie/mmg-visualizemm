// 中学板块地址：
//   #/secondary                         知识卡目录
//   #/secondary/<卡片 id>               打开一张知识卡
//   #/secondary/<卡片 id>?from=case:<案例 id>&step=<n>   从课堂案例跳来的知识卡
//   #/secondary/cases                   课堂案例列表
//   #/secondary/cases/<案例 id>?step=<n> 打开一个课堂案例的第 n 个环节（可带 projection=1 直接进入投屏）
//   #/secondary/teacher                 教师备课与试课台
//   #/secondary/teacher/<案例 id>       打开指定案例的 45 分钟教案与核对算例
//   #/secondary/explorer                小数据探索与模型对照工坊
//   #/secondary/labs                    交互式数学原理微实验室
//   #/secondary/labs/<实验 id>          打开指定原理微实验（pareto / simpson / wave-growth）
//   #/secondary/map                     知识图谱与学习进度地图
//   #/secondary/compare                 课堂多组模型同屏对比台
//   #/secondary/compare/<案例 id>       打开指定案例的多组模型同屏对比台
//   #/secondary/portfolio               离线学习档案与便携备份中心
import { SECONDARY_CARD_IDS } from './catalog.js'
import { SECONDARY_CASES } from './workbench/cases.js'
import { LAB_IDS } from './labs/labsMath.js'

export function parseSecondaryHash(hash = location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  const parts = path.split('/').filter(Boolean)
  const params = new URLSearchParams(query)
  if (parts[0] !== 'secondary') return { kind: 'other' }
  if (parts.length === 1) return { kind: 'cards' }
  if (parts[1] === 'teacher') {
    if (parts.length === 2) return { kind: 'teacher', caseId: null }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      return { kind: 'teacher', caseId }
    }
    return { kind: 'teacher', caseId: null, unknown: true }
  }
  if (parts[1] === 'explorer') {
    return { kind: 'explorer', ...(parts.length > 2 ? { unknown: true } : {}) }
  }
  if (parts[1] === 'labs') {
    if (parts.length === 2) return { kind: 'labs', labId: null }
    const labId = parts[2]
    if (parts.length === 3 && LAB_IDS.includes(labId)) {
      return { kind: 'labs', labId }
    }
    return { kind: 'labs', labId: null, unknown: true }
  }
  if (parts[1] === 'map') {
    return { kind: 'map', ...(parts.length > 2 ? { unknown: true } : {}) }
  }
  if (parts[1] === 'portfolio') {
    return { kind: 'portfolio', ...(parts.length > 2 ? { unknown: true } : {}) }
  }
  if (parts[1] === 'compare') {
    if (parts.length === 2) return { kind: 'compare', caseId: null }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      return { kind: 'compare', caseId }
    }
    return { kind: 'compare', caseId: null, unknown: true }
  }
  if (parts[1] === 'cases') {
    if (parts.length === 2) return { kind: 'case-list' }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      const step = Number(params.get('step'))
      const version = params.get('v')
      const projection = params.get('projection') === '1'
      return {
        kind: 'case', caseId, step: Number.isInteger(step) && step >= 1 && step <= 5 ? step - 1 : null,
        // 任务链接可带案例版本 ?v=<版本>；只用于提示，不影响打开案例和恢复本机草稿。
        ...(version && /^[A-Za-z0-9._-]{1,32}$/.test(version) ? { version } : {}),
        ...(projection ? { projection: true } : {}),
      }
    }
    return { kind: 'case-list', unknown: true }
  }
  const cardId = parts[1]
  if (parts.length === 2 && SECONDARY_CARD_IDS.includes(cardId)) {
    const from = params.get('from') || ''
    const match = /^case:([a-z0-9-]+)$/.exec(from)
    const fromCase = match && SECONDARY_CASES.some((item) => item.id === match[1]) ? match[1] : null
    const step = Number(params.get('step'))
    return { kind: 'card', cardId, fromCase, step: Number.isInteger(step) && step >= 1 && step <= 5 ? step - 1 : null }
  }
  return { kind: 'cards', unknown: true }
}
