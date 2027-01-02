import React, { useMemo, useState } from 'react'
import {
  LAB_DEFINITIONS,
  LAB_IDS,
  PARETO_DEFAULT_PARAMS,
  PARETO_PRESETS,
  evaluateParetoState,
  SIMPSON_DEFAULT_PARAMS,
  SIMPSON_PRESETS,
  evaluateSimpsonState,
  WAVE_DEFAULT_PARAMS,
  WAVE_PRESETS,
  evaluateWaveState,
  LOGISTIC_DEFAULT_PARAMS,
  LOGISTIC_PRESETS,
  evaluateLogisticState,
} from './labsMath.js'
import { STUDENT_LAB_IDS } from '../routes.js'
import { MonteCarloLab } from './ExtraMicroLabs.jsx'
import './labs.css'

function SwitchThumb({ id }) {
  if (id === 'pareto') {
    return (
      <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
        <path d="M8 34 L16 24 L28 15 L44 9 L50 9 L50 36 L8 36 Z" fill="var(--primary)" opacity="0.14" />
        <path d="M8 34 L16 24 L28 15 L44 9" fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="24" r="2.6" fill="var(--primary)" />
        <circle cx="28" cy="15" r="2.6" fill="var(--primary)" />
        <circle cx="44" cy="9" r="2.6" fill="var(--primary)" />
        <circle cx="34" cy="27" r="2.4" fill="var(--muted)" opacity="0.65" />
      </svg>
    )
  }
  if (id === 'simpson') {
    return (
      <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
        <line x1="8" y1="14" x2="48" y2="14" stroke="var(--primary)" strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="39,14 35,20 43,20" fill="var(--primary)" />
        <line x1="8" y1="30" x2="48" y2="30" stroke="#c2410c" strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="20,30 16,36 24,36" fill="#c2410c" />
        <circle cx="12" cy="14" r="2.4" fill="var(--primary)" />
        <circle cx="44" cy="14" r="2.4" fill="var(--primary)" />
        <circle cx="15" cy="30" r="2.4" fill="#c2410c" />
        <circle cx="47" cy="30" r="2.4" fill="#c2410c" />
      </svg>
    )
  }
  if (id === 'monte-carlo') {
    return (
      <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
        <rect x="6" y="5" width="22" height="32" rx="2" fill="none" stroke="var(--border-strong)" strokeWidth="1.3" />
        <path d="M6 37 L28 37 A22 22 0 0 0 6 15 Z" fill="var(--primary)" opacity="0.16" />
        <path d="M28 37 A22 22 0 0 0 6 15" fill="none" stroke="var(--primary)" strokeWidth="1.8" />
        <circle cx="13" cy="27" r="1.7" fill="var(--primary)" />
        <circle cx="19" cy="31" r="1.7" fill="var(--primary)" />
        <circle cx="24" cy="12" r="1.7" fill="#c2410c" />
        <path d="M33 21 L52 21" stroke="var(--border-strong)" strokeDasharray="2 2" />
        <path d="M33 10 Q42 18 52 19 L52 23 Q42 24 33 32 Z" fill="var(--primary)" opacity="0.16" />
        <path d="M33 14 L38 25 L43 19 L48 22 L52 21" fill="none" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'queueing') {
    return (
      <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
        <rect x="40" y="6" width="10" height="30" fill="#c2410c" opacity="0.14" />
        <line x1="6" y1="36" x2="50" y2="36" stroke="var(--border-strong)" strokeWidth="1.2" />
        <path d="M8 34 C22 34, 34 32, 41 24 C45 19, 47 12, 48 6" fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="42" cy="22" r="3" fill="#c2410c" />
      </svg>
    )
  }
  if (id === 'network-flow') {
    return (
      <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
        <line x1="9" y1="21" x2="27" y2="10" stroke="var(--primary)" strokeWidth="2.2" />
        <line x1="27" y1="10" x2="47" y2="21" stroke="var(--primary)" strokeWidth="2.2" />
        <line x1="9" y1="21" x2="27" y2="32" stroke="#d97706" strokeWidth="1.6" strokeDasharray="2.5 2.5" />
        <line x1="27" y1="32" x2="47" y2="21" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="2 2" />
        <circle cx="9" cy="21" r="3.4" fill="var(--primary)" />
        <circle cx="27" cy="10" r="2.8" fill="var(--surface)" stroke="var(--primary)" strokeWidth="1.8" />
        <circle cx="27" cy="32" r="2.5" fill="var(--surface)" stroke="var(--muted)" strokeWidth="1.5" />
        <circle cx="47" cy="21" r="3.4" fill="#0284c7" />
      </svg>
    )
  }
  return (
    <svg width="56" height="42" viewBox="0 0 56 42" aria-hidden="true">
      <path d="M4 22 C10 8, 16 8, 22 22 C28 36, 34 36, 40 22 C44 13, 48 13, 52 22" fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4 22 C12 16, 20 28, 28 22 C36 16, 44 28, 52 22" fill="none" stroke="#6366f1" strokeWidth="1.5" strokeDasharray="2.5 2.5" opacity="0.85" />
    </svg>
  )
}

function SliderField({ id, label, value, min, max, step = 1, unit = '', onChange }) {
  return (
    <div className="sml-slider-group">
      <label className="sml-slider-label" htmlFor={id}>
        <span>{label}</span>
        <span className="sml-slider-val">{value}{unit}</span>
      </label>
      <input
        id={id}
        className="sml-slider-input"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

// ============================================================================
// 微实验 1：多目标权衡与帕累托前沿
// ============================================================================
function ParetoLab() {
  const [params, setParams] = useState(() => ({ ...PARETO_DEFAULT_PARAMS }))
  const [snapshot, setSnapshot] = useState(null)
  const [hoverId, setHoverId] = useState(null)

  const state = useMemo(() => evaluateParetoState(params), [params])
  const snapState = useMemo(() => (snapshot ? evaluateParetoState(snapshot) : null), [snapshot])

  const W = 640
  const H = 372
  const pad = { left: 58, right: 24, top: 24, bottom: 44 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom

  const minCost = 600
  const maxCost = 4800
  const minCov = 200
  const maxCov = 960

  const xOf = (cost) => pad.left + ((cost - minCost) / (maxCost - minCost)) * plotW
  const yOf = (cov) => pad.top + plotH - ((cov - minCov) / (maxCov - minCov)) * plotH

  const frontierPath = state.baseFrontier
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.cost).toFixed(1)},${yOf(p.coverage).toFixed(1)}`)
    .join(' ')

  // 离散帕累托被支配区阴影（严格阶梯形：前沿点右下方并集，避免误盖非支配三角区）
  const dominatedAreaPath = (() => {
    if (!state.baseFrontier.length) return ''
    const front = state.baseFrontier
    const segs = [
      `M${xOf(front[0].cost).toFixed(1)},${yOf(minCov).toFixed(1)}`,
      `L${xOf(front[0].cost).toFixed(1)},${yOf(front[0].coverage).toFixed(1)}`,
    ]
    for (let i = 1; i < front.length; i++) {
      segs.push(`L${xOf(front[i].cost).toFixed(1)},${yOf(front[i - 1].coverage).toFixed(1)}`)
      segs.push(`L${xOf(front[i].cost).toFixed(1)},${yOf(front[i].coverage).toFixed(1)}`)
    }
    const last = front[front.length - 1]
    segs.push(`L${xOf(maxCost).toFixed(1)},${yOf(last.coverage).toFixed(1)}`)
    segs.push(`L${xOf(maxCost).toFixed(1)},${yOf(minCov).toFixed(1)}`)
    segs.push('Z')
    return segs.join(' ')
  })()

  const hoveredPlan = useMemo(() => {
    if (!hoverId) return null
    if (hoverId === 'CUSTOM') return { ...state.custom, note: `${state.custom.waterStations} 补水点 + ${state.custom.shadeTents} 遮阳棚 + ${state.custom.volunteerTeams} 志愿组` }
    return state.basePlans.find((p) => p.id === hoverId) || null
  }, [hoverId, state])

  const updateParam = (key, val) => setParams((prev) => ({ ...prev, [key]: val }))

  const budgetX = xOf(state.custom.budgetLimit)
  const targetY = yOf(state.custom.minCoverage)

  return (
    <div className="sml-workspace" data-lab="pareto">
      <section className="sml-stage-card" aria-label="帕累托前沿交互画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">校园防暑物资配置 · 双目标空间</h2>
            <p className="sml-stage-sub">横轴总成本（越左越省） · 纵轴有效覆盖人数（越上越广） · 悬停圆点查看配置明细</p>
          </div>
        </div>

        <div className="sml-callout-strip">
          <div className="sml-callout">
            <span className="sml-callout-label">当前方案总成本</span>
            <span className="sml-callout-val" data-testid="pareto-cost">{state.custom.cost} 元</span>
            <span className="sml-callout-sub">{state.meetsBudget ? '在预算参考线以内' : `超出参考线 ${state.custom.cost - state.custom.budgetLimit} 元`}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">有效覆盖人数</span>
            <span className="sml-callout-val" data-testid="pareto-coverage">{state.custom.coverage} 人</span>
            <span className="sml-callout-sub">{state.meetsCoverage ? '达到覆盖参考线' : `距参考线差 ${state.custom.minCoverage - state.custom.coverage} 人`}</span>
          </div>
          <div className={'sml-callout ' + (state.onFrontier ? 'is-highlight' : 'is-alert')}>
            <span className="sml-callout-label">支配关系状态</span>
            <span className="sml-callout-val" data-testid="pareto-status">{state.onFrontier ? '位于前沿' : '被既有方案支配'}</span>
            <span className="sml-callout-sub">
              {state.onFrontier
                ? `支配 ${state.dominatesList.length} 个既有方案`
                : `被 ${state.dominatedBy.map((p) => p.id).join('、')} 支配`}
            </span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">参考区前沿方案数</span>
            <span className="sml-callout-val">{state.frontierCountWithinRefs} 个</span>
            <span className="sml-callout-sub">人均成本 {state.custom.unitCostPerPerson} 元/人</span>
          </div>
        </div>

        <div className="sml-canvas-wrap">
          <svg className="sml-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="总成本与有效覆盖人数的帕累托前沿散点图">
            <defs>
              <filter id="sml-glow-primary" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* 满足两条参考线的左上参考区 */}
            <rect
              x={pad.left}
              y={pad.top}
              width={Math.max(0, budgetX - pad.left)}
              height={Math.max(0, targetY - pad.top)}
              fill="var(--primary)"
              opacity="0.065"
            />

            {/* 被支配区阴影 */}
            <path d={dominatedAreaPath} fill="#c2410c" opacity="0.08" />

            {/* 网格线与刻度 */}
            {[1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500].map((c) => (
              <g key={c}>
                <line x1={xOf(c)} y1={pad.top} x2={xOf(c)} y2={pad.top + plotH} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={xOf(c)} y={H - 18} textAnchor="middle" className="sml-tick-label">{c}</text>
              </g>
            ))}
            {[300, 450, 600, 750, 900].map((cov) => (
              <g key={cov}>
                <line x1={pad.left} y1={yOf(cov)} x2={pad.left + plotW} y2={yOf(cov)} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={pad.left - 8} y={yOf(cov) + 4} textAnchor="end" className="sml-tick-label">{cov}</text>
              </g>
            ))}

            {/* 坐标轴 */}
            <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="var(--border-strong)" strokeWidth="1.2" />
            <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="var(--border-strong)" strokeWidth="1.2" />
            <text x={pad.left + plotW / 2} y={H - 2} textAnchor="middle" className="sml-axis-label">总成本（元，越低越省）</text>
            <text x={16} y={pad.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 16 ${pad.top + plotH / 2})`} className="sml-axis-label">有效覆盖人数（人）</text>

            {/* 参考线：预算上限 & 覆盖下限 */}
            <line x1={budgetX} y1={pad.top} x2={budgetX} y2={pad.top + plotH} stroke="var(--primary)" strokeWidth="1.4" strokeDasharray="5 4" opacity="0.7" />
            <text x={budgetX > pad.left + plotW - 115 ? budgetX - 6 : budgetX + 6} y={pad.top + plotH - 26} textAnchor={budgetX > pad.left + plotW - 115 ? 'end' : 'start'} className="sml-point-label">预算线 {state.custom.budgetLimit} 元</text>
            <line x1={pad.left} y1={targetY} x2={pad.left + plotW} y2={targetY} stroke="#6366f1" strokeWidth="1.4" strokeDasharray="5 4" opacity="0.75" />
            <text x={pad.left + plotW - 4} y={targetY - 6} textAnchor="end" className="sml-point-label">覆盖参考 {state.custom.minCoverage} 人</text>

            {/* 帕累托前沿折线 */}
            <path d={frontierPath} fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" filter="url(#sml-glow-primary)" />

            {/* 既有被支配方案 */}
            {state.baseDominated.map((p) => (
              <g key={p.id} onMouseEnter={() => setHoverId(p.id)} onMouseLeave={() => setHoverId(null)} style={{ cursor: 'pointer' }}>
                <circle cx={xOf(p.cost)} cy={yOf(p.coverage)} r="5.5" fill="var(--surface)" stroke="var(--muted)" strokeWidth="1.8" />
                <text x={xOf(p.cost) + 8} y={yOf(p.coverage) + 4} className="sml-tick-label">{p.id}</text>
              </g>
            ))}

            {/* 既有帕累托前沿方案 */}
            {state.baseFrontier.map((p) => (
              <g key={p.id} onMouseEnter={() => setHoverId(p.id)} onMouseLeave={() => setHoverId(null)} style={{ cursor: 'pointer' }}>
                <circle cx={xOf(p.cost)} cy={yOf(p.coverage)} r="6" fill="var(--primary)" stroke="var(--surface)" strokeWidth="2" />
                <text x={xOf(p.cost) - 8} y={yOf(p.coverage) - 9} textAnchor="end" className="sml-point-label">{p.id}</text>
              </g>
            ))}

            {/* 对照快照点与连接线 */}
            {snapState && (
              <g opacity="0.75">
                <line
                  x1={xOf(snapState.custom.cost)}
                  y1={yOf(snapState.custom.coverage)}
                  x2={xOf(state.custom.cost)}
                  y2={yOf(state.custom.coverage)}
                  stroke="var(--muted)"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle cx={xOf(snapState.custom.cost)} cy={yOf(snapState.custom.coverage)} r="7" fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="3 2" />
                <text
                  x={xOf(snapState.custom.cost) > pad.left + plotW - 110 ? xOf(snapState.custom.cost) - 12 : xOf(snapState.custom.cost) + 12}
                  y={Math.min(yOf(snapState.custom.coverage) + 18, pad.top + plotH - 18)}
                  textAnchor={xOf(snapState.custom.cost) > pad.left + plotW - 110 ? 'end' : 'start'}
                  className="sml-tick-label"
                  style={{ paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 4, strokeLinejoin: 'round' }}
                >对照方案</text>
              </g>
            )}

            {/* 当前手动方案点 */}
            <g onMouseEnter={() => setHoverId('CUSTOM')} onMouseLeave={() => setHoverId(null)} style={{ cursor: 'pointer' }}>
              <circle
                cx={xOf(state.custom.cost)}
                cy={yOf(state.custom.coverage)}
                r="12"
                fill={state.onFrontier ? 'var(--primary)' : '#c2410c'}
                opacity="0.18"
              />
              <circle
                cx={xOf(state.custom.cost)}
                cy={yOf(state.custom.coverage)}
                r="7.2"
                fill={state.onFrontier ? 'var(--primary)' : '#c2410c'}
                stroke="var(--surface)"
                strokeWidth="2.4"
              />
              <text
                x={xOf(state.custom.cost) > pad.left + plotW - 110 ? xOf(state.custom.cost) - 14 : xOf(state.custom.cost) + 14}
                y={Math.max(yOf(state.custom.coverage) - 14, pad.top + 16)}
                textAnchor={xOf(state.custom.cost) > pad.left + plotW - 110 ? 'end' : 'start'}
                className="sml-point-label"
                style={{ paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 4, strokeLinejoin: 'round' }}
              >
                当前方案
              </text>
            </g>

            {/* 区域文字提示 */}
            <text x={pad.left + plotW - 10} y={pad.top + plotH - 12} textAnchor="end" className="sml-tick-label">
              阴影区：被前沿方案支配
            </text>
          </svg>
        </div>

        {hoveredPlan && (
          <div className="sml-subpanel">
            <p className="sml-subpanel-title">
              {hoveredPlan.name}
              <span>成本 {hoveredPlan.cost} 元 · 覆盖 {hoveredPlan.coverage} 人</span>
            </p>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{hoveredPlan.note}</div>
          </div>
        )}

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'var(--primary)', borderRadius: '50%' }} />既有前沿方案（不被支配）</span>
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'var(--surface)', border: '2px solid var(--muted)', borderRadius: '50%' }} />被支配方案</span>
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: '#c2410c', borderRadius: '50%' }} />当前方案（橙色＝被支配）</span>
          <span className="sml-legend-item"><i className="sml-swatch-dashed" />预算/覆盖参考线与对照快照</span>
        </div>
      </section>

      <aside className="sml-deck-card" aria-label="帕累托实验参数控制">
        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>预设场景</h3></div>
          <div className="sml-preset-row">
            {PARETO_PRESETS.map((preset) => (
              <button key={preset.id} type="button" className="sml-preset-btn" onClick={() => setParams({ ...preset.params })}>
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>资源配置参数</h3></div>
          <div className="sml-sliders">
            <SliderField id="pareto-water" label="补水点数（180 元/处）" value={params.waterStations} min={2} max={12} unit=" 处" onChange={(v) => updateParam('waterStations', v)} />
            <SliderField id="pareto-tents" label="遮阳棚数（260 元/顶）" value={params.shadeTents} min={1} max={10} unit=" 顶" onChange={(v) => updateParam('shadeTents', v)} />
            <SliderField id="pareto-vol" label="巡回志愿组（120 元/组）" value={params.volunteerTeams} min={1} max={8} unit=" 组" onChange={(v) => updateParam('volunteerTeams', v)} />
            <SliderField id="pareto-budget" label="预算参考线" value={params.budgetLimit} min={1200} max={4600} step={100} unit=" 元" onChange={(v) => updateParam('budgetLimit', v)} />
            <SliderField id="pareto-mincov" label="覆盖人数参考线" value={params.minCoverage} min={250} max={900} step={25} unit=" 人" onChange={(v) => updateParam('minCoverage', v)} />
          </div>
          <div className="sml-actions-row">
            <button
              type="button"
              className={'sml-btn ' + (snapshot ? '' : 'sml-btn-primary')}
              onClick={() => setSnapshot(snapshot ? null : { ...params })}
            >
              {snapshot ? '清除对照快照' : '设为对照快照'}
            </button>
            <button type="button" className="sml-btn" onClick={() => { setParams({ ...PARETO_DEFAULT_PARAMS }); setSnapshot(null) }}>
              恢复初始
            </button>
          </div>
          {snapState && (
            <p className="sml-snapshot-note">
              对照快照：{snapState.custom.cost} 元 / {snapState.custom.coverage} 人（当前差值：{state.custom.cost - snapState.custom.cost >= 0 ? '+' : ''}{state.custom.cost - snapState.custom.cost} 元，{state.custom.coverage - snapState.custom.coverage >= 0 ? '+' : ''}{state.custom.coverage - snapState.custom.coverage} 人）
            </p>
          )}
        </div>

        <LabGuidanceSection labId="pareto" />
      </aside>
    </div>
  )
}

// ============================================================================
// 微实验 2：抽样偏差与辛普森悖论反转
// ============================================================================
function SimpsonLab() {
  const [params, setParams] = useState(() => ({ ...SIMPSON_DEFAULT_PARAMS }))
  const [snapshot, setSnapshot] = useState(null)

  const state = useMemo(() => evaluateSimpsonState(params), [params])
  const snapState = useMemo(() => (snapshot ? evaluateSimpsonState(snapshot) : null), [snapshot])

  const updateParam = (key, val) => setParams((prev) => ({ ...prev, [key]: val }))

  const W = 640
  const H = 344
  const xStart = 112
  const xEnd = 604
  const barW = xEnd - xStart
  const xRate = (pct) => xStart + (pct / 100) * barW

  const groups = [
    { key: 'base', label: '基础班（组内）', a: state.rates.baseA, b: state.rates.baseB, diff: state.diffs.base, y: 34 },
    { key: 'adv', label: '进阶班（组内）', a: state.rates.advA, b: state.rates.advB, diff: state.diffs.adv, y: 102 },
    { key: 'all', label: '合并总计（加权）', a: state.rates.combinedA, b: state.rates.combinedB, diff: state.diffs.combined, y: 174 },
  ]

  const bannerText = state.paradoxDirection === 'B-in-groups-A-overall'
    ? `每组内部 B 均高于 A（基础班 +${state.diffs.base} 个百分点、进阶班 +${state.diffs.adv} 个百分点），但合并总计 A 比 B 高 ${Math.abs(state.diffs.combined)} 个百分点。`
    : state.paradoxDirection === 'A-in-groups-B-overall'
      ? `每组内部 A 均高于 B（基础班 ${state.diffs.base} 个百分点、进阶班 ${state.diffs.adv} 个百分点），但合并总计 B 比 A 高 ${state.diffs.combined} 个百分点。`
      : '当前分组大小关系与合并总计方向一致（未发生辛普森悖论反转）。'

  return (
    <div className="sml-workspace" data-lab="simpson">
      <section className="sml-stage-card" aria-label="辛普森悖论反转交互画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">阅读打卡方案 A vs B · 分组达标率与加权总计</h2>
            <p className="sml-stage-sub">教学模拟 / 示例数据 · 总样本量各 200 人 · 拖动两方案中进阶班占比，实时观察分组加权反转（又称辛普森悖论）与加权支点移动</p>
          </div>
        </div>

        <div className="sml-callout-strip">
          <div className="sml-callout">
            <span className="sml-callout-label">基础班差值（B − A）</span>
            <span className="sml-callout-val">{state.diffs.base >= 0 ? '+' : ''}{state.diffs.base} 个百分点</span>
            <span className="sml-callout-sub">A {state.rates.baseA}% · B {state.rates.baseB}%</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">进阶班差值（B − A）</span>
            <span className="sml-callout-val">{state.diffs.adv >= 0 ? '+' : ''}{state.diffs.adv} 个百分点</span>
            <span className="sml-callout-sub">A {state.rates.advA}% · B {state.rates.advB}%</span>
          </div>
          <div className={'sml-callout ' + (state.isParadox ? 'is-alert' : 'is-highlight')}>
            <span className="sml-callout-label">合并总计（B − A）</span>
            <span className="sml-callout-val" data-testid="simpson-combined-diff">{state.diffs.combined >= 0 ? '+' : ''}{state.diffs.combined} 个百分点</span>
            <span className="sml-callout-sub">A {state.rates.combinedA}% · B {state.rates.combinedB}%</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">样本结构差距</span>
            <span className="sml-callout-val">{Math.abs(state.shares.shareA2 - state.shares.shareB2)} 个百分点</span>
            <span className="sml-callout-sub">
              {state.flipThresholdB2 !== null ? `B 进阶占比≈${state.flipThresholdB2}% 打平` : '当前参数下无打平点'}
            </span>
          </div>
        </div>

        <div className="sml-canvas-wrap">
          <svg className="sml-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="分组达标率条形图与加权支点图">
            {/* 0% - 100% 参考网格 */}
            {[0, 20, 40, 60, 80, 100].map((pct) => (
              <g key={pct}>
                <line x1={xRate(pct)} y1={16} x2={xRate(pct)} y2={314} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={xRate(pct)} y={332} textAnchor="middle" className="sml-tick-label">{pct}%</text>
              </g>
            ))}

            {/* 分组 + 合并条形图 */}
            {groups.map((g) => (
              <g key={g.key}>
                <text x={xStart - 10} y={g.y + 18} textAnchor="end" className="sml-axis-label">{g.label}</text>
                {/* 方案 A 条 */}
                <rect x={xStart} y={g.y} width={Math.max(2, (g.a / 100) * barW)} height="14" rx="4" fill="var(--primary)" opacity={g.key === 'all' ? 1 : 0.86} />
                <text x={xRate(g.a) + 6} y={g.y + 11} className="sml-point-label">A {g.a}%</text>
                {/* 方案 B 条 */}
                <rect x={xStart} y={g.y + 18} width={Math.max(2, (g.b / 100) * barW)} height="14" rx="4" fill="#c2410c" opacity={g.key === 'all' ? 1 : 0.86} />
                <text x={xRate(g.b) + 6} y={g.y + 29} className="sml-point-label">B {g.b}%</text>
              </g>
            ))}

            {/* 对照快照：合并总计虚线标 */}
            {snapState && (
              <g opacity="0.72">
                <line x1={xRate(snapState.rates.combinedA)} y1={170} x2={xRate(snapState.rates.combinedA)} y2={208} stroke="var(--primary)" strokeWidth="2" strokeDasharray="3 2" />
                <line x1={xRate(snapState.rates.combinedB)} y1={170} x2={xRate(snapState.rates.combinedB)} y2={208} stroke="#c2410c" strokeWidth="2" strokeDasharray="3 2" />
              </g>
            )}

            {/* 加权支点图（杠杆几何直觉） */}
            <line x1={padLeftSafe(xStart)} y1={232} x2={xEnd} y2={232} stroke="var(--border-strong)" strokeWidth="1" />
            <text x={xStart - 10} y={260} textAnchor="end" className="sml-axis-label">方案 A 支点</text>
            <line x1={xRate(state.rates.baseA)} y1={256} x2={xRate(state.rates.advA)} y2={256} stroke="var(--primary)" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
            <circle cx={xRate(state.rates.baseA)} cy={256} r={3.5 + state.shares.wA1 * 4.5} fill="var(--primary)" opacity="0.85" />
            <circle cx={xRate(state.rates.advA)} cy={256} r={3.5 + state.shares.wA2 * 4.5} fill="var(--primary)" />
            <polygon
              points={`${xRate(state.rates.combinedA)},258 ${xRate(state.rates.combinedA) - 6},269 ${xRate(state.rates.combinedA) + 6},269`}
              fill="var(--primary)"
            />

            <text x={xStart - 10} y={297} textAnchor="end" className="sml-axis-label">方案 B 支点</text>
            <line x1={xRate(state.rates.baseB)} y1={293} x2={xRate(state.rates.advB)} y2={293} stroke="#c2410c" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
            <circle cx={xRate(state.rates.baseB)} cy={293} r={3.5 + state.shares.wB1 * 4.5} fill="#c2410c" opacity="0.85" />
            <circle cx={xRate(state.rates.advB)} cy={293} r={3.5 + state.shares.wB2 * 4.5} fill="#c2410c" />
            <polygon
              points={`${xRate(state.rates.combinedB)},295 ${xRate(state.rates.combinedB) - 6},306 ${xRate(state.rates.combinedB) + 6},306`}
              fill="#c2410c"
            />
          </svg>
        </div>

        <div className={'sml-paradox-banner ' + (state.isParadox ? 'is-paradox' : '')} data-testid="simpson-paradox-banner">
          <span className="sml-paradox-tag">{state.isParadox ? '辛普森悖论反转' : '方向一致'}</span>
          <span>{bannerText}</span>
        </div>

        {/* 样本构成双条带 */}
        <div className="sml-subpanel">
          <p className="sml-subpanel-title">
            200 人样本构成（左：基础班 · 右：进阶班）
            <span>圆点半径与支点位置均由组内占比决定</span>
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 52, fontWeight: 600 }}>方案 A</span>
              <div style={{ flex: 1, height: 18, borderRadius: 6, overflow: 'hidden', display: 'flex', border: '1px solid var(--border)' }}>
                <div style={{ width: `${state.shares.shareA1}%`, background: 'color-mix(in srgb, var(--primary) 35%, var(--surface))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>
                  {state.shares.shareA1 >= 18 ? `基础 ${state.counts.nA1}人` : ''}
                </div>
                <div style={{ width: `${state.shares.shareA2}%`, background: 'var(--primary)', color: 'var(--on-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600 }}>
                  {state.shares.shareA2 >= 18 ? `进阶 ${state.counts.nA2}人 (${state.shares.shareA2}%)` : ''}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 52, fontWeight: 600 }}>方案 B</span>
              <div style={{ flex: 1, height: 18, borderRadius: 6, overflow: 'hidden', display: 'flex', border: '1px solid var(--border)' }}>
                <div style={{ width: `${state.shares.shareB1}%`, background: 'color-mix(in srgb, #c2410c 26%, var(--surface))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>
                  {state.shares.shareB1 >= 18 ? `基础 ${state.counts.nB1}人 (${state.shares.shareB1}%)` : ''}
                </div>
                <div style={{ width: `${state.shares.shareB2}%`, background: '#c2410c', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600 }}>
                  {state.shares.shareB2 >= 18 ? `进阶 ${state.counts.nB2}人` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: 'var(--primary)' }} />方案 A</span>
          <span className="sml-legend-item"><i className="sml-swatch" style={{ background: '#c2410c' }} />方案 B</span>
          <span className="sml-legend-item">▲ 三角支点 = 按人数占比加权后的合并总达标率</span>
        </div>
      </section>

      <aside className="sml-deck-card" aria-label="辛普森悖论参数控制">
        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>预设对照</h3></div>
          <div className="sml-preset-row">
            {SIMPSON_PRESETS.map((preset) => (
              <button key={preset.id} type="button" className="sml-preset-btn" onClick={() => setParams({ ...preset.params })}>
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sml-deck-section">
          <div className="sml-deck-head"><h3>样本权重与分组达标率</h3></div>
          <div className="sml-sliders">
            <SliderField id="simpson-share-a2" label="方案 A · 进阶班占比" value={params.shareA2} min={5} max={95} unit="%" onChange={(v) => updateParam('shareA2', v)} />
            <SliderField id="simpson-share-b2" label="方案 B · 进阶班占比" value={params.shareB2} min={5} max={95} unit="%" onChange={(v) => updateParam('shareB2', v)} />
            <SliderField id="simpson-base-a" label="基础班 · 方案 A 达标率" value={params.rateBaseA} min={10} max={85} unit="%" onChange={(v) => updateParam('rateBaseA', v)} />
            <SliderField id="simpson-base-b" label="基础班 · 方案 B 达标率" value={params.rateBaseB} min={10} max={85} unit="%" onChange={(v) => updateParam('rateBaseB', v)} />
            <SliderField id="simpson-adv-a" label="进阶班 · 方案 A 达标率" value={params.rateAdvA} min={25} max={98} unit="%" onChange={(v) => updateParam('rateAdvA', v)} />
            <SliderField id="simpson-adv-b" label="进阶班 · 方案 B 达标率" value={params.rateAdvB} min={25} max={98} unit="%" onChange={(v) => updateParam('rateAdvB', v)} />
          </div>
          <div className="sml-actions-row">
            <button
              type="button"
              className={'sml-btn ' + (snapshot ? '' : 'sml-btn-primary')}
              onClick={() => setSnapshot(snapshot ? null : { ...params })}
            >
              {snapshot ? '清除对照快照' : '设为对照快照'}
            </button>
            <button type="button" className="sml-btn" onClick={() => { setParams({ ...SIMPSON_DEFAULT_PARAMS }); setSnapshot(null) }}>
              恢复初始
            </button>
          </div>
          {snapState && (
            <p className="sml-snapshot-note">
              对照快照合并总计：A {snapState.rates.combinedA}% vs B {snapState.rates.combinedB}%（{snapState.isParadox ? '曾触发反转' : '方向一致'}）
            </p>
          )}
        </div>

        <LabGuidanceSection labId="simpson" />
      </aside>
    </div>
  )
}

function padLeftSafe(x) {
  return Math.max(0, x - 90)
}

// ============================================================================
// 微实验 3：双波相位叠加与容量受限 Logistic 增长
// ============================================================================
function WaveGrowthLab() {
  const [subMode, setSubMode] = useState('wave')
  const [waveParams, setWaveParams] = useState(() => ({ ...WAVE_DEFAULT_PARAMS }))
  const [waveSnap, setWaveSnap] = useState(null)
  const [logParams, setLogParams] = useState(() => ({ ...LOGISTIC_DEFAULT_PARAMS }))
  const [logSnap, setLogSnap] = useState(null)
  const [hoverIdx, setHoverIdx] = useState(null)

  const waveState = useMemo(() => evaluateWaveState(waveParams), [waveParams])
  const waveSnapState = useMemo(() => (waveSnap ? evaluateWaveState(waveSnap) : null), [waveSnap])
  const logState = useMemo(() => evaluateLogisticState(logParams), [logParams])
  const logSnapState = useMemo(() => (logSnap ? evaluateLogisticState(logSnap) : null), [logSnap])

  const W = 640
  const H = subMode === 'wave' ? 344 : 268
  const pad = { left: 54, right: 20, top: 22, bottom: 38 }
  const plotW = W - pad.left - pad.right
  const plotH = H - pad.top - pad.bottom

  const renderWaveCanvas = () => {
    const yBound = Math.max(2.5, Math.ceil((waveState.summary.envelopeMax + 0.4) * 2) / 2)
    const xOf = (t) => pad.left + (t / waveState.horizon) * plotW
    const yOf = (y) => pad.top + ((yBound - y) / (2 * yBound)) * plotH

    const buildPath = (key, pts = waveState.points) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.t).toFixed(1)},${yOf(p[key]).toFixed(1)}`).join(' ')

    const hovered = hoverIdx !== null ? waveState.points[hoverIdx] : null

    return (
      <>
        <div className="sml-callout-strip">
          <div className="sml-callout is-highlight">
            <span className="sml-callout-label">合成波最高峰值</span>
            <span className="sml-callout-val" data-testid="wave-peak">{waveState.summary.maxSum}</span>
            <span className="sml-callout-sub">出现时刻 t = {waveState.summary.peakTime} h</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">两波振幅之和（最高可达）</span>
            <span className="sml-callout-val">±{waveState.summary.envelopeMax}</span>
            <span className="sml-callout-sub">最小振幅差 {waveState.summary.envelopeMin}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">峰值 / 振幅之和</span>
            <span className="sml-callout-val">{Math.round(waveState.summary.interferenceRatio * 100)}%</span>
            <span className="sml-callout-sub">{waveState.summary.samePeriod ? '同周期稳态叠加' : '周期相近时的起伏演化'}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">当前相位差 Δφ</span>
            <span className="sml-callout-val">{waveState.params.phaseDeg}°</span>
            <span className="sml-callout-sub">T₁={waveState.params.period1}h · T₂={waveState.params.period2}h</span>
          </div>
        </div>

        <div className="sml-canvas-wrap">
          <svg
            className="sml-svg"
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="双周期波叠加干涉图"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const relX = ((e.clientX - rect.left) / rect.width) * W
              const frac = (relX - pad.left) / plotW
              if (frac < 0 || frac > 1) return setHoverIdx(null)
              setHoverIdx(Math.round(frac * (waveState.points.length - 1)))
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <filter id="sml-glow-wave" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* 网格 */}
            {[0, 12, 24, 36, 48].map((t) => (
              <g key={t}>
                <line x1={xOf(t)} y1={pad.top} x2={xOf(t)} y2={pad.top + plotH} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={xOf(t)} y={H - 14} textAnchor="middle" className="sml-tick-label">{t}h</text>
              </g>
            ))}
            {[-yBound, -yBound / 2, 0, yBound / 2, yBound].map((v) => (
              <g key={v}>
                <line x1={pad.left} y1={yOf(v)} x2={pad.left + plotW} y2={yOf(v)} stroke={v === 0 ? 'var(--border-strong)' : 'var(--border)'} strokeDasharray={v === 0 ? undefined : '3 4'} />
                <text x={pad.left - 8} y={yOf(v) + 4} textAnchor="end" className="sml-tick-label">{v.toFixed(1)}</text>
              </g>
            ))}

            {/* 理论包络线 */}
            <line x1={pad.left} y1={yOf(waveState.summary.envelopeMax)} x2={pad.left + plotW} y2={yOf(waveState.summary.envelopeMax)} stroke="var(--primary)" strokeDasharray="4 4" opacity="0.35" />
            <line x1={pad.left} y1={yOf(-waveState.summary.envelopeMax)} x2={pad.left + plotW} y2={yOf(-waveState.summary.envelopeMax)} stroke="var(--primary)" strokeDasharray="4 4" opacity="0.35" />

            {/* 分波 y1 与 y2 */}
            <path d={buildPath('y1')} fill="none" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.72" />
            <path d={buildPath('y2')} fill="none" stroke="#7c3aed" strokeWidth="1.5" strokeDasharray="2 3" opacity="0.72" />

            {/* 快照对照合成波 */}
            {waveSnapState && (
              <path d={buildPath('ySum', waveSnapState.points)} fill="none" stroke="var(--muted)" strokeWidth="1.8" strokeDasharray="5 4" opacity="0.65" />
            )}

            {/* 主合成波 y1 + y2 */}
            <path d={buildPath('ySum')} fill="none" stroke="var(--primary)" strokeWidth="2.8" strokeLinecap="round" filter="url(#sml-glow-wave)" />

            {/* 悬停十字准星 */}
            {hovered && (
              <g>
                <line x1={xOf(hovered.t)} y1={pad.top} x2={xOf(hovered.t)} y2={pad.top + plotH} stroke="var(--primary)" strokeDasharray="3 3" opacity="0.7" />
                <circle cx={xOf(hovered.t)} cy={yOf(hovered.ySum)} r="5" fill="var(--primary)" stroke="var(--surface)" strokeWidth="2" />
                <text x={Math.min(xOf(hovered.t) + 8, W - 150)} y={pad.top + 14} className="sml-point-label">
                  t={hovered.t}h · 合成 {hovered.ySum.toFixed(2)}
                </text>
              </g>
            )}
          </svg>
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: 'var(--primary)' }} />合成波 y₁ + y₂</span>
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: '#0284c7' }} />分波 1 (T₁={waveState.params.period1}h)</span>
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: '#7c3aed' }} />分波 2 (T₂={waveState.params.period2}h, Δφ={waveState.params.phaseDeg}°)</span>
        </div>
      </>
    )
  }

  const renderLogisticCanvas = () => {
    const yMax = Math.max(logState.params.K * 1.45, logState.summary.maxVal * 1.1)
    const xOf = (t) => pad.left + (t / logState.params.steps) * plotW
    const yOf = (val) => pad.top + plotH - (Math.min(val, yMax) / yMax) * plotH

    const logPath = logState.series.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.t).toFixed(1)},${yOf(p.logistic).toFixed(1)}`).join(' ')
    const expPts = logState.series.filter((p) => p.exponential <= yMax * 1.02)
    const expPath = expPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.t).toFixed(1)},${yOf(p.exponential).toFixed(1)}`).join(' ')
    const snapPath = logSnapState
      ? logSnapState.series.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(Math.min(p.t, logState.params.steps)).toFixed(1)},${yOf(p.logistic).toFixed(1)}`).join(' ')
      : ''

    // 分叉迷你图坐标
    const bW = 580
    const bH = 148
    const bx = (rVal) => 36 + ((rVal - 1.4) / (2.85 - 1.4)) * (bW - 52)
    const by = (ratio) => bH - 18 - (ratio / 1.45) * (bH - 28)

    return (
      <>
        <div className="sml-callout-strip">
          <div className="sml-callout is-highlight">
            <span className="sml-callout-label">演化形态区间</span>
            <span className="sml-callout-val" style={{ fontSize: 13.5 }} data-testid="logistic-regime">{logState.regime.label}</span>
            <span className="sml-callout-sub">当前每步增长系数 r = {logState.params.r}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">末期规模 N({logState.params.steps})</span>
            <span className="sml-callout-val" data-testid="logistic-final">{logState.summary.finalValue}</span>
            <span className="sml-callout-sub">占容纳量 K 的 {logState.summary.finalRatioPct}%</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">后 10 步振幅</span>
            <span className="sml-callout-val">{logState.summary.tailSwing}</span>
            <span className="sml-callout-sub">{logState.params.r <= 1.0 ? '单调趋近稳定' : logState.params.r <= 2.0 ? (logState.summary.tailSwing / logState.params.K < 0.01 ? '已趋于稳定' : '阻尼衰减中') : '交替振荡/波动（高中拓展）'}</span>
          </div>
          <div className="sml-callout">
            <span className="sml-callout-label">环境容纳量 K</span>
            <span className="sml-callout-val">{logState.params.K}</span>
            <span className="sml-callout-sub">初值 N₀ = {logState.params.n0}</span>
          </div>
        </div>

        <div className="sml-canvas-wrap">
          <svg className="sml-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="容量受限 Logistic 增长与指数增长对照图">
            {[0, Math.round(logState.params.steps / 2), logState.params.steps].map((t) => (
              <g key={t}>
                <line x1={xOf(t)} y1={pad.top} x2={xOf(t)} y2={pad.top + plotH} stroke="var(--border)" strokeDasharray="3 4" />
                <text x={xOf(t)} y={H - 12} textAnchor="middle" className="sml-tick-label">t={t}</text>
              </g>
            ))}
            {[0, Math.round(logState.params.K * 0.5), logState.params.K].map((v) => (
              <g key={v}>
                <line x1={pad.left} y1={yOf(v)} x2={pad.left + plotW} y2={yOf(v)} stroke={v === logState.params.K ? 'var(--primary)' : 'var(--border)'} strokeDasharray="4 4" opacity={v === logState.params.K ? 0.65 : 1} />
                <text x={pad.left - 8} y={yOf(v) + 4} textAnchor="end" className="sml-tick-label">{v}</text>
              </g>
            ))}
            <text x={pad.left + 8} y={pad.top + 12} textAnchor="start" className="sml-point-label">虚线：容纳量 K = {logState.params.K}</text>

            {/* 无界指数增长对照 */}
            {expPath && <path d={expPath} fill="none" stroke="#c2410c" strokeWidth="1.8" strokeDasharray="5 4" opacity="0.82" />}

            {/* 快照对照 */}
            {snapPath && <path d={snapPath} fill="none" stroke="var(--muted)" strokeWidth="1.8" strokeDasharray="4 3" opacity="0.65" />}

            {/* Logistic 曲线与节点 */}
            <path d={logPath} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" />
            {logState.series.map((p) => (
              <circle key={p.t} cx={xOf(p.t)} cy={yOf(p.logistic)} r="3.1" fill="var(--primary)" stroke="var(--surface)" strokeWidth="1.2" />
            ))}
          </svg>
        </div>

        {/* 确定性分叉扫频条 */}
        <div className="sml-subpanel">
          <p className="sml-subpanel-title">
            稳态交替振荡全景条（高中拓展 · r ∈ [1.4, 2.85] · r 越大，长期数量从稳定变成来回跳，最后变得没有规律）
            <span>竖线指示当前 r = {logState.params.r}</span>
          </p>
          <svg className="sml-svg" viewBox={`0 0 ${bW} ${bH}`} role="img" aria-label="Logistic 方程随增长率 r 变化的稳态分叉图">
            <line x1={36} y1={by(1)} x2={bW - 16} y2={by(1)} stroke="var(--border-strong)" strokeDasharray="3 3" />
            <text x={30} y={by(1) + 4} textAnchor="end" className="sml-tick-label">1.0</text>
            {[1.5, 2.0, 2.45, 2.8].map((rv) => (
              <text key={rv} x={bx(rv)} y={bH - 3} textAnchor="middle" className="sml-tick-label">r={rv}</text>
            ))}
            {logState.bifurcationDots.map((d, i) => (
              <circle key={i} cx={bx(d.r)} cy={by(d.ratio)} r="1.45" fill="var(--primary)" opacity="0.72" />
            ))}
            {logState.params.r >= 1.4 && (
              <line x1={bx(logState.params.r)} y1={6} x2={bx(logState.params.r)} y2={bH - 16} stroke="#c2410c" strokeWidth="2" />
            )}
          </svg>
        </div>

        <div className="sml-legend-row">
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: 'var(--primary)' }} />有上限的增长（S 型与波动）</span>
          <span className="sml-legend-item"><i className="sml-swatch-line" style={{ background: '#c2410c' }} />无上限指数增长对照 N₀(1+r)^t</span>
        </div>
      </>
    )
  }

  return (
    <div className="sml-workspace" data-lab="wave-growth">
      <section className="sml-stage-card" aria-label="双波叠加与有上限增长交互画布">
        <div className="sml-stage-top">
          <div>
            <h2 className="sml-stage-title">{subMode === 'wave' ? '双周期波相位叠加干涉' : '有上限的增长（S 型与波动）'}</h2>
            <p className="sml-stage-sub">
              {subMode === 'wave'
                ? '教学模拟 / 示例数据 · y(t) = A₁ sin(2πt/T₁) + A₂ sin(2πt/T₂ + Δφ) · Δφ 为角度相位差（不同于知识卡中的时间平移）'
                : '教学模拟 / 示例数据 · N(t+1) = N(t) + r·N(t)·(1 − N(t)/K) · r 为每步增长系数（不同于知识卡增长倍数），观察平稳饱和到交替振荡（高中拓展）'}
            </p>
          </div>
          <div className="sml-submode-tabs" role="tablist" aria-label="演化模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'wave'}
              className={'sml-submode-btn ' + (subMode === 'wave' ? 'is-active' : '')}
              onClick={() => { setSubMode('wave'); setHoverIdx(null) }}
            >
              双波相位叠加
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'logistic'}
              className={'sml-submode-btn ' + (subMode === 'logistic' ? 'is-active' : '')}
              onClick={() => { setSubMode('logistic'); setHoverIdx(null) }}
            >
              有上限的增长（S 型与波动）
            </button>
          </div>
        </div>

        {subMode === 'wave' ? renderWaveCanvas() : renderLogisticCanvas()}
      </section>

      <aside className="sml-deck-card" aria-label="波动与增长参数控制">
        {subMode === 'wave' ? (
          <>
            <div className="sml-deck-section">
              <div className="sml-deck-head"><h3>干涉预设</h3></div>
              <div className="sml-preset-row">
                {WAVE_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" className="sml-preset-btn" onClick={() => setWaveParams({ ...preset.params })}>
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="sml-deck-section">
              <div className="sml-deck-head"><h3>双波参数</h3></div>
              <div className="sml-sliders">
                <SliderField id="wave-amp1" label="分波 1 振幅 A₁" value={waveParams.amp1} min={0.3} max={2.0} step={0.1} onChange={(v) => setWaveParams((p) => ({ ...p, amp1: v }))} />
                <SliderField id="wave-p1" label="分波 1 周期 T₁" value={waveParams.period1} min={4} max={18} step={0.2} unit=" h" onChange={(v) => setWaveParams((p) => ({ ...p, period1: v }))} />
                <SliderField id="wave-amp2" label="分波 2 振幅 A₂" value={waveParams.amp2} min={0.3} max={2.0} step={0.1} onChange={(v) => setWaveParams((p) => ({ ...p, amp2: v }))} />
                <SliderField id="wave-p2" label="分波 2 周期 T₂" value={waveParams.period2} min={4} max={18} step={0.2} unit=" h" onChange={(v) => setWaveParams((p) => ({ ...p, period2: v }))} />
                <SliderField id="wave-phase" label="相位差 Δφ" value={waveParams.phaseDeg} min={0} max={360} step={5} unit="°" onChange={(v) => setWaveParams((p) => ({ ...p, phaseDeg: v }))} />
              </div>
              <div className="sml-actions-row">
                <button type="button" className={'sml-btn ' + (waveSnap ? '' : 'sml-btn-primary')} onClick={() => setWaveSnap(waveSnap ? null : { ...waveParams })}>
                  {waveSnap ? '清除对照快照' : '设为对照快照'}
                </button>
                <button type="button" className="sml-btn" onClick={() => { setWaveParams({ ...WAVE_DEFAULT_PARAMS }); setWaveSnap(null) }}>
                  恢复初始
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="sml-deck-section">
              <div className="sml-deck-head"><h3>增长区间预设</h3></div>
              <div className="sml-preset-row">
                {LOGISTIC_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" className="sml-preset-btn" onClick={() => setLogParams({ ...preset.params })}>
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="sml-deck-section">
              <div className="sml-deck-head"><h3>有上限增长参数</h3></div>
              <div className="sml-sliders">
                <SliderField id="log-r" label="每步增长系数 r" value={logParams.r} min={0.1} max={2.85} step={0.05} onChange={(v) => setLogParams((p) => ({ ...p, r: v }))} />
                <SliderField id="log-k" label="环境容纳量 K" value={logParams.K} min={200} max={1200} step={50} onChange={(v) => setLogParams((p) => ({ ...p, K: v, n0: Math.min(p.n0, Math.min(300, Math.floor(v * 0.9))) }))} />
                <SliderField id="log-n0" label="初始规模 N₀" value={Math.min(logParams.n0, Math.min(300, Math.floor(logParams.K * 0.9)))} min={20} max={Math.min(300, Math.floor(logParams.K * 0.9))} step={10} onChange={(v) => setLogParams((p) => ({ ...p, n0: v }))} />
                <SliderField id="log-steps" label="演化步数" value={logParams.steps} min={16} max={40} step={2} unit=" 步" onChange={(v) => setLogParams((p) => ({ ...p, steps: v }))} />
              </div>
              <div className="sml-actions-row">
                <button type="button" className={'sml-btn ' + (logSnap ? '' : 'sml-btn-primary')} onClick={() => setLogSnap(logSnap ? null : { ...logParams })}>
                  {logSnap ? '清除对照快照' : '设为对照快照'}
                </button>
                <button type="button" className="sml-btn" onClick={() => { setLogParams({ ...LOGISTIC_DEFAULT_PARAMS }); setLogSnap(null) }}>
                  恢复初始
                </button>
              </div>
            </div>
          </>
        )}

        <LabGuidanceSection labId="wave-growth" />
      </aside>
    </div>
  )
}

function LabGuidanceSection({ labId }) {
  const lab = LAB_DEFINITIONS.find((item) => item.id === labId)
  if (!lab) return null
  return (
    <>
      <div className="sml-deck-section">
        <div className="sml-deck-head"><h3>反直觉现象观察提示</h3></div>
        <ol className="sml-prompt-list">
          {lab.prompts.map((text, idx) => (
            <li key={idx}>{text}</li>
          ))}
        </ol>
      </div>
      <div className="sml-deck-section">
        <div className="sml-deck-head"><h3>关联中学知识卡</h3></div>
        <div className="sml-card-links">
          {lab.relatedCards.map((card) => (
            <a key={card.id} className="sml-card-link" href={`#/secondary/${card.id}`}>
              <span>{card.title}</span>
              <small>{card.level}知识卡 →</small>
            </a>
          ))}
        </div>
      </div>
    </>
  )
}

export default function MicroLabs({ labId = null, beyondCurriculum = false }) {
  const studentDefs = LAB_DEFINITIONS.filter((item) => STUDENT_LAB_IDS.includes(item.id))
  const initialId = STUDENT_LAB_IDS.includes(labId) ? labId : 'simpson'
  const [activeId, setActiveId] = useState(initialId)

  const selectLab = (id) => {
    setActiveId(id)
    const targetHash = '#/secondary/labs/' + id
    if (location.hash !== targetHash) {
      history.replaceState(null, '', targetHash)
    }
  }

  return (
    <main className="sml-page" aria-label="中学课标数学原理微实验室">
      <header className="sml-header">
        <div>
          <p className="sml-eyebrow">中学建模 · 课标内交互式原理微实验</p>
          <h1>课标数学原理微实验</h1>
          <p className="sml-lead">
            精选贴合初高中数学课标基础的 3 个反直觉实验——亲手拨动参数、即时观察对比变化，所有读数均为纯确定性数学计算。
          </p>
        </div>
        <div className="sml-header-badge">
          <span className="sml-header-dot" />
          3 个课标微实验 · 纯确定性计算
        </div>
      </header>

      {beyondCurriculum && (
        <div className="sow-toast" role="note">
          <span>该拓展实验超出初高中常规课标门槛，已移出中学学生常规入口；下方为你展示符合初高中基础的 3 个课标微实验。</span>
        </div>
      )}

      <div className="sml-switcher" role="tablist" aria-label="选择课标数学原理微实验">
        {studentDefs.map((lab) => {
          const active = lab.id === activeId
          return (
            <button
              key={lab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-lab-tab={lab.id}
              className={'sml-switch-card ' + (active ? 'is-active' : '')}
              onClick={() => selectLab(lab.id)}
            >
              <div className="sml-switch-thumb"><SwitchThumb id={lab.id} /></div>
              <div className="sml-switch-body">
                <span className="sml-switch-eyebrow">{lab.eyebrow}</span>
                <span className="sml-switch-title">{lab.title}</span>
                <span className="sml-switch-meta">{lab.relatedCards.map((c) => c.title).join(' · ')}</span>
              </div>
            </button>
          )
        })}
      </div>

      {activeId === 'simpson' && <SimpsonLab />}
      {activeId === 'wave-growth' && <WaveGrowthLab />}
      {activeId === 'monte-carlo' && <MonteCarloLab SliderField={SliderField} LabGuidanceSection={LabGuidanceSection} />}
    </main>
  )
}
