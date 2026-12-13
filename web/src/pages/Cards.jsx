import React, { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { IconStar, IconPlus, IconRefresh } from '../components/Icons.jsx'
import { loadFavorites, saveFavorites } from '../store.js'
import { chapters, sources } from '../university/guide.js'
import { cards, experiments, explorations, CARD_BY_ID, archivedTitles, companion } from '../university/catalog.js'
import { labs } from '../university/Lab.jsx'
import '../university/studio.css'

export {
  CARD_BY_ID,
  getCardWorkflow,
  methodThinkingPrompt,
  findConceptMatches,
  findConcepts,
  findConcept,
} from '../university/catalog.js'
export const ALL_CARD_IDS = cards.map((c) => c.id)
export const CARD_STARTER_IDS = [...new Set([...Object.keys(explorations), ...Object.keys(experiments)])]
export const KNOWLEDGE_CARD_DRAG_TYPE = 'application/x-mmg-knowledge-card'

const subscribe = (callback) => {
  window.addEventListener('mmg-stars', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('mmg-stars', callback)
    window.removeEventListener('storage', callback)
  }
}
const starSnapshot = () => JSON.stringify(loadFavorites())
function useStars() {
  return JSON.parse(useSyncExternalStore(subscribe, starSnapshot))
}
function Star({ id }) {
  const saved = useStars().includes(id)
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => {
        const old = loadFavorites()
        saveFavorites(saved ? old.filter((x) => x !== id) : [...new Set([...old, id])])
        window.dispatchEvent(new Event('mmg-stars'))
      }}
    >
      <IconStar size={16} filled={saved} />
      {saved ? '已收藏' : '收藏方法'}
    </button>
  )
}

function Drawing({ id }) {
  const curves = {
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
  return (
    <svg viewBox="0 0 120 72" fill="none" aria-hidden="true" strokeLinecap="round">
      {curves[id].map((d, i) => (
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

function Experiment({ card, scope }) {
  const [labFirst, setLabFirst] = useState(scope === 'experiment')
  const [choice, choose] = useState(null),
    [reset, restart] = useState(0)
  const e = card.exp,
    Lab = labs[card.id]
  const explanation = (
    <section key="explanation" className="u-exposition">
      <h3>先猜一猜</h3>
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
          <b>{choice === e.correct ? '判断正确。' : '再看一眼图中的变化。'}</b>
          {e.why}
        </p>
      )}
      <h3>理解原理</h3>
      <p>{card.definition}</p>
      <div
        className="u-equation"
        dangerouslySetInnerHTML={{ __html: katex.renderToString(e.formula, { displayMode: true }) }}
      />
      <p className="u-symbols">{e.symbols}</p>
    </section>
  )
  const bench = (
    <section key="bench" className="u-bench">
      <div className="u-bench-top">
        <h3>动手实验</h3>
        <button onClick={() => restart(reset + 1)}>
          <IconRefresh size={14} />
          重置
        </button>
      </div>
      <p>{e.lab}</p>
      <Lab key={reset} />
    </section>
  )
  return (
    <>
      {scope && scope !== 'workbench' && (
        <div className="u-row u-order">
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

function ExploreLesson({card, onClose, scope}) {
  const frame = useRef(null)
  const [extended, setExtended] = useState(false)
  const close = useRef(onClose)
  close.current = onClose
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
        el.style.height = Math.ceil(doc.body.getBoundingClientRect().height) + 2 + 'px'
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
    {card.exp && <div className="u-row u-order">
      <button aria-pressed={!extended} onClick={()=>setExtended(false)}>引导探索</button>
      <button aria-pressed={extended} onClick={()=>setExtended(true)}>进阶实验与 Python</button>
    </div>}
    <iframe hidden={extended} ref={frame} className="u-explore" title={card.title+' · 引导探索'}
      src={'./MMG-Explore.html?lesson='+card.lesson[0]+'&embedded=1'} />
    {card.exp && <div hidden={!extended}>
      <p>以下是独立的补充算例，Python 复算使用这里的数据。</p>
      <Experiment card={card} scope={scope}/>
      <section className="u-case">
        <h3>{card.exp.transfer}</h3>
        <details><summary>查看推理过程</summary><p>{card.exp.answer}</p></details>
      </section>
    </div>}
  </>
}

export function Reader({ initial, scope, onClose, onAddToBreakdown, onPlaceMethod, deposited }) {
  const dialog = useRef(null),
    scroll = useRef(null),
    heading = useRef(null),
    label = useId()
  const [trail, setTrail] = useState([initial]),
    [notes, setNotes] = useState({})
  const id = trail.at(-1),
    card = CARD_BY_ID.get(id),
    e = card.exp
  const chapter = chapters[card.chapter],
    note = notes[id] || ''
  const related =
    e?.related ||
    cards
      .filter((c) => c.chapter === card.chapter && c.id !== id)
      .sort((a, b) => Number(!!b.exp) - Number(!!a.exp))
      .slice(0, 3)
      .map((c) => c.id)
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    scroll.current.scrollTop = 0
    heading.current.focus({ preventScroll: true })
  }, [id])
  function add() {
    onClose()
    onAddToBreakdown({ ...card, studentNote: note.trim() })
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
          <button onClick={onClose}>← 返回卡片</button>
          {trail.length > 1 && <button onClick={() => setTrail(trail.slice(0, -1))}>上一张</button>}
          <div className="u-space" />
          <Star id={id} />
        </div>
        <div ref={scroll} className="u-scroll">
          <article key={id}>
            <div className="u-byline">
              {card.lesson ? '探索实验　/　' + card.lesson[1] : e
                ? '实验 ' + e.unit + '　/　' + e.kind
                : '速查　/　' + chapter.title + '　·　' + { A: '基础', B: '常用', C: '专题' }[card.level]}
            </div>
            <h2 id={label} ref={heading} tabIndex={-1}>
              {card.title}
            </h2>
            {!card.lesson && <p className="u-question">{card.question}</p>}
            {card.lesson ? (
              <ExploreLesson card={card} scope={scope} onClose={onClose} />
            ) : e ? (
              <Experiment card={card} scope={scope} />
            ) : (
              <section className="u-brief">
                <h3>如何使用</h3>
                <p>{card.when}</p>
                <h3>适用边界</h3>
                <p>{card.cautions}</p>
                <div className="u-case">
                  <small>随堂推演</small>
                  <h3>{card.practice[0]}</h3>
                  <details>
                    <summary>查看推理过程</summary>
                    <p>{card.practice[1]}</p>
                  </details>
                </div>
                <details>
                  <summary>延伸阅读 · 本章案例</summary>
                  <h3>{chapter.example[0]}</h3>
                  <p>{chapter.example[1]}</p>
                  <p>{chapter.example[2]}</p>
                </details>
              </section>
            )}
            {e && !card.lesson && (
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
            {e && !card.lesson && (
              <section className="u-case">
                <small>迁移练习</small>
                <h3>{e.transfer}</h3>
                <details>
                  <summary>查看推理过程</summary>
                  <p>{e.answer}</p>
                </details>
              </section>
            )}
            <section className="u-apply">
              <h3>{onAddToBreakdown || onPlaceMethod ? '回到你的题目' : '试着用一用'}</h3>
              <p>{(card.lesson ? card.when : e?.apply) || '想一个可以用到这个方法的问题。它能回答什么？哪条假设可能不成立？'}</p>
              {onAddToBreakdown && (
                <>
                  <textarea
                    aria-label="我的选择依据"
                    placeholder="我的数据满足哪些条件？我准备用什么证据检验结果？"
                    value={note}
                    onChange={(ev) => setNotes({ ...notes, [id]: ev.target.value })}
                  />
                  <small>草稿只在本次阅读保留。选择「加入思路树」后可在预览里确认。</small>
                </>
              )}
            </section>
            <h3>接着读</h3>
            <div className="u-row">
              {related.map((other) => (
                <button key={other} onClick={() => setTrail([...trail, other])}>
                  {CARD_BY_ID.get(other).title} ↗
                </button>
              ))}
            </div>
            <details className="u-source">
              <summary>资料与延伸阅读</summary>
              <p>{card.sourceBrief}。本章参考如下，实验为教学构造。</p>
              {chapter.refs.map((n) => (
                <a key={n} target="_blank" rel="noreferrer" href={sources[n - 1][1]}>
                  {sources[n - 1][0]} ↗
                </a>
              ))}
            </details>
          </article>
        </div>
        {(onPlaceMethod || onAddToBreakdown) && (
          <div className="u-footer">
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
                {deposited?.has('card:' + id) ? '已加入思路树' : '加入思路树'}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  )
}

export function KnowledgeLibrary({
  scope = 'workbench',
  query = '',
  onAddToBreakdown,
  onPlaceMethod,
  deposited,
}) {
  const study = scope !== 'workbench'
  const tabs = study ? ['全部方法', '我的收藏'] : ['实验', '全部方法', '我的收藏']
  const [selected, setTab] = useState(tabs[0]),
    tab = scope === 'experiment' ? '实验' : selected,
    [chapter, filter] = useState(''),
    [active, open] = useState(null)
  const stars = useStars()
  const term = query.trim().toLowerCase()
  const experimentsOnly = scope === 'experiment' || (tab === '实验' && !term)
  const inCollection = tab === '我的收藏'
  const list = experimentsOnly ? CARD_STARTER_IDS.map((id) => CARD_BY_ID.get(id)) : cards
  const visible = list.filter(
    (c) =>
      (!inCollection || stars.includes(c.id)) &&
      (tab !== '全部方法' || !chapter || String(c.chapter) === chapter) &&
      (!term ||
        [c.title, c.question, c.tag, ...c.terms, c.when, c.cautions].join(' ').toLowerCase().includes(term)),
  )
  const old = stars.filter(
    (id) =>
      !CARD_BY_ID.has(id) &&
      typeof archivedTitles[id] === 'string' &&
      archivedTitles[id].toLowerCase().includes(term),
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
              filter('')
            }}
          >
            {t === '实验' && term ? '搜索结果' : t}
          </button>
        ))}
      </div>
      {tab === '全部方法' && (
        <select aria-label="按章节筛选" value={chapter} onChange={(ev) => filter(ev.target.value)}>
          <option value="">全部章节</option>
          {chapters.map((c, i) => (
            <option key={c.title} value={i}>
              {c.title}
            </option>
          ))}
        </select>
      )}
      <div className="u-count">
        {experimentsOnly ? '选一个问题，动手验证' : term ? '搜索结果' : '方法目录'}
        <span>{visible.length} 项</span>
      </div>
      <nav aria-label="知识卡片目录">
        {visible.map((c) => (
          <button
            key={c.id}
            type="button"
            className={'kl-entry u-entry' + (c.exp || c.lesson ? ' is-lab' : '')}
            onClick={() => open(c.id)}
            draggable={draggable}
            onDragStart={(ev) => {
              ev.dataTransfer.setData(KNOWLEDGE_CARD_DRAG_TYPE, c.id)
              ev.dataTransfer.setData('text/plain', c.title)
              ev.dataTransfer.effectAllowed = 'copy'
            }}
          >
            {(c.exp || c.lesson) && (
              <span className="u-figure">
                <Drawing id={c.id} />
              </span>
            )}
            <span className="u-entry-body">
              <span className="u-kicker">
                {c.lesson ? '实验　' + c.lesson[1] : c.exp ? '实验 ' + c.exp.unit + '　' + c.exp.kind : '速查　' + c.tag}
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
        <p>{inCollection ? '还没有匹配的收藏。' : '没有匹配的内容，请调整关键词或章节。'}</p>
      )}
      {active && (
        <Reader
          scope={scope}
          initial={active}
          onClose={() => open(null)}
          {...{ onAddToBreakdown, onPlaceMethod, deposited }}
        />
      )}
    </div>
  )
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
