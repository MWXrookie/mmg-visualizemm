import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { IconStar, IconPlus, IconRefresh } from '../components/Icons.jsx'
import { InlineErrorBoundary } from '../components/ErrorBoundary.jsx'
import { loadFavorites, saveFavorites } from '../store.js'
import { chapters, sources } from '../university/guide.js'
import { cards, CARD_STARTER_IDS, LAB_CATALOG_IDS, INLINE_INTERACTIVE_IDS, CARD_ID_ALIASES, resolveCardId, EXPERIMENT_DEPTHS, CARD_BY_ID, PROBLEM_TRAITS, matchesProblemTrait, archivedTitles, companion } from '../university/catalog.js'
import { labs } from '../university/Lab.jsx'
import { dispatchExperiment } from '../lib/moExperiment.js'
import '../university/studio.css'
import { getRichCard } from '../university/cards-rich/index.js'
import { RichCardBody } from '../university/RichCardBody.jsx'
import { EXTRA_UNIVERSITY_LABS, EXTRA_LAB_BY_ID, ExtraUniversityLabView } from '../university/ExtraUniversityLabs.jsx'
import { BATCH2_UNIVERSITY_LABS, BATCH2_LAB_BY_ID, Batch2UniversityLabView } from '../university/Batch2UniversityLabs.jsx'
import { BATCH3_UNIVERSITY_LABS, BATCH3_LAB_BY_ID, Batch3UniversityLabView } from '../university/Batch3UniversityLabs.jsx'
import { BATCH4_UNIVERSITY_LABS, BATCH4_LAB_BY_ID, Batch4UniversityLabView } from '../university/Batch4UniversityLabs.jsx'
import '../university/batch2-labs.css'
import '../university/batch3-labs.css'
import '../university/batch4-labs.css'

export const ALL_NEW_UNIVERSITY_LABS = [
  ...EXTRA_UNIVERSITY_LABS,
  ...BATCH2_UNIVERSITY_LABS,
  ...BATCH3_UNIVERSITY_LABS,
  ...BATCH4_UNIVERSITY_LABS,
]
export const NEW_LAB_BY_ID = new Map(ALL_NEW_UNIVERSITY_LABS.map((lab) => [lab.cardId, lab]))

/** 与 catalog.INLINE_INTERACTIVE_IDS 保持一致；迁回知识卡的轻量概念不进双视图/实验室目录 */
export const INLINE_CONCEPT_CARD_IDS = new Set(INLINE_INTERACTIVE_IDS)

export function hasLegacyLabAndRich(cardObj) {
  return Boolean(
    cardObj &&
    !INLINE_CONCEPT_CARD_IDS.has(cardObj.id) &&
    (cardObj.exp || cardObj.lesson) &&
    getRichCard(cardObj.id),
  )
}

function defaultViewFor(cardId) {
  return hasLegacyLabAndRich(CARD_BY_ID.get(cardId)) ? 'lab' : 'card'
}

function renderNewUniversityLabView({ cardId, onReturnToCard, onUseConclusion }) {
  if (EXTRA_LAB_BY_ID.has(cardId)) {
    return <ExtraUniversityLabView cardId={cardId} onReturnToCard={onReturnToCard} onUseConclusion={onUseConclusion} />
  }
  if (BATCH2_LAB_BY_ID.has(cardId)) {
    return <Batch2UniversityLabView cardId={cardId} onReturnToCard={onReturnToCard} onUseConclusion={onUseConclusion} />
  }
  if (BATCH3_LAB_BY_ID.has(cardId)) {
    return <Batch3UniversityLabView cardId={cardId} onReturnToCard={onReturnToCard} onUseConclusion={onUseConclusion} />
  }
  if (BATCH4_LAB_BY_ID.has(cardId)) {
    return <Batch4UniversityLabView cardId={cardId} onReturnToCard={onReturnToCard} onUseConclusion={onUseConclusion} />
  }
  return null
}

export {
  CARD_BY_ID,
  CARD_STARTER_IDS,
  LAB_CATALOG_IDS,
  INLINE_INTERACTIVE_IDS,
  CARD_ID_ALIASES,
  resolveCardId,
  getCardWorkflow,
  methodThinkingPrompt,
  findConceptMatches,
  findConcepts,
  findConcept,
} from '../university/catalog.js'
const LAB_DEPTH_ENTRIES = Object.entries(EXPERIMENT_DEPTHS).filter(([value]) =>
  LAB_CATALOG_IDS.some((id) => CARD_BY_ID.get(id)?.learning?.depth === value),
)

export const ALL_CARD_IDS = cards.map((c) => c.id)
const CARD_SEARCH_HAYSTACK = new Map(
  cards.map((c) => [
    c.id,
    [c.title, c.question, c.tag, ...c.terms, c.definition, c.when, c.cautions, EXPERIMENT_DEPTHS[c.learning?.depth], c.learning?.approach]
      .join(' ')
      .toLowerCase(),
  ]),
)
export const KNOWLEDGE_CARD_DRAG_TYPE = 'application/x-mmg-knowledge-card'

const subscribe = (callback) => {
  window.addEventListener('mmg-stars', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('mmg-stars', callback)
    window.removeEventListener('storage', callback)
  }
}
let cachedStarRaw = null
let cachedStars = []
const starSnapshot = () => {
  const list = loadFavorites()
  const raw = JSON.stringify(list)
  if (raw !== cachedStarRaw) {
    cachedStarRaw = raw
    cachedStars = list
  }
  return cachedStars
}
function useStars() {
  return useSyncExternalStore(subscribe, starSnapshot)
}
function Star({ id }) {
  const resolvedId = resolveCardId(id)
  const saved = useStars().includes(resolvedId)
  return (
    <button
      type="button"
      aria-label={saved ? '已收藏' : '收藏方法'}
      aria-pressed={saved}
      onClick={() => {
        const old = loadFavorites()
        saveFavorites(saved ? old.filter((x) => resolveCardId(x) !== resolvedId) : [...new Set([...old.map(resolveCardId), resolvedId])])
        window.dispatchEvent(new Event('mmg-stars'))
      }}
    >
      <IconStar size={16} filled={saved} />
      <span>{saved ? '已收藏' : '收藏方法'}</span>
    </button>
  )
}

function Drawing({ id }) {
  const curves = {
    'residual-basics': ['M15 51L106 17M60 35V12', 'M55 12H65M55 35H65'],
    median: ['M14 54H106M21 54V41M40 54V32M80 54V25M99 54V9','M60 54V29M51 29H69'],
    'simulated-annealing': ['M8 14L24 41 39 28 53 10 72 42 91 56 110 26','M24 41L39 28 53 10'],
    variance: ['M14 48H106', 'M22 45V58M41 30V58M60 8V58M79 30V58M98 45V58'],
    correlation: ['M12 10Q60 110 108 10', 'M16 18h1M30 40h1M44 54h1M60 60h1M76 54h1M90 40h1M104 18h1'],
    'linear-regression': ['M10 60L110 10', 'M20 44h1M36 51h1M52 29h1M68 36h1M84 16h1M100 21h1'],
    significance: ['M6 59C43 59 37 8 60 8S77 59 114 59', 'M28 45V59M92 45V59'],
    'linear-programming': ['M21 59V12H61L97 39V59Z', 'M45 62L93 9'],
    'genetic-algorithm': ['M13 16H54L68 54H107M13 54H54L68 16H107', 'M15 16h15M72 54h14M40 54h10M96 16h10'],
    sensitivity: ['M10 59L110 10', 'M10 23L110 46'],
  }
  const paths = curves[id]
  if (!paths) return null
  return (
    <svg viewBox="0 0 120 72" fill="none" aria-hidden="true" strokeLinecap="round">
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          stroke={i ? 'var(--u-amber)' : 'var(--u-teal)'}
          strokeWidth={
            i && ['correlation', 'linear-regression', 'genetic-algorithm', 'variance'].includes(id) ? 7 : 3
          }
        />
      ))}
    </svg>
  )
}

function Experiment({ card, scope, onUseConclusion, inline = false }) {
  const [labFirst, setLabFirst] = useState(scope === 'experiment')
  const [choice, choose] = useState(null),
    [reset, restart] = useState(0)
  const e = card.exp || card.inlineExp,
    Lab = labs[card.id]
  const formulaHtml = useMemo(
    () => katex.renderToString(e.formula, { displayMode: true, throwOnError: false }),
    [e.formula],
  )
  const explanation = (
    <section key="explanation" className="u-exposition">
      {e.predict && <>
        <h3>实验预测</h3>
        <p>{e.predict}</p>
        <div className="u-row">
          {e.options.map((option, i) => (
            <button key={i} aria-pressed={choice === i} onClick={() => choose(i)}>
              {option}
            </button>
          ))}
        </div>
        {choice !== null && (
          <p className="u-feedback" role="status">
            <b>{choice === e.correct ? '预测与结果一致。' : '在给定条件下，结果为「' + e.options[e.correct] + '」。'}</b>
            {e.why}
          </p>
        )}
      </>}
      <h3 className="u-principle">理解原理</h3>
      <p>{card.definition}</p>
      <div
        className="u-equation"
        dangerouslySetInnerHTML={{ __html: formulaHtml }}
      />
      <p className="u-symbols">{e.symbols}</p>
    </section>
  )
  const bench = (
    <section key="bench" id={inline ? 'inline-lab' : undefined} className="u-bench">
      <div className="u-bench-top">
        <h3>{inline ? '卡片微交互' : '交互实验'}</h3>
        <button onClick={() => restart(reset + 1)}>
          <IconRefresh size={14} />
          重置
        </button>
      </div>
      <p>{e.lab}</p>
      <InlineErrorBoundary resetKey={`${card.id}:${reset}`} title="交互实验渲染出错" onReset={() => restart((n) => n + 1)}>
        {Lab ? <Lab key={reset} onUseConclusion={onUseConclusion} /> : <p className="u-empty">该卡片暂无可用的交互实验。</p>}
      </InlineErrorBoundary>
    </section>
  )
  return (
    <>
      {scope && scope !== 'workbench' && (
        <div className="u-row u-order" role="group" aria-label="调整内容顺序">
          <button aria-pressed={!labFirst} onClick={() => setLabFirst(false)}>
            先看原理
          </button>
          <button aria-pressed={labFirst} onClick={() => setLabFirst(true)}>
            先做实验
          </button>
        </div>
      )}
      <div className={'u-study' + (labFirst ? ' lab-first' : '')}>
        {labFirst ? [bench, explanation] : [explanation, bench]}
      </div>
    </>
  )
}

function ExploreLesson({card, onClose, scope, active, onUseConclusion}) {
  const frame = useRef(null)
  const [extended, setExtended] = useState(false)
  useLayoutEffect(() => {
    const article = frame.current?.closest('article')
    if (!article) return
    const showLesson = event => { if (event.defaultPrevented) setExtended(true) }
    article.addEventListener('mmg:experiment', showLesson)
    return () => article.removeEventListener('mmg:experiment', showLesson)
  }, [])
  const close = useRef(onClose)
  close.current = onClose
  useLayoutEffect(() => {
    if (!active || extended) frame.current.contentWindow?.pauseRun?.()
  }, [active, extended])
  useLayoutEffect(() => {
    const el = frame.current
    let dispose
    function connect(){
      dispose?.()
      const doc = el.contentDocument
      if (!doc?.querySelector('#area')) return
      doc.documentElement.classList.add('in-reader')
      function theme(){ doc.documentElement.dataset.theme = document.documentElement.dataset.theme || 'light' }
      theme()
      const colors = new MutationObserver(theme)
      colors.observe(document.documentElement, {attributes:true,attributeFilter:['data-theme']})
      const size = new ResizeObserver(()=>{
        const height = doc.body.getBoundingClientRect().height
        if (height) el.style.height = Math.ceil(height) + 2 + 'px'
      })
      size.observe(doc.body)
      function escape(event){
        if(event.key==='Escape'){event.preventDefault();close.current()}
      }
      function jump(event){
        const anchor = event.target.closest('a[href^="#"]')
        if(!anchor) return
        event.preventDefault()
        doc.getElementById(anchor.hash.slice(1))?.scrollIntoView({block:'start'})
      }
      doc.addEventListener('keydown',escape)
      doc.addEventListener('click',jump)
      dispose=()=>{
        colors.disconnect()
        size.disconnect()
        doc.removeEventListener('keydown',escape)
        doc.removeEventListener('click',jump)
      }
    }
    el.addEventListener('load',connect)
    connect()
    return ()=>{el.removeEventListener('load',connect);dispose?.()}
  },[])
  return <>
    {card.exp && <div className="u-row u-order" role="group" aria-label="选择实验">
      <button aria-pressed={!extended} onClick={()=>setExtended(false)}>引导探索</button>
      <button aria-pressed={extended} onClick={()=>setExtended(true)}>进阶实验与 Python</button>
    </div>}
    <iframe hidden={extended} ref={frame} className="u-explore" title={card.title+' · 引导探索'}
      src={'./MMG-Explore.html?lesson='+card.lesson[0]+'&embedded=1'} />
    {card.exp && <div hidden={!extended}>
      <p className="u-scenario">进阶实验使用独立数据，切换页面会保留两边的进度。Python 示例随本页参数更新。</p>
      <Experiment card={card} scope={scope} onUseConclusion={onUseConclusion}/>
      <section className="u-case">
        <small>应用练习</small>
        <h3>{card.exp.transfer}</h3>
        <details><summary>查看推理过程</summary><p>{card.exp.answer}</p></details>
      </section>
    </div>}
  </>
}

function relatedIds(card) {
  return card.exp?.related || card.inlineExp?.related || cards
    .filter(c => c.chapter === card.chapter && c.id !== card.id)
    .sort((a, b) => Number(!!b.exp) - Number(!!a.exp))
    .slice(0, 3)
    .map(c => c.id)
}

function ReadingMenu({card, visit}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const menuId = useId()
  return (
    <div className="u-reading-menu"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) {
          e.preventDefault()
          setOpen(false)
          trigger.current.focus()
        }
      }}>
      <button ref={trigger} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>
        关联查阅 ▾
      </button>
      <div hidden={!open} id={menuId} className="u-reading-links">
        {relatedIds(card).filter(other => CARD_BY_ID.has(other)).map(other => (
          <button key={other} onClick={() => {
            setOpen(false)
            visit(other, trigger.current)
          }}>{CARD_BY_ID.get(other).title}<span aria-hidden="true">↗</span></button>
        ))}
      </div>
    </div>
  )
}

export function Reader({ initial, initialAction, initialView, scope, migratedNotice = false, onClose, returnLabel = '返回卡片', studyTarget, onAddToBreakdown = studyTarget?.preview, onPlaceMethod, deposited }) {
  const dialog = useRef(null),
    scroll = useRef(null),
    heading = useRef(null),
    label = useId()
  const resolvedInitial = resolveCardId(initial)
  const [trail, setTrail] = useState([resolvedInitial]),
    [notes, setNotes] = useState({}),
    [labModes, setLabModes] = useState(() => {
      if (initialView === 'lab' && NEW_LAB_BY_ID.has(resolvedInitial)) return { [resolvedInitial]: 'lab' }
      if (initialView === 'card' && hasLegacyLabAndRich(CARD_BY_ID.get(resolvedInitial))) return { [resolvedInitial]: 'card' }
      return {}
    }),
    [returnedFromLab, setReturnedFromLab] = useState({})
  const positions = useRef(new Map())
  const labScrollPositions = useRef(new Map())
  const id = trail.at(-1),
    card = CARD_BY_ID.get(id)
  const note = notes[id] || ''
  const opening = useRef(initialAction)
  useLayoutEffect(() => {
    const el = dialog.current
    if (!el) return
    if (!el.open) el.showModal()
    if (opening.current) {
      dispatchExperiment(el, opening.current)
      opening.current = null
    }
    if (migratedNotice || (scope === 'experiment' && CARD_BY_ID.get(resolvedInitial)?.inlineInteractive)) {
      const inlineTarget = el.querySelector('#inline-lab')
      inlineTarget?.scrollIntoView({ block: 'start' })
    }
    return () => { if (el.open) el.close() }
  }, [])
  useEffect(() => {
    const handleHashChange = () => onClose()
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [onClose])
  useLayoutEffect(() => {
    if (!scroll.current) return
    const saved = positions.current.get(id)
    const scrollToInline = !saved && id === resolvedInitial &&
      (migratedNotice || (scope === 'experiment' && CARD_BY_ID.get(id)?.inlineInteractive))
    // 旧深链迁回时，上一个 layout effect 已把视图滚到 #inline-lab；这里不能再无条件归零。
    if (!scrollToInline) scroll.current.scrollTop = saved?.top ?? 0
    const focus = saved?.trigger?.isConnected ? saved.trigger : heading.current
    focus?.focus({ preventScroll: true })
    positions.current.delete(id)
  }, [id])
  function visit(other, trigger) {
    const index = trail.indexOf(other)
    if (index < 0) positions.current.set(id, { top: scroll.current.scrollTop, trigger })
    else for (const item of trail.slice(index + 1)) positions.current.delete(item)
    // Reuse the previous copy when following a link back to an ancestor.
    setTrail(index < 0 ? [...trail, other] : trail.slice(0, index + 1))
  }
  function jump(section) {
    // 新实验室视图下，「看概念 / 查定义 / 看练习」先切回知识卡（保留实验进度返回条），再定位到对应区块。
    if (currentExtraLab && currentViewMode === 'lab' && (section === 'theory' || section === 'practice' || section === 'example')) {
      const anchor = section === 'practice' ? '#rich-practice, .u-case' : section === 'example' ? '#rich-case, .u-example' : '#rich-formula, .u-principle'
      switchView(id, 'card', { anchor })
      return
    }
    const article = scroll.current?.querySelector('article:not([hidden])')
    if (!article) return
    const frame = article.querySelector('iframe:not([hidden])')
    const inside = {theory:'#definition', lab:'#g1, #experiment', practice:'#practice'}
    const local = {theory:'.u-principle, .u-brief h3', lab:'.u-bench', example:'.u-example',
      practice:'.u-case', note:'.u-apply textarea'}
    const target = frame && inside[section] ? frame.contentDocument?.querySelector(inside[section]) :
      article.querySelector(local[section])
    if (!target) return
    if (section !== 'note') target.tabIndex = -1
    target.focus({preventScroll: true})
    target.scrollIntoView({block: 'start'})
  }
  function switchView(cardId, mode, options = {}) {
    const prevMode = labModes[cardId] || defaultViewFor(cardId)
    if (prevMode === 'lab' && mode === 'card' && scroll.current) {
      labScrollPositions.current.set(cardId, scroll.current.scrollTop)
      setReturnedFromLab((prev) => ({ ...prev, [cardId]: { anchor: options.anchor || '#rich-formula' } }))
    } else if (mode === 'lab') {
      setReturnedFromLab((prev) => {
        if (!prev[cardId]) return prev
        const next = { ...prev }
        delete next[cardId]
        return next
      })
    }
    setLabModes((prev) => ({ ...prev, [cardId]: mode }))
    requestAnimationFrame(() => {
      if (!scroll.current) return
      const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (mode === 'card') {
        const preferred = options.anchor
          ? options.anchor.split(',').map((part) => part.trim()).filter(Boolean)
              .map((part) => scroll.current.querySelector(part)).find(Boolean)
          : null
        const target = preferred || scroll.current.querySelector('#rich-formula, .u-principle, .u-brief h3')
        if (target) {
          target.tabIndex = -1
          target.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' })
          target.focus({ preventScroll: true })
          target.classList.add('is-anchor-hit')
          setTimeout(() => target.classList.remove('is-anchor-hit'), reducedMotion ? 1200 : 900)
        } else {
          scroll.current.scrollTop = 0
        }
      } else {
        const savedTop = labScrollPositions.current.get(cardId)
        scroll.current.scrollTop = typeof savedTop === 'number' ? savedTop : 0
      }
    })
  }
  const currentExtraLab = NEW_LAB_BY_ID.get(id)
  const currentLegacyDual = hasLegacyLabAndRich(card)
  const currentViewMode = currentExtraLab || currentLegacyDual ? (labModes[id] || defaultViewFor(id)) : 'card'
  function add() {
    if (!card) return
    onClose()
    onAddToBreakdown({ ...card, studentNote: note.trim() })
  }
  if (!card) {
    return createPortal(
      <dialog
        ref={dialog}
        className="u-studio u-dialog"
        aria-labelledby={label}
        onKeyDown={(ev) => ev.stopPropagation()}
        onCancel={(ev) => {
          ev.preventDefault()
          onClose()
        }}
      >
        <div className="u-window">
          <div className="u-toolbar">
            <button onClick={onClose}>← {returnLabel}</button>
            <span className="u-space" id={label}>卡片未找到</span>
          </div>
          <div ref={scroll} className="u-scroll">
            <div className="u-empty" role="alert">
              <p>未找到编号为「{String(id)}」的知识卡片，可能已归档或更名。</p>
              <button type="button" onClick={onClose}>{returnLabel}</button>
            </div>
          </div>
        </div>
      </dialog>,
      document.body,
    )
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="u-studio u-dialog"
      aria-labelledby={label}
      onKeyDown={(ev) => ev.stopPropagation()}
      onCancel={(ev) => {
        ev.preventDefault()
        onClose()
      }}
    >
      <div className="u-window">
        <div className="u-toolbar">
          <button onClick={onClose}>← {returnLabel}</button>
          {trail.length > 1 && <button onClick={() => setTrail(trail.slice(0, -1))}>上一张</button>}
          <span className="u-space" aria-hidden="true">{card.title}</span>
          <div className="u-row u-jumps" role="group" aria-label="阅读定位">
            <button onClick={() => jump('theory')}>{card.learning ? '查定义' : '看概念'}</button>
            {currentLegacyDual ? (
              <>
                <button onClick={() => (currentViewMode === 'lab' ? jump('lab') : switchView(id, 'lab'))}>做实验</button>
                <button onClick={() => switchView(id, currentViewMode === 'lab' ? 'card' : 'lab')}>
                  {currentViewMode === 'lab' ? '完整知识卡片' : '建模实验室'}
                </button>
              </>
            ) : card.learning ? <button onClick={() => jump('lab')}>做实验</button>
              : currentExtraLab ? (
                <button onClick={() => switchView(id, currentViewMode === 'lab' ? 'card' : 'lab')}>
                  {currentViewMode === 'lab' ? '看卡片公式' : '做实验'}
                </button>
              ) : <button onClick={() => jump('example')}>看例子</button>}
            <button onClick={() => jump('practice')}>看练习</button>
            <ReadingMenu card={card} visit={visit} />
          </div>
          <Star id={id} />
          <div className="u-assistant-slot" />
        </div>
        <div ref={scroll} className="u-scroll">
          {trail.filter(item => CARD_BY_ID.has(item)).map(item => (
            <InlineErrorBoundary key={item} resetKey={item} title="知识卡片内容加载出错">
              <ReaderArticle card={CARD_BY_ID.get(item)} active={item === id}
                {...{scope, migratedNotice: migratedNotice && item === trail[0], label, heading, onClose, onAddToBreakdown, onPlaceMethod, visit}}
                viewMode={NEW_LAB_BY_ID.has(item) || hasLegacyLabAndRich(CARD_BY_ID.get(item)) ? (labModes[item] || defaultViewFor(item)) : 'card'}
                hasSavedLabProgress={Boolean(returnedFromLab[item])}
                onSwitchView={(mode, options) => switchView(item, mode, options)}
                note={notes[item] || ''} editNote={value => setNotes(old => ({...old, [item]: value}))} />
            </InlineErrorBoundary>
          ))}
        </div>
        {(onPlaceMethod || onAddToBreakdown) && (
          <div className="u-footer">
            {studyTarget && <>
              <span className="u-target" title={studyTarget.title}>{studyTarget.title}</span>
              <button onClick={() => { onClose(); studyTarget.returnToProblem() }}>回到题目</button>
            </>}
            {onAddToBreakdown && <button className="u-note-jump" onClick={() => jump('note')}>
              {note.trim() ? '编辑依据' : '写依据'}
            </button>}
            {onPlaceMethod && (
              <button
                disabled={!!note.trim()}
                title={note.trim() ? '保留草稿请使用加入思路树' : '将方法放入当前小问'}
                onClick={() => {
                  onClose()
                  onPlaceMethod(id)
                }}
              >
                放入我的方案
              </button>
            )}
            {onAddToBreakdown && (
              <button className="u-primary" disabled={deposited?.has('card:' + id)} onClick={add}>
                <IconPlus size={15} />
                {deposited?.has('card:' + id) ? '已加入思路树' : studyTarget ? '预览加入思路树' : '加入思路树'}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  )
}

function ReaderArticle({ card, active, label, heading, scope, migratedNotice = false, onClose, onAddToBreakdown, onPlaceMethod, visit, note, editNote, viewMode = 'card', hasSavedLabProgress = false, onSwitchView }) {
  const [briefPracticeSkipped, setBriefPracticeSkipped] = useState(false)
  const onUseConclusion = onAddToBreakdown && ((conclusion, button) => {
    const entry = '实验观察（示例） · ' + conclusion.trim()
    if (!note.split('\n').includes(entry)) editNote(note ? note + '\n' + entry : entry)
    const field = button.closest('article').querySelector('.u-apply textarea')
    field?.focus({ preventScroll:true })
    field?.scrollIntoView({ block:'center' })
  })
  const e = card.exp || card.inlineExp
  const chapter = chapters[card.chapter]
  const related = relatedIds(card)
  const rich = getRichCard(card.id)
  const extraLab = NEW_LAB_BY_ID.get(card.id)
  const legacyDual = hasLegacyLabAndRich(card)
  const isInlineConceptCard = Boolean((card.inlineInteractive || INLINE_CONCEPT_CARD_IDS.has(card.id)) && (rich || e))
  const inExtraLab = Boolean(extraLab && viewMode === 'lab')
  const inLegacyCard = Boolean(legacyDual && viewMode === 'card')
  return (
    <article hidden={!active} data-mo-card={card.id}>
      <div className="u-byline">
        {isInlineConceptCard
          ? '知识卡 · 内嵌微交互　/　' + chapter.title + '　·　' + { A: '基础', B: '常用', C: '专题' }[card.level]
          : extraLab
            ? '深度探索　/　' + extraLab.badge + ' · ' + extraLab.approach
            : card.learning ? EXPERIMENT_DEPTHS[card.learning.depth] + '　/　' + card.learning.approach
            : '速查　/　' + chapter.title + '　·　' + { A: '基础', B: '常用', C: '专题' }[card.level]}
      </div>
      {active && <h2 id={label} ref={heading} tabIndex={-1}>
        {card.title}
      </h2>}
      {(migratedNotice || (scope === 'experiment' && isInlineConceptCard)) && (
        <p className="u-migrated-notice" role="status">
          该概念已迁回知识卡片，下方微交互可直接使用。
        </p>
      )}
      {(!card.lesson || inLegacyCard || isInlineConceptCard) && <p className="u-question">{card.question}</p>}
      {legacyDual && (
        <div className="u-dual-view-bar" role="region" aria-label="知识卡片与建模实验室双视图切换" data-dual-view={card.id}>
          <span className="u-dual-view-hint">本条目同时提供交互实验与完整富内容知识卡，可随时一键切换。</span>
          <div className="u-dual-view-tabs" role="group" aria-label="视图切换">
            <button
              type="button"
              className={'u-dual-view-btn' + (viewMode === 'lab' ? ' is-active' : '')}
              aria-pressed={viewMode === 'lab'}
              onClick={() => onSwitchView?.('lab')}
            >
              建模实验室
            </button>
            <button
              type="button"
              className={'u-dual-view-btn' + (viewMode === 'card' ? ' is-active' : '')}
              aria-pressed={viewMode === 'card'}
              onClick={() => onSwitchView?.('card')}
            >
              完整知识卡片
            </button>
          </div>
        </div>
      )}
      {!inExtraLab && (extraLab || inLegacyCard) && hasSavedLabProgress && (
        <div className="u-lab-return-banner" role="status" aria-live="polite">
          <div className="u-lab-return-copy">
            <span className="u-rich-pill">已保留实验进度</span>
            <span>查阅公式或选型边界后，可一键回到刚才的实验位置与参数状态。</span>
          </div>
          <button
            type="button"
            className="u-primary u-lab-return-btn"
            onClick={() => onSwitchView?.('lab')}
          >
            回到刚才的实验位置 →
          </button>
        </div>
      )}
      {inExtraLab ? (
        renderNewUniversityLabView({
          cardId: card.id,
          onReturnToCard: (anchor) => onSwitchView?.('card', { anchor: typeof anchor === 'string' ? anchor : '#rich-formula' }),
          onUseConclusion,
        })
      ) : legacyDual ? (
        <>
          {inLegacyCard && (
            <RichCardBody
              card={card}
              rich={rich}
              visit={visit}
              hasLab={true}
              labTitle={card.title + ' · 建模实验室'}
              practice={card.practice}
              onEnterLab={() => onSwitchView?.('lab')}
            />
          )}
          <div hidden={inLegacyCard}>
            {card.lesson ? (
              <ExploreLesson card={card} scope={scope} onClose={onClose} active={active && !inLegacyCard} onUseConclusion={onUseConclusion}/>
            ) : e ? (
              <Experiment card={card} scope={scope} onUseConclusion={onUseConclusion}/>
            ) : null}
          </div>
        </>
      ) : isInlineConceptCard ? (
        <>
          {rich ? (
            <RichCardBody
              card={card}
              rich={rich}
              visit={visit}
              hasLab={false}
              practice={card.practice}
            />
          ) : null}
          {e && (
            <section className="u-inline-micro-exp" aria-label="卡内轻量微交互">
              <Experiment card={card} scope={scope} onUseConclusion={onUseConclusion} inline={true}/>
            </section>
          )}
        </>
      ) : card.lesson ? (
        <ExploreLesson card={card} scope={scope} onClose={onClose} active={active} onUseConclusion={onUseConclusion}/>
      ) : e ? (
        <Experiment card={card} scope={scope} onUseConclusion={onUseConclusion}/>
      ) : rich ? (
        <RichCardBody
          card={card}
          rich={rich}
          visit={visit}
          hasLab={Boolean(extraLab)}
          labTitle={extraLab?.title}
          practice={card.practice}
          onEnterLab={extraLab ? () => onSwitchView?.('lab') : undefined}
        />
      ) : (
        <section className="u-brief">
          <h3 id="rich-formula" tabIndex={-1}>概念</h3>
          <p>{card.definition}</p>
          <p className="u-example"><strong>例子</strong>{card.example}</p>
          <div className="u-pair" id="rich-boundaries" tabIndex={-1}>
            <div><h3>适用条件</h3><p>{card.when}</p></div>
            <div><h3>适用边界</h3><p>{card.cautions}</p></div>
          </div>
          {extraLab && (
            <div className="u-rich-lab-cta" aria-label="进入建模实验室">
              <div className="u-rich-lab-cta-copy">
                <span className="u-rich-pill">{extraLab.badge}</span>
                <h3>{extraLab.title}</h3>
                <p>{extraLab.summary}</p>
              </div>
              <button
                type="button"
                className="u-primary u-rich-lab-btn"
                onClick={() => onSwitchView?.('lab')}
              >
                进入建模实验室 →
              </button>
            </div>
          )}
          <div className={'u-case' + (briefPracticeSkipped ? ' is-skipped' : '')}>
            <div className="u-case-head">
              <div className="u-rich-practice-meta">
                <small>应用练习</small>
                <span className="u-rich-pill subtle">可跳过 · 不强制打分</span>
              </div>
              <button
                type="button"
                className="u-rich-skip-btn"
                aria-expanded={!briefPracticeSkipped}
                onClick={() => setBriefPracticeSkipped((v) => !v)}
              >
                {briefPracticeSkipped ? '展开练习' : '跳过此练习'}
              </button>
            </div>
            {briefPracticeSkipped ? (
              <p className="u-rich-skip-note">已跳过本节应用练习，可随时展开或继续实验。</p>
            ) : (
              <>
                <h3>{card.practice[0]}</h3>
                <details>
                  <summary>查看推理过程（默认折叠）</summary>
                  <p>{card.practice[1]}</p>
                </details>
              </>
            )}
          </div>
          <details>
            <summary>延伸阅读 · 本章案例</summary>
            <h3>{chapter.example[0]}</h3>
            <p>{chapter.example[1]}</p>
            <p>{chapter.example[2]}</p>
          </details>
        </section>
      )}
      {e && !card.lesson && !isInlineConceptCard && (
        <section className="u-pair">
          <div>
            <h3>什么时候用</h3>
            <p>{card.when}</p>
          </div>
          <div>
            <h3>适用边界</h3>
            <p>{card.cautions}</p>
          </div>
        </section>
      )}
      {e && !card.lesson && !isInlineConceptCard && (
        <section className="u-case">
          <small>应用练习</small>
          <h3>{e.transfer}</h3>
          <details>
            <summary>查看推理过程</summary>
            <p>{e.answer}</p>
          </details>
        </section>
      )}
      {(e?.apply || onAddToBreakdown) && <section className="u-apply">
        <h3>{onAddToBreakdown ? '我的选择依据' : '应用到实际问题'}</h3>
        {e?.apply && <p>{e.apply}</p>}
        {onAddToBreakdown && (
          <>
            <textarea
              aria-label="我的选择依据"
              placeholder="这道题满足哪些条件？可以用什么证据检验结果？（选填）"
              value={note}
              onChange={(ev) => editNote(ev.target.value)}
            />
            <small>草稿仅在本次阅读有效，确认后才写入思路树。</small>
          </>
        )}
      </section>}
      <h3 className="u-related">相关方法</h3>
      <div className="u-row">
        {related.filter((other) => CARD_BY_ID.has(other)).map((other) => (
          <button key={other} onClick={(event) => visit(other, event.currentTarget)}>
            {CARD_BY_ID.get(other).title} ↗
          </button>
        ))}
      </div>
      <details className="u-source">
        <summary>资料与延伸阅读</summary>
        <p>{card.sourceBrief}。{card.learning && '实验数据为教学示例。'}</p>
        {chapter.refs.map((n) => (
          <a key={n} target="_blank" rel="noreferrer" href={sources[n - 1][1]}>
            {sources[n - 1][0]} ↗
          </a>
        ))}
      </details>
    </article>
  )
}

const STARTER_PATH_STEPS = [
  { id: 'dictionary', step: '01', subtitle: '先理清字段、主键与量纲' },
  { id: 'variance', step: '02', subtitle: '量化数据离散与波动范围' },
  { id: 'linear-regression', step: '03', subtitle: '拟合变量关系并检验残差' },
  { id: 'linear-programming', step: '04', subtitle: '在约束条件下求最优方案' },
]

const TRAIT_COUNTS = new Map(
  PROBLEM_TRAITS.map((item) => [item.id, cards.filter((c) => matchesProblemTrait(c, item.id)).length]),
)

export function KnowledgeLibrary({
  scope = 'workbench',
  studyTarget,
  onSearchMethods,
  onClearQuery,
  query = '',
  onAddToBreakdown,
  onPlaceMethod,
  deposited,
}) {
  const study = scope !== 'workbench'
  const tabs = study ? ['全部方法', '我的收藏'] : ['实验', '全部方法', '我的收藏']
  const [selected, setTab] = useState(tabs[0]),
    tab = scope === 'experiment' ? '实验' : selected,
    [chapter, setChapter] = useState(''),
    [trait, setTrait] = useState(''),
    [depth, setDepth] = useState(''),
    [active, setActive] = useState(null),
    [activeView, setActiveView] = useState(undefined),
    [starterOpen, setStarterOpen] = useState(true)
  const open = (cardId, view) => {
    setActiveView(view)
    setActive(cardId)
  }
  const stars = useStars()
  const term = query.trim().toLowerCase()
  const experimentsOnly = scope === 'experiment' || (tab === '实验' && !term)
  const inCollection = tab === '我的收藏'
  const starSet = useMemo(() => new Set(stars), [stars])
  const visible = useMemo(() => {
    const list = experimentsOnly ? LAB_CATALOG_IDS.map((id) => CARD_BY_ID.get(id)).filter(Boolean) : cards
    const filtered = list.filter(
      (c) =>
        (!inCollection || starSet.has(c.id) || [...starSet].some((id) => resolveCardId(id) === c.id)) &&
        (tab !== '全部方法' || !chapter || String(c.chapter) === chapter) &&
        (tab !== '全部方法' || !trait || matchesProblemTrait(c, trait)) &&
        (!experimentsOnly || !depth || c.learning?.depth === depth) &&
        (!term || CARD_SEARCH_HAYSTACK.get(c.id)?.includes(term)),
    )
    if (term) filtered.sort((a, b) => Number(b.title.toLowerCase() === term) - Number(a.title.toLowerCase() === term))
    return filtered
  }, [experimentsOnly, inCollection, starSet, tab, chapter, trait, depth, term])
  const hasFilter = tab === '全部方法' && Boolean(trait || chapter || (term && onClearQuery))
  function resetFilters() {
    setTrait('')
    setChapter('')
    onClearQuery?.()
  }
  function pickTrait(nextTrait) {
    setTrait(nextTrait)
    if (nextTrait && chapter) {
      const target = PROBLEM_TRAITS.find((item) => item.id === nextTrait)
      if (target && !target.chapters.includes(Number(chapter))) setChapter('')
    }
  }
  function pickChapter(nextChapter) {
    setChapter(nextChapter)
    if (nextChapter && trait) {
      const target = PROBLEM_TRAITS.find((item) => item.id === trait)
      if (target && !target.chapters.includes(Number(nextChapter))) setTrait('')
    }
  }
  const old = useMemo(
    () =>
      stars.filter(
        (id) =>
          !CARD_BY_ID.has(resolveCardId(id)) &&
          typeof archivedTitles[id] === 'string' &&
          archivedTitles[id].toLowerCase().includes(term),
      ),
    [stars, term],
  )
  const draggable = !!(onAddToBreakdown || onPlaceMethod)
  return (
    <div className="u-studio u-library">
      <div className="u-tabs" hidden={scope === 'experiment'}>
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t)
              setChapter('')
              setTrait('')
            }}
          >
            {t === '实验' && term ? '搜索结果' : t}
          </button>
        ))}
      </div>
      <div className="u-count">
        {experimentsOnly ? (
          <select aria-label="按学习深度筛选实验" value={depth} onChange={(ev) => setDepth(ev.target.value)}>
            <option value="">全部深度</option>
            {LAB_DEPTH_ENTRIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ) : tab === '全部方法' ? (
          <select aria-label="按章节筛选" value={chapter} onChange={(ev) => pickChapter(ev.target.value)}>
            <option value="">全部章节</option>
            {chapters.map((c, i) => (
              <option key={c.title} value={i}>
                {c.title}
              </option>
            ))}
          </select>
        ) : (
          <span>{term ? '搜索结果' : '已收藏方法'}</span>
        )}
        <div className="u-count-meta">
          <span aria-live="polite">
            {tab === '全部方法' ? `已匹配 ${visible.length} / ${cards.length} 项` : experimentsOnly ? `基础实验 ${visible.length} 项` : `${visible.length} 项`}
          </span>
          {hasFilter && (
            <button type="button" className="u-reset-btn" onClick={resetFilters}>
              重置筛选
            </button>
          )}
        </div>
      </div>
      {scope === 'study' && tab === '全部方法' && (
        <section className="u-trait-bar" aria-label="按问题特征筛方法">
          <span className="u-trait-label">按问题特征筛方法</span>
          <div className="u-trait-pills" role="group" aria-label="按建模目标筛选方法">
            <button
              type="button"
              className="u-trait-pill"
              aria-pressed={!trait}
              onClick={() => pickTrait('')}
            >
              <span>全部</span>
              <span className="u-trait-count">{cards.length}</span>
            </button>
            {PROBLEM_TRAITS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="u-trait-pill"
                aria-pressed={trait === item.id}
                onClick={() => pickTrait(trait === item.id ? '' : item.id)}
              >
                <span>{item.label}</span>
                <span className="u-trait-count">{TRAIT_COUNTS.get(item.id)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {scope === 'study' && tab === '全部方法' && !term && !chapter && !trait && (
        <section className="u-starter-ribbon" aria-label="新手 4 步起步路径">
          <div className="u-starter-head">
            <div className="u-starter-title-wrap">
              <span className="u-starter-badge">新手路径</span>
              <h2 className="u-starter-title">新手从这里开始 · 4 步核心路径</h2>
              <span className="u-starter-sub">可按此顺序入门，四张卡相互独立，按题目需要选用</span>
            </div>
            <button
              type="button"
              className="u-starter-toggle"
              aria-expanded={starterOpen}
              onClick={() => setStarterOpen((v) => !v)}
            >
              {starterOpen ? '收起' : '展开'}
            </button>
          </div>
          {starterOpen && (
            <div className="u-starter-grid">
              {STARTER_PATH_STEPS.map((item, idx) => {
                const c = CARD_BY_ID.get(item.id)
                if (!c) return null
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="u-starter-card"
                    onClick={() => open(item.id)}
                  >
                    <span className="u-starter-step">第 {idx + 1} 步</span>
                    <strong>{c.title}</strong>
                    <span className="u-starter-desc">{item.subtitle}</span>
                    <span className="u-starter-go" aria-hidden="true">打开卡片 ↗</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}
      {experimentsOnly && (() => {
        const matchingExtra = ALL_NEW_UNIVERSITY_LABS.filter((lab) => {
          const cardObj = CARD_BY_ID.get(lab.cardId)
          if (!cardObj) return false
          if (depth && lab.depth !== depth) return false
          if (!term) return true
          const hay = (lab.title + ' ' + lab.summary + ' ' + (CARD_SEARCH_HAYSTACK.get(lab.cardId) || '')).toLowerCase()
          return hay.includes(term)
        })
        if (!matchingExtra.length) return null
        return (
          <section className="u-extra-labs-shelf" aria-label="新增总纲建模实验室">
            <div className="u-extra-labs-head">
              <h2>专题建模实验室（卡片 ⇄ 实验原位往返）</h2>
              <span>{matchingExtra.length} 项深度交互 · 支持返回卡片查公式并保留进度</span>
            </div>
            <div className="u-extra-labs-grid">
              {matchingExtra.map((lab) => (
                <button
                  key={lab.id}
                  type="button"
                  className="u-extra-lab-card"
                  onClick={() => open(lab.cardId, 'lab')}
                >
                  <span className="u-extra-lab-badge">{lab.badge} · {lab.approach}</span>
                  <strong>{lab.title}</strong>
                  <p>{lab.summary}</p>
                  <span className="u-extra-lab-go" aria-hidden="true">进入实验室 →</span>
                </button>
              ))}
            </div>
          </section>
        )
      })()}
      <nav aria-label="知识卡片目录">
        {visible.map((c) => (
          <button
            key={c.id}
            type="button"
            className={'kl-entry u-entry' + ((c.exp || c.lesson) && !c.inlineInteractive ? ' is-lab' : '') + (c.inlineInteractive ? ' is-inline' : '')}
            onClick={() => open(c.id)}
            draggable={draggable}
            onDragStart={(ev) => {
              ev.dataTransfer.setData(KNOWLEDGE_CARD_DRAG_TYPE, c.id)
              ev.dataTransfer.setData('text/plain', c.title)
              ev.dataTransfer.effectAllowed = 'copy'
            }}
          >
            {(c.exp || c.lesson || c.inlineInteractive) && (
              <span className="u-figure">
                <Drawing id={c.id} />
              </span>
            )}
            <span className="u-entry-body">
              <span className="u-kicker">
                {c.inlineInteractive
                  ? '知识卡 · 内嵌微交互 · ' + c.tag
                  : c.learning
                    ? `实验 · ${EXPERIMENT_DEPTHS[c.learning.depth]} · ${c.learning.approach}`
                    : '速查 · ' + c.tag}
              </span>
              <b>{c.title}</b>
              <span>{c.question}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </nav>
      {inCollection && old.length > 0 && (
        <details className="u-source" open>
          <summary>已归档收藏 · {old.length}</summary>
          <p>保留原题名，相关速查可另行收藏。</p>
          {old.map((id) => (
            <p key={id}>
              {archivedTitles[id]}{' '}
              {companion[id] && <button onClick={() => open(companion[id])}>相关速查 ↗</button>}
            </p>
          ))}
        </details>
      )}
      {!visible.length && !(inCollection && old.length > 0) && (
        <div className="u-empty">
          <p role="status">{inCollection
            ? stars.length ? '收藏中没有符合条件的方法。' : '暂无收藏。打开卡片后，选择右上角的星标即可收藏。'
            : experimentsOnly
              ? depth ? '当前深度下没有匹配的实验。' : '实验室只列出可操作的实验。查找概念或定义，请使用方法库。'
              : chapter ? '当前章节没有匹配的方法。' : '未找到对应的方法。可尝试关键词，例如「拟合」或「抽样」。'}</p>
          {experimentsOnly && depth && <button onClick={()=>setDepth('')}>查看全部深度</button>}
          {!experimentsOnly && chapter && <button onClick={()=>setChapter('')}>查看全部章节</button>}
          {inCollection && <button onClick={()=>setTab('全部方法')}>查看全部方法</button>}
          {scope === 'experiment' && term && onSearchMethods &&
            <a href="#/university" onClick={onSearchMethods}>在方法库搜索「{query.trim()}」</a>}
        </div>
      )}
      {active && (
        <Reader
          scope={scope}
          initial={active}
          initialView={activeView}
          onClose={() => open(null)}
          {...{ onAddToBreakdown, onPlaceMethod, deposited, studyTarget }}
        />
      )}
    </div>
  )
}

export function MethodReferences({ node }) {
  const [active, open] = useState(null)
  const ids = new Set([node.methodCardId])
  for (const ref of node.refs || []) {
    if (typeof ref === 'string' && ref.startsWith('知识卡片：')) ids.add(cards.find(card => '知识卡片：' + card.title === ref)?.id)
  }
  return <>
    {[...ids].filter(id => CARD_BY_ID.has(id)).map(id =>
      <button type="button" key={id} className="focus-text-action" aria-haspopup="dialog" onClick={() => open(id)}>
        回看{CARD_BY_ID.get(id).title} ↗
      </button>)}
    {active && <Reader initial={active} scope="study" returnLabel="返回思路树" onClose={() => open(null)} />}
  </>
}

export function KnowledgeCard({
  cardId,
  defaultOpen = false,
  label,
  reason,
  onAddToBreakdown,
  added = false,
}) {
  const [active, open] = useState(defaultOpen)
  const card = CARD_BY_ID.get(cardId)
  if (!card) return null
  return (
    <article className="u-studio u-recall" aria-label={card.title}>
      <button aria-haspopup="dialog" onClick={() => open(true)}>
        <small>
          {card.exp || card.lesson ? '互动实验' : '方法速查'}　{label} {reason}
        </small>
        <strong>{card.title} ↗</strong>
        {card.question}
      </button>
      {active && (
        <Reader
          initial={cardId}
          onClose={() => open(false)}
          onAddToBreakdown={onAddToBreakdown}
          deposited={added ? new Set(['card:' + cardId]) : undefined}
        />
      )}
    </article>
  )
}
