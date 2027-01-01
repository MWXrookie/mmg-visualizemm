/**
 * 独立 Python 3 + NumPy 跨语言数值交叉验算门禁（零复用前端 JS 逻辑）
 * 验证中学拟合引擎（OLS 一次/二次/指数/幂函数 + 留出检验 MAE/RMSE/R²）与
 * 课标微实验（池塘极坐标精确面积积分、M/M/c Erlang-C、辛普森加权）的数值精度。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

import { evaluateSimpsonState, SIMPSON_PRESETS } from '../web/src/secondary/labs/labsMath.js'
import { POND_EXACT_AREA_RATIO, computeMMcMetrics } from '../web/src/secondary/labs/labsMathExtra.js'
import { MODEL_FAMILIES, fitModelToTrainingRows, computeModelEvaluation } from '../web/src/secondary/explorer/explorerMath.js'
import {
  SECONDARY_CASES,
  initialParams,
  tideHeight,
  tieredWaterBill,
  linearGrowth,
  exponentialGrowth,
  commuteOptionTime,
  commuteIntersections,
  newtonCooling,
  linearCooling,
  COMMUTE_OPTIONS,
} from '../web/src/secondary/workbench/cases.js'

function detectPythonWithNumpy() {
  for (const cmd of ['py', 'python3', 'python']) {
    const res = spawnSync(cmd, ['-c', 'import numpy; print("OK")'], { encoding: 'utf8', timeout: 5000 })
    if (res.status === 0 && (res.stdout || '').trim() === 'OK') return cmd
  }
  return null
}

const PY_CMD = detectPythonWithNumpy()

const ORACLE_PY = `
import json, math, sys
import numpy as np

data = json.loads(sys.stdin.read())
errs = []

def chk(name, act, exp, tol):
    if act is None or not (math.isfinite(act) and math.isfinite(exp)):
        errs.append(f"{name}: non-finite actual={act} expected={exp}")
    elif abs(act - exp) > tol:
        errs.append(f"{name}: actual={act} expected={exp} diff={abs(act-exp):.3e} > {tol:.1e}")

train = [r for r in data["rows"] if not r.get("holdout")]
hold = [r for r in data["rows"] if r.get("holdout")]
tx = np.array([r["x"] for r in train], dtype=float)
ty = np.array([r["y"] for r in train], dtype=float)
hx = np.array([r["x"] for r in hold], dtype=float)
hy = np.array([r["y"] for r in hold], dtype=float)

la, lb = np.polyfit(tx, ty, 1)
chk("fit.linear.a", data["fits"]["linear"]["a"], float(la), 1e-4)
chk("fit.linear.b", data["fits"]["linear"]["b"], float(lb), 1e-4)

qa, qb, qc = np.polyfit(tx, ty, 2)
qh = -qb / (2.0 * qa)
qc_v = qc - qa * (qh ** 2)
chk("fit.quadratic.a", data["fits"]["quadratic"]["a"], float(qa), 1e-3)
chk("fit.quadratic.h", data["fits"]["quadratic"]["h"], float(qh), 1e-3)
chk("fit.quadratic.c", data["fits"]["quadratic"]["c"], float(qc_v), 1e-3)

es, ei = np.polyfit(tx, np.log(ty), 1)
chk("fit.exponential.y0", data["fits"]["exponential"]["y0"], float(math.exp(ei)), 1e-3)
chk("fit.exponential.r", data["fits"]["exponential"]["r"], float(math.exp(es) - 1.0), 1e-4)

pb, lpa = np.polyfit(np.log(tx), np.log(ty), 1)
chk("fit.power.a", data["fits"]["power"]["a"], float(math.exp(lpa)), 1e-2)
chk("fit.power.b", data["fits"]["power"]["b"], float(pb), 1e-3)

ls = data["eval"]["summary"]["linear"]
pt = data["fits"]["linear"]["a"] * tx + data["fits"]["linear"]["b"]
ph = data["fits"]["linear"]["a"] * hx + data["fits"]["linear"]["b"]
r2 = float(1.0 - np.sum((ty - pt) ** 2) / np.sum((ty - np.mean(ty)) ** 2))
chk("eval.linear.calMad", ls["calibrationMad"], float(np.mean(np.abs(ty - pt))), 1e-6)
chk("eval.linear.calRmse", ls["calibrationRmse"], float(np.sqrt(np.mean((ty - pt) ** 2))), 1e-6)
chk("eval.linear.calR2", ls["calibrationR2"], r2, 1e-6)
chk("eval.linear.holdMad", ls["holdoutMad"], float(np.mean(np.abs(hy - ph))), 1e-6)
chk("eval.linear.holdRmse", ls["holdoutRmse"], float(np.sqrt(np.mean((hy - ph) ** 2))), 1e-6)

th = np.linspace(0.0, 2.0 * math.pi, 100001)
rad = 0.34 + 0.08 * np.cos(2 * th) + 0.05 * np.sin(3 * th) - 0.03 * np.cos(5 * th)
pond_ref = float(0.5 * np.trapezoid(rad ** 2, th))
chk("pond.exactAreaRatio", data["pondExactAreaRatio"], pond_ref, 1e-10)

for row in data["queue"]:
    lam, mu, c = row["lambda"], row["mu"], row["c"]
    a = lam / mu
    rho = a / c
    s = sum((a ** k) / math.factorial(k) for k in range(c))
    last = (a ** c) / (math.factorial(c) * (1.0 - rho))
    p0 = 1.0 / (s + last)
    lq = (last * p0) * rho / (1.0 - rho)
    wq = lq / lam
    chk(f"queue.rho({lam},{mu},{c})", row["res"]["rho"], rho, 1e-4)
    chk(f"queue.wq({lam},{mu},{c})", row["res"]["wq"], wq, 1e-3)
    chk(f"queue.lq({lam},{mu},{c})", row["res"]["lq"], lq, 1e-3)

for row in data["simpson"]:
    p = row["params"]
    ca = (p["shareA2"] / 100.0) * p["rateAdvA"] + (1.0 - p["shareA2"] / 100.0) * p["rateBaseA"]
    cb = (p["shareB2"] / 100.0) * p["rateAdvB"] + (1.0 - p["shareB2"] / 100.0) * p["rateBaseB"]
    chk(f"simpson.A({row['id']})", row["res"]["rates"]["combinedAExact"], ca, 1e-9)
    chk(f"simpson.B({row['id']})", row["res"]["rates"]["combinedBExact"], cb, 1e-9)

if errs:
    print("\\n".join(errs), file=sys.stderr)
    sys.exit(1)
print("PY_ORACLE_OK")
`

test('独立 Python + NumPy 跨语言数值对账：中学拟合引擎与微实验算法误差严格受控', { skip: !PY_CMD }, () => {
  const rows = [
    { x: 1, y: 5.2, holdout: false },
    { x: 2, y: 9.8, holdout: false },
    { x: 3, y: 16.5, holdout: false },
    { x: 4, y: 25.1, holdout: false },
    { x: 5, y: 36.0, holdout: false },
    { x: 6, y: 49.4, holdout: true },
  ]
  const fits = {}
  for (const m of MODEL_FAMILIES) {
    const f = fitModelToTrainingRows(m.id, rows)
    if (f.ok && f.params) fits[m.id] = f.params
  }
  const payload = {
    rows,
    fits,
    eval: computeModelEvaluation(rows, Object.keys(fits), fits),
    pondExactAreaRatio: POND_EXACT_AREA_RATIO,
    queue: [
      [4.2, 2.5, 3],
      [6.0, 2.5, 3],
      [7.1, 2.5, 3],
      [7.1, 2.5, 4],
    ].map(([lambda, mu, c]) => ({ lambda, mu, c, res: computeMMcMetrics(lambda, mu, c) })),
    simpson: SIMPSON_PRESETS.map((p) => ({ id: p.id, params: p.params, res: evaluateSimpsonState(p.params) })),
  }

  const run = spawnSync(PY_CMD, ['-c', ORACLE_PY], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 15000,
  })
  assert.equal(run.status, 0, `Python 跨语言对账失败:\n${run.stderr}`)
  assert.match(run.stdout, /PY_ORACLE_OK/)
})

const CASES_ORACLE_PY = `
import json, math, sys
from fractions import Fraction

data = json.loads(sys.stdin.read())
errs = []

def r2(v):
    # JS Math.round(v * 100) / 100 (round half toward +inf)
    return math.floor(v * 100.0 + 0.5) / 100.0

def chk(name, act, exp, tol=1e-9):
    if act is None or not (math.isfinite(act) and math.isfinite(exp)):
        errs.append(f"{name}: non-finite actual={act} expected={exp}")
    elif abs(act - exp) > tol:
        errs.append(f"{name}: actual={act} expected={exp} diff={abs(act-exp):.3e}")

# 1. junior-purchase: exact piecewise fractions
for row in data["purchase"]:
    q = Fraction(str(row["q"]))
    ea = float(4 * q)
    eb = float(3 * q + 30)
    ec = float(Fraction(18, 5) * min(q, 20) + 2 * max(q - 20, 0))
    by_id = {p["id"]: p["cost"] for p in row["res"]["plans"]}
    chk(f"purchase.a({q})", by_id["a"], r2(ea), 1e-6)
    chk(f"purchase.b({q})", by_id["b"], r2(eb), 1e-6)
    chk(f"purchase.c({q})", by_id["c"], r2(ec), 1e-6)

# 2. junior-water: 3-tier piecewise fractions (including 0, 18, 30 boundaries)
for row in data["water"]:
    u = Fraction(str(row["u"]))
    t1 = min(u, 18)
    t2 = max(Fraction(0), min(u, 30) - 18)
    t3 = max(Fraction(0), u - 30)
    tot = float(3 * t1 + Fraction(9, 2) * t2 + 6 * t3)
    chk(f"water.total({u})", row["res"]["total"], r2(tot), 1e-6)
    if u > 0:
        chk(f"water.avg({u})", row["res"]["average"], r2(tot / float(u)), 1e-2)

# 3. junior-commute: option times + exact pairwise intersections
for row in data["commute"]:
    d = Fraction(str(row["d"]))
    w = Fraction(str(row["w"]))
    exp_walk = float(12 * d)
    exp_bike = float(4 + 4 * d)
    exp_bus = float(6 + w + Fraction(5, 2) * d)
    by_id = {o["id"]: o["total"] for o in row["options"]}
    chk(f"commute.walk({d},{w})", by_id["walk"], r2(exp_walk), 1e-6)
    chk(f"commute.bike({d},{w})", by_id["bike"], r2(exp_bike), 1e-6)
    chk(f"commute.bus({d},{w})", by_id["bus"], r2(exp_bus), 1e-6)
    # intersections: walk=bike at 0.5km, walk=bus at (6+w)/9.5, bike=bus at (2+w)/1.5
    exp_ix = {
        "walk-bike": float(Fraction(1, 2)),
        "walk-bus": float((6 + w) / Fraction(19, 2)),
        "bike-bus": float((2 + w) / Fraction(3, 2)),
    }
    for ix in row["intersections"]:
        chk(f"commute.ix.{ix['id']}({w})", ix["distance"], r2(exp_ix[ix["id"]]), 1e-2)

# 4. senior-tide: cosine model + holdout residuals
for row in data["tide"]:
    p = row["params"]
    for obs in row["res"]["rows"]:
        pred = p["mean"] + p["amplitude"] * math.cos(2.0 * math.pi * (obs["t"] - p["peak"]) / p["period"])
        chk(f"tide.pred(t={obs['t']})", obs["predicted"], r2(pred), 1e-2)
        chk(f"tide.diff(t={obs['t']})", obs["diff"], r2(pred - obs["h"]), 1e-2)

# 5. senior-growth: linear + exponential + extrapolation flag
for row in data["growth"]:
    p = row["params"]
    for obs in row["res"]["rows"]:
        lin = p["y0"] + p["k"] * obs["t"]
        expv = p["y0"] * ((1.0 + p["r"] / 100.0) ** obs["t"])
        chk(f"growth.lin(t={obs['t']})", obs["linear"], r2(lin), 1e-2)
        chk(f"growth.exp(t={obs['t']})", obs["exponential"], r2(expv), 1e-2)
    fc = row["res"]["forecast"]
    if fc["extrapolated"] != (p["forecastAt"] > 10 or p["forecastAt"] < 0):
        errs.append(f"growth.extrapolated mismatch at {p['forecastAt']}")

# 6. senior-cooling: Newton exponential cooling vs linear cooling
for row in data["cooling"]:
    p = row["params"]
    t_env = p.get("tEnv", 22)
    for obs in row["res"]["rows"]:
        newt = t_env + (p["t0"] - t_env) * math.exp(-p["k"] * obs["t"])
        lin = p["t0"] - p["m"] * obs["t"]
        chk(f"cooling.newton(t={obs['t']})", obs["newton"], r2(newt), 1e-2)
        chk(f"cooling.linear(t={obs['t']})", obs["linear"], r2(lin), 1e-2)

if errs:
    print("\\n".join(errs), file=sys.stderr)
    sys.exit(1)
print("CASES_ORACLE_OK")
`

test('独立 Python 分数/解析对账：中学 6 个课堂案例数值与非法输入拦截全部一致', { skip: !PY_CMD }, () => {
  const byId = Object.fromEntries(SECONDARY_CASES.map((c) => [c.id, c]))
  // 异常输入拦截硬断言（按《中学建模工作台首版设计》验收项）
  assert.equal(tideHeight({ mean: 2, amplitude: 0.8, period: 0, peak: 4 }, 2), null)
  assert.equal(tideHeight({ mean: 2, amplitude: 0.8, period: -12, peak: 4 }, 2), null)
  assert.equal(tieredWaterBill(-1), null)
  assert.equal(tieredWaterBill(Number.NaN), null)
  assert.equal(exponentialGrowth({ y0: 120, r: -100 }, 2), null)
  assert.equal(commuteOptionTime(COMMUTE_OPTIONS[0], -1, 4), null)
  assert.equal(commuteOptionTime(COMMUTE_OPTIONS[2], 4, -2), null)
  assert.equal(newtonCooling({ tEnv: 22, t0: 90, k: -0.01 }, 10), null)
  assert.equal(newtonCooling({ tEnv: 22, t0: 90, k: 0.02 }, -1), null)
  assert.equal(linearCooling({ t0: 90, m: 1.2 }, -1), null)

  const payload = {
    purchase: [0, 10, 20, 25, 40].map((q) => ({
      q,
      res: byId['junior-purchase'].compute({ ...initialParams(byId['junior-purchase']), quantity: q }),
    })),
    water: [0, 12, 18, 24, 30, 38.5].map((u) => ({ u, res: tieredWaterBill(u) })),
    commute: [
      { d: 0.5, w: 4 },
      { d: 3.2, w: 6 },
      { d: 5.5, w: 2 },
    ].map(({ d, w }) => ({
      d,
      w,
      options: COMMUTE_OPTIONS.map((o) => commuteOptionTime(o, d, w)),
      intersections: commuteIntersections(w, 8),
    })),
    tide: [
      initialParams(byId['senior-tide']),
      { ...initialParams(byId['senior-tide']), period: 12.4, peak: 4.2, amplitude: 0.85 },
    ].map((params) => ({ params, res: byId['senior-tide'].compute(params) })),
    growth: [
      initialParams(byId['senior-growth']),
      { ...initialParams(byId['senior-growth']), forecastAt: 14, r: 22 },
      { ...initialParams(byId['senior-growth']), forecastAt: 6, r: 18 },
    ].map((params) => ({ params, res: byId['senior-growth'].compute(params) })),
    cooling: [
      initialParams(byId['senior-cooling']),
      { ...initialParams(byId['senior-cooling']), k: 0.025, m: 1.1 },
    ].map((params) => ({ params, res: byId['senior-cooling'].compute(params) })),
  }

  const run = spawnSync(PY_CMD, ['-c', CASES_ORACLE_PY], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 15000,
  })
  assert.equal(run.status, 0, `中学 6 案例 Python 对账失败:\n${run.stderr}`)
  assert.match(run.stdout, /CASES_ORACLE_OK/)
})
