import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BLANK_PLACEHOLDER, buildAcademicReportModel, buildPresentationDeck } from './presenterData.js'
import './presenter.css'

function currentAppTheme() {
  try {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function defaultDateText() {
  try {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  } catch {
    return ''
  }
}

function isEditableTarget(target) {
  if (!target || target.nodeType !== 1) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function FieldText({ text, filled, className = '' }) {
  return (
    <p className={(filled ? 'srp-text ' : 'srp-text is-blank ') + className}>
      {text || BLANK_PLACEHOLDER}
    </p>
  )
}

function SlideBody({ slide, caseData, draft, Chart }) {
  if (slide.id === 'cover') {
    return (
      <div className="srp-slide-cover">
        <div className="srp-cover-head">
          <div className="srp-badge-row">
            <span className="srp-badge">{slide.levelText}数学建模 · 课堂汇报</span>
            {slide.className && <span className="srp-badge is-subtle">{slide.className}</span>}
            {slide.dateText && <span className="srp-badge is-subtle">{slide.dateText}</span>}
          </div>
          <h2 className="srp-cover-title">{slide.title}</h2>
          <p className="srp-cover-summary">{slide.summary}</p>
          {slide.presenterName && (
            <p className="srp-cover-author">汇报小组 / 姓名：<strong>{slide.presenterName}</strong></p>
          )}
        </div>
        <div className="srp-cover-grid">
          <article className="srp-card">
            <h3>实际情境与交付要求</h3>
            <p className="srp-text">{slide.scenario}</p>
            <p className="srp-sub-note"><strong>要交付的成果：</strong>{slide.deliverable}</p>
          </article>
          <article className="srp-card is-accent">
            <h3>第 1 步 · 我们要回答的问题</h3>
            <FieldText text={slide.studentProblem} filled={slide.studentProblemFilled} className="srp-lead-quote" />
          </article>
        </div>
      </div>
    )
  }

  if (slide.id === 'assumptions') {
    return (
      <div className="srp-slide-two-col">
        <div className="srp-col-stack">
          <article className="srp-card">
            <h3>选用的已知条件（{slide.knownFacts.length} / {slide.allFactsCount}）</h3>
            {slide.knownFacts.length ? (
              <ul className="srp-chip-list">
                {slide.knownFacts.map((f) => (
                  <li key={f.id}><strong>{f.label}</strong><span>{f.value}</span></li>
                ))}
              </ul>
            ) : (
              <p className="srp-text is-blank">尚未填写：还没勾选已知条件</p>
            )}
          </article>
          <article className="srp-card">
            <h3>选用的核心变量（{slide.selectedVariables.length} / {slide.allVariablesCount}）</h3>
            {slide.selectedVariables.length ? (
              <div className="srp-pill-wrap">
                {slide.selectedVariables.map((v) => (
                  <span key={v.id} className="srp-var-pill">
                    <b>{v.label}</b>
                    <em>{v.unit}</em>
                  </span>
                ))}
              </div>
            ) : (
              <p className="srp-text is-blank">尚未填写：还没勾选变量</p>
            )}
            {slide.variableNotesFilled && <p className="srp-sub-note">补充说明：{slide.variableNotes}</p>}
          </article>
          <article className="srp-card is-accent">
            <h3>核心建模假设</h3>
            <FieldText text={slide.assumptions} filled={slide.assumptionsFilled} />
          </article>
        </div>
        <article className="srp-card srp-data-card">
          <div className="srp-card-head">
            <h3>{slide.dataOverview.title}</h3>
            <span className="srp-count-tag">
              共 {slide.dataOverview.count} 条{slide.dataOverview.holdoutCount > 0 ? ` · ${slide.dataOverview.holdoutCount} 条留作检验` : ''}
            </span>
          </div>
          <div className="srp-table-wrap">
            <table className="srp-table">
              <thead>
                <tr>
                  {slide.dataOverview.headers.map((h) => <th key={h} scope="col">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {slide.dataOverview.rows.map((row, idx) => (
                  <tr key={idx} className={row.holdout ? 'is-holdout' : ''}>
                    {row.cells.map((cell, ci) => <td key={ci}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="srp-source-foot">{slide.dataOverview.source}</p>
        </article>
      </div>
    )
  }

  if (slide.id === 'model') {
    return (
      <div className="srp-slide-two-col">
        <div className="srp-col-stack">
          <article className="srp-card is-accent">
            <h3>第 3 步 · 建立的数学模型</h3>
            <FieldText text={slide.modelText} filled={slide.modelFilled} className="srp-formula-block" />
          </article>
          <article className="srp-card">
            <h3>选择这个模型的理由</h3>
            <FieldText text={slide.modelReason} filled={slide.modelReasonFilled} />
          </article>
          {slide.manualCalculation && (
            <article className="srp-card">
              <h3>手算与读图核对记录</h3>
              <p className="srp-text">{slide.manualCalculation}</p>
            </article>
          )}
        </div>
        <article className="srp-card">
          <div className="srp-card-head">
            <h3>当前试算参数（滑块设定）</h3>
            {slide.baselineParams && <span className="srp-count-tag">已设对照版本</span>}
          </div>
          <div className="srp-param-grid">
            {slide.params.map((p) => (
              <div key={p.id} className={'srp-param-chip' + (p.changed ? ' is-changed' : '')}>
                <span className="srp-param-label">{p.label}</span>
                <strong className="srp-param-val">
                  {p.valueText}<small>{p.unit}</small>
                </strong>
                <span className="srp-param-def">
                  {p.changed ? `默认 ${p.defaultText} ${p.unit}` : '保持默认'}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>
    )
  }

  if (slide.id === 'chart') {
    return (
      <div className="srp-slide-chart-layout">
        <div className="srp-chart-stage" data-testid="presenter-live-chart">
          <Chart caseData={caseData} params={draft.params} baseline={draft.baseline} />
          <p className="srp-chart-headline">{slide.readings.headline}</p>
        </div>
        <div className="srp-chart-side">
          <div className="srp-kpi-stack">
            {slide.readings.metrics.map((m) => (
              <div key={m.label} className="srp-kpi-card">
                <span>{m.label}</span>
                <strong>{m.value}</strong>
                <small>{m.detail}</small>
              </div>
            ))}
          </div>
          <article className="srp-card srp-compact-table-card">
            <h3>关键读数与残差摘要</h3>
            <div className="srp-table-wrap">
              <table className="srp-table is-compact">
                <thead>
                  <tr>
                    {slide.readings.table.headers.map((h) => <th key={h} scope="col">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const rows = slide.readings.table.rows
                    if (rows.length <= 6) return rows
                    const holdouts = rows.filter((r) => r.holdout)
                    const fits = rows.filter((r) => !r.holdout)
                    const fitBudget = Math.max(0, 6 - holdouts.length)
                    return [...fits.slice(0, fitBudget), ...holdouts].slice(0, 6)
                  })().map((row, idx) => (
                    <tr key={idx} className={row.holdout ? 'is-holdout' : ''}>
                      {row.cells.map((cell, ci) => <td key={ci}>{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </div>
    )
  }

  // Slide 5: conclusion
  return (
    <div className="srp-slide-two-col">
      <div className="srp-col-stack">
        <article className="srp-card is-accent">
          <h3>第 5 步 · 回到实际的结论</h3>
          <FieldText text={slide.conclusion} filled={slide.conclusionFilled} className="srp-lead-quote" />
        </article>
        <article className="srp-card">
          <h3>适用边界与失效情境</h3>
          <FieldText text={slide.validity} filled={slide.validityFilled} />
        </article>
        <article className="srp-card">
          <h3>支撑结论的检验依据</h3>
          <FieldText text={slide.evidence} filled={slide.evidenceFilled} />
        </article>
      </div>
      <div className="srp-col-stack">
        <article className="srp-card">
          <div className="srp-card-head">
            <h3>已保存的修订历程</h3>
            <span className="srp-count-tag">{slide.revisions.length} 条记录</span>
          </div>
          {slide.revisions.length ? (
            <ol className="srp-rev-list">
              {slide.revisions.map((r) => (
                <li key={r.index}>
                  <strong>修订 {r.index}</strong>
                  <span>{r.note}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="srp-text is-blank">本案尚未保存历史修订快照。</p>
          )}
          {slide.pendingReview.length > 0 && (
            <p className="srp-warn-note">待复核提醒：写出结论后，{slide.pendingReview.join('、')} 发生过改动。</p>
          )}
        </article>
        <article className="srp-card">
          <div className="srp-card-head">
            <h3>汇报前自查清单</h3>
            <span className="srp-count-tag">已填 {slide.completion.filledCount} / {slide.completion.totalCount} 项</span>
          </div>
          {slide.completion.missingLabels.length ? (
            <ul className="srp-missing-list">
              {slide.completion.missingLabels.map((label) => (
                <li key={label}>{label}：{BLANK_PLACEHOLDER}</li>
              ))}
            </ul>
          ) : (
            <p className="srp-text">五个核心表达栏均已填写，可直接上台汇报或打印小报告。</p>
          )}
        </article>
      </div>
    </div>
  )
}

export default function ReportPresenter({ mode, onModeChange, onClose, caseData, draft, Chart }) {
  const [slideIndex, setSlideIndex] = useState(0)
  const [projectorTheme, setProjectorTheme] = useState(currentAppTheme)
  const [presenterName, setPresenterName] = useState('')
  const [className, setClassName] = useState('')
  const [dateText, setDateText] = useState(defaultDateText)
  const closeBtnRef = useRef(null)

  const meta = useMemo(() => ({ presenterName, className, dateText }), [presenterName, className, dateText])
  const deck = useMemo(() => buildPresentationDeck(caseData, draft, meta), [caseData, draft, meta])
  const reportModel = useMemo(() => buildAcademicReportModel(caseData, draft, meta), [caseData, draft, meta])

  useEffect(() => {
    setSlideIndex(0)
  }, [caseData.id])

  useEffect(() => {
    closeBtnRef.current?.focus()
  }, [mode])

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (mode === 'report') root.setAttribute('data-scw-print-report', 'true')
    else root.removeAttribute('data-scw-print-report')
    return () => root.removeAttribute('data-scw-print-report')
  }, [mode])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.isComposing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      if (mode !== 'slides') return
      if (isEditableTarget(event.target)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault()
        event.stopPropagation()
        setSlideIndex((i) => Math.min(deck.slides.length - 1, i + 1))
        return
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        event.stopPropagation()
        setSlideIndex((i) => Math.max(0, i - 1))
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        event.stopPropagation()
        setSlideIndex(0)
        return
      }
      if (event.key === 'End') {
        event.preventDefault()
        event.stopPropagation()
        setSlideIndex(deck.slides.length - 1)
        return
      }
      if (event.key >= '1' && event.key <= '5') {
        const target = Number(event.key) - 1
        if (target >= 0 && target < deck.slides.length) {
          event.preventDefault()
          event.stopPropagation()
          setSlideIndex(target)
        }
      }
    }
    addEventListener('keydown', onKeyDown, true)
    return () => removeEventListener('keydown', onKeyDown, true)
  }, [mode, deck.slides.length, onClose])

  function handlePrintReport() {
    document.documentElement.setAttribute('data-scw-print-report', 'true')
    window.print()
  }

  if (mode === 'slides') {
    const slide = deck.slides[slideIndex] || deck.slides[0]
    return createPortal(
      <div
        className="srp-overlay srp-slides-overlay"
        data-presenter-theme={projectorTheme}
        role="dialog"
        aria-modal="true"
        aria-label="课堂 5 页汇报幻灯片"
      >
        <header className="srp-slides-topbar">
          <div className="srp-topbar-left">
            <span className="srp-topbar-brand">MMG 课堂汇报</span>
            <span className="srp-topbar-case">{caseData.title}</span>
            <span className="srp-topbar-counter" aria-live="polite">第 {slide.number} / {deck.slides.length} 页</span>
          </div>
          <div className="srp-topbar-controls">
            <label className="srp-inline-field">
              <span>小组 / 汇报人</span>
              <input
                type="text"
                maxLength={40}
                value={presenterName}
                onChange={(e) => setPresenterName(e.target.value)}
                placeholder="可选填，如：第三组"
              />
            </label>
            <button
              type="button"
              className="srp-btn srp-btn-ghost"
              aria-pressed={projectorTheme === 'dark'}
              onClick={() => setProjectorTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {projectorTheme === 'dark' ? '切换浅色投屏' : '切换深色投屏'}
            </button>
            <button
              type="button"
              className="srp-btn srp-btn-ghost"
              onClick={() => onModeChange('report')}
            >
              学术报告预览
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className="srp-btn srp-btn-primary"
              onClick={onClose}
            >
              退出放映 (Esc)
            </button>
          </div>
        </header>

        <main className="srp-stage-shell">
          <section className="srp-stage" aria-labelledby="srp-slide-heading" data-slide-id={slide.id}>
            <div className="srp-stage-header">
              <span className="srp-slide-kicker">{slide.kicker}</span>
              <span className="srp-slide-meta">{deck.meta.levelText} · {deck.meta.title}</span>
            </div>
            {slide.id !== 'cover' && <h2 id="srp-slide-heading" className="srp-slide-title">{slide.title}</h2>}
            {slide.id === 'cover' && <span id="srp-slide-heading" className="srp-sr-only">{slide.title}</span>}
            <div className="srp-stage-body">
              <SlideBody slide={slide} caseData={caseData} draft={draft} Chart={Chart} />
            </div>
          </section>
        </main>

        <footer className="srp-slides-footer">
          <nav className="srp-slide-pills" aria-label="幻灯片页码导航">
            {deck.slides.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={'srp-pill' + (idx === slideIndex ? ' is-active' : '')}
                aria-current={idx === slideIndex ? 'step' : undefined}
                onClick={() => setSlideIndex(idx)}
              >
                <b>{item.number}</b>
                <span>{item.shortLabel}</span>
              </button>
            ))}
          </nav>
          <div className="srp-footer-actions">
            <span className="srp-kbd-hint"><kbd>←</kbd><kbd>→</kbd> / <kbd>Space</kbd> 翻页 · <kbd>1–5</kbd> 直达 · <kbd>Esc</kbd> 退出</span>
            <button
              type="button"
              className="srp-btn srp-btn-ghost"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            >
              ← 上一页
            </button>
            <button
              type="button"
              className="srp-btn srp-btn-primary"
              disabled={slideIndex === deck.slides.length - 1}
              onClick={() => setSlideIndex((i) => Math.min(deck.slides.length - 1, i + 1))}
            >
              下一页 →
            </button>
          </div>
        </footer>
      </div>,
      document.body
    )
  }

  // Academic Report Preview Modal (Distill.pub / MCM A4 style)
  const [secBg, secAssump, secModel, secResults, secConc] = reportModel.sections
  return createPortal(
    <div
      className="srp-overlay srp-report-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="学术小报告排版预览"
    >
      <header className="srp-report-toolbar">
        <div className="srp-topbar-left">
          <span className="srp-topbar-brand">学术小报告 · A4 排版预览</span>
          <span className="srp-topbar-case">{reportModel.meta.title}</span>
        </div>
        <div className="srp-topbar-controls">
          <label className="srp-inline-field">
            <span>作者 / 小组</span>
            <input
              type="text"
              maxLength={40}
              value={presenterName}
              onChange={(e) => setPresenterName(e.target.value)}
              placeholder="如：高一(3)班 第二组"
            />
          </label>
          <label className="srp-inline-field">
            <span>班级 / 课程</span>
            <input
              type="text"
              maxLength={32}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="如：数学建模选修课"
            />
          </label>
          <label className="srp-inline-field is-date">
            <span>日期</span>
            <input
              type="text"
              maxLength={20}
              value={dateText}
              onChange={(e) => setDateText(e.target.value)}
              placeholder="YYYY-MM-DD"
            />
          </label>
          <button
            type="button"
            className="srp-btn srp-btn-ghost"
            onClick={() => onModeChange('slides')}
          >
            切换 5 页幻灯片
          </button>
          <button
            type="button"
            className="srp-btn srp-btn-primary"
            onClick={handlePrintReport}
          >
            打印 / 导出 A4
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            className="srp-btn srp-btn-ghost"
            onClick={onClose}
          >
            关闭 (Esc)
          </button>
        </div>
      </header>

      <div className="srp-report-scroll">
        <article className="srp-report-sheet" aria-labelledby="srp-report-title">
          <div className="srp-paper-masthead">
            <span>MMG 中学数学建模 · 课堂研究小报告</span>
            <span>{reportModel.meta.levelText}学段 · 案例版本 {reportModel.meta.version}</span>
          </div>

          <header className="srp-paper-header">
            <h1 id="srp-report-title">{reportModel.meta.title}</h1>
            <p className="srp-paper-subtitle">{caseData.summary}</p>
          </header>

          <dl className="srp-distill-meta">
            <div className="srp-meta-col">
              <div>
                <dt>汇报作者 / 小组</dt>
                <dd>{reportModel.meta.authorDisplay}</dd>
              </div>
              <div>
                <dt>班级与日期</dt>
                <dd>{reportModel.meta.classDisplay} · {reportModel.meta.dateDisplay}</dd>
              </div>
            </div>
            <div className="srp-meta-col">
              <div>
                <dt>数据与情境来源</dt>
                <dd>{reportModel.meta.source}</dd>
              </div>
              <div>
                <dt>文档完整度与修订</dt>
                <dd>
                  核心表达已填 {reportModel.meta.completion.filledCount}/{reportModel.meta.completion.totalCount} 项 ·
                  修订记录 {reportModel.meta.revisionCount} 条
                </dd>
              </div>
            </div>
          </dl>

          <section className="srp-paper-sec" data-report-section="background">
            <h2>{secBg.number}、{secBg.title}</h2>
            <p className="srp-paper-p"><strong>实际情境：</strong>{secBg.scenario}</p>
            <p className="srp-paper-p"><strong>预期成果：</strong>{secBg.deliverable}</p>
            <div className="srp-callout">
              <span className="srp-callout-label">我们界定的核心问题</span>
              <FieldText text={secBg.studentProblem} filled={secBg.studentProblemFilled} />
            </div>
          </section>

          <section className="srp-paper-sec" data-report-section="assumptions">
            <h2>{secAssump.number}、{secAssump.title}</h2>
            <div className="srp-paper-two-col">
              <div>
                <h3>建模假设</h3>
                <FieldText text={secAssump.assumptions} filled={secAssump.assumptionsFilled} />
                <h3>变量补充说明</h3>
                <FieldText text={secAssump.variableNotes} filled={secAssump.variableNotesFilled} />
              </div>
              <div>
                <h3>选用的已知条件（{secAssump.knownFacts.length} / {secAssump.allFacts.length}）</h3>
                {secAssump.knownFacts.length ? (
                  <ul className="srp-paper-list">
                    {secAssump.knownFacts.map((f) => (
                      <li key={f.id}><strong>{f.label}：</strong>{f.value}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="srp-text is-blank">{BLANK_PLACEHOLDER}（未勾选已知条件）</p>
                )}
              </div>
            </div>

            <h3>符号与变量表</h3>
            <table className="srp-paper-table">
              <thead>
                <tr>
                  <th scope="col">变量名称</th>
                  <th scope="col">单位</th>
                  <th scope="col">角色说明</th>
                  <th scope="col">本组选用</th>
                </tr>
              </thead>
              <tbody>
                {secAssump.variables.map((v) => (
                  <tr key={v.id}>
                    <td><strong>{v.label}</strong></td>
                    <td>{v.unit}</td>
                    <td>{v.role || '—'}</td>
                    <td>{v.selected ? '已选用' : '未勾选'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="srp-paper-sec" data-report-section="model">
            <h2>{secModel.number}、{secModel.title}</h2>
            <div className="srp-callout">
              <span className="srp-callout-label">数学模型表达</span>
              <FieldText text={secModel.modelText} filled={secModel.modelFilled} className="srp-formula-block" />
            </div>
            <p className="srp-paper-p">
              <strong>模型选择理由：</strong>
              <span className={secModel.modelReasonFilled ? '' : 'srp-inline-blank'}>{secModel.modelReason}</span>
            </p>
            {secModel.manualCalculation && (
              <p className="srp-paper-p"><strong>手算与读图核对：</strong>{secModel.manualCalculation}</p>
            )}

            <h3>当前参数表</h3>
            <table className="srp-paper-table">
              <thead>
                <tr>
                  <th scope="col">参数</th>
                  <th scope="col">当前设定</th>
                  <th scope="col">案例默认值</th>
                  {secModel.baselineParams && <th scope="col">对照参数</th>}
                </tr>
              </thead>
              <tbody>
                {secModel.params.map((p, idx) => (
                  <tr key={p.id}>
                    <td>{p.label}</td>
                    <td><strong>{p.valueText} {p.unit}</strong></td>
                    <td>{p.defaultText} {p.unit}</td>
                    {secModel.baselineParams && (
                      <td>{secModel.baselineParams[idx]?.valueText} {p.unit}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="srp-paper-sec" data-report-section="results">
            <h2>{secResults.number}、{secResults.title}</h2>
            <figure className="srp-paper-figure" data-testid="report-embedded-chart">
              <Chart caseData={caseData} params={draft.params} baseline={draft.baseline} />
              <figcaption>{secResults.figureCaption}</figcaption>
            </figure>

            <div className="srp-paper-kpis">
              {secResults.readings.metrics.map((m) => (
                <div key={m.label} className="srp-paper-kpi">
                  <span>{m.label}</span>
                  <strong>{m.value}</strong>
                  <small>{m.detail}</small>
                </div>
              ))}
            </div>

            <h3>客观读数与检验残差表</h3>
            <table className="srp-paper-table">
              <thead>
                <tr>
                  {secResults.readings.table.headers.map((h) => <th key={h} scope="col">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {secResults.readings.table.rows.map((row, idx) => (
                  <tr key={idx} className={row.holdout ? 'is-holdout' : ''}>
                    {row.cells.map((cell, ci) => <td key={ci}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="srp-paper-p">
              <strong>检验依据：</strong>
              <span className={secResults.evidenceFilled ? '' : 'srp-inline-blank'}>{secResults.evidence}</span>
            </p>
            {secResults.checksSeen.length > 0 && (
              <p className="srp-paper-p"><strong>已查看的检验情境：</strong>{secResults.checksSeen.join('；')}</p>
            )}
          </section>

          <section className="srp-paper-sec" data-report-section="conclusion">
            <h2>{secConc.number}、{secConc.title}</h2>
            <div className="srp-callout">
              <span className="srp-callout-label">回到原问题的最终结论</span>
              <FieldText text={secConc.conclusion} filled={secConc.conclusionFilled} />
            </div>
            <p className="srp-paper-p">
              <strong>适用范围与局限性：</strong>
              <span className={secConc.validityFilled ? '' : 'srp-inline-blank'}>{secConc.validity}</span>
            </p>
            {secConc.pendingReview.length > 0 && (
              <p className="srp-warn-note">待复核提醒：写出结论后，{secConc.pendingReview.join('、')} 有后续改动。</p>
            )}
            {secConc.revisions.length > 0 && (
              <div className="srp-paper-revs">
                <h3>模型修订历程</h3>
                <ol className="srp-paper-list">
                  {secConc.revisions.map((r) => (
                    <li key={r.index}>
                      <strong>修订 {r.index}：</strong>{r.note}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </article>
      </div>
    </div>,
    document.body
  )
}
