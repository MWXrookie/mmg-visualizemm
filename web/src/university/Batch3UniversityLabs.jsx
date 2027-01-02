import React, { useEffect, useMemo, useState } from 'react'
import {
  MC_SCENARIOS,
  runMonteCarloEnsemble,
  QUEUE_PRESETS,
  compareFastVsDualSlow,
  runQueueEnsemble,
  buildCriticalExplosionTable,
  PCA_DATASETS,
  preparePcaData,
  computePca2D,
  evaluateProjectionAngle,
  computeAngleVarianceCurve,
} from './batch3LabsMath.js'
import './batch3-labs.css'

/* =========================================================================
 * 会话级实验状态记忆（遵循总纲 §1.3：返回知识卡片查看公式后再进实验室恢复进度）
 * ========================================================================= */

const batch3SessionState = new Map()

export function getBatch3LabSessionState(labId, fallback) {
  if (batch3SessionState.has(labId)) return batch3SessionState.get(labId)
  return typeof fallback === 'function' ? fallback() : fallback
}

export function setBatch3LabSessionState(labId, nextState) {
  batch3SessionState.set(labId, nextState)
}

export function resetBatch3LabSessionState(labId) {
  if (labId) batch3SessionState.delete(labId)
  else batch3SessionState.clear()
}

function usePersistedBatch3State(labId, initialFactory) {
  const [state, setState] = useState(() => getBatch3LabSessionState(labId, initialFactory))
  const update = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      setBatch3LabSessionState(labId, next)
      return next
    })
  }
  const reset = () => {
    const fresh = initialFactory()
    setBatch3LabSessionState(labId, fresh)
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

function fmtNum(v, digits = 3) {
  if (!Number.isFinite(v)) return '∞（发散）'
  return v.toFixed(digits)
}

function fmtPct(v, digits = 1) {
  if (!Number.isFinite(v)) return '—'
  return (v * 100).toFixed(digits) + '%'
}

/* =========================================================================
 * Lab 1 · 蒙特卡洛仿真实验室（关联卡片：monte-carlo）
 * ========================================================================= */

const MC_DEFAULT = () => ({
  scenarioId: 'engineering-risk',
  n: 800,
  visibleN: 800,
  seed: 101,
  numTrials: 10,
  param: 0.55,
  snapshot: null,
})

function MonteCarloLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch3State('monte-carlo', MC_DEFAULT)
  const [playing, setPlaying] = useState(false)
  const [prevVisibleN, setPrevVisibleN] = useState(state.visibleN)

  const scenario = MC_SCENARIOS.find((s) => s.id === state.scenarioId) || MC_SCENARIOS[0]

  const ensemble = useMemo(
    () => runMonteCarloEnsemble(state.scenarioId, state.n, state.numTrials, state.seed, state.param),
    [state.scenarioId, state.n, state.numTrials, state.seed, state.param],
  )

  const primaryTrial = ensemble.trials[0]
  const effectiveVisibleN = Math.min(state.visibleN, primaryTrial.points.length)

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    const timer = setInterval(() => {
      setState((prev) => {
        const cap = Math.min(prev.n, 2000)
        const step = Math.max(20, Math.round(cap / 20))
        if (prev.visibleN >= cap) {
          setPlaying(false)
          return prev
        }
        setPrevVisibleN(prev.visibleN)
        return { ...prev, visibleN: Math.min(cap, prev.visibleN + step) }
      })
    }, 220)
    return () => clearInterval(timer)
  }, [playing, reducedMotion])

  const visiblePoints = primaryTrial.points.slice(0, effectiveVisibleN)
  const visibleHits = visiblePoints.reduce((s, p) => s + (p.inside ? 1 : 0), 0)
  const visibleEst = effectiveVisibleN > 0 ? visibleHits / effectiveVisibleN : 0

  const snapshotStale =
    state.snapshot &&
    (state.snapshot.scenarioId !== state.scenarioId ||
      state.snapshot.n !== state.n ||
      state.snapshot.seed !== state.seed ||
      Math.abs(state.snapshot.param - state.param) > 1e-9)

  const selectScenario = (sc) => {
    setPlaying(false)
    setPrevVisibleN(0)
    setState((prev) => ({
      ...prev,
      scenarioId: sc.id,
      param: sc.defaultParam,
      visibleN: Math.min(prev.n, 2000),
    }))
  }

  const recordSnapshot = () => {
    setState((prev) => ({
      ...prev,
      snapshot: {
        scenarioId: prev.scenarioId,
        scenarioLabel: scenario.shortLabel,
        n: prev.n,
        seed: prev.seed,
        param: prev.param,
        mean: ensemble.mean,
        sd: ensemble.sd,
        meanAbsError: ensemble.meanAbsError,
      },
    }))
  }

  const svgW = 376
  const svgH = 228
  const padL = 52
  const padR = 14
  const padT = 18
  const padB = 42
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB
  const trueVal = ensemble.trueValue
  const spanY = Math.max(0.14, Math.min(0.45, (ensemble.envelope[0]?.halfWidth || 0.18) * 1.4))
  const yMin = Math.max(0, trueVal - spanY)
  const yMax = Math.min(1, trueVal + spanY)
  const mapX = (nVal) => padL + (Math.min(nVal, state.n) / Math.max(1, state.n)) * plotW
  const mapY = (v) => padT + ((yMax - Math.max(yMin, Math.min(yMax, v))) / Math.max(1e-6, yMax - yMin)) * plotH

  const envelopePath = useMemo(() => {
    if (!ensemble.envelope.length) return ''
    const upper = ensemble.envelope
      .map((e, i) => (i === 0 ? 'M ' : 'L ') + mapX(e.n).toFixed(1) + ' ' + mapY(e.upper).toFixed(1))
      .join(' ')
    const lower = [...ensemble.envelope]
      .reverse()
      .map((e) => 'L ' + mapX(e.n).toFixed(1) + ' ' + mapY(e.lower).toFixed(1))
      .join(' ')
    return upper + ' ' + lower + ' Z'
  }, [ensemble, yMin, yMax, state.n])

  const buildCurvePath = (checkpoints, capN) => {
    const filtered = checkpoints.filter((c) => c.n <= capN)
    if (!filtered.length) return ''
    return filtered
      .map((c, i) => (i === 0 ? 'M ' : 'L ') + mapX(c.n).toFixed(1) + ' ' + mapY(c.estimate).toFixed(1))
      .join(' ')
  }

  const scatterOx = 36
  const scatterOy = 16
  const boundarySvgPath = useMemo(() => {
    if (state.scenarioId === 'quarter-circle') {
      const r = state.param
      const pts = []
      for (let i = 0; i <= 48; i++) {
        const th = (i / 48) * (Math.PI / 2)
        const px = scatterOx + r * Math.cos(th) * 200
        const py = scatterOy + 200 - r * Math.sin(th) * 200
        pts.push((i === 0 ? 'M ' : 'L ') + px.toFixed(1) + ' ' + py.toFixed(1))
      }
      return pts.join(' ')
    }
    if (state.scenarioId === 'complex-lobe') {
      const a = state.param
      const pts = []
      for (let i = 0; i <= 96; i++) {
        const th = (i / 96) * 2 * Math.PI
        const rad = a * 0.42 * (1 + 0.28 * Math.cos(3 * th) - 0.14 * Math.sin(2 * th))
        const x = 0.48 + rad * Math.cos(th)
        const y = 0.5 + rad * Math.sin(th)
        pts.push((i === 0 ? 'M ' : 'L ') + (scatterOx + x * 200).toFixed(1) + ' ' + (scatterOy + 200 - y * 200).toFixed(1))
      }
      return pts.join(' ') + ' Z'
    }
    const p1x = (55 - 55) / 90
    const p1y = (55 - 40) / 80
    const p2x = (120 - 55) / 90
    const p2y = (120 - 40) / 80
    return (
      'M ' +
      (scatterOx + p1x * 200).toFixed(1) +
      ' ' +
      (scatterOy + 200 - p1y * 200).toFixed(1) +
      ' L ' +
      (scatterOx + p2x * 200).toFixed(1) +
      ' ' +
      (scatterOy + 200 - p2y * 200).toFixed(1)
    )
  }, [state.scenarioId, state.param])

  return (
    <div className="b3-root">
      <div className="b3-preset-row">
        {MC_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            className="b3-preset-btn"
            aria-pressed={state.scenarioId === sc.id}
            onClick={() => selectScenario(sc)}
          >
            {sc.label}
          </button>
        ))}
        <button type="button" className="b3-tool-btn is-accent b3-spacer" onClick={recordSnapshot}>
          记录当前对照快照
        </button>
        <button
          type="button"
          className="b3-tool-btn"
          onClick={() => {
            setPlaying(false)
            reset()
          }}
        >
          恢复默认
        </button>
      </div>

      <p className="b3-guide-strip" data-lab-guide="monte-carlo">
        <strong>先看</strong>二维抽样分布与 ±1.96σ/√N 收敛包络 → <strong>试着</strong>把样本量 N 翻 4 倍或调节相关系数与随机种子 → <strong>观察：</strong>
        {scenario.description}
      </p>

      <div className="b3-controls-grid">
        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>样本量 N（收敛阶 1/√N）</span>
            <span className="b3-control-val">{state.n}</span>
          </span>
          <input
            type="range"
            min="50"
            max="2000"
            step="50"
            value={state.n}
            onChange={(e) => {
              const nextN = Number(e.target.value)
              setPlaying(false)
              setState((prev) => ({ ...prev, n: nextN, visibleN: nextN }))
            }}
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>基准随机种子（可复现）</span>
            <span className="b3-control-val">#{state.seed}</span>
          </span>
          <input
            type="range"
            min="1"
            max="500"
            step="1"
            value={state.seed}
            onChange={(e) => setState((prev) => ({ ...prev, seed: Number(e.target.value) }))}
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>{scenario.paramLabel}</span>
            <span className="b3-control-val">{state.param.toFixed(2)}</span>
          </span>
          <input
            type="range"
            min={scenario.paramMin}
            max={scenario.paramMax}
            step={scenario.paramStep}
            value={state.param}
            onChange={(e) => setState((prev) => ({ ...prev, param: Number(e.target.value) }))}
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>独立并行运行组数 K</span>
            <span className="b3-control-val">{state.numTrials} 组</span>
          </span>
          <input
            type="range"
            min="5"
            max="16"
            step="1"
            value={state.numTrials}
            onChange={(e) => setState((prev) => ({ ...prev, numTrials: Number(e.target.value) }))}
          />
        </label>
      </div>

      <div className="b3-playback-bar">
        <button
          type="button"
          className="b3-tool-btn is-accent"
          onClick={() => {
            if (reducedMotion) {
              setPrevVisibleN(0)
              setState((prev) => ({ ...prev, visibleN: Math.min(prev.n, 2000) }))
              return
            }
            if (effectiveVisibleN >= Math.min(state.n, 2000)) {
              setPrevVisibleN(0)
              setState((prev) => ({ ...prev, visibleN: 20 }))
              setPlaying(true)
            } else {
              setPlaying((p) => !p)
            }
          }}
        >
          {reducedMotion ? '静态展示全量' : playing ? '暂停投点' : '分批投点播放'}
        </button>
        <button
          type="button"
          className="b3-tool-btn"
          onClick={() => {
            setPlaying(false)
            setPrevVisibleN(effectiveVisibleN)
            setState((prev) => ({ ...prev, visibleN: Math.min(prev.n, effectiveVisibleN + 100) }))
          }}
        >
          +100 点
        </button>
        <label className="b3-playback-scrub">
          <span>
            回看进度：{effectiveVisibleN} / {state.n}
          </span>
          <input
            type="range"
            min="20"
            max={Math.min(state.n, 2000)}
            step="10"
            value={effectiveVisibleN}
            onChange={(e) => {
              setPlaying(false)
              setPrevVisibleN(effectiveVisibleN)
              setState((prev) => ({ ...prev, visibleN: Number(e.target.value) }))
            }}
          />
        </label>
      </div>

      {state.snapshot && (
        <div className={'b3-snapshot-banner ' + (snapshotStale ? '' : 'is-synced')}>
          <div>
            <span className="b3-snapshot-tag">
              {snapshotStale ? '历史对照（上游参数已变更）' : '当前快照基准'}
            </span>
            <span>
              快照（{state.snapshot.scenarioLabel} · N={state.snapshot.n} · 种子#{state.snapshot.seed}）：
              多组均值 {fmtNum(state.snapshot.mean, 4)}，标准差 {fmtNum(state.snapshot.sd, 4)}，平均误差{' '}
              {fmtNum(state.snapshot.meanAbsError, 4)}
            </span>
          </div>
          <div>
            <strong>
              Δ标准差：{ensemble.sd - state.snapshot.sd >= 0 ? '+' : ''}
              {fmtNum(ensemble.sd - state.snapshot.sd, 4)}
            </strong>
          </div>
        </div>
      )}

      <div className="b3-kpi-grid">
        <div className="b3-kpi">
          <span className="b3-kpi-label">解析/高精度基准真值</span>
          <span className="b3-kpi-value">{fmtNum(trueVal, 4)}</span>
          <span className="b3-kpi-sub">{scenario.trueLabel}</span>
        </div>
        <div className="b3-kpi is-highlight">
          <span className="b3-kpi-label">当前单次轨迹（种子#{state.seed}）</span>
          <span className="b3-kpi-value">{fmtNum(visibleEst, 4)}</span>
          <span className="b3-kpi-sub">绝对误差 {fmtNum(Math.abs(visibleEst - trueVal), 4)}</span>
        </div>
        <div className="b3-kpi">
          <span className="b3-kpi-label">{state.numTrials} 组独立运行均值 ± SD</span>
          <span className="b3-kpi-value">
            {fmtNum(ensemble.mean, 4)} ± {fmtNum(ensemble.sd, 4)}
          </span>
          <span className="b3-kpi-sub">理论标准误 σ/√N = {fmtNum(ensemble.theoreticalSd, 4)}</span>
        </div>
        <div className="b3-kpi">
          <span className="b3-kpi-label">跨种子误差区间（最稳 ~ 最偏）</span>
          <span className="b3-kpi-value">
            {fmtNum(ensemble.minAbsError, 4)} ~ {fmtNum(ensemble.maxAbsError, 4)}
          </span>
          <span className="b3-kpi-sub">95% CI 覆盖真值比例：{fmtPct(ensemble.coverRate, 0)}</span>
        </div>
      </div>

      <div className="b3-viz-grid">
        <section className="b3-card">
          <div className="b3-card-head">
            <h4>随机抽样空间（当前第 {effectiveVisibleN} 点）</h4>
            <span className="b3-card-note">
              命中 {visibleHits} / {effectiveVisibleN}（{fmtPct(visibleEst, 2)}）
            </span>
          </div>
          <svg className="b3-svg" viewBox="0 0 256 244" role="img" aria-label="蒙特卡洛二维抽样画布">
            <rect x={scatterOx} y={scatterOy} width="200" height="200" fill="none" className="b3-axis-line" />
            <path d={boundarySvgPath} fill="none" stroke="var(--u-teal)" strokeWidth="1.8" strokeDasharray="5 3" />
            {visiblePoints.map((pt) => {
              const isNew = pt.index > prevVisibleN && !reducedMotion
              return (
                <circle
                  key={pt.index}
                  cx={(scatterOx + pt.x * 200).toFixed(1)}
                  cy={(scatterOy + 200 - pt.y * 200).toFixed(1)}
                  r={isNew ? 2.8 : 1.9}
                  fill={pt.inside ? 'var(--u-teal)' : 'var(--b3-slate)'}
                  fillOpacity={isNew ? 0.95 : pt.inside ? 0.72 : 0.38}
                />
              )
            })}
            <text
              x="14"
              y={scatterOy + 100}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (scatterOy + 100) + ')'}
              className="b3-axis-text"
            >
              {state.scenarioId === 'engineering-risk' ? '结构荷载 S（归一化）' : '坐标 y ∈ [0, 1]'}
            </text>
            <text x={scatterOx + 100} y="234" textAnchor="middle" className="b3-axis-text">
              {state.scenarioId === 'engineering-risk' ? '结构抗力 R（归一化）' : '坐标 x ∈ [0, 1]'}
            </text>
          </svg>
          <div className="b3-legend">
            <span>
              <i className="b3-swatch" style={{ background: 'var(--u-teal)' }} />
              落入目标域 / 触发失效
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-slate)' }} />
              域外安全样本
            </span>
          </div>
        </section>

        <section className="b3-card">
          <div className="b3-card-head">
            <h4>{state.numTrials} 组独立轨迹 vs ±1.96σ/√N 理论包络</h4>
            <span className="b3-card-note">样本量翻 4 倍，误差带仅收窄一半</span>
          </div>
          <svg
            className="b3-svg"
            viewBox={'0 0 ' + svgW + ' ' + svgH}
            role="img"
            aria-label="蒙特卡洛多组收敛曲线与理论包络"
          >
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} className="b3-axis-line" />
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} className="b3-axis-line" />
            <path
              d={envelopePath}
              fill="var(--u-teal)"
              fillOpacity="0.12"
              stroke="var(--u-teal)"
              strokeOpacity="0.35"
              strokeDasharray="4 3"
            />
            <line
              x1={padL}
              y1={mapY(trueVal)}
              x2={padL + plotW}
              y2={mapY(trueVal)}
              stroke="var(--u-ink)"
              strokeWidth="1.2"
              strokeDasharray="5 3"
            />
            {ensemble.trials.slice(1).map((tr) => (
              <path
                key={tr.seed}
                d={buildCurvePath(tr.checkpoints, state.n)}
                fill="none"
                stroke="var(--b3-slate)"
                strokeOpacity="0.35"
                strokeWidth="1.15"
              />
            ))}
            <path
              d={buildCurvePath(primaryTrial.checkpoints, effectiveVisibleN)}
              fill="none"
              stroke="var(--b3-rose)"
              strokeWidth="2.2"
              className="b3-smooth-line"
            />
            <text
              x="14"
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (padT + plotH / 2) + ')'}
              className="b3-axis-text"
            >
              估计值
            </text>
            {Math.abs(mapY(trueVal) - mapY(yMax)) > 14 && (
              <text x={padL - 5} y={mapY(yMax) + 3} textAnchor="end" className="b3-axis-text">
                {yMax.toFixed(2)}
              </text>
            )}
            <text x={padL - 5} y={mapY(trueVal) + 3} textAnchor="end" className="b3-axis-text">
              {trueVal.toFixed(2)}
            </text>
            {Math.abs(mapY(yMin) - mapY(trueVal)) > 14 && (
              <text x={padL - 5} y={mapY(yMin) + 3} textAnchor="end" className="b3-axis-text">
                {yMin.toFixed(2)}
              </text>
            )}
            <text x={padL + plotW} y={padT + plotH + 15} textAnchor="end" className="b3-axis-text">
              N = {state.n}
            </text>
            <text x={padL} y={padT + plotH + 15} textAnchor="start" className="b3-axis-text">
              N = 10
            </text>
            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" className="b3-axis-text">
              抽样次数 N
            </text>
          </svg>
          <div className="b3-legend">
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-rose)' }} />
              当前选中轨迹（种子#{state.seed}）
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-slate)' }} />
              其余 {state.numTrials - 1} 组独立种子
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--u-teal)', opacity: 0.4 }} />
              ±1.96σ/√N 包络
            </span>
          </div>
        </section>
      </div>

      <div className="b3-alert">
        <strong>建模观察：</strong>
        {scenario.description} 当前 {state.numTrials} 组独立仿真中，单次绝对误差介于{' '}
        <strong>{fmtNum(ensemble.minAbsError, 4)}</strong> 与 <strong>{fmtNum(ensemble.maxAbsError, 4)}</strong>{' '}
        之间，多组实测标准差（{fmtNum(ensemble.sd, 4)}）与理论标准误 σ/√N（{fmtNum(ensemble.theoreticalSd, 4)}）吻合。
        汇报蒙特卡洛结果时应同时给出样本量 N、随机种子与标准误，避免只截取单次偶然接近真值的运行。
      </div>

      {onUseConclusion && (
        <div className="b3-actions-bar">
          <button
            type="button"
            className="b3-tool-btn is-accent"
            onClick={(ev) =>
              onUseConclusion(
                '蒙特卡洛（' +
                  scenario.shortLabel +
                  '，N=' +
                  state.n +
                  '，' +
                  state.numTrials +
                  ' 组独立种子）：估计均值 ' +
                  fmtNum(ensemble.mean, 4) +
                  ' ± ' +
                  fmtNum(ensemble.sd, 4) +
                  '（理论 σ/√N=' +
                  fmtNum(ensemble.theoreticalSd, 4) +
                  '），跨种子误差范围 ' +
                  fmtNum(ensemble.minAbsError, 4) +
                  '~' +
                  fmtNum(ensemble.maxAbsError, 4) +
                  '。',
                ev.currentTarget,
              )
            }
          >
            将本次蒙特卡洛稳定性观察写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab 2 · 排队论 M/M/1 与多窗口对照实验室（关联卡片：queuing-theory）
 * ========================================================================= */

const QUEUE_DEFAULT = () => ({
  presetId: 'canteen-normal',
  lambda: 14,
  mu: 20,
  c: 1,
  horizon: 20,
  seed: 202,
  eventIdx: 9999,
  snapshot: null,
})

function QueuingTheoryLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch3State('queuing-theory', QUEUE_DEFAULT)
  const [playing, setPlaying] = useState(false)

  const ensemble = useMemo(
    () => runQueueEnsemble(state.lambda, state.mu, state.c, state.horizon, 8, state.seed),
    [state.lambda, state.mu, state.c, state.horizon, state.seed],
  )
  const analytical = ensemble.analytical
  const primarySim = ensemble.trials[0]
  const maxEventIdx = Math.max(0, primarySim.events.length - 1)
  const curIdx = Math.min(state.eventIdx, maxEventIdx)
  const curEvent = primarySim.events[curIdx] || primarySim.events[0]

  const totalCap = state.c * state.mu
  const strategyCompare = useMemo(
    () => compareFastVsDualSlow(state.lambda, totalCap / 2),
    [state.lambda, totalCap],
  )

  const explosionTable = useMemo(
    () => buildCriticalExplosionTable(state.mu, state.c),
    [state.mu, state.c],
  )

  useEffect(() => {
    if (!playing || reducedMotion) return undefined
    const timer = setInterval(() => {
      setState((prev) => {
        const step = Math.max(2, Math.round(maxEventIdx / 35))
        if (prev.eventIdx >= maxEventIdx) {
          setPlaying(false)
          return prev
        }
        return { ...prev, eventIdx: Math.min(maxEventIdx, prev.eventIdx + step) }
      })
    }, 180)
    return () => clearInterval(timer)
  }, [playing, reducedMotion, maxEventIdx])

  const snapshotStale =
    state.snapshot &&
    (Math.abs(state.snapshot.lambda - state.lambda) > 1e-6 ||
      Math.abs(state.snapshot.mu - state.mu) > 1e-6 ||
      state.snapshot.c !== state.c)

  const applyPreset = (p) => {
    setPlaying(false)
    setState((prev) => ({
      ...prev,
      presetId: p.id,
      lambda: p.lambda,
      mu: p.mu,
      c: p.c,
      horizon: p.horizon,
      eventIdx: 9999,
    }))
  }

  const recordSnapshot = () => {
    setState((prev) => ({
      ...prev,
      snapshot: {
        lambda: prev.lambda,
        mu: prev.mu,
        c: prev.c,
        rho: analytical.rho,
        stable: analytical.stable,
        Lq: analytical.Lq,
        avgLq: ensemble.avgLq,
      },
    }))
  }

  const svgW = 376
  const svgH = 228
  const padL = 52
  const padR = 14
  const padT = 18
  const padB = 42
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB
  const maxQ = Math.max(
    6,
    ...ensemble.meanTrajectory.map((p) => p.maxQ),
    analytical.stable && Number.isFinite(analytical.Lq) ? analytical.Lq * 1.4 : 0,
  )
  const mapX = (tVal) => padL + (tVal / Math.max(1e-6, state.horizon)) * plotW
  const mapY = (qVal) => padT + ((maxQ - Math.min(maxQ, qVal)) / Math.max(1, maxQ)) * plotH

  const bandPath = useMemo(() => {
    const pts = ensemble.meanTrajectory
    if (!pts.length) return ''
    const upper = pts
      .map((p, i) => (i === 0 ? 'M ' : 'L ') + mapX(p.t).toFixed(1) + ' ' + mapY(p.maxQ).toFixed(1))
      .join(' ')
    const lower = [...pts]
      .reverse()
      .map((p) => 'L ' + mapX(p.t).toFixed(1) + ' ' + mapY(p.minQ).toFixed(1))
      .join(' ')
    return upper + ' ' + lower + ' Z'
  }, [ensemble, maxQ, state.horizon])

  const meanPath = useMemo(
    () =>
      ensemble.meanTrajectory
        .map((p, i) => (i === 0 ? 'M ' : 'L ') + mapX(p.t).toFixed(1) + ' ' + mapY(p.meanQ).toFixed(1))
        .join(' '),
    [ensemble, maxQ, state.horizon],
  )

  const primaryPath = useMemo(() => {
    const slice = primarySim.events.slice(0, curIdx + 1)
    if (!slice.length) return ''
    const cmds = ['M ' + mapX(slice[0].t).toFixed(1) + ' ' + mapY(slice[0].queueLen).toFixed(1)]
    for (let i = 1; i < slice.length; i++) {
      cmds.push('L ' + mapX(slice[i].t).toFixed(1) + ' ' + mapY(slice[i - 1].queueLen).toFixed(1))
      cmds.push('L ' + mapX(slice[i].t).toFixed(1) + ' ' + mapY(slice[i].queueLen).toFixed(1))
    }
    return cmds.join(' ')
  }, [primarySim, curIdx, maxQ, state.horizon])

  const activeQueuePreset = QUEUE_PRESETS.find((p) => p.id === state.presetId)

  return (
    <div className="b3-root">
      <div className="b3-preset-row">
        {QUEUE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="b3-preset-btn"
            aria-pressed={state.presetId === p.id}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
        <button type="button" className="b3-tool-btn is-accent b3-spacer" onClick={recordSnapshot}>
          记录当前对照快照
        </button>
        <button
          type="button"
          className="b3-tool-btn"
          onClick={() => {
            setPlaying(false)
            reset()
          }}
        >
          恢复默认
        </button>
      </div>

      <p className="b3-guide-strip" data-lab-guide="queuing-theory">
        <strong>先看</strong>服务强度 ρ 与 8 组队长仿真波动带 → <strong>试着</strong>把到达率 λ 推近或超过 c·μ 并对比单快/双慢窗口 → <strong>观察：</strong>
        {activeQueuePreset ? activeQueuePreset.note : '观察 ρ 越过 0.85 后平均队长非线性跃升，以及 ρ ≥ 1 时稳态发散。'}
      </p>

      <div className="b3-controls-grid">
        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>到达率 λ（人/小时）</span>
            <span className="b3-control-val">{state.lambda.toFixed(1)}</span>
          </span>
          <input
            type="range"
            min="2"
            max="48"
            step="0.5"
            value={state.lambda}
            onChange={(e) =>
              setState((prev) => ({ ...prev, presetId: 'custom', lambda: Number(e.target.value), eventIdx: 9999 }))
            }
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>单窗口服务率 μ（人/小时）</span>
            <span className="b3-control-val">{state.mu.toFixed(1)}</span>
          </span>
          <input
            type="range"
            min="5"
            max="35"
            step="1"
            value={state.mu}
            onChange={(e) =>
              setState((prev) => ({ ...prev, presetId: 'custom', mu: Number(e.target.value), eventIdx: 9999 }))
            }
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>并行窗口数 c（M/M/c）</span>
            <span className="b3-control-val">{state.c} 个窗口</span>
          </span>
          <input
            type="range"
            min="1"
            max="4"
            step="1"
            value={state.c}
            onChange={(e) =>
              setState((prev) => ({ ...prev, presetId: 'custom', c: Number(e.target.value), eventIdx: 9999 }))
            }
          />
        </label>

        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>随机种子（8 组并行仿真）</span>
            <span className="b3-control-val">#{state.seed}</span>
          </span>
          <input
            type="range"
            min="100"
            max="500"
            step="1"
            value={state.seed}
            onChange={(e) => setState((prev) => ({ ...prev, seed: Number(e.target.value) }))}
          />
        </label>
      </div>

      <div className="b3-playback-bar">
        <button
          type="button"
          className="b3-tool-btn is-accent"
          onClick={() => {
            if (reducedMotion) {
              setState((prev) => ({ ...prev, eventIdx: maxEventIdx }))
              return
            }
            if (curIdx >= maxEventIdx) {
              setState((prev) => ({ ...prev, eventIdx: 0 }))
              setPlaying(true)
            } else {
              setPlaying((p) => !p)
            }
          }}
        >
          {reducedMotion ? '静态全轨迹' : playing ? '暂停演化' : '逐步推进事件'}
        </button>
        <button
          type="button"
          className="b3-tool-btn"
          onClick={() => {
            setPlaying(false)
            setState((prev) => ({ ...prev, eventIdx: Math.min(maxEventIdx, curIdx + 10) }))
          }}
        >
          +10 事件
        </button>
        <label className="b3-playback-scrub">
          <span>
            时刻 t = {curEvent.t.toFixed(2)}h · 排队 {curEvent.queueLen} 人 / 在服 {curEvent.busy} 人
          </span>
          <input
            type="range"
            min="0"
            max={maxEventIdx}
            step="1"
            value={curIdx}
            onChange={(e) => {
              setPlaying(false)
              setState((prev) => ({ ...prev, eventIdx: Number(e.target.value) }))
            }}
          />
        </label>
      </div>

      {state.snapshot && (
        <div className={'b3-snapshot-banner ' + (snapshotStale ? '' : 'is-synced')}>
          <div>
            <span className="b3-snapshot-tag">
              {snapshotStale ? '历史对照（上游参数已变更）' : '当前快照基准'}
            </span>
            <span>
              快照（λ={state.snapshot.lambda.toFixed(1)}, μ={state.snapshot.mu.toFixed(1)}, c={state.snapshot.c}, ρ=
              {state.snapshot.rho.toFixed(2)}）：理论 Lq = {state.snapshot.stable ? fmtNum(state.snapshot.Lq, 2) : '发散'}，
              8 组仿真均值 = {fmtNum(state.snapshot.avgLq, 2)} 人
            </span>
          </div>
          <div>
            <strong>
              Δ仿真平均队长：{ensemble.avgLq - state.snapshot.avgLq >= 0 ? '+' : ''}
              {fmtNum(ensemble.avgLq - state.snapshot.avgLq, 2)} 人
            </strong>
          </div>
        </div>
      )}

      <div className="b3-kpi-grid">
        <div
          className={
            'b3-kpi ' + (analytical.diverged ? 'is-danger' : analytical.rho >= 0.85 ? 'is-highlight' : '')
          }
        >
          <span className="b3-kpi-label">服务强度 ρ = λ / (c·μ)</span>
          <span className="b3-kpi-value">{analytical.rho.toFixed(3)}</span>
          <span className="b3-kpi-sub">
            {analytical.diverged
              ? '稳态不存在 · 系统发散'
              : analytical.rho >= 0.85
                ? '接近临界爆炸区'
                : '系统满足稳态条件 ρ < 1'}
          </span>
        </div>

        <div className={'b3-kpi ' + (analytical.diverged ? 'is-danger' : '')}>
          <span className="b3-kpi-label">理论稳态排队人数 Lq</span>
          <span className="b3-kpi-value">
            {analytical.stable ? fmtNum(analytical.Lq, 2) + ' 人' : '∞（无稳态）'}
          </span>
          <span className="b3-kpi-sub">
            {analytical.stable
              ? '8 组仿真均值 ' + fmtNum(ensemble.avgLq, 2) + ' 人'
              : '仿真末期均积压 ' + fmtNum(ensemble.meanFinalQueue, 1) + ' 人'}
          </span>
        </div>

        <div className={'b3-kpi ' + (analytical.diverged ? 'is-danger' : '')}>
          <span className="b3-kpi-label">平均排队等待 Wq（分钟）</span>
          <span className="b3-kpi-value">
            {analytical.stable ? fmtNum(analytical.Wq * 60, 1) + ' min' : '随时间持续增长'}
          </span>
          <span className="b3-kpi-sub">
            {analytical.stable
              ? '总逗留 W = ' + fmtNum(analytical.W * 60, 1) + ' min（含服务）'
              : '仿真期内均等待 ' + fmtNum(ensemble.avgWait * 60, 1) + ' min'}
          </span>
        </div>

        <div className="b3-kpi">
          <span className="b3-kpi-label">Little 定律校验 L = λ·W</span>
          <span className="b3-kpi-value">
            {analytical.stable
              ? fmtNum(analytical.L, 2) + ' = ' + fmtNum(analytical.littleCheckL, 2)
              : '仅在稳态成立'}
          </span>
          <span className="b3-kpi-sub">
            {analytical.stable ? '排队概率 P(等待) = ' + fmtPct(analytical.pWait, 1) : 'ρ ≥ 1 时不可套用稳态公式'}
          </span>
        </div>
      </div>

      {analytical.diverged && (
        <div className="b3-alert is-danger">
          <strong>不可行 / 发散诊断（保留真实结果）：</strong>
          {analytical.reason} 此时 8 组仿真均呈单调上升趋势（t = {state.horizon}h 末期平均积压{' '}
          <strong>{fmtNum(ensemble.meanFinalQueue, 1)} 人</strong>），需通过提高服务率 μ、增开窗口 c 或削峰分流使 ρ 严格小于 1。
        </div>
      )}

      <div className="b3-viz-grid">
        <section className="b3-card">
          <div className="b3-card-head">
            <h4>8 组随机到达仿真轨迹 vs 理论稳态均值</h4>
            <span className="b3-card-note">展示随机波动区间与发散漂移</span>
          </div>
          <svg
            className="b3-svg"
            viewBox={'0 0 ' + svgW + ' ' + svgH}
            role="img"
            aria-label="排队论多组队长演化图"
          >
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} className="b3-axis-line" />
            <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} className="b3-axis-line" />
            <path d={bandPath} fill="var(--b3-slate)" fillOpacity="0.16" />
            <path d={meanPath} fill="none" stroke="var(--b3-slate)" strokeWidth="1.8" strokeDasharray="4 3" />
            {analytical.stable && (
              <line
                x1={padL}
                y1={mapY(analytical.Lq)}
                x2={padL + plotW}
                y2={mapY(analytical.Lq)}
                stroke="var(--u-teal)"
                strokeWidth="1.8"
                strokeDasharray="6 3"
              />
            )}
            <path d={primaryPath} fill="none" stroke="var(--b3-rose)" strokeWidth="1.8" />
            <circle cx={mapX(curEvent.t)} cy={mapY(curEvent.queueLen)} r="4" fill="var(--b3-rose)" />
            <text
              x="14"
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (padT + plotH / 2) + ')'}
              className="b3-axis-text"
            >
              排队人数
            </text>
            <text x={padL - 5} y={padT + 4} textAnchor="end" className="b3-axis-text">
              {Math.round(maxQ)}人
            </text>
            <text x={padL - 5} y={padT + plotH + 3} textAnchor="end" className="b3-axis-text">
              0
            </text>
            <text x={padL} y={padT + plotH + 15} textAnchor="start" className="b3-axis-text">
              t = 0
            </text>
            <text x={padL + plotW} y={padT + plotH + 15} textAnchor="end" className="b3-axis-text">
              t = {state.horizon}h
            </text>
            <text x={padL + plotW / 2} y={svgH - 8} textAnchor="middle" className="b3-axis-text">
              运行时间 t（小时）
            </text>
          </svg>
          <div className="b3-legend">
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-rose)' }} />
              单组事件阶梯轨迹
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-slate)' }} />
              8 组均值与极值波动带
            </span>
            {analytical.stable && (
              <span>
                <i className="b3-swatch" style={{ background: 'var(--u-teal)' }} />
                理论稳态 Lq
              </span>
            )}
          </div>
        </section>

        <section className="b3-card">
          <div className="b3-card-head">
            <h4>等总产能策略对照：单快窗口 vs 双慢窗口</h4>
            <span className="b3-card-note">总能力均为 {totalCap.toFixed(1)} 人/小时</span>
          </div>
          <div className="b3-table-wrap">
            <table className="b3-table">
              <thead>
                <tr>
                  <th>方案（相同总服务率）</th>
                  <th>排队概率</th>
                  <th>平均排队 Lq</th>
                  <th>总逗留 W</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>单快窗口 M/M/1 (c=1, μ={totalCap.toFixed(1)})</td>
                  <td>{strategyCompare.singleFast.stable ? fmtPct(strategyCompare.singleFast.pWait, 1) : '100%'}</td>
                  <td>{strategyCompare.singleFast.stable ? fmtNum(strategyCompare.singleFast.Lq, 2) : '发散'}</td>
                  <td>
                    {strategyCompare.singleFast.stable
                      ? fmtNum(strategyCompare.singleFast.W * 60, 1) + ' min'
                      : '发散'}
                  </td>
                </tr>
                <tr>
                  <td>双慢窗口 M/M/2 (c=2, μ={(totalCap / 2).toFixed(1)})</td>
                  <td>{strategyCompare.dualSlow.stable ? fmtPct(strategyCompare.dualSlow.pWait, 1) : '100%'}</td>
                  <td>{strategyCompare.dualSlow.stable ? fmtNum(strategyCompare.dualSlow.Lq, 2) : '发散'}</td>
                  <td>
                    {strategyCompare.dualSlow.stable ? fmtNum(strategyCompare.dualSlow.W * 60, 1) + ' min' : '发散'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="b3-card-note" style={{ margin: 0 }}>
            {strategyCompare.singleFast.stable
              ? '相同总产能下，单快窗口总逗留时间 W 比双慢窗口少 ' +
                fmtNum(strategyCompare.deltaW * 60, 1) +
                ' 分钟（单人服务更快，合并服务池减少空等），但双慢窗口在高负荷时容错与并行体验不同。'
              : '当前到达率已超过两方案总服务能力，无论单快或双慢均发散，优先扩容总产能。'}
          </p>
        </section>
      </div>

      <section className="b3-card">
        <div className="b3-card-head">
          <h4>ρ → 1 非线性临界爆炸对照表（固定 μ = {state.mu.toFixed(1)}, c = {state.c}）</h4>
          <span className="b3-card-note">注意 ρ 从 0.80 增至 0.95 时队长的成倍暴涨</span>
        </div>
        <div className="b3-table-wrap">
          <table className="b3-table">
            <thead>
              <tr>
                <th>利用率 ρ</th>
                <th>对应到达率 λ</th>
                <th>排队概率</th>
                <th>理论排队人数 Lq</th>
                <th>平均排队等待 Wq (min)</th>
              </tr>
            </thead>
            <tbody>
              {explosionTable.map((row) => {
                const isClose = Math.abs(row.rho - analytical.rho) < 0.03
                return (
                  <tr key={row.rho} className={!row.stable ? 'is-diverged' : isClose ? 'is-active' : ''}>
                    <td>{row.rho.toFixed(2)}</td>
                    <td>{row.lambda.toFixed(1)}</td>
                    <td>{row.stable ? fmtPct(row.pWait, 1) : '100%'}</td>
                    <td>{row.stable ? fmtNum(row.Lq, 2) + ' 人' : '∞（发散）'}</td>
                    <td>{row.stable ? fmtNum(row.Wq * 60, 1) + ' min' : '∞（发散）'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {onUseConclusion && (
        <div className="b3-actions-bar">
          <button
            type="button"
            className="b3-tool-btn is-accent"
            onClick={(ev) =>
              onUseConclusion(
                analytical.stable
                  ? '排队论 M/M/' +
                      state.c +
                      '（λ=' +
                      state.lambda.toFixed(1) +
                      ', μ=' +
                      state.mu.toFixed(1) +
                      ', ρ=' +
                      analytical.rho.toFixed(2) +
                      '）：理论稳态 Lq=' +
                      fmtNum(analytical.Lq, 2) +
                      ' 人、Wq=' +
                      fmtNum(analytical.Wq * 60, 1) +
                      ' 分钟，8 组仿真均值 ' +
                      fmtNum(ensemble.avgLq, 2) +
                      ' 人，满足 Little 定律 L=λW。'
                  : '排队论 M/M/' +
                      state.c +
                      '（λ=' +
                      state.lambda.toFixed(1) +
                      ', μ=' +
                      state.mu.toFixed(1) +
                      ', ρ=' +
                      analytical.rho.toFixed(2) +
                      ' ≥ 1）：系统发散无稳态，8 组仿真末期平均积压 ' +
                      fmtNum(ensemble.meanFinalQueue, 1) +
                      ' 人，需先扩容使 ρ < 1。',
                ev.currentTarget,
              )
            }
          >
            将本次排队临界与对照观察写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab 3 · 主成分分析 PCA 投影与量纲绑架实验室（关联卡片：pca）
 * ========================================================================= */

const PCA_DEFAULT = () => ({
  datasetId: 'scale-hijack',
  standardize: false,
  thetaDeg: 18,
  snapshot: null,
})

function PcaLab({ onUseConclusion, reducedMotion }) {
  const [state, setState, reset] = usePersistedBatch3State('pca', PCA_DEFAULT)
  const [sweeping, setSweeping] = useState(false)

  const prepared = useMemo(
    () => preparePcaData(state.datasetId, state.standardize),
    [state.datasetId, state.standardize],
  )
  const pca = useMemo(() => computePca2D(prepared.points), [prepared.points])
  const proj = useMemo(
    () => evaluateProjectionAngle(prepared.points, state.thetaDeg),
    [prepared.points, state.thetaDeg],
  )
  const curve = useMemo(() => computeAngleVarianceCurve(prepared.points, 5), [prepared.points])

  useEffect(() => {
    if (!sweeping || reducedMotion) return undefined
    const timer = setInterval(() => {
      setState((prev) => ({ ...prev, thetaDeg: (prev.thetaDeg + 4) % 180 }))
    }, 110)
    return () => clearInterval(timer)
  }, [sweeping, reducedMotion])

  const snapshotStale =
    state.snapshot &&
    (state.snapshot.datasetId !== state.datasetId ||
      state.snapshot.standardize !== state.standardize ||
      Math.abs(state.snapshot.thetaDeg - state.thetaDeg) > 1e-6)

  const recordSnapshot = () => {
    setState((prev) => ({
      ...prev,
      snapshot: {
        datasetId: prev.datasetId,
        datasetLabel: prepared.dataset.shortLabel,
        standardize: prev.standardize,
        thetaDeg: prev.thetaDeg,
        explainedRatio: proj.explainedRatio,
        pc1AngleDeg: pca.pc1AngleDeg,
        v1: pca.v1,
      },
    }))
  }

  const scatterSize = 260
  const center = scatterSize / 2
  const maxAbs = Math.max(
    1e-6,
    ...prepared.points.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))),
  )
  const scale = 92 / maxAbs
  const toSx = (x) => center + x * scale
  const toSy = (y) => center - y * scale
  const axisLen = 102
  const rad = (state.thetaDeg * Math.PI) / 180
  const ux = Math.cos(rad)
  const uy = Math.sin(rad)

  const cW = 376
  const cH = 224
  const pL = 54
  const pR = 14
  const pT = 18
  const pB = 42
  const cw = cW - pL - pR
  const ch = cH - pT - pB
  const cMapX = (deg) => pL + (deg / 180) * cw
  const cMapY = (ratio) => pT + (1 - Math.max(0, Math.min(1, ratio))) * ch

  const varCurvePath = curve
    .map((pt, i) => (i === 0 ? 'M ' : 'L ') + cMapX(pt.deg).toFixed(1) + ' ' + cMapY(pt.explainedRatio).toFixed(1))
    .join(' ')
  const errCurvePath = curve
    .map((pt, i) => (i === 0 ? 'M ' : 'L ') + cMapX(pt.deg).toFixed(1) + ' ' + cMapY(1 - pt.explainedRatio).toFixed(1))
    .join(' ')

  const isScaleHijacked = state.datasetId === 'scale-hijack' && !state.standardize
  const isNonlinearFailure = state.datasetId === 'nonlinear-ring'

  return (
    <div className="b3-root">
      <div className="b3-preset-row">
        {PCA_DATASETS.map((ds) => (
          <button
            key={ds.id}
            type="button"
            className="b3-preset-btn"
            aria-pressed={state.datasetId === ds.id}
            onClick={() => {
              setSweeping(false)
              setState((prev) => ({ ...prev, datasetId: ds.id, thetaDeg: 18 }))
            }}
          >
            {ds.label}
          </button>
        ))}
        <button type="button" className="b3-tool-btn is-accent b3-spacer" onClick={recordSnapshot}>
          记录当前对照快照
        </button>
        <button
          type="button"
          className="b3-tool-btn"
          onClick={() => {
            setSweeping(false)
            reset()
          }}
        >
          恢复默认
        </button>
      </div>

      <p className="b3-guide-strip" data-lab-guide="pca">
        <strong>先看</strong>散点正交投影垂线与第一主成分载荷 v₁ → <strong>试着</strong>旋转角度 θ 或切换 Z-score 标准化 → <strong>观察：</strong>
        {prepared.dataset.description}
      </p>

      <div className="b3-controls-grid">
        <label className="b3-control-item">
          <span className="b3-control-head">
            <span>投影轴角度 θ（0° ~ 180°）</span>
            <span className="b3-control-val">{state.thetaDeg.toFixed(1)}°</span>
          </span>
          <input
            type="range"
            min="0"
            max="180"
            step="1"
            value={state.thetaDeg}
            onChange={(e) => {
              setSweeping(false)
              setState((prev) => ({ ...prev, thetaDeg: Number(e.target.value) }))
            }}
          />
        </label>

        <div className="b3-control-item">
          <span className="b3-control-head">
            <span>量纲预处理（就地切换）</span>
            <span className="b3-control-val">{state.standardize ? 'Z-score 标准化' : '原始量纲'}</span>
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="b3-tool-btn"
              aria-pressed={!state.standardize}
              onClick={() => setState((prev) => ({ ...prev, standardize: false }))}
            >
              原始量纲
            </button>
            <button
              type="button"
              className="b3-tool-btn"
              aria-pressed={state.standardize}
              onClick={() => setState((prev) => ({ ...prev, standardize: true }))}
            >
              标准化 (Z-score)
            </button>
          </div>
        </div>

        <div className="b3-control-item">
          <span className="b3-control-head">
            <span>快速操作与连续扫描</span>
            <span className="b3-control-val">PC1 = {pca.pc1AngleDeg.toFixed(1)}°</span>
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="b3-tool-btn is-accent"
              onClick={() => {
                setSweeping(false)
                setState((prev) => ({ ...prev, thetaDeg: Number(pca.pc1AngleDeg.toFixed(1)) }))
              }}
            >
              一键对齐第一主成分 PC1
            </button>
            <button
              type="button"
              className="b3-tool-btn"
              onClick={() => {
                if (reducedMotion) {
                  setState((prev) => ({ ...prev, thetaDeg: Number(pca.pc1AngleDeg.toFixed(1)) }))
                } else {
                  setSweeping((v) => !v)
                }
              }}
            >
              {reducedMotion ? '静态对齐 PC1' : sweeping ? '暂停旋转' : '自动旋转寻优'}
            </button>
          </div>
        </div>
      </div>

      {state.snapshot && (
        <div className={'b3-snapshot-banner ' + (snapshotStale ? '' : 'is-synced')}>
          <div>
            <span className="b3-snapshot-tag">
              {snapshotStale ? '历史对照（上游参数已变更）' : '当前快照基准'}
            </span>
            <span>
              快照（{state.snapshot.datasetLabel} · {state.snapshot.standardize ? '标准化' : '原始量纲'} · θ=
              {state.snapshot.thetaDeg.toFixed(1)}°）：方差保留 {fmtPct(state.snapshot.explainedRatio, 1)}，PC1 载荷 [
              {state.snapshot.v1[0].toFixed(2)}, {state.snapshot.v1[1].toFixed(2)}]
            </span>
          </div>
          <div>
            <strong>
              Δ方差保留：{proj.explainedRatio - state.snapshot.explainedRatio >= 0 ? '+' : ''}
              {((proj.explainedRatio - state.snapshot.explainedRatio) * 100).toFixed(1)} pp
            </strong>
          </div>
        </div>
      )}

      <div className="b3-kpi-grid">
        <div className="b3-kpi is-highlight">
          <span className="b3-kpi-label">当前方向方差保留率</span>
          <span className="b3-kpi-value">{fmtPct(proj.explainedRatio, 1)}</span>
          <span className="b3-kpi-sub">
            重构信息损失 {fmtPct(1 - proj.explainedRatio, 1)}（两者之和恒为 100%）
          </span>
        </div>
        <div className={'b3-kpi ' + (isScaleHijacked || isNonlinearFailure ? 'is-danger' : '')}>
          <span className="b3-kpi-label">第一主成分载荷 v₁</span>
          <span className="b3-kpi-value">
            [{pca.v1[0].toFixed(3)}, {pca.v1[1].toFixed(3)}]
          </span>
          <span className="b3-kpi-sub">
            PC1 方向 {pca.pc1AngleDeg.toFixed(1)}° · 最大可解释 {fmtPct(pca.evr1, 1)}
          </span>
        </div>
        <div className="b3-kpi">
          <span className="b3-kpi-label">特征值比 λ₁ / (λ₁ + λ₂)</span>
          <span className="b3-kpi-value">{fmtPct(pca.evr1, 1)}</span>
          <span className="b3-kpi-sub">
            λ₁ = {pca.lambda1.toFixed(2)}，λ₂ = {pca.lambda2.toFixed(2)}
          </span>
        </div>
        <div className="b3-kpi">
          <span className="b3-kpi-label">原始特征尺度比（max SD / min SD）</span>
          <span className="b3-kpi-value">{prepared.scaleRatio.toFixed(1)}×</span>
          <span className="b3-kpi-sub">
            {prepared.scaleRatio > 10 && !state.standardize ? '尺度悬殊，存在量纲绑架风险' : prepared.dataset.boundaryTag}
          </span>
        </div>
      </div>

      <div className="b3-card" style={{ gap: 6 }}>
        <div className="b3-card-head">
          <h4>总方差守恒：投影保留方差 + 重构误差 MSE = tr(Σ)</h4>
          <span className="b3-card-note">
            保留 {proj.projectedVariance.toFixed(2)} + 损失 {proj.reconstructionMse.toFixed(2)} ={' '}
            {proj.totalVariance.toFixed(2)}
          </span>
        </div>
        <div className="b3-bar-track">
          <div className="b3-bar-proj" style={{ width: (proj.explainedRatio * 100).toFixed(1) + '%' }} />
          <div className="b3-bar-recon" style={{ width: ((1 - proj.explainedRatio) * 100).toFixed(1) + '%' }} />
        </div>
      </div>

      <div className="b3-viz-grid">
        <section className="b3-card">
          <div className="b3-card-head">
            <h4>等比例散点与正交投影垂线（θ = {state.thetaDeg.toFixed(1)}°）</h4>
            <span className="b3-card-note">
              {prepared.dataset.xLabel} vs {prepared.dataset.yLabel}
            </span>
          </div>
          <svg
            className="b3-svg"
            viewBox={'0 0 ' + scatterSize + ' ' + scatterSize}
            role="img"
            aria-label="PCA 二维散点与正交投影图"
          >
            <line x1="24" y1={center} x2={scatterSize - 24} y2={center} className="b3-grid-line" />
            <line x1={center} y1="24" x2={center} y2={scatterSize - 24} className="b3-grid-line" />
            <line
              x1={center - pca.v1[0] * axisLen}
              y1={center + pca.v1[1] * axisLen}
              x2={center + pca.v1[0] * axisLen}
              y2={center - pca.v1[1] * axisLen}
              stroke="var(--u-ink)"
              strokeOpacity="0.32"
              strokeWidth="1.4"
              strokeDasharray="5 3"
            />
            <line
              x1={center - ux * axisLen}
              y1={center + uy * axisLen}
              x2={center + ux * axisLen}
              y2={center - uy * axisLen}
              stroke="var(--u-teal)"
              strokeWidth="2.2"
              className="b3-smooth-line"
            />
            {proj.projected.map((pt) => (
              <g key={pt.index}>
                <line
                  x1={toSx(pt.x)}
                  y1={toSy(pt.y)}
                  x2={toSx(pt.rx)}
                  y2={toSy(pt.ry)}
                  stroke="var(--b3-rose)"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
                <circle cx={toSx(pt.rx)} cy={toSy(pt.ry)} r="2.2" fill="var(--u-teal)" fillOpacity="0.7" />
                <circle
                  cx={toSx(pt.x)}
                  cy={toSy(pt.y)}
                  r="3.2"
                  fill={pt.group === 0 ? 'var(--b3-slate)' : 'var(--b3-violet)'}
                  fillOpacity="0.88"
                />
              </g>
            ))}
            <text
              x={center}
              y={scatterSize - 6}
              textAnchor="middle"
              className="b3-axis-text"
              paintOrder="stroke"
              stroke="var(--b3-surface)"
              strokeWidth="3"
            >
              {state.standardize ? 'z₁' : prepared.dataset.xLabel} →
            </text>
            <text
              x={center}
              y="14"
              textAnchor="middle"
              className="b3-axis-text"
              paintOrder="stroke"
              stroke="var(--b3-surface)"
              strokeWidth="3"
            >
              ↑ {state.standardize ? 'z₂' : prepared.dataset.yLabel}
            </text>
          </svg>
          <div className="b3-legend">
            <span>
              <i className="b3-swatch" style={{ background: 'var(--u-teal)' }} />
              当前投影轴与一维投影
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-rose)' }} />
              正交重构残差垂线
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-violet)' }} />
              样本分组（用于观察投影后是否混叠）
            </span>
          </div>
        </section>

        <section className="b3-card">
          <div className="b3-card-head">
            <h4>投影方向 θ 对方差保留率与重构误差的影响</h4>
            <span className="b3-card-note">最大方差方向严格等价于最小重构误差方向</span>
          </div>
          <svg
            className="b3-svg"
            viewBox={'0 0 ' + cW + ' ' + cH}
            role="img"
            aria-label="PCA 角度与方差保留率曲线"
          >
            <line x1={pL} y1={pT} x2={pL} y2={pT + ch} className="b3-axis-line" />
            <line x1={pL} y1={pT + ch} x2={pL + cw} y2={pT + ch} className="b3-axis-line" />
            <line x1={pL} y1={cMapY(0.5)} x2={pL + cw} y2={cMapY(0.5)} className="b3-grid-line" />
            <line
              x1={cMapX(pca.pc1AngleDeg)}
              y1={pT}
              x2={cMapX(pca.pc1AngleDeg)}
              y2={pT + ch}
              stroke="var(--u-ink)"
              strokeOpacity="0.35"
              strokeDasharray="4 3"
            />
            <path d={varCurvePath} fill="none" stroke="var(--u-teal)" strokeWidth="2.2" />
            <path d={errCurvePath} fill="none" stroke="var(--b3-rose)" strokeWidth="1.8" strokeDasharray="5 3" />
            <circle cx={cMapX(state.thetaDeg)} cy={cMapY(proj.explainedRatio)} r="4.5" fill="var(--u-teal)" />
            <circle cx={cMapX(state.thetaDeg)} cy={cMapY(1 - proj.explainedRatio)} r="4" fill="var(--b3-rose)" />
            <text
              x="14"
              y={pT + ch / 2}
              textAnchor="middle"
              transform={'rotate(-90 14 ' + (pT + ch / 2) + ')'}
              className="b3-axis-text"
            >
              方差占比
            </text>
            <text x={pL - 5} y={pT + 4} textAnchor="end" className="b3-axis-text">
              100%
            </text>
            <text x={pL - 5} y={cMapY(0.5) + 3} textAnchor="end" className="b3-axis-text">
              50%
            </text>
            <text x={pL - 5} y={pT + ch + 3} textAnchor="end" className="b3-axis-text">
              0%
            </text>
            <text x={pL} y={pT + ch + 15} textAnchor="start" className="b3-axis-text">
              0°
            </text>
            <text x={cMapX(90)} y={pT + ch + 15} textAnchor="middle" className="b3-axis-text">
              90°
            </text>
            <text x={pL + cw} y={pT + ch + 15} textAnchor="end" className="b3-axis-text">
              180°
            </text>
            <text x={pL + cw / 2} y={cH - 8} textAnchor="middle" className="b3-axis-text">
              投影方向角 θ
            </text>
          </svg>
          <div className="b3-legend">
            <span>
              <i className="b3-swatch" style={{ background: 'var(--u-teal)' }} />
              方差保留率 Var(uᵀX)/tr(Σ)
            </span>
            <span>
              <i className="b3-swatch" style={{ background: 'var(--b3-rose)' }} />
              重构误差占比 MSE/tr(Σ)
            </span>
          </div>
        </section>
      </div>

      <div className={'b3-alert ' + (isNonlinearFailure ? 'is-danger' : isScaleHijacked ? 'is-warn' : '')}>
        <strong>{prepared.dataset.boundaryTag}：</strong>
        {prepared.dataset.description}
        {isScaleHijacked && (
          <span>
            {' '}
            当前未标准化时，第一主成分在横轴上的载荷高达 <strong>{Math.abs(pca.v1[0]).toFixed(4)}</strong>（纵轴仅{' '}
            <strong>{Math.abs(pca.v1[1]).toFixed(4)}</strong>），工龄几乎被完全忽略；点击上方「标准化 (Z-score)」即可对照恢复后的均衡载荷。
          </span>
        )}
        {isNonlinearFailure && (
          <span>
            {' '}
            当前任意角度的方差保留率都困在 <strong>50% 附近</strong>（最大仅 {fmtPct(pca.evr1, 1)}），且紫色外环与蓝灰内环在直线上完全重叠，说明线性 PCA 无法刻画径向非线性结构。
          </span>
        )}
      </div>

      {onUseConclusion && (
        <div className="b3-actions-bar">
          <button
            type="button"
            className="b3-tool-btn is-accent"
            onClick={(ev) =>
              onUseConclusion(
                'PCA（' +
                  prepared.dataset.shortLabel +
                  '，' +
                  (state.standardize ? '标准化' : '原始量纲') +
                  '）：PC1 方向 ' +
                  pca.pc1AngleDeg.toFixed(1) +
                  '°、载荷 [' +
                  pca.v1[0].toFixed(2) +
                  ', ' +
                  pca.v1[1].toFixed(2) +
                  ']，最大方差解释率 ' +
                  fmtPct(pca.evr1, 1) +
                  '。',
                ev.currentTarget,
              )
            }
          >
            将本次 PCA 投影与边界观察写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * 注册表与统一外框（与 ExtraUniversityLabs 接口保持一致，零冲突独立挂载）
 * ========================================================================= */

export const BATCH3_UNIVERSITY_LABS = [
  {
    id: 'monte-carlo',
    cardId: 'monte-carlo',
    title: '蒙特卡洛收敛与多组运行稳定性',
    badge: '随机收敛',
    depth: 'deep',
    approach: '多组并行仿真',
    summary: '在几何面积与工程超限风险场景下观察 1/√N 理论包络与跨种子波动，区分单次偶然偏差与多组稳定性。',
    component: MonteCarloLab,
  },
  {
    id: 'queuing-theory',
    cardId: 'queuing-theory',
    title: '排队论 M/M/1 临界爆炸与多窗口对照',
    badge: '临界发散',
    depth: 'deep',
    approach: '事件仿真 + 解析对照',
    summary: '直接调节到达率 λ、服务率 μ 与窗口数 c，对比多组离散事件轨迹、ρ→1 队长非线性跃升、ρ≥1 发散与单快/双慢窗口策略。',
    component: QueuingTheoryLab,
  },
  {
    id: 'pca',
    cardId: 'pca',
    title: '主成分分析 PCA 投影与量纲绑架反例',
    badge: '几何与边界',
    depth: 'deep',
    approach: '投影寻优 + 反例对照',
    summary: '旋转投影轴验证最大方差与最小重构误差等价，就地切换原始量纲与标准化破解尺度绑架，并暴露非线性环形失效边界。',
    component: PcaLab,
  },
]

export const BATCH3_LAB_BY_ID = new Map(BATCH3_UNIVERSITY_LABS.map((lab) => [lab.cardId, lab]))

export function Batch3UniversityLabView({ cardId, onReturnToCard, onUseConclusion }) {
  const meta = BATCH3_LAB_BY_ID.get(cardId)
  const motion = useReducedMotionPreference()
  if (!meta) return null
  const LabComponent = meta.component

  return (
    <section
      className={'b3-shell ' + (motion.reducedMotion ? 'is-reduced-motion' : '')}
      aria-label={meta.title}
    >
      <header className="b3-shell-head">
        <div className="b3-shell-meta">
          <span className="b3-shell-badge">{meta.badge}</span>
          <p>{meta.summary}</p>
        </div>
        <div className="b3-head-actions">
          <button
            type="button"
            className="b3-tool-btn"
            aria-pressed={motion.reducedMotion}
            onClick={motion.toggleManualStatic}
            title="遵循 prefers-reduced-motion，也可手动切换静态对照模式"
          >
            {motion.reducedMotion ? '静态对照模式：开' : '静态对照模式：关'}
          </button>
          {onReturnToCard && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <button type="button" className="b3-return-card-btn" onClick={() => onReturnToCard('#rich-formula')}>
                ← 返回知识卡片查看公式
              </button>
              <button
                type="button"
                className="b3-tool-btn"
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
