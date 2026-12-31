import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CLASSROOM_DEMO_NOTICE } from './compareData.js'

export default function GroupSpotlightModal({
  caseData,
  items,
  activeIndex,
  distribution,
  onClose,
  onNavigate,
}) {
  const modalRef = useRef(null)
  const item = items[activeIndex] || null

  useEffect(() => {
    if (!item) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    modalRef.current?.focus()

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (items.length > 1) onNavigate((activeIndex + 1) % items.length)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (items.length > 1) onNavigate((activeIndex - 1 + items.length) % items.length)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      document.body.style.overflow = prevOverflow
    }
  }, [item, activeIndex, items.length, onClose, onNavigate])

  if (!item || typeof document === 'undefined') return null

  const g = item.group
  const distPoint = distribution?.points?.find((pt) => pt.id === g.id) || null
  const badgeText = g.isClassroomPack
    ? CLASSROOM_DEMO_NOTICE
    : g.isDemo
      ? '课堂示例小组'
      : '导入方案'

  const content = (
    <div
      className="sgc-spotlight-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sgc-spotlight-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        className="sgc-spotlight-card"
        style={{ '--sgc-spot-color': item.style.cssVar }}
        tabIndex={-1}
      >
        <header className="sgc-spotlight-head">
          <div className="sgc-spotlight-title-wrap">
            <div className="sgc-spotlight-meta">
              <span className="sgc-spotlight-index">
                第 {activeIndex + 1} / {items.length} 组
              </span>
              <span className="sgc-spotlight-case">{caseData.title}</span>
              <span className={g.isClassroomPack ? 'sgc-sim-badge' : g.isDemo ? 'sgc-demo-badge' : 'sgc-imported-badge'}>
                {badgeText}
              </span>
            </div>
            <h2 id="sgc-spotlight-title" className="sgc-spotlight-title">
              <span className="sgc-spotlight-dot" aria-hidden="true" />
              <span>{g.groupName}</span>
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost sgc-spotlight-close"
            onClick={onClose}
            aria-label="退出投影聚焦"
          >
            关闭（Esc）
          </button>
        </header>

        {/* 核心指标与全班中位数对比横幅 */}
        <div className="sgc-spotlight-hero">
          <div className="sgc-spotlight-hero-metric">
            <span className="sgc-spotlight-hero-label">
              {distribution?.label || '核心量化指标'}
            </span>
            <strong className="sgc-spotlight-hero-val">
              {distPoint ? distPoint.valueText : '—'}
            </strong>
            {distPoint && distribution?.medianText && (
              <span className="sgc-spotlight-hero-delta">
                全班中位数 {distribution.medianText} ｜ 本组差值 {distPoint.deltaText}
              </span>
            )}
          </div>
          <div className="sgc-spotlight-hero-formula">
            <span className="sgc-spotlight-hero-label">所选模型与参数</span>
            <p className="sgc-spotlight-formula-text">{item.formulaText}</p>
            <div className="sgc-spotlight-chips">
              {item.paramChips.map((chip) => (
                <span key={chip} className="sgc-spotlight-chip">{chip}</span>
              ))}
            </div>
          </div>
        </div>

        {/* 客观计算读数对照网格 */}
        <div className="sgc-spotlight-metrics">
          {item.metrics.map((m) => (
            <div key={m.label} className={'sgc-spotlight-metric-item' + (m.highlight ? ' is-highlight' : '')}>
              <span className="sgc-spotlight-metric-label">{m.label}</span>
              <strong className="sgc-spotlight-metric-value">{m.value}</strong>
            </div>
          ))}
        </div>

        {/* 学生文字论述：假设、模型、检验依据、结论与修订笔记 */}
        <div className="sgc-spotlight-reasoning">
          <article className="sgc-spotlight-box">
            <h3>模型假设</h3>
            <p>{g.assumptions || '（本组未填写）'}</p>
          </article>
          <article className="sgc-spotlight-box">
            <h3>模型描述</h3>
            <p>{g.modelDesc || '（本组未填写）'}</p>
          </article>
          <article className="sgc-spotlight-box">
            <h3>检验依据</h3>
            <p>{g.evidence || '（本组未填写）'}</p>
          </article>
          <article className="sgc-spotlight-box is-conclusion">
            <h3>小组结论</h3>
            <p>{g.conclusion || '（本组未填写）'}</p>
          </article>
        </div>

        {g.revisionNote && (
          <div className="sgc-spotlight-revision">
            <strong>修订笔记：</strong>
            <span>{g.revisionNote}</span>
          </div>
        )}

        <footer className="sgc-spotlight-foot">
          <button
            type="button"
            className="btn sgc-spotlight-nav-btn"
            disabled={items.length <= 1}
            onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
          >
            ← 上一组
          </button>
          <span className="sgc-spotlight-kbd-hint">
            键盘快捷键：← / → 切换小组 · Esc 关闭聚焦（仅作客观讲评，不打分不排名）
          </span>
          <button
            type="button"
            className="btn sgc-btn-primary sgc-spotlight-nav-btn"
            disabled={items.length <= 1}
            onClick={() => onNavigate((activeIndex + 1) % items.length)}
          >
            下一组 →
          </button>
        </footer>
      </div>
    </div>
  )

  return createPortal(content, document.body)
}
