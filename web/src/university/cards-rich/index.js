/**
 * 大学知识卡片富内容注册表（遵循《MMG 知识卡片板块全局设计总纲》§5「统一底座 + 内容自由」）。
 *
 * 合并注册全部 75 张非 Codex 现役大学知识卡（76 张大学目录除 simulated-annealing 外 100% 覆盖）。
 * 注册顺序确保 batch2-cards.js 覆盖与 batch3-cards.js 重叠的 13 个高频 ID。
 */
import { RICH_CARDS_STATS } from './stats-cards.js'
import { RICH_CARDS_ML_TS } from './ml-ts-cards.js'
import { RICH_CARDS_OPT_SIM } from './opt-sim-cards.js'
import { RICH_CARDS_BATCH3 } from './batch3-cards.js'
import { BATCH2_RICH_CARDS } from './batch2-cards.js'

export const RICH_CARD_SCHEMA_FIELDS = [
  'origin',
  'formula',
  'symbols',
  'boundaries',
  'coreCase',
  'pitfalls',
]

export const RICH_CARD_BY_ID = Object.create(null)
export const RICH_CARDS = RICH_CARD_BY_ID

export function getRichCard(id) {
  if (!id || typeof id !== 'string') return null
  return Object.prototype.hasOwnProperty.call(RICH_CARD_BY_ID, id) ? RICH_CARD_BY_ID[id] : null
}

export function registerRichCards(entries) {
  if (!entries) return
  if (Array.isArray(entries)) {
    for (const item of entries) {
      if (item && typeof item.id === 'string' && item.id !== 'simulated-annealing') {
        RICH_CARD_BY_ID[item.id] = item
      }
    }
    return
  }
  for (const [id, entry] of Object.entries(entries)) {
    if (id !== 'simulated-annealing' && entry && typeof entry === 'object') {
      RICH_CARD_BY_ID[id] = entry
    }
  }
}

registerRichCards(RICH_CARDS_STATS)
registerRichCards(RICH_CARDS_ML_TS)
registerRichCards(RICH_CARDS_OPT_SIM)
registerRichCards(RICH_CARDS_BATCH3)
registerRichCards(BATCH2_RICH_CARDS)
delete RICH_CARD_BY_ID['simulated-annealing']

// 统一同步 13 个新建深度建模实验室对应的 hasLab 元数据，防止卡片元数据与实验室注册表脱节
const DEEP_LAB_CARD_IDS = [
  'bayesian', 'ridge', 'markov-chain',
  'kmeans', 'dynamic-programming', 'shortest-path',
  'monte-carlo', 'queuing-theory', 'pca',
  'integer-programming', 'differential-equation', 'discrete-events', 'decision-tree',
]
for (const id of DEEP_LAB_CARD_IDS) {
  if (RICH_CARD_BY_ID[id] && !RICH_CARD_BY_ID[id].hasLab) {
    RICH_CARD_BY_ID[id] = { ...RICH_CARD_BY_ID[id], hasLab: true }
  }
}
