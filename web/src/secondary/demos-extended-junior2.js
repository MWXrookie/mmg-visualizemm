// 中学扩展初中卡（batch 2）专属交互图的纯数据与确定性计算模块。
// 零 DOM 依赖，供 demos-extended-junior2.jsx 与单元测试直接复用。

const round = (value, digits = 2) => {
  const factor = 10 ** digits
  const result = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(result, -0) ? 0 : result
}

const clampNum = (value, min, max) => Math.max(min, Math.min(max, value))

export const formatJunior2Number = (value, digits = 2) => String(round(value, digits))

// ---------- 1. range-and-spread（八年级：极差与数据波动） ----------
export const SHOOTING_A = [8, 8, 8, 9, 7]
export const SHOOTING_B = [5, 10, 6, 9, 10]
export const SHOOTING_C_DEFAULT_X5 = 4
export const SHOOTING_C_MIN_X5 = 3
export const SHOOTING_C_MAX_X5 = 10

export function shootingC(x5 = SHOOTING_C_DEFAULT_X5) {
  const raw = Number(x5)
  const val = clampNum(Math.round(Number.isFinite(raw) ? raw : SHOOTING_C_DEFAULT_X5), SHOOTING_C_MIN_X5, SHOOTING_C_MAX_X5)
  return [9, 9, 9, 9, val]
}

export function rangeStats(arr = []) {
  const values = Array.isArray(arr) ? arr.map((item) => Number(item)) : []
  if (values.length === 0) {
    return {
      values: [],
      n: 0,
      sum: 0,
      mean: 0,
      min: 0,
      max: 0,
      range: 0,
      meanAbsDev: 0,
      modeValue: null,
      modeCount: 0,
    }
  }
  const n = values.length
  const sum = round(values.reduce((acc, v) => acc + v, 0), 4)
  const meanRaw = sum / n
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = round(max - min, 2)
  const meanAbsDev = round(values.reduce((acc, v) => acc + Math.abs(v - meanRaw), 0) / n, 2)

  const counts = new Map()
  let modeValue = values[0]
  let modeCount = 0
  for (const v of values) {
    const next = (counts.get(v) ?? 0) + 1
    counts.set(v, next)
    if (next > modeCount || (next === modeCount && v > modeValue)) {
      modeCount = next
      modeValue = v
    }
  }

  return {
    values,
    n,
    sum,
    mean: round(meanRaw, 2),
    min,
    max,
    range,
    meanAbsDev,
    modeValue,
    modeCount,
  }
}

// ---------- 2. unit-dimensional-check（七至九年级：单位一致性检查） ----------
export const UNIT_SPEED_DEFAULTS = {
  sKm: 6,
  tMin: 20,
  minS: 1,
  maxS: 15,
  stepS: 1,
  minT: 5,
  maxT: 60,
  stepT: 5,
}

function gcdInt(a, b) {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const tmp = x % y
    x = y
    y = tmp
  }
  return x || 1
}

export function unitSpeedReading(sKm = UNIT_SPEED_DEFAULTS.sKm, tMin = UNIT_SPEED_DEFAULTS.tMin) {
  const sRaw = Number(sKm)
  const tRaw = Number(tMin)
  const s = clampNum(
    Math.round(Number.isFinite(sRaw) ? sRaw : UNIT_SPEED_DEFAULTS.sKm),
    UNIT_SPEED_DEFAULTS.minS,
    UNIT_SPEED_DEFAULTS.maxS,
  )
  const tSnapped = Math.round((Number.isFinite(tRaw) ? tRaw : UNIT_SPEED_DEFAULTS.tMin) / UNIT_SPEED_DEFAULTS.stepT) * UNIT_SPEED_DEFAULTS.stepT
  const t = clampNum(tSnapped, UNIT_SPEED_DEFAULTS.minT, UNIT_SPEED_DEFAULTS.maxT)

  const div = gcdInt(t, 60)
  const num = t / div
  const den = 60 / div
  const tHoursFraction = den === 1 ? String(num) : num + '/' + den
  const tHours = round(t / 60, 4)

  const wrongRaw = s / t
  const correctExact = (s * 60) / t
  const wrongMetersPerHour = Math.round(wrongRaw * 1000)

  return {
    sKm: s,
    tMin: t,
    tHours,
    tHoursFraction,
    wrongRaw: round(wrongRaw, 4),
    wrongDisplay: round(wrongRaw, 2),
    wrongMetersPerHour,
    correctSpeedExact: round(correctExact, 4),
    correctSpeed: round(correctExact, 2),
    ratio: 60,
  }
}

// ---------- 3. ordered-enumeration（七至九年级：有序分类与不重不漏枚举） ----------
export const COIN_ENUM_DEFAULTS = {
  targetYuan: 7,
  minYuan: 5,
  maxYuan: 12,
  stepYuan: 1,
}

export function enumerateCoins(targetYuan = COIN_ENUM_DEFAULTS.targetYuan) {
  const raw = Number(targetYuan)
  const N = clampNum(
    Math.round(Number.isFinite(raw) ? raw : COIN_ENUM_DEFAULTS.targetYuan),
    COIN_ENUM_DEFAULTS.minYuan,
    COIN_ENUM_DEFAULTS.maxYuan,
  )

  const solutions = []
  const groups = []
  const maxA = Math.floor(N / 5)

  for (let a = maxA; a >= 0; a--) {
    const remainder = N - 5 * a
    const maxB = Math.floor(remainder / 2)
    const items = []
    for (let b = maxB; b >= 0; b--) {
      const c = remainder - 2 * b
      const sum = 5 * a + 2 * b + c
      const entry = {
        index: solutions.length + 1,
        a,
        b,
        c,
        sum,
        tupleLabel: '(' + a + ', ' + b + ', ' + c + ')',
        formula: '5×' + a + ' + 2×' + b + ' + 1×' + c + ' = ' + sum,
      }
      solutions.push(entry)
      items.push(entry)
    }
    groups.push({
      a,
      remainder,
      count: items.length,
      items,
    })
  }

  return {
    targetYuan: N,
    total: solutions.length,
    solutions,
    groups,
  }
}

export function unorderedDemoMissing(targetYuan = COIN_ENUM_DEFAULTS.targetYuan) {
  const enumData = enumerateCoins(targetYuan)
  const N = enumData.targetYuan
  const omittedTuple = {
    a: 0,
    b: 0,
    c: N,
    sum: N,
    tupleLabel: '(0, 0, ' + N + ')',
    formula: '5×0 + 2×0 + 1×' + N + ' = ' + N,
  }
  const counted = enumData.solutions.filter((item) => !(item.a === 0 && item.b === 0 && item.c === N))
  const isCanonicalSeven = N === 7
  const duplicateExample = N >= 7 ? '把「5+2」与「2+5」重复算作两种' : '把「2+1」与「1+2」重复算作两种'

  const summary = isCanonicalSeven
    ? '常见漏算示例：7 元时漏掉 (0,0,7) 只数到 5 种'
    : '不按顺序易重复或漏算取 0 的情况（示例漏掉 (0,0,' + N + ') 只数到 ' + counted.length + ' 种）'

  return {
    targetYuan: N,
    total: enumData.total,
    exampleCount: counted.length,
    missingCount: enumData.total - counted.length,
    omittedTuple,
    countedSolutions: counted,
    isCanonicalSeven,
    duplicateExample,
    summary,
  }
}
