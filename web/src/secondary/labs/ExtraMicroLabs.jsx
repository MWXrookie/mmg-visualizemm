import React, { useMemo, useState } from 'react'
import {
  MONTE_CARLO_DEFAULT_PARAMS,
  MONTE_CARLO_PRESETS,
  evaluateMonteCarloState,
  QUEUEING_DEFAULT_PARAMS,
  QUEUEING_PRESETS,
  evaluateQueueingState,
  NETWORK_DEFAULT_STATE,
  NETWORK_PRESETS,
  cycleEdgeState,
  evaluateNetworkState,
} from './labsMath.js'

// ============================================================================
// 微实验 4：随机模拟与大数收敛（Monte Carlo Estimation & 1/√N Convergence）
// ============================================================================
export function MonteCarloLab({ SliderField, LabGuidanceSection }) {
  const [params, setParams] = useState(() => ({ ...MONTE_CARLO_DEFAULT_PARAMS }))
  const [snapshot, setSnapshot] = useState(null)
  const [hoverIdx, setHoverIdx] = useState(null)

  const state = useMemo(() => evaluateMonteCarloState(params), [params])
  const snapState = useMemo(() => (snapshot ? evaluateMonteCarloState(snapshot) : null), [snapshot])

  const isPond = state.params.mode === 'pond'
  const unitLabel = isPond ? ' m²' : ''
  const fmtVal = (v) => (isPond ? Number(v).toFixed(1) : Number(v).toFixed(4))

  // 左侧 2D 撒点画布
  const dSize = 272
  const dPad = 24
  const dInner = dSize - dPad * 2
  const dx = (x) => dPad + x * dInner
  const dy = (y) => dPad + (1 - y) * dInner

  const pondPath = useMemo(() => {
    if (!isPond || !state.pondOutline.length) return ''
    return (
      state.pondOutline
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${dx(p.x).toFixed(1)},${dy(p.y).toFixed(1)}`)
        .join(' ') + ' Z'
    )
  }, [isPond, state.pondOutline])

  // 右侧收敛漏斗图（横轴对数刻度 N ∈ [10, 4000]）
  const cW = 390
  const cH = 272
  const cPad = { left: 52, right: 16, top: 20, bottom: 44 }
  const cPlotW = cW - cPad.left - cPad.right
  const cPlotH = cH - cPad.top - cPad.bottom

  const logMin = Math.log10(10)
  const logMax = Math.log10(4000)
  const cxOf = (nVal) => cPad.left + ((Math.log10(Math.max(10, nVal)) - logMin) / (logMax - logMin)) * cPlotW

  const ySpan = isPond ? 2200 : 0.92
  const yMin = state.trueValueExact - ySpan
  const yMax = state.trueValueExact + ySpan
  const cyOf = (val) => {
    const clamped = Math.min(yMax, Math.max(yMin, val))
    return cPad.top + cPlotH - ((clamped - yMin) / (yMax - yMin)) * cPlotH
  }

  const envelopePath = useMemo(() => {
    if (!state.envelope.length) return ''
    const upper = state.envelope.map((p, i) => `${i === 0 ? 'M' : 'L'}${cxOf(p.n).toFixed(1)},${cyOf(p.upper).toFixed(1)}`)
    const lower = [...state.envelope]
      .reverse()
      .map((p) => `L${cxOf(p.n).toFixed(1)},${cyOf(p.lower).toFixed(1)}`)
    return `${upper.join(' ')} ${lower.join(' ')} Z`
  }, [state.envelope, yMin, yMax])

  const buildTracePath = (trace) =>
    trace.map((p, i) => `${i === 0 ? 'M' : 'L'}${cxOf(p.n).toFixed(1)},${cyOf(p.estimate).toFixed(1)}`).join(' ')

  const hoveredPoint = hoverIdx !== null ? state.primary.trace[hoverIdx] : null

  return (
    <div className="sml-workspace" data-lab="monte-carlo">
      <section className="sml-stage-card" aria-label="蒙特卡洛收敛交互画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">随机模拟与大数收敛</h2>
            <p className="sml-stage-sub">
              {isPond
                ? '教学模拟 / 示例数据 · 100m × 100m 测绘区不规则池塘撒点估算 · 右图阴影带为指定模型下的近似波动范围（非每次必然落入）'
                : '教学模拟 / 示例数据 · 单位正方形与内切四分之一圆估算 π · 右图阴影带为指定模型下的近似波动范围（非每次必然落入）'}
            </p>
          </div>
          <div className="sml-submode-tabs" role="tablist" aria-label="选择几何估算对象">
            <button
              type="button"
              role="tab"
              aria-selected={!isPond}
              className={'sml-submode-btn ' + (!isPond ? 'is-active' : '')}
              onClick={() => { setParams((p) => ({ ...p, mode: 'pi' })); setSnapshot(null); setHoverIdx(null) }}
            >
              圆周率 π 估算
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isPond}
              className={'sml-submode-btn ' + (isPond ? 'is-active' : '')}
              onClick={() => { setParams((p) => ({ ...p, mode: 'pond' })); setSnapshot(null); setHoverIdx(null) }}
            >
              不规则池塘面积
            </button>
          </div>
        </div>

        <div className="sml-callout-strip">
          <div className="sml-callout is-highlight">
            <span className="sml-callout-label">{isPond ? '当前池塘面积估算' : '当前 π 估算值'}</span>
            <span className="sml-callout-val" data-testid="mc-estimate">
              {fmtVal(state.primary.estimate)}{unitLabel}
            </span>
            <span className="sml-callout-sub">理论真值 {fmtVal(state.trueValue)}{unitLabel}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">与真值绝对误差</span>
            <span className="sml-callout-val" data-testid="mc-abs-error">
              {fmtVal(state.primary.absError)}{unitLabel}
            </span>
            <span className="sml-callout-sub">相对误差 {state.primary.relErrorPct}%</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">近似波动半宽（非必落入）</span>
            <span className="sml-callout-val" data-testid="mc-ci-half">
              ±{fmtVal(state.ciHalfWidth)}{unitLabel}
            </span>
            <span className="sml-callout-sub">指定模型下 · 样本 ×4 半宽减半</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">命中统计（第 {state.params.seed} 组模拟试验）</span>
            <span className="sml-callout-val">{state.primary.hits} / {state.primary.n}</span>
            <span className="sml-callout-sub">命中率 {state.primary.hitRatePct}%</span>
          </div>
        </div>

        <div className="sml-banner is-info" data-testid="mc-law-banner">
          <strong>近似波动范围减半约需 4 倍样本（指定模型下的近似范围，单次试验并非必然落入）</strong>
          <span>
            当前 N = {state.params.n} 时，指定模型下的近似波动半宽为 ±{fmtVal(state.ciHalfWidth)}{unitLabel}；若要把该范围缩小到一半，样本量需增至 4N = {state.quadrupleN}。
          </span>
        </div>

        <div className="sml-canvas-wrap sml-dual-grid">
          {/* 左：2D 撒点画布 */}
          <div className="sml-dual-panel">
            <div className="sml-dual-caption">
              <span>2D 撒点空间（{isPond ? '100m × 100m' : '[0, 1]² 单位正方形'}）</span>
              <span>
                {state.params.n > 800
                  ? `渲染 ${state.primary.displayDots.length} / ${state.params.n} 点（全量精确统计）`
                  : `共 ${state.params.n} 个可复现模拟采样点`}
              </span>
            </div>
            <svg className="sml-svg" viewBox={`0 0 ${dSize} ${dSize}`} role="img" aria-label="蒙特卡洛二维撒点画布">
              <defs>
                <filter id="sml-glow-mc" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* 网格背景 */}
              {[0.25, 0.5, 0.75].map((g) => (
                <g key={g}>
                  <line x1={dx(g)} y1={dPad} x2={dx(g)} y2={dPad + dInner} stroke="var(--border)" strokeDasharray="3 4" />
                  <line x1={dPad} y1={dy(g)} x2={dPad + dInner} y2={dy(g)} stroke="var(--border)" strokeDasharray="3 4" />
                </g>
              ))}

              {/* 正方形外框 */}
              <rect x={dPad} y={dPad} width={dInner} height={dInner} fill="none" stroke="var(--border-strong)" strokeWidth="1.5" rx="3" />

              {/* 目标几何区域 */}
              {!isPond ? (
                <>
                  <path
                    d={`M${dx(0)},${dy(0)} L${dx(1)},${dy(0)} A${dInner},${dInner} 0 0,0 ${dx(0)},${dy(1)} Z`}
                    fill="var(--primary)"
                    opacity="0.11"
                  />
                  <path
                    d={`M${dx(1)},${dy(0)} A${dInner},${dInner} 0 0,0 ${dx(0)},${dy(1)}`}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.2"
                    filter="url(#sml-glow-mc)"
                  />
                </>
              ) : (
                <path
                  d={pondPath}
                  fill="var(--primary)"
                  fillOpacity="0.13"
                  stroke="var(--primary)"
                  strokeWidth="2.2"
                  filter="url(#sml-glow-mc)"
                />
              )}

              {/* 撒点（上限 800 点以保证 60fps 流畅渲染） */}
              {state.primary.displayDots.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dx(dot.x)}
                  cy={dy(dot.y)}
                  r={state.params.n > 600 ? 1.85 : 2.35}
                  fill={dot.inside ? 'var(--primary)' : '#c2410c'}
                  opacity={dot.inside ? 0.82 : 0.56}
                />
              ))}

              {/* 坐标角标 */}
              <text x={dPad} y={dSize - 6} className="sml-tick-label">0</text>
              <text x={dPad + dInner} y={dSize - 6} textAnchor="end" className="sml-tick-label">{isPond ? '100m' : '1.0'}</text>
              <text x={dPad - 5} y={dPad + 4} textAnchor="end" className="sml-tick-label">{isPond ? '100' : '1'}</text>
            </svg>
          </div>

          {/* 右：收敛包络漏斗图 */}
          <div className="sml-dual-panel">
            <div className="sml-dual-caption">
              <span>收敛轨迹与指定模型下的近似波动范围（对数横轴）</span>
              <span>悬停曲线查看阶段读数</span>
            </div>
            <svg
              className="sml-svg"
              viewBox={`0 0 ${cW} ${cH}`}
              role="img"
              aria-label="蒙特卡洛估算值随样本量 N 收敛曲线"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const relX = ((e.clientX - rect.left) / rect.width) * cW
                if (relX < cPad.left || relX > cW - cPad.right) {
                  setHoverIdx(null)
                  return
                }
                let nearest = 0
                let bestDist = Infinity
                state.primary.trace.forEach((pt, i) => {
                  const d = Math.abs(cxOf(pt.n) - relX)
                  if (d < bestDist) {
                    bestDist = d
                    nearest = i
                  }
                })
                setHoverIdx(nearest)
              }}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* 纵轴刻度 */}
              {[-0.6, -0.3, 0, 0.3, 0.6].map((frac) => {
                const v = state.trueValueExact + frac * ySpan
                const y = cyOf(v)
                return (
                  <g key={frac}>
                    <line
                      x1={cPad.left}
                      y1={y}
                      x2={cW - cPad.right}
                      y2={y}
                      stroke={frac === 0 ? 'var(--primary)' : 'var(--border)'}
                      strokeDasharray={frac === 0 ? '5 4' : '3 4'}
                      opacity={frac === 0 ? 0.72 : 1}
                    />
                    <text x={cPad.left - 6} y={y + 4} textAnchor="end" className="sml-tick-label">
                      {isPond ? Math.round(v) : v.toFixed(2)}
                    </text>
                  </g>
                )
              })}

              {/* 横轴对数刻度 */}
              {[20, 100, 500, 2000, 4000].map((tickN) => (
                <g key={tickN}>
                  <line x1={cxOf(tickN)} y1={cPad.top} x2={cxOf(tickN)} y2={cPad.top + cPlotH} stroke="var(--border)" strokeDasharray="3 4" />
                  <text x={cxOf(tickN)} y={cH - 22} textAnchor="middle" className="sml-tick-label">{tickN}</text>
                </g>
              ))}

              {/* ±1.96σ/√N 漏斗阴影带 */}
              <path d={envelopePath} fill="var(--primary)" opacity="0.13" />

              {/* 额外 2 组重复试验轨迹 */}
              {state.params.showMultiTrials &&
                state.extraTrials.map((tr, i) => (
                  <path
                    key={tr.seed}
                    d={buildTracePath(tr.trace)}
                    fill="none"
                    stroke={i === 0 ? '#0284c7' : '#7c3aed'}
                    strokeWidth="1.45"
                    strokeDasharray="4 3"
                    opacity="0.72"
                  />
                ))}

              {/* 对照快照竖线标记 */}
              {snapState && (
                <g>
                  <line
                    x1={cxOf(snapState.params.n)}
                    y1={cPad.top}
                    x2={cxOf(snapState.params.n)}
                    y2={cPad.top + cPlotH}
                    stroke="#c2410c"
                    strokeDasharray="3 3"
                    opacity="0.75"
                  />
                  <circle
                    cx={cxOf(snapState.params.n)}
                    cy={cyOf(snapState.primary.estimateExact)}
                    r="4"
                    fill="var(--surface)"
                    stroke="#c2410c"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* 主试验收敛曲线 */}
              <path
                d={buildTracePath(state.primary.trace)}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#sml-glow-mc)"
              />

              {/* 当前 N 终点圆点 */}
              <circle
                cx={cxOf(state.params.n)}
                cy={cyOf(state.primary.estimateExact)}
                r="5.2"
                fill="var(--primary)"
                stroke="var(--surface)"
                strokeWidth="2"
              />

              {/* 悬停准星 */}
              {hoveredPoint && (
                <g>
                  <line
                    x1={cxOf(hoveredPoint.n)}
                    y1={cPad.top}
                    x2={cxOf(hoveredPoint.n)}
                    y2={cPad.top + cPlotH}
                    stroke="var(--fg)"
                    strokeDasharray="2 3"
                    opacity="0.5"
                  />
                  <circle
                    cx={cxOf(hoveredPoint.n)}
                    cy={cyOf(hoveredPoint.estimate)}
                    r="4.2"
                    fill="var(--primary)"
                    stroke="var(--surface)"
                    strokeWidth="1.8"
                  />
                  <text
                    x={cxOf(hoveredPoint.n) > cW - 140 ? cxOf(hoveredPoint.n) - 8 : cxOf(hoveredPoint.n) + 8}
                    y={cPad.top + 14}
                    textAnchor={cxOf(hoveredPoint.n) > cW - 140 ? 'end' : 'start'}
                    className="sml-point-label"
                  >
                    N={hoveredPoint.n} · 估 {fmtVal(hoveredPoint.estimate)}
                  </text>
                </g>
              )}

              <text x={cPad.left + cPlotW / 2} y={cH - 4} textAnchor="middle" className="sml-axis-label">
                样本量 N（对数刻度）
              </text>
            </svg>
          </div>
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'var(--primary)', borderRadius: '50%' }} />目标区域命中点 / 主试验收敛曲线</span>
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: '#c2410c', borderRadius: '50%' }} />区域外采样点</span>
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'color-mix(in srgb, var(--primary) 26%, transparent)' }} />指定模型下的近似波动范围（非每次必然落入）</span>
          {state.params.showMultiTrials && (
            <span className="sml-legend-item"><i className="sml-swatch-dashed" />另 2 组独立重复试验轨迹</span>
          )}
        </div>

        <details className="sml-subpanel">
          <summary className="sml-subpanel-title" style={{ cursor: 'pointer', marginBottom: 0 }}>
            高中拓展说明（统计公式与适用条件）
            <span>点击展开</span>
          </summary>
          <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.65, color: 'var(--muted)' }}>
            <p style={{ margin: '0 0 6px' }}>
              右图阴影带按大样本近似公式 <code>±1.96σ / √N</code> 绘制，其中 <code>σ</code> 为单次均匀撒点对应估算值的理论标准差，<code>N</code> 为采样点数。样本量变为 4 倍时，<code>1 / √N</code> 缩小为原来的一半。
            </p>
            <p style={{ margin: 0 }}>
              <strong>适用条件与提醒：</strong>该区间是在「各点相互独立、在正方形内均匀撒点」这一指定模型下的 95% 近似波动范围，<strong>并非每次试验必然落入的硬边界</strong>；单次试验读数仍可能落到阴影带外，且当 <code>N</code> 很小或目标占比极接近 0 或 1 时，近似效果会变差。
            </p>
          </div>
        </details>
      </section>

      <aside className="sml-deck-card" aria-label="蒙特卡洛实验参数控制">
        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>样本量预设</h3></div>
          <div className="sml-preset-row">
            {MONTE_CARLO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="sml-preset-btn"
                onClick={() => setParams((p) => ({ ...p, ...preset.params }))}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>采样与试验组设置</h3></div>
          <div className="sml-sliders">
            <SliderField
              id="mc-n"
              label="采样点数 N"
              value={params.n}
              min={50}
              max={4000}
              step={50}
              unit=" 点"
              onChange={(v) => setParams((p) => ({ ...p, n: v }))}
            />
          </div>

          <div className="sml-seed-row" role="group" aria-label="选择第 1~5 组模拟试验">
            <span className="sml-seed-label">第 1~5 组模拟试验（可复现）</span>
            <div className="sml-chip-group">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={'sml-chip-btn ' + (params.seed === s ? 'is-active' : '')}
                  onClick={() => setParams((p) => ({ ...p, seed: s }))}
                >
                  第 {s} 组
                </button>
              ))}
            </div>
          </div>

          <label className="sml-toggle-row">
            <input
              type="checkbox"
              checked={params.showMultiTrials}
              onChange={(e) => setParams((p) => ({ ...p, showMultiTrials: e.target.checked }))}
            />
            <span>显示 3 组独立重复试验收敛轨迹</span>
          </label>

          <div className="sml-actions-row">
            <button
              type="button"
              className={'sml-btn ' + (snapshot ? '' : 'sml-btn-primary')}
              onClick={() => setSnapshot(snapshot ? null : { ...params })}
            >
              {snapshot ? '清除对照快照' : '设为对照快照'}
            </button>
            <button
              type="button"
              className="sml-btn"
              onClick={() => { setParams({ ...MONTE_CARLO_DEFAULT_PARAMS }); setSnapshot(null) }}
            >
              恢复初始
            </button>
          </div>
          {snapState && (
            <p className="sml-snapshot-note">
              对照快照（N={snapState.params.n}）：估 {fmtVal(snapState.primary.estimate)}{unitLabel}，半宽 ±{fmtVal(snapState.ciHalfWidth)}{unitLabel}。
            </p>
          )}
        </div>

        <LabGuidanceSection labId="monte-carlo" />
      </aside>
    </div>
  )
}

// ============================================================================
// 微实验 5：食堂窗口排队与利用率拐点（M/M/c Erlang-C & 60 分钟演化）
// ============================================================================
export function QueueingLab({ SliderField, LabGuidanceSection }) {
  const [params, setParams] = useState(() => ({ ...QUEUEING_DEFAULT_PARAMS }))
  const [snapshot, setSnapshot] = useState(null)
  const [hoverCurveIdx, setHoverCurveIdx] = useState(null)
  const [hoverMin, setHoverMin] = useState(null)

  const state = useMemo(() => evaluateQueueingState(params), [params])
  const isCritical = Math.abs(state.rho - 1) < 1e-6
  const snapState = useMemo(() => (snapshot ? evaluateQueueingState(snapshot) : null), [snapshot])

  // 上图：曲棍球棒曲线 Wq vs ρ
  const W = 640
  const H1 = 236
  const pad1 = { left: 56, right: 24, top: 20, bottom: 38 }
  const plotW1 = W - pad1.left - pad1.right
  const plotH1 = H1 - pad1.top - pad1.bottom

  const maxWqPlot = Math.max(
    8,
    Math.min(28, Math.ceil((state.curve[state.curve.length - 1]?.wq || 10) * 1.08))
  )
  const xRho = (rho) => pad1.left + Math.min(1.02, Math.max(0, rho)) * plotW1
  const yWq = (wq) => pad1.top + plotH1 - (Math.min(wq, maxWqPlot) / maxWqPlot) * plotH1

  const curvePath = useMemo(
    () => state.curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${xRho(p.rho).toFixed(1)},${yWq(p.wq).toFixed(1)}`).join(' '),
    [state.curve, maxWqPlot]
  )

  const plusOnePath = useMemo(
    () =>
      state.plusOneCurve.length
        ? state.plusOneCurve.map((p, i) => `${i === 0 ? 'M' : 'L'}${xRho(p.rhoBase).toFixed(1)},${yWq(p.wq).toFixed(1)}`).join(' ')
        : '',
    [state.plusOneCurve, maxWqPlot]
  )

  // 下图：60 分钟队列演化曲线
  const H2 = 166
  const pad2 = { left: 56, right: 24, top: 18, bottom: 34 }
  const plotW2 = W - pad2.left - pad2.right
  const plotH2 = H2 - pad2.top - pad2.bottom
  const maxQ = Math.max(12, Math.ceil(state.simSummary.peakQueue * 1.15))
  const xMin = (m) => pad2.left + (m / 60) * plotW2
  const yQ = (q) => pad2.top + plotH2 - (Math.min(q, maxQ) / maxQ) * plotH2

  const timelinePath = useMemo(
    () => state.timeline.map((p, i) => `${i === 0 ? 'M' : 'L'}${xMin(p.minute).toFixed(1)},${yQ(p.queueLength).toFixed(1)}`).join(' '),
    [state.timeline, maxQ]
  )
  const timelineArea = useMemo(() => {
    if (!state.timeline.length) return ''
    return `${timelinePath} L${xMin(60).toFixed(1)},${yQ(0).toFixed(1)} L${xMin(0).toFixed(1)},${yQ(0).toFixed(1)} Z`
  }, [timelinePath, maxQ])

  const hoveredCurve = hoverCurveIdx !== null ? state.curve[hoverCurveIdx] : null
  const hoveredTimePt = hoverMin !== null ? state.timeline[hoverMin] : null

  return (
    <div className="sml-workspace" data-lab="queueing">
      <section className="sml-stage-card" aria-label="食堂窗口排队与利用率拐点画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">食堂午高峰排队 · M/M/c 利用率拐点</h2>
            <p className="sml-stage-sub">
              窗口总运力 c·μ = {state.capacity} 人/分钟 · 利用率 ρ = λ / (c·μ) 逼近 100% 时等待时间呈曲棍球棒式暴涨
            </p>
          </div>
        </div>

        <div className="sml-callout-strip">
          <div className={'sml-callout ' + (!state.stable ? 'is-warn' : state.rho >= 0.85 ? 'is-warn' : 'is-highlight')}>
            <span className="sml-callout-label">系统利用率 ρ</span>
            <span className="sml-callout-val" data-testid="queue-rho">{state.rhoPct}%</span>
            <span className="sml-callout-sub">到达 {state.params.lambda} / 运力 {state.capacity} 人/分</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">平均排队等待 Wq</span>
            <span className="sml-callout-val" data-testid="queue-wq">
              {state.stable ? `${state.wq} 分钟` : isCritical ? '无稳定均值' : '持续发散'}
            </span>
            <span className="sml-callout-sub">
              {state.stable ? `含打饭总耗时 ${state.w} 分钟` : isCritical ? '长期无稳定平均等待时间' : `每分钟净积压 +${state.driftPerMin} 人`}
            </span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">{state.stable ? '平均排队人数 Lq' : '排队人数仿真峰值'}</span>
            <span className="sml-callout-val" data-testid="queue-lq">
              {state.stable ? `${state.lq} 人` : `峰值 ${state.simSummary.peakQueue} 人`}
            </span>
            <span className="sml-callout-sub">需要排队概率 {state.pWaitPct}%</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">80% → 95% 拐点倍数</span>
            <span className="sml-callout-val">{state.kneeCompare.ratio}×</span>
            <span className="sml-callout-sub">{state.kneeCompare.wq80} 分 → {state.kneeCompare.wq95} 分</span>
          </div>
        </div>

        <div className={'sml-banner ' + (state.stable ? (state.rho >= 0.85 ? 'is-warn' : 'is-info') : 'is-danger')} data-testid="queue-status">
          <strong>{state.status.label}</strong>
          <span>
            {!state.stable
              ? isCritical
                ? `当前到达率 λ=${state.params.lambda} = 总运力 c·μ=${state.capacity}，60 分钟末排队 ${state.simSummary.endQueue} 人。`
                : `当前到达率 λ=${state.params.lambda} > 总运力 c·μ=${state.capacity}，突破稳态临界值 ρ=100%，60 分钟末积压 ${state.simSummary.endQueue} 人。`
              : state.plusOneWq !== null
                ? '增开 1 个窗口后，Wq 变为多少？'
                : `当前已开满 4 个窗口，总运力 ${state.capacity} 人/分钟。`}
          </span>
        </div>

        <div className="sml-canvas-wrap">
          {/* 上图：曲棍球棒曲线 */}
          <svg
            className="sml-svg"
            viewBox={`0 0 ${W} ${H1}`}
            role="img"
            aria-label="平均等待时间 Wq 随窗口利用率 ρ 变化的曲棍球棒曲线"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const relX = ((e.clientX - rect.left) / rect.width) * W
              if (relX < pad1.left || relX > W - pad1.right) {
                setHoverCurveIdx(null)
                return
              }
              const targetRho = (relX - pad1.left) / plotW1
              let best = 0
              let bestDiff = Infinity
              state.curve.forEach((pt, idx) => {
                const d = Math.abs(pt.rho - targetRho)
                if (d < bestDiff) {
                  bestDiff = d
                  best = idx
                }
              })
              setHoverCurveIdx(best)
            }}
            onMouseLeave={() => setHoverCurveIdx(null)}
          >
            <defs>
              <filter id="sml-glow-queue" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* 85%~100% 危险拐点阴影区 */}
            <rect
              x={xRho(0.85)}
              y={pad1.top}
              width={xRho(1.0) - xRho(0.85)}
              height={plotH1}
              fill="#c2410c"
              opacity="0.1"
            />
            <text x={xRho(0.925)} y={pad1.top + 14} textAnchor="middle" className="sml-tick-label" fill="#c2410c">
              拐点区
            </text>

            {/* 网格线 */}
            {[0, 0.25, 0.5, 0.75, 0.85, 1.0].map((rv) => (
              <g key={rv}>
                <line
                  x1={xRho(rv)}
                  y1={pad1.top}
                  x2={xRho(rv)}
                  y2={pad1.top + plotH1}
                  stroke={rv === 1 ? '#c2410c' : 'var(--border)'}
                  strokeDasharray={rv === 1 ? '4 3' : '3 4'}
                  strokeWidth={rv === 1 ? 1.5 : 1}
                />
                <text x={xRho(rv)} y={H1 - 14} textAnchor="middle" className="sml-tick-label">
                  {Math.round(rv * 100)}%
                </text>
              </g>
            ))}

            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const v = maxWqPlot * frac
              return (
                <g key={frac}>
                  <line x1={pad1.left} y1={yWq(v)} x2={pad1.left + plotW1} y2={yWq(v)} stroke="var(--border)" strokeDasharray="3 4" />
                  <text x={pad1.left - 8} y={yWq(v) + 4} textAnchor="end" className="sml-tick-label">
                    {v.toFixed(0)}分
                  </text>
                </g>
              )
            })}

            {/* c+1 窗口对照虚线 */}
            {plusOnePath && (
              <path
                d={plusOnePath}
                fill="none"
                stroke="#0284c7"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                opacity="0.78"
              />
            )}

            {/* 主 Erlang-C 曲棍球棒曲线 */}
            <path
              d={curvePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.8"
              strokeLinecap="round"
              filter="url(#sml-glow-queue)"
            />

            {/* 对照快照点 */}
            {snapState && snapState.stable && (
              <circle
                cx={xRho(snapState.rho)}
                cy={yWq(snapState.wq)}
                r="5.2"
                fill="var(--surface)"
                stroke="#c2410c"
                strokeWidth="2.2"
                strokeDasharray="2 2"
              />
            )}

            {/* 当前运行点 */}
            {state.stable ? (
              <g>
                <circle cx={xRho(state.rho)} cy={yWq(state.wq)} r="12" fill={state.rho >= 0.85 ? '#c2410c' : 'var(--primary)'} opacity="0.2" />
                <circle
                  cx={xRho(state.rho)}
                  cy={yWq(state.wq)}
                  r="6.2"
                  fill={state.rho >= 0.85 ? '#c2410c' : 'var(--primary)'}
                  stroke="var(--surface)"
                  strokeWidth="2.2"
                />
                <text
                  x={state.rho > 0.78 ? xRho(state.rho) - 10 : xRho(state.rho) + 10}
                  y={Math.max(pad1.top + 14, yWq(state.wq) - 10)}
                  textAnchor={state.rho > 0.78 ? 'end' : 'start'}
                  className="sml-point-label"
                >
                  当前 ρ={state.rhoPct}% · Wq={state.wq}分
                </text>
              </g>
            ) : (
              <g>
                <circle cx={xRho(1.0)} cy={pad1.top + 16} r="7" fill="#dc2626" stroke="var(--surface)" strokeWidth="2.2" />
                <text x={xRho(0.85) - 8} y={pad1.top + 20} textAnchor="end" className="sml-point-label" fill="#dc2626">
                  ρ={state.rhoPct}% {isCritical ? '临界状态（无稳态）' : '突破稳态壁垒！'}
                </text>
              </g>
            )}

            {/* 悬停读数 */}
            {hoveredCurve && (
              <g>
                <line x1={xRho(hoveredCurve.rho)} y1={pad1.top} x2={xRho(hoveredCurve.rho)} y2={pad1.top + plotH1} stroke="var(--fg)" strokeDasharray="2 3" opacity="0.45" />
                <circle cx={xRho(hoveredCurve.rho)} cy={yWq(hoveredCurve.wq)} r="4" fill="var(--primary)" stroke="var(--surface)" strokeWidth="1.6" />
                <text
                  x={hoveredCurve.rho > 0.72 ? xRho(hoveredCurve.rho) - 8 : xRho(hoveredCurve.rho) + 8}
                  y={pad1.top + 16}
                  textAnchor={hoveredCurve.rho > 0.72 ? 'end' : 'start'}
                  className="sml-tick-label"
                >
                  ρ={hoveredCurve.rhoPct}% → Wq={hoveredCurve.wq.toFixed(2)}分
                </text>
              </g>
            )}

            <text x={pad1.left + plotW1 / 2} y={H1 - 2} textAnchor="middle" className="sml-axis-label">
              窗口利用率 ρ = λ / (c·μ)
            </text>
          </svg>
        </div>

        {/* 下图：60 分钟队列人数时间线 */}
        <div className="sml-subpanel">
          <p className="sml-subpanel-title">
            60 分钟午高峰排队人数实时演化（确定性离散事件仿真）
            <span>峰值 {state.simSummary.peakQueue} 人 · 60 分末 {state.simSummary.endQueue} 人</span>
          </p>
          <svg
            className="sml-svg"
            viewBox={`0 0 ${W} ${H2}`}
            role="img"
            aria-label="60 分钟排队人数演化曲线"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const relX = ((e.clientX - rect.left) / rect.width) * W
              if (relX < pad2.left || relX > W - pad2.right) {
                setHoverMin(null)
                return
              }
              const m = Math.round(Math.min(60, Math.max(0, ((relX - pad2.left) / plotW2) * 60)))
              setHoverMin(m)
            }}
            onMouseLeave={() => setHoverMin(null)}
          >
            {[0, 15, 30, 45, 60].map((m) => (
              <g key={m}>
                <line x1={xMin(m)} y1={pad2.top} x2={xMin(m)} y2={pad2.top + plotH2} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={xMin(m)} y={H2 - 10} textAnchor="middle" className="sml-tick-label">{m}分</text>
              </g>
            ))}

            {[0, Math.round(maxQ / 2), maxQ].map((qv) => (
              <g key={qv}>
                <line x1={pad2.left} y1={yQ(qv)} x2={pad2.left + plotW2} y2={yQ(qv)} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={pad2.left - 8} y={yQ(qv) + 4} textAnchor="end" className="sml-tick-label">{qv}人</text>
              </g>
            ))}

            {/* 稳态 Lq 参考线 */}
            {state.stable && state.lq <= maxQ && (
              <line
                x1={pad2.left}
                y1={yQ(state.lq)}
                x2={pad2.left + plotW2}
                y2={yQ(state.lq)}
                stroke="var(--primary)"
                strokeDasharray="4 4"
                opacity="0.7"
              />
            )}

            <path d={timelineArea} fill={state.stable ? 'var(--primary)' : '#dc2626'} opacity="0.14" />
            <path
              d={timelinePath}
              fill="none"
              stroke={state.stable ? 'var(--primary)' : '#dc2626'}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />

            {hoveredTimePt && (
              <g>
                <line x1={xMin(hoveredTimePt.minute)} y1={pad2.top} x2={xMin(hoveredTimePt.minute)} y2={pad2.top + plotH2} stroke="var(--fg)" strokeDasharray="2 3" opacity="0.5" />
                <circle cx={xMin(hoveredTimePt.minute)} cy={yQ(hoveredTimePt.queueLength)} r="4" fill={state.stable ? 'var(--primary)' : '#dc2626'} stroke="var(--surface)" strokeWidth="1.6" />
                <text
                  x={hoveredTimePt.minute > 42 ? xMin(hoveredTimePt.minute) - 8 : xMin(hoveredTimePt.minute) + 8}
                  y={pad2.top + 13}
                  textAnchor={hoveredTimePt.minute > 42 ? 'end' : 'start'}
                  className="sml-point-label"
                >
                  第 {hoveredTimePt.minute} 分钟 · 排队 {hoveredTimePt.queueLength} 人
                </text>
              </g>
            )}
          </svg>
          {state.stable && state.lq <= maxQ && (
            <div className="sml-legend-item" style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }} data-testid="queue-lq-legend">
              <i className="sml-swatch-dashed" style={{ borderTopColor: 'var(--primary)', opacity: 0.7 }} />
              稳态平均排队人数 Lq（长期平均，单次 60 分钟曲线不必贴近）
            </div>
          )}
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: 'var(--primary)' }} />当前 {state.params.c} 窗口 M/M/c 等待曲线</span>
          {state.params.c < 4 && (
            <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: '#0284c7' }} />增开至 {state.params.c + 1} 窗口对照曲线</span>
          )}
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'rgb(194 65 12 / 22%)' }} />ρ ≥ 85% 拐点预警区</span>
        </div>
      </section>

      <aside className="sml-deck-card" aria-label="排队论实验参数控制">
        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>午高峰场景预设</h3></div>
          <div className="sml-preset-row">
            {QUEUEING_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="sml-preset-btn"
                onClick={() => setParams({ ...preset.params })}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>客流与窗口参数</h3></div>
          <div className="sml-sliders">
            <SliderField
              id="q-lambda"
              label="客流到达率 λ"
              value={params.lambda}
              min={1.0}
              max={12.0}
              step={0.2}
              unit=" 人/分"
              onChange={(v) => setParams((p) => ({ ...p, lambda: v }))}
            />
            <SliderField
              id="q-mu"
              label="单窗服务率 μ"
              value={params.mu}
              min={1.5}
              max={5.0}
              step={0.1}
              unit=" 人/分"
              onChange={(v) => setParams((p) => ({ ...p, mu: v }))}
            />
          </div>

          <div className="sml-seed-row" role="group" aria-label="选择开放窗口数">
            <span className="sml-seed-label">开放窗口数 c</span>
            <div className="sml-chip-group">
              {[1, 2, 3, 4].map((winCount) => (
                <button
                  key={winCount}
                  type="button"
                  className={'sml-chip-btn ' + (params.c === winCount ? 'is-active' : '')}
                  onClick={() => setParams((p) => ({ ...p, c: winCount }))}
                >
                  {winCount} 窗
                </button>
              ))}
            </div>
          </div>

          <div className="sml-actions-row">
            <button
              type="button"
              className={'sml-btn ' + (snapshot ? '' : 'sml-btn-primary')}
              onClick={() => setSnapshot(snapshot ? null : { ...params })}
            >
              {snapshot ? '清除对照快照' : '设为对照快照'}
            </button>
            <button
              type="button"
              className="sml-btn"
              onClick={() => { setParams({ ...QUEUEING_DEFAULT_PARAMS }); setSnapshot(null) }}
            >
              恢复初始
            </button>
          </div>
          {snapState && (
            <p className="sml-snapshot-note">
              对照快照（λ={snapState.params.lambda}, μ={snapState.params.mu}, c={snapState.params.c}）：ρ={snapState.rhoPct}%，Wq={snapState.stable ? `${snapState.wq}分` : '过载发散'}。
            </p>
          )}
        </div>

        <LabGuidanceSection labId="queueing" />
      </aside>
    </div>
  )
}

// ============================================================================
// 微实验 6：校园应急路径与网络瓶颈（Dijkstra 最短路 & 直接点击道路切换状态）
// ============================================================================
export function NetworkFlowLab({ LabGuidanceSection }) {
  const [netState, setNetState] = useState(() => ({
    origin: NETWORK_DEFAULT_STATE.origin,
    destination: NETWORK_DEFAULT_STATE.destination,
    edgeStates: {},
  }))
  const [hoveredEdgeId, setHoveredEdgeId] = useState(null)

  const state = useMemo(() => evaluateNetworkState(netState), [netState])
  const nodeMap = useMemo(() => Object.fromEntries(state.nodes.map((n) => [n.id, n])), [state.nodes])

  const handleEdgeClick = (edgeId) => {
    setNetState((prev) => ({
      ...prev,
      edgeStates: {
        ...prev.edgeStates,
        [edgeId]: cycleEdgeState(prev.edgeStates[edgeId] || 'normal'),
      },
    }))
  }

  const W = 640
  const H = 378

  const shortestPathLabel = state.shortest.reachable
    ? state.shortest.nodes.map((id) => nodeMap[id]?.label || id).join(' → ')
    : '无可达通路'

  const altPathLabel = state.alternate?.reachable
    ? state.alternate.nodes.map((id) => nodeMap[id]?.label || id).join(' → ')
    : '无独立备选通路'

  return (
    <div className="sml-workspace" data-lab="network-flow">
      <section className="sml-stage-card" aria-label="校园应急路径交互式图论画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">校园应急路网 · Dijkstra 最短路与断路韧性</h2>
            <p className="sml-stage-sub">
              直接点击图中任意路段即可循环切换「畅通 → 拥堵 (2×耗时) → 封闭」，实时重算最短路与关键瓶颈
            </p>
          </div>
        </div>

        <div className="sml-callout-strip">
          <div className={'sml-callout ' + (state.shortest.reachable ? 'is-highlight' : 'is-warn')}>
            <span className="sml-callout-label">当前最短耗时</span>
            <span className="sml-callout-val" data-testid="net-best-time">
              {state.shortest.reachable ? `${state.shortest.totalTime} 分钟` : '路径中断'}
            </span>
            <span className="sml-callout-sub">
              {state.shortest.reachable
                ? state.timeDelta === 0
                  ? `与基准持平（${state.baseline.totalTime} 分钟）`
                  : `较畅通基准 +${state.timeDelta} 分钟`
                : `畅通基准为 ${state.baseline.totalTime} 分钟`}
            </span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">次优备选路径</span>
            <span className="sml-callout-val" data-testid="net-alt-time">
              {state.alternate?.reachable ? `${state.alternate.totalTime} 分钟` : '无备选'}
            </span>
            <span className="sml-callout-sub">
              {state.alternate?.reachable
                ? `比最短路多 ${state.alternate.totalTime - state.shortest.totalTime} 分钟`
                : '当前路径存在单点脆弱边'}
            </span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">关键瓶颈边</span>
            <span className="sml-callout-val" style={{ fontSize: 14 }} data-testid="net-bottleneck">
              {state.bottleneck ? state.bottleneck.name : '—'}
            </span>
            <span className="sml-callout-sub">
              {state.bottleneck
                ? state.bottleneck.disconnects
                  ? '若封闭，起点与终点之间将无路可达'
                  : `若封闭将额外绕行 +${state.bottleneck.penalty} 分钟`
                : '请恢复部分封闭路段'}
            </span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">路网中断统计</span>
            <span className="sml-callout-val">{state.blockedCount} 封 / {state.congestedCount} 堵</span>
            <span className="sml-callout-sub">共 14 条校园道路可点击</span>
          </div>
        </div>

        <div
          className={'sml-banner ' + (state.shortest.reachable ? (state.timeDelta > 0 ? 'is-warn' : 'is-info') : 'is-danger')}
          data-testid="net-status"
        >
          <strong>
            {state.shortest.reachable
              ? state.timeDelta === 0
                ? '当前最短路径畅通'
                : `已自动重算绕行方案（+${state.timeDelta} 分钟）`
              : '网络已中断：起点与终点之间无可达通路'}
          </strong>
          <span>
            {state.shortest.reachable
              ? `最优：${shortestPathLabel}${state.alternate?.reachable ? ` ｜ 备选：${altPathLabel}` : ''}`
              : `已封闭路段：${state.blockedNames.join('、')}。点击红色虚线可重新恢复通行。`}
          </span>
        </div>

        <div className="sml-canvas-wrap">
          <svg className="sml-svg sml-net-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="9 节点校园应急路网交互图">
            <defs>
              <filter id="sml-glow-net" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {state.edges.map((edge) => {
              const a = nodeMap[edge.from]
              const b = nodeMap[edge.to]
              const mx = (a.x + b.x) / 2
              const my = (a.y + b.y) / 2
              const isHovered = hoveredEdgeId === edge.id

              let stroke = 'var(--border-strong)'
              let strokeWidth = 2.4
              let dash = undefined
              let filter = undefined

              if (edge.state === 'blocked') {
                stroke = '#dc2626'
                strokeWidth = 2.5
                dash = '6 5'
              } else if (edge.onShortest) {
                stroke = edge.state === 'congested' ? '#d97706' : 'var(--primary)'
                strokeWidth = 4.8
                filter = 'url(#sml-glow-net)'
              } else if (edge.onAlternate) {
                stroke = '#d97706'
                strokeWidth = 3.0
                dash = '7 4'
              } else if (edge.state === 'congested') {
                stroke = '#ea580c'
                strokeWidth = 3.0
              }

              const stateText = edge.state === 'blocked' ? '已封闭' : edge.state === 'congested' ? `拥堵 ${edge.currentTime}分` : `畅通 ${edge.currentTime}分`

              return (
                <g
                  key={edge.id}
                  className="sml-net-edge"
                  data-edge-id={edge.id}
                  data-edge-state={edge.state}
                  role="button"
                  tabIndex={0}
                  aria-label={`${edge.name}（${a.label}到${b.label}），当前${stateText}，点击切换状态`}
                  onClick={() => handleEdgeClick(edge.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleEdgeClick(edge.id)
                    }
                  }}
                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                  onMouseLeave={() => setHoveredEdgeId(null)}
                >
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth="22" />
                  {isHovered && (
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--primary)" strokeWidth="9" opacity="0.16" strokeLinecap="round" />
                  )}
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dash}
                    strokeLinecap="round"
                    filter={filter}
                  />
                  <rect
                    x={mx - 15}
                    y={my - 10}
                    width="30"
                    height="20"
                    rx="10"
                    fill={
                      edge.state === 'blocked'
                        ? '#fee2e2'
                        : edge.state === 'congested'
                          ? '#ffedd5'
                          : edge.onShortest
                            ? 'var(--primary)'
                            : 'var(--surface)'
                    }
                    stroke={
                      edge.state === 'blocked'
                        ? '#dc2626'
                        : edge.state === 'congested'
                          ? '#ea580c'
                          : edge.onShortest
                            ? 'var(--primary)'
                            : 'var(--border-strong)'
                    }
                    strokeWidth="1.2"
                  />
                  <text
                    x={mx}
                    y={my + 4}
                    textAnchor="middle"
                    className="sml-net-badge-text"
                    fill={
                      edge.state === 'blocked'
                        ? '#b91c1c'
                        : edge.state === 'congested'
                          ? '#9a3412'
                          : edge.onShortest
                            ? '#ffffff'
                            : 'var(--fg)'
                    }
                  >
                    {edge.state === 'blocked' ? '×' : `${edge.currentTime}m`}
                  </text>
                </g>
              )
            })}

            {state.nodes.map((node) => {
              const isOrigin = node.id === state.origin
              const isDest = node.id === state.destination
              const onPath = state.shortest.reachable && state.shortest.nodes.includes(node.id)
              return (
                <g key={node.id} className="sml-net-node">
                  {(isOrigin || isDest) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="20"
                      fill={isOrigin ? 'var(--primary)' : '#0284c7'}
                      opacity="0.18"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isOrigin || isDest ? 13 : 10.5}
                    fill={isOrigin ? 'var(--primary)' : isDest ? '#0284c7' : onPath ? 'var(--surface)' : 'var(--surface-2)'}
                    stroke={isOrigin ? 'var(--primary)' : isDest ? '#0284c7' : onPath ? 'var(--primary)' : 'var(--border-strong)'}
                    strokeWidth={onPath || isOrigin || isDest ? 2.6 : 1.8}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    className="sml-net-node-code"
                    fill={isOrigin || isDest ? '#ffffff' : 'var(--fg)'}
                  >
                    {isOrigin ? '起' : isDest ? '终' : ''}
                  </text>
                  <text
                    x={node.x}
                    y={node.y < 120 ? node.y - 18 : node.y > 280 ? node.y + 26 : node.y + 28}
                    textAnchor="middle"
                    className="sml-net-node-label"
                  >
                    {node.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: 'var(--primary)' }} />Dijkstra 最短路径</span>
          <span className="sml-legend-item"><i className="sml-swatch-dashed" style={{ borderTopColor: '#d97706' }} />次优备选路径</span>
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: '#ea580c' }} />拥堵路段（耗时 2×）</span>
          <span className="sml-legend-item"><i className="sml-swatch-dashed" style={{ borderTopColor: '#dc2626' }} />已封闭路段（点击恢复）</span>
        </div>
      </section>

      <aside className="sml-deck-card" aria-label="校园路网场景与起终点设置">
        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>路网应急场景预设</h3></div>
          <div className="sml-preset-row">
            {NETWORK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="sml-preset-btn"
                onClick={() =>
                  setNetState({
                    origin: preset.state.origin,
                    destination: preset.state.destination,
                    edgeStates: { ...preset.state.edgeStates },
                  })
                }
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>起点与终点选择</h3></div>
          <div className="sml-select-grid">
            <label className="sml-select-field">
              <span>出发起点</span>
              <select
                aria-label="出发起点"
                value={state.origin}
                onChange={(e) => setNetState((p) => ({ ...p, origin: e.target.value }))}
              >
                {state.nodes.map((n) => (
                  <option key={n.id} value={n.id} disabled={n.id === state.destination}>
                    {n.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sml-select-field">
              <span>目标终点</span>
              <select
                aria-label="目标终点"
                value={state.destination}
                onChange={(e) => setNetState((p) => ({ ...p, destination: e.target.value }))}
              >
                {state.nodes.map((n) => (
                  <option key={n.id} value={n.id} disabled={n.id === state.origin}>
                    {n.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="sml-actions-row">
            <button
              type="button"
              className="sml-btn sml-btn-primary"
              onClick={() => setNetState((p) => ({ ...p, edgeStates: {} }))}
            >
              恢复全部道路畅通
            </button>
          </div>
        </div>

        <LabGuidanceSection labId="network-flow" />
      </aside>
    </div>
  )
}
