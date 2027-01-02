import React, { useMemo, useState } from 'react'
import { computeCompetencyRadar, radarGeometry } from './competencyRadar.js'

const SIZE = 380
const CX = 190
const CY = 184
const RADIUS = 118

function anchorFor(index) {
  if (index === 0 || index === 3) return 'middle'
  return index === 1 || index === 2 ? 'start' : 'end'
}

function labelOffset(index) {
  if (index === 1 || index === 2) return 6
  if (index === 4 || index === 5) return -6
  return 0
}

// 6 维建模能力雷达：同心六边形网格 + 松绿数据多边形 + 轴端得分胶囊；点击/聚焦任一轴展开该维的记录明细。
export function RadarChart({ radar, activeId, onSelect, variant = 'screen', idPrefix = 'spr' }) {
  const geo = useMemo(
    () => radarGeometry({ cx: CX, cy: CY, radius: RADIUS, count: radar.axes.length, scores: radar.axes.map((a) => a.score) }),
    [radar]
  )
  const isPrint = variant === 'print'
  return (
    <svg
      className={'spr-svg' + (isPrint ? ' is-print' : '')}
      viewBox={'0 0 ' + SIZE + ' ' + SIZE}
      role="img"
      aria-label={'6 维建模能力雷达：' + radar.axes.map((a) => a.label + ' ' + a.score + '%').join('，')}
      data-testid={idPrefix + '-svg'}
    >
      <defs>
        <radialGradient id={idPrefix + '-fill'} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={isPrint ? '#0f766e' : 'var(--primary)'} stopOpacity="0.42" />
          <stop offset="100%" stopColor={isPrint ? '#0f766e' : 'var(--primary)'} stopOpacity="0.14" />
        </radialGradient>
        {!isPrint && (
          <filter id={idPrefix + '-glow'} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      <g className="spr-grid" aria-hidden="true">
        {geo.rings.map((ring) => (
          <polygon key={ring.ratio} className={'spr-ring' + (ring.ratio === 1 ? ' is-outer' : '')} points={ring.attr} />
        ))}
        {geo.axisEnds.map((end, i) => (
          <line key={i} className={'spr-spoke' + (activeId === radar.axes[i].id ? ' is-active' : '')} x1={CX} y1={CY} x2={end.x} y2={end.y} />
        ))}
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <text key={ratio} className="spr-ring-label" x={CX + 4} y={CY - RADIUS * ratio + 11}>
            {Math.round(ratio * 100)}
          </text>
        ))}
      </g>

      <polygon
        className="spr-data"
        points={geo.dataAttr}
        fill={'url(#' + idPrefix + '-fill)'}
        filter={isPrint ? undefined : 'url(#' + idPrefix + '-glow)'}
      />
      {geo.dataPoints.map((p, i) => (
        <circle
          key={i}
          className={'spr-vertex' + (activeId === radar.axes[i].id ? ' is-active' : '')}
          cx={p.x}
          cy={p.y}
          r={activeId === radar.axes[i].id ? 5.5 : 4}
        />
      ))}

      {radar.axes.map((axis, i) => {
        const lp = geo.labelPoints[i]
        const anchor = anchorFor(i)
        const dx = labelOffset(i)
        const isActive = activeId === axis.id
        const pillW = 46
        const pillX = anchor === 'middle' ? lp.x - pillW / 2 : anchor === 'start' ? lp.x + dx : lp.x + dx - pillW
        // 顶部轴：得分胶囊在名称上方；其余轴：名称在上、胶囊在下，二者留足间距避免互相遮挡
        const labelY = i === 0 ? lp.y + 2 : i === 3 ? lp.y + 14 : lp.y - 3
        const pillY = i === 0 ? labelY - 33 : labelY + 9
        const common = {
          className: 'spr-axis-label' + (isActive ? ' is-active' : ''),
          'data-axis': axis.id,
        }
        const content = (
          <>
            <text className="spr-axis-name" x={lp.x + dx} y={labelY} textAnchor={anchor}>
              {axis.label}
            </text>
            <rect className="spr-axis-pill" x={pillX} y={pillY} width={pillW} height={18} rx={9} />
            <text className="spr-axis-score" x={pillX + pillW / 2} y={pillY + 13} textAnchor="middle">
              {axis.score}%
            </text>
            <circle className="spr-axis-hit" cx={lp.x + dx} cy={i === 0 ? labelY - 8 : labelY + 8} r={34} />
          </>
        )
        if (isPrint) {
          return (
            <g key={axis.id} {...common}>
              {content}
            </g>
          )
        }
        return (
          <g
            key={axis.id}
            {...common}
            role="button"
            tabIndex={0}
            aria-pressed={isActive}
            aria-label={axis.label + ' ' + axis.score + '%，查看贡献记录'}
            onClick={() => onSelect?.(axis.id)}
            onMouseEnter={() => onSelect?.(axis.id, true)}
            onFocus={() => onSelect?.(axis.id, true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onSelect?.(axis.id)
              }
            }}
          >
            <title>{axis.label + '：' + axis.score + '%（' + axis.contributedCount + ' / ' + axis.itemCount + ' 项记录已贡献）'}</title>
            {content}
          </g>
        )
      })}
    </svg>
  )
}

export default function CompetencyPanel({ snapshot, demoActive, onLoadSamplePreview, onOpenPrintPreview }) {
  const radar = useMemo(() => computeCompetencyRadar(snapshot), [snapshot])
  const [activeId, setActiveId] = useState(null)
  const active = radar.axes.find((a) => a.id === activeId) || null
  const strongest = radar.axes.find((a) => a.id === radar.strongestId)
  const weakest = radar.axes.find((a) => a.id === radar.weakestId)

  return (
    <section className="sp-section spr-panel" aria-labelledby="spr-heading" data-testid="spr-panel">
      <div className="sp-section-head spr-head">
        <div>
          <h2 id="spr-heading">6 维建模能力雷达</h2>
          <p>
            按本机保存的知识卡足迹、课堂案例各环节记录、修订版本与探索工坊数据，逐项累加得到 6 个维度的记录覆盖度（0–100%）。
            点击任一维度，可查看究竟是哪些已完成的记录贡献了这一维。
          </p>
        </div>
        <div className="spr-head-actions">
          <button type="button" className="sp-btn" data-testid="spr-load-sample-preview" onClick={onLoadSamplePreview}>
            载入示例档案预览
          </button>
          <button type="button" className="sp-btn sp-btn-primary" data-testid="spr-open-a4" onClick={onOpenPrintPreview}>
            打印 / 导出 A4 成长档案
          </button>
        </div>
      </div>

      <div className="spr-body">
        <div className="spr-chart-card">
          <RadarChart radar={radar} activeId={activeId} onSelect={(id) => setActiveId(id)} />
          <div className="spr-chart-foot">
            {radar.hasAnyRecord ? (
              <>
                <span>
                  记录最多的维度：<strong>{strongest.label}</strong> <b className="spr-num">{strongest.score}%</b>
                </span>
                <span>
                  记录较少的维度：<strong>{weakest.label}</strong> <b className="spr-num">{weakest.score}%</b>
                </span>
              </>
            ) : (
              <span>当前本机还没有学习记录，6 个维度均为 0%。开始收藏知识卡或填写课堂案例后，雷达会随之更新。</span>
            )}
            {demoActive && <span className="spr-demo-tag">示例档案</span>}
          </div>
        </div>

        <div className="spr-side">
          <div className="spr-axis-list" role="list" aria-label="6 个维度的记录覆盖度">
            {radar.axes.map((axis) => (
              <button
                key={axis.id}
                type="button"
                role="listitem"
                className={'spr-axis-row' + (activeId === axis.id ? ' is-active' : '')}
                data-testid={'spr-axis-' + axis.id}
                aria-pressed={activeId === axis.id}
                onClick={() => setActiveId(activeId === axis.id ? null : axis.id)}
              >
                <span className="spr-axis-row-name">{axis.label}</span>
                <span className="spr-axis-row-bar" aria-hidden="true">
                  <i style={{ width: axis.score + '%' }} />
                </span>
                <span className="spr-axis-row-score spr-num">{axis.score}%</span>
              </button>
            ))}
          </div>

          <div className="spr-breakdown" data-testid="spr-breakdown" aria-live="polite">
            {active ? (
              <>
                <div className="spr-breakdown-head">
                  <h3>{active.label}</h3>
                  <span className="spr-breakdown-score spr-num">{active.score}%</span>
                </div>
                <p className="spr-breakdown-formula">
                  计算方式：已获得权重 <b className="spr-num">{active.earnedWeight}</b> ÷ 该维总权重{' '}
                  <b className="spr-num">{active.totalWeight}</b> × 100 ≈ <b className="spr-num">{active.score}%</b>
                </p>
                <p className="spr-breakdown-basis">计入范围：{active.basis}。</p>
                <ul className="spr-breakdown-list">
                  {active.items.map((item) => (
                    <li key={item.id} className={item.earned > 0 ? 'is-done' : 'is-todo'} data-done={item.earned > 0 ? 'true' : 'false'}>
                      <span className="spr-item-mark" aria-hidden="true">{item.earned > 0 ? '✓' : '·'}</span>
                      <a href={item.href}>{item.label}</a>
                      <span className="spr-item-weight spr-num">
                        +{item.earned} / {item.weight}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="spr-breakdown-empty">
                <h3>维度明细</h3>
                <p>点击左侧雷达的任一维度名称或上方列表，查看这一维由哪些知识卡、案例环节与修订记录累加而成。</p>
                <p className="spr-breakdown-note">覆盖度只反映「留下了哪些记录」，不代表能力高低，也不用于排名或评分。</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
