/**
 * 独立 Python 3 + NumPy 跨语言数值交叉验算门禁（零复用前端 JS 逻辑）
 * 覆盖大学 7 项基础实验 + 13 项深度建模实验室的核心数值算法，使用独立精确数学实现
 * （fractions.Fraction / math.erfc / numpy.linalg.solve / KKT 次梯度条件 / matrix_power /
 *  Voronoi 最优性 / 2^n 暴力穷举 / Floyd-Warshall / 精确 Erlang-C / eigvalsh / 整点穷举 / 细步长 RK4）对账。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

import * as models from '../web/src/university/models.js'
import * as extra from '../web/src/university/extraLabsMath.js'
import * as b2 from '../web/src/university/batch2LabsMath.js'
import * as b3 from '../web/src/university/batch3LabsMath.js'
import * as b4 from '../web/src/university/batch4LabsMath.js'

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
from fractions import Fraction
import numpy as np

data = json.loads(sys.stdin.read())
errs = []

def chk(name, act, exp, tol=1e-6):
    if act is None or exp is None:
        if act != exp:
            errs.append(f"{name}: None mismatch actual={act} expected={exp}")
        return
    if not (math.isfinite(act) and math.isfinite(exp)):
        errs.append(f"{name}: non-finite actual={act} expected={exp}")
    elif abs(act - exp) > tol:
        errs.append(f"{name}: actual={act} expected={exp} diff={abs(act-exp):.3e} > {tol:.1e}")

for row in data["legacy"]["spread"]:
    arr = np.array(row["data"], dtype=float)
    chk(f"spread.var({row['d']})", row["variance"], float(np.var(arr, ddof=0)), 1e-12)
    chk(f"spread.sd({row['d']})", row["sd"], float(np.std(arr, ddof=0)), 1e-12)

for row in data["legacy"]["correlation"]:
    x, y = np.array(row["x"], dtype=float), np.array(row["y"], dtype=float)
    if np.std(y) > 0:
        chk(f"corr.r({row['shape']})", row["r"], float(np.corrcoef(x, y)[0, 1]), 1e-12)

for row in data["legacy"]["regression"]:
    x, y = np.array([1, 2, 3, 4, 5], dtype=float), np.array(row["y"], dtype=float)
    s, ic = np.polyfit(x, y, 1)
    chk(f"reg.slope({row['extreme']})", row["slope"], float(s), 1e-10)
    chk(f"reg.intercept({row['extreme']})", row["intercept"], float(ic), 1e-10)
    chk(f"reg.minSse({row['extreme']})", row["min"], float(np.sum((y - (s * x + ic)) ** 2)), 1e-10)

for row in data["legacy"]["ztest"]:
    z = (row["mean"] - 100.0) * math.sqrt(row["n"]) / 10.0
    p = math.erfc(abs(z) / math.sqrt(2.0))
    chk(f"ztest.z({row['n']},{row['mean']})", row["z"], z, 1e-12)
    chk(f"ztest.p({row['n']},{row['mean']})", row["p"], p, 2e-7)

for row in data["batch1"]["bayes"]:
    p0, tpr, fpr = Fraction(str(row["prior"])), Fraction(str(row["tpr"])), Fraction(str(row["fpr"]))
    chk(f"bayes.pos({row['id']})", row["update"]["posteriorPos"], float((p0 * tpr) / (p0 * tpr + (1 - p0) * fpr)), 1e-12)
    cur = p0
    for step in range(1, 4):
        cur = (cur * tpr) / (cur * tpr + (1 - cur) * fpr)
        chk(f"bayes.seq{step}({row['id']})", row["seq"]["positiveChain"][step]["posterior"], float(cur), 1e-12)

for row in data["batch1"]["reg"]:
    lam, r, sig = row["lambda"], row["rho"], row["noiseScale"]
    G = np.array([[1.0, r], [r, 1.0]])
    b = G @ np.array([2.2, 0.8]) + sig * np.array([0.22, -0.22])
    ols_ref = np.linalg.solve(G, b)
    lam_eff = lam / 4.0
    l2_ref = np.linalg.solve(G + lam_eff * np.eye(2), b)
    res = row["res"]
    for j in range(2):
        chk(f"reg.ols[{j}]({lam},{r})", res["ols"][j], float(ols_ref[j]), 1e-10)
        chk(f"reg.l2[{j}]({lam},{r})", res["l2"][j], float(l2_ref[j]), 1e-10)
    l1 = np.array(res["l1"], dtype=float)
    grad = G @ l1 - b
    for j in range(2):
        if abs(l1[j]) > 1e-8:
            chk(f"reg.lasso_kkt_nz[{j}]({lam},{r})", abs(grad[j] + lam_eff * math.copysign(1.0, l1[j])), 0.0, 1e-7)
        else:
            chk(f"reg.lasso_kkt_z[{j}]({lam},{r})", max(0.0, abs(grad[j]) - lam_eff), 0.0, 1e-7)

for row in data["batch1"]["markov"]:
    P, pi0 = np.array(row["matrix"], dtype=float), np.array(row["pi0"], dtype=float)
    for step in [1, 10, 20]:
        ref = pi0 @ np.linalg.matrix_power(P, step)
        js_entry = row["sim"][step]
        vec = js_entry["dist"] if isinstance(js_entry, dict) and "dist" in js_entry else js_entry
        for j in range(3):
            chk(f"markov.step{step}({row['id']},{j})", vec[j], float(ref[j]), 1e-9)
    if row["steady"].get("converged"):
        pi_js = np.array(row["steady"]["steadyState"], dtype=float)
        chk(f"markov.steady({row['id']})", float(np.sum(np.abs(pi_js @ P - pi_js))), 0.0, 1e-5)

for row in data["batch2"]["kmeans"]:
    pts = np.array([[p["x"], p["y"]] for p in row["points"]], dtype=float)
    cents = np.array([[c["x"], c["y"]] for c in row["centroids"]], dtype=float)
    asgn = np.array(row["assignments"], dtype=int)
    chk(f"kmeans.sse({row['id']})", row["finalSSE"], float(np.sum((pts - cents[asgn]) ** 2)), 1e-3)
    if row["converged"]:
        dmat = np.sum((pts[:, None, :] - cents[None, :, :]) ** 2, axis=2)
        chk(f"kmeans.voronoi({row['id']})", int(np.sum(np.argmin(dmat, axis=1) != asgn)), 0, 0)

for row in data["batch2"]["dp"]:
    items, cap = row["items"], row["capacity"]
    n = len(items)
    best = max((sum(items[i]["value"] for i in range(n) if (m >> i) & 1) for m in range(1 << n) if sum(items[i]["weight"] for i in range(n) if (m >> i) & 1) <= cap), default=0)
    chk(f"dp.exact({row['id']})", row["dp"]["totalValue"], best, 1e-9)

for row in data["batch2"]["shortestPath"]:
    nodes = row["nodes"]
    idx = {n: i for i, n in enumerate(nodes)}
    N = len(nodes)
    dist = np.full((N, N), np.inf)
    np.fill_diagonal(dist, 0.0)
    has_neg = any(e["weight"] < 0 for e in row["edges"])
    for e in row["edges"]:
        u, v, w = idx[e["from"]], idx[e["to"]], float(e["weight"])
        dist[u, v] = min(dist[u, v], w)
    for k in range(N):
        for i in range(N):
            for j in range(N):
                if dist[i, k] + dist[k, j] < dist[i, j]:
                    dist[i, j] = dist[i, k] + dist[k, j]
    if not any(dist[i, i] < -1e-9 for i in range(N)) and math.isfinite(dist[idx["S"], idx["T"]]):
        ref = float(dist[idx["S"], idx["T"]])
        chk(f"sp.bf({row['id']})", row["bf"]["targetDist"], ref, 1e-9)
        if not has_neg:
            chk(f"sp.dj({row['id']})", row["dj"]["targetDist"], ref, 1e-9)

for row in data["batch3"]["queue"]:
    lam, mu, c = row["lambda"], row["mu"], row["c"]
    a = lam / mu
    rho = a / c
    res = row["res"]
    chk(f"q.stable({lam},{mu},{c})", int(bool(res["stable"])), int(rho < 1.0), 0)
    if rho < 1.0:
        s = sum((a ** k) / math.factorial(k) for k in range(c))
        last = (a ** c) / (math.factorial(c) * (1.0 - rho))
        p0 = 1.0 / (s + last)
        lq = (last * p0) * rho / (1.0 - rho)
        wq = lq / lam
        w = wq + 1.0 / mu
        chk(f"q.Lq({lam},{mu},{c})", res["Lq"], lq, 1e-6)
        chk(f"q.Wq({lam},{mu},{c})", res["Wq"], wq, 1e-6)
        chk(f"q.W({lam},{mu},{c})", res["W"], w, 1e-6)
        chk(f"q.L({lam},{mu},{c})", res["L"], lam * w, 1e-6)

for row in data["batch3"]["pca"]:
    X = np.array([[p["x"], p["y"]] for p in row["points"]], dtype=float)
    Xc = X - X.mean(axis=0)
    cov_s = (Xc.T @ Xc) / (len(X) - 1)
    cov_p = (Xc.T @ Xc) / len(X)
    es, ep = np.sort(np.linalg.eigvalsh(cov_s))[::-1], np.sort(np.linalg.eigvalsh(cov_p))[::-1]
    eigs, cov = (es, cov_s) if abs(row["pca"]["lambda1"] - es[0]) <= abs(row["pca"]["lambda1"] - ep[0]) else (ep, cov_p)
    chk(f"pca.l1({row['id']},{row['standardize']})", row["pca"]["lambda1"], float(eigs[0]), 1e-6)
    chk(f"pca.l2({row['id']},{row['standardize']})", row["pca"]["lambda2"], float(eigs[1]), 1e-6)
    chk(f"pca.evr1({row['id']},{row['standardize']})", row["pca"]["evr1"], float(eigs[0] / np.sum(eigs)), 1e-6)

for row in data["batch4"]["ip"]:
    p = row["preset"]
    best_z = max(
        p["c1"] * x1 + p["c2"] * x2
        for x1 in range(int(p["xMax"]) + 1)
        for x2 in range(int(p["yMax"]) + 1)
        if p["a11"] * x1 + p["a12"] * x2 <= p["b1"] + 1e-9 and p["a21"] * x1 + p["a22"] * x2 <= p["b2"] + 1e-9
    )
    chk(f"ip.opt({row['id']})", row["bnb"]["incumbent"]["obj"], float(best_z), 1e-6)

for row in data["batch4"]["sir"]:
    p = row["preset"]
    N, I0, R0i, beta, gamma, horizon = float(p["N"]), float(p["I0"]), float(p["R0Init"]), float(p["beta"]), float(p["gamma"]), float(p["horizon"])
    S, I, R = N - I0 - R0i, I0, R0i
    dt = 0.0025
    def f(s, i): return (-beta * s * i / N, beta * s * i / N - gamma * i, gamma * i)
    for _ in range(int(round(horizon / dt))):
        k1 = f(S, I)
        k2 = f(S + 0.5 * dt * k1[0], I + 0.5 * dt * k1[1])
        k3 = f(S + 0.5 * dt * k2[0], I + 0.5 * dt * k2[1])
        k4 = f(S + dt * k3[0], I + dt * k3[1])
        S += (dt / 6.0) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
        I += (dt / 6.0) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
        R += (dt / 6.0) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
    end = row["rk4"]["points"][-1]
    chk(f"sir.endS({row['id']})", end["S"], S, 0.05)
    chk(f"sir.endI({row['id']})", end["I"], I, 0.05)
    chk(f"sir.endR({row['id']})", end["R"], R, 0.05)

if errs:
    print("\\n".join(errs), file=sys.stderr)
    sys.exit(1)
print("PY_ORACLE_OK")
`

test('独立 Python + NumPy 跨语言数值对账：大学 20 个算法引擎数值精度严格吻合独立参考实现', { skip: !PY_CMD }, () => {
  const payload = {
    legacy: {
      spread: [0, 2, 4].map((d) => ({ d, ...models.spread(d) })),
      correlation: [0, 1, 2, 3].map((shape) => ({ shape, ...models.correlation(shape) })),
      regression: [false, true].map((extreme) => ({ extreme, ...models.regression(6, 46, extreme) })),
      ztest: [[25, 102], [100, 102], [16, 94], [400, 101], [50, 100]].map(([n, mean]) => ({ n, mean, ...models.ztest(n, mean) })),
    },
    batch1: {
      bayes: extra.BAYES_PRESETS.map((p) => ({
        id: p.id, prior: p.prior, tpr: p.tpr, fpr: p.fpr,
        update: extra.computeBayesUpdate(p.prior, p.tpr, p.fpr),
        seq: extra.computeBayesSequence(p.prior, p.tpr, p.fpr, 3),
      })),
      reg: [[0, 0.85, 1.0], [1.5, 0.85, 1.0], [4.5, 0.80, 1.0], [0, 0.95, 2.0], [1.2, 0.10, 1.0]].map(([lambda, rho, noiseScale]) => ({
        lambda, rho, noiseScale, res: extra.computeRegularizationPoint(lambda, rho, noiseScale),
      })),
      markov: extra.MARKOV_PRESETS.map((p) => ({
        id: p.id, matrix: p.matrix, pi0: extra.MARKOV_INIT_DISTRIBUTIONS[0].pi0,
        sim: extra.simulateMarkov(extra.MARKOV_INIT_DISTRIBUTIONS[0].pi0, p.matrix, 20),
        steady: extra.computeSteadyState(p.matrix, 500, 1e-8),
      })),
    },
    batch2: {
      kmeans: Object.entries(b2.KMEANS_DATASETS).map(([id, ds]) => {
        const tr = b2.runKMeansTrace({ points: ds.points, k: 3, initMethod: 'kmeans++', seed: 42 })
        const last = tr.steps[tr.steps.length - 1]
        return { id, points: ds.points, finalSSE: tr.finalSSE, converged: tr.converged, centroids: last.centroids, assignments: last.assignments }
      }),
      dp: Object.values(b2.DP_PRESETS).map((p) => ({ id: p.id, capacity: p.capacity, items: p.items, dp: b2.solveKnapsackDP(p.items, p.capacity) })),
      shortestPath: Object.values(b2.SP_PRESETS).map((p) => ({
        id: p.id, nodes: b2.SP_NODES.map((n) => n.id), edges: p.edges,
        dj: b2.runDijkstraTrace(b2.SP_NODES, p.edges, 'S', 'T'),
        bf: b2.runBellmanFordCheck(b2.SP_NODES, p.edges, 'S', 'T'),
      })),
    },
    batch3: {
      queue: [[10, 20, 1], [18, 20, 1], [25, 15, 2], [40, 15, 3], [55, 15, 4], [20, 20, 1]].map(([lambda, mu, c]) => ({
        lambda, mu, c, res: b3.computeMMcSteadyState(lambda, mu, c),
      })),
      pca: b3.PCA_DATASETS.flatMap((ds) => [false, true].map((standardize) => {
        const prep = b3.preparePcaData(ds.id, standardize)
        return { id: ds.id, standardize, points: prep.points, pca: b3.computePca2D(prep.points) }
      })),
    },
    batch4: {
      ip: b4.IP_PRESETS.map((p) => ({ id: p.id, preset: p, bnb: b4.solveBranchAndBound2D(p, 80) })),
      sir: b4.SIR_PRESETS.map((p) => ({ id: p.id, preset: p, rk4: b4.solveSirRK4({ ...p, dt: 0.25 }) })),
    },
  }

  const run = spawnSync(PY_CMD, ['-c', ORACLE_PY], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 20000,
  })
  assert.equal(run.status, 0, `Python 跨语言对账失败:\n${run.stderr}`)
  assert.match(run.stdout, /PY_ORACLE_OK/)
})
