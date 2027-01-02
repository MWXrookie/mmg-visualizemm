import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Reflection, Sketch } from '../components/Lesson.jsx'
import { IconStar } from '../components/Icons.jsx'
import { SECONDARY_CARDS as CARDS, findSecondaryCard, lessons, levelLabel } from '../secondary/catalog.js'
import { CardExample } from '../secondary/demos.jsx'
import {
  loadSecondaryFavorites, saveSecondaryFavorites, loadLastViewed, saveLastViewed,
} from '../secondary/storage.js'
import { casesUsingCard, findSecondaryCase } from '../secondary/workbench/cases.js'
import { openProblemHref } from '../secondary/open-workbench/OpenWorkbench.jsx'
import { parseSecondaryHash } from '../secondary/routes.js'
import '../components/lesson.css'

function caseHref(caseId, step) {
  const base = '#/secondary/cases/' + caseId
  return Number.isInteger(step) && step >= 0 && step <= 4 ? base + '?step=' + (step + 1) : base
}

function casesTitle(caseId) {
  return findSecondaryCase(caseId)?.title || caseId
}

// 卡片地址：#/secondary/cards 是目录，#/secondary/<卡片 id> 直接打开一张卡。
const LIST_HASH = '#/secondary/cards'

function cardIdFromHash(hash = location.hash) {
  const route = parseSecondaryHash(hash)
  return route.kind === 'card' ? route.cardId : null
}

// 从课堂案例或学生自由建模问题跳来时，记录要返回的原位置与步骤。
function returnTargetFromHash(hash = location.hash) {
  const route = parseSecondaryHash(hash)
  if (route.kind !== 'card') return null
  if (route.fromOpen) return { kind: 'open', id: route.fromOpen, step: route.step }
  if (route.fromCase) return { kind: 'case', id: route.fromCase, step: route.step }
  return null
}

function isSecondaryHash(hash = location.hash) {
  // 课堂案例、教师备课台与小数据探索工坊等子路由由 SecondarySection 接管，这里只处理知识卡目录与单卡页。
  const kind = parseSecondaryHash(hash).kind
  return kind === 'cards' || kind === 'card'
}

export default function SecondaryCards() {
  const [level, setLevel] = useState(() => levelLabel(findSecondaryCard(cardIdFromHash())?.level) || '初中')
  const [selected, setSelected] = useState(() => cardIdFromHash())
  const [returnTarget, setReturnTarget] = useState(() => returnTargetFromHash())
  const [favorites, setFavorites] = useState(() => loadSecondaryFavorites())
  const [lastViewed, setLastViewed] = useState(() => loadLastViewed())
  const cardTitle = useRef(null)
  const lastButton = useRef(null)
  // 从目录点开的卡片记一条历史，浏览器「后退」回到目录；直接用链接打开的卡片没有这条记录。
  const openedFromList = useRef(false)
  const card = CARDS.find(({ id }) => id === selected)
  const visible = CARDS.filter((entry) => level === '收藏' ? favorites.includes(entry.id) : levelLabel(entry.level) === level)
  // 上一张 / 下一张：在收藏里打开时按收藏顺序，否则按本卡所属学段的目录顺序。
  const sequence = card && level === '收藏' && favorites.includes(card.id)
    ? visible
    : CARDS.filter((entry) => entry.level === card?.level)
  const position = card ? sequence.findIndex(({ id }) => id === card.id) : -1
  const previous = position > 0 ? sequence[position - 1] : null
  const next = position >= 0 && position < sequence.length - 1 ? sequence[position + 1] : null

  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (selected) {
      cardTitle.current?.closest('article')?.scrollIntoView({block: 'start'})
      cardTitle.current?.focus({ preventScroll: true })
    } else if (restoreFocus.current) {
      restoreFocus.current = false
      document.getElementById(lastButton.current)?.focus()
    }
  }, [selected])

  useEffect(() => {
    if (!selected) return
    saveLastViewed(selected)
    setLastViewed(selected)
  }, [selected])

  useEffect(() => {
    const syncFromHash = () => {
      if (!isSecondaryHash()) return
      const id = cardIdFromHash()
      setReturnTarget(returnTargetFromHash())
      if (!id && location.hash !== LIST_HASH) history.replaceState(history.state, '', LIST_HASH)
      setSelected((current) => {
        if (current && !id) restoreFocus.current = true
        return id
      })
      if (id) {
        const target = CARDS.find((entry) => entry.id === id)
        setLevel((current) => current === '收藏' || current === levelLabel(target.level) ? current : levelLabel(target.level))
      }
    }
    // 直接打开未知卡片地址时，回到目录地址。
    if (isSecondaryHash() && !cardIdFromHash() && location.hash !== LIST_HASH) {
      history.replaceState(history.state, '', LIST_HASH)
    }
    addEventListener('hashchange', syncFromHash)
    addEventListener('popstate', syncFromHash)
    return () => {
      removeEventListener('hashchange', syncFromHash)
      removeEventListener('popstate', syncFromHash)
    }
  }, [])

  function openCard(id, fromList) {
    // 从课堂案例或自由建模问题跳来切换上一张 / 下一张时，保留原位返回信息。
    const backQuery = returnTarget
      ? '?from=' + returnTarget.kind + ':' + returnTarget.id + (Number.isInteger(returnTarget.step) ? '&step=' + (returnTarget.step + 1) : '')
      : ''
    if (fromList) {
      lastButton.current = 'secondary-card-' + id
      openedFromList.current = true
      location.hash = '#/secondary/' + id
    } else {
      history.replaceState(history.state, '', '#/secondary/' + id + backQuery)
    }
    setSelected(id)
  }

  function returnToList() {
    restoreFocus.current = true
    if (openedFromList.current && cardIdFromHash()) {
      openedFromList.current = false
      history.back()
      return
    }
    if (location.hash !== LIST_HASH) history.replaceState(history.state, '', LIST_HASH)
    setSelected(null)
  }

  function chooseLevel(group) {
    setLevel(group)
    if (selected) {
      restoreFocus.current = false
      openedFromList.current = false
      if (location.hash !== LIST_HASH) history.replaceState(history.state, '', LIST_HASH)
    }
    setSelected(null)
  }

  function toggleFavorite() {
    const nextFavorites = favorites.includes(selected) ? favorites.filter((id) => id !== selected) : [...favorites, selected]
    setFavorites(nextFavorites)
    saveSecondaryFavorites(nextFavorites)
  }

  return (
    <section className="secondary-library" aria-labelledby="secondary-library-title">
      <div className="secondary-library-heading">
        <h2 id="secondary-library-title">中学建模知识卡</h2>
        <a className="secondary-map-shortcut" href="#/secondary/map">知识图谱与进度地图 →</a>
      </div>
      <div className="kl-scopes" role="group" aria-label="选择学段">
        {['初中', '高中', '收藏'].map((group) => (
          <button key={group} type="button" aria-pressed={level === group} onClick={() => chooseLevel(group)}>{group}</button>
        ))}
      </div>
      {card ? <article className="secondary-reader" key={card.id}>
        <div className="secondary-reader-actions">
          {returnTarget?.kind === 'open' ? (
            <a className="btn btn-ghost secondary-return-case" href={openProblemHref(returnTarget.id, returnTarget.step ?? undefined)}>
              ← 返回我的建模问题
            </a>
          ) : returnTarget?.kind === 'case' ? (
            <a className="btn btn-ghost secondary-return-case" href={caseHref(returnTarget.id, returnTarget.step ?? undefined)}>
              ← 返回课堂案例：{casesTitle(returnTarget.id)}
            </a>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={returnToList}>← 返回卡片</button>
          )}
          <button type="button" className="btn btn-ghost" aria-pressed={favorites.includes(selected)} onClick={toggleFavorite}>
            <IconStar size={16} filled={favorites.includes(selected)} /> {favorites.includes(selected) ? '已收藏' : '收藏卡片'}
          </button>
        </div>
        <div className="lesson-study">
          <div className="lesson-reading">
            <p className="secondary-topic">{levelLabel(card.level)} · {card.topic}</p>
            <h3 ref={cardTitle} tabIndex={-1}>{card.title}</h3>
            <p className="lesson-prompt">{lessons[card.id].prompt}</p>
            <p className="secondary-definition">{card.definition}</p>
            <section className="secondary-section">
              <h4>在哪里会用到</h4>
              <p>{card.applications}</p>
            </section>
            <section className="secondary-section secondary-boundary">
              <h4>容易混淆的地方</h4>
              <p>{card.boundary}</p>
            </section>
            {Array.isArray(card.formulaSpecs) && card.formulaSpecs.length > 0 && (
              <section className="secondary-section secondary-formula-specs" aria-label="核心关系与符号说明">
                <h4>核心公式与符号说明</h4>
                {card.formulaSpecs.map((spec, sIdx) => (
                  <div key={sIdx} className="secondary-formula-block">
                    <p className="secondary-formula-expr"><code>{spec.expression}</code></p>
                    {Array.isArray(spec.symbols) && spec.symbols.length > 0 && (
                      <ul className="secondary-symbol-list">
                        {spec.symbols.map((sym, i) => (
                          <li key={i}>
                            <strong>{sym.symbol}</strong>：{sym.meaning}{sym.unit ? (sym.unit === '运算符号' ? '（运算符号）' : `（单位：${sym.unit}）`) : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                    {spec.domain && <p className="secondary-formula-domain">适用前提：{spec.domain}</p>}
                  </div>
                ))}
              </section>
            )}
            {card.modelChoiceBoundary && (
              <section className="secondary-section secondary-choice-boundary" aria-label="选用与排除边界">
                <h4>什么时候该用 / 不该用</h4>
                <p><strong>适合用：</strong>{card.modelChoiceBoundary.whenToUse}</p>
                <p><strong>不适合用：</strong>{card.modelChoiceBoundary.whenNotToUse}</p>
                {card.modelChoiceBoundary.alternative && (
                  <p><strong>替代思路：</strong>{card.modelChoiceBoundary.alternative}</p>
                )}
              </section>
            )}
            {card.workedExample && (
              <details className="secondary-section secondary-worked-example">
                <summary>展开看分步算例：{card.workedExample.scenario}</summary>
                {Array.isArray(card.workedExample.givens) && card.workedExample.givens.length > 0 && (
                  <p><strong>已知条件：</strong>{card.workedExample.givens.join('；')}</p>
                )}
                <p><strong>推算过程：</strong>{card.workedExample.calculation}</p>
                <p><strong>结论：</strong>{card.workedExample.conclusion}</p>
              </details>
            )}
            {card.counterexample && (
              <details className="secondary-section secondary-counterexample">
                <summary>展开看易错反例：{card.counterexample.title}</summary>
                <p><strong>情境：</strong>{card.counterexample.setup}</p>
                <p><strong>常见误用：</strong>{card.counterexample.wrongMove}</p>
                <p><strong>为什么会失效：</strong>{card.counterexample.whyItFails}</p>
                <p><strong>正确做法：</strong>{card.counterexample.correction}</p>
              </details>
            )}
          </div>
          <section className="secondary-section lesson-lab">
            <h4>互动示例 · {card.example}</h4>
            <p>{card.context}</p>
            <p>{card.activity}</p>
            <CardExample card={card} />
          </section>
        </div>
        <Reflection id={card.id} />
        {casesUsingCard(card.id).length > 0 && <div className="secondary-case-links">
          <span>在课堂案例里用一用</span>
          {casesUsingCard(card.id).map((item) => <a key={item.id} className="scw-chip" href={caseHref(item.id)}>{levelLabel(item.level)} · {item.title} →</a>)}
        </div>}
        {({
          'sample-bias': { id: 'simpson', label: '抽样偏差与分组反转（辛普森微实验）' },
          'periodic-phase': { id: 'wave-growth', label: '波动叠加与有上限增长微实验' },
          'growth-compare': { id: 'wave-growth', label: '波动叠加与有上限增长微实验' },
          'frequency-probability-estimate': { id: 'monte-carlo', label: '随机模拟与频率收敛微实验' },
          'water-check': { id: 'monte-carlo', label: '随机模拟与频率收敛微实验' },
        }[card.id]) && (() => {
          const targetLab = {
            'sample-bias': { id: 'simpson', label: '抽样偏差与分组反转（辛普森微实验）' },
            'periodic-phase': { id: 'wave-growth', label: '波动叠加与有上限增长微实验' },
            'growth-compare': { id: 'wave-growth', label: '波动叠加与有上限增长微实验' },
            'frequency-probability-estimate': { id: 'monte-carlo', label: '随机模拟与频率收敛微实验' },
            'water-check': { id: 'monte-carlo', label: '随机模拟与频率收敛微实验' },
          }[card.id]
          return (
            <div className="secondary-case-links">
              <span>在课标微实验里亲手试一试</span>
              <a className="scw-chip" href={`#/secondary/labs/${targetLab.id}`}>{targetLab.label} →</a>
            </div>
          )
        })()}
        <nav className="secondary-pager" aria-label="相邻卡片">
          {previous ? <button type="button" className="btn btn-ghost secondary-pager-prev" onClick={() => openCard(previous.id, false)}>
            <span aria-hidden="true">← </span>上一张：{previous.title}
          </button> : <span />}
          <span className="secondary-pager-position">{level === '收藏' && favorites.includes(card.id) ? '收藏' : levelLabel(card.level)} {position + 1} / {sequence.length}</span>
          {next ? <button type="button" className="btn btn-ghost secondary-pager-next" onClick={() => openCard(next.id, false)}>
            下一张：{next.title}<span aria-hidden="true"> →</span>
          </button> : <span />}
        </nav>
      </article> : visible.length > 0 ? <div className="secondary-card-list">
        {visible.map((entry) => (
          <button key={entry.id} id={'secondary-card-' + entry.id} type="button" className="kl-entry"
            onClick={() => openCard(entry.id, true)}>
            <span className="lesson-cover"><Sketch id={entry.id} /></span>
            <span className="lesson-entry-text"><small>{levelLabel(entry.level)} · {entry.topic}</small><strong>{entry.title}</strong>
              {entry.id === lastViewed && <span className="secondary-last-viewed">上次看到</span>}
              <span>{lessons[entry.id].prompt}</span>
            </span>
          </button>
        ))}
      </div> : <p className="kl-empty">还没有收藏。打开一张卡片，即可收藏。</p>}
    </section>
  )
}
