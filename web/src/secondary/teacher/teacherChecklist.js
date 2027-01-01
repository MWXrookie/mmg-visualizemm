// 课前准备检查清单的轻量持久化与校验（不含教案正文或核对算例，供学习档案便携备份与教师台共用）。
import { SECONDARY_CASES } from '../workbench/cases.js'

export const TEACHER_CHECKLIST_STORAGE_KEY = 'mmg_secondary_teacher_checks_v1'

export const TEACHER_CHECKLIST_ITEMS = [
  {
    id: 'offline-ready',
    title: '确认本机离线可用',
    detail: '断网或无外部模型时，打开案例页并拖动参数，确认图表、数据表和静态提示均正常显示。',
    action: 'open-case',
  },
  {
    id: 'projection-tested',
    title: '预演课堂投屏模式',
    detail: '用投屏模式打开当前案例，检查教室后排字号、图表坐标轴与数据表是否清晰，熟悉 Esc 退出方式。',
    action: 'open-projection',
  },
  {
    id: 'worksheet-printed',
    title: '印制 A4 纸质课堂任务单',
    detail: '在学生案例页点击「打印任务单（A4）」，检查五步留白、原始数据表与分页是否整齐，备齐分组纸质稿。',
    action: 'open-case',
  },
  {
    id: 'task-link-ready',
    title: '复制并核对学生任务直达链接',
    detail: '复制带版本号的任务链接分发给学生端，确认打开后直接进入第 1 步且不会清空学生既有草稿。',
    action: 'copy-link',
  },
  {
    id: 'scaffold-mode-decided',
    title: '确定静态提示或可选 AI 追问模式',
    detail: '课前明确本节课使用「只用静态提示」还是「可选 AI 追问」；若启用 AI，提前确认模型可用及回退说明。',
    action: 'open-case',
  },
]

function normalizeChecks(raw) {
  if (!raw || typeof raw !== 'object') return {}
  const validCases = new Set(SECONDARY_CASES.map((c) => c.id))
  const validItems = new Set(TEACHER_CHECKLIST_ITEMS.map((item) => item.id))
  const out = {}
  for (const [caseId, value] of Object.entries(raw)) {
    if (!validCases.has(caseId) || !value || typeof value !== 'object') continue
    const clean = {}
    for (const [itemId, checked] of Object.entries(value)) {
      if (validItems.has(itemId) && checked === true) clean[itemId] = true
    }
    if (Object.keys(clean).length > 0) out[caseId] = clean
  }
  return out
}

export function loadTeacherChecks(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TEACHER_CHECKLIST_STORAGE_KEY)
    if (!raw) return {}
    return normalizeChecks(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function saveTeacherChecks(checks, storage = globalThis.localStorage) {
  const clean = normalizeChecks(checks)
  try {
    storage?.setItem(TEACHER_CHECKLIST_STORAGE_KEY, JSON.stringify(clean))
    return true
  } catch {
    return false
  }
}

export function countCaseChecks(checks, caseId) {
  const map = checks?.[caseId] || {}
  const done = TEACHER_CHECKLIST_ITEMS.filter((item) => map[item.id] === true).length
  return { done, total: TEACHER_CHECKLIST_ITEMS.length }
}
