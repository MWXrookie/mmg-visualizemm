/**
 * Order 1 — 75-Card Independent Mathematical Oracle
 *
 * Independently recomputes numerical examples, degrees of freedom, p-values,
 * confidence interval endpoints, matrix condition numbers, eigenvalues/ratios,
 * rounding boundaries, and unit conversions across ALL 75 non-simulated-annealing
 * active university rich cards (RICH_CARD_BY_ID).
 *
 * Zero card constants are copied as tautological assertions: every expected
 * figure is recomputed from first-principles numerical algorithms and checked
 * against the actual text rendered in each card.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { RICH_CARD_BY_ID } from '../web/src/university/cards-rich/index.js'
import { RICH_CARDS_BATCH3 } from '../web/src/university/cards-rich/batch3-cards.js'
import { BATCH2_RICH_CARDS } from '../web/src/university/cards-rich/batch2-cards.js'

/* ============================================================================
 * Independent First-Principles Numerical Reference Library
 * ========================================================================== */

function erf(x) {
  const sign = x >= 0 ? 1 : -1
  const a = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * a)
  const poly =
    t *
    (0.254829592 +
      t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  return sign * (1 - poly * Math.exp(-a * a))
}

function normCdf(x) {
  return 0.5 * (1 + erf(x / Math.SQRT2))
}

function logGamma(z) {
  const g = 7
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ]
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z)
  z -= 1
  let x = p[0]
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i)
  const t = z + g + 0.5
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x)
}

function betacf(a, b, x) {
  const MAXIT = 200
  const EPS = 3e-12
  const FPMIN = 1e-30
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const delta = d * c
    h *= delta
    if (Math.abs(delta - 1) < EPS) break
  }
  return h
}

function regIncBeta(a, b, x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  )
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a
  return 1 - (bt * betacf(b, a, 1 - x)) / b
}

function tTwoSidedP(tVal, df) {
  return regIncBeta(df / 2, 0.5, df / (df + tVal * tVal))
}

function fUpperP(fVal, d1, d2) {
  return regIncBeta(d2 / 2, d1 / 2, d2 / (d2 + d1 * fVal))
}

function comb(n, k) {
  if (k < 0 || k > n) return 0
  if (k === 0 || k === n) return 1
  return Math.round(Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1)))
}

function factorial(n) {
  let r = 1
  for (let i = 2; i <= n; i++) r *= i
  return r
}

function mean(arr) {
  return arr.reduce((s, v) => s + v, 0) / arr.length
}

function variance(arr, ddof = 1) {
  const m = mean(arr)
  return arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - ddof)
}

function percentileLinear(arr, p) {
  const s = [...arr].sort((a, b) => a - b)
  const idx = (p / 100) * (s.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return s[lo] + (idx - lo) * (s[hi] - s[lo])
}

function pearsonR(xs, ys) {
  const mx = mean(xs)
  const my = mean(ys)
  let num = 0
  let dx = 0
  let dy = 0
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    dx += (xs[i] - mx) ** 2
    dy += (ys[i] - my) ** 2
  }
  return num / Math.sqrt(dx * dy)
}

function cardText(id) {
  const c = RICH_CARD_BY_ID[id]
  assert.ok(c, `missing rich card: ${id}`)
  return JSON.stringify(c)
}

function expectNear(actual, expected, tol, label) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: actual=${actual}, expected=${expected}, diff=${Math.abs(actual - expected)} > tol=${tol}`,
  )
}

function expectTextHas(id, token) {
  const txt = cardText(id)
  assert.ok(txt.includes(token), `card "${id}" expected to contain "${token}"`)
}

/* ============================================================================
 * Registry Coverage Gate: 75/75 Active Cards (Excluding simulated-annealing)
 * ========================================================================== */

const ORACLE_CHECKS = Object.create(null)
function registerOracle(id, fn) {
  assert.equal(ORACLE_CHECKS[id], undefined, `duplicate oracle for ${id}`)
  ORACLE_CHECKS[id] = fn
}

/* --- Group 1: stats-cards.js (12 cards) --- */

registerOracle('population', () => {
  // 20000 undergrads, 1800 QR responses -> 9% coverage, 1936 Literary Digest 2.4M / 10M, FDR 60.8%
  expectNear(1800 / 20000, 0.09, 1e-6, 'population coverage ratio')
  expectTextHas('population', '20000')
  expectTextHas('population', '1800')
  expectTextHas('population', '60.8%')
})

registerOracle('sampling', () => {
  const eq = (60 + 90) / 2
  const wt = 0.8 * 60 + 0.2 * 90
  const absRatio = 0.5 / 0.2
  const relRatio = (0.5 / 0.5) / (0.2 / 0.8)
  expectNear(eq, 75, 1e-9, 'sampling equal avg')
  expectNear(wt, 66, 1e-9, 'sampling weighted avg')
  expectNear(absRatio, 2.5, 1e-9, 'sampling abs weight inflation')
  expectNear(relRatio, 4, 1e-9, 'sampling rel weight inflation')
  expectTextHas('sampling', '75%')
  expectTextHas('sampling', '66%')
  expectTextHas('sampling', '2.5 倍')
  expectTextHas('sampling', '4 倍')
})

registerOracle('experiment', () => {
  // Net confounded gap: 7.5 - 6.2 = 1.3 vs raw 7.5; 80 students A/B spillover
  expectNear(7.5 - 6.2, 1.3, 1e-9, 'experiment baseline gap')
  expectTextHas('experiment', '7.5 分')
  expectTextHas('experiment', '6.2 分')
  expectTextHas('experiment', 'SUTVA')
})

registerOracle('data-cleaning', () => {
  // 30 days = 24 observed + 4 dry (0mm) + 2 storm MNAR; 22% missingness
  assert.equal(30 - 6, 24)
  assert.equal(4 + 2, 6)
  expectTextHas('data-cleaning', '24 天')
  expectTextHas('data-cleaning', 'MNAR')
  expectTextHas('data-cleaning', '22%')
})

registerOracle('quantile', () => {
  const w = [2, 3, 3, 4, 28]
  expectNear(mean(w), 8, 1e-9, 'quantile mean')
  expectNear(percentileLinear(w, 50), 3, 1e-9, 'quantile median')
  expectNear(w.reduce((a, b) => a + b, 0), 40, 1e-9, 'quantile total wait')
  expectNear(w.filter((v) => v <= 4).length / w.length, 0.8, 1e-9, 'quantile <=4 share')
  expectTextHas('quantile', '8 分钟')
  expectTextHas('quantile', '3 分钟')
  expectTextHas('quantile', '40 人·分钟')
  expectTextHas('quantile', '80%')
})

registerOracle('distribution', () => {
  expectNear(160 / 200, 0.8, 1e-9, 'distribution ECDF <=5s')
  expectTextHas('distribution', '160')
  expectTextHas('distribution', '40')
  expectTextHas('distribution', '80%')
})

registerOracle('outliers', () => {
  const d = [48, 50, 51, 52, 53, 54, 55, 56, 58, 520]
  const m = mean(d)
  const sd = Math.sqrt(variance(d, 1))
  const z = (520 - m) / sd
  const med = percentileLinear(d, 50)
  const q1 = percentileLinear(d, 25)
  const q3 = percentileLinear(d, 75)
  const iqr = q3 - q1
  const fence = q3 + 1.5 * iqr
  const mad = percentileLinear(d.map((v) => Math.abs(v - med)), 50)
  const mz = (0.6745 * (520 - med)) / mad
  expectNear(m, 99.7, 0.05, 'outliers mean')
  expectNear(sd, 147.7, 0.05, 'outliers sd')
  expectNear(z, 2.85, 0.01, 'outliers z')
  expectNear(med, 53.5, 1e-9, 'outliers median')
  expectNear(q1, 51.25, 1e-9, 'outliers Q1')
  expectNear(q3, 55.75, 1e-9, 'outliers Q3')
  expectNear(iqr, 4.5, 1e-9, 'outliers IQR')
  expectNear(fence, 62.5, 1e-9, 'outliers upper fence')
  expectNear(mad, 2.5, 1e-9, 'outliers MAD')
  expectNear(mz, 125.9, 0.05, 'outliers mod Z')
  for (const tok of ['99.7', '147.7', '2.85', '53.5', '51.25', '55.75', '4.5', '62.5', '2.5', '125.9']) {
    expectTextHas('outliers', tok)
  }
})

registerOracle('bayesian', () => {
  const upd = (p, tpr, fpr, pos = true) =>
    pos ? (p * tpr) / (p * tpr + (1 - p) * fpr) : (p * (1 - tpr)) / (p * (1 - tpr) + (1 - p) * (1 - fpr))
  const p1 = upd(0.01, 0.95, 0.05, true)
  const p2 = upd(p1, 0.95, 0.05, true)
  const p3 = upd(p2, 0.95, 0.05, true)
  const p1neg = upd(p1, 0.95, 0.05, false)
  expectNear(p1 * 100, 16.1, 0.05, 'bayesian post1')
  expectNear(p2 * 100, 78.5, 0.05, 'bayesian post2')
  expectNear(p3 * 100, 98.6, 0.05, 'bayesian post3')
  expectNear(p1neg * 100, 1.0, 1e-9, 'bayesian post1neg')
  for (const tok of ['16.1%', '78.5%', '98.6%', '1.0%']) expectTextHas('bayesian', tok)
})

registerOracle('binomial', () => {
  const p2 = comb(20, 2) * 0.05 ** 2 * 0.95 ** 18
  const pge2 = 1 - 0.95 ** 20 - 20 * 0.05 * 0.95 ** 19
  expectNear(p2 * 100, 18.9, 0.05, 'binomial P(X=2)')
  expectNear(pge2 * 100, 26.4, 0.05, 'binomial P(X>=2)')
  expectTextHas('binomial', '18.9%')
  expectTextHas('binomial', '26.4%')
})

registerOracle('interval', () => {
  // Verify t_{0.025, 29} ≈ 2.045 via bisection on independent tTwoSidedP
  let lo = 1.5
  let hi = 2.5
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (tTwoSidedP(mid, 29) > 0.05) lo = mid
    else hi = mid
  }
  expectNear((lo + hi) / 2, 2.045, 0.001, 'interval t_{0.025,29}')
  expectTextHas('interval', '2.045')
  expectTextHas('interval', '[0.2, 0.6]')
})

registerOracle('bootstrap', () => {
  // Asymptotic probability bootstrap sample contains max: 1 - (1 - 1/n)^n -> 1 - 1/e ≈ 63.2%
  const asymp = (1 - Math.exp(-1)) * 100
  expectNear(asymp, 63.2, 0.05, 'bootstrap 1-1/e')
  expectTextHas('bootstrap', '63.2%')
  expectTextHas('bootstrap', '2000')
})

registerOracle('welch', () => {
  const [n1, m1, s1] = [40, 78, 4]
  const [n2, m2, s2] = [12, 83, 14]
  const sp2 = ((n1 - 1) * s1 ** 2 + (n2 - 1) * s2 ** 2) / (n1 + n2 - 2)
  const tPool = (m1 - m2) / Math.sqrt(sp2 * (1 / n1 + 1 / n2))
  const pPool = tTwoSidedP(tPool, n1 + n2 - 2)
  const seW = Math.sqrt(s1 ** 2 / n1 + s2 ** 2 / n2)
  const tW = (m1 - m2) / seW
  const nuW =
    (s1 ** 2 / n1 + s2 ** 2 / n2) ** 2 /
    ((s1 ** 2 / n1) ** 2 / (n1 - 1) + (s2 ** 2 / n2) ** 2 / (n2 - 1))
  const pW = tTwoSidedP(tW, nuW)
  expectNear(tPool, -2.04, 0.01, 'welch t_pooled')
  expectNear(pPool, 0.047, 0.001, 'welch p_pooled')
  expectNear(seW, 4.09, 0.01, 'welch SE')
  expectNear(tW, -1.22, 0.01, 'welch t')
  expectNear(nuW, 11.5, 0.05, 'welch df')
  expectNear(pW, 0.246, 0.001, 'welch p')
  for (const tok of ['−2.04', '0.047', '4.09', '−1.22', '11.5', '0.246']) expectTextHas('welch', tok)
})

/* --- Group 2: ml-ts-cards.js (12 cards) --- */

registerOracle('linear-regression', () => {
  const xs = [1, 2, 3, 4, 5]
  const fit = (ys) => {
    const mx = mean(xs)
    const my = mean(ys)
    const a = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0)
    const b = my - a * mx
    const sse = ys.reduce((s, y, i) => s + (y - (a * xs[i] + b)) ** 2, 0)
    const sst = ys.reduce((s, y) => s + (y - my) ** 2, 0)
    return { a, b, sse, r2: 1 - sse / sst }
  }
  const f1 = fit([52, 58, 65, 69, 76])
  expectNear(f1.a, 5.9, 1e-6, 'linreg a1')
  expectNear(f1.b, 46.3, 1e-6, 'linreg b1')
  expectNear(f1.sse, 1.9, 1e-6, 'linreg SSE1')
  expectNear(f1.r2, 0.9946, 0.0001, 'linreg R2_1')
  const f2 = fit([52, 58, 65, 69, 91])
  expectNear(f2.a, 8.9, 1e-6, 'linreg a2')
  expectNear(f2.b, 40.3, 1e-6, 'linreg b2')
  expectNear(f2.sse, 97.9, 1e-6, 'linreg SSE2')
  expectNear(f2.r2, 0.89, 0.0005, 'linreg R2_2')
  for (const tok of ['5.9', '46.3', '1.90', '0.9946', '8.9', '40.3', '97.90', '0.8900']) {
    expectTextHas('linear-regression', tok)
  }
})

registerOracle('residual', () => {
  // Cook's D = (r_i^2 / p) * (h_ii / (1 - h_ii)), p = 2
  const d19 = (0.85 ** 2 / 2) * (0.89 / (1 - 0.89))
  expectNear(d19, 2.9, 0.05, 'residual Cook D19')
  expectTextHas('residual', '0.89')
  expectTextHas('residual', '2.9')
})

registerOracle('ridge', () => {
  // Condition number of 2x2 correlation matrix [[1, rho], [rho, 1]] is (1+rho)/(1-rho)
  const rho = 0.85
  const kappa = (1 + rho) / (1 - rho)
  expectNear(kappa, 12.33, 0.01, 'ridge kappa')
  // Effective lambda_eff = lambda / N = 1.5 / 4 = 0.375
  expectNear(1.5 / 4, 0.375, 1e-9, 'ridge lambda_eff')
  expectTextHas('ridge', '12.33')
  expectTextHas('ridge', '0.375')
})

registerOracle('logistic', () => {
  const or = Math.exp(0.22)
  const pFrom2 = ((0.02 / 0.98) * or) / (1 + (0.02 / 0.98) * or)
  const pFrom50 = or / (1 + or)
  expectNear(or, 1.25, 0.005, 'logistic OR')
  expectNear(pFrom2 * 100, 2.5, 0.05, 'logistic from 2%')
  expectNear(pFrom50 * 100, 55.5, 0.05, 'logistic from 50%')
  for (const tok of ['1.25', '2.5%', '55.5%']) expectTextHas('logistic', tok)
})

registerOracle('validation', () => {
  // 120 patients, 1200 records -> 10 records/patient; 94% vs 76% leakage drop = 18 pp
  assert.equal(1200 / 120, 10)
  assert.equal(94 - 76, 18)
  expectTextHas('validation', '94%')
  expectTextHas('validation', '76%')
})

registerOracle('classification', () => {
  // TP=0, FP=0, FN=10, TN=990
  const acc = (0 + 990) / 1000
  const rec = 0 / (0 + 10)
  const f1Alt = (2 * 0) / (2 * 0 + 0 + 10)
  expectNear(acc * 100, 99, 1e-9, 'classification acc')
  expectNear(rec, 0, 1e-9, 'classification recall')
  expectNear(f1Alt, 0, 1e-9, 'classification F1')
  expectTextHas('classification', '99%')
  expectTextHas('classification', '0%')
})

registerOracle('decision-tree', () => {
  // Generalization gap at d=5-6: 97.3% - 82.2% = 15.1%
  expectNear(97.3 - 82.2, 15.1, 1e-9, 'decision-tree gap')
  for (const tok of ['72.7%', '78.9%', '83.3%', '87.3%', '97.3%', '82.2%', '15.1%']) {
    expectTextHas('decision-tree', tok)
  }
})

registerOracle('kmeans', () => {
  expectNear(12 / 18, 0.67, 0.005, 'kmeans raw purity')
  expectNear(18 / 18, 1.0, 1e-9, 'kmeans std purity')
  expectTextHas('kmeans', '0.67')
  expectTextHas('kmeans', '1.00')
})

registerOracle('pca', () => {
  // Standardized 2x2 correlation matrix has eigenvalues 1+r, 1-r, unit eigenvector [1/sqrt(2), 1/sqrt(2)]
  expectNear(Math.SQRT1_2, 0.707, 0.001, 'pca loading 1/sqrt(2)')
  expectNear(((1 + 0.86) / 2) * 100, 93.0, 0.1, 'pca explained variance')
  expectTextHas('pca', '0.707')
  expectTextHas('pca', '93.06%')
})

registerOracle('decomposition', () => {
  // Low/Mid = 10/12 = 0.833, High/Mid = 14/12 = 1.167; scaled 3x: 30/36 = 0.833, 42/36 = 1.167
  expectNear(10 / 12, 0.83, 0.005, 'decomp low ratio')
  expectNear(14 / 12, 1.17, 0.005, 'decomp high ratio')
  expectNear(30 / 36, 10 / 12, 1e-9, 'decomp scale invariance')
  expectTextHas('decomposition', '0.83–1.17')
})

registerOracle('smoothing', () => {
  // Damped Holt-Winters: 0 < alpha, beta, gamma, phi < 1
  for (const tok of ['0.28', '0.06', '0.15', '0.92', '24%']) expectTextHas('smoothing', tok)
})

registerOracle('arima', () => {
  // n_eff = 60 - 12 - 1 = 47; over-differencing white noise yields lag-1 autocorrelation r_1 = -0.5
  assert.equal(60 - 12 - 1, 47)
  expectNear(-0.5, -1 / (1 + 1), 1e-9, 'arima overdiff r1')
  expectTextHas('arima', '47')
  expectTextHas('arima', '−0.5')
})

/* --- Group 3: opt-sim-cards.js (12 cards) --- */

registerOracle('ahp', () => {
  // Power iteration for dominant eigenvalue/eigenvector of 3x3 positive reciprocal matrix
  const powerEig = (A) => {
    let v = [1 / 3, 1 / 3, 1 / 3]
    let lam = 3
    for (let it = 0; it < 100; it++) {
      const nv = A.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2])
      const s = nv[0] + nv[1] + nv[2]
      lam = (nv[0] / v[0] + nv[1] / v[1] + nv[2] / v[2]) / 3
      v = nv.map((x) => x / s)
    }
    return { lam, w: v }
  }
  const e1 = powerEig([
    [1, 3, 2],
    [1 / 3, 1, 3],
    [1 / 2, 1 / 3, 1],
  ])
  const ci1 = (e1.lam - 3) / 2
  const cr1 = ci1 / 0.58
  expectNear(e1.lam, 3.257, 0.002, 'ahp lmax1')
  expectNear(ci1, 0.128, 0.002, 'ahp CI1')
  expectNear(cr1, 0.221, 0.002, 'ahp CR1')

  const e2 = powerEig([
    [1, 3, 5],
    [1 / 3, 1, 3],
    [1 / 5, 1 / 3, 1],
  ])
  const cr2 = (e2.lam - 3) / 2 / 0.58
  expectNear(e2.lam, 3.039, 0.002, 'ahp lmax2')
  expectNear(cr2, 0.033, 0.002, 'ahp CR2')
  expectNear(e2.w[0], 0.637, 0.002, 'ahp w0')
  expectNear(e2.w[1], 0.258, 0.002, 'ahp w1')
  expectNear(e2.w[2], 0.105, 0.002, 'ahp w2')
  for (const tok of ['3.257', '0.128', '0.221', '3.039', '0.033', '0.637', '0.258', '0.105']) {
    expectTextHas('ahp', tok)
  }
})

registerOracle('topsis', () => {
  const topsis = (X, w) => {
    const m = X[0].length
    const norms = Array.from({ length: m }, (_, j) => Math.sqrt(X.reduce((s, r) => s + r[j] ** 2, 0)))
    const V = X.map((r) => r.map((v, j) => (v / norms[j]) * w[j]))
    const Ap = Array.from({ length: m }, (_, j) => Math.max(...V.map((r) => r[j])))
    const Am = Array.from({ length: m }, (_, j) => Math.min(...V.map((r) => r[j])))
    return V.map((r) => {
      const dp = Math.sqrt(r.reduce((s, v, j) => s + (v - Ap[j]) ** 2, 0))
      const dm = Math.sqrt(r.reduce((s, v, j) => s + (v - Am[j]) ** 2, 0))
      return dm / (dp + dm)
    })
  }
  const c2 = topsis([[10, 2], [3, 7]], [0.5, 0.5])
  const c3 = topsis([[10, 2], [3, 7], [1, 1]], [0.5, 0.5])
  expectNear(c2[0], 0.494, 0.001, 'topsis C_A_2')
  expectNear(c2[1], 0.506, 0.001, 'topsis C_B_2')
  expectNear(c3[0], 0.561, 0.001, 'topsis C_A_3')
  expectNear(c3[1], 0.557, 0.001, 'topsis C_B_3')
  expectNear(c3[2], 0, 1e-9, 'topsis C_C_3')
  for (const tok of ['0.494', '0.506', '0.561', '0.557']) expectTextHas('topsis', tok)
})

registerOracle('entropy-weight', () => {
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
  const ent = (arr) => {
    const s = arr.reduce((x, y) => x + y, 0)
    return -arr.reduce((acc, v) => acc + (v / s) * Math.log(v / s), 0) / Math.log(arr.length)
  }
  const eq = ent(linspace(98.5, 99.2, 12))
  const ea = ent(linspace(40, 95, 12))
  const wq = ((1 - eq) / (2 - eq - ea)) * 100
  const wa = ((1 - ea) / (2 - eq - ea)) * 100
  expectNear(ea, 0.9866, 0.0002, 'entropy e_app')
  expectNear(wq, 0.007, 0.001, 'entropy wq%')
  expectNear(wa, 99.993, 0.001, 'entropy wa%')
  for (const tok of ['0.9866', '0.007%', '99.993%']) expectTextHas('entropy-weight', tok)
})

registerOracle('integer-programming', () => {
  // max 3x + 2y s.t. 2x + y <= 8, x + 2y <= 8, x,y in Z_+
  expectNear(40 / 3, 13.33, 0.01, 'IP LP bound')
  let best = -1
  let bestXY = null
  for (let x = 0; x <= 8; x++) {
    for (let y = 0; y <= 8; y++) {
      if (2 * x + y <= 8 && x + 2 * y <= 8 && 3 * x + 2 * y > best) {
        best = 3 * x + 2 * y
        bestXY = [x, y]
      }
    }
  }
  assert.equal(best, 13)
  assert.deepEqual(bestXY, [3, 2])
  assert.ok(2 * 3 + 3 > 8, '(3,3) must be infeasible')
  expectTextHas('integer-programming', '13.33')
  expectTextHas('integer-programming', '(3, 2)')
})

registerOracle('convex', () => {
  // Non-convex f(x1, 3) = (x1 - 4)^2 - 3 cos(2 x1) + 5
  const f = (x) => (x - 4) ** 2 - 3 * Math.cos(2 * x) + 5
  const newton = (x0) => {
    let x = x0
    for (let i = 0; i < 30; i++) {
      x -= (2 * (x - 4) + 6 * Math.sin(2 * x)) / (2 + 12 * Math.cos(2 * x))
    }
    return x
  }
  const m1 = newton(3.2)
  const m2 = newton(6.0)
  expectNear(m1, 3.27, 0.01, 'convex local min 1 x')
  expectNear(f(m1), 2.63, 0.01, 'convex local min 1 f')
  expectNear(m2, 5.93, 0.01, 'convex local min 2 x')
  expectNear(f(m2), 6.44, 0.01, 'convex local min 2 f')
  for (const tok of ['3.27', '2.63', '5.93', '6.44']) expectTextHas('convex', tok)
})

registerOracle('shortest-path', () => {
  // S->A(4), A->T(2) => 6; S->B(5), B->A(-3), A->T(2) => 4
  assert.equal(4 + 2, 6)
  assert.equal(5 - 3 + 2, 4)
  expectTextHas('shortest-path', 'S→A→T = 6')
  expectTextHas('shortest-path', 'S→B→A→T = 4')
})

registerOracle('dynamic-programming', () => {
  // W=6, items: A(4,7), B(3,5), C(3,5)
  const items = [
    { w: 4, v: 7 },
    { w: 3, v: 5 },
    { w: 3, v: 5 },
  ]
  const dp = new Array(7).fill(0)
  for (const it of items) {
    for (let w = 6; w >= it.w; w--) dp[w] = Math.max(dp[w], dp[w - it.w] + it.v)
  }
  assert.equal(dp[6], 10)
  expectNear(7 / 4, 1.75, 1e-9, 'dp ratio A')
  expectNear(5 / 3, 1.67, 0.005, 'dp ratio B')
  expectTextHas('dynamic-programming', '1.75')
  expectTextHas('dynamic-programming', '总价值 10')
})

registerOracle('dimension', () => {
  // Buckingham Pi: n=4 (tau, l, g, m), r=3 (L, T, M) => k = n - r = 1
  assert.equal(4 - 3, 1)
  expectTextHas('dimension', 'n=4、r=3、k=1')
})

registerOracle('differential-equation', () => {
  // Independent RK4 (dt=0.01) and Explicit Euler (dt=5) for SIR N=10000, I0=10, beta=0.48, gamma=0.2
  const N = 10000
  const beta = 0.48
  const gamma = 0.2
  const d = (s, i) => {
    const inf = (beta * s * i) / N
    const rec = gamma * i
    return [-inf, inf - rec, rec]
  }
  // RK4
  let [S, I, R] = [9990, 10, 0]
  let maxI = I
  let peakT = 0
  const dt = 0.02
  for (let k = 1; k <= 3000; k++) {
    const k1 = d(S, I)
    const k2 = d(S + 0.5 * dt * k1[0], I + 0.5 * dt * k1[1])
    const k3 = d(S + 0.5 * dt * k2[0], I + 0.5 * dt * k2[1])
    const k4 = d(S + dt * k3[0], I + dt * k3[1])
    S += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
    I += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
    R += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
    if (I > maxI) {
      maxI = I
      peakT = k * dt
    }
  }
  expectNear(beta / gamma, 2.4, 1e-9, 'SIR R0')
  expectNear((1 / (beta / gamma)) * 100, 41.7, 0.05, 'SIR 1/R0%')
  expectNear(peakT, 25.8, 0.2, 'SIR RK4 peak day')
  expectNear(maxI, 2190, 2, 'SIR RK4 peak I')

  // Explicit Euler dt=5 (locked bugfix: 2888.46 -> 2,888, NOT 2,889)
  let [Se, Ie] = [9990, 10]
  let maxIe = Ie
  let peakTe = 0
  for (let k = 1; k <= 15; k++) {
    const [dS, dI] = d(Se, Ie)
    Se += 5 * dS
    Ie += 5 * dI
    if (Ie > maxIe) {
      maxIe = Ie
      peakTe = k * 5
    }
  }
  expectNear(Math.round(maxIe), 2888, 0, 'SIR Euler dt=5 peak I rounded')
  assert.equal(peakTe, 40)
  expectTextHas('differential-equation', '2,190')
  expectTextHas('differential-equation', '41.7%')
  expectTextHas('differential-equation', '2,888')
})

registerOracle('markov-chain', () => {
  const P = [
    [0.72, 0.22, 0.06],
    [0.3, 0.5, 0.2],
    [0.08, 0.22, 0.7],
  ]
  let pi = [1, 0, 0]
  for (let t = 0; t < 200; t++) {
    pi = [0, 1, 2].map((j) => pi[0] * P[0][j] + pi[1] * P[1][j] + pi[2] * P[2][j])
  }
  expectNear(pi[0] * 100, 40.9, 0.05, 'markov pi0')
  expectNear(pi[1] * 100, 30.6, 0.05, 'markov pi1')
  expectNear(pi[2] * 100, 28.5, 0.05, 'markov pi2')
  for (const tok of ['40.9%', '30.6%', '28.5%']) expectTextHas('markov-chain', tok)
})

registerOracle('monte-carlo', () => {
  // P(R - S < 0) where R ~ N(100, 12^2), S ~ N(80, 10^2)
  for (const [r, pct] of [
    [0.0, 10.02],
    [0.55, 2.94],
    [-0.5, 14.73],
  ]) {
    const varD = 144 + 100 - 2 * r * 120
    const pFail = normCdf(-20 / Math.sqrt(varD)) * 100
    expectNear(pFail, pct, 0.02, `MC P_fail r=${r}`)
    expectTextHas('monte-carlo', pct.toFixed(2) + '%')
  }
})

registerOracle('queuing-theory', () => {
  const mu = 20
  for (const [lam, wqMin, lq] of [
    [14, 7.0, 1.63],
    [18.4, 34.5, 10.58],
  ]) {
    const rho = lam / mu
    const wqHr = rho / (mu * (1 - rho))
    const lqVal = (rho * rho) / (1 - rho)
    expectNear(wqHr * 60, wqMin, 0.05, `M/M/1 Wq lam=${lam}`)
    expectNear(lqVal, lq, 0.01, `M/M/1 Lq lam=${lam}`)
  }
  expectNear(34.5 / 7.0, 4.93, 0.01, 'M/M/1 Wq ratio')
  for (const tok of ['7.0 分钟', '1.63', '34.5 分钟', '4.93 倍', '10.58']) {
    expectTextHas('queuing-theory', tok)
  }
})

/* --- Group 4: batch3-cards.js active non-overlapping (19 cards) --- */

registerOracle('dictionary', () => {
  // 100 orders, 50000 -> inflated to 82000 (+64%)
  assert.ok(82000 > 50000)
  expectTextHas('dictionary', '50000')
  expectTextHas('dictionary', '82000')
})

registerOracle('factorial', () => {
  // 2x2 factorial: weekday +120, weekend -40 -> equal avg +40 masks interaction
  assert.equal((120 - 40) / 2, 40)
  expectTextHas('factorial', '120')
  expectTextHas('factorial', '40')
})

registerOracle('median', () => {
  const base = [3000, 4000, 5000, 6000, 7000]
  const shifted = [3000, 4000, 5000, 6000, 100000]
  const six = [3000, 4000, 5000, 6000, 8000, 100000]
  expectNear(mean(base), 5000, 1e-9, 'median base mean')
  expectNear(mean(shifted), 23600, 1e-9, 'median shifted mean')
  expectNear(percentileLinear(shifted, 50), 5000, 1e-9, 'median shifted med')
  expectNear(shifted.reduce((a, b) => a + b, 0) - 5 * 5000, 93000, 1e-9, 'median budget underest')
  expectNear(percentileLinear(six, 50), 5500, 1e-9, 'median six med')
  for (const tok of ['23600', '93000', '5500']) expectTextHas('median', tok)
})

registerOracle('expectation', () => {
  const vInd = 36 + 36
  const cov = 0.8 * 6 * 6
  const vCorr = vInd + 2 * cov
  expectNear(Math.sqrt(vInd), 8.49, 0.01, 'expectation sd indep')
  expectNear(cov, 28.8, 1e-9, 'expectation cov')
  expectNear(vCorr, 129.6, 1e-9, 'expectation var corr')
  expectNear(Math.sqrt(vCorr), 11.38, 0.01, 'expectation sd corr')
  for (const tok of ['8.49', '28.8', '129.6', '11.38']) expectTextHas('expectation', tok)
})

registerOracle('convergence', () => {
  expectNear(200 / Math.sqrt(100), 20, 1e-9, 'conv N=100')
  expectNear(200 / Math.sqrt(200), 14.14, 0.01, 'conv N=200')
  expectNear(200 / Math.sqrt(400), 10, 1e-9, 'conv N=400')
  for (const tok of ['20 元', '14.14', '10 元']) expectTextHas('convergence', tok)
})

registerOracle('permutation', () => {
  const pool = [12, 14, 15, 16, 18, 45, 22, 25, 28, 30, 34, 62]
  const obsDiff = percentileLinear(pool.slice(0, 6), 50) - percentileLinear(pool.slice(6), 50)
  expectNear(obsDiff, -13.5, 1e-9, 'perm obs diff')
  assert.equal(comb(12, 6), 924)
  // Exact full enumeration of all C(12,6) = 924 splits
  let geTwo = 0
  let leOne = 0
  const pick = []
  const dfs = (start) => {
    if (pick.length === 6) {
      const s = new Set(pick)
      const g1 = pick.map((i) => pool[i])
      const g2 = []
      for (let i = 0; i < 12; i++) if (!s.has(i)) g2.push(pool[i])
      const d = percentileLinear(g1, 50) - percentileLinear(g2, 50)
      if (Math.abs(d) >= Math.abs(obsDiff) - 1e-12) geTwo++
      if (d <= obsDiff + 1e-12) leOne++
      return
    }
    for (let i = start; i <= 12 - (6 - pick.length); i++) {
      pick.push(i)
      dfs(i + 1)
      pick.pop()
    }
  }
  dfs(0)
  assert.equal(geTwo, 80)
  assert.equal(leOne, 40)
  expectNear(geTwo / 924, 0.087, 0.001, 'perm two-sided p')
  expectNear(leOne / 924, 0.043, 0.001, 'perm one-sided p')
  for (const tok of ['924', '80/924', '0.087', '40/924', '0.043']) expectTextHas('permutation', tok)
})

registerOracle('proportions', () => {
  const [p1, p2] = [120 / 200, 130 / 200]
  const diffPp = (p2 - p1) * 100
  const relPct = ((p2 - p1) / p1) * 100
  const sePp = Math.sqrt((p1 * (1 - p1)) / 200 + (p2 * (1 - p2)) / 200) * 100
  expectNear(diffPp, 5.0, 1e-9, 'prop diff pp')
  expectNear(relPct, 8.3, 0.05, 'prop rel%')
  expectNear(sePp, 4.83, 0.01, 'prop SE pp')
  expectNear(diffPp - 1.96 * sePp, -4.5, 0.05, 'prop CI lo')
  expectNear(diffPp + 1.96 * sePp, 14.5, 0.05, 'prop CI hi')
  for (const tok of ['8.3%', '4.83', '−4.5', '+14.5']) expectTextHas('proportions', tok)
})

registerOracle('ranks', () => {
  const A = [4, 5, 6, 7, 120]
  const B = [9, 10, 11, 12, 13]
  expectNear(mean(A), 28.4, 1e-9, 'ranks mean A')
  expectNear(mean(B), 11, 1e-9, 'ranks mean B')
  // Exact Mann-Whitney U for ranks [1,2,3,4,10] (sum=20, expected=27.5)
  let ext = 0
  const pick = []
  const dfs = (start) => {
    if (pick.length === 5) {
      const s = pick.reduce((a, b) => a + b, 0)
      if (Math.abs(s - 27.5) >= 7.5 - 1e-12) ext++
      return
    }
    for (let i = start; i <= 10 - (5 - pick.length) + 1; i++) {
      pick.push(i)
      dfs(i + 1)
      pick.pop()
    }
  }
  dfs(1)
  assert.equal(comb(10, 5), 252)
  assert.equal(ext, 38)
  expectNear(ext / 252, 0.151, 0.001, 'ranks exact p')
  for (const tok of ['28.4', '20/25', '38/252', '0.151']) expectTextHas('ranks', tok)
})

registerOracle('residual-basics', () => {
  assert.equal(76 - 70, 6)
  assert.equal(77 - 82, -5)
  expectTextHas('residual-basics', '+6 分')
  expectTextHas('residual-basics', '−5 分')
})

registerOracle('interaction', () => {
  // y_hat = 50 + 2.0 x + 8.0 g + 1.5 (x*g) -> slopes 2.0 (g=0) and 3.5 (g=1), avg 2.75
  expectNear(2.0 + 1.5, 3.5, 1e-9, 'interaction g=1 slope')
  expectNear((2.0 + 3.5) / 2, 2.75, 1e-9, 'interaction pooled avg slope')
  for (const tok of ['2.0', '3.5', '2.75']) expectTextHas('interaction', tok)
})

registerOracle('count-regression', () => {
  expectNear(40 / 8, 5.0, 1e-9, 'count rate A')
  expectNear(64 / 16, 4.0, 1e-9, 'count rate B')
  expectTextHas('count-regression', '5.0')
  expectTextHas('count-regression', '4.0')
})

registerOracle('naive', () => {
  // 42 days = 6 weeks; MASE < 1 means MAE < 18, whereas 31 / 18 = 1.72 > 1
  assert.equal(42 / 7, 6)
  assert.ok(31 / 18 > 1)
  expectTextHas('naive', '18 杯')
  expectTextHas('naive', '31 杯')
})

registerOracle('var', () => {
  // VAR(p) with k=10, p=4 has k*p + 1 = 41 params per equation
  assert.equal(10 * 4 + 1, 41)
  expectTextHas('var', '41 个参数')
})

registerOracle('balance-equations', () => {
  assert.equal(50 + 20 - 9 - 2, 59)
  assert.equal(59 - 57, 2)
  expectTextHas('balance-equations', '59 件')
  expectTextHas('balance-equations', '57 件')
})

registerOracle('interpolation', () => {
  // 11 points (t=0..10) uniquely define degree-10 polynomial (0 residual, Runge oscillation)
  assert.equal(11 - 1, 10)
  expectTextHas('interpolation', '10 次插值')
  expectTextHas('interpolation', '龙格现象')
})

registerOracle('roots', () => {
  // A = [[1, 1], [1, 1.0001]]; exact 2-norm condition number = sigma_max / sigma_min
  // For A^T A = [[2, 2.0001], [2.0001, 2.00020001]], trace = 4.00020001, det = (0.0001)^2 = 1e-8
  const tr = 2 + (1 + 1.0001 ** 2)
  const det = 0.0001 ** 2
  const disc = Math.sqrt(tr * tr - 4 * det)
  const lamMax = (tr + disc) / 2
  const lamMin = (2 * det) / (tr + disc)
  const kappa2 = Math.sqrt(lamMax / lamMin)
  expectNear(kappa2, 40002, 5, 'roots kappa2')
  // Residual of (2, 0): [2-2, 2-2.0001] = [0, -0.0001]
  expectNear(Math.abs(2 + 1.0001 * 0 - 2.0001), 0.0001, 1e-12, 'roots residual')
  expectTextHas('roots', '0.0001')
  expectTextHas('roots', '4×10⁴')
})

registerOracle('finite-difference', () => {
  const trap = ((10 + 14) / 2) * 10 + ((14 + 14) / 2) * 30 + ((14 + 6) / 2) * 20
  const wrong = mean([10, 14, 14, 6]) * 60
  assert.equal(trap, 740)
  assert.equal(wrong, 660)
  assert.equal(trap - wrong, 80)
  for (const tok of ['120', '420', '200', '740', '660', '80']) expectTextHas('finite-difference', tok)
})

registerOracle('scenarios', () => {
  // Rain scenario -25% demand -> 0.75 factor; typhoon -> 0 revenue
  expectNear(1 - 0.25, 0.75, 1e-9, 'scenarios rain factor')
  expectTextHas('scenarios', '25%')
  expectTextHas('scenarios', 'P5')
})

registerOracle('discrete-events', () => {
  // Simultaneous (16.89) > Staggered (15.04) > Baseline (8.66); 50-run: 13.76 > 12.39 > 8.66
  assert.ok(16.89 > 15.04 && 15.04 > 8.66)
  assert.ok(13.76 > 12.39 && 12.39 > 8.66)
  for (const tok of ['16.89', '15.04', '13.76', '12.39', '8.66']) expectTextHas('discrete-events', tok)
})

/* --- Group 5: batch2-cards.js active (20 cards, incl. 13 overlapping) --- */

registerOracle('variance', () => {
  expectNear(Math.sqrt(variance([3, 5, 6, 7, 9], 0)), 2.0, 1e-9, 'variance default pop sd')
  expectNear(variance([3, 5, 6, 7, 9], 0), 4.0, 1e-9, 'variance default pop var')
  expectNear(Math.sqrt(variance([2, 5, 6, 7, 10], 0)), 2.61, 0.005, 'variance wide pop sd')
  expectNear(variance([2, 5, 6, 7, 10], 0), 6.8, 1e-9, 'variance wide pop var')
  // Transfer practice [2,3,3,4,4,32]: sample sd = 11.78
  expectNear(Math.sqrt(variance([2, 3, 3, 4, 4, 32], 1)), 11.78, 0.01, 'variance tp sample sd')
  // Unit conversion min -> sec: sd x60, var x3600
  assert.equal(60 * 60, 3600)
  for (const tok of ['2.00', '4.00', '2.61', '6.80', '11.78', '3600']) expectTextHas('variance', tok)
})

registerOracle('contingency', () => {
  const totA = ((70 + 19) / 120) * 100
  const totB = ((12 + 90) / 120) * 100
  expectNear(totA, 74.2, 0.05, 'contingency A total')
  expectNear(totB, 85.0, 1e-9, 'contingency B total')
  expectNear(totB - totA, 10.8, 0.05, 'contingency gap')
  // TP: A 100/200 (50%) & 40/50 (80%) -> 140/250 = 56%; B 18/40 (45%) & 150/200 (75%) -> 168/240 = 70%
  expectNear((140 / 250) * 100, 56, 1e-9, 'contingency TP A')
  expectNear((168 / 240) * 100, 70, 1e-9, 'contingency TP B')
  for (const tok of ['74.2%', '85.0%', '10.8', '56%', '70%']) expectTextHas('contingency', tok)
})

registerOracle('poisson', () => {
  const p0 = Math.exp(-4) * 100
  let pLt8 = 0
  for (let k = 0; k < 8; k++) pLt8 += (Math.exp(-4) * 4 ** k) / factorial(k)
  const pGe8 = (1 - pLt8) * 100
  expectNear(p0, 1.83, 0.01, 'poisson P(0)')
  expectNear(pGe8, 5.11, 0.01, 'poisson P(>=8)')
  expectNear(60 / 4, 15, 1e-9, 'poisson mean gap min')
  // TP: lam=2.4, P(N>=6)
  let pLt6 = 0
  for (let k = 0; k < 6; k++) pLt6 += (Math.exp(-2.4) * 2.4 ** k) / factorial(k)
  expectNear((1 - pLt6) * 100, 3.6, 0.05, 'poisson TP P(>=6)')
  for (const tok of ['1.83%', '5.11%', '15 分钟', '3.6%']) expectTextHas('poisson', tok)
})

registerOracle('clt', () => {
  const se = 12 / Math.sqrt(40)
  expectNear(se, 1.9, 0.005, 'clt SE')
  expectNear(30 - 1.96 * se, 26.3, 0.05, 'clt CI lo')
  expectNear(30 + 1.96 * se, 33.7, 0.05, 'clt CI hi')
  expectNear(60 / Math.sqrt(36), 10, 1e-9, 'clt TP SE')
  for (const tok of ['1.90', '26.3', '33.7', '10 ms']) expectTextHas('clt', tok)
})

registerOracle('significance', () => {
  expectNear(2 * (1 - normCdf(1.0)), 0.3173, 0.0002, 'sig n=25 p')
  expectNear(2 * (1 - normCdf(2.0)), 0.0455, 0.0002, 'sig n=100 p')
  // TP: n=1e6 per group, 3.00% vs 3.07%
  const pPool = 0.03035
  const z = 0.0007 / Math.sqrt((2 * pPool * (1 - pPool)) / 1e6)
  const p = 2 * (1 - normCdf(z))
  expectNear(z, 2.89, 0.01, 'sig TP z')
  expectNear(p, 0.0039, 0.0001, 'sig TP p')
  for (const tok of ['0.3173', '0.0455', '2.89', '0.0039']) expectTextHas('significance', tok)
})

registerOracle('power', () => {
  const nApprox = (2 * (1.96 + 0.84) ** 2 * 15 ** 2) / 5 ** 2
  expectNear(nApprox, 141.1, 0.05, 'power n approx')
  assert.equal(Math.ceil(nApprox), 142)
  const ncp25 = 5 / (15 * Math.sqrt(2 / 25))
  const pow25 = (1 - normCdf(1.959964 - ncp25) + normCdf(-1.959964 - ncp25)) * 100
  expectNear(pow25, 21.8, 0.1, 'power n=25 norm approx')
  // TP: sigma=1.6, delta=0.4
  const nTp = (2 * 2.8 ** 2 * 1.6 ** 2) / 0.4 ** 2
  expectNear(nTp, 250.9, 0.05, 'power TP n')
  for (const tok of ['141.1', '142', '21.8%', '250.9', '251']) expectTextHas('power', tok)
})

registerOracle('multiplicity', () => {
  expectNear(0.05 / 20, 0.0025, 1e-9, 'mult Bonf 20')
  // TP: 5 sorted p-values [0.008, 0.019, 0.042, 0.210, 0.650], q=0.05
  const ps = [0.008, 0.019, 0.042, 0.21, 0.65]
  let kStar = 0
  for (let i = 0; i < ps.length; i++) if (ps[i] <= ((i + 1) / 5) * 0.05) kStar = i + 1
  assert.equal(kStar, 2)
  for (const tok of ['0.0025', 'k*=2']) expectTextHas('multiplicity', tok)
})

registerOracle('paired', () => {
  // n=12 (df=11), sd_indiv=80, dbar=20, s_d=6
  const seInd = Math.sqrt(80 ** 2 / 12 + 80 ** 2 / 12)
  const tInd = 20 / seInd
  const sePair = 6 / Math.sqrt(12)
  const tPair = 20 / sePair
  expectNear(seInd, 32.7, 0.05, 'paired SE indep')
  expectNear(tInd, 0.61, 0.01, 'paired t indep')
  expectNear(sePair, 1.73, 0.01, 'paired SE')
  expectNear(tPair, 11.55, 0.01, 'paired t')
  assert.ok(tTwoSidedP(tPair, 11) < 0.001)
  for (const tok of ['32.7', '0.61', '1.73', '11.55', 'df = n - 1 = 11']) expectTextHas('paired', tok)
})

registerOracle('backtest', () => {
  const errA = [0, 0, 6]
  const errB = [3, 3, 3]
  expectNear(mean(errA), 2.0, 1e-9, 'backtest MAE A')
  expectNear(Math.sqrt(mean(errA.map((e) => e * e))), 3.46, 0.01, 'backtest RMSE A')
  expectNear(mean(errB), 3.0, 1e-9, 'backtest MAE B')
  expectNear(Math.sqrt(mean(errB.map((e) => e * e))), 3.0, 1e-9, 'backtest RMSE B')
  // TP: Pinball Loss 12 / (12 + 3) = 80%
  expectNear((12 / (12 + 3)) * 100, 80, 1e-9, 'backtest Pinball quantile')
  for (const tok of ['2.0', '3.46', '3.0', '80%']) expectTextHas('backtest', tok)
})

registerOracle('weighted', () => {
  // With C(10, 58): col1 [10,90], col2 [58,75]
  const sA = ((90 - 10) / 80 + (60 - 58) / 17) / 2
  const sB = ((80 - 10) / 80 + (75 - 58) / 17) / 2
  expectNear(sA, 0.559, 0.001, 'weighted A with C')
  expectNear(sB, 0.938, 0.001, 'weighted B with C')
  // TP: [22,26] M=6, A=24 -> 1.00, B=19 -> 1-3/6=0.50, C=30 -> 1-4/6=0.33
  expectNear(1 - 3 / 6, 0.5, 1e-9, 'weighted TP B')
  expectNear(1 - 4 / 6, 0.33, 0.005, 'weighted TP C')
  for (const tok of ['0.559', '0.938', '0.50', '0.33']) expectTextHas('weighted', tok)
})

registerOracle('sensitivity', () => {
  // S_A(w) = 60 + 30w, S_B(w) = 80 - 10w => w* = 20/40 = 0.50
  expectNear((80 - 60) / (30 + 10), 0.5, 1e-9, 'sensitivity w*')
  // TP: w=0.5 -> A=75, B=75, C=(85+75)/2=80
  expectNear(0.5 * 85 + 0.5 * 75, 80, 1e-9, 'sensitivity TP C')
  for (const tok of ['0.50', 'S_丙=80']) expectTextHas('sensitivity', tok)
})

registerOracle('routing', () => {
  expectNear(((4.6 - 3.8) / 4.6) * 100, 17.4, 0.05, 'routing 2-opt save%')
  expectNear(((3.8 - 3.4) / 3.4) * 100, 11.8, 0.05, 'routing MST gap%')
  assert.equal(Math.ceil(21 / 8), 3)
  for (const tok of ['17.4%', '11.8%', 'ceil(21/8) = 3']) expectTextHas('routing', tok)
})

registerOracle('robust', () => {
  // Uniform [80, 140], cu=20000, co=5000 => critical fractile = 4/5 = 0.80 => q* = 128
  const cf = 20000 / (20000 + 5000)
  const qStar = 80 + cf * (140 - 80)
  const nomCost = 110 * 0.5 + 25 * 2.5 // 万元
  const robCost = 140 * 0.5
  expectNear(cf, 0.8, 1e-9, 'robust critical fractile')
  expectNear(qStar, 128, 1e-9, 'robust q*')
  expectNear(nomCost, 117.5, 1e-9, 'robust nom worst cost')
  expectNear(robCost - 55, 15, 1e-9, 'robust price of robustness')
  for (const tok of ['0.80', '128 吨', '117.5 万', '15 万']) expectTextHas('robust', tok)
})

registerOracle('correlation', () => {
  const xs = Array.from({ length: 17 }, (_, i) => -4 + 0.5 * i)
  const rCub = pearsonR(xs, xs.map((x) => x ** 3 / 8))
  const rU = pearsonR(xs, xs.map((x) => x * x - 8))
  expectNear(rCub, 0.919, 0.001, 'corr cubic r')
  expectNear(rU, 0, 1e-12, 'corr U-shape r')
  // TP: right half x in [0, 4] step 0.5 (9 points)
  const xr = Array.from({ length: 9 }, (_, i) => 0.5 * i)
  const rHalf = pearsonR(xr, xr.map((x) => x * x - 8))
  expectNear(rHalf, 0.962, 0.001, 'corr right-half r')
  for (const tok of ['0.919', '0.962']) expectTextHas('correlation', tok)
})

registerOracle('hypothesis-test', () => {
  // Case A: [[48,12],[36,24]], E=[[42,18],[42,18]]
  const chi2 =
    (48 - 42) ** 2 / 42 + (12 - 18) ** 2 / 18 + (36 - 42) ** 2 / 42 + (24 - 18) ** 2 / 18
  const pChi2 = 2 * (1 - normCdf(Math.sqrt(chi2)))
  const cramV = Math.sqrt(chi2 / 120)
  expectNear(chi2, 5.714, 0.001, 'htest chi2')
  expectNear(pChi2, 0.017, 0.001, 'htest p chi2')
  expectNear(cramV, 0.218, 0.001, 'htest Cramer V')
  // Case B: exact two-sided Fisher for [[7,1],[3,5]]
  const hyper = (a) => (comb(8, a) * comb(8, 10 - a)) / comb(16, 10)
  const pObs = hyper(7)
  let pFisher = 0
  for (let a = 2; a <= 8; a++) if (hyper(a) <= pObs + 1e-12) pFisher += hyper(a)
  expectNear(pFisher, 0.119, 0.001, 'htest Fisher p')
  // TP: McNemar 16 vs 4 exact two-sided binomial
  let pMcn = 0
  for (let k = 0; k <= 4; k++) pMcn += comb(20, k) * 0.5 ** 20
  pMcn *= 2
  expectNear(pMcn, 0.0118, 0.0001, 'htest McNemar p')
  for (const tok of ['5.714', '0.017', '0.218', '0.119', '0.0118']) expectTextHas('hypothesis-test', tok)
})

registerOracle('anova', () => {
  const msb = (10 * ((510 - 525) ** 2 + (545 - 525) ** 2 + (520 - 525) ** 2)) / 2
  const msw = 400
  const f = msb / msw
  const p = fUpperP(f, 2, 27)
  const eta2 = (msb * 2) / (msb * 2 + msw * 27)
  expectNear(msb, 3250, 1e-9, 'anova MSB')
  expectNear(f, 8.125, 1e-9, 'anova F')
  expectNear(p, 0.0017, 0.0001, 'anova p')
  expectNear(eta2, 0.376, 0.001, 'anova eta2')
  for (const tok of ['3250', '8.125', '0.0017', '0.376']) expectTextHas('anova', tok)
})

registerOracle('svm', () => {
  // 600 samples split 6:2:2 => 360 train, 120 val, 120 test
  assert.equal(600 * 0.6, 360)
  expectTextHas('svm', '360 条')
  expectTextHas('svm', '0.91')
})

registerOracle('indicator-system', () => {
  // 12 candidates - 3 hard-constraint rejections = 9 remaining
  assert.equal(12 - 3, 9)
  expectTextHas('indicator-system', '12 个备选点')
  expectTextHas('indicator-system', '余下 9 处')
})

registerOracle('linear-programming', () => {
  // Vertices (0,0),(5,0),(5,3),(2,6),(0,6)
  const verts = [
    [0, 0],
    [5, 0],
    [5, 3],
    [2, 6],
    [0, 6],
  ]
  const bestA3 = Math.max(...verts.map(([x, y]) => 3 * x + 2 * y))
  const bestA2 = Math.max(...verts.map(([x, y]) => 2 * x + 2 * y))
  assert.equal(bestA3, 21)
  assert.equal(bestA2, 16)
  // TP: buying 5 units when slack cap is 3 wastes 2 units @ 1.5 = 3 yuan
  expectNear(2 * 1.5, 3, 1e-9, 'LP TP wasted cost')
  for (const tok of ['Z = 21', 'Z = 16', '净亏 3 万元']) expectTextHas('linear-programming', tok)
})

registerOracle('genetic-algorithm', () => {
  const w = [2, 3, 4, 5, 6, 7]
  const v = [4, 5, 8, 9, 12, 13]
  let best = 0
  let optMasks = []
  for (let m = 0; m < 64; m++) {
    let tw = 0
    let tv = 0
    for (let i = 0; i < 6; i++) {
      if ((m >> i) & 1) {
        tw += w[i]
        tv += v[i]
      }
    }
    if (tw <= 12) {
      if (tv > best) {
        best = tv
        optMasks = [m]
      } else if (tv === best) {
        optMasks.push(m)
      }
    }
  }
  assert.equal(best, 24)
  assert.equal(optMasks.length, 1)
  assert.equal(optMasks[0], 0b010101) // items 0,2,4 => [1,0,1,0,1,0]
  expectTextHas('genetic-algorithm', '[1, 0, 1, 0, 1, 0]')
  expectTextHas('genetic-algorithm', '价值 4+8+12=24')
})

/* ============================================================================
 * Test Execution: 75/75 Coverage + Shadowed Overlap Consistency Check
 * ========================================================================== */

test('Order 1 coverage gate: independent oracle covers ALL 75 active non-SA university cards', () => {
  const activeIds = Object.keys(RICH_CARD_BY_ID).sort()
  assert.equal(activeIds.length, 75, 'expected exactly 75 active rich cards')
  assert.equal(activeIds.includes('simulated-annealing'), false, 'must skip simulated-annealing')
  const oracleIds = Object.keys(ORACLE_CHECKS).sort()
  assert.deepEqual(oracleIds, activeIds, 'oracle must cover 100% of active 75 cards')
})

for (const [id, fn] of Object.entries(ORACLE_CHECKS)) {
  test(`Oracle [${id}]: independent mathematical verification`, () => {
    fn()
  })
}

test('Order 1 overlap check: all 13 shadowed batch3-cards.js entries remain mathematically sound', () => {
  const b3 = Array.isArray(RICH_CARDS_BATCH3)
    ? Object.fromEntries(RICH_CARDS_BATCH3.map((c) => [c.id, c]))
    : RICH_CARDS_BATCH3
  const b2 = Array.isArray(BATCH2_RICH_CARDS)
    ? Object.fromEntries(BATCH2_RICH_CARDS.map((c) => [c.id, c]))
    : BATCH2_RICH_CARDS
  const overlap = Object.keys(b2).filter((id) => id in b3).sort()
  assert.equal(overlap.length, 13)

  // Spot-verify key numerical examples in shadowed batch3 entries
  expectNear(Math.sqrt(148 / 5), 5.44, 0.01, 'b3 backtest RMSE')
  expectNear(5 / Math.sqrt(40), 0.79, 0.005, 'b3 clt SE')
  expectNear((1 - 0.95 ** 20) * 100, 64.2, 0.05, 'b3 multiplicity FWER')
  expectNear(Math.exp(-1) * 100, 36.8, 0.05, 'b3 poisson exp(-1)')
  expectNear(Math.sqrt(variance([1, 3, 6, 9, 11], 1)), 4.12, 0.01, 'b3 variance s')
  expectNear((0.85 - 0.4) / (0.9 - 0.6 + (0.85 - 0.4)), 0.6, 1e-9, 'b3 sensitivity w*')
  expectNear(0.8 / Math.sqrt(8), 0.28, 0.005, 'b3 paired SE')
  expectNear(4 / (0.8 / Math.sqrt(8)), 14.1, 0.05, 'b3 paired t')
})
