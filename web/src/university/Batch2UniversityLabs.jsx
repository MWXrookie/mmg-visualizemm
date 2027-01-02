import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  KMEANS_DATASETS,
  runKMeansTrace,
  runKMeansMultiTrial,
  DP_PRESETS,
  compareDPvsGreedy,
  SP_NODES,
  SP_PRESETS,
  compareShortestPath,
  roundTo,
} from './batch2LabsMath.js'
import './batch2-labs.css'

/* ============================================================================
 * 0. 独立会话状态管理（实验途中跳回知识卡再返回时保持进度）
 * ========================================================================== */

const batch2SessionStore = new Map()

export function getBatch2LabSessionState(labId, fallback) {
  return batch2SessionStore.has(labId) ? batch2SessionStore.get(labId) : fallback
}

export function setBatch2LabSessionState(labId, nextState) {
  batch2SessionStore.set(labId, nextState)
}

export function resetBatch2LabSessionState(labId) {
  batch2SessionStore.delete(labId)
}

function useBatch2PersistedState(labId, initialFactory) {
  const [state, setState] = useState(() => {
    const cached = getBatch2LabSessionState(labId, null)
    return cached ? { ...initialFactory(), ...cached } : initialFactory()
  })

  const update = (patch) => {
    setState((prev) => {
      const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }
      setBatch2LabSessionState(labId, next)
      return next
    })
  }

  const reset = () => {
    const fresh = initialFactory()
    resetBatch2LabSessionState(labId)
    setState(fresh)
  }

  return [state, update, reset]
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
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return [reduced, setReduced]
}

const CLUSTER_COLORS = [
  'var(--b2l-accent)',
  'var(--b2l-amber)',
  'var(--b2l-blue)',
  'var(--b2l-purple)',
  'var(--b2l-rose)',
]

/* ============================================================================
 * 1. K-Means 聚类实验室（kmeans）
 * ========================================================================== */

export function KMeansLab({ onUseConclusion }) {
  const [state, update, reset] = useBatch2PersistedState('kmeans', () => ({
    datasetId: 'unscaled',
    k: 3,
    initMethod: 'kmeans++',
    seed: 42,
    standardize: false,
    customCentroids: null,
    stepIdx: 0,
    historyRuns: [],
    upstreamNotice: '',
  }))
  const [playing, setPlaying] = useState(false)
  const [reducedMotion, setReducedMotion] = usePrefersReducedMotion()
  const svgRef = useRef(null)

  const dataset = KMEANS_DATASETS[state.datasetId] || KMEANS_DATASETS.compact
  const points = dataset.points

  const trace = useMemo(
    () =>
      runKMeansTrace({
        points,
        k: state.k,
        initMethod: state.initMethod,
        seed: state.seed,
        customCentroids: state.customCentroids,
        standardize: state.standardize,
      }),
    [points, state.k, state.initMethod, state.seed, state.customCentroids, state.standardize],
  )

  const multiTrial = useMemo(
    () =>
      runKMeansMultiTrial({
        points,
        k: state.k,
        initMethod: state.initMethod === 'trap' ? 'random' : state.initMethod,
        baseSeed: state.seed,
        trials: 8,
        standardize: state.standardize,
      }),
    [points, state.k, state.initMethod, state.seed, state.standardize],
  )

  const maxStep = Math.max(0, trace.steps.length - 1)
  const safeStepIdx = Math.min(state.stepIdx, maxStep)
  const currentStep = trace.steps[safeStepIdx] || trace.steps[0]

  useEffect(() => {
    if (!playing) return undefined
    if (safeStepIdx >= maxStep) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      update((prev) => ({ ...prev, stepIdx: Math.min(prev.stepIdx + 1, maxStep) }))
    }, reducedMotion ? 1050 : 750)
    return () => clearTimeout(timer)
  }, [playing, safeStepIdx, maxStep, reducedMotion])

  const commitUpstreamChange = (patch, reason) => {
    setPlaying(false)
    const snapshot = {
      id: Date.now(),
      label: `${dataset.label} · K=${state.k} · ${state.standardize ? '标准化' : '原始量纲'} · ${state.initMethod}`,
      sse: trace.finalSSE,
      iterations: trace.iterations,
    }
    update((prev) => ({
      ...prev,
      ...patch,
      stepIdx: 0,
      historyRuns: [snapshot, ...prev.historyRuns].slice(0, 4),
      upstreamNotice: `上游已调整（${reason}）：当前轨迹已从第 0 步重新计算，上一次结果（SSE = ${trace.finalSSE}）已保留在下方历史对照表。`,
    }))
  }

  // 坐标映射（原始特征空间显示，便于直接理解量纲）
  const W = 440
  const H = 280
  const pad = { l: 48, r: 18, t: 18, b: 36 }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const toSvgX = (x) => pad.l + ((x - minX) / spanX) * (W - pad.l - pad.r)
  const toSvgY = (y) => H - pad.b - ((y - minY) / spanY) * (H - pad.t - pad.b)
  const fromSvgX = (sx) => minX + ((sx - pad.l) / (W - pad.l - pad.r)) * spanX
  const fromSvgY = (sy) => minY + ((H - pad.b - sy) / (H - pad.t - pad.b)) * spanY

  const handleCanvasClick = (ev) => {
    if (!svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const sx = ((ev.clientX - rect.left) / rect.width) * W
    const sy = ((ev.clientY - rect.top) / rect.height) * H
    const rx = roundTo(Math.max(minX, Math.min(maxX, fromSvgX(sx))), 2)
    const ry = roundTo(Math.max(minY, Math.min(maxY, fromSvgY(sy))), 2)
    const base = state.customCentroids ? [...state.customCentroids] : trace.steps[0].rawCentroids.map((c) => ({ ...c }))
    // 替换距离点击点最近的初始质心，实现就地点选微调
    let nearest = 0
    let bestD = Infinity
    for (let i = 0; i < base.length; i++) {
      const dx = (base[i].x - rx) / spanX
      const dy = (base[i].y - ry) / spanY
      const d = dx * dx + dy * dy
      if (d < bestD) {
        bestD = d
        nearest = i
      }
    }
    base[nearest] = { x: rx, y: ry }
    commitUpstreamChange({ customCentroids: base }, `画布就地调整初始质心 C${nearest + 1}`)
  }

  const conclusionText = `K-Means 实验（${dataset.label}，K=${state.k}，${state.standardize ? 'Z-Score 标准化' : '原始量纲'}，${state.initMethod}）：经 ${trace.iterations} 轮收敛，单次 SSE=${trace.finalSSE}；8 组随机种子并行测试最优 SSE=${multiTrial.bestSSE}，稳定率 ${Math.round(multiTrial.stabilityRatio * 100)}%。`

  return (
    <div className="b2l-root" data-batch2-lab="kmeans" data-reduced-motion={reducedMotion ? 'true' : 'false'}>
      <div className="b2l-toolbar">
        <div className="b2l-btn-group" role="group" aria-label="选择聚类场景预设">
          {Object.values(KMEANS_DATASETS).map((ds) => (
            <button
              key={ds.id}
              type="button"
              className="b2l-btn"
              aria-pressed={state.datasetId === ds.id}
              onClick={() =>
                commitUpstreamChange(
                  {
                    datasetId: ds.id,
                    k: ds.defaultK,
                    standardize: ds.defaultStandardize,
                    customCentroids: null,
                  },
                  `切换场景为「${ds.label}」`,
                )
              }
            >
              {ds.label}
            </button>
          ))}
        </div>
        <div className="b2l-btn-group">
          <button
            type="button"
            className="b2l-btn"
            aria-pressed={reducedMotion}
            onClick={() => setReducedMotion((v) => !v)}
          >
            {reducedMotion ? '静态对照模式：开' : '动态过渡模式：开'}
          </button>
          <button type="button" className="b2l-btn" onClick={() => { setPlaying(false); reset() }}>
            重置实验
          </button>
        </div>
      </div>

      <p className="b2l-guide-strip" data-lab-guide="kmeans">
        <strong>先看</strong>散点分布与初始质心位置 → <strong>试着</strong>逐步播放分配/更新、点击画布微调质心或切换 Z-Score 标准化 → <strong>观察：</strong>
        {dataset.description}
      </p>

      {state.upstreamNotice && (
        <div className="b2l-alert is-warn" role="status">
          {state.upstreamNotice}
        </div>
      )}

      {state.datasetId === 'unscaled' && !state.standardize && (
        <div className="b2l-alert is-err" role="alert">
          量纲失衡诊断：纵轴（年度学习支出，跨度约 10000 元）是横轴（购书册数，跨度约 13 册）的近 800 倍，欧氏距离几乎被纵轴垄断。请在右侧勾选「Z-Score 特征标准化」直接对照。
        </div>
      )}

      <div className="b2l-kpi-strip" aria-live="polite">
        <div className="b2l-kpi is-accent">
          <span>当前步骤 / 阶段</span>
          <strong>
            第 {currentStep.iter} 轮 · {currentStep.phase === 'init' ? '初始化' : currentStep.phase === 'assign' ? '分配步' : '更新质心'}
          </strong>
          <small>共 {trace.steps.length} 步（{trace.converged ? '已收敛' : '达上限'}）</small>
        </div>
        <div className="b2l-kpi">
          <span>当前簇内平方和 SSE</span>
          <strong>{currentStep.sse == null ? '待首轮分配' : currentStep.sse}</strong>
          <small>最终 SSE = {trace.finalSSE}</small>
        </div>
        <div className="b2l-kpi">
          <span>8 组并行最优 / 最差 SSE</span>
          <strong>
            {multiTrial.bestSSE} / {multiTrial.worstSSE}
          </strong>
          <small>中位数 {multiTrial.medianSSE} · 标准差 {multiTrial.stdSSE}</small>
        </div>
        <div className={`b2l-kpi ${multiTrial.stabilityRatio < 0.7 ? 'is-warn' : ''}`}>
          <span>多组运行稳定性</span>
          <strong>{Math.round(multiTrial.stabilityRatio * 100)}%</strong>
          <small>{multiTrial.nearBestCount} / {multiTrial.runs.length} 组达到最优 2% 内</small>
        </div>
      </div>

      <div className="b2l-stage-grid">
        <section className="b2l-card" aria-label="K-Means 迭代画布">
          <div className="b2l-card-head">
            <h4>迭代散点与质心轨迹（点击画布可就地微调最近初始质心）</h4>
            <span>{state.standardize ? '距离在 Z-Score 空间计算，展示在原始坐标' : '距离在原始坐标直接计算'}</span>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="b2l-svg is-clickable"
            role="img"
            aria-label="K-Means 聚类散点与质心移动轨迹图"
            onClick={handleCanvasClick}
          >
            {/* 坐标轴线 */}
            <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke="currentColor" strokeOpacity="0.28" />
            <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke="currentColor" strokeOpacity="0.28" />
            <text x={(pad.l + W - pad.r) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.72">
              {dataset.xLabel}
            </text>
            <text x={14} y={H / 2} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.72" transform={`rotate(-90 14 ${H / 2})`}>
              {dataset.yLabel}
            </text>

            {/* 质心位移向量（更新步显示旧质心→新质心） */}
            {currentStep.prevRawCentroids &&
              currentStep.rawCentroids.map((c, idx) => {
                const prev = currentStep.prevRawCentroids[idx]
                return (
                  <g key={'shift-' + idx}>
                    <line
                      x1={toSvgX(prev.x)}
                      y1={toSvgY(prev.y)}
                      x2={toSvgX(c.x)}
                      y2={toSvgY(c.y)}
                      stroke={CLUSTER_COLORS[idx % CLUSTER_COLORS.length]}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx={toSvgX(prev.x)}
                      cy={toSvgY(prev.y)}
                      r="4"
                      fill="none"
                      stroke={CLUSTER_COLORS[idx % CLUSTER_COLORS.length]}
                      strokeWidth="1.5"
                      opacity="0.6"
                    />
                  </g>
                )
              })}

            {/* 数据点 */}
            {points.map((p, idx) => {
              const cluster = currentStep.assignments[idx]
              const changed = currentStep.changedIndices.includes(idx)
              const fill = cluster >= 0 ? CLUSTER_COLORS[cluster % CLUSTER_COLORS.length] : 'var(--b2l-muted)'
              return (
                <circle
                  key={p.id}
                  cx={toSvgX(p.x)}
                  cy={toSvgY(p.y)}
                  r={changed ? 6 : 4.5}
                  fill={fill}
                  fillOpacity="0.88"
                  stroke={changed ? 'var(--b2l-ink)' : 'var(--b2l-surface)'}
                  strokeWidth={changed ? 2 : 1.2}
                  className="b2l-animated-node"
                />
              )
            })}

            {/* 当前质心 */}
            {currentStep.rawCentroids.map((c, idx) => {
              const cx = toSvgX(c.x)
              const cy = toSvgY(c.y)
              const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length]
              return (
                <g key={'centroid-' + idx}>
                  <rect
                    x={cx - 7}
                    y={cy - 7}
                    width="14"
                    height="14"
                    rx="3"
                    fill={color}
                    stroke="var(--b2l-surface)"
                    strokeWidth="2"
                  />
                  <text x={cx} y={cy - 11} textAnchor="middle" fontSize="11" fontWeight="700" fill={color}>
                    C{idx + 1}
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="b2l-playback">
            <button
              type="button"
              className="b2l-btn"
              disabled={safeStepIdx <= 0}
              onClick={() => { setPlaying(false); update({ stepIdx: Math.max(0, safeStepIdx - 1) }) }}
            >
              上一步
            </button>
            <button
              type="button"
              className="b2l-btn is-primary"
              onClick={() => {
                if (safeStepIdx >= maxStep) update({ stepIdx: 0 })
                setPlaying((p) => !p)
              }}
            >
              {playing ? '暂停' : safeStepIdx >= maxStep ? '重播' : '自动播放'}
            </button>
            <button
              type="button"
              className="b2l-btn"
              disabled={safeStepIdx >= maxStep}
              onClick={() => { setPlaying(false); update({ stepIdx: Math.min(maxStep, safeStepIdx + 1) }) }}
            >
              下一步
            </button>
            <input
              type="range"
              aria-label="回看 K-Means 迭代步骤"
              min={0}
              max={maxStep}
              value={safeStepIdx}
              onChange={(ev) => { setPlaying(false); update({ stepIdx: Number(ev.target.value) }) }}
            />
            <span>{safeStepIdx} / {maxStep}</span>
          </div>
          <p className="b2l-step-note">{currentStep.note}</p>
        </section>

        <section className="b2l-card" aria-label="就地参数调节区">
          <div className="b2l-card-head">
            <h4>就地调节参数（立即重算并保留历史对照）</h4>
          </div>
          <div className="b2l-controls-stack">
            <label className="b2l-field">
              <span className="b2l-field-row">
                <span>簇数 K</span>
                <strong>K = {state.k}</strong>
              </span>
              <input
                type="range"
                min={2}
                max={5}
                step={1}
                value={state.k}
                onChange={(ev) =>
                  commitUpstreamChange({ k: Number(ev.target.value), customCentroids: null }, `修改簇数 K = ${ev.target.value}`)
                }
              />
            </label>

            <label className="b2l-field">
              <span>初始化策略</span>
              <select
                value={state.initMethod}
                onChange={(ev) =>
                  commitUpstreamChange({ initMethod: ev.target.value, customCentroids: null }, `切换初始化为 ${ev.target.value}`)
                }
              >
                <option value="kmeans++">K-Means++（按距离平方拉开质心）</option>
                <option value="random">随机取点初始化（对种子敏感）</option>
                <option value="trap">局部挤堆反例（全部落在左侧区域）</option>
              </select>
            </label>

            <label className="b2l-field">
              <span className="b2l-field-row">
                <span>可复现随机种子</span>
                <strong>Seed #{state.seed}</strong>
              </span>
              <input
                type="number"
                min={1}
                max={999}
                value={state.seed}
                onChange={(ev) =>
                  commitUpstreamChange({ seed: Number(ev.target.value) || 1, customCentroids: null }, `更换随机种子 #${ev.target.value}`)
                }
              />
            </label>

            <label className="b2l-field-row">
              <span>Z-Score 特征标准化（消除量纲差）</span>
              <input
                type="checkbox"
                checked={state.standardize}
                onChange={(ev) =>
                  commitUpstreamChange(
                    { standardize: ev.target.checked, customCentroids: null },
                    ev.target.checked ? '开启 Z-Score 标准化' : '关闭标准化（原始量纲）',
                  )
                }
              />
            </label>

            {state.customCentroids && (
              <button
                type="button"
                className="b2l-btn"
                onClick={() => commitUpstreamChange({ customCentroids: null }, '恢复策略自动初始化质心')}
              >
                清除画布手动质心
              </button>
            )}
          </div>

          <div className="b2l-card-head">
            <h4>同条件 8 组随机种子 SSE 分布</h4>
            <span>评估算法对初值的稳定性</span>
          </div>
          <div className="b2l-table-wrap">
            <table className="b2l-table">
              <thead>
                <tr>
                  <th>试验</th>
                  <th>种子</th>
                  <th>最终 SSE</th>
                  <th>轮数</th>
                  <th>各簇点数</th>
                </tr>
              </thead>
              <tbody>
                {multiTrial.runs.map((r) => (
                  <tr key={r.seed}>
                    <td>#{r.trial}</td>
                    <td>{r.seed}</td>
                    <td>{r.finalSSE}{r.finalSSE === multiTrial.bestSSE ? ' ★' : ''}</td>
                    <td>{r.iterations}</td>
                    <td>{r.clusterCounts.join(' / ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {state.historyRuns.length > 0 && (
            <>
              <div className="b2l-card-head">
                <h4>历史参数运行对照</h4>
                <span>最近 {state.historyRuns.length} 次</span>
              </div>
              <div className="b2l-table-wrap">
                <table className="b2l-table">
                  <thead>
                    <tr>
                      <th>配置</th>
                      <th>最终 SSE</th>
                      <th>轮数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.historyRuns.map((h) => (
                      <tr key={h.id}>
                        <td>{h.label}</td>
                        <td>{h.sse}</td>
                        <td>{h.iterations}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="b2l-footer-bar">
        <div className="b2l-legend">
          <span><i className="b2l-swatch" style={{ background: CLUSTER_COLORS[0] }} />簇 1</span>
          <span><i className="b2l-swatch" style={{ background: CLUSTER_COLORS[1] }} />簇 2</span>
          <span><i className="b2l-swatch" style={{ background: CLUSTER_COLORS[2] }} />簇 3</span>
          <span>虚线：质心位移；粗黑边：本步变簇样本</span>
        </div>
        {onUseConclusion && (
          <button type="button" className="b2l-btn is-primary" onClick={(ev) => onUseConclusion(conclusionText, ev.currentTarget)}>
            将本次聚类对照结论引用到工作台
          </button>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
 * 2. 动态规划实验室（dynamic-programming）
 * ========================================================================== */

export function DynamicProgrammingLab({ onUseConclusion }) {
  const [state, update, reset] = useBatch2PersistedState('dynamic-programming', () => ({
    presetId: 'greedyTrap',
    capacity: DP_PRESETS.greedyTrap.capacity,
    items: DP_PRESETS.greedyTrap.items.map((it) => ({ ...it })),
    greedyStrategy: 'ratio',
    stepIdx: 0,
    showBacktrack: true,
    prevDpTable: null,
    upstreamNotice: '',
  }))
  const [playing, setPlaying] = useState(false)
  const [reducedMotion, setReducedMotion] = usePrefersReducedMotion()

  const comparison = useMemo(
    () => compareDPvsGreedy(state.items, state.capacity, state.greedyStrategy, state.prevDpTable),
    [state.items, state.capacity, state.greedyStrategy, state.prevDpTable],
  )

  const { dpResult, greedyResult, gap, isGreedySuboptimal, changedCells } = comparison
  const maxStep = Math.max(0, dpResult.steps.length - 1)
  const safeStepIdx = Math.min(state.stepIdx, maxStep)
  const currentStep = dpResult.steps[safeStepIdx] || null

  const changedSet = useMemo(() => new Set(changedCells), [changedCells])
  const backtrackSet = useMemo(
    () => new Set(dpResult.backtrack.map((b) => `${b.i}-${b.w}`)),
    [dpResult.backtrack],
  )

  useEffect(() => {
    if (!playing) return undefined
    if (safeStepIdx >= maxStep) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      update((prev) => ({ ...prev, stepIdx: Math.min(prev.stepIdx + 1, maxStep) }))
    }, reducedMotion ? 850 : 480)
    return () => clearTimeout(timer)
  }, [playing, safeStepIdx, maxStep, reducedMotion])

  const commitUpstream = (patch, reason) => {
    setPlaying(false)
    update((prev) => ({
      ...prev,
      ...patch,
      prevDpTable: dpResult.dp.map((row) => [...row]),
      stepIdx: 0,
      upstreamNotice: `上游输入已修改（${reason}）：受影响的状态转移格已用红底标出，旧回溯路径已失效并同步重算。`,
    }))
  }

  const updateItemField = (idx, field, rawVal) => {
    const val = Math.max(field === 'weight' ? 1 : 0, Math.min(20, Math.floor(Number(rawVal) || 0)))
    const nextItems = state.items.map((it, i) => (i === idx ? { ...it, [field]: val } : it))
    commitUpstream({ items: nextItems }, `修改项目 ${state.items[idx].id} 的${field === 'weight' ? '成本' : '收益'}为 ${val}`)
  }

  const conclusionText = `动态规划对照实验（容量 W=${dpResult.capacity}）：DP 已证明全局最优解收益 = ${dpResult.totalValue}（选中 ${dpResult.selectedItems.map((i) => i.id).join('+') || '无'}，总成本 ${dpResult.totalWeight}）；按${state.greedyStrategy === 'ratio' ? '性价比' : '单件收益'}贪心可行解收益 = ${greedyResult.totalValue}（选中 ${greedyResult.selectedItems.map((i) => i.id).join('+') || '无'}），差值 = ${gap}。`;

  const activeDpPreset = DP_PRESETS[state.presetId] || DP_PRESETS.greedyTrap

  return (
    <div className="b2l-root" data-batch2-lab="dynamic-programming" data-reduced-motion={reducedMotion ? 'true' : 'false'}>
      <div className="b2l-toolbar">
        <div className="b2l-btn-group" role="group" aria-label="选择动态规划场景预设">
          {Object.values(DP_PRESETS).map((p) => (
            <button
              key={p.id}
              type="button"
              className="b2l-btn"
              aria-pressed={state.presetId === p.id}
              onClick={() =>
                commitUpstream(
                  {
                    presetId: p.id,
                    capacity: p.capacity,
                    items: p.items.map((it) => ({ ...it })),
                  },
                  `切换预设为「${p.label}」`,
                )
              }
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="b2l-btn-group">
          <button
            type="button"
            className="b2l-btn"
            aria-pressed={reducedMotion}
            onClick={() => setReducedMotion((v) => !v)}
          >
            {reducedMotion ? '静态对照模式：开' : '动态过渡模式：开'}
          </button>
          <button type="button" className="b2l-btn" onClick={() => { setPlaying(false); reset() }}>
            重置实验
          </button>
        </div>
      </div>

      <p className="b2l-guide-strip" data-lab-guide="dynamic-programming">
        <strong>先看</strong> DP 最优解与贪心可行解的收益差 → <strong>试着</strong>逐步填表或修改容量 W 与项目参数 → <strong>观察：</strong>
        {activeDpPreset.description}
      </p>

      {state.upstreamNotice && (
        <div className="b2l-alert is-warn" role="status">
          {state.upstreamNotice}（共 {changedCells.length} 个状态格数值变化）
        </div>
      )}

      {dpResult.warnings.map((w, idx) => (
        <div key={idx} className="b2l-alert is-err" role="alert">
          边界诊断：{w}
        </div>
      ))}

      <div className="b2l-kpi-strip" aria-live="polite">
        <div className="b2l-kpi is-accent">
          <span>DP 已证明全局最优解</span>
          <strong>总收益 {dpResult.totalValue}</strong>
          <small>
            入选：{dpResult.selectedItems.map((it) => it.id).join(' + ') || '空集'}（成本 {dpResult.totalWeight} / {dpResult.capacity}）
          </small>
        </div>
        <div className={`b2l-kpi ${isGreedySuboptimal ? 'is-warn' : ''}`}>
          <span>贪心可行解（{state.greedyStrategy === 'ratio' ? '性价比优先' : '单件收益优先'}）</span>
          <strong>总收益 {greedyResult.totalValue}</strong>
          <small>
            入选：{greedyResult.selectedItems.map((it) => it.id).join(' + ') || '空集'}（成本 {greedyResult.totalWeight} / {dpResult.capacity}）
          </small>
        </div>
        <div className={`b2l-kpi ${isGreedySuboptimal ? 'is-err' : ''}`}>
          <span>贪心短视损失（DP − 贪心）</span>
          <strong>{isGreedySuboptimal ? `+${gap}（贪心次优）` : '0（本例恰好一致）'}</strong>
          <small>贪心不能保证 0-1 离散约束全局最优</small>
        </div>
      </div>

      <div className="b2l-stage-grid">
        <section className="b2l-card" aria-label="DP 状态转移表">
          <div className="b2l-card-head">
            <h4>状态转移表 dp[i][w]（前 i 个项目在容量 w 下的最大收益）</h4>
            <span>绿框：最优回溯路径 · 红底：上游变动受影响格</span>
          </div>

          <div className="b2l-table-wrap">
            <table className="b2l-table">
              <thead>
                <tr>
                  <th>阶段 i \ 容量 w</th>
                  {Array.from({ length: dpResult.capacity + 1 }, (_, w) => (
                    <th key={w}>w={w}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dpResult.dp.map((row, i) => (
                  <tr key={i}>
                    <th>
                      {i === 0
                        ? '0（初始）'
                        : `${i}: ${dpResult.items[i - 1].id} (c=${dpResult.items[i - 1].weight}, v=${dpResult.items[i - 1].value})`}
                    </th>
                    {row.map((val, w) => {
                      const key = `${i}-${w}`
                      const isCurr = currentStep && currentStep.i === i && currentStep.w === w
                      const isDepSkip = currentStep && currentStep.deps.some((d) => d.kind === 'skip' && d.i === i && d.w === w)
                      const isDepTake = currentStep && currentStep.deps.some((d) => d.kind === 'take' && d.i === i && d.w === w)
                      const isBT = state.showBacktrack && backtrackSet.has(key)
                      const isChg = changedSet.has(key)
                      const cls = [
                        isCurr ? 'is-current' : '',
                        isDepSkip ? 'is-dep-skip' : '',
                        isDepTake ? 'is-dep-take' : '',
                        isBT ? 'is-backtrack' : '',
                        isChg && !isCurr ? 'is-changed' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')
                      const mark = i > 0 ? (dpResult.choice[i][w] === 'take' ? '↑选' : '·') : ''
                      return (
                        <td key={w} className={cls}>
                          {val}
                          {mark ? <small style={{ marginLeft: 3, color: 'var(--b2l-dp-mark, var(--b2l-muted))' }}>{mark}</small> : null}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {dpResult.steps.length > 0 && (
            <>
              <div className="b2l-playback">
                <button
                  type="button"
                  className="b2l-btn"
                  disabled={safeStepIdx <= 0}
                  onClick={() => { setPlaying(false); update({ stepIdx: Math.max(0, safeStepIdx - 1) }) }}
                >
                  上一格
                </button>
                <button
                  type="button"
                  className="b2l-btn is-primary"
                  onClick={() => {
                    if (safeStepIdx >= maxStep) update({ stepIdx: 0 })
                    setPlaying((p) => !p)
                  }}
                >
                  {playing ? '暂停' : safeStepIdx >= maxStep ? '重播填表' : '逐步填表'}
                </button>
                <button
                  type="button"
                  className="b2l-btn"
                  disabled={safeStepIdx >= maxStep}
                  onClick={() => { setPlaying(false); update({ stepIdx: Math.min(maxStep, safeStepIdx + 1) }) }}
                >
                  下一格
                </button>
                <input
                  type="range"
                  aria-label="回看 DP 状态填表步骤"
                  min={0}
                  max={maxStep}
                  value={safeStepIdx}
                  onChange={(ev) => { setPlaying(false); update({ stepIdx: Number(ev.target.value) }) }}
                />
                <span>{safeStepIdx + 1} / {dpResult.steps.length}</span>
              </div>
              <p className="b2l-step-note">{currentStep?.explanation}</p>
            </>
          )}
        </section>

        <section className="b2l-card" aria-label="就地调整容量与物品参数">
          <div className="b2l-card-head">
            <h4>就地修改约束与对照策略</h4>
          </div>

          <div className="b2l-controls-stack">
            <label className="b2l-field">
              <span className="b2l-field-row">
                <span>总预算容量 W</span>
                <strong>W = {state.capacity}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={state.capacity}
                onChange={(ev) => commitUpstream({ capacity: Number(ev.target.value) }, `调整容量 W = ${ev.target.value}`)}
              />
            </label>

            <label className="b2l-field">
              <span>贪心对照准则</span>
              <select
                value={state.greedyStrategy}
                onChange={(ev) => update({ greedyStrategy: ev.target.value })}
              >
                <option value="ratio">按单位成本性价比（v / w）从高到低</option>
                <option value="value">按单件收益（v）从高到低</option>
              </select>
            </label>

            <label className="b2l-field-row">
              <span>在状态表中高亮最优回溯路径</span>
              <input
                type="checkbox"
                checked={state.showBacktrack}
                onChange={(ev) => update({ showBacktrack: ev.target.checked })}
              />
            </label>

            {state.items.map((it, idx) => (
              <div key={it.id} className="b2l-item-row">
                <span>
                  <strong>{it.id}</strong> 性价比 {roundTo(it.value / it.weight, 2)}
                </span>
                <label>
                  成本{' '}
                  <input
                    type="number"
                    aria-label={`项目 ${it.id} 成本`}
                    min={1}
                    max={15}
                    value={it.weight}
                    onChange={(ev) => updateItemField(idx, 'weight', ev.target.value)}
                  />
                </label>
                <label>
                  收益{' '}
                  <input
                    type="number"
                    aria-label={`项目 ${it.id} 收益`}
                    min={0}
                    max={30}
                    value={it.value}
                    onChange={(ev) => updateItemField(idx, 'value', ev.target.value)}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="b2l-card-head">
            <h4>贪心决策过程（对照短视原因）</h4>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55 }}>
            {greedyResult.trace.map((t) => (
              <li key={t.itemId}>
                <strong>{t.itemId}</strong>（{t.accepted ? '选入' : '跳过'}）：{t.reason}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="b2l-footer-bar">
        <div className="b2l-legend">
          <span>蓝底：不选前驱 dp[i−1][w]</span>
          <span>琥珀底：选入前驱 dp[i−1][w−wᵢ]</span>
          <span>绿框：最优回溯路径</span>
        </div>
        {onUseConclusion && (
          <button type="button" className="b2l-btn is-primary" onClick={(ev) => onUseConclusion(conclusionText, ev.currentTarget)}>
            将本次 DP 对照结论引用到工作台
          </button>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
 * 3. 最短路 Dijkstra 与负权反例实验室（shortest-path）
 * ========================================================================== */

export function ShortestPathLab({ onUseConclusion }) {
  const arrowId = useId()
  const [state, update, reset] = useBatch2PersistedState('shortest-path', () => ({
    presetId: 'negativeTrap',
    source: SP_PRESETS.negativeTrap.source,
    target: SP_PRESETS.negativeTrap.target,
    edges: SP_PRESETS.negativeTrap.edges.map((e) => ({ ...e })),
    stepIdx: 0,
    upstreamNotice: '',
  }))
  const [playing, setPlaying] = useState(false)
  const [reducedMotion, setReducedMotion] = usePrefersReducedMotion()

  const result = useMemo(
    () => compareShortestPath(SP_NODES, state.edges, state.source, state.target),
    [state.edges, state.source, state.target],
  )
  const { dijkstra, bellmanFord, status, dijkstraFailed, failureReason } = result
  const maxStep = Math.max(0, dijkstra.steps.length - 1)
  const safeStepIdx = Math.min(state.stepIdx, maxStep)
  const currentStep = dijkstra.steps[safeStepIdx] || dijkstra.steps[0]

  useEffect(() => {
    if (!playing) return undefined
    if (safeStepIdx >= maxStep) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      update((prev) => ({ ...prev, stepIdx: Math.min(prev.stepIdx + 1, maxStep) }))
    }, reducedMotion ? 1050 : 720)
    return () => clearTimeout(timer)
  }, [playing, safeStepIdx, maxStep, reducedMotion])

  const commitUpstream = (patch, reason) => {
    setPlaying(false)
    update((prev) => ({
      ...prev,
      ...patch,
      stepIdx: 0,
      upstreamNotice: `图参数已更新（${reason}）：松弛记录与原永久标号节点已清空并重新推演。`,
    }))
  }

  const updateEdgeWeight = (edgeId, nextWeight) => {
    const w = Math.max(-10, Math.min(20, Number(nextWeight) || 0))
    const nextEdges = state.edges.map((e) => (e.id === edgeId ? { ...e, weight: w } : e))
    const targetEdge = state.edges.find((e) => e.id === edgeId)
    commitUpstream(
      { edges: nextEdges },
      `边 ${targetEdge?.from}→${targetEdge?.to} 权重改为 ${w}${w < 0 ? '（已引入负权边）' : ''}`,
    )
  }

  const nodeMap = useMemo(() => new Map(SP_NODES.map((n) => [n.id, n])), [])
  const bfPathEdgeSet = useMemo(() => {
    const s = new Set()
    for (let i = 0; i < bellmanFord.path.length - 1; i++) {
      s.add(`${bellmanFord.path[i]}->${bellmanFord.path[i + 1]}`)
    }
    return s
  }, [bellmanFord.path])

  const fmtDist = (v) => (v === Infinity ? '∞' : v === -Infinity ? '−∞' : String(v))

  const conclusionText = `最短路实验（${state.source}→${state.target}）：Dijkstra 输出 ${dijkstra.reachable ? dijkstra.path.join('→') + '（代价 ' + dijkstra.targetDist + '）' : '不可达'}；Bellman-Ford 核验为 ${bellmanFord.hasNegativeCycle ? '存在负权环不可解' : bellmanFord.reachable ? bellmanFord.path.join('→') + '（代价 ' + bellmanFord.targetDist + '）' : '不可达'}。${failureReason || '非负权前提下两者一致。'}`

  const activeSpPreset = SP_PRESETS[state.presetId] || SP_PRESETS.negativeTrap

  return (
    <div className="b2l-root" data-batch2-lab="shortest-path" data-reduced-motion={reducedMotion ? 'true' : 'false'}>
      <div className="b2l-toolbar">
        <div className="b2l-btn-group" role="group" aria-label="选择最短路图预设">
          {Object.values(SP_PRESETS).map((p) => (
            <button
              key={p.id}
              type="button"
              className="b2l-btn"
              aria-pressed={state.presetId === p.id}
              onClick={() =>
                commitUpstream(
                  {
                    presetId: p.id,
                    source: p.source,
                    target: p.target,
                    edges: p.edges.map((e) => ({ ...e })),
                  },
                  `切换路网为「${p.label}」`,
                )
              }
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="b2l-btn-group">
          <button
            type="button"
            className="b2l-btn"
            aria-pressed={reducedMotion}
            onClick={() => setReducedMotion((v) => !v)}
          >
            {reducedMotion ? '静态对照模式：开' : '动态过渡模式：开'}
          </button>
          <button type="button" className="b2l-btn" onClick={() => { setPlaying(false); reset() }}>
            重置实验
          </button>
        </div>
      </div>

      <p className="b2l-guide-strip" data-lab-guide="shortest-path">
        <strong>先看</strong> Dijkstra 与 Bellman-Ford 的路径与代价对照 → <strong>试着</strong>逐步松弛或把边权拖成负数 → <strong>观察：</strong>
        {activeSpPreset.description}
      </p>

      {state.upstreamNotice && (
        <div className="b2l-alert is-warn" role="status">
          {state.upstreamNotice}
        </div>
      )}

      {failureReason ? (
        <div className={`b2l-alert ${dijkstraFailed ? 'is-err' : 'is-warn'}`} role="alert">
          核验诊断：{failureReason}
        </div>
      ) : (
        <div className="b2l-alert is-ok" role="status">
          非负权核验通过：所有边权 ≥ 0，Dijkstra 每次锁定最小未访问节点的贪心性质成立，与 Bellman-Ford 基准完全一致。
        </div>
      )}

      <div className="b2l-kpi-strip" aria-live="polite">
        <div className={`b2l-kpi ${dijkstraFailed ? 'is-err' : 'is-accent'}`}>
          <span>Dijkstra 算法输出</span>
          <strong>{dijkstra.reachable ? `代价 ${dijkstra.targetDist}` : '不可达 (∞)'}</strong>
          <small>{dijkstra.path.length ? dijkstra.path.join(' → ') : '无路径'}</small>
        </div>
        <div className="b2l-kpi is-accent">
          <span>Bellman-Ford 全路径基准</span>
          <strong>
            {bellmanFord.hasNegativeCycle ? '负权环 (−∞)' : bellmanFord.reachable ? `代价 ${bellmanFord.targetDist}` : '不可达 (∞)'}
          </strong>
          <small>{bellmanFord.path.length ? bellmanFord.path.join(' → ') : bellmanFord.hasNegativeCycle ? '无有限最优解' : '无路径'}</small>
        </div>
        <div className={`b2l-kpi ${dijkstra.missedUpdates.length > 0 ? 'is-err' : ''}`}>
          <span>已锁定节点被负权反超次数</span>
          <strong>{dijkstra.missedUpdates.length} 次</strong>
          <small>状态：{status === 'optimal' ? '一致最优' : status === 'dijkstra-suboptimal' ? '贪心锁死失误' : status === 'negative-cycle' ? '负权环' : '不可达'}</small>
        </div>
      </div>

      <div className="b2l-stage-grid">
        <section className="b2l-card" aria-label="有向加权路网与松弛动画">
          <div className="b2l-card-head">
            <h4>有向路网松弛过程（实心绿：已永久锁定 · 琥珀：当前节点）</h4>
            <span>绿虚线标示 Bellman-Ford 真实最短路</span>
          </div>
          <svg viewBox="0 0 450 256" className="b2l-svg" role="img" aria-label="最短路有向图松弛过程可视化">
            <defs>
              <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            </defs>

            {state.edges.map((e) => {
              const from = nodeMap.get(e.from)
              const to = nodeMap.get(e.to)
              if (!from || !to) return null
              const dx = to.x - from.x
              const dy = to.y - from.y
              const len = Math.hypot(dx, dy) || 1
              const ux = dx / len
              const uy = dy / len
              const x1 = from.x + ux * 24
              const y1 = from.y + uy * 24
              const x2 = to.x - ux * 26
              const y2 = to.y - uy * 26
              const mx = (x1 + x2) / 2 - uy * 13
              const my = (y1 + y2) / 2 + ux * 13

              const isActive = currentStep.activeEdge?.id === e.id
              const isMissed = isActive && currentStep.skippedSettledNegative
              const isBfPath = bfPathEdgeSet.has(`${e.from}->${e.to}`)
              const stroke = isMissed
                ? 'var(--b2l-rose)'
                : isActive
                  ? 'var(--b2l-amber)'
                  : e.weight < 0
                    ? 'var(--b2l-rose)'
                    : isBfPath
                      ? 'var(--b2l-green)'
                      : 'currentColor'

              return (
                <g key={e.id} style={{ color: stroke }}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={stroke}
                    strokeWidth={isActive ? 3.2 : isBfPath ? 2.4 : 1.7}
                    strokeOpacity={isActive || isBfPath || e.weight < 0 ? 0.95 : 0.48}
                    strokeDasharray={isBfPath && !isActive ? '5 3' : undefined}
                    markerEnd={'url(#' + arrowId + ')'}
                  />
                  <rect x={mx - 14} y={my - 9} width="28" height="18" rx="4" fill="var(--b2l-surface)" stroke={stroke} strokeOpacity="0.45" />
                  <text x={mx} y={my + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={stroke}>
                    {e.weight}
                  </text>
                </g>
              )
            })}

            {SP_NODES.map((n) => {
              const isSettled = currentStep.settled.includes(n.id)
              const isCurrent = currentStep.currentNode === n.id
              const fill = isCurrent ? 'var(--b2l-amber)' : isSettled ? 'var(--b2l-accent)' : 'var(--b2l-surface)'
              const textColor = isCurrent || isSettled ? 'var(--b2l-on-accent)' : 'var(--b2l-ink)'
              return (
                <g key={n.id}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r="22"
                    fill={fill}
                    stroke={n.id === state.source || n.id === state.target ? 'var(--b2l-blue)' : 'var(--b2l-ink)'}
                    strokeWidth={n.id === state.source || n.id === state.target ? 2.6 : 1.5}
                    className="b2l-animated-node"
                  />
                  <text x={n.x} y={n.y - 2} textAnchor="middle" fontSize="13" fontWeight="700" fill={textColor}>
                    {n.id}
                  </text>
                  <text x={n.x} y={n.y + 12} textAnchor="middle" fontSize="10.5" fill={textColor}>
                    d={fmtDist(currentStep.dist[n.id])}
                  </text>
                </g>
              )
            })}
          </svg>

          <div className="b2l-playback">
            <button
              type="button"
              className="b2l-btn"
              disabled={safeStepIdx <= 0}
              onClick={() => { setPlaying(false); update({ stepIdx: Math.max(0, safeStepIdx - 1) }) }}
            >
              上一步
            </button>
            <button
              type="button"
              className="b2l-btn is-primary"
              onClick={() => {
                if (safeStepIdx >= maxStep) update({ stepIdx: 0 })
                setPlaying((p) => !p)
              }}
            >
              {playing ? '暂停' : safeStepIdx >= maxStep ? '重播松弛' : '自动播放'}
            </button>
            <button
              type="button"
              className="b2l-btn"
              disabled={safeStepIdx >= maxStep}
              onClick={() => { setPlaying(false); update({ stepIdx: Math.min(maxStep, safeStepIdx + 1) }) }}
            >
              下一步
            </button>
            <input
              type="range"
              aria-label="回看 Dijkstra 松弛步骤"
              min={0}
              max={maxStep}
              value={safeStepIdx}
              onChange={(ev) => { setPlaying(false); update({ stepIdx: Number(ev.target.value) }) }}
            />
            <span>{safeStepIdx} / {maxStep}</span>
          </div>
          <p className="b2l-step-note">{currentStep.note}</p>
        </section>

        <section className="b2l-card" aria-label="边权与起终点就地调整">
          <div className="b2l-card-head">
            <h4>就地修改边权与起终点（支持负权反例）</h4>
          </div>

          <div className="b2l-controls-stack">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label className="b2l-field">
                <span>起点</span>
                <select
                  value={state.source}
                  onChange={(ev) => commitUpstream({ source: ev.target.value }, `切换起点为 ${ev.target.value}`)}
                >
                  {SP_NODES.map((n) => (
                    <option key={n.id} value={n.id}>{n.label}</option>
                  ))}
                </select>
              </label>
              <label className="b2l-field">
                <span>终点</span>
                <select
                  value={state.target}
                  onChange={(ev) => commitUpstream({ target: ev.target.value }, `切换终点为 ${ev.target.value}`)}
                >
                  {SP_NODES.map((n) => (
                    <option key={n.id} value={n.id}>{n.label}</option>
                  ))}
                </select>
              </label>
            </div>

            {state.edges.map((e) => (
              <div key={e.id} className="b2l-edge-row">
                <strong>{e.from} → {e.to}</strong>
                <input
                  type="range"
                  aria-label={`边 ${e.from} 到 ${e.to} 权重`}
                  min={-6}
                  max={12}
                  step={1}
                  value={e.weight}
                  onChange={(ev) => updateEdgeWeight(e.id, ev.target.value)}
                />
                <input
                  type="number"
                  aria-label={`边 ${e.from} 到 ${e.to} 权重数值`}
                  min={-10}
                  max={20}
                  value={e.weight}
                  onChange={(ev) => updateEdgeWeight(e.id, ev.target.value)}
                  style={{ width: 52, padding: '2px 5px' }}
                />
              </div>
            ))}
          </div>

          <div className="b2l-card-head">
            <h4>当前步距离表与前驱树</h4>
          </div>
          <div className="b2l-table-wrap">
            <table className="b2l-table">
              <thead>
                <tr>
                  <th>节点</th>
                  <th>状态</th>
                  <th>Dijkstra dist</th>
                  <th>前驱</th>
                  <th>Bellman-Ford 基准</th>
                </tr>
              </thead>
              <tbody>
                {SP_NODES.map((n) => (
                  <tr key={n.id}>
                    <td><strong>{n.id}</strong></td>
                    <td>{currentStep.settled.includes(n.id) ? '已永久锁定' : '未锁定'}</td>
                    <td>{fmtDist(currentStep.dist[n.id])}</td>
                    <td>{currentStep.prev[n.id] ?? '—'}</td>
                    <td>{bellmanFord.hasNegativeCycle ? '负环' : fmtDist(bellmanFord.dist[n.id])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="b2l-footer-bar">
        <div className="b2l-legend">
          <span>蓝圈：起终点</span>
          <span>红边：负权边/冲突边</span>
          <span>绿虚线：Bellman-Ford 真实最短路</span>
        </div>
        {onUseConclusion && (
          <button type="button" className="b2l-btn is-primary" onClick={(ev) => onUseConclusion(conclusionText, ev.currentTarget)}>
            将本次最短路核验结论引用到工作台
          </button>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
 * 4. 第二批独立注册表与统一视图外壳（与 ExtraUniversityLabs 同构、零冲突）
 * ========================================================================== */

export const BATCH2_UNIVERSITY_LABS = [
  {
    id: 'kmeans',
    cardId: 'kmeans',
    title: 'K-Means 聚类迭代与量纲反例实验室',
    badge: '过程演化 + 反例对照',
    depth: 'deep',
    approach: '迭代聚类',
    summary: '分步演示分配步与质心更新步，支持画布就地调整初始质心、8 组随机种子 SSE 稳定性分析，以及量纲未标准化与非球形双月牙反例。',
    admissionCriteria: ['过程演化（分配→更新质心迭代收敛）', '反直觉陷阱/策略对照（K-Means++ vs 局部坏解、量纲失衡反例）', '完整聚类算法家族（K-Means / 层次聚类 / DBSCAN）'],
    component: KMeansLab,
  },
  {
    id: 'dynamic-programming',
    cardId: 'dynamic-programming',
    title: '动态规划状态转移与贪心反例实验室',
    badge: '决策连锁 + 策略对照',
    depth: 'deep',
    approach: '状态转移',
    summary: '就地调整容量与项目参数并高亮受影响的转移格，逐步填表与最优路径回溯，明确区分贪心可行解与 DP 已证明全局最优解。',
    admissionCriteria: ['决策连锁反应（子问题状态转移与最优子结构）', '策略对照（贪心短视反例 vs DP 全局最优）', '完整优化方法家族（贪心 / 动态规划 / 整数规划）'],
    component: DynamicProgrammingLab,
  },
  {
    id: 'shortest-path',
    cardId: 'shortest-path',
    title: '最短路 Dijkstra 松弛与负权反例实验室',
    badge: '过程演化 + 反直觉陷阱',
    depth: 'deep',
    approach: '图论松弛',
    summary: '就地修改有向边权并切入负权边或负权环反例，逐步回看优先队列弹出与松弛表，直观对比 Dijkstra 贪心锁死失误与 Bellman-Ford 基准。',
    admissionCriteria: ['过程演化（优先队列弹出、松弛与永久标号扩展）', '反直觉陷阱（负权边导致 Dijkstra 贪心锁死失误）', '完整图论网络优化家族（Dijkstra / Bellman-Ford / 网络流）'],
    component: ShortestPathLab,
  },
]

export const BATCH2_LAB_BY_ID = new Map(BATCH2_UNIVERSITY_LABS.map((lab) => [lab.cardId, lab]))

export function hasBatch2UniversityLab(cardId) {
  return BATCH2_LAB_BY_ID.has(cardId)
}

export function Batch2UniversityLabView({ cardId, onReturnToCard, onUseConclusion }) {
  const meta = BATCH2_LAB_BY_ID.get(cardId)
  if (!meta) return null
  const LabComponent = meta.component
  return (
    <section className="b2l-shell" aria-label={meta.title}>
      <header className="b2l-shell-head">
        <div className="b2l-shell-meta">
          <div className="b2l-badge-row">
            <span className="b2l-badge">{meta.badge}</span>
          </div>
          <p>{meta.summary}</p>
        </div>
        {onReturnToCard && (
          <div className="b2l-btn-group">
            <button type="button" className="b2l-btn" onClick={() => onReturnToCard('#rich-formula')}>
              ← 返回知识卡片查看公式
            </button>
            <button type="button" className="b2l-btn" onClick={() => onReturnToCard('#rich-boundaries')}>
              查阅选型边界
            </button>
          </div>
        )}
      </header>
      <LabComponent onUseConclusion={onUseConclusion} />
    </section>
  )
}
