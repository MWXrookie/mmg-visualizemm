import React, { useEffect, useMemo, useRef, useState } from 'react'
import katex from 'katex'
import { CARD_BY_ID } from './catalog.js'
import { CausalPrologue } from './CausalPrologue.jsx'
import { renderInteractiveLatex } from './formulaLink.js'
import './rich-cards.css'

function toList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean)
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

function renderLatex(tex, displayMode = true) {
  if (!tex || typeof tex !== 'string') return ''
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false })
  } catch {
    return ''
  }
}

const LATEX_MARK_RE = /[\\_^{}]/
const UNICODE_SUB_MAP = {
  0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄',
  5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉',
  i: 'ᵢ', j: 'ⱼ', k: 'ₖ', m: 'ₘ', n: 'ₙ', s: 'ₛ', t: 'ₜ', x: 'ₓ',
}
const MATH_PROSE_SUB_RE = /(?<![A-Za-z0-9_])([A-Za-zα-ωΑ-Ωŷℓ])_(?:\{([0-9ijkmnstx]{1,3})\}|([0-9ijkmnstx]{1,2}))(?![A-Za-z0-9_])/g

export function formatMathProse(value) {
  if (typeof value !== 'string' || !value.includes('_')) return value
  return value.replace(MATH_PROSE_SUB_RE, (match, base, bracedSub, plainSub) => {
    const sub = bracedSub || plainSub
    let converted = ''
    for (const ch of sub) {
      if (!UNICODE_SUB_MAP[ch]) return match
      converted += UNICODE_SUB_MAP[ch]
    }
    return base + converted
  })
}

function renderSymbolCell(row) {
  const source = row?.latex || (typeof row?.sym === 'string' && LATEX_MARK_RE.test(row.sym) ? row.sym : '')
  if (!source) return ''
  try {
    return katex.renderToString(source, { displayMode: false, throwOnError: true })
  } catch {
    return ''
  }
}

const CASE_KIND_LABELS = {
  example: '教学示例',
  'teaching-example': '教学示例',
  'teaching-simulation': '教学模拟',
}

const OUTCOME_KIND_LABELS = {
  failure: '失败',
  worse: '变差',
  unchanged: '无变化',
  undefined: '未定义',
  infeasible: '不可行',
}

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function firstPresent(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    if (typeof value === 'string' && !value.trim()) continue
    return value
  }
  return ''
}

function mergeLists(...values) {
  const out = []
  const seen = new Set()
  for (const value of values) {
    const list = Array.isArray(value) ? value : value ? [value] : []
    for (const item of list) {
      if (!item) continue
      const clean = typeof item === 'string' ? item.trim() : item
      if (!clean) continue
      const key = JSON.stringify(clean)
      if (!seen.has(key)) {
        seen.add(key)
        out.push(clean)
      }
    }
  }
  return out
}

export function normalizePractice(src) {
  if (!src) return null
  const base = { contextLabel: '换情境思考', optional: true, defaultCollapsed: true, scored: false }
  if (Array.isArray(src)) {
    return src[0] ? { ...base, prompt: src[0], reasoning: src[1] || '' } : null
  }
  if (typeof src === 'string') {
    return src.trim() ? { ...base, prompt: src.trim(), reasoning: '' } : null
  }
  if (!isObj(src)) return null
  const prompt = firstPresent(src.prompt, src.question)
  if (!prompt) return null
  return {
    ...src,
    ...base,
    prompt,
    reasoning: firstPresent(src.reasoning, src.answer, src.explanation, src.hint),
    contextLabel: src.contextLabel || base.contextLabel,
  }
}

// 统一首批与第二批富内容卡的字段写法；保留附加字段，不修改输入数据。
export function normalizeRichCard(rich) {
  if (!isObj(rich)) return null
  const out = { ...rich }

  if (typeof rich.origin === 'string') {
    out.origin = { summary: rich.origin }
  } else if (isObj(rich.origin)) {
    out.origin = { ...rich.origin, summary: firstPresent(rich.origin.summary, rich.origin.body) }
  } else {
    out.origin = null
  }

  const formulaObj = isObj(rich.formula) ? rich.formula : null
  out.formula = formulaObj
    ? firstPresent(formulaObj.expr, formulaObj.latex, formulaObj.tex)
    : typeof rich.formula === 'string' ? rich.formula : ''
  out.symbols = mergeLists(formulaObj?.symbols, rich.symbols).filter((s) => s && s.sym)
  out.premises = mergeLists(
    formulaObj?.conditions,
    formulaObj?.premises,
    formulaObj?.assumptions,
    rich.premises,
    rich.assumptions,
    rich.conditions,
  )

  if (typeof rich.coreCase === 'string') {
    out.coreCase = { scenario: rich.coreCase }
  } else if (isObj(rich.coreCase)) {
    const caseKind = firstPresent(rich.coreCase.caseKind, rich.coreCase.kind)
    const failureCase = firstPresent(rich.coreCase.failureCase)
    out.coreCase = {
      ...rich.coreCase,
      scenario: firstPresent(rich.coreCase.scenario, rich.coreCase.setup),
      ...(caseKind ? { caseKind } : {}),
      ...(failureCase ? { failureCase } : {}),
    }
  } else {
    out.coreCase = null
  }

  if (isObj(rich.boundaries)) {
    out.boundaries = { ...rich.boundaries }
    if (Array.isArray(rich.boundaries.compareWith)) {
      out.boundaries.compareWith = rich.boundaries.compareWith.filter(Boolean).map((item) =>
        isObj(item)
          ? { ...item, id: firstPresent(item.id, item.targetId), title: firstPresent(item.title, item.targetName) }
          : item,
      )
    }
  }

  const practiceSrc = [
    rich.transferPractice,
    rich.practice,
    rich.transferExercise,
    rich.transfer_practice,
    rich.exercise,
  ].find((value) => normalizePractice(value))
  out.transferPractice = practiceSrc ? normalizePractice(practiceSrc) : null

  return out
}

const ENTRY_ANGLE_LABELS = {
  counterexample: '反直觉反例切入',
  problem: '现实问题驱动',
  painpoint: '现实痛点驱动',
  definition: '直接定义速查',
  history: '数学史 / 名称由来',
  nature: '自然与物理启发',
}

const DEPTH_LABELS = {
  light: '轻量速查',
  medium: '基础理解',
  deep: '深度探索',
}

export function getSectionOrder(entryAngle) {
  switch (entryAngle) {
    case 'counterexample':
      return ['case', 'formula', 'boundaries', 'pitfalls', 'origin', 'judgment', 'practice']
    case 'problem':
    case 'painpoint':
      return ['judgment', 'case', 'formula', 'boundaries', 'pitfalls', 'origin', 'practice']
    case 'definition':
      return ['formula', 'case', 'boundaries', 'pitfalls', 'origin', 'judgment', 'practice']
    case 'history':
    case 'nature':
    default:
      return ['origin', 'formula', 'case', 'boundaries', 'pitfalls', 'judgment', 'practice']
  }
}

export function RichCardBody({
  card,
  rich: rawRich,
  visit,
  hasLab = false,
  labTitle = '',
  onEnterLab,
  practice,
}) {
  const [practiceSkipped, setPracticeSkipped] = useState(false)
  const [activeSymIdx, setActiveSymIdx] = useState(null)
  const formulaRef = useRef(null)
  const rich = useMemo(() => normalizeRichCard(rawRich), [rawRich])
  const formulaRender = useMemo(
    () => (rich?.formula ? renderInteractiveLatex(rich.formula, rich.symbols) : { html: '', linkedIndices: new Set(), interactive: false }),
    [rich?.formula, rich?.symbols],
  )
  const formulaHtml = formulaRender.html
  const linkedSymIndices = formulaRender.linkedIndices

  useEffect(() => {
    setActiveSymIdx(null)
  }, [card?.id])

  useEffect(() => {
    const root = formulaRef.current
    if (!root) return
    const all = root.querySelectorAll('.u-f-sym')
    all.forEach((el) => el.classList.remove('is-linked'))
    if (activeSymIdx !== null) {
      root.querySelectorAll(`.u-f-sym-${activeSymIdx}`).forEach((el) => el.classList.add('is-linked'))
    }
  }, [activeSymIdx, formulaHtml])

  const handleFormulaPointer = (ev) => {
    const symEl = ev.target?.closest?.('.u-f-sym')
    if (!symEl) return
    const cls = Array.from(symEl.classList).find((c) => /^u-f-sym-\d+$/.test(c))
    if (!cls) return
    const idx = Number(cls.slice('u-f-sym-'.length))
    if (Number.isInteger(idx)) setActiveSymIdx(idx)
  }

  const handleFormulaLeave = () => setActiveSymIdx(null)

  if (!rich) return null

  const depth = DEPTH_LABELS[rich.depth] ? rich.depth : 'medium'
  const entryAngle = ENTRY_ANGLE_LABELS[rich.entryAngle] ? rich.entryAngle : 'history'
  const isLight = depth === 'light'

  const originObj = rich.origin
  const symbols = rich.symbols
  const premises = rich.premises
  const useWhenList = toList(rich.boundaries?.useWhen)
  const avoidWhenList = toList(rich.boundaries?.avoidWhen)
  const compareList = Array.isArray(rich.boundaries?.compareWith)
    ? rich.boundaries.compareWith.filter(Boolean)
    : []
  const coreCaseObj = rich.coreCase
  const caseKindLabel =
    coreCaseObj?.caseKind && Object.prototype.hasOwnProperty.call(CASE_KIND_LABELS, coreCaseObj.caseKind)
      ? CASE_KIND_LABELS[coreCaseObj.caseKind]
      : ''
  const pitfalls = Array.isArray(rich.pitfalls) ? rich.pitfalls.filter(Boolean) : []
  const practiceData = rich.transferPractice || normalizePractice(practice) || normalizePractice(card?.practice)
  const judgmentGoals = typeof rich.judgmentGoal === 'string' && rich.judgmentGoal
    ? [rich.judgmentGoal]
    : isObj(rich.judgmentGoal)
      ? Object.entries(rich.judgmentGoal)
          .filter(([, value]) => typeof value === 'string' && value)
          .map(([key, value]) => ({ decision: '选择方法：', evidence: '核对证据：' }[key] || '') + value)
      : []

  const sections = {
    origin: originObj && (originObj.summary || originObj.title) ? (
      isLight ? (
        <details key="origin" className="u-rich-fold u-rich-origin-fold" id="rich-origin">
          <summary>
            <span>延伸背景 · {originObj.title || '来源与出处'}</span>
            <span className="u-rich-pill subtle">按需展开</span>
          </summary>
          <div className="u-rich-fold-body">
            {originObj.summary && <p className="u-rich-lead">{formatMathProse(originObj.summary)}</p>}
            {originObj.source && <p className="u-rich-cite">史源 / 出处：{originObj.source}</p>}
          </div>
        </details>
      ) : (
        <section key="origin" className="u-rich-section u-rich-origin" id="rich-origin" aria-label="概念来源与直觉切入">
          <div className="u-rich-section-head">
            <h3>来源与直觉</h3>
            {originObj.angle && <span className="u-rich-pill">{originObj.angle}</span>}
          </div>
          {originObj.title && <h4 className="u-rich-origin-title">{originObj.title}</h4>}
          {originObj.summary && <p className="u-rich-lead">{formatMathProse(originObj.summary)}</p>}
          {originObj.source && <p className="u-rich-cite">史源 / 出处：{originObj.source}</p>}
        </section>
      )
    ) : null,

    formula: (formulaHtml || symbols.length > 0 || premises.length > 0) ? (
      <section
        key="formula"
        className="u-rich-section u-rich-formula-block u-principle"
        id="rich-formula"
        tabIndex={-1}
        aria-label="核心公式与符号尺度约定"
      >
        <div className="u-rich-section-head">
          <h3>核心表达、符号量纲与参数前提</h3>
          <span className="u-rich-pill subtle">关键前提外显</span>
          {linkedSymIndices.size > 0 && (
            <span className="u-rich-pill subtle u-rich-link-hint">悬停/聚焦符号可联动高亮公式</span>
          )}
        </div>
        {formulaHtml && (
          <div
            ref={formulaRef}
            className={
              'u-equation u-rich-equation'
              + (premises.length > 0 ? ' has-premises' : '')
              + (linkedSymIndices.size > 0 ? ' has-sym-links' : '')
              + (activeSymIdx !== null ? ' has-active-sym' : '')
            }
            onMouseOver={linkedSymIndices.size > 0 ? handleFormulaPointer : undefined}
            onMouseLeave={linkedSymIndices.size > 0 ? handleFormulaLeave : undefined}
            onClick={linkedSymIndices.size > 0 ? handleFormulaPointer : undefined}
            dangerouslySetInnerHTML={{ __html: formulaHtml }}
          />
        )}
        {premises.length > 0 && (
          <div className="u-rich-premises" role="note" aria-label="核心公式使用前提">
            <strong>显式使用前提：</strong>
            <ul>
              {premises.map((p, idx) => (
                <li key={idx}>{formatMathProse(typeof p === 'string' ? p.replace(/^成立前提[：:]\s*/, '') : p)}</li>
              ))}
            </ul>
          </div>
        )}
        {symbols.length > 0 && (
          <div className="u-rich-table-wrap">
            <table className="u-rich-symbols-table">
              <thead>
                <tr>
                  <th scope="col">符号</th>
                  <th scope="col">含义</th>
                  <th scope="col">量纲、参数尺度与前提</th>
                </tr>
              </thead>
              <tbody>
                {symbols.map((row, idx) => {
                  const symHtml = renderSymbolCell(row)
                  const scaleParts = [row.unit, row.scale, row.premise].filter(Boolean)
                  const isLinkedToFormula = linkedSymIndices.has(idx)
                  const isActive = activeSymIdx === idx
                  return (
                    <tr
                      key={String(row.sym) + '-' + idx}
                      className={
                        (isLinkedToFormula ? 'is-formula-linkable' : '')
                        + (isActive ? ' is-sym-active' : '')
                      }
                      data-sym-idx={idx}
                      data-formula-linked={isLinkedToFormula ? 'true' : 'false'}
                      tabIndex={isLinkedToFormula ? 0 : undefined}
                      onMouseEnter={isLinkedToFormula ? () => setActiveSymIdx(idx) : undefined}
                      onMouseLeave={isLinkedToFormula ? () => setActiveSymIdx((cur) => (cur === idx ? null : cur)) : undefined}
                      onFocus={isLinkedToFormula ? () => setActiveSymIdx(idx) : undefined}
                      onBlur={isLinkedToFormula ? () => setActiveSymIdx((cur) => (cur === idx ? null : cur)) : undefined}
                    >
                      <td className="u-rich-sym-cell">
                        {symHtml ? (
                          <span dangerouslySetInnerHTML={{ __html: symHtml }} />
                        ) : (
                          <code>{row.sym}</code>
                        )}
                      </td>
                      <td>{formatMathProse(row.meaning)}</td>
                      <td className="u-rich-scale-cell">
                        {scaleParts.length > 0 ? formatMathProse(scaleParts.join(' · ')) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    ) : null,

    case: coreCaseObj && (coreCaseObj.scenario || coreCaseObj.slice) ? (
      <section key="case" className="u-rich-section u-rich-case u-example" id="rich-case" aria-label="核心案例切片">
        <div className="u-rich-section-head">
          <h3>{coreCaseObj.title || '核心案例 · 30 秒直觉切片'}</h3>
          {caseKindLabel && <span className="u-rich-pill subtle u-rich-case-kind">{caseKindLabel}</span>}
          {hasLab && <span className="u-rich-pill">与建模实验室同源</span>}
        </div>
        {coreCaseObj.scenario && <p>{formatMathProse(coreCaseObj.scenario)}</p>}
        {coreCaseObj.slice && <p className="u-rich-case-slice">{formatMathProse(coreCaseObj.slice)}</p>}
        {coreCaseObj.failureCase && (
          <p className="u-rich-case-failure">
            <strong>反例与失效情形：</strong>
            {formatMathProse(coreCaseObj.failureCase)}
          </p>
        )}
        {coreCaseObj.takeaway && (
          <p className="u-rich-case-takeaway">
            <strong>关键观察：</strong>
            {formatMathProse(coreCaseObj.takeaway)}
          </p>
        )}
      </section>
    ) : null,

    boundaries: (useWhenList.length > 0 || avoidWhenList.length > 0 || compareList.length > 0) ? (
      <section
        key="boundaries"
        className="u-rich-section u-rich-boundaries"
        id="rich-boundaries"
        tabIndex={-1}
        aria-label="选型边界与相近方法辨析"
      >
        <h3>选型边界</h3>
        <div className="u-rich-boundary-grid">
          {useWhenList.length > 0 && (
            <div className="u-rich-boundary-card is-use">
              <h4>何时该用</h4>
              <ul>
                {useWhenList.map((item, i) => (
                  <li key={i}>{formatMathProse(item)}</li>
                ))}
              </ul>
            </div>
          )}
          {avoidWhenList.length > 0 && (
            <div className="u-rich-boundary-card is-avoid">
              <h4>何时不该用</h4>
              <ul>
                {avoidWhenList.map((item, i) => (
                  <li key={i}>{formatMathProse(item)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {compareList.length > 0 && (
          <div className="u-rich-compare">
            <h4>相近方法边界（点击可原位跳转对照）</h4>
            <div className="u-rich-compare-list">
              {compareList.map((item, idx) => {
                const targetCard = item.id ? CARD_BY_ID.get(item.id) : null
                const label = item.title || targetCard?.title || item.id || '相近方法'
                return (
                  <div key={String(item.id || label) + '-' + idx} className="u-rich-compare-row">
                    {targetCard && visit ? (
                      <button
                        type="button"
                        className="u-rich-sibling-chip"
                        onClick={(ev) => visit(targetCard.id, ev.currentTarget)}
                      >
                        <span>{label}</span>
                        <span aria-hidden="true">↗</span>
                      </button>
                    ) : (
                      <span className="u-rich-sibling-static">{label}</span>
                    )}
                    <span className="u-rich-compare-diff">{formatMathProse(item.diff)}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
    ) : null,

    pitfalls: pitfalls.length > 0 ? (
      isLight ? (
        <details key="pitfalls" className="u-rich-fold u-rich-pitfalls-fold" id="rich-pitfalls">
          <summary>
            <span>常见误区与核查清单（{pitfalls.length} 条）</span>
            <span className="u-rich-pill subtle">按需展开</span>
          </summary>
          <div className="u-rich-fold-body">
            <ol className="u-rich-pitfall-list">
              {pitfalls.map((item, idx) => {
                const title = typeof item === 'string' ? item : item.title
                const detail = typeof item === 'string' ? '' : item.detail
                return (
                  <li key={idx}>
                    <strong>{formatMathProse(title)}</strong>
                    {detail && <span> — {formatMathProse(detail)}</span>}
                  </li>
                )
              })}
            </ol>
          </div>
        </details>
      ) : (
        <section
          key="pitfalls"
          className="u-rich-section u-rich-pitfalls"
          id="rich-pitfalls"
          tabIndex={-1}
          aria-label="常见误区与排雷"
        >
          <h3>常见误区与核查清单</h3>
          <ol className="u-rich-pitfall-list">
            {pitfalls.map((item, idx) => {
              const title = typeof item === 'string' ? item : item.title
              const detail = typeof item === 'string' ? '' : item.detail
              return (
                <li key={idx}>
                  <strong>{formatMathProse(title)}</strong>
                  {detail && <span> — {formatMathProse(detail)}</span>}
                </li>
              )
            })}
          </ol>
        </section>
      )
    ) : null,

    judgment: judgmentGoals.length > 0 ? (
      <section key="judgment" className="u-rich-section u-rich-judgment" aria-label="判断要点">
        <div className="u-rich-section-head"><h3>核心判断与核对证据</h3></div>
        {judgmentGoals.map((goal, idx) => <p key={idx}>{formatMathProse(goal)}</p>)}
      </section>
    ) : null,

    practice: practiceData ? (
      <section
        key="practice"
        className={'u-rich-section u-rich-practice u-case' + (practiceSkipped ? ' is-skipped' : '')}
        id="rich-practice"
        aria-label="换情境练习（可跳过）"
      >
        <div className="u-rich-section-head">
          <div className="u-rich-practice-meta">
            <h3>换情境练习（可跳过）</h3>
            <span className="u-rich-pill subtle">可跳过 · 不强制打分</span>
          </div>
          <button
            type="button"
            className="u-rich-skip-btn"
            aria-expanded={!practiceSkipped}
            onClick={() => setPracticeSkipped((v) => !v)}
          >
            {practiceSkipped ? '展开练习' : '跳过此练习'}
          </button>
        </div>
        {practiceSkipped ? (
          <p className="u-rich-skip-note">已跳过本节换情境练习，随时可重新展开或直接进入实验/下一张卡片。</p>
        ) : (
          <>
            {typeof practiceData.title === 'string' && practiceData.title && <h4>{formatMathProse(practiceData.title)}</h4>}
            {practiceData.scenario && practiceData.scenario !== practiceData.prompt && (
              <p className="u-rich-practice-scenario">{formatMathProse(practiceData.scenario)}</p>
            )}
            <h4>{formatMathProse(practiceData.prompt)}</h4>
            {practiceData.question && practiceData.question !== practiceData.prompt && <p>{formatMathProse(practiceData.question)}</p>}
            {(practiceData.reasoning || practiceData.failureCase) && (
              <details className="u-rich-practice-details">
                <summary>查看参考推理（默认折叠，按需核对）</summary>
                {practiceData.outcomeKind && (
                  <p><strong>情境结果：</strong>{Object.prototype.hasOwnProperty.call(OUTCOME_KIND_LABELS, practiceData.outcomeKind) ? OUTCOME_KIND_LABELS[practiceData.outcomeKind] : String(practiceData.outcomeKind)}</p>
                )}
                <p>{formatMathProse(practiceData.reasoning)}</p>
                {practiceData.failureCase && (
                  <p><strong>失败或不适用情形：</strong>{formatMathProse(practiceData.failureCase)}</p>
                )}
              </details>
            )}
          </>
        )}
      </section>
    ) : null,
  }

  const orderedKeys = getSectionOrder(entryAngle)

  return (
    <div
      className={'u-rich-body is-depth-' + depth + ' is-angle-' + entryAngle}
      data-rich-card={card.id}
      data-card-depth={depth}
      data-entry-angle={entryAngle}
    >
      <div className="u-rich-3d-bar" aria-label="卡片阅读形态">
        <span className="u-rich-pill">{DEPTH_LABELS[depth]}</span>
        <span className="u-rich-pill subtle">{ENTRY_ANGLE_LABELS[entryAngle]}</span>
        {isLight && <span className="u-rich-3d-hint">精简速查视图 · 史源与核查清单已折叠，可按需展开</span>}
      </div>

      <CausalPrologue cardId={card.id} onEnterLab={hasLab ? onEnterLab : undefined} />

      {orderedKeys.map((key) => sections[key])}

      {hasLab && onEnterLab && (
        <section className="u-rich-lab-cta" aria-label="进入建模实验室">
          <div className="u-rich-lab-cta-copy">
            <span className="u-rich-pill">交互建模实验室</span>
            <h3>{labTitle || card.title + ' · 交互推演'}</h3>
            <p>调整核心参数、观察反直觉边界与过程演化；随时可返回本卡片核对公式，实验进度自动保留。</p>
          </div>
          <button type="button" className="u-primary u-rich-lab-btn" onClick={onEnterLab}>
            进入建模实验室 →
          </button>
        </section>
      )}
    </div>
  )
}
