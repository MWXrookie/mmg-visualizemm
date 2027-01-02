// 中学知识卡 v5 新增 4 张互动卡的纯数据与计算，可供单元测试检查。
// 比例缩放与地图尺、抽样方式与样本偏差、双目标权衡与可行域、相位平移与叠加波动。

const round = (value, digits = 2) => {
  const factor = 10 ** digits
  const result = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(result, -0) ? 0 : result
}
export const formatNumber = (value, digits = 2) => String(round(value, digits))

// ---------- 比例缩放与地图尺 ----------
// 教室长 8 米、宽 6 米。缩放后各边长乘以 k。
export const RATIO_ROOM = { length: 8, width: 6 }
export function scaledRoom(k, room = RATIO_ROOM) {
  const length = room.length * k
  const width = room.width * k
  return {
    k,
    length,
    width,
    area: length * width,
    baseArea: room.length * room.width,
    lengthFactor: k,
    areaFactor: k * k,
  }
}

// ---------- 抽样方式与样本偏差 ----------
// 6 排 × 10 列，1 表示步行上学。第 1 排是前排；左侧列对应较早到校的时段。
export const SAMPLE_ROWS = 6
export const SAMPLE_COLS = 10
export const SAMPLE_GRID = [
  '1111111100',
  '1111111000',
  '1111000000',
  '1110000000',
  '1000000000',
  '1000000000',
].map((row) => [...row].map(Number))

export const SAMPLE_MODES = [
  { id: 'front', label: '只问前排', note: '从前排开始，按座位顺序依次抽取，抽满一排再抽下一排。' },
  { id: 'period', label: '按时段抽样', note: '按到校时段从早到晚抽取。较早到校的学生坐在左侧各列。' },
  { id: 'spread', label: '分散抽样', note: '按固定间隔在全班座位中依次抽取，使样本分散在各排各列。' },
]

const cellIndex = (row, col) => row * SAMPLE_COLS + col

function frontOrder() {
  const order = []
  for (let row = 0; row < SAMPLE_ROWS; row++) for (let col = 0; col < SAMPLE_COLS; col++) order.push(cellIndex(row, col))
  return order
}

function periodOrder() {
  const order = []
  for (let col = 0; col < SAMPLE_COLS; col++) for (let row = 0; row < SAMPLE_ROWS; row++) order.push(cellIndex(row, col))
  return order
}

function spreadOrder() {
  // 步长 7 与 60 互质，依次走遍全部座位，且相邻两次抽取落在不同位置。
  const order = []
  for (let i = 0; i < SAMPLE_ROWS * SAMPLE_COLS; i++) order.push((i * 7) % (SAMPLE_ROWS * SAMPLE_COLS))
  return order
}

const ORDERS = { front: frontOrder(), period: periodOrder(), spread: spreadOrder() }

export function populationWalkers(grid = SAMPLE_GRID) {
  return grid.flat().reduce((sum, value) => sum + value, 0)
}

export function sampleSelection(mode, size) {
  if (mode === 'spread') return spreadSelection(size)
  const order = ORDERS[mode] || ORDERS.front
  const count = Math.max(0, Math.min(size, order.length))
  return order.slice(0, count)
}

export function sampleReading(mode, size, grid = SAMPLE_GRID) {
  const picked = sampleSelection(mode, size)
  const walkers = picked.reduce((sum, index) => sum + grid[Math.floor(index / SAMPLE_COLS)][index % SAMPLE_COLS], 0)
  const population = populationWalkers(grid)
  const total = SAMPLE_ROWS * SAMPLE_COLS
  const sampleShare = picked.length ? walkers / picked.length : 0
  const populationShare = population / total
  return {
    picked,
    size: picked.length,
    walkers,
    sampleShare,
    population,
    total,
    populationShare,
    differencePoints: (sampleShare - populationShare) * 100,
  }
}

// ---------- 双目标权衡与可行域 ----------
// x：海报数量；y：手册数量。
// 时间：2x + y ≤ 12；材料：x + 2y ≤ 12；x ≥ 0，y ≥ 0。
export const TRADEOFF = {
  time: { poster: 2, booklet: 1, limit: 12 },
  material: { poster: 1, booklet: 2, limit: 12 },
}

export function constraintUse(x, y, rule = TRADEOFF) {
  const time = rule.time.poster * x + rule.time.booklet * y
  const material = rule.material.poster * x + rule.material.booklet * y
  return {
    time,
    material,
    timeOk: time <= rule.time.limit + 1e-9,
    materialOk: material <= rule.material.limit + 1e-9,
    feasible: x >= -1e-9 && y >= -1e-9 && time <= rule.time.limit + 1e-9 && material <= rule.material.limit + 1e-9,
  }
}

// 可行域顶点，按逆时针排列。交点 (4, 4) 同时用满时间和材料。
export const FEASIBLE_VERTICES = [
  { x: 0, y: 0, name: '原点' },
  { x: 6, y: 0, name: '只做海报' },
  { x: 4, y: 4, name: '交点' },
  { x: 0, y: 6, name: '只做手册' },
]

// 目标值 = 海报数量 + w × 手册数量。目标线：x + w·y = 常数，斜率为 −1/w。
export function objectiveValue(x, y, w) {
  return x + w * y
}

export function bestVertices(w) {
  const candidates = FEASIBLE_VERTICES.filter((vertex) => vertex.x > 0 || vertex.y > 0)
  const scored = candidates.map((vertex) => ({ ...vertex, value: objectiveValue(vertex.x, vertex.y, w) }))
  const best = Math.max(...scored.map((vertex) => vertex.value))
  return scored.filter((vertex) => Math.abs(vertex.value - best) < 1e-9)
}

// 参照点：内部可行点与不可行点，用来对照边界。
export const TRADEOFF_MARKS = [
  { id: 'inside', x: 2, y: 2, label: '内部点' },
  { id: 'outside', x: 5, y: 5, label: '外部点' },
]

// ---------- 相位平移与叠加波动 ----------
export const REFERENCE_WAVE = { amplitude: 1, period: 12, phase: 0 }

export function waveValue(t, amplitude, period, phase) {
  return amplitude * Math.sin((2 * Math.PI * (t - phase)) / period)
}

// 不早于 0 的第一个波峰时刻：sin 在 1/4 周期处达到最大值。
export function firstPeakTime(period, phase) {
  let peak = phase + period / 4
  while (peak < -1e-9) peak += period
  while (peak - period >= -1e-9) peak -= period
  return round(peak, 6)
}

export function waveReading({ amplitude, period, phase }) {
  const referencePeak = firstPeakTime(REFERENCE_WAVE.period, REFERENCE_WAVE.phase)
  const peak = firstPeakTime(period, phase)
  return {
    amplitude,
    period,
    phase,
    referencePeak,
    peak,
    shift: round(peak - referencePeak, 6),
    samePeriod: Math.abs(period - REFERENCE_WAVE.period) < 1e-9,
  }
}

// 分散抽样按样本量 n 取等间隔位置：第 i 个样本位于 floor(i × 60 / n)，样本量变化时样本仍分散在全班。
export function spreadSelection(size) {
  const total = SAMPLE_ROWS * SAMPLE_COLS
  const count = Math.max(0, Math.min(size, total))
  return Array.from({ length: count }, (_, i) => Math.floor((i * total) / count))
}
