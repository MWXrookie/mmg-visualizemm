// 全局「快速打开」(Ctrl+K) 中的中学学生内容索引。
// 严格遵循学生主体定位：仅索引面向学生的入口、课标内微实验、24 张中学知识卡、6 个示范案例与学生自建自由问题；
// 不向学生检索列表暴露外置教师教案台、讲评对比台或超初高中课标门槛的高阶实验。
import { SECONDARY_CARDS, levelLabel } from '../secondary/catalog.js'
import { SECONDARY_CASES } from '../secondary/workbench/cases.js'
import { LAB_DEFINITIONS } from '../secondary/labs/labsMath.js'
import { STUDENT_LAB_IDS } from '../secondary/routes.js'
import { loadOpenProblems } from '../secondary/open-workbench/openWorkbenchData.js'

export const SECONDARY_SURFACES = [
  { id: 'secondary', label: '中学生建模工作台', keywords: '中学 学生 建模 工作台 自由建题 五步 示范案例' },
  { id: 'secondary/cards', label: '中学知识卡片目录', keywords: '中学 知识卡 目录 卡片 初中 高中 24张' },
  { id: 'secondary/cases', label: '入门示范案例', keywords: '中学 课堂 示范 案例 工作台 建模 五步' },
  { id: 'secondary/explorer', label: '小数据探索工坊', keywords: '中学 小数据 探索 工坊 数据 拟合 残差' },
  { id: 'secondary/labs', label: '课标原理微实验', keywords: '中学 原理 实验 微实验 实验室 labs' },
  { id: 'secondary/map', label: '知识图谱与学习进度', keywords: '中学 知识图谱 图谱 学习进度 进度 地图' },
  { id: 'secondary/portfolio', label: '我的建模档案与备份', keywords: '中学 学习档案 档案 便携备份 备份 导出 导入 学期' },
]

const CASE_ALIASES = {
  'senior-cooling': '牛顿冷却 牛顿冷却定律 冷却曲线 保温杯 水温',
  'senior-growth': '阅读量 增长预测 指数增长',
  'senior-tide': '潮汐 潮高 赶海',
  'junior-commute': '通勤 候车 上学路线',
  'junior-water': '阶梯水价 水费 节水',
  'junior-purchase': '秋游 采购 报价',
}

const LAB_ALIASES = {
  simpson: '辛普森 辛普森悖论 抽样 偏差 加权 反转 分组',
  'wave-growth': '双波 相位 叠加 干涉 增长 周期 曲线 容量受限 Logistic 逻辑斯蒂',
  'monte-carlo': '蒙特卡洛 随机模拟 频率 概率 圆周率 pi 面积 误差',
}

const text = (value) => (Array.isArray(value) ? value.map(text).join(' ') : value == null ? '' : typeof value === 'object' ? Object.values(value).map(text).join(' ') : String(value))

export function buildSecondaryQuickOpenItems() {
  const studentLabs = LAB_DEFINITIONS.filter((lab) => STUDENT_LAB_IDS.includes(lab.id))
  const openProblems = loadOpenProblems()
  return [
    ...SECONDARY_SURFACES.map((surface) => ({
      type: '中学功能',
      label: surface.label,
      id: surface.id,
      keywords: surface.keywords + ' 中学学习',
    })),
    ...openProblems.map((prob) => ({
      type: '我的自由建模 · ' + (prob.level === 'junior' ? '初中' : '高中'),
      label: prob.title || '未命名建模问题',
      id: 'secondary/open/' + prob.id,
      keywords: [prob.scenario, prob.xName, prob.yName, prob.assumptions].filter(Boolean).join(' ') + ' 中学 自由建模 工作台',
    })),
    ...studentLabs.map((lab) => ({
      type: '中学课标微实验',
      label: lab.title,
      id: 'secondary/labs/' + lab.id,
      keywords: [lab.eyebrow, lab.summary, ...(lab.relatedCards || []).map((card) => card.title), LAB_ALIASES[lab.id] || ''].filter(Boolean).join(' ') + ' 中学 原理微实验',
    })),
    ...SECONDARY_CARDS.map((card) => ({
      type: '中学知识卡 · ' + levelLabel(card.level),
      label: card.title,
      id: 'secondary/' + card.id,
      keywords: [levelLabel(card.level), card.topic, card.definition, text(card.applications)].filter(Boolean).join(' ') + ' 中学知识卡',
    })),
    ...SECONDARY_CASES.map((item) => ({
      type: '中学示范案例 · ' + levelLabel(item.level),
      label: item.title,
      id: 'secondary/cases/' + item.id,
      keywords: [levelLabel(item.level), item.summary, item.scenario, text(item.facts)].filter(Boolean).join(' ') + ' 中学示范案例 ' + (CASE_ALIASES[item.id] || ''),
    })),
  ]
}

function isSecondaryQuickOpenItem(item) {
  const id = String(item?.id || '')
  const type = String(item?.type || '')
  return id === 'secondary' || id.startsWith('secondary/') || type.startsWith('中学') || type.startsWith('我的自由建模')
}

export function filterQuickOpenItems(items, term, options = {}) {
  const value = String(term || '').trim().toLowerCase()
  const preferSecondary = Boolean(options?.preferSecondary)
  if (!value) {
    if (!preferSecondary) return items.slice()
    return items
      .map((item, order) => ({ item, sec: isSecondaryQuickOpenItem(item) ? 0 : 1, order }))
      .sort((a, b) => a.sec - b.sec || a.order - b.order)
      .map((entry) => entry.item)
  }
  const scored = []
  items.forEach((item, order) => {
    const label = String(item.label || '').toLowerCase()
    const haystack = (label + ' ' + (item.keywords || '')).toLowerCase()
    if (!haystack.includes(value)) return
    const score = label === value ? 0 : label.includes(value) ? 1 : 2
    const sec = isSecondaryQuickOpenItem(item) ? 0 : 1
    scored.push({ item, score, sec, order })
  })
  scored.sort((a, b) => {
    if (preferSecondary) {
      const aExact = a.score === 0 ? 0 : 1
      const bExact = b.score === 0 ? 0 : 1
      if (aExact !== bExact) return aExact - bExact
      if (a.sec !== b.sec) return a.sec - b.sec
    }
    return a.score - b.score || a.order - b.order
  })
  return scored.map((entry) => entry.item)
}
