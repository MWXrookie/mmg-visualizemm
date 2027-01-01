/**
 * 大学建模实验室 · URL 状态双向序列化与可复现分享链接
 * （借鉴 TensorFlow Playground state.ts 与 PhET Query Parameters 工程实践）
 *
 * 特性：
 * - 仅序列化与默认值不同且属于基本类型/小型矩阵的白名单参数，跳过 snapshots 等瞬态记录；
 * - 严格类型校验 + 拒绝原型链污染键（__proto__ / constructor / prototype）+ NaN/Infinity 过滤；
 * - 畸形或损坏的 URL 参数安全降级回默认值，绝不崩溃。
 */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const TRANSIENT_KEYS = new Set(['snapshots', 'compareId', 'compareSnapshotId', 'lastSavedAt'])

function toBase64Url(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64url) {
  if (typeof b64url !== 'string' || !b64url || b64url.length > 4096) return null
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4)
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8')
  }
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

function isSerializableParam(val) {
  if (typeof val === 'number') return Number.isFinite(val)
  if (typeof val === 'boolean') return true
  if (typeof val === 'string') return val.length <= 80
  if (Array.isArray(val) && val.length <= 16) {
    return val.every((item) => {
      if (typeof item === 'number') return Number.isFinite(item)
      if (typeof item === 'string') return item.length <= 24
      if (Array.isArray(item) && item.length <= 6) {
        return item.every((cell) => typeof cell === 'number' && Number.isFinite(cell))
      }
      return false
    })
  }
  return false
}

function sameValue(a, b) {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return JSON.stringify(a) === JSON.stringify(b)
  }
  return false
}

function matchesDefaultShape(candidate, defVal) {
  if (typeof defVal === 'number') return typeof candidate === 'number' && Number.isFinite(candidate)
  if (typeof defVal === 'boolean') return typeof candidate === 'boolean'
  if (typeof defVal === 'string') return typeof candidate === 'string' && candidate.length <= 80
  if (Array.isArray(defVal)) {
    if (!Array.isArray(candidate) || candidate.length === 0 || candidate.length > 16) return false
    if (Array.isArray(defVal[0])) {
      // 矩阵（如 3x3 马尔可夫转移矩阵）：校验维度与有限数值
      if (candidate.length !== defVal.length) return false
      return candidate.every(
        (row, r) => Array.isArray(row) && row.length === defVal[r].length && row.every((c) => typeof c === 'number' && Number.isFinite(c)),
      )
    }
    const itemType = typeof defVal[0]
    if (itemType === 'number') return candidate.every((c) => typeof c === 'number' && Number.isFinite(c))
    if (itemType === 'string') return candidate.every((c) => typeof c === 'string' && c.length <= 24)
  }
  return false
}

export function encodeLabShareState(state, baseDefaults) {
  if (!state || typeof state !== 'object' || !baseDefaults || typeof baseDefaults !== 'object') return ''
  const diff = {}
  let count = 0
  for (const key of Object.keys(baseDefaults)) {
    if (FORBIDDEN_KEYS.has(key) || TRANSIENT_KEYS.has(key)) continue
    const defVal = baseDefaults[key]
    const curVal = state[key]
    if (!isSerializableParam(defVal) || !isSerializableParam(curVal)) continue
    if (!sameValue(curVal, defVal)) {
      diff[key] = curVal
      count++
    }
  }
  if (count === 0) return ''
  try {
    return toBase64Url(JSON.stringify(diff))
  } catch {
    return ''
  }
}

export function decodeLabShareState(encoded, baseDefaults) {
  if (!encoded || !baseDefaults || typeof baseDefaults !== 'object') return null
  try {
    const raw = fromBase64Url(encoded)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const sanitized = {}
    let validCount = 0
    for (const [key, val] of Object.entries(parsed)) {
      if (FORBIDDEN_KEYS.has(key) || TRANSIENT_KEYS.has(key)) continue
      if (!Object.prototype.hasOwnProperty.call(baseDefaults, key)) continue
      if (!matchesDefaultShape(val, baseDefaults[key])) continue
      sanitized[key] = val
      validCount++
    }
    return validCount > 0 ? sanitized : null
  } catch {
    return null
  }
}

export function readLabStateFromHash(labId, baseDefaults, hash) {
  const targetHash = typeof hash === 'string'
    ? hash
    : (typeof window !== 'undefined' ? window.location.hash : '')
  if (!targetHash || !labId) return null
  const qIdx = targetHash.indexOf('?')
  if (qIdx === -1) return null
  const params = new URLSearchParams(targetHash.slice(qIdx + 1))
  const urlCardId = params.get('cardId') || params.get('card')
  if (urlCardId && urlCardId !== labId) return null
  const encoded = params.get('lp')
  if (!encoded) return null
  return decodeLabShareState(encoded, baseDefaults)
}

export function buildLabShareUrl(labId, state, baseDefaults, href) {
  const baseHref = typeof href === 'string'
    ? href
    : (typeof window !== 'undefined' ? window.location.href : 'http://127.0.0.1:3088/')
  const prefix = baseHref.split('#')[0]
  const encoded = encodeLabShareState(state, baseDefaults)
  const query = encoded
    ? `cardId=${encodeURIComponent(labId)}&lp=${encodeURIComponent(encoded)}`
    : `cardId=${encodeURIComponent(labId)}`
  return `${prefix}#/university/experiments?${query}`
}
