// 正常范围内保留原有刻度；异常数据扩展坐标轴时增大刻度间隔，避免生成过多图形元素。
export const MAX_AXIS_TICKS = 50

export function axisTicks(start, end, step) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step <= 0 || end < start) return []
  const limit = end + 1e-9
  const count = (limit - start) / step + 1
  if (!Number.isFinite(count)) {
    return Array.from({ length: 6 }, (_, i) => i === 0 ? start : i === 5 ? end : start * (1 - i / 5) + end * (i / 5))
      .filter((v, i, arr) => Number.isFinite(v) && (i === 0 || v > arr[i - 1]))
  }
  let ticks = []
  if (count <= MAX_AXIS_TICKS + 1) {
    for (let v = start; v <= limit; v += step) {
      if (ticks.length >= MAX_AXIS_TICKS + 1) break
      ticks.push(v)
    }
    if (ticks.length <= MAX_AXIS_TICKS) return ticks
  }
  const raw = (end - start) / 10
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw / step))) * step
  let expanded = magnitude
  for (const factor of [1, 2, 5, 10, 20]) {
    expanded = magnitude * factor
    if (expanded >= raw) break
  }
  if (!Number.isFinite(expanded) || expanded <= 0) expanded = raw
  ticks = []
  for (let i = 0; i < MAX_AXIS_TICKS; i += 1) {
    const v = start + i * expanded
    if (!Number.isFinite(v) || v > limit) break
    if (ticks.length && v <= ticks[ticks.length - 1]) break
    ticks.push(v)
  }
  return ticks
}
