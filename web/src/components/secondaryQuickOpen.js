// 全局「快速打开」(Ctrl+K) 中的中学内容索引。
// 直接从中学板块的源目录（catalog.js / cases.js）动态生成，新增卡片或案例时无需手工维护。
import { SECONDARY_CARDS, levelLabel } from '../secondary/catalog.js'
import { SECONDARY_CASES } from '../secondary/workbench/cases.js'
import { LAB_DEFINITIONS } from '../secondary/labs/labsMath.js'

export const SECONDARY_SURFACES = [
  { id: 'secondary', label: '中学知识卡目录', keywords: '中学 知识卡 目录 卡片 初中 高中' },
  { id: 'secondary/cases', label: '课堂案例工作台', keywords: '中学 课堂 案例 工作台 建模 五步 环节' },
  { id: 'secondary/teacher', label: '教师备课与教案台', keywords: '中学 教师 备课 教案 45 分钟 讲台' },
  { id: 'secondary/explorer', label: '小数据探索工坊', keywords: '中学 小数据 探索 工坊 数据 拟合 残差' },
  { id: 'secondary/labs', label: '原理微实验室', keywords: '中学 原理 实验 微实验 交互 实验室 labs 帕累托 辛普森 波动 增长' },
  { id: 'secondary/map', label: '知识图谱与学习进度', keywords: '中学 知识图谱 图谱 学习进度 进度 地图' },
  { id: 'secondary/compare', label: '课堂多组对比台', keywords: '中学 课堂 多组 对比 对比台 同屏 小组 讲评' },
  { id: 'secondary/portfolio', label: '学习档案与备份', keywords: '中学 学习档案 档案 便携备份 备份 导出 导入 学期' },
]

// 常用别称：标题或正文里没有连续出现、但师生习惯这样称呼的说法。
const CASE_ALIASES = {
  'senior-cooling': '牛顿冷却 牛顿冷却定律 冷却曲线 保温杯 水温',
  'senior-growth': '阅读量 增长预测 指数增长',
  'senior-tide': '潮汐 潮高 赶海',
  'junior-commute': '通勤 候车 上学路线',
  'junior-water': '阶梯水价 水费 节水',
  'junior-purchase': '秋游 采购 报价',
}

// 微实验的常用别称与关联概念，便于师生用日常说法检索。
const LAB_ALIASES = {
  pareto: '帕累托 帕累托前沿 多目标 权衡 支配 可行域 优化',
  simpson: '辛普森 辛普森悖论 抽样 偏差 加权 反转 分组',
  'wave-growth': '双波 相位 叠加 干涉 拍频 容量受限 Logistic 逻辑斯蒂 分叉 周期',
  'monte-carlo': '蒙特卡洛 随机模拟 大数 大数收敛 圆周率 pi 池塘 面积 误差漏斗',
  queueing: '食堂 排队 队列 窗口 利用率 拐点 曲棍球棒 Erlang M/M/c 等待时间',
  'network-flow': '校园 应急 路径 最短路 Dijkstra 网络 瓶颈 封路 拥堵 图论',
}

const text = (value) => (Array.isArray(value) ? value.map(text).join(' ') : value == null ? '' : typeof value === 'object' ? Object.values(value).map(text).join(' ') : String(value))

export function buildSecondaryQuickOpenItems() {
  return [
    ...SECONDARY_SURFACES.map((surface) => ({
      type: '中学功能',
      label: surface.label,
      id: surface.id,
      keywords: surface.keywords + ' 中学学习',
    })),
    ...LAB_DEFINITIONS.map((lab) => ({
      type: '中学原理微实验',
      label: lab.title,
      id: 'secondary/labs/' + lab.id,
      keywords: [lab.eyebrow, lab.summary, ...(lab.relatedCards || []).map((card) => card.title), LAB_ALIASES[lab.id] || ''].filter(Boolean).join(' ') + ' 中学 原理微实验室 原理实验 微实验',
    })),
    ...SECONDARY_CARDS.map((card) => ({
      type: '中学知识卡 · ' + levelLabel(card.level),
      label: card.title,
      id: 'secondary/' + card.id,
      keywords: [levelLabel(card.level), card.topic, card.definition, text(card.applications)].filter(Boolean).join(' ') + ' 中学知识卡',
    })),
    ...SECONDARY_CASES.map((item) => ({
      type: '中学课堂案例 · ' + levelLabel(item.level),
      label: item.title,
      id: 'secondary/cases/' + item.id,
      keywords: [levelLabel(item.level), item.summary, item.scenario, text(item.facts)].filter(Boolean).join(' ') + ' 中学课堂案例 ' + (CASE_ALIASES[item.id] || ''),
    })),
  ]
}

// 匹配优先级：标题完全相同 > 标题包含 > 仅关键词包含；同级保持原有顺序。
function isSecondaryQuickOpenItem(item) {
  const id = String(item?.id || '')
  const type = String(item?.type || '')
  return id === 'secondary' || id.startsWith('secondary/') || type.startsWith('中学')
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
