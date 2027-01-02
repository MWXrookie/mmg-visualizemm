// 中学学生建模工作台路由解析：
//   #/secondary                                         学生建模工作台首页（自由建题 + 入门示范案例）
//   #/secondary/open/<问题 id>?step=<n>                  自由实际问题 · 五步学生建模工作台
//   #/secondary/cards                                   中学知识卡目录（初/高中 24 张互动卡）
//   #/secondary/<卡片 id>                               打开一张中学知识卡
//   #/secondary/<卡片 id>?from=open:<问题 id>&step=<n>   从自由建模问题跳来的知识卡（支持原位返回）
//   #/secondary/<卡片 id>?from=case:<案例 id>&step=<n>   从示范案例跳来的知识卡（支持原位返回）
//   #/secondary/cases                                   入门示范案例列表（兼容原路径）
//   #/secondary/cases/<案例 id>?step=<n>                 打开示范案例的第 n 个环节（可带 projection=1）
//   #/secondary/explorer                                小数据探索与模型对照工坊
//   #/secondary/labs                                    课标内数学原理微实验（抽样偏差 / 波动增长 / 随机模拟）
//   #/secondary/labs/<实验 id>                           打开指定原理微实验
//   #/secondary/map                                     知识图谱与学习进度地图
//   #/secondary/portfolio                               我的建模档案与离线便携备份
//   #/secondary/teacher(?mode=teacher)                  外置教案辅助入口（默认学生模式下拦截隔离，不泄露核对算例）
//   #/secondary/compare(?mode=teacher)                  教师课堂讲评辅助入口（默认学生模式下拦截隔离）
import { SECONDARY_CARD_IDS } from './catalog.js'
import { SECONDARY_CASES } from './workbench/cases.js'
import { LAB_IDS } from './labs/labsMath.js'

// 符合初高中课标先备知识门槛的学生微实验清单；
// 排队论（queueing）、网络流（network-flow）、多目标帕累托（pareto）属高阶/大学内容，不再列于中学学生主入口。
export const STUDENT_LAB_IDS = ['simpson', 'wave-growth', 'monte-carlo']

export function parseSecondaryHash(hash = location.hash) {
  const raw = String(hash || '').replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  const parts = path.split('/').filter(Boolean)
  const params = new URLSearchParams(query)
  if (parts[0] !== 'secondary') return { kind: 'other' }
  if (parts.length === 1) return { kind: 'workbench' }

  if (parts[1] === 'cards') {
    return { kind: 'cards', ...(parts.length > 2 ? { unknown: true } : {}) }
  }

  if (parts[1] === 'open') {
    if (parts.length === 2) return { kind: 'workbench' }
    const problemId = parts[2]
    if (parts.length === 3 && /^[A-Za-z0-9_-]{1,64}$/.test(problemId)) {
      const step = Number(params.get('step'))
      return {
        kind: 'open',
        problemId,
        step: Number.isInteger(step) && step >= 1 && step <= 5 ? step - 1 : null,
      }
    }
    return { kind: 'workbench', unknown: true }
  }

  if (parts[1] === 'teacher') {
    const teacherMode = params.get('mode') === 'teacher'
    if (parts.length === 2) return { kind: 'teacher', caseId: null, teacherMode }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      return { kind: 'teacher', caseId, teacherMode }
    }
    return { kind: 'teacher', caseId: null, teacherMode, unknown: true }
  }

  if (parts[1] === 'compare') {
    const teacherMode = params.get('mode') === 'teacher'
    if (parts.length === 2) return { kind: 'compare', caseId: null, teacherMode }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      return { kind: 'compare', caseId, teacherMode }
    }
    return { kind: 'compare', caseId: null, teacherMode, unknown: true }
  }

  if (parts[1] === 'explorer') {
    return { kind: 'explorer', ...(parts.length > 2 ? { unknown: true } : {}) }
  }

  if (parts[1] === 'labs') {
    if (parts.length === 2) return { kind: 'labs', labId: null }
    const labId = parts[2]
    if (parts.length === 3 && LAB_IDS.includes(labId)) {
      return {
        kind: 'labs',
        labId,
        beyondCurriculum: !STUDENT_LAB_IDS.includes(labId),
      }
    }
    return { kind: 'labs', labId: null, unknown: true }
  }

  if (parts[1] === 'map') {
    return { kind: 'map', ...(parts.length > 2 ? { unknown: true } : {}) }
  }

  if (parts[1] === 'portfolio') {
    return { kind: 'portfolio', ...(parts.length > 2 ? { unknown: true } : {}) }
  }

  if (parts[1] === 'cases') {
    if (parts.length === 2) return { kind: 'case-list' }
    const caseId = parts[2]
    if (parts.length === 3 && SECONDARY_CASES.some((item) => item.id === caseId)) {
      const step = Number(params.get('step'))
      const version = params.get('v')
      const projection = params.get('projection') === '1'
      return {
        kind: 'case',
        caseId,
        step: Number.isInteger(step) && step >= 1 && step <= 5 ? step - 1 : null,
        ...(version && /^[A-Za-z0-9._-]{1,32}$/.test(version) ? { version } : {}),
        ...(projection ? { projection: true } : {}),
      }
    }
    return { kind: 'case-list', unknown: true }
  }

  const cardId = parts[1]
  if (parts.length === 2 && SECONDARY_CARD_IDS.includes(cardId)) {
    const from = params.get('from') || ''
    const caseMatch = /^case:([a-z0-9-]+)$/.exec(from)
    const openMatch = /^open:([A-Za-z0-9_-]{1,64})$/.exec(from)
    const fromCase = caseMatch && SECONDARY_CASES.some((item) => item.id === caseMatch[1]) ? caseMatch[1] : null
    const fromOpen = openMatch ? openMatch[1] : null
    const step = Number(params.get('step'))
    return {
      kind: 'card',
      cardId,
      fromCase,
      fromOpen,
      step: Number.isInteger(step) && step >= 1 && step <= 5 ? step - 1 : null,
    }
  }

  return { kind: 'workbench', unknown: true }
}
