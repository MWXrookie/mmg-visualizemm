import React, { useEffect, useMemo, useState } from 'react'
import {
  IP_PRESETS,
  solveBranchAndBound2D,
  SIR_PRESETS,
  compareSirSolvers,
  sweepSirStepSizes,
  DES_PRESETS,
  runTandemEnsemble,
  TREE_DATASETS,
  generateTreeDataset,
  trainDecisionTree2D,
  evaluateTreeAccuracy,
  computeDepthComplexityCurve,
  roundTo,
} from './batch4LabsMath.js'
import './batch4-labs.css'

/* =========================================================================
 * 会话级实验状态记忆（返回知识卡片查看公式后再进实验室恢复进度）
 * ========================================================================= */

const batch4SessionState = new Map()

export function getBatch4LabSessionState(labId, fallback) {
  if (batch4SessionState.has(labId)) return batch4SessionState.get(labId)
  return typeof fallback === 'function' ? fallback() : fallback
}

export function setBatch4LabSessionState(labId, nextState) {
  batch4SessionState.set(labId, nextState)
}

export function resetBatch4LabSessionState(labId) {
  if (labId) batch4SessionState.delete(labId)
  else batch4SessionState.clear()
}

function usePersistedBatch4State(labId, initialFactory) {
  const [state, setState] = useState(() => getBatch4LabSessionState(labId, initialFactory))
  const update = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
      setBatch4LabSessionState(labId, next)
      return next
    })
  }
  const reset = () => {
    const fresh = initialFactory()
    setBatch4LabSessionState(labId, fresh)
    setState(fresh)
  }
  return [state, update, reset]
}

function useReducedMotionPreference() {
  const [systemReduced, setSystemReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [manualStatic, setManualStatic] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e) => setSystemReduced(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  return {
    reducedMotion: systemReduced || manualStatic,
    systemReduced,
    manualStatic,
    toggleManualStatic: () => setManualStatic((v) => !v),
  }
}

function fmt(v, digits = 2) {
  if (!Number.isFinite(v)) return '—'
  return v.toFixed(digits)
}

function fmtPct(v, digits = 1) {
  if (!Number.isFinite(v)) return '—'
  return (v * 100).toFixed(digits) + '%'
}

/* =========================================================================
 * Lab 1 · 整数规划分支定界与直接取整陷阱（integer-programming）
 * ========================================================================= */

const IP_DEFAULT = () => {
  const p = IP_PRESETS[0]
  return {
    presetId: p.id,
    c1: p.c1,
    c2: p.c2,
    b1: p.b1,
    b2: p.b2,
    a11: p.a11,
    a12: p.a12,
    a21: p.a21,
    a22: p.a22,
    xMax: p.xMax,
    yMax: p.yMax,
    stepIdx: 99,
    snapshot: null,
  }
}

const IP_STATUS_META = {
  branched: { text: '继续分支', cls: '' },
  'integer-incumbent': { text: '更新整数下界', cls: 'is-ok' },
  'integer-dominated': { text: '整数解被支配', cls: 'is-warn' },
  'pruned-infeasible': { text: '不可行剪枝', cls: 'is-danger' },
  'pruned-bound': { text: '界限剪枝', cls: 'is-warn' },
}

function IntegerProgrammingLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch4State('integer-programming', IP_DEFAULT)
  const [playing, setPlaying] = useState(false)

  const result = useMemo(() => solveBranchAndBound2D(state), [
    state.c1,
    state.c2,
    state.b1,
    state.b2,
    state.a11,
    state.a12,
    state.a21,
    state.a22,
    state.xMax,
    state.yMax,
  ])

  const totalSteps = Math.max(1, result.nodes.length)
  const activeStep = Math.min(state.stepIdx, totalSteps - 1)
  const activeNode = result.nodes[activeStep] || null
  const visibleNodes = reducedMotion ? result.nodes : result.nodes.slice(0, activeStep + 1)

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    if (activeStep >= totalSteps - 1) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      setState((prev) => ({ ...prev, stepIdx: Math.min(totalSteps - 1, Math.min(prev.stepIdx, totalSteps - 1) + 1) }))
    }, 650)
    return () => clearTimeout(timer)
  }, [playing, reducedMotion, activeStep, totalSteps])

  const applyPreset = (preset) => {
    setPlaying(false)
    setState((prev) => ({
      ...prev,
      presetId: preset.id,
      c1: preset.c1,
      c2: preset.c2,
      b1: preset.b1,
      b2: preset.b2,
      a11: preset.a11,
      a12: preset.a12,
      a21: preset.a21,
      a22: preset.a22,
      xMax: preset.xMax,
      yMax: preset.yMax,
      stepIdx: 99,
    }))
  }

  const snapshotStale =
    state.snapshot &&
    (state.snapshot.c1 !== state.c1 ||
      state.snapshot.c2 !== state.c2 ||
      state.snapshot.b1 !== state.b1 ||
      state.snapshot.b2 !== state.b2)

  // SVG coordinates for 2D feasible region
  const W = 380
  const H = 320
  const pad = { l: 44, r: 20, t: 28, b: 38 }
  const xMax = state.xMax || 6
  const yMax = state.yMax || 6
  const sx = (x) => pad.l + (x / xMax) * (W - pad.l - pad.r)
  const sy = (y) => H - pad.b - (y / yMax) * (H - pad.t - pad.b)

  const polyPoints = (poly) => poly.map((p) => sx(p.x1).toFixed(1) + ',' + sy(p.x2).toFixed(1)).join(' ')
  const presetObj = IP_PRESETS.find((p) => p.id === state.presetId) || IP_PRESETS[0]
  const audit = result.roundingAudit

  // Objective iso-line through incumbent or LP opt
  const buildIsoLine = (objVal) => {
    if (!Number.isFinite(objVal) || state.c2 === 0) return null
    const pts = []
    const yAt0 = objVal / state.c2
    if (yAt0 >= 0 && yAt0 <= yMax) pts.push({ x: 0, y: yAt0 })
    const yAtMax = (objVal - state.c1 * xMax) / state.c2
    if (yAtMax >= 0 && yAtMax <= yMax) pts.push({ x: xMax, y: yAtMax })
    if (state.c1 !== 0) {
      const xAt0 = objVal / state.c1
      if (xAt0 > 0 && xAt0 < xMax) pts.push({ x: xAt0, y: 0 })
      const xAtMax = (objVal - state.c2 * yMax) / state.c1
      if (xAtMax > 0 && xAtMax < xMax) pts.push({ x: xAtMax, y: yMax })
    }
    if (pts.length < 2) return null
    return { p1: pts[0], p2: pts[1] }
  }

  const lpIso = result.rootLp.feasible ? buildIsoLine(result.rootLp.obj) : null
  const ipIso = result.incumbent ? buildIsoLine(result.incumbent.obj) : null

  return (
    <div className="b4-root">
      <div className="b4-preset-row" role="group" aria-label="整数规划场景预设">
        {IP_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={'b4-preset-btn ' + (state.presetId === p.id ? 'is-active' : '')}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="b4-guide-strip" data-lab-guide="integer-programming">
        <strong>先看</strong> LP 松弛最优与四舍五入点的可行性 → <strong>试着</strong>逐步展开分支定界或调目标/约束（max {state.c1}x₁+{state.c2}x₂，{state.a11}x₁+{state.a12}x₂≤{state.b1}，{state.a21}x₁+{state.a22}x₂≤{state.b2}）→ <strong>观察：</strong>
        {presetObj.note}
      </p>

      <div className="b4-controls" aria-label="整数规划就地调参栏">
        <div className="b4-control-item">
          <label htmlFor="b4-ip-c1">
            <span>目标系数 c₁</span>
            <strong>{state.c1}</strong>
          </label>
          <input
            id="b4-ip-c1"
            type="range"
            min="1"
            max="12"
            step="1"
            value={state.c1}
            onChange={(e) => setState({ c1: Number(e.target.value), stepIdx: 99 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-ip-c2">
            <span>目标系数 c₂</span>
            <strong>{state.c2}</strong>
          </label>
          <input
            id="b4-ip-c2"
            type="range"
            min="1"
            max="12"
            step="1"
            value={state.c2}
            onChange={(e) => setState({ c2: Number(e.target.value), stepIdx: 99 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-ip-b1">
            <span>约束 1 右端 b₁</span>
            <strong>{state.b1}</strong>
          </label>
          <input
            id="b4-ip-b1"
            type="range"
            min="6"
            max="24"
            step="0.5"
            value={state.b1}
            onChange={(e) => setState({ b1: Number(e.target.value), stepIdx: 99 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-ip-b2">
            <span>约束 2 右端 b₂</span>
            <strong>{state.b2}</strong>
          </label>
          <input
            id="b4-ip-b2"
            type="range"
            min="6"
            max="24"
            step="0.5"
            value={state.b2}
            onChange={(e) => setState({ b2: Number(e.target.value), stepIdx: 99 })}
          />
        </div>
        <div className="b4-control-actions">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() =>
              setState({
                snapshot: {
                  c1: state.c1,
                  c2: state.c2,
                  b1: state.b1,
                  b2: state.b2,
                  lpObj: result.rootLp.obj,
                  ipObj: result.incumbent ? result.incumbent.obj : NaN,
                  ipPt: result.incumbent ? '(' + result.incumbent.x1 + ', ' + result.incumbent.x2 + ')' : '无',
                  nodeCount: result.nodes.length,
                },
              })
            }
          >
            保存分支树快照
          </button>
          {state.snapshot && (
            <button type="button" className="b4-tool-btn" onClick={() => setState({ snapshot: null })}>
              清除快照
            </button>
          )}
          <button type="button" className="b4-tool-btn" onClick={() => { setPlaying(false); reset() }}>
            重置参数
          </button>
        </div>
      </div>

      {snapshotStale && (
        <div className="b4-alert is-warn" role="status">
          <strong>上游参数已变更（旧分支树已失效并重算）：</strong>
          快照参数 (c₁={state.snapshot.c1}, c₂={state.snapshot.c2}, b₁={state.snapshot.b1}, b₂={state.snapshot.b2}) 下整数最优为{' '}
          {state.snapshot.ipPt}（目标 {fmt(state.snapshot.ipObj, 1)}，展开 {state.snapshot.nodeCount} 节点）；当前重算后整数最优为{' '}
          {result.incumbent ? '(' + result.incumbent.x1 + ', ' + result.incumbent.x2 + ')' : '无可行整数解'}（目标{' '}
          {result.incumbent ? fmt(result.incumbent.obj, 1) : '—'}，展开 {result.nodes.length} 节点）。
        </div>
      )}

      <div className="b4-kpi-grid">
        <div className="b4-kpi">
          <span className="b4-kpi-label">LP 松弛最优（上界）</span>
          <span className="b4-kpi-val">
            {result.rootLp.feasible
              ? '(' + fmt(result.rootLp.x1, 2) + ', ' + fmt(result.rootLp.x2, 2) + ')'
              : '不可行'}
          </span>
          <span className="b4-kpi-sub">目标值 {result.rootLp.feasible ? fmt(result.rootLp.obj, 2) : '—'}</span>
        </div>
        <div className={'b4-kpi ' + (audit && audit.trapType !== 'exact' ? 'is-danger' : 'is-ok')}>
          <span className="b4-kpi-label">直接四舍五入结果</span>
          <span className="b4-kpi-val">
            {audit ? '(' + audit.nearest.x1 + ', ' + audit.nearest.x2 + ')' : '—'}
          </span>
          <span className="b4-kpi-sub">
            {!audit
              ? '—'
              : !audit.nearest.feasible
                ? '违反约束（不可行）'
                : audit.trapType === 'suboptimal-nearest'
                  ? '可行但次优（目标 ' + fmt(audit.nearest.obj, 1) + '）'
                  : '恰为最优（目标 ' + fmt(audit.nearest.obj, 1) + '）'}
          </span>
        </div>
        <div className="b4-kpi is-ok">
          <span className="b4-kpi-label">分支定界整数最优</span>
          <span className="b4-kpi-val">
            {result.incumbent ? '(' + result.incumbent.x1 + ', ' + result.incumbent.x2 + ')' : '无可行解'}
          </span>
          <span className="b4-kpi-sub">
            目标值 {result.incumbent ? fmt(result.incumbent.obj, 1) : '—'} · 整性间隙{' '}
            {audit && Number.isFinite(audit.integralityGap) ? fmt(audit.integralityGap, 2) : '—'}
          </span>
        </div>
        <div className="b4-kpi">
          <span className="b4-kpi-label">搜索树与剪枝</span>
          <span className="b4-kpi-val">
            {result.nodes.length} 节点 / 剪枝 {result.prunedCount}
          </span>
          <span className="b4-kpi-sub">
            {audit?.bestCornerMissesOpt ? 'LP 邻近 4 格点均未命中全局最优' : '最优解位于 LP 邻近格点内'}
          </span>
        </div>
      </div>

      {!reducedMotion && (
        <div className="b4-step-bar" aria-label="分支定界逐步回看控制">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => {
              if (activeStep >= totalSteps - 1) setState({ stepIdx: 0 })
              setPlaying((p) => !p)
            }}
          >
            {playing ? '暂停展开' : '逐步播放分支树'}
          </button>
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => { setPlaying(false); setState({ stepIdx: Math.max(0, activeStep - 1) }) }}
          >
            上一步
          </button>
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => { setPlaying(false); setState({ stepIdx: Math.min(totalSteps - 1, activeStep + 1) }) }}
          >
            下一步
          </button>
          <input
            type="range"
            min="0"
            max={Math.max(0, totalSteps - 1)}
            value={activeStep}
            aria-label="分支定界步骤"
            onChange={(e) => { setPlaying(false); setState({ stepIdx: Number(e.target.value) }) }}
          />
          <span>
            步骤 {activeStep + 1} / {totalSteps}
          </span>
        </div>
      )}

      <div className="b4-grid-2">
        <section className="b4-card" aria-label="二维可行域与整数格点图">
          <div className="b4-card-head">
            <h4>二维可行域、整数格点与当前分支子域</h4>
            <span className="b4-card-sub">
              {activeNode ? '节点 #' + activeNode.id + '：' + activeNode.branchRule : '无可行域'}
            </span>
          </div>
          <svg viewBox={'0 0 ' + W + ' ' + H} className="b4-svg" role="img" aria-label="二维整数规划可行域与格点">
            {Array.from({ length: xMax + 1 }, (_, i) => (
              <g key={'gx-' + i}>
                <line x1={sx(i)} y1={pad.t} x2={sx(i)} y2={H - pad.b} className="b4-grid-line" />
                <text x={sx(i)} y={H - pad.b + 15} textAnchor="middle" className="b4-axis-text">{i}</text>
              </g>
            ))}
            {Array.from({ length: yMax + 1 }, (_, j) => (
              <g key={'gy-' + j}>
                <line x1={pad.l} y1={sy(j)} x2={W - pad.r} y2={sy(j)} className="b4-grid-line" />
                <text x={pad.l - 10} y={sy(j) + 4} textAnchor="end" className="b4-axis-text">{j}</text>
              </g>
            ))}
            <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} className="b4-axis" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} className="b4-axis" />
            <text x={W - pad.r} y={H - 6} textAnchor="end" className="b4-axis-text">x₁</text>
            <text x={pad.l} y={14} textAnchor="start" className="b4-axis-text">x₂</text>

            {/* Root LP feasible polygon */}
            {result.rootLp.polygon.length >= 3 && (
              <polygon
                points={polyPoints(result.rootLp.polygon)}
                fill="color-mix(in srgb, var(--u-teal) 12%, transparent)"
                stroke="var(--u-teal)"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
            )}

            {/* Current active B&B node sub-polygon */}
            {activeNode && activeNode.lp.feasible && activeNode.lp.polygon.length >= 3 && (
              <polygon
                points={polyPoints(activeNode.lp.polygon)}
                fill="color-mix(in srgb, var(--u-teal) 26%, transparent)"
                stroke="var(--u-teal)"
                strokeWidth="2"
                className="b4-smooth"
              />
            )}

            {/* Objective iso-lines */}
            {lpIso && (
              <line
                x1={sx(lpIso.p1.x)}
                y1={sy(lpIso.p1.y)}
                x2={sx(lpIso.p2.x)}
                y2={sy(lpIso.p2.y)}
                stroke="var(--b4-violet)"
                strokeWidth="1.3"
                strokeDasharray="5 3"
              />
            )}
            {ipIso && (
              <line
                x1={sx(ipIso.p1.x)}
                y1={sy(ipIso.p1.y)}
                x2={sx(ipIso.p2.x)}
                y2={sy(ipIso.p2.y)}
                stroke="var(--b4-emerald)"
                strokeWidth="1.5"
              />
            )}

            {/* Integer lattice points */}
            {result.lattice.map((pt) => (
              <circle
                key={pt.x1 + '-' + pt.x2}
                cx={sx(pt.x1)}
                cy={sy(pt.x2)}
                r={pt.feasible ? 4 : 2.3}
                fill={pt.feasible ? 'var(--u-teal)' : 'color-mix(in srgb, var(--u-ink) 22%, transparent)'}
                opacity={pt.feasible ? 0.85 : 0.45}
              />
            ))}

            {/* Nearest rounding point */}
            {audit && (
              <g>
                <circle
                  cx={sx(audit.nearest.x1)}
                  cy={sy(audit.nearest.x2)}
                  r="7"
                  fill="none"
                  stroke={audit.nearest.feasible ? 'var(--u-amber)' : 'var(--b4-rose)'}
                  strokeWidth="2.2"
                />
                {!audit.nearest.feasible && (
                  <>
                    <line
                      x1={sx(audit.nearest.x1) - 5}
                      y1={sy(audit.nearest.x2) - 5}
                      x2={sx(audit.nearest.x1) + 5}
                      y2={sy(audit.nearest.x2) + 5}
                      stroke="var(--b4-rose)"
                      strokeWidth="2"
                    />
                    <line
                      x1={sx(audit.nearest.x1) + 5}
                      y1={sy(audit.nearest.x2) - 5}
                      x2={sx(audit.nearest.x1) - 5}
                      y2={sy(audit.nearest.x2) + 5}
                      stroke="var(--b4-rose)"
                      strokeWidth="2"
                    />
                  </>
                )}
              </g>
            )}

            {/* Root LP optimum */}
            {result.rootLp.feasible && (
              <circle
                cx={sx(result.rootLp.x1)}
                cy={sy(result.rootLp.x2)}
                r="5.5"
                fill="var(--b4-violet)"
                stroke="var(--b4-surface)"
                strokeWidth="1.5"
              />
            )}

            {/* True IP incumbent */}
            {result.incumbent && (
              <circle
                cx={sx(result.incumbent.x1)}
                cy={sy(result.incumbent.x2)}
                r="7.5"
                fill="var(--b4-emerald)"
                stroke="var(--b4-surface)"
                strokeWidth="2"
              />
            )}
          </svg>
          <div className="b4-legend">
            <span><i className="b4-swatch" style={{ background: 'var(--b4-violet)' }} />LP 松弛最优</span>
            <span><i className="b4-swatch" style={{ background: 'var(--b4-rose)' }} />四舍五入点（红叉=不可行）</span>
            <span><i className="b4-swatch" style={{ background: 'var(--b4-emerald)' }} />分支定界整数最优</span>
          </div>
        </section>

        <section className="b4-card" aria-label="分支定界树节点与取整审计">
          <div className="b4-card-head">
            <h4>分支定界搜索记录（按最优上界优先）</h4>
            <span className="b4-card-sub">
              {activeNode ? activeNode.reason : ''}
            </span>
          </div>
          <div className="b4-table-wrap">
            <table className="b4-table">
              <thead>
                <tr>
                  <th>节点与分支约束</th>
                  <th>LP 解</th>
                  <th>上界</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {visibleNodes.map((n) => {
                  const meta = IP_STATUS_META[n.status] || { text: n.status, cls: '' }
                  return (
                    <tr
                      key={n.id}
                      className={n.stepIndex === activeStep ? 'is-active' : n.status === 'pruned-infeasible' ? 'is-danger' : ''}
                    >
                      <td>
                        {'· '.repeat(n.depth)}#{n.id} {n.branchRule}
                      </td>
                      <td>{n.lp.feasible ? '(' + fmt(n.lp.x1, 2) + ', ' + fmt(n.lp.x2, 2) + ')' : '无解'}</td>
                      <td>{n.lp.feasible ? fmt(n.lp.obj, 2) : '—'}</td>
                      <td><span className={'b4-tag ' + meta.cls}>{meta.text}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {audit && (
            <div className="b4-table-wrap">
              <table className="b4-table" aria-label="LP 邻近四格点取整审计">
                <thead>
                  <tr>
                    <th>LP 邻近格点</th>
                    <th>可行性</th>
                    <th>目标值</th>
                    <th>与全局整数最优差值</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.corners.map((c) => (
                    <tr key={c.x1 + '-' + c.x2} className={!c.feasible ? 'is-danger' : ''}>
                      <td>
                        ({c.x1}, {c.x2}) {c.isNearest ? '（四舍五入）' : ''}
                      </td>
                      <td>{c.feasible ? '可行' : '违约不可行'}</td>
                      <td>{fmt(c.obj, 1)}</td>
                      <td>
                        {!c.feasible || !result.incumbent
                          ? '—'
                          : fmt(c.obj - result.incumbent.obj, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {onUseConclusion && result.incumbent && (
        <div className="b4-actions-bar">
          <button
            type="button"
            className="b4-tool-btn is-active"
            onClick={(ev) =>
              onUseConclusion(
                '整数规划实验：LP 松弛最优为 (' +
                  fmt(result.rootLp.x1, 2) +
                  ', ' +
                  fmt(result.rootLp.x2, 2) +
                  ')（目标 ' +
                  fmt(result.rootLp.obj, 2) +
                  '），直接四舍五入 (' +
                  audit.nearest.x1 +
                  ', ' +
                  audit.nearest.x2 +
                  ') ' +
                  (audit.nearest.feasible ? '可行但目标 ' + fmt(audit.nearest.obj, 1) : '违反约束不可行') +
                  '；经分支定界展开 ' +
                  result.nodes.length +
                  ' 节点（剪枝 ' +
                  result.prunedCount +
                  '）求得整数最优 (' +
                  result.incumbent.x1 +
                  ', ' +
                  result.incumbent.x2 +
                  ')（目标 ' +
                  fmt(result.incumbent.obj, 1) +
                  '）。',
                ev.currentTarget,
              )
            }
          >
            将本次分支定界与取整反例写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab 2 · 微分方程与 SIR 传播步长灵敏度（differential-equation）
 * ========================================================================= */

const SIR_DEFAULT = () => {
  const p = SIR_PRESETS[0]
  return {
    presetId: p.id,
    N: p.N,
    I0: p.I0,
    R0Init: p.R0Init,
    beta: p.beta,
    gamma: p.gamma,
    dt: p.dt,
    horizon: p.horizon,
    visibleTime: p.horizon,
    snapshot: null,
  }
}

function DifferentialEquationLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch4State('differential-equation', SIR_DEFAULT)
  const [playing, setPlaying] = useState(false)

  const comp = useMemo(() => compareSirSolvers(state), [
    state.N,
    state.I0,
    state.R0Init,
    state.beta,
    state.gamma,
    state.dt,
    state.horizon,
  ])

  const sweep = useMemo(() => sweepSirStepSizes(state), [
    state.N,
    state.I0,
    state.R0Init,
    state.beta,
    state.gamma,
    state.horizon,
  ])

  const currentT = reducedMotion ? state.horizon : Math.min(state.visibleTime, state.horizon)

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    if (currentT >= state.horizon) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      setState((prev) => ({ ...prev, visibleTime: Math.min(prev.horizon, prev.visibleTime + Math.max(1, prev.dt)) }))
    }, 260)
    return () => clearTimeout(timer)
  }, [playing, reducedMotion, currentT, state.horizon, state.dt])

  const applyPreset = (p) => {
    setPlaying(false)
    setState((prev) => ({
      ...prev,
      presetId: p.id,
      N: p.N,
      I0: p.I0,
      R0Init: p.R0Init,
      beta: p.beta,
      gamma: p.gamma,
      dt: p.dt,
      horizon: p.horizon,
      visibleTime: p.horizon,
    }))
  }

  const presetObj = SIR_PRESETS.find((p) => p.id === state.presetId) || SIR_PRESETS[0]

  // SVG plot dimensions
  const W = 420
  const H = 302
  const pad = { l: 58, r: 16, t: 18, b: 44 }
  const yMinVal = Math.min(0, Math.floor(Math.min(comp.euler.minS, comp.euler.minI) / 100) * 100)
  const yMaxVal = Math.max(state.N, Math.ceil(Math.max(comp.euler.maxI, state.N) / 100) * 100)
  const tx = (t) => pad.l + (t / state.horizon) * (W - pad.l - pad.r)
  const ty = (v) => {
    const clamped = Math.max(yMinVal, Math.min(yMaxVal, v))
    return H - pad.b - ((clamped - yMinVal) / Math.max(1, yMaxVal - yMinVal)) * (H - pad.t - pad.b)
  }

  const buildPath = (pts, key, maxT) => {
    const filtered = pts.filter((p) => p.t <= maxT + 1e-6)
    if (!filtered.length) return ''
    return filtered.map((p, i) => (i === 0 ? 'M' : 'L') + tx(p.t).toFixed(1) + ',' + ty(p[key]).toFixed(1)).join(' ')
  }

  return (
    <div className="b4-root">
      <div className="b4-preset-row" role="group" aria-label="SIR 微分方程场景预设">
        {SIR_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={'b4-preset-btn ' + (state.presetId === p.id ? 'is-active' : '')}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="b4-guide-strip" data-lab-guide="differential-equation">
        <strong>先看</strong> RK4 精确曲线与显式欧拉虚线的偏离（N={state.N}, R₀=β/γ={fmt(comp.r0, 2)}）→ <strong>试着</strong>调大步长 Δt 或压低 β 使 R₀&lt;1 → <strong>观察：</strong>
        {presetObj.note}
      </p>

      <div className="b4-controls" aria-label="SIR 微分方程就地调参栏">
        <div className="b4-control-item">
          <label htmlFor="b4-sir-beta">
            <span>感染率 β (天⁻¹)</span>
            <strong>{fmt(state.beta, 2)}</strong>
          </label>
          <input
            id="b4-sir-beta"
            type="range"
            min="0.1"
            max="0.95"
            step="0.01"
            value={state.beta}
            onChange={(e) => setState({ beta: Number(e.target.value) })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-sir-gamma">
            <span>恢复率 γ (天⁻¹)</span>
            <strong>{fmt(state.gamma, 2)}</strong>
          </label>
          <input
            id="b4-sir-gamma"
            type="range"
            min="0.05"
            max="0.4"
            step="0.01"
            value={state.gamma}
            onChange={(e) => setState({ gamma: Number(e.target.value) })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-sir-i0">
            <span>初始感染 I₀ (人)</span>
            <strong>{state.I0}</strong>
          </label>
          <input
            id="b4-sir-i0"
            type="range"
            min="5"
            max="150"
            step="5"
            value={state.I0}
            onChange={(e) => setState({ I0: Number(e.target.value) })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-sir-dt">
            <span>数值步长 Δt (天)</span>
            <strong>{fmt(state.dt, 2)}</strong>
          </label>
          <input
            id="b4-sir-dt"
            type="range"
            min="0.25"
            max="5.0"
            step="0.25"
            value={state.dt}
            onChange={(e) => setState({ dt: Number(e.target.value) })}
          />
        </div>
        <div className="b4-control-actions">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() =>
              setState({
                snapshot: {
                  beta: state.beta,
                  gamma: state.gamma,
                  dt: state.dt,
                  r0: comp.r0,
                  peakI: comp.ref.maxI,
                  peakTime: comp.ref.peakTime,
                  refPoints: comp.ref.points.filter((_, idx) => idx % 4 === 0),
                },
              })
            }
          >
            保存当前参数快照
          </button>
          {state.snapshot && (
            <button type="button" className="b4-tool-btn" onClick={() => setState({ snapshot: null })}>
              清除快照
            </button>
          )}
          <button type="button" className="b4-tool-btn" onClick={() => { setPlaying(false); reset() }}>
            重置参数
          </button>
        </div>
      </div>

      {comp.euler.diverged && (
        <div className="b4-alert is-danger" role="alert">
          <strong>显式欧拉步长过大导致数值失真：</strong>
          在 Δt = {fmt(state.dt, 2)} 天下，显式欧拉于 t = {fmt(comp.euler.firstNegativeTime, 1)} 天出现负人数（min S ={' '}
          {fmt(comp.euler.minS, 1)}），I(t) 最大误差达 {fmt(comp.eulerMaxErrI, 1)} 人；同一步长下 RK4 仍保持非负且最大误差仅{' '}
          {fmt(comp.rk4MaxErrI, 2)} 人。这属于数值离散误差，并非真实疫情反转。
        </div>
      )}

      <div className="b4-kpi-grid">
        <div className={'b4-kpi ' + (comp.r0 > 1 ? 'is-warn' : 'is-ok')}>
          <span className="b4-kpi-label">基本再生数 R₀ = β/γ</span>
          <span className="b4-kpi-val">{fmt(comp.r0, 2)}</span>
          <span className="b4-kpi-sub">{comp.r0 > 1 ? 'R₀ > 1 形成传播波峰' : 'R₀ ≤ 1 感染单调衰减'}</span>
        </div>
        <div className={'b4-kpi ' + (comp.euler.diverged ? 'is-danger' : '')}>
          <span className="b4-kpi-label">显式欧拉最大误差 (I)</span>
          <span className="b4-kpi-val">{fmt(comp.eulerMaxErrI, 1)} 人</span>
          <span className="b4-kpi-sub">min S = {fmt(comp.euler.minS, 1)}</span>
        </div>
        <div className="b4-kpi is-ok">
          <span className="b4-kpi-label">RK4 同步长最大误差 (I)</span>
          <span className="b4-kpi-val">{fmt(comp.rk4MaxErrI, 3)} 人</span>
          <span className="b4-kpi-sub">守恒误差 {comp.rk4.maxConservationErr.toExponential(1)}</span>
        </div>
        <div className="b4-kpi">
          <span className="b4-kpi-label">精确参考峰值 I_max</span>
          <span className="b4-kpi-val">{fmt(comp.ref.maxI, 0)} 人</span>
          <span className="b4-kpi-sub">达峰时刻 t ≈ {fmt(comp.ref.peakTime, 1)} 天</span>
        </div>
      </div>

      {!reducedMotion && (
        <div className="b4-step-bar" aria-label="时间轴播放控制">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => {
              if (currentT >= state.horizon) setState({ visibleTime: 0 })
              setPlaying((p) => !p)
            }}
          >
            {playing ? '暂停时间轴' : '播放时间演化'}
          </button>
          <input
            type="range"
            min="0"
            max={state.horizon}
            step="0.5"
            value={currentT}
            aria-label="当前回看时刻"
            onChange={(e) => { setPlaying(false); setState({ visibleTime: Number(e.target.value) }) }}
          />
          <span>
            t = {fmt(currentT, 1)} / {state.horizon} 天
          </span>
        </div>
      )}

      <div className="b4-grid-2">
        <section className="b4-card" aria-label="SIR 显式欧拉与 RK4 轨迹对照图">
          <div className="b4-card-head">
            <h4>SIR 传播 S(t)、I(t)、R(t) 演化：RK4 精确曲线 vs 显式欧拉</h4>
            <span className="b4-card-sub">Δt = {fmt(state.dt, 2)} 天</span>
          </div>
          <svg viewBox={'0 0 ' + W + ' ' + H} className="b4-svg" role="img" aria-label="SIR 数值积分对照图">
            {yMinVal < 0 && (
              <rect
                x={pad.l}
                y={ty(0)}
                width={W - pad.l - pad.r}
                height={H - pad.b - ty(0)}
                fill="color-mix(in srgb, var(--b4-rose) 11%, transparent)"
              />
            )}
            <line x1={pad.l} y1={ty(0)} x2={W - pad.r} y2={ty(0)} className="b4-axis" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} className="b4-axis" />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const tTick = f * state.horizon
              return (
                <g key={f}>
                  <line x1={tx(tTick)} y1={pad.t} x2={tx(tTick)} y2={H - pad.b} className="b4-grid-line" />
                  <text x={tx(tTick)} y={H - pad.b + 15} textAnchor="middle" className="b4-axis-text">
                    {tTick.toFixed(0)}d
                  </text>
                </g>
              )
            })}
            {(yMinVal < 0 ? [yMinVal, 0, state.N / 2, state.N] : [0, state.N / 2, state.N]).map((val, idx) => (
              <text key={idx} x={pad.l - 8} y={ty(val) + 4} textAnchor="end" className="b4-axis-text">
                {val}
              </text>
            ))}
            <text
              x="15"
              y={pad.t + (H - pad.t - pad.b) / 2}
              textAnchor="middle"
              transform={'rotate(-90 15 ' + (pad.t + (H - pad.t - pad.b) / 2) + ')'}
              className="b4-axis-text"
            >
              人数
            </text>
            <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 8} textAnchor="middle" className="b4-axis-text">
              时间 t（天）
            </text>

            {/* Snapshot I(t) overlay */}
            {state.snapshot && (
              <path
                d={buildPath(state.snapshot.refPoints, 'I', currentT)}
                fill="none"
                stroke="var(--b4-slate)"
                strokeWidth="1.6"
                strokeDasharray="2 3"
              />
            )}

            {/* RK4 reference solid curves */}
            <path d={buildPath(comp.ref.points, 'S', currentT)} fill="none" stroke="var(--u-teal)" strokeWidth="2" />
            <path d={buildPath(comp.ref.points, 'I', currentT)} fill="none" stroke="var(--b4-rose)" strokeWidth="2.3" />
            <path d={buildPath(comp.ref.points, 'R', currentT)} fill="none" stroke="var(--b4-emerald)" strokeWidth="1.8" />

            {/* Euler dashed curves + step dots */}
            <path
              d={buildPath(comp.euler.points, 'S', currentT)}
              fill="none"
              stroke="var(--u-teal)"
              strokeWidth="1.5"
              strokeDasharray="5 3"
            />
            <path
              d={buildPath(comp.euler.points, 'I', currentT)}
              fill="none"
              stroke="var(--u-amber)"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            {comp.euler.points
              .filter((p) => p.t <= currentT + 1e-6)
              .map((p, idx) => (
                <circle key={idx} cx={tx(p.t)} cy={ty(p.I)} r="2.6" fill="var(--u-amber)" />
              ))}
          </svg>
          <div className="b4-legend">
            <span><i className="b4-swatch" style={{ background: 'var(--u-teal)' }} />易感 S（实线 RK4 / 虚线欧拉）</span>
            <span><i className="b4-swatch" style={{ background: 'var(--b4-rose)' }} />感染 I（RK4 参考）</span>
            <span><i className="b4-swatch" style={{ background: 'var(--u-amber)' }} />感染 I（显式欧拉）</span>
            <span><i className="b4-swatch" style={{ background: 'var(--b4-emerald)' }} />康复 R（RK4）</span>
          </div>
        </section>

        <section className="b4-card" aria-label="步长收敛与稳定性对照表">
          <div className="b4-card-head">
            <h4>步长灵敏度对照（欧拉 O(Δt) vs RK4 O(Δt⁴)）</h4>
            <span className="b4-card-sub">
              {state.snapshot
                ? '快照 R₀=' + fmt(state.snapshot.r0, 2) + ' 峰值 ' + fmt(state.snapshot.peakI, 0) + ' 人'
                : '固定当前 β、γ 扫步长'}
            </span>
          </div>
          <div className="b4-table-wrap">
            <table className="b4-table">
              <thead>
                <tr>
                  <th>步长 Δt</th>
                  <th>欧拉误差 (I)</th>
                  <th>RK4 误差 (I)</th>
                  <th>欧拉 min S</th>
                  <th>数值状态</th>
                </tr>
              </thead>
              <tbody>
                {sweep.map((row) => (
                  <tr
                    key={row.dt}
                    className={
                      row.eulerDiverged
                        ? 'is-danger'
                        : Math.abs(row.dt - state.dt) < 1e-6
                          ? 'is-active'
                          : ''
                    }
                  >
                    <td>{fmt(row.dt, 2)} d</td>
                    <td>{fmt(row.eulerMaxErrI, 2)}</td>
                    <td>{fmt(row.rk4MaxErrI, 4)}</td>
                    <td>{fmt(row.eulerMinS, 1)}</td>
                    <td>
                      <span className={'b4-tag ' + (row.eulerDiverged ? 'is-danger' : 'is-ok')}>
                        {row.eulerDiverged ? '负人数/发散' : '稳定'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {onUseConclusion && (
        <div className="b4-actions-bar">
          <button
            type="button"
            className="b4-tool-btn is-active"
            onClick={(ev) =>
              onUseConclusion(
                '微分方程 SIR 实验（β=' +
                  fmt(state.beta, 2) +
                  ', γ=' +
                  fmt(state.gamma, 2) +
                  ', R₀=' +
                  fmt(comp.r0, 2) +
                  ', Δt=' +
                  fmt(state.dt, 2) +
                  ' 天）：RK4 峰值 ' +
                  fmt(comp.ref.maxI, 0) +
                  ' 人、最大误差 ' +
                  fmt(comp.rk4MaxErrI, 3) +
                  ' 人且保持守恒；显式欧拉最大误差 ' +
                  fmt(comp.eulerMaxErrI, 1) +
                  ' 人' +
                  (comp.euler.diverged ? '（出现负人数数值发散）' : '') +
                  '。',
                ev.currentTarget,
              )
            }
          >
            将本次步长灵敏度结论写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab 3 · 离散事件仿真与服务瓶颈排查（discrete-events）
 * ========================================================================= */

const DES_DEFAULT = () => {
  const p = DES_PRESETS[0]
  return {
    presetId: p.id,
    lambda: p.lambda,
    mu1: p.mu1,
    c1: p.c1,
    mu2: p.mu2,
    c2: p.c2,
    horizon: p.horizon,
    seed: p.seed,
    numRuns: p.numRuns,
    shiftMode: p.shiftMode || 'none',
    shiftStartHour: p.shiftStartHour ?? 2.0,
    shiftDurationMin: p.shiftDurationMin ?? 10,
    urgentRatio: p.urgentRatio ?? 0,
    eventIdx: 9999,
    snapshot: null,
  }
}

const BN_LABEL = {
  stage1: '前站瓶颈',
  stage2: '后站瓶颈',
  balanced: '双站较均衡',
  'overloaded-both': '双站同时过载',
}

function DiscreteEventsLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch4State('discrete-events', DES_DEFAULT)
  const [playing, setPlaying] = useState(false)

  const ens = useMemo(() => runTandemEnsemble(state), [
    state.lambda,
    state.mu1,
    state.c1,
    state.mu2,
    state.c2,
    state.horizon,
    state.seed,
    state.numRuns,
    state.shiftMode,
    state.shiftStartHour,
    state.shiftDurationMin,
    state.urgentRatio,
  ])

  const tl = ens.primary.timeline
  const maxIdx = Math.max(0, tl.length - 1)
  const curIdx = reducedMotion ? maxIdx : Math.min(state.eventIdx, maxIdx)
  const curEv = tl[curIdx] || tl[0]

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    if (curIdx >= maxIdx) {
      setPlaying(false)
      return undefined
    }
    const stepJump = Math.max(1, Math.floor(maxIdx / 45))
    const timer = setTimeout(() => {
      setState((prev) => ({ ...prev, eventIdx: Math.min(maxIdx, Math.min(prev.eventIdx, maxIdx) + stepJump) }))
    }, 180)
    return () => clearTimeout(timer)
  }, [playing, reducedMotion, curIdx, maxIdx])

  const applyPreset = (p) => {
    setPlaying(false)
    setState((prev) => ({
      ...prev,
      presetId: p.id,
      lambda: p.lambda,
      mu1: p.mu1,
      c1: p.c1,
      mu2: p.mu2,
      c2: p.c2,
      horizon: p.horizon,
      seed: p.seed,
      numRuns: p.numRuns,
      shiftMode: p.shiftMode || 'none',
      shiftStartHour: p.shiftStartHour ?? 2.0,
      shiftDurationMin: p.shiftDurationMin ?? 10,
      urgentRatio: p.urgentRatio ?? 0,
      eventIdx: 9999,
    }))
  }

  const presetObj = DES_PRESETS.find((p) => p.id === state.presetId) || DES_PRESETS[0]

  // Timeline SVG
  const W = 420
  const H = 272
  const pad = { l: 48, r: 16, t: 18, b: 44 }
  const maxQPlot = Math.max(5, ens.primary.maxQ1, ens.primary.maxQ2)
  const tx = (t) => pad.l + (t / state.horizon) * (W - pad.l - pad.r)
  const qy = (q) => H - pad.b - (q / maxQPlot) * (H - pad.t - pad.b)

  const buildStepPath = (key) => {
    const slice = tl.slice(0, curIdx + 1)
    if (!slice.length) return ''
    let d = 'M' + tx(slice[0].t).toFixed(1) + ',' + qy(slice[0][key]).toFixed(1)
    for (let i = 1; i < slice.length; i++) {
      d += ' L' + tx(slice[i].t).toFixed(1) + ',' + qy(slice[i - 1][key]).toFixed(1)
      d += ' L' + tx(slice[i].t).toFixed(1) + ',' + qy(slice[i][key]).toFixed(1)
    }
    return d
  }

  return (
    <div className="b4-root">
      <div className="b4-preset-row" role="group" aria-label="离散事件仿真预设">
        {DES_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={'b4-preset-btn ' + (state.presetId === p.id ? 'is-active' : '')}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="b4-guide-strip" data-lab-guide="discrete-events">
        <strong>先看</strong>前后站队列峰值（λ={state.lambda}, ρ₁={fmt(ens.primary.rho1, 2)}, ρ₂={fmt(ens.primary.rho2, 2)}）→ <strong>试着</strong>切同时/错峰换班、急单比例或扩容前站 → <strong>观察：</strong>
        {presetObj.note}
      </p>

      <div className="b4-controls" aria-label="离散事件就地调参栏">
        <div className="b4-control-item">
          <label htmlFor="b4-des-lam">
            <span>到达率 λ (人/h)</span>
            <strong>{state.lambda}</strong>
          </label>
          <input
            id="b4-des-lam"
            type="range"
            min="8"
            max="32"
            step="1"
            value={state.lambda}
            onChange={(e) => setState({ lambda: Number(e.target.value), eventIdx: 9999 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-des-mu1">
            <span>前站单台速率 μ₁</span>
            <strong>{state.mu1} 人/h · {state.c1} 窗</strong>
          </label>
          <input
            id="b4-des-mu1"
            type="range"
            min="10"
            max="36"
            step="1"
            value={state.mu1}
            onChange={(e) => setState({ mu1: Number(e.target.value), eventIdx: 9999 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-des-mu2">
            <span>后站单台速率 μ₂</span>
            <strong>{state.mu2} 人/h · {state.c2} 窗</strong>
          </label>
          <input
            id="b4-des-mu2"
            type="range"
            min="10"
            max="36"
            step="1"
            value={state.mu2}
            onChange={(e) => setState({ mu2: Number(e.target.value), eventIdx: 9999 })}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-des-seed">
            <span>随机种子 / 组数</span>
            <strong>#{state.seed} · {state.numRuns} 组</strong>
          </label>
          <input
            id="b4-des-seed"
            type="range"
            min="1"
            max="200"
            step="1"
            value={state.seed}
            onChange={(e) => setState({ seed: Number(e.target.value), eventIdx: 9999 })}
          />
        </div>
        <div className="b4-control-actions">
          <button
            type="button"
            className={'b4-tool-btn ' + (state.c1 === 1 ? 'is-active' : '')}
            onClick={() => setState({ c1: 1, eventIdx: 9999 })}
          >
            前站 1 窗
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.c1 === 2 ? 'is-active' : '')}
            onClick={() => setState({ c1: 2, eventIdx: 9999 })}
          >
            前站 2 窗
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.c1 === 3 ? 'is-active' : '')}
            onClick={() => setState({ c1: 3, eventIdx: 9999 })}
          >
            前站 3 窗
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.shiftMode === 'simultaneous' ? 'is-active' : '')}
            onClick={() => setState({ shiftMode: 'simultaneous', eventIdx: 9999 })}
          >
            同时换班
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.shiftMode === 'staggered' ? 'is-active' : '')}
            onClick={() => setState({ shiftMode: 'staggered', eventIdx: 9999 })}
          >
            错峰换班
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.shiftMode === 'none' ? 'is-active' : '')}
            onClick={() => setState({ shiftMode: 'none', eventIdx: 9999 })}
          >
            无换班
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.urgentRatio > 0 ? 'is-active' : '')}
            onClick={() => setState({ urgentRatio: state.urgentRatio > 0 ? 0 : 0.15, eventIdx: 9999 })}
          >
            {state.urgentRatio > 0 ? '急单 15%' : '急单 0%'}
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.c2 === 1 ? 'is-active' : '')}
            onClick={() => setState({ c2: 1, eventIdx: 9999 })}
          >
            后站 1 窗
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.c2 === 2 ? 'is-active' : '')}
            onClick={() => setState({ c2: 2, eventIdx: 9999 })}
          >
            后站 2 窗
          </button>
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() =>
              setState({
                snapshot: {
                  desc: 'c₁=' + state.c1 + '(μ₁=' + state.mu1 + '), c₂=' + state.c2 + '(μ₂=' + state.mu2 + ')',
                  waitMean: ens.waitStats.mean,
                  maxQ1Mean: ens.maxQ1Stats.mean,
                  maxQ2Mean: ens.maxQ2Stats.mean,
                  bottleneck: BN_LABEL[ens.primary.bottleneck],
                },
              })
            }
          >
            保存配置快照
          </button>
          {state.snapshot && (
            <button type="button" className="b4-tool-btn" onClick={() => setState({ snapshot: null })}>
              清除快照
            </button>
          )}
          <button type="button" className="b4-tool-btn" onClick={() => { setPlaying(false); reset() }}>
            重置
          </button>
        </div>
      </div>

      {state.snapshot && (
        <div className="b4-alert" role="status">
          <strong>配置快照对照：</strong>
          快照 [{state.snapshot.desc}] 平均总等待 {fmt(state.snapshot.waitMean, 1)} min（前站峰值队长{' '}
          {fmt(state.snapshot.maxQ1Mean, 1)}、后站 {fmt(state.snapshot.maxQ2Mean, 1)}，{state.snapshot.bottleneck}）
          → 当前配置平均总等待 <strong>{fmt(ens.waitStats.mean, 1)} min</strong>（前站{' '}
          {fmt(ens.maxQ1Stats.mean, 1)}、后站 {fmt(ens.maxQ2Stats.mean, 1)}，{BN_LABEL[ens.primary.bottleneck]}）。
        </div>
      )}

      <div className="b4-kpi-grid">
        <div className={'b4-kpi ' + (ens.primary.rho1 >= 1 || ens.primary.rho2 >= 1 ? 'is-danger' : 'is-ok')}>
          <span className="b4-kpi-label">主要瓶颈诊断</span>
          <span className="b4-kpi-val">{BN_LABEL[ens.primary.bottleneck]}</span>
          <span className="b4-kpi-sub">
            ρ₁={fmt(ens.primary.rho1, 2)} · ρ₂={fmt(ens.primary.rho2, 2)}
          </span>
        </div>
        <div className="b4-kpi">
          <span className="b4-kpi-label">{state.numRuns} 组平均总等待</span>
          <span className="b4-kpi-val">{fmt(ens.waitStats.mean, 1)} min</span>
          <span className="b4-kpi-sub">
            SD {fmt(ens.waitStats.sd, 1)} · {state.urgentRatio > 0 || state.shiftMode !== 'none' ? '普通患者 P90 ' + fmt(ens.normalP90Stats.mean, 1) : 'P90 ' + fmt(ens.waitStats.p90, 1)} min
          </span>
        </div>
        <div className="b4-kpi">
          <span className="b4-kpi-label">前站 / 后站峰值队长均值</span>
          <span className="b4-kpi-val">
            {fmt(ens.maxQ1Stats.mean, 1)} / {fmt(ens.maxQ2Stats.mean, 1)} 人
          </span>
          <span className="b4-kpi-sub">
            实测利用率 {fmtPct(ens.util1Stats.mean, 0)} / {fmtPct(ens.util2Stats.mean, 0)}
          </span>
        </div>
        <div className="b4-kpi is-ok">
          <span className="b4-kpi-label">人数守恒校验</span>
          <span className="b4-kpi-val">{ens.allConserved ? '100% 守恒' : '异常'}</span>
          <span className="b4-kpi-sub">
            当前事件：到 {curEv.arrived} = 完 {curEv.completed} + 在系统 {curEv.q1 + curEv.busy1 + curEv.q2 + curEv.busy2}
          </span>
        </div>
      </div>

      {!reducedMotion && (
        <div className="b4-step-bar" aria-label="离散事件逐步回看">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => {
              if (curIdx >= maxIdx) setState({ eventIdx: 0 })
              setPlaying((p) => !p)
            }}
          >
            {playing ? '暂停事件流' : '回放事件推进'}
          </button>
          <input
            type="range"
            min="0"
            max={maxIdx}
            value={curIdx}
            aria-label="事件步进"
            onChange={(e) => { setPlaying(false); setState({ eventIdx: Number(e.target.value) }) }}
          />
          <span>
            t = {fmt(curEv.t, 2)}h · {curEv.label}
          </span>
        </div>
      )}

      <div className="b4-grid-2">
        <section className="b4-card" aria-label="两站队列长度随时间演化图">
          <div className="b4-card-head">
            <h4>两阶段队列积压轨迹（种子 #{state.seed}）</h4>
            <span className="b4-card-sub">
              此刻 Q₁={curEv.q1}（忙 {curEv.busy1}/{state.c1}）· Q₂={curEv.q2}（忙 {curEv.busy2}/{state.c2}）
            </span>
          </div>
          <svg viewBox={'0 0 ' + W + ' ' + H} className="b4-svg" role="img" aria-label="两阶段队列长度阶梯图">
            <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} className="b4-axis" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} className="b4-axis" />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const h = f * state.horizon
              const label = Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`
              return (
                <g key={f}>
                  <line x1={tx(h)} y1={pad.t} x2={tx(h)} y2={H - pad.b} className="b4-grid-line" />
                  <text x={tx(h)} y={H - pad.b + 15} textAnchor="middle" className="b4-axis-text">{label}</text>
                </g>
              )
            })}
            {Array.from(new Set([0, Math.round(maxQPlot / 2), Math.round(maxQPlot)])).map((q) => (
              <text key={q} x={pad.l - 8} y={qy(q) + 4} textAnchor="end" className="b4-axis-text">{q}</text>
            ))}
            <text
              x="14"
              y={pad.t + (H - pad.t - pad.b) / 2}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (pad.t + (H - pad.t - pad.b) / 2) + ')'}
              className="b4-axis-text"
            >
              排队人数
            </text>
            <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 8} textAnchor="middle" className="b4-axis-text">
              时间 t（小时）
            </text>
            <path d={buildStepPath('q1')} fill="none" stroke="var(--u-teal)" strokeWidth="2" />
            <path d={buildStepPath('q2')} fill="none" stroke="var(--u-amber)" strokeWidth="2" />
          </svg>
          <div className="b4-legend">
            <span><i className="b4-swatch" style={{ background: 'var(--u-teal)' }} />前站排队人数 Q₁(t)</span>
            <span><i className="b4-swatch" style={{ background: 'var(--u-amber)' }} />后站排队人数 Q₂(t)</span>
          </div>
        </section>

        <section className="b4-card" aria-label="多组独立种子稳定性分布表">
          <div className="b4-card-head">
            <h4>{state.numRuns} 组独立种子结果分布（拒绝单次偶然结论）</h4>
            <span className="b4-card-sub">
              前站瓶颈 {ens.bottleneckCounts.stage1} 次 · 后站 {ens.bottleneckCounts.stage2} 次
            </span>
          </div>
          <div className="b4-table-wrap">
            <table className="b4-table">
              <thead>
                <tr>
                  <th>种子</th>
                  <th>平均总等待</th>
                  <th>峰值 Q₁</th>
                  <th>峰值 Q₂</th>
                  <th>瓶颈归属</th>
                </tr>
              </thead>
              <tbody>
                {ens.runs.map((r, idx) => (
                  <tr key={r.seed} className={idx === 0 ? 'is-active' : ''}>
                    <td>#{r.seed}</td>
                    <td>{fmt(r.avgTotalWaitMin, 1)} min</td>
                    <td>{r.maxQ1}</td>
                    <td>{r.maxQ2}</td>
                    <td>
                      <span className={'b4-tag ' + (r.bottleneck === 'balanced' ? 'is-ok' : 'is-warn')}>
                        {BN_LABEL[r.bottleneck]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {onUseConclusion && (
        <div className="b4-actions-bar">
          <button
            type="button"
            className="b4-tool-btn is-active"
            onClick={(ev) =>
              onUseConclusion(
                '离散事件仿真（λ=' +
                  state.lambda +
                  ', 前站 ' +
                  state.c1 +
                  '×' +
                  state.mu1 +
                  ', 后站 ' +
                  state.c2 +
                  '×' +
                  state.mu2 +
                  ', ' +
                  state.numRuns +
                  ' 组独立重复）：平均总等待 ' +
                  fmt(ens.waitStats.mean, 1) +
                  '±' +
                  fmt(ens.waitStats.sd, 1) +
                  ' min（P90=' +
                  fmt(ens.waitStats.p90, 1) +
                  ' min），峰值队长均值 Q₁=' +
                  fmt(ens.maxQ1Stats.mean, 1) +
                  '、Q₂=' +
                  fmt(ens.maxQ2Stats.mean, 1) +
                  '，主要瓶颈为' +
                  BN_LABEL[ens.primary.bottleneck] +
                  '。',
                ev.currentTarget,
              )
            }
          >
            将本次瓶颈排查与多组分布写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab 4 · 决策树分裂与过拟合剪枝（decision-tree）
 * ========================================================================= */

const TREE_DEFAULT = () => ({
  datasetId: 'noisy-quadrants',
  maxDepth: 5,
  minSamplesLeaf: 1,
  criterion: 'gini',
  showVal: true,
  visibleDepth: 5,
  snapshot: null,
})

function DecisionTreeLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch4State('decision-tree', TREE_DEFAULT)
  const [playing, setPlaying] = useState(false)

  const curveData = useMemo(
    () =>
      computeDepthComplexityCurve(state.datasetId, {
        minSamplesLeaf: state.minSamplesLeaf,
        criterion: state.criterion,
      }),
    [state.datasetId, state.minSamplesLeaf, state.criterion],
  )

  const ds = curveData.dataset
  const effectiveDepth = reducedMotion ? state.maxDepth : Math.min(state.visibleDepth, state.maxDepth)

  const model = useMemo(
    () =>
      trainDecisionTree2D(ds.train, {
        maxDepth: effectiveDepth,
        minSamplesLeaf: state.minSamplesLeaf,
        criterion: state.criterion,
      }),
    [ds, effectiveDepth, state.minSamplesLeaf, state.criterion],
  )

  const trainAcc = useMemo(() => evaluateTreeAccuracy(model.root, ds.train), [model, ds])
  const valAcc = useMemo(() => evaluateTreeAccuracy(model.root, ds.val), [model, ds])
  const bestCurveRow = useMemo(
    () => curveData.rows.reduce((a, b) => (b.valAcc > a.valAcc ? b : a), curveData.rows[0]),
    [curveData],
  )

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    if (effectiveDepth >= state.maxDepth) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      setState((prev) => ({ ...prev, visibleDepth: Math.min(prev.maxDepth, Math.min(prev.visibleDepth, prev.maxDepth) + 1) }))
    }, 600)
    return () => clearTimeout(timer)
  }, [playing, reducedMotion, effectiveDepth, state.maxDepth])

  const dsMeta = TREE_DATASETS.find((d) => d.id === state.datasetId) || TREE_DATASETS[0]
  const isOverfitting = trainAcc - valAcc > 0.08 && effectiveDepth > bestCurveRow.depth

  // 2D decision boundary SVG
  const W = 360
  const H = 312
  const pad = { l: 46, r: 16, t: 18, b: 42 }
  const fx = (x) => pad.l + (x / 10) * (W - pad.l - pad.r)
  const fy = (y) => H - pad.b - (y / 10) * (H - pad.t - pad.b)

  // Complexity curve SVG
  const cW = 360
  const cH = 224
  const cPad = { l: 46, r: 18, t: 18, b: 44 }
  const minAcc = Math.min(...curveData.rows.flatMap((r) => [r.trainAcc, r.valAcc]))
  const yMin = Math.min(0.4, Math.max(0, Math.floor(minAcc * 5) / 5))
  const yTicks = []
  for (let v = yMin; v <= 1.001; v += 0.2) {
    yTicks.push(Number(v.toFixed(1)))
  }
  const cx = (d) => cPad.l + ((d - 1) / 5) * (cW - cPad.l - cPad.r)
  const cy = (acc) =>
    cH - cPad.b - ((Math.max(yMin, Math.min(1, acc)) - yMin) / Math.max(0.2, 1 - yMin)) * (cH - cPad.t - cPad.b)

  return (
    <div className="b4-root">
      <div className="b4-preset-row" role="group" aria-label="决策树数据集预设">
        {TREE_DATASETS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={'b4-preset-btn ' + (state.datasetId === d.id ? 'is-active' : '')}
            onClick={() => {
              setPlaying(false)
              setState({ datasetId: d.id, visibleDepth: state.maxDepth })
            }}
          >
            {d.label}
          </button>
        ))}
      </div>
      <p className="b4-guide-strip" data-lab-guide="decision-tree">
        <strong>先看</strong> 2D 轴平行切分与训练/验证深度曲线 → <strong>试着</strong>调最大树深、最小叶样本或切斜对角边界反例 → <strong>观察：</strong>
        {dsMeta.note}
      </p>

      <div className="b4-controls" aria-label="决策树剪枝就地调参栏">
        <div className="b4-control-item">
          <label htmlFor="b4-dt-depth">
            <span>最大树深</span>
            <strong>{state.maxDepth} 层</strong>
          </label>
          <input
            id="b4-dt-depth"
            type="range"
            min="1"
            max="6"
            step="1"
            value={state.maxDepth}
            onChange={(e) => {
              const d = Number(e.target.value)
              setPlaying(false)
              setState({ maxDepth: d, visibleDepth: d })
            }}
          />
        </div>
        <div className="b4-control-item">
          <label htmlFor="b4-dt-leaf">
            <span>叶节点最少样本</span>
            <strong>{state.minSamplesLeaf} 条</strong>
          </label>
          <input
            id="b4-dt-leaf"
            type="range"
            min="1"
            max="12"
            step="1"
            value={state.minSamplesLeaf}
            onChange={(e) => setState({ minSamplesLeaf: Number(e.target.value) })}
          />
        </div>
        <div className="b4-control-actions">
          <button
            type="button"
            className={'b4-tool-btn ' + (state.criterion === 'gini' ? 'is-active' : '')}
            onClick={() => setState({ criterion: 'gini' })}
          >
            准则：Gini 指数
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.criterion === 'entropy' ? 'is-active' : '')}
            onClick={() => setState({ criterion: 'entropy' })}
          >
            准则：信息增益 (Entropy)
          </button>
          <button
            type="button"
            className={'b4-tool-btn ' + (state.showVal ? 'is-active' : '')}
            onClick={() => setState({ showVal: !state.showVal })}
          >
            {state.showVal ? '显示验证集：开' : '显示验证集：关'}
          </button>
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() =>
              setState({
                snapshot: {
                  depth: effectiveDepth,
                  minLeaf: state.minSamplesLeaf,
                  trainAcc,
                  valAcc,
                  leaves: model.leafCount,
                },
              })
            }
          >
            保存剪枝快照
          </button>
          {state.snapshot && (
            <button type="button" className="b4-tool-btn" onClick={() => setState({ snapshot: null })}>
              清除快照
            </button>
          )}
          <button type="button" className="b4-tool-btn" onClick={() => { setPlaying(false); reset() }}>
            重置
          </button>
        </div>
      </div>

      {isOverfitting && (
        <div className="b4-alert is-danger" role="alert">
          <strong>过拟合信号：</strong>
          当前深度 {effectiveDepth}（{model.leafCount} 个叶节点）训练集准确率升至 {fmtPct(trainAcc)}，但验证集准确率落到{' '}
          {fmtPct(valAcc)}（泛化差距 {fmtPct(trainAcc - valAcc)}），低于深度 {bestCurveRow.depth} 时的验证峰值{' '}
          {fmtPct(bestCurveRow.valAcc)}。尝试调小 maxDepth 或增大 minSamplesLeaf 剪枝。
        </div>
      )}

      <div className="b4-kpi-grid">
        <div className="b4-kpi">
          <span className="b4-kpi-label">训练集准确率</span>
          <span className="b4-kpi-val">{fmtPct(trainAcc)}</span>
          <span className="b4-kpi-sub">{ds.train.length} 条训练样本</span>
        </div>
        <div className={'b4-kpi ' + (isOverfitting ? 'is-danger' : 'is-ok')}>
          <span className="b4-kpi-label">验证集准确率</span>
          <span className="b4-kpi-val">{fmtPct(valAcc)}</span>
          <span className="b4-kpi-sub">曲线最优：深度 {bestCurveRow.depth}（{fmtPct(bestCurveRow.valAcc)}）</span>
        </div>
        <div className="b4-kpi">
          <span className="b4-kpi-label">树结构规模</span>
          <span className="b4-kpi-val">{model.leafCount} 叶 / {model.splits.length} 次切分</span>
          <span className="b4-kpi-sub">准则：{state.criterion === 'gini' ? 'Gini' : 'Entropy'}</span>
        </div>
        {state.snapshot && (
          <div className="b4-kpi is-warn">
            <span className="b4-kpi-label">快照对照（深度 {state.snapshot.depth}）</span>
            <span className="b4-kpi-val">验 {fmtPct(state.snapshot.valAcc)}</span>
            <span className="b4-kpi-sub">
              训 {fmtPct(state.snapshot.trainAcc)} · {state.snapshot.leaves} 叶
            </span>
          </div>
        )}
      </div>

      {!reducedMotion && (
        <div className="b4-step-bar" aria-label="逐层分裂与剪枝回看">
          <button
            type="button"
            className="b4-tool-btn"
            onClick={() => {
              if (effectiveDepth >= state.maxDepth) setState({ visibleDepth: 1 })
              setPlaying((p) => !p)
            }}
          >
            {playing ? '暂停逐层分裂' : '逐层回放分裂过程'}
          </button>
          <input
            type="range"
            min="1"
            max={state.maxDepth}
            step="1"
            value={effectiveDepth}
            aria-label="当前展示深度"
            onChange={(e) => { setPlaying(false); setState({ visibleDepth: Number(e.target.value) }) }}
          />
          <span>
            当前展示深度 {effectiveDepth} / {state.maxDepth}
          </span>
        </div>
      )}

      <div className="b4-grid-2">
        <section className="b4-card" aria-label="二维轴平行切分决策边界图">
          <div className="b4-card-head">
            <h4>特征空间轴平行切分（深度 {effectiveDepth}）</h4>
            <span className="b4-card-sub">{dsMeta.xLabel} vs {dsMeta.yLabel}</span>
          </div>
          <svg viewBox={'0 0 ' + W + ' ' + H} className="b4-svg" role="img" aria-label="决策树二维分类边界">
            {/* Leaf decision regions */}
            {model.leaves.map((leaf) => (
              <rect
                key={leaf.id}
                x={fx(leaf.bounds.xMin)}
                y={fy(leaf.bounds.yMax)}
                width={Math.max(0, fx(leaf.bounds.xMax) - fx(leaf.bounds.xMin))}
                height={Math.max(0, fy(leaf.bounds.yMin) - fy(leaf.bounds.yMax))}
                fill={
                  leaf.prediction === 1
                    ? 'color-mix(in srgb, var(--u-teal) 22%, transparent)'
                    : 'color-mix(in srgb, var(--u-amber) 18%, transparent)'
                }
                stroke="color-mix(in srgb, var(--u-ink) 28%, transparent)"
                strokeWidth="1"
              />
            ))}

            {/* True diagonal boundary reference for oblique dataset */}
            {state.datasetId === 'oblique-boundary' && (
              <line
                x1={fx(0)}
                y1={fy(10)}
                x2={fx(10)}
                y2={fy(0)}
                stroke="var(--b4-violet)"
                strokeWidth="2"
                strokeDasharray="2 5"
                strokeLinecap="round"
              />
            )}

            {/* Split lines */}
            {model.splits.map((sp) =>
              sp.feature === 'x1' ? (
                <line
                  key={sp.id}
                  x1={fx(sp.threshold)}
                  y1={fy(sp.bounds.yMin)}
                  x2={fx(sp.threshold)}
                  y2={fy(sp.bounds.yMax)}
                  stroke="var(--u-ink)"
                  strokeWidth={Math.max(1, 2.2 - sp.depth * 0.3)}
                  opacity="0.7"
                />
              ) : (
                <line
                  key={sp.id}
                  x1={fx(sp.bounds.xMin)}
                  y1={fy(sp.threshold)}
                  x2={fx(sp.bounds.xMax)}
                  y2={fy(sp.threshold)}
                  stroke="var(--u-ink)"
                  strokeWidth={Math.max(1, 2.2 - sp.depth * 0.3)}
                  opacity="0.7"
                />
              ),
            )}

            {/* Train points (filled) */}
            {ds.train.map((pt, i) => (
              <circle
                key={'tr-' + i}
                cx={fx(pt.x1)}
                cy={fy(pt.x2)}
                r="3.2"
                fill={pt.y === 1 ? 'var(--u-teal)' : 'var(--u-amber)'}
                stroke="var(--b4-surface)"
                strokeWidth="0.8"
              />
            ))}

            {/* Validation points (hollow rings) */}
            {state.showVal &&
              ds.val.map((pt, i) => (
                <circle
                  key={'va-' + i}
                  cx={fx(pt.x1)}
                  cy={fy(pt.x2)}
                  r="3.6"
                  fill="none"
                  stroke={pt.y === 1 ? 'var(--u-teal)' : 'var(--u-amber)'}
                  strokeWidth="1.4"
                />
              ))}

            <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} className="b4-axis" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} className="b4-axis" />
            {[0, 5, 10].map((v) => (
              <g key={v}>
                <text x={fx(v)} y={H - pad.b + 15} textAnchor="middle" className="b4-axis-text">{v}</text>
                <text x={pad.l - 8} y={fy(v) + 4} textAnchor="end" className="b4-axis-text">{v}</text>
              </g>
            ))}
            <text
              x="14"
              y={pad.t + (H - pad.t - pad.b) / 2}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (pad.t + (H - pad.t - pad.b) / 2) + ')'}
              className="b4-axis-text"
            >
              x₂
            </text>
            <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 8} textAnchor="middle" className="b4-axis-text">
              x₁
            </text>
          </svg>
          <div className="b4-legend">
            <span><i className="b4-swatch" style={{ background: 'var(--u-teal)' }} />类别 1（实心训练点）</span>
            <span><i className="b4-swatch" style={{ background: 'var(--u-amber)' }} />类别 0（实心训练点）</span>
            {state.showVal && (
              <span><i className="b4-swatch is-hollow" style={{ borderColor: 'var(--u-teal)' }} />空心验证点（类别 1）</span>
            )}
            {state.showVal && (
              <span><i className="b4-swatch is-hollow" style={{ borderColor: 'var(--u-amber)' }} />空心验证点（类别 0）</span>
            )}
            {state.datasetId === 'oblique-boundary' && (
              <span><i className="b4-swatch is-line" style={{ borderColor: 'var(--b4-violet)' }} />真实斜边界 x₁+x₂=10（紫色点线）</span>
            )}
          </div>
        </section>

        <section className="b4-card" aria-label="深度复杂度曲线与过拟合对照">
          <div className="b4-card-head">
            <h4>训练集 vs 验证集准确率随深度变化</h4>
            <span className="b4-card-sub">minSamplesLeaf = {state.minSamplesLeaf}</span>
          </div>
          <svg viewBox={'0 0 ' + cW + ' ' + cH} className="b4-svg" role="img" aria-label="决策树深度与准确率曲线">
            <line x1={cPad.l} y1={cH - cPad.b} x2={cW - cPad.r} y2={cH - cPad.b} className="b4-axis" />
            <line x1={cPad.l} y1={cPad.t} x2={cPad.l} y2={cH - cPad.b} className="b4-axis" />
            {yTicks.map((a) => (
              <g key={a}>
                <line x1={cPad.l} y1={cy(a)} x2={cW - cPad.r} y2={cy(a)} className="b4-grid-line" />
                <text x={cPad.l - 8} y={cy(a) + (a === yMin ? 1 : 4)} textAnchor="end" className="b4-axis-text">{Math.round(a * 100)}%</text>
              </g>
            ))}
            {curveData.rows.map((r) => (
              <text key={r.depth} x={r.depth === 1 ? cx(r.depth) + 1 : cx(r.depth)} y={cH - cPad.b + 16} textAnchor={r.depth === 1 ? 'start' : 'middle'} className="b4-axis-text">
                d={r.depth}
              </text>
            ))}
            <text x={cPad.l + (cW - cPad.l - cPad.r) / 2} y={cH - 8} textAnchor="middle" className="b4-axis-text">
              最大深度 d
            </text>
            <line
              x1={cx(effectiveDepth)}
              y1={cPad.t}
              x2={cx(effectiveDepth)}
              y2={cH - cPad.b}
              stroke="var(--u-teal)"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <path
              d={curveData.rows.map((r, i) => (i === 0 ? 'M' : 'L') + cx(r.depth).toFixed(1) + ',' + cy(r.trainAcc).toFixed(1)).join(' ')}
              fill="none"
              stroke="var(--u-teal)"
              strokeWidth="2.2"
            />
            <path
              d={curveData.rows.map((r, i) => (i === 0 ? 'M' : 'L') + cx(r.depth).toFixed(1) + ',' + cy(r.valAcc).toFixed(1)).join(' ')}
              fill="none"
              stroke="var(--b4-rose)"
              strokeWidth="2.2"
            />
            {curveData.rows.map((r) => (
              <g key={'pts-' + r.depth}>
                <circle cx={cx(r.depth)} cy={cy(r.trainAcc)} r={r.depth === effectiveDepth ? 4.5 : 3} fill="var(--u-teal)" />
                <circle cx={cx(r.depth)} cy={cy(r.valAcc)} r={r.depth === effectiveDepth ? 4.5 : 3} fill="var(--b4-rose)" />
              </g>
            ))}
          </svg>
          <div className="b4-legend">
            <span><i className="b4-swatch" style={{ background: 'var(--u-teal)' }} />训练集准确率</span>
            <span><i className="b4-swatch" style={{ background: 'var(--b4-rose)' }} />验证集准确率</span>
          </div>

          <div className="b4-table-wrap">
            <table className="b4-table">
              <thead>
                <tr>
                  <th>深度</th>
                  <th>叶节点</th>
                  <th>训练</th>
                  <th>验证</th>
                  <th>泛化差</th>
                </tr>
              </thead>
              <tbody>
                {curveData.rows.map((r) => (
                  <tr
                    key={r.depth}
                    className={
                      r.depth === effectiveDepth
                        ? 'is-active'
                        : r.gap > 0.1
                          ? 'is-danger'
                          : ''
                    }
                  >
                    <td>d = {r.depth}</td>
                    <td>{r.leafCount}</td>
                    <td>{fmtPct(r.trainAcc)}</td>
                    <td>{fmtPct(r.valAcc)}</td>
                    <td>{fmtPct(r.gap)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {onUseConclusion && (
        <div className="b4-actions-bar">
          <button
            type="button"
            className="b4-tool-btn is-active"
            onClick={(ev) =>
              onUseConclusion(
                '决策树实验（' +
                  dsMeta.label +
                  '，准则 ' +
                  state.criterion +
                  '，minSamplesLeaf=' +
                  state.minSamplesLeaf +
                  '）：深度 ' +
                  effectiveDepth +
                  '（' +
                  model.leafCount +
                  ' 叶）训练准确率 ' +
                  fmtPct(trainAcc) +
                  '、验证准确率 ' +
                  fmtPct(valAcc) +
                  '；验证曲线最优点位于深度 ' +
                  bestCurveRow.depth +
                  '（' +
                  fmtPct(bestCurveRow.valAcc) +
                  '）。',
                ev.currentTarget,
              )
            }
          >
            将本次分裂与剪枝结论写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * 注册表与统一外框（与 Batch2 / Batch3 接口保持一致，零冲突独立挂载）
 * ========================================================================= */

export const BATCH4_UNIVERSITY_LABS = [
  {
    id: 'integer-programming',
    cardId: 'integer-programming',
    title: '整数规划分支定界与直接取整陷阱',
    badge: '分支定界',
    depth: 'deep',
    approach: 'LP 松弛 + 分支剪枝',
    summary: '在二维可行域与整数格点上对照 LP 最优、四舍五入违约/次优陷阱与分支定界逐步剪枝过程。',
    component: IntegerProgrammingLab,
  },
  {
    id: 'differential-equation',
    cardId: 'differential-equation',
    title: '微分方程与 SIR 传播步长灵敏度',
    badge: '数值稳定',
    depth: 'deep',
    approach: '欧拉 vs RK4 对照',
    summary: '就地调节传染率 β、恢复率 γ 与步长 Δt，区分显式欧拉大步长负人数发散与 RK4 守恒轨迹。',
    component: DifferentialEquationLab,
  },
  {
    id: 'discrete-events',
    cardId: 'discrete-events',
    title: '离散事件仿真与两阶段服务瓶颈排查',
    badge: '事件仿真',
    depth: 'deep',
    approach: '多组种子稳定性',
    summary: '按到达与离开事件推进两阶段串联服务台，核对人数守恒、观察瓶颈转移并统计多组随机种子波动。',
    component: DiscreteEventsLab,
  },
  {
    id: 'decision-tree',
    cardId: 'decision-tree',
    title: '决策树轴平行分裂与过拟合剪枝',
    badge: '过拟合边界',
    depth: 'deep',
    approach: '深度曲线 + 斜边界反例',
    summary: '调节最大深度、最小叶样本与分裂准则，观察训练/验证准确率分化及斜边界阶梯近似失效反例。',
    component: DecisionTreeLab,
  },
]

export const BATCH4_LAB_BY_ID = new Map(BATCH4_UNIVERSITY_LABS.map((lab) => [lab.cardId, lab]))

export function Batch4UniversityLabView({ cardId, onReturnToCard, onUseConclusion }) {
  const meta = BATCH4_LAB_BY_ID.get(cardId)
  const motion = useReducedMotionPreference()
  if (!meta) return null
  const LabComponent = meta.component

  return (
    <section
      className={'b4-shell ' + (motion.reducedMotion ? 'is-reduced-motion' : '')}
      aria-label={meta.title}
    >
      <header className="b4-shell-head">
        <div className="b4-shell-meta">
          <span className="b4-shell-badge">{meta.badge}</span>
          <p>{meta.summary}</p>
        </div>
        <div className="b4-head-actions">
          <button
            type="button"
            className="b4-tool-btn"
            aria-pressed={motion.reducedMotion}
            onClick={motion.toggleManualStatic}
            title="遵循 prefers-reduced-motion，也可手动切换静态对照模式"
          >
            {motion.reducedMotion ? '静态对照模式：开' : '静态对照模式：关'}
          </button>
          {onReturnToCard && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <button type="button" className="b4-return-card-btn" onClick={() => onReturnToCard('#rich-formula')}>
                ← 返回知识卡片查看公式
              </button>
              <button
                type="button"
                className="b4-tool-btn"
                style={{ minHeight: 32, fontSize: '12.5px', padding: '5px 11px' }}
                onClick={() => onReturnToCard('#rich-boundaries')}
              >
                查阅选型边界
              </button>
            </div>
          )}
        </div>
      </header>
      <LabComponent onUseConclusion={onUseConclusion} reducedMotion={motion.reducedMotion} />
    </section>
  )
}
