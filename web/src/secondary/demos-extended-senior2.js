// 中学高中扩展卡（S2）3 张专属交互图的纯数据与确定性计算模块。
// 零 DOM 依赖，供 demos-extended-senior2.jsx 与单元测试直接复用。

const round = (value, digits = 2) => {
  const factor = 10 ** digits
  const result = Math.round((value + Number.EPSILON) * factor) / factor
  return Object.is(result, -0) ? 0 : result
}

const clampNum = (value, min, max) => Math.max(min, Math.min(max, value))

export const formatSenior2Number = (value, digits = 2) => String(round(value, digits))

// ---------- 1. expected-value-vs-risk（高中） ----------
// 校园义卖备货两方案：
//   方案甲（稳健）：晴 +120 元、雨 +40 元，E(甲) = 80p + 40
//   方案乙（激进）：晴 +200 元、雨 −140 元，E(乙) = 340p − 140
// 两直线交点：80p + 40 = 340p − 140 ⇒ p = 180 / 260 = 9 / 13 ≈ 69.2%，E ≈ 95.4 元。
export const EXPECTED_PLANS = [
  { id: 'A', shortName: '甲', label: '方案甲（稳健）', sunny: 120, rainy: 40 },
  { id: 'B', shortName: '乙', label: '方案乙（激进）', sunny: 200, rainy: -140 },
]

export const EXPECTED_BREAK_EVEN_P = 9 / 13

export function expectedRiskReading(pSunny = 0.7) {
  const raw = Number.isFinite(Number(pSunny)) ? Number(pSunny) : 0.7
  const p = clampNum(raw, 0.1, 0.9)
  const pRainy = 1 - p
  const [planA, planB] = EXPECTED_PLANS
  const expectedA = p * planA.sunny + pRainy * planA.rainy
  const expectedB = p * planB.sunny + pRainy * planB.rainy
  const diffBMinusA = expectedB - expectedA
  const breakEvenValue = EXPECTED_BREAK_EVEN_P * planA.sunny + (1 - EXPECTED_BREAK_EVEN_P) * planA.rainy

  let betterByExpected = 'tie'
  if (Math.abs(diffBMinusA) >= 1e-6) {
    betterByExpected = diffBMinusA > 0 ? 'B' : 'A'
  }

  return {
    pSunny: round(p, 4),
    pRainy: round(pRainy, 4),
    pSunnyPct: round(p * 100, 1),
    pRainyPct: round(pRainy * 100, 1),
    breakEvenP: EXPECTED_BREAK_EVEN_P,
    breakEvenPct: round(EXPECTED_BREAK_EVEN_P * 100, 1),
    breakEvenValue: round(breakEvenValue, 1),
    expectedA: round(expectedA, 2),
    expectedB: round(expectedB, 2),
    diffBMinusA: round(diffBMinusA, 2),
    betterByExpected,
    bestA: planA.sunny,
    worstA: planA.rainy,
    spanA: planA.sunny - planA.rainy,
    bestB: planB.sunny,
    worstB: planB.rainy,
    spanB: planB.sunny - planB.rainy,
    hasLossRiskA: planA.rainy < 0,
    hasLossRiskB: planB.rainy < 0,
    lossFloor: 0,
    lossProbB: round(pRainy, 4),
  }
}

// ---------- 2. correlation-not-causation（高中） ----------
// 教学模拟：第三变量 Z（日最高气温）同时驱动 X（冷饮日销量）与 Y（海滩救生次数），X ⇏ Y。
// 固定 34℃ 控制变量对比下，限售冷饮销量 xLimit ∈ [120, 480]（步长 20，默认 180 杯）：
// 救生次数在基线 14 次附近仅按预设的 0 或 −1 次扰动（由限售档位奇偶性决定），无因果斜率。
//   stepIdx = (xLimit − 120) / 20
//   fluctuation = xLimit === 480 ? 0 : (stepIdx % 2 === 1 ? −1 : 0)
//   limitedRescues = 14 + fluctuation  （xLimit = 180 ⇒ stepIdx = 3 ⇒ 13 次；xLimit = 480 ⇒ 14 次）
export const CORRELATION_SCENARIOS = [
  { id: 'cool', tempC: 22, label: '22℃ 凉爽日', drinks: 120, rescues: 2, condition: '自然观测' },
  { id: 'hot-normal', tempC: 34, label: '34℃ 正常酷暑日', drinks: 480, rescues: 14, condition: '自然观测' },
  { id: 'hot-limited', tempC: 34, label: '34℃ 限售冷饮日', drinks: 180, rescues: 13, condition: '控制气温' },
]

export function correlationSimReading(option = 0, xLimit = 180) {
  const mode = Number(option) === 1 ? 1 : 0
  const rawLimit = Number.isFinite(Number(xLimit)) ? Number(xLimit) : 180
  const snappedLimit = clampNum(Math.round(rawLimit / 20) * 20, 120, 480)
  const stepIdx = Math.round((snappedLimit - 120) / 20)
  const fluctuation = snappedLimit === 480 ? 0 : (stepIdx % 2 === 1 ? -1 : 0)
  const limitedRescues = 14 + fluctuation

  const cool = CORRELATION_SCENARIOS[0]
  const hotNormal = CORRELATION_SCENARIOS[1]

  return {
    option: mode,
    isControlled: mode === 1,
    isTeachingSimulation: true,
    xLimit: snappedLimit,
    coolTempC: cool.tempC,
    coolDrinks: cool.drinks,
    coolRescues: cool.rescues,
    hotTempC: hotNormal.tempC,
    hotDrinks: hotNormal.drinks,
    hotRescues: hotNormal.rescues,
    limitedDrinks: snappedLimit,
    limitedRescues,
    baselineRescues: hotNormal.rescues,
    fluctuation,
    drinkChange: mode === 1 ? snappedLimit - hotNormal.drinks : hotNormal.drinks - cool.drinks,
    rescueChange: mode === 1 ? limitedRescues - hotNormal.rescues : hotNormal.rescues - cool.rescues,
    formulaNote: '教学模拟：固定 34℃ 下无因果斜率，仅按限售档位产生预设的 0 或 −1 次扰动（由限售档位奇偶性决定，稳定在 13–14 次）；模拟中预置无因果斜率仅用于演示混杂变量，不等于真实世界仅控制气温就已证明无因果',
  }
}

// ---------- 3. discrete-vs-continuous-rounding（高中） ----------
// 支持两类约束模式：
//   mode = 0 或 'lower'（下界约束·向上取整）：租 32 座大巴，单车租金 800 元，人数 N ∈ [70, 190]（步长 5，默认 135）
//   mode = 1 或 'upper'（上界约束·向下取整）：买 18 元笔记本，预算 B ∈ [40, 160]（步长 5，默认 100）
export function roundingConstraintReading(mode = 0, amount) {
  const isUpper = mode === 1 || mode === 'upper' || mode === 'notebook'
  const constraintMode = isUpper ? 'upper' : 'lower'

  if (!isUpper) {
    const unitSize = 32
    const unitCost = 800
    const raw = Number.isFinite(Number(amount)) ? Number(amount) : 135
    const n = clampNum(Math.round(raw / 5) * 5, 70, 190)
    const continuous = n / unitSize
    const floorVal = Math.floor(continuous)
    const ceilVal = Math.ceil(continuous)
    const roundedVal = Math.round(continuous)
    const isExact = floorVal === ceilVal

    const floorCap = floorVal * unitSize
    const ceilCap = ceilVal * unitSize
    const roundedCap = roundedVal * unitSize

    const floorFeasible = floorCap >= n
    const ceilFeasible = ceilCap >= n
    const roundedFeasible = roundedCap >= n
    const optimalVal = ceilVal
    const optimalCost = optimalVal * unitCost
    const continuousCost = round(continuous * unitCost, 0)

    return {
      mode: constraintMode,
      option: 0,
      amount: n,
      amountLabel: '人数 N',
      amountUnit: '人',
      itemLabel: '大巴',
      unitLabel: '辆',
      unitSize,
      unitCost,
      continuous: round(continuous, 4),
      continuousRounded: round(continuous, 2),
      floorVal,
      ceilVal,
      roundedVal,
      isExact,
      floorTotal: floorCap,
      ceilTotal: ceilCap,
      roundedTotal: roundedCap,
      totalUnit: '座',
      floorFeasible,
      ceilFeasible,
      roundedFeasible,
      roundedViolates: !roundedFeasible,
      optimalVal,
      optimalTotal: ceilCap,
      optimalCost,
      floorCost: floorVal * unitCost,
      ceilCost: ceilVal * unitCost,
      continuousCost,
      floorDiff: floorCap - n, // 负数表示缺座
      ceilDiff: ceilCap - n,   // 非负表示空余座位
      expression: '32x ≥ ' + n,
      roundingDirection: '向上取整 ⌈x⌉',
    }
  }

  const unitPrice = 18
  const raw = Number.isFinite(Number(amount)) ? Number(amount) : 100
  const budget = clampNum(Math.round(raw / 5) * 5, 40, 160)
  const continuous = budget / unitPrice
  const floorVal = Math.floor(continuous)
  const ceilVal = Math.ceil(continuous)
  const roundedVal = Math.round(continuous)
  const isExact = floorVal === ceilVal

  const floorCost = floorVal * unitPrice
  const ceilCost = ceilVal * unitPrice
  const roundedCost = roundedVal * unitPrice

  const floorFeasible = floorCost <= budget
  const ceilFeasible = ceilCost <= budget
  const roundedFeasible = roundedCost <= budget
  const optimalVal = floorVal
  const optimalCost = floorCost

  return {
    mode: constraintMode,
    option: 1,
    amount: budget,
    amountLabel: '预算 B',
    amountUnit: '元',
    itemLabel: '笔记本',
    unitLabel: '本',
    unitSize: unitPrice,
    unitCost: unitPrice,
    continuous: round(continuous, 4),
    continuousRounded: round(continuous, 2),
    floorVal,
    ceilVal,
    roundedVal,
    isExact,
    floorTotal: floorCost,
    ceilTotal: ceilCost,
    roundedTotal: roundedCost,
    totalUnit: '元',
    floorFeasible,
    ceilFeasible,
    roundedFeasible,
    roundedViolates: !roundedFeasible,
    optimalVal,
    optimalTotal: floorCost,
    optimalCost,
    floorCost,
    ceilCost,
    continuousCost: budget,
    floorDiff: budget - floorCost, // 非负表示结余
    ceilDiff: ceilCost - budget,   // 正数表示超支
    expression: '18x ≤ ' + budget,
    roundingDirection: '向下取整 ⌊x⌋',
  }
}
