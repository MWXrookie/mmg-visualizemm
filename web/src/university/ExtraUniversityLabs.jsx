import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  BAYES_PRESETS,
  computeBayesSequence,
  computeBayesEvidenceTimeline,
  computePriorSampleTradeoff,
  computeNaturalFrequencies,
  REG_PRESETS,
  REG_TRUE_BETA,
  computeRegularizationPoint,
  computeRegularizationPath,
  computeContourEllipse,
  MARKOV_STATES,
  MARKOV_INIT_DISTRIBUTIONS,
  MARKOV_PRESETS,
  normalizeMatrix,
  updateRowTransition,
  simulateMarkov,
  simulateMarkovTrajectories,
  computeSteadyState,
} from './extraLabsMath.js'
import './extra-labs.css'

/* =========================================================================
 * 会话级实验状态记忆（遵循总纲 §1.3：返回知识卡片查看公式后，再进实验室恢复原进度）
 * 同时维护每实验室的撤回栈与观察快照，支持上游参数变更后自动标示旧记录失效。
 * ========================================================================= */

const labSessionState = new Map()
const labUndoStacks = new Map()

export function getLabSessionState(labId, fallback) {
  if (labSessionState.has(labId)) return labSessionState.get(labId)
  return typeof fallback === 'function' ? fallback() : fallback
}

export function setLabSessionState(labId, nextState) {
  labSessionState.set(labId, nextState)
}

export function resetLabSessionState(labId) {
  if (labId) {
    labSessionState.delete(labId)
    labUndoStacks.delete(labId)
  } else {
    labSessionState.clear()
    labUndoStacks.clear()
  }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (ev) => setReduced(ev.matches)
    if (mq.addEventListener) mq.addEventListener('change', onChange)
    else if (mq.addListener) mq.addListener(onChange)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange)
      else if (mq.removeListener) mq.removeListener(onChange)
    }
  }, [])
  return reduced
}

function usePersistedLabState(labId, initialFactory) {
  const [state, setState] = useState(() => getLabSessionState(labId, initialFactory))
  const [undoDepth, setUndoDepth] = useState(() => (labUndoStacks.get(labId) || []).length)

  const update = (updater, options = {}) => {
    const recordUndo = options.recordUndo !== false
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (recordUndo && next !== prev) {
        const stack = (labUndoStacks.get(labId) || []).slice(-19)
        stack.push(prev)
        labUndoStacks.set(labId, stack)
        setUndoDepth(stack.length)
      }
      setLabSessionState(labId, next)
      return next
    })
  }

  const undo = () => {
    const stack = (labUndoStacks.get(labId) || []).slice()
    if (stack.length === 0) return false
    const prev = stack.pop()
    labUndoStacks.set(labId, stack)
    setUndoDepth(stack.length)
    setLabSessionState(labId, prev)
    setState(prev)
    return true
  }

  const reset = () => {
    const fresh = initialFactory()
    const stack = (labUndoStacks.get(labId) || []).slice(-19)
    stack.push(state)
    labUndoStacks.set(labId, stack)
    setUndoDepth(stack.length)
    setLabSessionState(labId, fresh)
    setState(fresh)
  }

  return [state, update, reset, undo, undoDepth > 0]
}

function fmtPct(v, digits = 1) {
  return (v * 100).toFixed(digits) + '%'
}

function fmtSignedPct(v, digits = 1) {
  const sign = v > 0 ? '+' : ''
  return sign + (v * 100).toFixed(digits) + '%'
}

/**
 * 共享观察记录与旧参数失效核对面板：
 * - 不把默认演示参数写成“你已做的实验”
 * - 上游参数改变后，自动标示旧观察为「已基于旧参数 · 需重新核对」，支持回溯恢复、并排对比、重新核对与撤回
 */
function LabSnapshotPanel({
  snapshots,
  currentParamKey,
  currentParamSummary,
  currentMetrics,
  compareId,
  canUndo,
  onUndo,
  onReset,
  onCapture,
  onRestore,
  onReverify,
  onToggleCompare,
  onDelete,
}) {
  const compared = snapshots.find((s) => s.id === compareId) || null
  const staleCount = snapshots.filter((s) => s.paramKey !== currentParamKey).length

  return (
    <section className="xl-snapshot-panel" aria-label="观察记录与参数回溯对照">
      <div className="xl-snapshot-head">
        <div>
          <h4>观察记录与参数变更核对</h4>
          <p className="xl-snapshot-sub">
            {snapshots.length === 0
              ? '尚未记录你的观察（当前上方为默认参数预览，修改参数或点击“记录当前观察”后即可开始回溯与对照）。'
              : staleCount > 0
                ? '共有 ' + snapshots.length + ' 条记录，其中 ' + staleCount + ' 条基于旧参数，可一键回溯参数或按当前结果重新核对。'
                : '已记录 ' + snapshots.length + ' 条观察，均与当前参数一致。'}
          </p>
        </div>
        <div className="xl-snapshot-actions">
          <button type="button" className="xl-btn-subtle" onClick={onUndo} disabled={!canUndo}>
            ↶ 撤回上一步
          </button>
          <button type="button" className="xl-btn-primary" onClick={onCapture}>
            + 记录当前观察
          </button>
          <button type="button" className="xl-btn-subtle" onClick={onReset}>
            重置默认
          </button>
        </div>
      </div>

      {compared && (
        <div className="xl-compare-drawer" role="region" aria-label="快照与当前结果并排对照">
          <div className="xl-compare-drawer-head">
            <strong>并排对照：记录「{compared.label}」 vs 当前参数</strong>
            <button type="button" className="xl-btn-mini" onClick={() => onToggleCompare(compared.id)}>
              关闭对照
            </button>
          </div>
          <div className="xl-compare-table-wrap">
            <table className="xl-mini-table">
              <thead>
                <tr>
                  <th>指标</th>
                  <th>记录时（{compared.paramSummary}）</th>
                  <th>当前（{currentParamSummary}）</th>
                </tr>
              </thead>
              <tbody>
                {currentMetrics.map((m, idx) => (
                  <tr key={m.label}>
                    <td>{m.label}</td>
                    <td>{compared.metrics[idx]?.value ?? '—'}</td>
                    <td className="is-current-col">{m.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {snapshots.length > 0 && (
        <ul className="xl-snapshot-list">
          {snapshots.map((snap) => {
            const isStale = snap.paramKey !== currentParamKey
            const isComparing = compareId === snap.id
            return (
              <li key={snap.id} className={'xl-snapshot-item' + (isStale ? ' is-stale' : '')}>
                <div className="xl-snapshot-meta">
                  <div className="xl-snapshot-title-row">
                    <strong>{snap.label}</strong>
                    {isStale ? (
                      <span className="xl-stale-badge">已基于旧参数 · 需重新核对</span>
                    ) : (
                      <span className="xl-fresh-badge">与当前参数一致</span>
                    )}
                  </div>
                  <div className="xl-snapshot-params">记录参数：{snap.paramSummary}</div>
                  <div className="xl-snapshot-metrics">
                    {snap.metrics.map((m) => (
                      <span key={m.label}>{m.label}：{m.value}</span>
                    ))}
                  </div>
                </div>
                <div className="xl-snapshot-item-btns">
                  <button type="button" className="xl-btn-mini" onClick={() => onToggleCompare(snap.id)}>
                    {isComparing ? '取消对照' : '与当前对照'}
                  </button>
                  {isStale && (
                    <>
                      <button type="button" className="xl-btn-mini" onClick={() => onRestore(snap)}>
                        恢复此参数
                      </button>
                      <button type="button" className="xl-btn-mini accent" onClick={() => onReverify(snap.id)}>
                        按当前重新核对
                      </button>
                    </>
                  )}
                  <button type="button" className="xl-btn-mini danger" onClick={() => onDelete(snap.id)} aria-label={'删除' + snap.label}>
                    移除
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/* =========================================================================
 * Lab A · 贝叶斯序贯更新与假阳性陷阱（关联卡片：bayesian）
 * ========================================================================= */

const BAYES_DEFAULT = () => ({
  presetId: 'screening-1pct',
  prior: 0.01,
  tpr: 0.95,
  fpr: 0.05,
  events: ['+', '+', '+'],
  activeStep: 3,
  comparePrior: 0.75,
  observedRate: 0.2,
  showStaticTable: false,
  snapshots: [],
  compareSnapshotId: null,
  lastAction: '当前为默认演示参数（1% 罕见病初筛），可就地调整滑块或逐步播放证据更新。',
})

function BayesianLab({ onUseConclusion }) {
  const [state, setState, reset, undo, canUndo] = usePersistedLabState('bayesian', BAYES_DEFAULT)
  const {
    prior,
    tpr,
    fpr,
    presetId,
    events = ['+', '+', '+'],
    activeStep = 3,
    comparePrior = 0.75,
    observedRate = 0.2,
    showStaticTable = false,
    snapshots = [],
    compareSnapshotId = null,
    lastAction = '',
  } = state

  const reducedMotion = usePrefersReducedMotion()
  const [playing, setPlaying] = useState(false)
  const [pulseKey, setPulseKey] = useState(0)

  const freq = useMemo(() => computeNaturalFrequencies(prior, tpr, fpr, 1000), [prior, tpr, fpr])
  const seq = useMemo(() => computeBayesSequence(prior, tpr, fpr, 3), [prior, tpr, fpr])
  const evidence = useMemo(() => computeBayesEvidenceTimeline(prior, tpr, fpr, events), [prior, tpr, fpr, events])
  const tradeoff = useMemo(
    () => computePriorSampleTradeoff(prior, comparePrior, observedRate, 8, 120, 12),
    [prior, comparePrior, observedRate],
  )

  const clampedStep = Math.max(0, Math.min(events.length, activeStep))
  const currentStepObj = evidence.timeline[clampedStep] || evidence.timeline[0]

  useEffect(() => {
    if (!playing) return undefined
    if (reducedMotion) {
      setPlaying(false)
      return undefined
    }
    const timer = setInterval(() => {
      setState(
        (prev) => {
          const maxStep = (prev.events || ['+', '+', '+']).length
          const cur = Math.max(0, Math.min(maxStep, prev.activeStep ?? maxStep))
          if (cur >= maxStep) {
            setPlaying(false)
            return prev
          }
          return {
            ...prev,
            activeStep: cur + 1,
            lastAction: '逐步推进至第 ' + (cur + 1) + ' 步证据更新。',
          }
        },
        { recordUndo: false },
      )
    }, 650)
    return () => clearInterval(timer)
  }, [playing, reducedMotion])

  const triggerPulse = () => setPulseKey((k) => k + 1)

  const dots = useMemo(() => {
    const list = []
    const groups = [
      { type: 'tp', count: freq.counts.tp },
      { type: 'fn', count: freq.counts.fn },
      { type: 'fp', count: freq.counts.fp },
      { type: 'tn', count: freq.counts.tn },
    ]
    let idx = 0
    for (const g of groups) {
      for (let k = 0; k < g.count; k++) {
        const col = idx % 40
        const row = Math.floor(idx / 40)
        list.push({ idx, col, row, type: g.type })
        idx++
      }
    }
    return list
  }, [freq.counts])

  const applyPreset = (p) => {
    setPlaying(false)
    triggerPulse()
    setState((s) => ({
      ...s,
      presetId: p.id,
      prior: p.prior,
      tpr: p.tpr,
      fpr: p.fpr,
      lastAction: '已切换预设「' + p.label + '」：首次阳性后验即时更新为 ' + fmtPct(computeBayesSequence(p.prior, p.tpr, p.fpr, 1).positiveChain[1].posterior, 1) + '。',
    }))
  }

  const updateParam = (field, value, label) => {
    setPlaying(false)
    triggerPulse()
    setState((s) => {
      const next = { ...s, presetId: 'custom', [field]: value }
      const nextP1 = computeBayesSequence(next.prior, next.tpr, next.fpr, 1).positiveChain[1].posterior
      const prevP1 = computeBayesSequence(s.prior, s.tpr, s.fpr, 1).positiveChain[1].posterior
      return {
        ...next,
        lastAction: label + ' 调整为 ' + fmtPct(value, 1) + '：首次阳性后验 ' + fmtPct(prevP1, 1) + ' → ' + fmtPct(nextP1, 1) + '（' + fmtSignedPct(nextP1 - prevP1, 1) + '）。',
      }
    })
  }

  const appendEvent = (ev) => {
    if (events.length >= 8) return
    setPlaying(false)
    triggerPulse()
    setState((s) => {
      const nextEvents = [...(s.events || ['+', '+', '+']), ev]
      return {
        ...s,
        events: nextEvents,
        activeStep: nextEvents.length,
        lastAction: '已追加第 ' + nextEvents.length + ' 批证据（' + (ev === '+' ? '阳性 +' : '阴性 -') + '），可拖动时间轴或逐步回看。',
      }
    })
  }

  const resetEvents = () => {
    setPlaying(false)
    setState((s) => ({
      ...s,
      events: ['+', '+', '+'],
      activeStep: 3,
      lastAction: '已重置证据序列为「连续 3 次独立阳性（+, +, +）」。',
    }))
  }

  const paramKey = [prior.toFixed(4), tpr.toFixed(4), fpr.toFixed(4), events.join('')].join('|')
  const paramSummary = 'p₀=' + fmtPct(prior, 1) + ', TPR=' + fmtPct(tpr, 1) + ', FPR=' + fmtPct(fpr, 1) + ', 序列=' + events.join('')

  const p1 = seq.positiveChain[1].posterior
  const p2 = seq.positiveChain[2].posterior
  const p3 = seq.positiveChain[3].posterior
  const tpShare = freq.totalPos > 0 ? freq.tp / freq.totalPos : 0

  const currentMetrics = [
    { label: '首次阳性后验', value: fmtPct(p1, 1) },
    { label: '第 2 次独立阳性', value: fmtPct(p2, 1) },
    { label: '当前步(' + clampedStep + ')后验', value: fmtPct(currentStepObj.posterior, 1) },
    { label: '假阳性占总阳性', value: fmtPct(1 - tpShare, 1) },
  ]

  const captureSnapshot = () => {
    setState(
      (s) => {
        const idx = (s.snapshots || []).length + 1
        const snap = {
          id: 'b-' + Date.now() + '-' + idx,
          label: '观察 #' + idx,
          paramKey,
          paramSummary,
          params: { prior, tpr, fpr, events: [...events] },
          metrics: currentMetrics,
        }
        return {
          ...s,
          snapshots: [snap, ...(s.snapshots || [])].slice(0, 6),
          lastAction: '已记录「观察 #' + idx + '」，后续修改参数时将自动标示其是否需重新核对。',
        }
      },
      { recordUndo: false },
    )
  }

  // 序贯曲线 SVG 坐标
  const W = 440
  const H = 236
  const pad = { l: 46, r: 24, t: 24, b: 36 }
  const plotW = W - pad.l - pad.r
  const plotH = H - pad.t - pad.b
  const maxSteps = Math.max(3, events.length)
  const xAt = (step) => pad.l + (step / maxSteps) * plotW
  const yAt = (prob) => pad.t + (1 - prob) * plotH
  const fullEvidencePath = evidence.timeline
    .map((pt, i) => (i === 0 ? 'M' : 'L') + xAt(pt.step).toFixed(1) + ' ' + yAt(pt.posterior).toFixed(1))
    .join(' ')
  const activeEvidencePath = evidence.timeline
    .slice(0, clampedStep + 1)
    .map((pt, i) => (i === 0 ? 'M' : 'L') + xAt(pt.step).toFixed(1) + ' ' + yAt(pt.posterior).toFixed(1))
    .join(' ')
  const negBranchPath =
    'M' +
    xAt(1).toFixed(1) +
    ' ' +
    yAt(seq.positiveChain[1].posterior).toFixed(1) +
    ' L' +
    xAt(2).toFixed(1) +
    ' ' +
    yAt(seq.afterPosThenNeg).toFixed(1)

  const shouldShowStaticTable = reducedMotion || showStaticTable

  const activePreset = BAYES_PRESETS.find((p) => p.id === presetId)

  return (
    <div className="xl-root" data-extra-lab="bayesian">
      <div className="xl-preset-row" role="group" aria-label="典型筛查预设">
        {BAYES_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="xl-preset-btn"
            aria-pressed={presetId === p.id}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
        <button type="button" className="xl-reset-inline" onClick={reset}>
          重置参数
        </button>
      </div>

      <p className="xl-guide-strip" data-lab-guide="bayesian">
        <strong>先看</strong> 1000 人自然频数四格中的假阳性占比 → <strong>试着</strong>拖动先验 p₀ / FPR 或逐步追加独立阳性 → <strong>观察：</strong>
        {activePreset ? activePreset.desc : '对比首检阳性后验与连检收敛曲线，以及小样本与大样本下先验权重的变化。'}
      </p>

      <div className="xl-inplace-bar" role="region" aria-label="就地参数调节栏">
        <div className="xl-controls-grid cols-3">
          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>先验患病率 p₀</span>
              <strong>{fmtPct(prior, 1)}</strong>
            </span>
            <input
              type="range"
              aria-label="先验患病率 p0"
              min={0.001}
              max={0.5}
              step={0.001}
              value={prior}
              onChange={(ev) => updateParam('prior', Number(ev.target.value), '先验 p₀')}
            />
            <small>每 1000 人中约 {freq.sick.toFixed(1)} 人真实患病</small>
          </label>

          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>灵敏度 TPR</span>
              <strong>{fmtPct(tpr, 1)}</strong>
            </span>
            <input
              type="range"
              aria-label="灵敏度 TPR"
              min={0.5}
              max={0.999}
              step={0.005}
              value={tpr}
              onChange={(ev) => updateParam('tpr', Number(ev.target.value), '灵敏度 TPR')}
            />
            <small>P(+|患病)：真实患病者检出阳性比例</small>
          </label>

          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>假阳性率 FPR</span>
              <strong>{fmtPct(fpr, 1)}</strong>
            </span>
            <input
              type="range"
              aria-label="假阳性率 FPR"
              min={0.001}
              max={0.3}
              step={0.001}
              value={fpr}
              onChange={(ev) => updateParam('fpr', Number(ev.target.value), '假阳性率 FPR')}
            />
            <small>P(+|健康)：健康人群误报阳性比例</small>
          </label>
        </div>
        <div className="xl-live-feedback" role="status" aria-live="polite">
          {lastAction}
        </div>
      </div>

      <div className="xl-kpi-strip" data-pulse={pulseKey % 2} aria-live="polite">
        <div className="xl-kpi accent">
          <span>第 1 次阳性后验 P(患病|+)</span>
          <strong>{fmtPct(p1, 1)}</strong>
          <small>阳性中真阳性 {freq.tp.toFixed(1)} / {freq.totalPos.toFixed(1)}</small>
        </div>
        <div className="xl-kpi">
          <span>第 2 次独立阳性后验</span>
          <strong>{fmtPct(p2, 1)}</strong>
          <small>两次独立复检均为阳性</small>
        </div>
        <div className="xl-kpi">
          <span>第 3 次独立阳性后验</span>
          <strong>{fmtPct(p3, 1)}</strong>
          <small>连续三次独立阳性后收敛</small>
        </div>
        <div className="xl-kpi">
          <span>阳性似然比 LR+ = TPR/FPR</span>
          <strong>{seq.lrPos.toFixed(1)}×</strong>
          <small>1 阳转 1 阴后回落至 {fmtPct(seq.afterPosThenNeg, 1)}</small>
        </div>
      </div>

      <div className="xl-stage-grid cols-2">
        <section className="xl-chart-card" aria-label="1000 人自然频数分解">
          <div className="xl-chart-head">
            <h4>1000 人自然频数分解（击碎基准率谬误）</h4>
            <span>总阳性 ≈ {freq.totalPos.toFixed(1)} 人</span>
          </div>
          <svg viewBox="0 0 420 232" className="xl-svg" role="img" aria-label="1000 人筛查四格点阵分布">
            {dots.map((d) => (
              <circle
                key={d.idx}
                cx={14 + d.col * 10}
                cy={12 + d.row * 8.4}
                r={2.9}
                className={'xl-dot is-' + d.type}
              />
            ))}
          </svg>
          <div className="xl-pos-bar-wrap">
            <div className="xl-pos-bar-label">
              <span>所有阳性告警构成</span>
              <span>真阳性 {fmtPct(tpShare, 1)} vs 假阳性 {fmtPct(1 - tpShare, 1)}</span>
            </div>
            <div className="xl-pos-bar" aria-hidden="true">
              <div className="xl-pos-bar-tp" style={{ width: (tpShare * 100).toFixed(1) + '%' }} />
              <div className="xl-pos-bar-fp" style={{ width: ((1 - tpShare) * 100).toFixed(1) + '%' }} />
            </div>
          </div>
          <div className="xl-legend-grid">
            <span><i className="xl-swatch is-tp" />真阳性 TP：{freq.tp.toFixed(1)} 人</span>
            <span><i className="xl-swatch is-fp" />假阳性 FP：{freq.fp.toFixed(1)} 人</span>
            <span><i className="xl-swatch is-fn" />假阴性 FN：{freq.fn.toFixed(1)} 人</span>
            <span><i className="xl-swatch is-tn" />真阴性 TN：{freq.tn.toFixed(1)} 人</span>
          </div>
        </section>

        <section className="xl-chart-card" aria-label="序贯贝叶斯更新演化曲线与逐步回看">
          <div className="xl-chart-head">
            <h4>逐批证据更新：{currentStepObj.label}（后验 {fmtPct(currentStepObj.posterior, 1)}）</h4>
            <span>前提：历次检测条件独立</span>
          </div>

          <div className="xl-playback-bar" role="group" aria-label="贝叶斯逐步演化控制">
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep <= 0}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, activeStep: 0, lastAction: '已回到先验起点（第 0 步）。' }), { recordUndo: false })
              }}
            >
              ⏮ 起点
            </button>
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep <= 0}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, activeStep: Math.max(0, clampedStep - 1), lastAction: '回看第 ' + Math.max(0, clampedStep - 1) + ' 步。' }), { recordUndo: false })
              }}
            >
              ◀ 上一步
            </button>
            {!reducedMotion && (
              <button
                type="button"
                className="xl-btn-mini accent"
                aria-pressed={playing}
                onClick={() => {
                  if (!playing && clampedStep >= events.length) {
                    setState((s) => ({ ...s, activeStep: 0 }), { recordUndo: false })
                  }
                  setPlaying((p) => !p)
                }}
              >
                {playing ? '⏸ 暂停' : '▶ 逐步播放'}
              </button>
            )}
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep >= events.length}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, activeStep: Math.min(events.length, clampedStep + 1), lastAction: '推进至第 ' + Math.min(events.length, clampedStep + 1) + ' 步。' }), { recordUndo: false })
              }}
            >
              下一步 ▶
            </button>
            <button type="button" className="xl-btn-mini" disabled={events.length >= 8} onClick={() => appendEvent('+')}>
              + 追加阳性
            </button>
            <button type="button" className="xl-btn-mini" disabled={events.length >= 8} onClick={() => appendEvent('-')}>
              - 追加阴性
            </button>
            <button type="button" className="xl-btn-mini" onClick={resetEvents}>
              重置3连阳
            </button>
            <button
              type="button"
              className="xl-btn-mini"
              aria-pressed={shouldShowStaticTable}
              onClick={() => setState((s) => ({ ...s, showStaticTable: !s.showStaticTable }), { recordUndo: false })}
            >
              {shouldShowStaticTable ? '收起静态对照表' : '静态分步对照表'}
            </button>
          </div>

          <svg viewBox={'0 0 ' + W + ' ' + H} className="xl-svg" role="img" aria-label="序贯贝叶斯后验演化折线图">
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
              <g key={tick}>
                <line x1={pad.l} y1={yAt(tick)} x2={W - pad.r} y2={yAt(tick)} className="xl-grid-line" />
                <text x={pad.l - 8} y={yAt(tick) + 4} textAnchor="end" className="xl-axis-text">
                  {Math.round(tick * 100)}%
                </text>
              </g>
            ))}
            {events.join('').startsWith('++') && <path d={negBranchPath} className="xl-curve-amber dashed" />}
            <path d={fullEvidencePath} className="xl-curve-ghost" />
            <path d={activeEvidencePath} className="xl-curve-teal" />
            <line
              x1={xAt(clampedStep)}
              y1={pad.t}
              x2={xAt(clampedStep)}
              y2={H - pad.b}
              className="xl-cursor-line"
            />
            {evidence.timeline.map((pt) => {
              const cx = xAt(pt.step)
              const cy = yAt(pt.posterior)
              const isActive = pt.step === clampedStep
              const labelY = cy < 42 ? cy + 18 : cy - 10
              const isFirst = pt.step === 0
              const isLast = pt.step === evidence.timeline.length - 1
              const labelX = isFirst ? cx + 8 : (isLast ? cx - 6 : cx)
              const anchor = isFirst ? 'start' : (isLast ? 'end' : 'middle')
              return (
                <g key={pt.step}>
                  {isActive && <circle cx={cx} cy={cy} r={9} className="xl-node-halo" />}
                  <circle cx={cx} cy={cy} r={isActive ? 5.8 : 4.2} className={pt.event === '-' ? 'xl-node-amber' : 'xl-node-teal'} />
                  {(isActive || isFirst || isLast || evidence.timeline.length <= 4) && (
                    <text x={labelX} y={labelY} textAnchor={anchor} className="xl-value-label">
                      {fmtPct(pt.posterior, 1)}
                    </text>
                  )}
                  <text x={cx} y={H - 12} textAnchor="middle" className="xl-axis-text">
                    {pt.step === 0 ? '先验' : '第' + pt.step + (pt.event || '')}
                  </text>
                </g>
              )
            })}
            {events.join('').startsWith('++') && (() => {
              const negCy = yAt(seq.afterPosThenNeg)
              const pt2 = evidence.timeline[2]
              const pt2Cy = pt2 ? yAt(pt2.posterior) : -999
              const pt2LabelY = pt2Cy < 42 ? pt2Cy + 18 : pt2Cy - 10
              let negLabelY = negCy + 4
              if (Math.abs(negLabelY - pt2LabelY) < 18) {
                negLabelY = pt2LabelY + 18 <= H - pad.b - 6 ? pt2LabelY + 18 : Math.max(pad.t + 14, pt2LabelY - 18)
              }
              return (
                <g>
                  <circle cx={xAt(2)} cy={negCy} r={4.2} className="xl-node-amber" />
                  <text x={xAt(2) + 8} y={negLabelY} textAnchor="start" className="xl-value-label amber">
                    1阳后1阴：{fmtPct(seq.afterPosThenNeg, 1)}
                  </text>
                </g>
              )
            })()}
          </svg>

          <p className="xl-step-callout">
            <strong>当前步（第 {clampedStep} 步）分解：</strong>
            {clampedStep === 0
              ? '尚未观测新证据，后验等于初始先验 p₀ = ' + fmtPct(currentStepObj.posterior, 1) + '。'
              : '更新前 ' + fmtPct(currentStepObj.priorBefore, 1) + ' → 观测 ' + (currentStepObj.event === '+' ? '阳性(+)' : '阴性(-)') + '（似然比 ' + currentStepObj.lrApplied.toFixed(2) + '×）→ 后验 ' + fmtPct(currentStepObj.posterior, 1) + '（' + fmtSignedPct(currentStepObj.delta, 1) + '）。'}
          </p>

          {shouldShowStaticTable && (
            <div className="xl-static-compare" data-reduced-motion-view="bayesian">
              <div className="xl-static-head">
                <strong>静态分步对照视图{reducedMotion ? '（已按减弱动态偏好自动启用）' : ''}</strong>
              </div>
              <div className="xl-compare-table-wrap">
                <table className="xl-mini-table">
                  <thead>
                    <tr>
                      <th>步骤</th>
                      <th>证据</th>
                      <th>更新前</th>
                      <th>似然比</th>
                      <th>更新后</th>
                      <th>单步变化</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidence.timeline.map((row) => (
                      <tr key={row.step} className={row.step === clampedStep ? 'is-active-row' : ''}>
                        <td>第 {row.step} 步</td>
                        <td>{row.event === null ? '初始先验' : row.event === '+' ? '阳性 (+)' : '阴性 (-)'}</td>
                        <td>{fmtPct(row.priorBefore, 1)}</td>
                        <td>{row.lrApplied.toFixed(2)}×</td>
                        <td><strong>{fmtPct(row.posterior, 1)}</strong></td>
                        <td>{row.step === 0 ? '—' : fmtSignedPct(row.delta, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="xl-chart-card" aria-label="不同先验与样本量权衡对照">
        <div className="xl-chart-head">
          <h4>先验 × 样本量权衡对照：小样本看先验，大样本看似然</h4>
          <span>Beta-Binomial 共轭对照（等效先验强度 m = {tradeoff.priorStrength}）</span>
        </div>
        <div className="xl-controls-grid cols-2">
          <label className="xl-slider-card compact">
            <span className="xl-slider-head">
              <span>对照先验 p₀′（模拟强偏见/错误先验）</span>
              <strong>{fmtPct(comparePrior, 0)}</strong>
            </span>
            <input
              type="range"
              aria-label="对照先验 p0 prime"
              min={0.01}
              max={0.99}
              step={0.01}
              value={comparePrior}
              onChange={(ev) =>
                setState((s) => ({
                  ...s,
                  comparePrior: Number(ev.target.value),
                  lastAction: '对照先验 p₀′ 调整为 ' + fmtPct(Number(ev.target.value), 0) + '，可观察小样本 vs 大样本下两先验分歧如何收缩。',
                }))
              }
            />
          </label>
          <label className="xl-slider-card compact">
            <span className="xl-slider-head">
              <span>真实观测样本阳性率（同批数据）</span>
              <strong>{fmtPct(observedRate, 0)}</strong>
            </span>
            <input
              type="range"
              aria-label="样本观测阳性率"
              min={0.05}
              max={0.95}
              step={0.05}
              value={observedRate}
              onChange={(ev) =>
                setState((s) => ({
                  ...s,
                  observedRate: Number(ev.target.value),
                  lastAction: '同批观测阳性率调整为 ' + fmtPct(Number(ev.target.value), 0) + '。',
                }))
              }
            />
          </label>
        </div>

        <div className="xl-compare-table-wrap">
          <table className="xl-mini-table">
            <thead>
              <tr>
                <th>样本规模</th>
                <th>先验权重 vs 数据权重</th>
                <th>当前先验 ({fmtPct(prior, 1)}) 后验</th>
                <th>对照先验 ({fmtPct(comparePrior, 0)}) 后验</th>
                <th>两先验后验分歧</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>小样本 n = {tradeoff.smallN}</strong>（阳性 {tradeoff.small.a.k}/{tradeoff.smallN}）</td>
                <td>先验 {fmtPct(tradeoff.small.a.priorWeight, 0)} · 似然 {fmtPct(tradeoff.small.a.dataWeight, 0)}</td>
                <td>{fmtPct(tradeoff.small.a.posteriorMean, 1)}</td>
                <td>{fmtPct(tradeoff.small.b.posteriorMean, 1)}</td>
                <td className="is-warn-cell">{fmtPct(tradeoff.small.gap, 1)}（先验主导）</td>
              </tr>
              <tr>
                <td><strong>大样本 n = {tradeoff.largeN}</strong>（阳性 {tradeoff.large.a.k}/{tradeoff.largeN}）</td>
                <td>先验 {fmtPct(tradeoff.large.a.priorWeight, 0)} · 似然 {fmtPct(tradeoff.large.a.dataWeight, 0)}</td>
                <td>{fmtPct(tradeoff.large.a.posteriorMean, 1)}</td>
                <td>{fmtPct(tradeoff.large.b.posteriorMean, 1)}</td>
                <td className="is-good-cell">{fmtPct(tradeoff.large.gap, 1)}（似然主导，向 {fmtPct(tradeoff.large.a.observedRate, 1)} 靠拢）</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="xl-note">
          <strong>极端边界警示（零先验锁死）：</strong>若将先验强行设为 p₀ = 0 或 p₀ = 1，分子或分母恒为零，无论后续观测多少条独立证据，后验都无法被修正（克伦威尔法则）。
        </p>
      </section>

      <LabSnapshotPanel
        snapshots={snapshots}
        currentParamKey={paramKey}
        currentParamSummary={paramSummary}
        currentMetrics={currentMetrics}
        compareId={compareSnapshotId}
        canUndo={canUndo}
        onUndo={() => {
          if (undo()) triggerPulse()
        }}
        onReset={reset}
        onCapture={captureSnapshot}
        onRestore={(snap) => {
          setPlaying(false)
          triggerPulse()
          setState((s) => ({
            ...s,
            presetId: 'custom',
            prior: snap.params.prior,
            tpr: snap.params.tpr,
            fpr: snap.params.fpr,
            events: [...snap.params.events],
            activeStep: snap.params.events.length,
            lastAction: '已回溯恢复「' + snap.label + '」的参数状态。',
          }))
        }}
        onReverify={(snapId) => {
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).map((item) =>
                item.id === snapId
                  ? {
                      ...item,
                      paramKey,
                      paramSummary,
                      params: { prior, tpr, fpr, events: [...events] },
                      metrics: currentMetrics,
                    }
                  : item,
              ),
              lastAction: '已按当前参数重新核对并更新该观察记录。',
            }),
            { recordUndo: false },
          )
        }}
        onToggleCompare={(snapId) =>
          setState((s) => ({ ...s, compareSnapshotId: s.compareSnapshotId === snapId ? null : snapId }), { recordUndo: false })
        }
        onDelete={(snapId) =>
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).filter((item) => item.id !== snapId),
              compareSnapshotId: s.compareSnapshotId === snapId ? null : s.compareSnapshotId,
            }),
            { recordUndo: false },
          )
        }
      />

      {onUseConclusion && (
        <div className="xl-actions-bar">
          <button
            type="button"
            onClick={(ev) =>
              onUseConclusion(
                '在先验 ' + fmtPct(prior, 1) + '、TPR ' + fmtPct(tpr, 1) + '、FPR ' + fmtPct(fpr, 1) + ' 下，首次阳性后验仅 ' + fmtPct(p1, 1) + '，连续 2 次独立阳性后升至 ' + fmtPct(p2, 1) + '。',
                ev.currentTarget,
              )
            }
          >
            将本次贝叶斯观察写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab B · 正则化路径：L1 稀疏截断 vs L2 连续收缩（关联卡片：ridge）
 * ========================================================================= */

const REG_DEFAULT = () => ({
  presetId: 'high-collinearity',
  lambda: 1.5,
  rho: 0.85,
  noiseScale: 1.0,
  refCondition: { label: '低共线性低噪基准（ρ=0.10, σ=1.0）', rho: 0.1, noiseScale: 1.0 },
  snapshots: [],
  compareSnapshotId: null,
  lastAction: '当前为默认演示参数（ρ=0.85, λ=1.5, σ=1.0），可就地调节 λ/ρ/σ 观察系数收缩与病态反例。',
})

function RegularizationLab({ onUseConclusion }) {
  const regGeoClipId = useId()
  const [state, setState, reset, undo, canUndo] = usePersistedLabState('ridge', REG_DEFAULT)
  const {
    lambda,
    rho,
    noiseScale = 1.0,
    presetId,
    refCondition = { label: '低共线性低噪基准（ρ=0.10, σ=1.0）', rho: 0.1, noiseScale: 1.0 },
    snapshots = [],
    compareSnapshotId = null,
    lastAction = '',
  } = state

  const [pulseKey, setPulseKey] = useState(0)
  const triggerPulse = () => setPulseKey((k) => k + 1)

  const cur = useMemo(() => computeRegularizationPoint(lambda, rho, noiseScale), [lambda, rho, noiseScale])
  const refPt = useMemo(
    () => computeRegularizationPoint(lambda, refCondition.rho, refCondition.noiseScale),
    [lambda, refCondition.rho, refCondition.noiseScale],
  )
  const pathData = useMemo(() => computeRegularizationPath(rho, 10, 50, noiseScale), [rho, noiseScale])

  const updateReg = (patch, message) => {
    triggerPulse()
    setState((s) => ({ ...s, presetId: patch.presetId ?? 'custom', ...patch, lastAction: message }))
  }

  // 1) 2D 参数空间几何对照图坐标映射
  const geoW = 360
  const geoH = 290
  const xMin = -2.2
  const xMax = 5.6
  const yMin = -2.8
  const yMax = 3.4
  const gx = (v) => 38 + ((v - xMin) / (xMax - xMin)) * (geoW - 56)
  const gy = (v) => geoH - 34 - ((v - yMin) / (yMax - yMin)) * (geoH - 54)

  const contourEllipses = useMemo(() => {
    const levels = [0.45, 0.95, 1.55]
    return levels.map((c) => {
      const pts = computeContourEllipse(cur.ols, rho, c, 64)
      return (
        pts
          .map((p, i) => (i === 0 ? 'M' : 'L') + gx(p[0]).toFixed(1) + ' ' + gy(p[1]).toFixed(1))
          .join(' ') + ' Z'
      )
    })
  }, [cur.ols, rho])

  const l1T = cur.l1Norm
  const l1DiamondPath =
    l1T > 0.01
      ? 'M' +
        gx(l1T).toFixed(1) + ' ' + gy(0).toFixed(1) +
        ' L' + gx(0).toFixed(1) + ' ' + gy(l1T).toFixed(1) +
        ' L' + gx(-l1T).toFixed(1) + ' ' + gy(0).toFixed(1) +
        ' L' + gx(0).toFixed(1) + ' ' + gy(-l1T).toFixed(1) + ' Z'
      : ''

  const pxPerUnitX = (geoW - 56) / (xMax - xMin)
  const pxPerUnitY = (geoH - 54) / (yMax - yMin)
  const l2Rx = cur.l2Norm * pxPerUnitX
  const l2Ry = cur.l2Norm * pxPerUnitY
  const isInGeoBox = (pt) => pt[0] >= xMin && pt[0] <= xMax && pt[1] >= yMin && pt[1] <= yMax
  const geoOutTags = [
    { key: 'OLS', pt: cur.ols },
    { key: 'L2', pt: cur.l2 },
    { key: 'L1', pt: cur.l1 },
  ].filter((item) => !isInGeoBox(item.pt))

  // 2) 系数收缩路径图
  const pW = 380
  const pH = 296
  const pPad = { l: 48, r: 18, t: 28, b: 38 }
  const pMaxY = Math.max(3.6, Math.ceil(Math.abs(cur.ols[0]) + 0.4))
  const pMinY = Math.min(-1.5, Math.floor(cur.ols[1] - 0.3))
  const pxAt = (lam) => pPad.l + (lam / 10) * (pW - pPad.l - pPad.r)
  const pyAt = (val) => pPad.t + ((pMaxY - val) / (pMaxY - pMinY)) * (pH - pPad.t - pPad.b)
  const buildPath = (getter) =>
    pathData.points
      .map((pt, i) => (i === 0 ? 'M' : 'L') + pxAt(pt.lambda).toFixed(1) + ' ' + pyAt(getter(pt)).toFixed(1))
      .join(' ')

  // 3) 训练 vs 验证 MSE U 形曲线
  const mW = 760
  const mH = 206
  const mPad = { l: 58, r: 24, t: 28, b: 42 }
  const { rawMaxMse, maxMse, peakPt } = useMemo(() => {
    let m = 1.2
    let bestPt = pathData.points[0] || null
    let bestVal = 0
    for (const pt of pathData.points) {
      const localMax = Math.max(pt.mseL2.train, pt.mseL2.val, pt.mseL1.val)
      if (localMax > bestVal) {
        bestVal = localMax
        bestPt = pt
      }
      m = Math.max(m, localMax)
    }
    const raw = Math.ceil(m * 10) / 10
    return { rawMaxMse: raw, maxMse: Math.min(12, raw), peakPt: bestPt }
  }, [pathData.points])
  const mseTruncated = rawMaxMse > 12
  const mxAt = (lam) => mPad.l + (lam / 10) * (mW - mPad.l - mPad.r)
  const myAt = (val) => mPad.t + (1 - Math.min(val, maxMse) / maxMse) * (mH - mPad.t - mPad.b)
  const buildMsePath = (getter) =>
    pathData.points
      .map((pt, i) => (i === 0 ? 'M' : 'L') + mxAt(pt.lambda).toFixed(1) + ' ' + myAt(getter(pt)).toFixed(1))
      .join(' ')

  const signFlipped = cur.ols[1] < 0
  const overRegularized = lambda > Math.max(5.5, pathData.bestL2.lambda + 2.5)
  const paramKey = [lambda.toFixed(2), rho.toFixed(2), noiseScale.toFixed(2)].join('|')
  const paramSummary = 'λ=' + lambda.toFixed(1) + ', ρ=' + rho.toFixed(2) + ', σ=' + noiseScale.toFixed(1)
  const currentMetrics = [
    { label: 'OLS (β₁, β₂)', value: '(' + cur.ols[0].toFixed(2) + ', ' + cur.ols[1].toFixed(2) + ')' },
    { label: 'L2 岭回归', value: '(' + cur.l2[0].toFixed(2) + ', ' + cur.l2[1].toFixed(2) + ')' },
    { label: 'L1 Lasso', value: '(' + cur.l1[0].toFixed(2) + ', ' + cur.l1[1].toFixed(2) + ')' },
    { label: 'L2 验证 MSE', value: cur.mseL2.val.toFixed(2) + '（OLS ' + cur.mseOls.val.toFixed(2) + '）' },
  ]

  const captureSnapshot = () => {
    setState(
      (s) => {
        const idx = (s.snapshots || []).length + 1
        const snap = {
          id: 'r-' + Date.now() + '-' + idx,
          label: '正则化观察 #' + idx,
          paramKey,
          paramSummary,
          params: { lambda, rho, noiseScale },
          metrics: currentMetrics,
        }
        return {
          ...s,
          snapshots: [snap, ...(s.snapshots || [])].slice(0, 6),
          lastAction: '已记录「正则化观察 #' + idx + '」。',
        }
      },
      { recordUndo: false },
    )
  }

  const activeRegPreset = REG_PRESETS.find((p) => p.id === presetId)

  return (
    <div className="xl-root" data-extra-lab="ridge">
      <div className="xl-preset-row" role="group" aria-label="正则化典型场景预设">
        {REG_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="xl-preset-btn"
            aria-pressed={presetId === p.id}
            onClick={() =>
              updateReg(
                { presetId: p.id, lambda: p.lambda, rho: p.rho, noiseScale: p.noiseScale ?? 1.0 },
                '已切换预设「' + p.label + '」：条件数 κ=' + ((1 + p.rho) / (1 - p.rho)).toFixed(1) + '。',
              )
            }
          >
            {p.label}
          </button>
        ))}
        <button type="button" className="xl-reset-inline" onClick={reset}>
          重置参数
        </button>
      </div>

      <p className="xl-guide-strip" data-lab-guide="ridge">
        <strong>先看</strong> 2D 约束域里 OLS 与真值 β* 的偏离 → <strong>试着</strong>拖动 λ、ρ、σ 或切入病态反例 → <strong>观察：</strong>
        {activeRegPreset ? activeRegPreset.desc : '对比 L2 圆形连续收缩、L1 菱形顶点归零与验证 MSE 的 U 形拐点。'}
      </p>

      <div className="xl-inplace-bar" role="region" aria-label="正则化就地参数调节栏">
        <div className="xl-controls-grid cols-3">
          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>正则化惩罚 λ</span>
              <strong>λ = {lambda.toFixed(1)}</strong>
            </span>
            <input
              type="range"
              aria-label="正则化惩罚强度 lambda"
              min={0}
              max={10}
              step={0.1}
              value={lambda}
              onChange={(ev) => {
                const v = Number(ev.target.value)
                const nextPt = computeRegularizationPoint(v, rho, noiseScale)
                updateReg(
                  { lambda: v },
                  'λ 调至 ' + v.toFixed(1) + '：L2 验证 MSE = ' + nextPt.mseL2.val.toFixed(2) + '，L1 归零系数 ' + nextPt.l1ZeroCount + ' 个。',
                )
              }}
            />
            <small>λ = 0 退化为 OLS；过大则欠拟合（偏差飙升）</small>
          </label>

          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>共线性系数 ρ</span>
              <strong>{rho.toFixed(2)}（κ={cur.conditionNumber.toFixed(1)}）</strong>
            </span>
            <input
              type="range"
              aria-label="特征共线性系数 rho"
              min={0}
              max={0.95}
              step={0.01}
              value={rho}
              onChange={(ev) => {
                const v = Number(ev.target.value)
                updateReg(
                  { rho: v },
                  '共线性 ρ 调至 ' + v.toFixed(2) + '：条件数 κ(XᵀX) = ' + ((1 + v) / (1 - v)).toFixed(1) + '。',
                )
              }}
            />
            <small>真值 β* = ({REG_TRUE_BETA[0]}, {REG_TRUE_BETA[1]})；ρ 越大等高线越狭长</small>
          </label>

          <label className="xl-slider-card">
            <span className="xl-slider-head">
              <span>观测噪声 σ</span>
              <strong>σ = {noiseScale.toFixed(1)}×</strong>
            </span>
            <input
              type="range"
              aria-label="观测噪声强度 sigma"
              min={0.2}
              max={2.5}
              step={0.1}
              value={noiseScale}
              onChange={(ev) => {
                const v = Number(ev.target.value)
                updateReg(
                  { noiseScale: v },
                  '噪声强度 σ 调至 ' + v.toFixed(1) + '×：高共线性下 OLS 系数抖动随之放大。',
                )
              }}
            />
            <small>确定性对照：同等噪声下，病态矩阵会将其放大 κ 倍</small>
          </label>
        </div>
        <div className="xl-live-feedback" role="status" aria-live="polite">
          {lastAction}
        </div>
      </div>

      <div className="xl-kpi-strip" data-pulse={pulseKey % 2} aria-live="polite">
        <div className={'xl-kpi' + (cur.olsExploded ? ' warn' : '')}>
          <span>OLS 无惩罚估计 (β₁, β₂)</span>
          <strong>({cur.ols[0].toFixed(2)}, {cur.ols[1].toFixed(2)})</strong>
          <small>
            {cur.olsExploded
              ? (signFlipped ? '病态爆炸：β₂ 异号翻转（κ=' + cur.conditionNumber.toFixed(1) + '）' : '系数显著偏离真值')
              : '低共线性下接近真值'}
          </small>
        </div>
        <div className="xl-kpi accent">
          <span>L2 岭回归（连续收缩）</span>
          <strong>({cur.l2[0].toFixed(2)}, {cur.l2[1].toFixed(2)})</strong>
          <small>偏差² {cur.biasSqL2.toFixed(2)} · 噪声方差项 {cur.varProxyL2.toFixed(2)}</small>
        </div>
        <div className="xl-kpi">
          <span>L1 Lasso（稀疏截断）</span>
          <strong>({cur.l1[0].toFixed(2)}, {cur.l1[1].toFixed(2)})</strong>
          <small>{cur.l1ZeroCount > 0 ? '已精确截断 ' + cur.l1ZeroCount + ' 个系数归零' : '尚未达到稀疏截断阈值'}</small>
        </div>
        <div className={'xl-kpi' + (overRegularized ? ' warn' : '')}>
          <span>验证集 MSE 对照</span>
          <strong>L2 {cur.mseL2.val.toFixed(2)} · L1 {cur.mseL1.val.toFixed(2)}</strong>
          <small>
            {overRegularized
              ? '惩罚过强引发欠拟合（最优 λ*≈' + pathData.bestL2.lambda.toFixed(1) + '）'
              : 'OLS 验证 MSE = ' + cur.mseOls.val.toFixed(2)}
          </small>
        </div>
      </div>

      <div className="xl-stage-grid cols-2">
        <section className="xl-chart-card" aria-label="2D 等高线与 L1 菱形 L2 圆形约束几何">
          <div className="xl-chart-head">
            <h4>2D 参数空间：L1 菱形 vs L2 圆形约束域</h4>
            <span>尖角在坐标轴上易触发稀疏</span>
          </div>
          <svg viewBox={'0 0 ' + geoW + ' ' + geoH} className="xl-svg" role="img" aria-label="二维参数空间等高线与约束几何图">
            <defs>
              <clipPath id={regGeoClipId}>
                <rect x={38} y={20} width={geoW - 56} height={geoH - 54} />
              </clipPath>
            </defs>
            <line x1={38} y1={gy(0)} x2={geoW - 18} y2={gy(0)} className="xl-axis-line" />
            <line x1={gx(0)} y1={20} x2={gx(0)} y2={geoH - 34} className="xl-axis-line" />
            <g clipPath={'url(#' + regGeoClipId + ')'}>
              {contourEllipses.map((d, idx) => (
                <path key={idx} d={d} className="xl-contour" />
              ))}
              {cur.l2Norm > 0.01 && (
                <ellipse cx={gx(0)} cy={gy(0)} rx={l2Rx} ry={l2Ry} className={'xl-region-l2' + (Math.abs(lambda) < 1e-9 ? ' is-unconstrained' : '')} />
              )}
              {l1DiamondPath && <path d={l1DiamondPath} className={'xl-region-l1' + (Math.abs(lambda) < 1e-9 ? ' is-unconstrained' : '')} />}
              <circle cx={gx(REG_TRUE_BETA[0])} cy={gy(REG_TRUE_BETA[1])} r={4.5} className="xl-node-true" />
              {isInGeoBox(cur.ols) && <circle cx={gx(cur.ols[0])} cy={gy(cur.ols[1])} r={5} className="xl-node-ols" />}
              {isInGeoBox(cur.l2) && <circle cx={gx(cur.l2[0])} cy={gy(cur.l2[1])} r={5.5} className="xl-node-teal" />}
              {isInGeoBox(cur.l1) && <circle cx={gx(cur.l1[0])} cy={gy(cur.l1[1])} r={5.5} className="xl-node-amber" />}
              {isInGeoBox(cur.ols) && <text x={gx(cur.ols[0]) + 7} y={gy(cur.ols[1]) - 6} className="xl-tag-text">OLS</text>}
              {isInGeoBox(cur.l2) && <text x={gx(cur.l2[0]) - 18} y={gy(cur.l2[1]) - 8} className="xl-tag-text teal">L2</text>}
              {isInGeoBox(cur.l1) && <text x={gx(cur.l1[0]) + 8} y={gy(cur.l1[1]) + 14} className="xl-tag-text amber">L1</text>}
            </g>
            {geoOutTags.length > 0 && (
              <g aria-label="超出绘图区解提示">
                <rect x={geoW - 196} y={geoH - 58} width={174} height={20} rx={4} fill="var(--xl-surface, #fff)" fillOpacity={0.92} stroke="var(--xl-amber, #b45309)" strokeWidth={1} />
                <text x={geoW - 109} y={geoH - 44} textAnchor="middle" className="xl-axis-text" fill="var(--xl-amber, #b45309)">
                  {'↘ 越界：' + geoOutTags.map((t) => t.key).join('/') + ' (' + geoOutTags[0].pt[0].toFixed(1) + ', ' + geoOutTags[0].pt[1].toFixed(1) + ')'}
                </text>
              </g>
            )}
            <text x={geoW - 18} y={gy(0) - 6} textAnchor="end" className="xl-axis-text">β₁</text>
            <text x={gx(0) + 6} y={32} textAnchor="start" className="xl-axis-text">β₂</text>
          </svg>
          <div className="xl-legend-inline">
            <span><i className="xl-swatch is-tp" />L2 圆形约束解</span>
            <span><i className="xl-swatch is-fp" />L1 菱形约束解</span>
            <span><i className="xl-swatch is-ols" />OLS 无惩罚解</span>
            <span><i className="xl-swatch is-true" />真实系数 β*</span>
          </div>
        </section>

        <section className="xl-chart-card" aria-label="正则化系数收缩路径图">
          <div className="xl-chart-head">
            <h4>系数收缩路径 βᵢ(λ)（实线 L2 · 虚线 L1）</h4>
            <span>λ ∈ [0, 10]</span>
          </div>
          <svg viewBox={'0 0 ' + pW + ' ' + pH} className="xl-svg" role="img" aria-label="系数随惩罚强度 lambda 变化的收缩路径">
            <text x={pPad.l - 8} y={14} textAnchor="end" className="xl-axis-text">βᵢ</text>
            <line x1={pPad.l} y1={pyAt(0)} x2={pW - pPad.r} y2={pyAt(0)} className="xl-axis-line" />
            {[0, 2, 4, 6, 8, 10].map((t) => (
              <g key={t}>
                <line x1={pxAt(t)} y1={pPad.t} x2={pxAt(t)} y2={pH - pPad.b} className="xl-grid-line" />
                <text x={pxAt(t)} y={pH - 12} textAnchor="middle" className="xl-axis-text">λ={t}</text>
              </g>
            ))}
            <text x={pPad.l - 8} y={pyAt(0) + 4} textAnchor="end" className="xl-axis-text">0</text>
            <text x={pPad.l - 8} y={pyAt(pMaxY) + 4} textAnchor="end" className="xl-axis-text">{pMaxY.toFixed(0)}</text>
            {pyAt(pMinY) - pyAt(0) > 14 && (
              <text x={pPad.l - 8} y={pyAt(pMinY) + 4} textAnchor="end" className="xl-axis-text">{pMinY.toFixed(0)}</text>
            )}
            <path d={buildPath((pt) => pt.l2[0])} className="xl-curve-teal" />
            <path d={buildPath((pt) => pt.l2[1])} className="xl-curve-slate" />
            <path d={buildPath((pt) => pt.l1[0])} className="xl-curve-amber dashed" />
            <path d={buildPath((pt) => pt.l1[1])} className="xl-curve-rose dashed" />
            <line x1={pxAt(lambda)} y1={pPad.t} x2={pxAt(lambda)} y2={pH - pPad.b} className="xl-cursor-line" />
            <circle cx={pxAt(lambda)} cy={pyAt(cur.l2[0])} r={4.5} className="xl-node-teal" />
            <circle cx={pxAt(lambda)} cy={pyAt(cur.l1[0])} r={4.5} className="xl-node-amber" />
            <circle cx={pxAt(lambda)} cy={pyAt(cur.l1[1])} r={4.5} className="xl-node-rose" />
          </svg>
          <div className="xl-legend-inline">
            <span><i className="xl-swatch is-tp" />L2 β₁</span>
            <span><i className="xl-swatch is-slate" />L2 β₂</span>
            <span><i className="xl-swatch is-fp" />L1 β₁ (虚)</span>
            <span><i className="xl-swatch is-fn" />L1 β₂ (虚)</span>
          </div>
        </section>
      </div>

      <section className="xl-chart-card" aria-label="训练误差与验证误差 U 形权衡曲线">
        <div className="xl-chart-head">
          <h4>偏差-方差权衡：训练 MSE vs 验证 MSE（U 形曲线）</h4>
          <span>L2 最优验证 λ* ≈ {pathData.bestL2.lambda.toFixed(1)} · L1 最优 λ* ≈ {pathData.bestL1.lambda.toFixed(1)}</span>
        </div>
        <svg viewBox={'0 0 ' + mW + ' ' + mH} className="xl-svg wide" role="img" aria-label="训练误差与验证误差随惩罚强度变化曲线">
          <text x={mPad.l - 8} y={14} textAnchor="end" className="xl-axis-text">MSE</text>
          {mseTruncated && (
            <text x={mW - mPad.r} y={14} textAnchor="end" className="xl-tag-text">
              纵轴截断于 12.0（真实峰值 {rawMaxMse.toFixed(1)}）
            </text>
          )}
          {[0, 0.5, 1].map((frac) => {
            const val = maxMse * frac
            return (
              <g key={frac}>
                <line x1={mPad.l} y1={myAt(val)} x2={mW - mPad.r} y2={myAt(val)} className="xl-grid-line" />
                <text x={mPad.l - 8} y={myAt(val) + 4} textAnchor="end" className="xl-axis-text">{val.toFixed(1)}</text>
              </g>
            )
          })}
          {[0, 2, 4, 6, 8, 10].map((t) => (
            <text key={t} x={mxAt(t)} y={mH - 22} textAnchor="middle" className="xl-axis-text">λ = {t}</text>
          ))}
          <text x={(mPad.l + mW - mPad.r) / 2} y={mH - 6} textAnchor="middle" className="xl-axis-text">惩罚强度 λ</text>
          <path d={buildMsePath((pt) => pt.mseL2.train)} className="xl-curve-slate dashed" />
          <path d={buildMsePath((pt) => pt.mseL2.val)} className="xl-curve-teal" />
          <path d={buildMsePath((pt) => pt.mseL1.val)} className="xl-curve-amber" />
          <line x1={mxAt(lambda)} y1={mPad.t} x2={mxAt(lambda)} y2={mH - mPad.b} className="xl-cursor-line" />
          <circle cx={mxAt(lambda)} cy={myAt(cur.mseL2.val)} r={4.5} className="xl-node-teal" />
          <circle cx={mxAt(lambda)} cy={myAt(cur.mseL1.val)} r={4.5} className="xl-node-amber" />
          {mseTruncated && peakPt && (
            <g>
              <text
                x={mxAt(peakPt.lambda)}
                y={mPad.t + 2}
                textAnchor={peakPt.lambda <= 0.5 ? 'start' : peakPt.lambda >= 9.5 ? 'end' : 'middle'}
                className="xl-tag-text"
              >
                ▲
              </text>
              <text
                x={peakPt.lambda <= 0.5 ? mxAt(peakPt.lambda) + 12 : peakPt.lambda >= 9.5 ? mxAt(peakPt.lambda) - 12 : mxAt(peakPt.lambda) + 10}
                y={14}
                textAnchor={peakPt.lambda >= 9.5 ? 'end' : 'start'}
                className="xl-tag-text"
              >
                {peakPt.lambda === 0 ? '↑ OLS ' + cur.mseOls.val.toFixed(1) : '↑ ' + rawMaxMse.toFixed(1)}
              </text>
            </g>
          )}
        </svg>
        <div className="xl-legend-inline">
          <span><i className="xl-swatch is-tp" />L2 验证 MSE</span>
          <span><i className="xl-swatch is-fp" />L1 验证 MSE</span>
          <span><i className="xl-swatch is-slate" />L2 训练 MSE（随 λ 单调上升）</span>
        </div>
      </section>

      <section className="xl-chart-card" aria-label="不同输入条件就地对照">
        <div className="xl-chart-head">
          <h4>确定性优化输入条件对照（同 λ = {lambda.toFixed(1)} 下共线性与噪声影响）</h4>
          <button
            type="button"
            className="xl-btn-mini"
            onClick={() =>
              setState(
                (s) => ({
                  ...s,
                  refCondition: {
                    label: '已锁定基准（ρ=' + rho.toFixed(2) + ', σ=' + noiseScale.toFixed(1) + '）',
                    rho,
                    noiseScale,
                  },
                  lastAction: '已将当前输入条件（ρ=' + rho.toFixed(2) + ', σ=' + noiseScale.toFixed(1) + '）锁定为对照基准。',
                }),
                { recordUndo: false },
              )
            }
          >
            锁定当前条件为基准
          </button>
        </div>
        <div className="xl-compare-table-wrap">
          <table className="xl-mini-table">
            <thead>
              <tr>
                <th>对照维度</th>
                <th>{refCondition.label}</th>
                <th>当前输入（ρ={rho.toFixed(2)}, σ={noiseScale.toFixed(1)}）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>条件数 κ(XᵀX)</td>
                <td>{refPt.conditionNumber.toFixed(1)}</td>
                <td className={cur.conditionNumber > 10 ? 'is-warn-cell' : ''}>{cur.conditionNumber.toFixed(1)}</td>
              </tr>
              <tr>
                <td>OLS 无惩罚估计</td>
                <td>({refPt.ols[0].toFixed(2)}, {refPt.ols[1].toFixed(2)})</td>
                <td className={cur.olsExploded ? 'is-warn-cell' : ''}>({cur.ols[0].toFixed(2)}, {cur.ols[1].toFixed(2)})</td>
              </tr>
              <tr>
                <td>L2 岭回归估计</td>
                <td>({refPt.l2[0].toFixed(2)}, {refPt.l2[1].toFixed(2)})</td>
                <td><strong>({cur.l2[0].toFixed(2)}, {cur.l2[1].toFixed(2)})</strong></td>
              </tr>
              <tr>
                <td>L2 偏差² / 噪声方差项</td>
                <td>{refPt.biasSqL2.toFixed(2)} / {refPt.varProxyL2.toFixed(2)}</td>
                <td>{cur.biasSqL2.toFixed(2)} / {cur.varProxyL2.toFixed(2)}</td>
              </tr>
              <tr>
                <td>验证 MSE（OLS → L2）</td>
                <td>{refPt.mseOls.val.toFixed(2)} → {refPt.mseL2.val.toFixed(2)}</td>
                <td className={cur.mseL2.val < cur.mseOls.val ? 'is-good-cell' : 'is-warn-cell'}>
                  {cur.mseOls.val.toFixed(2)} → {cur.mseL2.val.toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <LabSnapshotPanel
        snapshots={snapshots}
        currentParamKey={paramKey}
        currentParamSummary={paramSummary}
        currentMetrics={currentMetrics}
        compareId={compareSnapshotId}
        canUndo={canUndo}
        onUndo={() => {
          if (undo()) triggerPulse()
        }}
        onReset={reset}
        onCapture={captureSnapshot}
        onRestore={(snap) => {
          triggerPulse()
          setState((s) => ({
            ...s,
            presetId: 'custom',
            lambda: snap.params.lambda,
            rho: snap.params.rho,
            noiseScale: snap.params.noiseScale,
            lastAction: '已恢复「' + snap.label + '」的参数。',
          }))
        }}
        onReverify={(snapId) => {
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).map((item) =>
                item.id === snapId
                  ? { ...item, paramKey, paramSummary, params: { lambda, rho, noiseScale }, metrics: currentMetrics }
                  : item,
              ),
              lastAction: '已按当前参数重新核对该正则化观察记录。',
            }),
            { recordUndo: false },
          )
        }}
        onToggleCompare={(snapId) =>
          setState((s) => ({ ...s, compareSnapshotId: s.compareSnapshotId === snapId ? null : snapId }), { recordUndo: false })
        }
        onDelete={(snapId) =>
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).filter((item) => item.id !== snapId),
              compareSnapshotId: s.compareSnapshotId === snapId ? null : s.compareSnapshotId,
            }),
            { recordUndo: false },
          )
        }
      />

      {onUseConclusion && (
        <div className="xl-actions-bar">
          <button
            type="button"
            onClick={(ev) =>
              onUseConclusion(
                '共线性 ρ=' + rho.toFixed(2) + '、噪声 σ=' + noiseScale.toFixed(1) + '、λ=' + lambda.toFixed(1) + ' 时，OLS=(' + cur.ols[0].toFixed(2) + ',' + cur.ols[1].toFixed(2) + ')，L2=(' + cur.l2[0].toFixed(2) + ',' + cur.l2[1].toFixed(2) + ')，L1=(' + cur.l1[0].toFixed(2) + ',' + cur.l1[1].toFixed(2) + ')。',
                ev.currentTarget,
              )
            }
          >
            将本次正则化对照写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * Lab C · 马尔可夫链转移矩阵与稳态演化（关联卡片：markov-chain）
 * ========================================================================= */

const MARKOV_DEFAULT = () => ({
  presetId: 'ergodic-steady',
  initId: 'all-high',
  compareInit: false,
  currentStep: 25,
  numTrajectories: 30,
  seed: 2026,
  selectedPathIdx: 0,
  showStaticTable: false,
  matrix: MARKOV_PRESETS[0].matrix.map((row) => [...row]),
  snapshots: [],
  compareSnapshotId: null,
  lastAction: '当前为默认遍历收敛矩阵（Seed=2026, N=30 条随机轨迹），可逐步播放/暂停/回看或换种子对照单次轨迹与理论稳态。',
})

function MarkovChainLab({ onUseConclusion }) {
  const arrowId = useId()
  const [state, setState, reset, undo, canUndo] = usePersistedLabState('markov-chain', MARKOV_DEFAULT)
  const {
    presetId,
    initId,
    compareInit,
    currentStep = 25,
    numTrajectories = 30,
    seed = 2026,
    selectedPathIdx = 0,
    showStaticTable = false,
    matrix,
    snapshots = [],
    compareSnapshotId = null,
    lastAction = '',
  } = state

  const reducedMotion = usePrefersReducedMotion()
  const [playing, setPlaying] = useState(false)

  const P = useMemo(() => normalizeMatrix(matrix), [matrix])
  const initObj = MARKOV_INIT_DISTRIBUTIONS.find((d) => d.id === initId) || MARKOV_INIT_DISTRIBUTIONS[0]
  const sim = useMemo(
    () => simulateMarkovTrajectories(initObj.pi0, P, 25, numTrajectories, seed),
    [initObj.pi0, P, numTrajectories, seed],
  )
  const history = sim.theoreticalHistory
  const altHistory = useMemo(
    () => (compareInit ? simulateMarkov([0.1, 0.2, 0.7], P, 25) : null),
    [compareInit, P],
  )
  const steady = sim.steady
  const clampedStep = Math.max(0, Math.min(25, currentStep))
  const curTheoryPi = history[clampedStep]
  const curEmpPi = sim.empiricalHistory[clampedStep]
  const curL1Theory = sim.l1GapToTheory[clampedStep]
  const curL1Steady = sim.l1GapToSteady[clampedStep]
  const activeSamplePath = sim.samplePaths[selectedPathIdx] || sim.samplePaths[0]
  const curSampleStateIdx = activeSamplePath[clampedStep]

  useEffect(() => {
    if (!playing) return undefined
    if (reducedMotion) {
      setPlaying(false)
      return undefined
    }
    const timer = setInterval(() => {
      setState(
        (prev) => {
          const cur = Math.max(0, Math.min(25, prev.currentStep ?? 25))
          if (cur >= 25) {
            setPlaying(false)
            return prev
          }
          return {
            ...prev,
            currentStep: cur + 1,
            lastAction: '逐步演化至 t = ' + (cur + 1) + ' 步。',
          }
        },
        { recordUndo: false },
      )
    }, 360)
    return () => clearInterval(timer)
  }, [playing, reducedMotion])

  const applyPreset = (p) => {
    setPlaying(false)
    setState((s) => ({
      ...s,
      presetId: p.id,
      initId: p.initId,
      compareInit: p.compareInit,
      matrix: p.matrix.map((r) => [...r]),
      lastAction: '已切换预设「' + p.label + '」：' + p.desc,
    }))
  }

  const editTransition = (rowIdx, colIdx, val) => {
    setPlaying(false)
    setState((prev) => {
      const nextMat = prev.matrix.map((r, i) => (i === rowIdx ? updateRowTransition(r, colIdx, val) : [...r]))
      return {
        ...prev,
        presetId: 'custom',
        matrix: nextMat,
        lastAction: '已将 P(' + MARKOV_STATES[rowIdx].short + '→' + MARKOV_STATES[colIdx].short + ') 调至 ' + fmtPct(val, 0) + '，同行其余概率已自动归一化。',
      }
    })
  }

  const rerollSeed = () => {
    setPlaying(false)
    const nextSeed = ((seed * 1664525 + 1013904223) >>> 0) % 9000 + 1000
    setState((s) => ({
      ...s,
      seed: nextSeed,
      lastAction: '已更换随机种子 Seed=' + nextSeed + ' 重新抽样 ' + numTrajectories + ' 条轨迹（理论分布不变，单次轨迹与经验频率随抽样波动）。',
    }))
  }

  // 3 节点有向图坐标
  const nodes = [
    { idx: 0, x: 195, y: 58, label: '高活跃', short: 'S₁', cls: 'teal' },
    { idx: 1, x: 82, y: 214, label: '低活跃', short: 'S₂', cls: 'amber' },
    { idx: 2, x: 308, y: 214, label: '流失', short: 'S₃', cls: 'slate' },
  ]

  const directedEdgePath = (from, to) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const nx = -uy
    const ny = ux
    const r = 34
    const curve = 26
    const sx = from.x + ux * r + nx * 8
    const sy = from.y + uy * r + ny * 8
    const ex = to.x - ux * (r + 5) + nx * 8
    const ey = to.y - uy * (r + 5) + ny * 8
    const cx = (sx + ex) / 2 + nx * curve
    const cy = (sy + ey) / 2 + ny * curve
    const lx = 0.25 * sx + 0.5 * cx + 0.25 * ex
    const ly = 0.25 * sy + 0.5 * cy + 0.25 * ey
    return {
      d: 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1),
      lx,
      ly,
    }
  }

  // 演化曲线图坐标
  const cW = 430
  const cH = 264
  const cPad = { l: 42, r: 18, t: 20, b: 34 }
  const cxAt = (t) => cPad.l + (t / 25) * (cW - cPad.l - cPad.r)
  const cyAt = (p) => cPad.t + (1 - p) * (cH - cPad.t - cPad.b)
  const buildHistPath = (hist, stateIdx) =>
    hist
      .map((row, t) => (t === 0 ? 'M' : 'L') + cxAt(t).toFixed(1) + ' ' + cyAt(row[stateIdx]).toFixed(1))
      .join(' ')

  // 单次随机轨迹阶梯图坐标
  const sW = 430
  const sH = 148
  const sPad = { l: 56, r: 18, t: 18, b: 28 }
  const sxAt = (t) => sPad.l + (t / 25) * (sW - sPad.l - sPad.r)
  const syAt = (stateIdx) => sPad.t + (stateIdx / 2) * (sH - sPad.t - sPad.b)
  const buildStepPath = (pathArr, upto) => {
    let d = 'M' + sxAt(0).toFixed(1) + ' ' + syAt(pathArr[0]).toFixed(1)
    for (let t = 1; t <= upto; t++) {
      d += ' H' + sxAt(t).toFixed(1) + ' V' + syAt(pathArr[t]).toFixed(1)
    }
    return d
  }

  const diagText =
    steady.absorbingStates.length > 0
      ? '含吸收态（' + steady.absorbingStates.map((i) => MARKOV_STATES[i].label).join('、') + '）'
      : steady.isInitialIndependent
        ? '唯一稳态（约第 ' + steady.stepsToConverge + ' 步收敛）'
        : !steady.converged
          ? '周期振荡 / 未收敛（无固定点极限）'
          : '依赖初值（非唯一稳态）'

  const paramKey =
    initId + '|' + numTrajectories + '|' + seed + '|' + P.map((r) => r.map((v) => v.toFixed(2)).join(',')).join(';')
  const paramSummary =
    '初值=' + initId + ', N=' + numTrajectories + ', Seed=' + seed + ', P₁₁=' + fmtPct(P[0][0], 0) + ', P₃₃=' + fmtPct(P[2][2], 0)
  const currentMetrics = [
    { label: 't=' + clampedStep + ' 理论 π⁽ᵗ⁾', value: curTheoryPi.map((v) => fmtPct(v, 0)).join(' / ') },
    { label: 'N=' + numTrajectories + ' 经验频率', value: curEmpPi.map((v) => fmtPct(v, 0)).join(' / ') },
    { label: '经验-理论 L1 差', value: curL1Theory.toFixed(3) },
    { label: '稳态诊断', value: diagText },
  ]

  const captureSnapshot = () => {
    setState(
      (s) => {
        const idx = (s.snapshots || []).length + 1
        const snap = {
          id: 'm-' + Date.now() + '-' + idx,
          label: '马尔可夫观察 #' + idx,
          paramKey,
          paramSummary,
          params: { initId, numTrajectories, seed, matrix: P.map((r) => [...r]), currentStep: clampedStep },
          metrics: currentMetrics,
        }
        return {
          ...s,
          snapshots: [snap, ...(s.snapshots || [])].slice(0, 6),
          lastAction: '已记录「马尔可夫观察 #' + idx + '」。',
        }
      },
      { recordUndo: false },
    )
  }

  const shouldShowStaticTable = reducedMotion || showStaticTable
  const milestoneSteps = [0, 1, 5, 10, 25]

  const activeMarkovPreset = MARKOV_PRESETS.find((p) => p.id === presetId)

  return (
    <div className="xl-root" data-extra-lab="markov-chain">
      <div className="xl-preset-row" role="group" aria-label="马尔可夫链预设场景">
        {MARKOV_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="xl-preset-btn"
            aria-pressed={presetId === p.id}
            onClick={() => applyPreset(p)}
          >
            {p.label}
          </button>
        ))}
        <button type="button" className="xl-reset-inline" onClick={reset}>
          重置矩阵
        </button>
      </div>

      <p className="xl-guide-strip" data-lab-guide="markov-chain">
        <strong>先看</strong> 3 状态转移图与 25 步分布曲线 → <strong>试着</strong>播放时间步、换种子重演或调节转移概率 → <strong>观察：</strong>
        {activeMarkovPreset ? activeMarkovPreset.desc : '对比单条随机轨迹、N 组经验频率与理论平稳分布 π* 的收敛或发散。'}
      </p>

      <div className="xl-inplace-bar" role="region" aria-label="马尔可夫链就地逐步控制栏">
        <div className="xl-inplace-controls">
          <div className="xl-playback-bar compact" role="group" aria-label="时间步演化播放控制">
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep <= 0}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, currentStep: 0, lastAction: '已回到初始时刻 t = 0。' }), { recordUndo: false })
              }}
            >
              ⏮ t=0
            </button>
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep <= 0}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, currentStep: Math.max(0, clampedStep - 1), lastAction: '回看第 t = ' + Math.max(0, clampedStep - 1) + ' 步。' }), { recordUndo: false })
              }}
            >
              ◀ 上一步
            </button>
            {!reducedMotion && (
              <button
                type="button"
                className="xl-btn-mini accent"
                aria-pressed={playing}
                onClick={() => {
                  if (!playing && clampedStep >= 25) {
                    setState((s) => ({ ...s, currentStep: 0 }), { recordUndo: false })
                  }
                  setPlaying((p) => !p)
                }}
              >
                {playing ? '⏸ 暂停' : '▶ 播放演化'}
              </button>
            )}
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep >= 25}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, currentStep: Math.min(25, clampedStep + 1), lastAction: '推进至第 t = ' + Math.min(25, clampedStep + 1) + ' 步。' }), { recordUndo: false })
              }}
            >
              下一步 ▶
            </button>
            <button
              type="button"
              className="xl-btn-mini"
              disabled={clampedStep >= 25}
              onClick={() => {
                setPlaying(false)
                setState((s) => ({ ...s, currentStep: 25, lastAction: '已跳转至末步 t = 25。' }), { recordUndo: false })
              }}
            >
              t=25 ⏭
            </button>
          </div>
          <label className="xl-inplace-item">
            <span>时间步 <strong>t = {clampedStep} / 25</strong></span>
            <input
              type="range"
              aria-label="演化时间步 t"
              min={0}
              max={25}
              step={1}
              value={clampedStep}
              onChange={(ev) => {
                setPlaying(false)
                const nextT = Number(ev.target.value)
                setState((s) => ({ ...s, currentStep: nextT, lastAction: '查看第 t = ' + nextT + ' 步状态分布与随机轨迹。' }), { recordUndo: false })
              }}
            />
          </label>
          <div className="xl-inplace-step-mini">
            <button type="button" className="xl-btn-mini" onClick={rerollSeed}>
              🎲 换种子重演（Seed={seed}）
            </button>
            <button
              type="button"
              className="xl-btn-mini"
              aria-pressed={shouldShowStaticTable}
              onClick={() => setState((s) => ({ ...s, showStaticTable: !s.showStaticTable }), { recordUndo: false })}
            >
              {shouldShowStaticTable ? '收起静态表' : '静态关键步对照'}
            </button>
          </div>
        </div>
        <div className="xl-live-feedback" role="status" aria-live="polite">
          {lastAction}
        </div>
      </div>

      <div className="xl-markov-toolbar">
        <label className="xl-init-select">
          <span>初始分布 π⁽⁰⁾</span>
          <select
            aria-label="选择初始状态分布"
            value={initId}
            onChange={(ev) =>
              setState((s) => ({
                ...s,
                initId: ev.target.value,
                lastAction: '初始分布切换为「' + (MARKOV_INIT_DISTRIBUTIONS.find((d) => d.id === ev.target.value)?.label || ev.target.value) + '」。',
              }))
            }
          >
            {MARKOV_INIT_DISTRIBUTIONS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </label>

        <label className="xl-init-select">
          <span>随机轨迹组数 N</span>
          <select
            aria-label="选择随机轨迹数量 N"
            value={numTrajectories}
            onChange={(ev) => {
              const n = Number(ev.target.value)
              setState((s) => ({
                ...s,
                numTrajectories: n,
                lastAction: '模拟轨迹数切换为 N = ' + n + ' 条（N 越大，经验频率越贴近理论分布 π⁽ᵗ⁾）。',
              }))
            }}
          >
            <option value={10}>N = 10 条（波动明显）</option>
            <option value={30}>N = 30 条（中等抽样）</option>
            <option value={100}>N = 100 条（逼近理论）</option>
          </select>
        </label>

        <label className="xl-toggle-check">
          <input
            type="checkbox"
            checked={compareInit}
            onChange={(ev) => setState((s) => ({ ...s, compareInit: ev.target.checked }))}
          />
          <span>叠加「70% 流失起步」对照线</span>
        </label>

        <span className={'xl-diag-pill' + (steady.absorbingStates.length > 0 || !steady.converged ? ' warn' : ' good')}>
          {diagText}
        </span>
      </div>

      <div className="xl-kpi-strip" aria-live="polite">
        {MARKOV_STATES.map((st, idx) => (
          <div key={st.id} className={'xl-kpi' + (idx === 0 ? ' accent' : '')}>
            <span>{st.short} {st.label}（t = {clampedStep}）</span>
            <strong>{fmtPct(curTheoryPi[idx], 1)}</strong>
            <small>
              经验频率 {fmtPct(curEmpPi[idx], 1)} · 稳态 {steady.converged ? fmtPct(steady.steadyState[idx], 1) : '未收敛'}
            </small>
          </div>
        ))}
        <div className={'xl-kpi' + (!steady.converged ? ' warn' : '')}>
          <span>收敛与抽样稳定性（t = {clampedStep}）</span>
          <strong>L1 抽样差 {curL1Theory.toFixed(3)}</strong>
          <small>
            {curL1Steady === null
              ? '当前链呈周期振荡，不收敛至唯一固定点'
              : '距稳态 π* 的 L1 距离 = ' + curL1Steady.toFixed(3)}
          </small>
        </div>
      </div>

      <div className="xl-stage-grid cols-2">
        <section className="xl-chart-card" aria-label="3 状态有向转移图">
          <div className="xl-chart-head">
            <h4>3 状态有向转移图（节点显示 t = {clampedStep} 理论占比）</h4>
            <span>边粗细与转移概率成正比</span>
          </div>
          <svg viewBox="0 0 390 272" className="xl-svg" role="img" aria-label="三状态马尔可夫链有向转移图">
            <defs>
              <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0 1 L10 5 L0 9 z" className="xl-arrow-fill" />
              </marker>
            </defs>
            {nodes.map((from) =>
              nodes.map((to) => {
                if (from.idx === to.idx) return null
                const prob = P[from.idx][to.idx]
                if (prob < 0.005) return null
                const { d, lx, ly } = directedEdgePath(from, to)
                return (
                  <g key={from.idx + '-' + to.idx}>
                    <path
                      d={d}
                      className="xl-edge-path"
                      style={{ strokeWidth: (1.1 + prob * 4.2).toFixed(1), opacity: (0.35 + prob * 0.65).toFixed(2) }}
                      markerEnd={'url(#' + arrowId + ')'}
                    />
                    <text x={lx} y={ly} textAnchor="middle" className="xl-edge-label">
                      {Math.round(prob * 100)}%
                    </text>
                  </g>
                )
              }),
            )}
            {nodes.map((n) => {
              const selfP = P[n.idx][n.idx]
              const isSampleHere = curSampleStateIdx === n.idx
              const loopY = n.idx === 0 ? n.y - 42 : n.y + 44
              return (
                <g key={n.idx} className={'xl-state-node is-' + n.cls}>
                  {isSampleHere && <circle cx={n.x} cy={n.y} r={39} className="xl-node-halo" />}
                  <circle cx={n.x} cy={n.y} r={33} className="xl-state-circle" />
                  <text x={n.x} y={n.y - 4} textAnchor="middle" className="xl-state-title">{n.short} {n.label}</text>
                  <text x={n.x} y={n.y + 14} textAnchor="middle" className="xl-state-prob">
                    {fmtPct(curTheoryPi[n.idx], 0)}
                  </text>
                  <text x={n.x} y={loopY} textAnchor="middle" className="xl-self-label">
                    自保持 {Math.round(selfP * 100)}%
                  </text>
                </g>
              )
            })}
          </svg>
          <p className="xl-note">
            外圈高亮标示「单次轨迹 #{selectedPathIdx + 1}」在 t = {clampedStep} 时所处的离散状态（{MARKOV_STATES[curSampleStateIdx].short} {MARKOV_STATES[curSampleStateIdx].label}）；节点内百分比为理论分布 π⁽ᵗ⁾。
          </p>
        </section>

        <section className="xl-chart-card" aria-label="25 步分布演化与经验频率对照曲线">
          <div className="xl-chart-head">
            <h4>25 步演化：理论分布 π⁽ᵗ⁾（实线）vs N={numTrajectories} 经验频率（虚线）</h4>
            <span>{steady.converged ? '右端标出稳态 π*' : '未收敛至固定点'}</span>
          </div>
          <svg viewBox={'0 0 ' + cW + ' ' + cH} className="xl-svg" role="img" aria-label="25 步状态占比演化曲线">
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
              <g key={tick}>
                <line x1={cPad.l} y1={cyAt(tick)} x2={cW - cPad.r} y2={cyAt(tick)} className="xl-grid-line" />
                <text x={cPad.l - 8} y={cyAt(tick) + 4} textAnchor="end" className="xl-axis-text">
                  {Math.round(tick * 100)}%
                </text>
              </g>
            ))}
            {[0, 5, 10, 15, 20, 25].map((t) => (
              <text key={t} x={cxAt(t)} y={cH - 12} textAnchor="middle" className="xl-axis-text">t={t}</text>
            ))}
            {steady.converged &&
              [0, 1, 2].map((idx) => (
                <line
                  key={'steady-' + idx}
                  x1={cW - cPad.r - 36}
                  y1={cyAt(steady.steadyState[idx])}
                  x2={cW - cPad.r}
                  y2={cyAt(steady.steadyState[idx])}
                  className={idx === 0 ? 'xl-steady-ref teal' : idx === 1 ? 'xl-steady-ref amber' : 'xl-steady-ref slate'}
                />
              ))}
            <path d={buildHistPath(sim.empiricalHistory, 0)} className="xl-curve-teal dashed soft" />
            <path d={buildHistPath(sim.empiricalHistory, 1)} className="xl-curve-amber dashed soft" />
            <path d={buildHistPath(sim.empiricalHistory, 2)} className="xl-curve-slate dashed soft" />
            {altHistory && (
              <>
                <path d={buildHistPath(altHistory, 0)} className="xl-curve-teal dotted" />
                <path d={buildHistPath(altHistory, 2)} className="xl-curve-slate dotted" />
              </>
            )}
            <path d={buildHistPath(history, 0)} className="xl-curve-teal" />
            <path d={buildHistPath(history, 1)} className="xl-curve-amber" />
            <path d={buildHistPath(history, 2)} className="xl-curve-slate" />
            <line x1={cxAt(clampedStep)} y1={cPad.t} x2={cxAt(clampedStep)} y2={cH - cPad.b} className="xl-cursor-line" />
            <circle cx={cxAt(clampedStep)} cy={cyAt(curTheoryPi[0])} r={4.5} className="xl-node-teal" />
            <circle cx={cxAt(clampedStep)} cy={cyAt(curTheoryPi[1])} r={4.5} className="xl-node-amber" />
            <circle cx={cxAt(clampedStep)} cy={cyAt(curTheoryPi[2])} r={4.5} className="xl-node-slate" />
          </svg>
          <div className="xl-legend-inline">
            <span><i className="xl-swatch is-tp" />S₁ 理论(实) / 经验(虚)</span>
            <span><i className="xl-swatch is-fp" />S₂ 理论 / 经验</span>
            <span><i className="xl-swatch is-slate" />S₃ 理论 / 经验</span>
          </div>
        </section>
      </div>

      <section className="xl-chart-card" aria-label="单次抽样轨迹与四层分布对照">
        <div className="xl-chart-head">
          <h4>单次抽样轨迹 vs 多组经验频率 vs 理论平稳分布（Seed = {seed}）</h4>
          <div className="xl-path-tabs" role="group" aria-label="切换查看单条随机轨迹">
            {[0, 1, 2, 3, 4].map((idx) => (
              <button
                key={idx}
                type="button"
                className="xl-btn-mini"
                aria-pressed={selectedPathIdx === idx}
                onClick={() => setState((s) => ({ ...s, selectedPathIdx: idx }), { recordUndo: false })}
              >
                轨迹 #{idx + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="xl-stage-grid cols-2">
          <div>
            <svg viewBox={'0 0 ' + sW + ' ' + sH} className="xl-svg" role="img" aria-label="单次随机抽样离散状态阶梯轨迹">
              {MARKOV_STATES.map((st, idx) => (
                <g key={st.id}>
                  <line x1={sPad.l} y1={syAt(idx)} x2={sW - sPad.r} y2={syAt(idx)} className="xl-grid-line" />
                  <text x={sPad.l - 8} y={syAt(idx) + 4} textAnchor="end" className="xl-axis-text">{st.short} {st.label}</text>
                </g>
              ))}
              {[0, 5, 10, 15, 20, 25].map((t) => (
                <text key={t} x={sxAt(t)} y={sH - 8} textAnchor="middle" className="xl-axis-text">t={t}</text>
              ))}
              <path d={buildStepPath(activeSamplePath, 25)} className="xl-curve-ghost" />
              <path d={buildStepPath(activeSamplePath, clampedStep)} className="xl-curve-teal" />
              <line x1={sxAt(clampedStep)} y1={sPad.t} x2={sxAt(clampedStep)} y2={sH - sPad.b} className="xl-cursor-line" />
              <circle cx={sxAt(clampedStep)} cy={syAt(curSampleStateIdx)} r={5} className="xl-node-teal" />
            </svg>
            <p className="xl-note">
              单条样本轨迹在离散状态间随机跳跃，不会停在某个“小数比例”上；只有汇总多条轨迹（经验频率）或求期望（理论分布）才会逼近平稳分布 π*。
            </p>
          </div>
          <div className="xl-compare-table-wrap">
            <table className="xl-mini-table">
              <thead>
                <tr>
                  <th>状态</th>
                  <th>轨迹 #{selectedPathIdx + 1} (t={clampedStep})</th>
                  <th>N={numTrajectories} 经验频率</th>
                  <th>理论分布 π⁽ᵗ⁾</th>
                  <th>平稳分布 π*</th>
                </tr>
              </thead>
              <tbody>
                {MARKOV_STATES.map((st, idx) => (
                  <tr key={st.id} className={curSampleStateIdx === idx ? 'is-active-row' : ''}>
                    <td><strong>{st.short} {st.label}</strong></td>
                    <td>{curSampleStateIdx === idx ? '● 当前所在' : '—'}</td>
                    <td>{fmtPct(curEmpPi[idx], 1)}</td>
                    <td>{fmtPct(curTheoryPi[idx], 1)}</td>
                    <td>{steady.converged ? fmtPct(steady.steadyState[idx], 1) : '未收敛'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {shouldShowStaticTable && (
          <div className="xl-static-compare" data-reduced-motion-view="markov-chain">
            <div className="xl-static-head">
              <strong>静态关键步对照视图（t = 0, 1, 5, 10, 25）{reducedMotion ? ' · 已按减弱动态偏好自动启用' : ''}</strong>
            </div>
            <div className="xl-compare-table-wrap">
              <table className="xl-mini-table">
                <thead>
                  <tr>
                    <th>时间步 t</th>
                    <th>理论分布 π⁽ᵗ⁾ (S₁ / S₂ / S₃)</th>
                    <th>N={numTrajectories} 经验频率</th>
                    <th>经验-理论 L1 差</th>
                    <th>距稳态 L1 差</th>
                  </tr>
                </thead>
                <tbody>
                  {milestoneSteps.map((t) => (
                    <tr key={t} className={t === clampedStep ? 'is-active-row' : ''}>
                      <td><strong>t = {t}</strong></td>
                      <td>{history[t].map((v) => fmtPct(v, 1)).join(' / ')}</td>
                      <td>{sim.empiricalHistory[t].map((v) => fmtPct(v, 1)).join(' / ')}</td>
                      <td>{sim.l1GapToTheory[t].toFixed(3)}</td>
                      <td>{sim.l1GapToSteady[t] === null ? '未收敛' : sim.l1GapToSteady[t].toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="xl-matrix-card" aria-label="行随机转移矩阵实时编辑">
        <div className="xl-chart-head">
          <h4>实时编辑行随机转移矩阵 P（拖动任一单元自动保持每行和 = 100%）</h4>
          <span>将 P(S₃→S₃) 推至 100% 即可构造流失吸收态</span>
        </div>
        <div className="xl-matrix-wrap">
          <table className="xl-matrix-table">
            <thead>
              <tr>
                <th scope="col">当前状态  下一步</th>
                {MARKOV_STATES.map((st) => (
                  <th key={st.id} scope="col">{st.short} {st.label}</th>
                ))}
                <th scope="col">行和</th>
              </tr>
            </thead>
            <tbody>
              {MARKOV_STATES.map((rowSt, r) => (
                <tr key={rowSt.id}>
                  <th scope="row">{rowSt.short} {rowSt.label}</th>
                  {MARKOV_STATES.map((colSt, c) => (
                    <td key={colSt.id}>
                      <div className="xl-cell-ctrl">
                        <input
                          type="range"
                          aria-label={'从 ' + rowSt.label + ' 转移到 ' + colSt.label + ' 的概率'}
                          min={0}
                          max={1}
                          step={0.01}
                          value={Number(P[r][c].toFixed(2))}
                          onChange={(ev) => editTransition(r, c, Number(ev.target.value))}
                        />
                        <span>{fmtPct(P[r][c], 0)}</span>
                      </div>
                    </td>
                  ))}
                  <td className="xl-row-sum">{fmtPct(P[r][0] + P[r][1] + P[r][2], 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <LabSnapshotPanel
        snapshots={snapshots}
        currentParamKey={paramKey}
        currentParamSummary={paramSummary}
        currentMetrics={currentMetrics}
        compareId={compareSnapshotId}
        canUndo={canUndo}
        onUndo={undo}
        onReset={reset}
        onCapture={captureSnapshot}
        onRestore={(snap) => {
          setPlaying(false)
          setState((s) => ({
            ...s,
            presetId: 'custom',
            initId: snap.params.initId,
            numTrajectories: snap.params.numTrajectories,
            seed: snap.params.seed,
            matrix: snap.params.matrix.map((r) => [...r]),
            currentStep: snap.params.currentStep ?? 25,
            lastAction: '已恢复「' + snap.label + '」的转移矩阵与随机种子。',
          }))
        }}
        onReverify={(snapId) => {
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).map((item) =>
                item.id === snapId
                  ? {
                      ...item,
                      paramKey,
                      paramSummary,
                      params: { initId, numTrajectories, seed, matrix: P.map((r) => [...r]), currentStep: clampedStep },
                      metrics: currentMetrics,
                    }
                  : item,
              ),
              lastAction: '已按当前转移矩阵与种子重新核对该观察记录。',
            }),
            { recordUndo: false },
          )
        }}
        onToggleCompare={(snapId) =>
          setState((s) => ({ ...s, compareSnapshotId: s.compareSnapshotId === snapId ? null : snapId }), { recordUndo: false })
        }
        onDelete={(snapId) =>
          setState(
            (s) => ({
              ...s,
              snapshots: (s.snapshots || []).filter((item) => item.id !== snapId),
              compareSnapshotId: s.compareSnapshotId === snapId ? null : s.compareSnapshotId,
            }),
            { recordUndo: false },
          )
        }
      />

      {onUseConclusion && (
        <div className="xl-actions-bar">
          <button
            type="button"
            onClick={(ev) =>
              onUseConclusion(
                '马尔可夫转移矩阵在 t=' + clampedStep + ' 时理论分布为 (' + curTheoryPi.map((v) => fmtPct(v, 1)).join(', ') + ')，N=' + numTrajectories + ' 条轨迹(Seed=' + seed + ')经验频率为 (' + curEmpPi.map((v) => fmtPct(v, 1)).join(', ') + ')，结构诊断：' + diagText + '。',
                ev.currentTarget,
              )
            }
          >
            将本次马尔可夫演化观察写入选择依据
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
 * 实验室注册表与统一外壳
 * ========================================================================= */

export const EXTRA_UNIVERSITY_LABS = [
  {
    id: 'bayesian',
    cardId: 'bayesian',
    title: '贝叶斯序贯更新与假阳性陷阱',
    badge: '反直觉推演',
    depth: 'deep',
    approach: '序贯对照',
    summary: '1000 人自然频数分解 + 逐批证据逐步播放回看 + 先验与样本量权衡对照，破解低基准率假阳性与强错误先验陷阱。',
    component: BayesianLab,
  },
  {
    id: 'ridge',
    cardId: 'ridge',
    title: '正则化路径：L1 稀疏截断 vs L2 连续收缩',
    badge: '几何与路径',
    depth: 'deep',
    approach: '双法对照',
    summary: '同步观察共线性与噪声条件对照、2D 约束几何、系数收缩路径、偏差-方差权衡与 OLS 病态爆炸反例。',
    component: RegularizationLab,
  },
  {
    id: 'markov-chain',
    cardId: 'markov-chain',
    title: '马尔可夫链转移矩阵与稳态演化',
    badge: '过程演化',
    depth: 'deep',
    approach: '矩阵仿真',
    summary: '逐步播放/暂停/回看 25 步演化，带种子复现多组随机轨迹，清晰区分单次抽样轨迹、经验频率、理论分布与稳态收敛。',
    component: MarkovChainLab,
  },
]

export const EXTRA_LAB_BY_ID = new Map(EXTRA_UNIVERSITY_LABS.map((lab) => [lab.cardId, lab]))

export function ExtraUniversityLabView({ cardId, onReturnToCard, onUseConclusion }) {
  const meta = EXTRA_LAB_BY_ID.get(cardId)
  if (!meta) return null
  const LabComponent = meta.component
  return (
    <section className="xl-shell" aria-label={meta.title}>
      <header className="xl-shell-head">
        <div className="xl-shell-meta">
          <span className="xl-shell-badge">{meta.badge}</span>
          <p>{meta.summary}</p>
        </div>
        {onReturnToCard && (
          <div className="xl-shell-return-group">
            <button type="button" className="xl-return-card-btn" onClick={() => onReturnToCard('#rich-formula')}>
              ← 返回知识卡片查看公式
            </button>
            <button type="button" className="xl-return-anchor-btn" onClick={() => onReturnToCard('#rich-boundaries')}>
              查阅选型边界
            </button>
          </div>
        )}
      </header>
      <LabComponent onUseConclusion={onUseConclusion} />
    </section>
  )
}
