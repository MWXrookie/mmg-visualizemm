import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  IconArrowLeft,
  IconSearch,
  IconBook,
  IconChevronRight,
  IconMoon,
  IconSun,
} from '../components/Icons.jsx'
import SectionArt from '../components/SectionArt.jsx'
import MathMark from '../components/MathMark.jsx'
import MathLandscape from '../components/MathLandscape.jsx'
import { InlineErrorBoundary } from '../components/ErrorBoundary.jsx'
import SecondarySection from '../secondary/SecondarySection.jsx'
import './learning-entry.css'

const KnowledgeLibrary = React.lazy(() =>
  import('./Cards.jsx').then((m) => ({ default: m.KnowledgeLibrary })),
)

const samples = './MMG-Explore.html'

function isSecondarySubpageHash(hash) {
  const clean = String(hash || '').replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '')
  return clean.startsWith('secondary/') && clean.length > 'secondary/'.length
}

function SampleLink() {
  return (
    <a className="sample-link" href={samples} target="_blank" rel="noopener"
      title="遗传算法、中位数、线性回归、相关性、模拟退火（新窗口打开）">
      <IconBook size={15} /> 实验手册 <span aria-hidden="true">↗</span>
    </a>
  )
}

function PersonalSpace({ experiments, studyTarget }) {
  const [queries, setQueries] = React.useState({})
  const mode = experiments ? 'experiment' : 'study'
  const placeholder = experiments ? '搜索实验' : '搜索方法或问题'
  return (
    <div className="personal-space">
      <nav aria-label="个人学习区" className="space-nav">
        <a href="#/university" aria-current={!experiments ? 'page' : undefined}>
          学习
        </a>
        <a href="#/university/experiments" aria-current={experiments ? 'page' : undefined}>
          实验
        </a>
        <SampleLink />
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={queries[mode] || ''}
          onChange={(ev) => setQueries({ ...queries, [mode]: ev.target.value })}
        />
      </nav>
      <InlineErrorBoundary resetKey={mode} title="知识卡片目录加载失败">
        <React.Suspense fallback={<p>正在打开目录…</p>}>
          <KnowledgeLibrary scope={mode} query={queries[mode] || ''} studyTarget={studyTarget}
            onSearchMethods={() => setQueries(current => ({...current, study:current.experiment || ''}))}
            onClearQuery={() => setQueries(current => ({...current, [mode]: ''}))}/>
        </React.Suspense>
      </InlineErrorBoundary>
    </div>
  )
}

export default function LearningEntry({
  onLookup,
  view,
  theme,
  onToggleTheme,
  resumeWorkspace,
  onStart,
  onResume,
  studyTarget,
}) {
  const heading = useRef(null)
  const [currentHash, setCurrentHash] = useState(() => (typeof location !== 'undefined' ? location.hash : ''))

  useEffect(() => {
    const syncHash = () => setCurrentHash(typeof location !== 'undefined' ? location.hash : '')
    syncHash()
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [view])

  useEffect(() => {
    heading.current?.closest('.learning-entry')?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [view])

  const onSlotPointerMove = useCallback((ev) => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const rect = ev.currentTarget.getBoundingClientRect()
    const x = ((ev.clientX - rect.left) / rect.width) * 100
    const y = ((ev.clientY - rect.top) / rect.height) * 100
    ev.currentTarget.style.setProperty('--mx', x.toFixed(1) + '%')
    ev.currentTarget.style.setProperty('--my', y.toFixed(1) + '%')
  }, [])

  const onSlotPointerLeave = useCallback((ev) => {
    ev.currentTarget.style.removeProperty('--mx')
    ev.currentTarget.style.removeProperty('--my')
  }, [])

  const isHome = view === 'home'
  const experiments = view === 'university/experiments'
  const isUniversity = view === 'university' || experiments
  const isCompactSecondary = view === 'secondary' && isSecondarySubpageHash(currentHash)
  const title = isHome ? '数学建模工作台' : experiments ? '建模实验室' : isUniversity ? '建模方法库' : '中学生学习'
  const eyebrow = isHome ? 'MMG · 建模学习工作台' : '初中与高中'
  const subtitle = isHome
    ? '从一个问题开始，或打开上次的工作区。'
    : isUniversity
      ? experiments
        ? '调整参数，对比图形与数值的变化。'
        : '按问题查找方法，了解适用条件与局限。'
      : '选一个问题，先说说你的猜想，再用图表检验。'

  return (
    <div
      className="learning-entry"
      data-section={view}
      data-subpage={isCompactSecondary ? 'true' : undefined}
    >
      <div className="learning-entry-topbar">
        <header className="learning-entry-header">
          {isHome ? (
            <span className="learning-entry-brand">
              <span className="learning-brand-mark" aria-hidden="true">
                <MathMark />
              </span>
              <span>首页</span>
            </span>
          ) : (
            <div className="learning-entry-crumbs">
              <a className="learning-entry-back" href="#/home">
                <IconArrowLeft size={15} /> 返回主页
              </a>
              <span className="learning-crumb-sep" aria-hidden="true">
                /
              </span>
              <span className="learning-crumb-current" aria-hidden="true">
                {isUniversity ? '大学学习' : '02 中学生学习'}
              </span>
            </div>
          )}
          <div className="entry-tools">
            <button type="button" aria-label="搜索工作台" className="btn btn-ghost btn-sm" onClick={onLookup}>
              <IconSearch size={16} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm learning-theme-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? '切换浅色' : '切换深色'}
              title={theme === 'dark' ? '切换浅色' : '切换深色'}
            >
              {theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
            </button>
          </div>
        </header>
      </div>

      <section className="learning-entry-body" aria-labelledby="learning-entry-title">
        <div
          className={'learning-hero' + (isCompactSecondary ? ' is-compact' : '')}
          data-compact-hero={isCompactSecondary ? 'true' : undefined}
        >
          {!isHome && !isCompactSecondary && <MathLandscape key={view} mode={view} />}
          {!isUniversity && (
            <div className="learning-eyebrow">
              <span className="learning-eyebrow-rule" aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>
          )}
          <h1 id="learning-entry-title" ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className="learning-subtitle">{subtitle}</p>

          {isUniversity && (
            <aside className="space-work" aria-label="建模工作台">
              {resumeWorkspace && <span>最近学习 · {resumeWorkspace.title || '未命名题目'}</span>}
              {resumeWorkspace && (
                <button className="btn btn-ghost" onClick={() => onResume(resumeWorkspace.id)}>
                  继续学习
                </button>
              )}
              <button className="btn btn-primary" onClick={onStart}>
                导入自己的题目
              </button>
            </aside>
          )}
          {isHome && (
            <button className="home-search" onClick={onLookup}>
              <IconSearch size={19} />
              <span>搜索方法、工作区或页面</span>
              <kbd>Ctrl K</kbd>
            </button>
          )}
        </div>

        {isHome && (
          <nav className="learning-section-links" aria-label="学习分区">
            <div
              className="learning-section-slot"
              onPointerMove={onSlotPointerMove}
              onPointerLeave={onSlotPointerLeave}
            >
              <a className="card learning-section-link" href="#/university">
                <span className="learning-card-kicker" aria-hidden="true">01 · 大学与竞赛</span>
                <h2>大学生学习</h2>
                <p>统计方法、算法实验与自主建模</p>
                <span className="learning-card-cta">
                  <span>进入个人学习区</span>
                  <IconChevronRight size={15} />
                </span>
              </a>
              <SectionArt />
            </div>
            <div
              className="learning-section-slot"
              onPointerMove={onSlotPointerMove}
              onPointerLeave={onSlotPointerLeave}
            >
              <a className="card learning-section-link" href="#/secondary">
                <span className="learning-card-kicker" aria-hidden="true">02 · 初中与高中</span>
                <h2>中学生建模学习</h2>
                <p>从实际问题出发，五步建模与图解验证</p>
                <span className="learning-card-cta">
                  <span>进入学生建模工作台</span>
                  <IconChevronRight size={15} />
                </span>
              </a>
              <SectionArt school />
            </div>
          </nav>
        )}

        {isHome && (
          <>
            <SampleLink />
            {resumeWorkspace && (
              <button className="recent-entry" onClick={() => onResume(resumeWorkspace.id)}>
                <span>继续上次的工作</span>
                <b>{resumeWorkspace.title || '未命名题目'}</b>
                <IconChevronRight size={16} />
              </button>
            )}
          </>
        )}
        {isUniversity && <PersonalSpace experiments={experiments} studyTarget={studyTarget} />}

        {view === 'secondary' && (
          <div className="learning-secondary-wrap">
            <SecondarySection />
          </div>
        )}
      </section>
    </div>
  )
}
