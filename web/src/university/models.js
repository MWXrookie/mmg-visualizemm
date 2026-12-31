import { pearsonCorrelation, spearmanCorrelation } from '../lib/correlation.js'

export const sum = (a) => a.reduce((s, v) => s + v, 0)
export function spread(d) {
  const data = [6 - d, 5, 6, 7, 6 + d]
  const variance = sum(data.map((x) => (x - 6) ** 2)) / data.length
  return { data, variance, sd: Math.sqrt(variance) }
}
const curves = [
  { name: '线性关系', y: x => 2 * x },
  { name: '单调弯曲', y: x => x ** 3 / 8 },
  { name: 'U 形关系', y: x => x * x - 8 },
  { name: '水平直线', y: () => 3 },
]
export const correlationShapes = curves.map(curve => curve.name)
export const formatCoefficient = value => Number.isFinite(value) ? value.toFixed(3) : '未定义'

export function correlation(shape) {
  const curve = curves[shape] || curves[0]
  const x = Array.from({ length: 17 }, (_, i) => (i - 8) / 2)
  const y = x.map(curve.y)
  return { x, y, r: pearsonCorrelation(x, y), rho: spearmanCorrelation(x, y) }
}
export function regression(a, b, extreme) {
  const y = [52, 58, 65, 69, extreme ? 91 : 76],
    avg = sum(y) / 5
  const slope = sum(y.map((v, i) => v * (i - 2))) / 10
  const intercept = avg - 3 * slope
  const predict = (m, c) => y.map((_, i) => m * (i + 1) + c)
  const predictions = predict(a, b)
  const residuals = predictions.map((v, i) => Math.abs(y[i] - v) < 1e-10 ? 0 : y[i] - v)
  const sse = sum(residuals.map(e => e ** 2))
  const min = sum(predict(slope, intercept).map((v, i) => (y[i] - v) ** 2))
  const isOptimal = Math.abs(a - slope) < 1e-9 && Math.abs(b - intercept) < 1e-9
  return { y, slope, intercept, sse, min, predictions, residuals, prediction6: 6 * a + b, isOptimal }
}
export const density = (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)
// Abramowitz–Stegun 26.2.17, positive half only.
export function ztest(n, mean) {
  const safeN = Math.max(1, Number.isFinite(Number(n)) ? Number(n) : 1)
  const safeMean = Number.isFinite(Number(mean)) ? Number(mean) : 100
  const z = ((safeMean - 100) * Math.sqrt(safeN)) / 10
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const p = Math.min(
    1,
    2 *
      density(z) *
      t *
      (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))),
  )
  return { z, p }
}
export const corners = [
  [0, 0],
  [5, 0],
  [5, 3],
  [2, 6],
  [0, 6],
]
export function optimize(a) {
  const scores = corners.map(([x, y]) => x * a + y * 2)
  const z = Math.max(...scores)
  return { z, points: corners.filter((_, i) => scores[i] === z) }
}
export function compare(w) {
  return [60 + (30 * w) / 100, 80 - (10 * w) / 100]
}
const weights = [2, 3, 4, 5, 6, 7],
  values = [4, 5, 8, 9, 12, 13]
export function pack(bits) {
  const total = (a) => sum(a.map((v, i) => bits[i] * v))
  return { bits, weight: total(weights), value: total(values) }
}
export const bestPack = Math.max(
  ...Array.from({ length: 64 }, (_, i) => pack([...i.toString(2).padStart(6, '0')].map(Number)))
    .filter((p) => p.weight <= 12)
    .map((p) => p.value),
)
export function evolve(generations, rate, seed) {
  const safeGens = Math.max(0, Math.min(500, Math.trunc(Number(generations)) || 0))
  const safeRate = Math.max(0, Math.min(100, Number.isFinite(Number(rate)) ? Number(rate) : 0))
  let state = Number.isFinite(Number(seed)) ? Math.trunc(Number(seed)) : 0
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const index = (n) => Math.floor(random() * n)
  function repair(bits) {
    while (pack(bits).weight > 12) {
      const used = bits.flatMap((v, i) => (v ? [i] : []))
      bits[used[index(used.length)]] = 0
    }
    return pack(bits)
  }
  const order = (a, b) => b.value - a.value
  let population = Array.from({ length: 8 }, () => repair(Array.from({ length: 6 }, () => index(2)))).sort(order)
  const history = [population[0].value]
  for (let g = 0; g < safeGens; g++) {
    const next = [population[0]]
    while (next.length < 8) {
      const a = population[index(4)],
        b = population[index(4)],
        cut = 1 + index(5)
      const child = a.bits
        .slice(0, cut)
        .concat(b.bits.slice(cut))
        .map((v) => (random() < safeRate / 100 ? 1 - v : v))
      next.push(repair(child))
    }
    population = next.sort(order)
    history.push(population[0].value)
  }
  return { population, history }
}
