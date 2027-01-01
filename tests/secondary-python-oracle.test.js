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
