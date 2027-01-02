// 中学板块图表的纯数学工具：不依赖 React、DOM 或任何第三方库，可直接在 Node 中单元测试。
// 约定：domain 为 [min, max]（数据坐标），range 为 [start, end]（像素坐标，纵轴通常 start > end）。
// 所有函数对非有限输入（NaN、Infinity、非数字）都安全退化，不会抛错。

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function toFinite(value, fallback = 0) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return isFiniteNumber(number) ? number : fallback
}

// 去掉浮点误差带来的多余小数（如 0.30000000000000004）。
function cleanFloat(value) {
  return Number(value.toPrecision(12))
}

// 把 domain 规范成两个有限数；min > max 时交换；min === max 时向两侧各扩展一半，避免除以 0。
export function normalizeDomain(domain, { expandEqual = 0.5 } = {}) {
  let min = Array.isArray(domain) ? toFinite(domain[0], 0) : 0
  let max = Array.isArray(domain) ? toFinite(domain[1], min) : min
  if (min > max) [min, max] = [max, min]
  if (min === max) {
    const pad = Math.abs(min) > 0 ? Math.abs(min) * expandEqual : expandEqual
    min -= pad
    max += pad
  }
  return [min, max]
}

// 线性比例尺：返回把数据值映射到像素的函数，附带 invert 反算。
// options.clamp 为 true 时，超出 domain 的值会被限制在 domain 内。
export function linearScale(domain, range, options = {}) {
  const [d0, d1] = normalizeDomain(domain)
  const r0 = Array.isArray(range) ? toFinite(range[0], 0) : 0
  const r1 = Array.isArray(range) ? toFinite(range[1], r0) : r0
  const scale = (value) => {
    const v = clampToDomain(value, [d0, d1], options.clamp === true)
    if (!isFiniteNumber(v)) return NaN
    return r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)
  }
  scale.invert = (pixel) => {
    const p = toFinite(pixel, NaN)
    if (!isFiniteNumber(p) || r1 === r0) return NaN
    return d0 + ((p - r0) / (r1 - r0)) * (d1 - d0)
  }
  scale.domain = [d0, d1]
  scale.range = [r0, r1]
  return scale
}

// 把数值限制在 [min, max] 内。enabled 为 false 时原样返回（非有限值返回 NaN）。
export function clampToDomain(value, domain, enabled = true) {
  const v = toFinite(value, NaN)
  if (!isFiniteNumber(v)) return NaN
  if (!enabled) return v
  let min = Array.isArray(domain) ? toFinite(domain[0], -Infinity) : -Infinity
  let max = Array.isArray(domain) ? toFinite(domain[1], Infinity) : Infinity
  if (min > max) [min, max] = [max, min]
  return Math.min(max, Math.max(min, v))
}

// 把 domain 向外扩展到包含给定的所有数值（忽略非有限值）。
export function extendDomain(domain, values = []) {
  let [min, max] = Array.isArray(domain) && domain.length === 2 ? [toFinite(domain[0], Infinity), toFinite(domain[1], -Infinity)] : [Infinity, -Infinity]
  if (min > max && Number.isFinite(min) && Number.isFinite(max)) [min, max] = [max, min]
  for (const value of values) {
    const v = toFinite(value, NaN)
    if (!isFiniteNumber(v)) continue
    if (v < min) min = v
    if (v > max) max = v
  }
  if (min === Infinity) return [0, 1]
  return [min, max]
}

// 取「好看」的刻度步长：1、2、2.5、5 × 10^k。
export function niceStep(rawStep) {
  const step = Math.abs(toFinite(rawStep, 1)) || 1
  const exponent = Math.floor(Math.log10(step))
  const fraction = step / 10 ** exponent
  let nice
  if (fraction <= 1) nice = 1
  else if (fraction <= 2) nice = 2
  else if (fraction <= 2.5) nice = 2.5
  else if (fraction <= 5) nice = 5
  else nice = 10
  return cleanFloat(nice * 10 ** exponent)
}

// 生成覆盖 [min, max] 的好看刻度。返回 { ticks, domain }，domain 为向外取整到刻度的范围。
// min === max 时也能给出以该值为中心的刻度。
export function niceTicks(min, max, count = 5) {
  let lo = toFinite(min, 0)
  let hi = toFinite(max, lo)
  if (lo > hi) [lo, hi] = [hi, lo]
  const target = Math.max(2, Math.floor(toFinite(count, 5)))
  if (lo === hi) {
    const pad = Math.abs(lo) > 0 ? Math.abs(lo) * 0.5 : 1
    lo -= pad
    hi += pad
  }
  const fallbackTicks = () => {
    const ticks = [...new Set([lo, lo / 2 + hi / 2, hi])].filter(Number.isFinite)
    if (ticks.length >= 2) {
      const fallbackStep = Math.abs(hi / (ticks.length - 1) - lo / (ticks.length - 1))
      if (Number.isFinite(fallbackStep) && fallbackStep > 0) {
        return { ticks, domain: [ticks[0], ticks[ticks.length - 1]], step: fallbackStep }
      }
      return { ticks, domain: [ticks[0], ticks[ticks.length - 1]], step: Number.MAX_VALUE }
    }
    return { ticks: [0, 1], domain: [0, 1], step: 1 }
  }
  const span = hi - lo
  if (!Number.isFinite(span)) return fallbackTicks()
  const rawStep = span / (target - 1)
  if (!Number.isFinite(rawStep) || rawStep <= 0) return fallbackTicks()
  const step = niceStep(rawStep)
  if (!Number.isFinite(step) || step <= 0) return fallbackTicks()
  const start = cleanFloat(Math.floor(lo / step + 1e-9) * step)
  const end = cleanFloat(Math.ceil(hi / step - 1e-9) * step)
  const total = Math.round((end - start) / step)
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(total) || total < 0 || total >= 1000) return fallbackTicks()
  const ticks = []
  for (let i = 0; i <= total; i++) {
    const tick = cleanFloat(start + i * step)
    if (!Number.isFinite(tick)) return fallbackTicks()
    ticks.push(tick)
  }
  return { ticks, domain: [start, end], step }
}

// 安全的数字格式：非有限值显示为「—」；去掉多余的 0；-0 显示为 0。
export function formatNumber(value, digits = 2) {
  const v = toFinite(value, NaN)
  if (!isFiniteNumber(v)) return '—'
  const places = Math.max(0, Math.min(10, Math.floor(toFinite(digits, 2))))
  let text = v.toFixed(places)
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '')
  if (text === '-0' || /^-0(\.0*)?$/.test(text)) text = '0'
  return text
}

// 把点列转成 SVG polyline 的 points 字符串「x1,y1 x2,y2」。
// 点可以是 [x, y] 或 { x, y }；含非有限坐标的点会被跳过。
export function polylinePoints(points, digits = 2) {
  if (!Array.isArray(points)) return ''
  const parts = []
  for (const point of points) {
    const x = Array.isArray(point) ? point[0] : point?.x
    const y = Array.isArray(point) ? point[1] : point?.y
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) continue
    parts.push(formatNumber(x, digits) + ',' + formatNumber(y, digits))
  }
  return parts.join(' ')
}

// 折线路径：与 polylinePoints 相同，但遇到断点（null 或非有限坐标）会断开，返回 path 的 d 字符串。
export function polylinePath(points, digits = 2) {
  if (!Array.isArray(points)) return ''
  const commands = []
  let penDown = false
  for (const point of points) {
    const x = Array.isArray(point) ? point[0] : point?.x
    const y = Array.isArray(point) ? point[1] : point?.y
    if (point == null || !isFiniteNumber(x) || !isFiniteNumber(y)) {
      penDown = false
      continue
    }
    commands.push((penDown ? 'L' : 'M') + formatNumber(x, digits) + ' ' + formatNumber(y, digits))
    penDown = true
  }
  return commands.join(' ')
}

function readPoint(point) {
  const x = Array.isArray(point) ? point[0] : point?.x
  const y = Array.isArray(point) ? point[1] : point?.y
  return isFiniteNumber(x) && isFiniteNumber(y) ? { x, y } : null
}

// 两条线段（各由两个端点给出）所在直线的交点。
// 返回：
//   { kind: 'point', x, y, withinSegments }  唯一交点；withinSegments 表示交点是否同时落在两条线段上
//   { kind: 'parallel' }                    平行且不重合
//   { kind: 'coincident' }                  共线重合
//   { kind: 'invalid' }                     输入无效或线段退化为一个点
export function segmentIntersection(a1, a2, b1, b2, epsilon = 1e-9) {
  const p1 = readPoint(a1), p2 = readPoint(a2), p3 = readPoint(b1), p4 = readPoint(b2)
  if (!p1 || !p2 || !p3 || !p4) return { kind: 'invalid' }
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y
  const d2x = p4.x - p3.x, d2y = p4.y - p3.y
  const len1 = Math.hypot(d1x, d1y), len2 = Math.hypot(d2x, d2y)
  if (len1 <= epsilon || len2 <= epsilon) return { kind: 'invalid' }
  const denom = d1x * d2y - d1y * d2x
  // 用方向向量长度归一化，判断是否平行与坐标尺度无关
  if (Math.abs(denom) <= epsilon * len1 * len2) {
    const cross = (p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x
    return Math.abs(cross) <= epsilon * len1 * Math.max(1, Math.hypot(p3.x - p1.x, p3.y - p1.y))
      ? { kind: 'coincident' }
      : { kind: 'parallel' }
  }
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom
  const within = (s) => s >= -epsilon && s <= 1 + epsilon
  return {
    kind: 'point',
    x: cleanFloat(p1.x + t * d1x),
    y: cleanFloat(p1.y + t * d1y),
    withinSegments: within(t) && within(u),
  }
}

// 两条直线 y = k·x + b 的交点。返回格式同上（withinSegments 恒为 true，因为直线没有端点）。
export function lineIntersection(lineA, lineB, epsilon = 1e-9) {
  const ka = toFinite(lineA?.slope, NaN), ba = toFinite(lineA?.intercept, NaN)
  const kb = toFinite(lineB?.slope, NaN), bb = toFinite(lineB?.intercept, NaN)
  if (![ka, ba, kb, bb].every(isFiniteNumber)) return { kind: 'invalid' }
  if (Math.abs(ka - kb) <= epsilon * Math.max(1, Math.abs(ka), Math.abs(kb))) {
    return Math.abs(ba - bb) <= epsilon * Math.max(1, Math.abs(ba), Math.abs(bb)) ? { kind: 'coincident' } : { kind: 'parallel' }
  }
  const x = (bb - ba) / (ka - kb)
  return { kind: 'point', x: cleanFloat(x), y: cleanFloat(ka * x + ba), withinSegments: true }
}

// 在一条折线（按 x 递增的点列）上找与另一条折线的所有线段交点。只返回落在线段内的交点，去掉重复点。
export function polylineIntersections(pointsA, pointsB) {
  const found = []
  const a = Array.isArray(pointsA) ? pointsA.map(readPoint) : []
  const b = Array.isArray(pointsB) ? pointsB.map(readPoint) : []
  for (let i = 0; i < a.length - 1; i++) {
    if (!a[i] || !a[i + 1]) continue
    for (let j = 0; j < b.length - 1; j++) {
      if (!b[j] || !b[j + 1]) continue
      const hit = segmentIntersection(a[i], a[i + 1], b[j], b[j + 1])
      if (hit.kind !== 'point' || !hit.withinSegments) continue
      if (found.some((item) => Math.abs(item.x - hit.x) < 1e-9 && Math.abs(item.y - hit.y) < 1e-9)) continue
      found.push({ x: hit.x, y: hit.y })
    }
  }
  return found
}
