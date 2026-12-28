import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Reflection, Sketch } from '../components/Lesson.jsx'
import { IconStar } from '../components/Icons.jsx'
import { SECONDARY_CARDS as CARDS, findSecondaryCard, lessons, levelLabel } from '../secondary/catalog.js'
import { CardExample } from '../secondary/demos.jsx'
import {
  loadSecondaryFavorites, saveSecondaryFavorites, loadLastViewed, saveLastViewed,
} from '../secondary/storage.js'
import { casesUsingCard, findSecondaryCase } from '../secondary/workbench/cases.js'
import { caseHref } from '../secondary/workbench/CaseWorkbench.jsx'
import { parseSecondaryHash } from '../secondary/routes.js'
import '../components/lesson.css'

function casesTitle(caseId) {
  return findSecondaryCase(caseId)?.title || caseId
}

// 卡片地址：#/secondary 是目录，#/secondary/<卡片 id> 直接打开一张卡。
const LIST_HASH = '#/secondary'

function cardIdFromHash(hash = location.hash) {
  const route = parseSecondaryHash(hash)
  return route.kind === 'card' ? route.cardId : null
}

// 从课堂案例跳来时，记录要返回的案例与环节。
function caseReturnFromHash(hash = location.hash) {
  const route = parseSecondaryHash(hash)
  return route.kind === 'card' && route.fromCase ? { caseId: route.fromCase, step: route.step } : null
}

function isSecondaryHash(hash = location.hash) {
  // 课堂案例地址由 SecondarySection 接管，这里不处理。
  if (/^#\/secondary\/cases(\/|\?|$)/.test(hash)) return false
  return hash === LIST_HASH || hash.startsWith(LIST_HASH + '/')
}

export default function SecondaryCards() {
  const [level, setLevel] = useState(() => levelLabel(findSecondaryCard(cardIdFromHash())?.level) || '初中')
  const [selected, setSelected] = useState(() => cardIdFromHash())
  const [caseReturn, setCaseReturn] = useState(() => caseReturnFromHash())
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
      setCaseReturn(caseReturnFromHash())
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
    // 从课堂案例跳来的阅读中切换上一张 / 下一张时，保留返回案例的信息。
    const caseQuery = caseReturn ? '?from=case:' + caseReturn.caseId + (Number.isInteger(caseReturn.step) ? '&step=' + (caseReturn.step + 1) : '') : ''
    if (fromList) {
      lastButton.current = 'secondary-card-' + id
      openedFromList.current = true
      location.hash = '#/secondary/' + id
    } else {
      history.replaceState(history.state, '', '#/secondary/' + id + caseQuery)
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
      </div>
      {!card && <a className="secondary-case-entry" href="#/secondary/cases">
        <span><strong>课堂案例工作台</strong><span>初中采购、高中潮汐两个课堂案例，按五个环节完成一次建模并整理课堂小报告。</span></span>
        <b>进入课堂案例 →</b>
      </a>}
      <div className="kl-scopes" role="group" aria-label="选择学段">
        {['初中', '高中', '收藏'].map((group) => (
          <button key={group} type="button" aria-pressed={level === group} onClick={() => chooseLevel(group)}>{group}</button>
        ))}
      </div>
      {card ? <article className="secondary-reader" key={card.id}>
        <div className="secondary-reader-actions">
          {caseReturn ? <a className="btn btn-ghost secondary-return-case" href={caseHref(caseReturn.caseId, caseReturn.step ?? undefined)}>
            ← 返回课堂案例：{casesTitle(caseReturn.caseId)}
          </a> : <button type="button" className="btn btn-ghost" onClick={returnToList}>← 返回卡片</button>}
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
