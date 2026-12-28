// 中学板块的本机状态：收藏与「上次看到」。
// 浏览器禁用存储、隐私模式或写入失败时，所有函数都安全退化：读取返回空值，写入返回 false，不抛错。

export const SECONDARY_FAVORITES_KEY = 'mmg_secondary_favs_v1'
export const SECONDARY_LAST_VIEWED_KEY = 'mmg_secondary_last_viewed_v1'

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function readRaw(key, storage) {
  try {
    return resolveStorage(storage)?.getItem(key) ?? null
  } catch {
    return null
  }
}

function writeRaw(key, value, storage) {
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    store.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function loadSecondaryFavorites(storage) {
  try {
    const value = JSON.parse(readRaw(SECONDARY_FAVORITES_KEY, storage))
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function saveSecondaryFavorites(list, storage) {
  return writeRaw(SECONDARY_FAVORITES_KEY, JSON.stringify(list), storage)
}

// 只返回格式合法的卡片 id；是否存在由调用方对照目录判断。
export function loadLastViewed(storage) {
  const value = readRaw(SECONDARY_LAST_VIEWED_KEY, storage)
  return typeof value === 'string' && /^[a-z0-9-]+$/.test(value) ? value : null
}

export function saveLastViewed(id, storage) {
  if (typeof id !== 'string' || !id) return false
  return writeRaw(SECONDARY_LAST_VIEWED_KEY, id, storage)
}
