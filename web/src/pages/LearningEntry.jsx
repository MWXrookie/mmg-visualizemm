import React, { useEffect, useRef } from 'react'
import { IconArrowLeft, IconBook, IconChevronRight, IconCode, IconCompass, IconMoon, IconSun } from '../components/Icons.jsx'
import SecondaryCards from './SecondaryCards.jsx'
import './learning-entry.css'

const HOME_WORKFLOW = [
  { no: '01', label: '读题定位' },
  { no: '02', label: '思路树梳理' },
  { no: '03', label: '浏览器编程' },
]

const UNIVERSITY_CHECKLIST = [
  { no: '01', title: '读题工作台', desc: '导入题干与附件表格，划词标出约束、目标与已知条件。', icon: IconBook },
  { no: '02', title: '建模思路梳理', desc: '在思路树拆解小问与假设，附带小墨追问与知识卡核对。', icon: IconCompass },
  { no: '03', title: '编程工作台', desc: '基于拆解步骤生成并运行 Python 代码，对比图表与历次输出。', icon: IconCode },
]

export default function LearningEntry({ view, theme, onToggleTheme, resumeWorkspace, onStart, onResume }) {
  const heading = useRef(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [view])

  const isHome = view === 'home'
  const isUniversity = view === 'university'
  const title = isHome ? '数学建模工作台' : isUniversity ? '大学生学习' : '中学生学习'
  const eyebrow = isHome
    ? 'RESEARCH & MODELING STUDIO'
    : isUniversity
      ? 'TRACK 01 · UNIVERSITY WORKSPACE'
      : 'TRACK 02 · SECONDARY CONCEPTS'
  const subtitle = isHome
    ? '面向数学建模自学的三台一体工作环境：把题干依据、结构化思路与可运行代码留在同一张工作台里。'
    : isUniversity
      ? '携带自己的赛题或课程题目进入三台工作区，完整保留拆解过程与代码结果。'
      : '面向初中与高中的数学建模基础概念，通过交互式图像理解变量、关系与边界。'

  return (
    <div className="learning-entry">
      <div className="learning-entry-topbar">
        <header className="learning-entry-header">
          {isHome ? (
            <span className="learning-entry-brand">
              <span className="learning-brand-mark" aria-hidden="true">M</span>
              <span>MMG · 数学建模学习工作台</span>
            </span>
          ) : (
            <div className="learning-entry-crumbs">
              <a className="learning-entry-back" href="#/home"><IconArrowLeft size={15} /> 返回主页</a>
              <span className="learning-crumb-sep" aria-hidden="true">/</span>
              <span className="learning-crumb-current" aria-hidden="true">{isUniversity ? '01 大学生学习' : '02 中学生学习'}</span>
            </div>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm learning-theme-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '切换浅色' : '切换深色'}
            title={theme === 'dark' ? '切换浅色' : '切换深色'}
          >
            {theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
          </button>
        </header>
      </div>

      <section className="learning-entry-body" aria-labelledby="learning-entry-title">
        <div className="learning-hero">
          <div className="learning-eyebrow">
            <span className="learning-eyebrow-rule" aria-hidden="true" />
            <span>{eyebrow}</span>
          </div>
          <h1 id="learning-entry-title" ref={heading} tabIndex={-1}>{title}</h1>
          <p className="learning-subtitle">{subtitle}</p>

          {isHome && (
            <ol className="learning-workflow-strip" aria-label="核心学习流程">
              {HOME_WORKFLOW.map((step, index) => (
                <li key={step.no} className="learning-workflow-step">
                  <span className="learning-step-no">{step.no}</span>
                  <span className="learning-step-label">{step.label}</span>
                  {index < HOME_WORKFLOW.length - 1 && <span className="learning-step-arrow" aria-hidden="true">→</span>}
                </li>
              ))}
            </ol>
          )}
        </div>

        {isHome && (
          <nav className="learning-section-links" aria-label="学习分区">
            <a className="card learning-section-link" href="#/university">
              <div className="learning-card-meta">
                <span className="learning-card-index">01</span>
                <span className="learning-card-tag">自主题干 · 三台联动</span>
              </div>
              <h2>大学生学习</h2>
              <p>带自己的题目，从读题、梳理思路到编程验证。</p>
              <span className="learning-card-cta">
                <span>进入工作台</span>
                <IconChevronRight size={15} />
              </span>
            </a>
            <a className="card learning-section-link" href="#/secondary">
              <div className="learning-card-meta">
                <span className="learning-card-index">02</span>
                <span className="learning-card-tag">初中 / 高中 · 交互图解</span>
              </div>
              <h2>中学生学习</h2>
              <p>面向初中和高中的数学建模学习。</p>
              <span className="learning-card-cta">
                <span>浏览知识卡</span>
                <IconChevronRight size={15} />
              </span>
            </a>
          </nav>
        )}

        {isUniversity && (
          <div className="card learning-entry-panel learning-uni-panel">
            <div className="learning-uni-grid">
              <div className="learning-uni-main">
                <div className="learning-panel-kicker">WORKSPACE ENTRY</div>
                <p className="learning-entry-description">
                  粘贴或上传自己的题目。先挑一个想弄清的问题，想一想目标是什么、题目给了哪些条件、你卡在哪里。
                </p>
                <div className="learning-entry-actions">
                  <button type="button" className="btn btn-primary" onClick={onStart}>导入自己的题目</button>
                  {resumeWorkspace && (
                    <button type="button" className="btn btn-ghost" onClick={() => onResume(resumeWorkspace.id)}>继续学习</button>
                  )}
                </div>
                {resumeWorkspace && (
                  <div className="learning-resume-box">
                    <p className="learning-resume-title">最近学习 · {resumeWorkspace.title || '未命名题目'}</p>
                  </div>
                )}
              </div>

              <aside className="learning-uni-checklist" aria-label="工作台内三步流程">
                <div className="learning-panel-kicker">INSIDE THE STUDIO</div>
                <ol className="learning-checklist">
                  {UNIVERSITY_CHECKLIST.map(({ no, title: stepTitle, desc, icon: StepIcon }) => (
                    <li key={no} className="learning-checklist-item">
                      <span className="learning-checklist-no">{no}</span>
                      <div className="learning-checklist-copy">
                        <strong><StepIcon size={14} /> {stepTitle}</strong>
                        <p>{desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </aside>
            </div>
          </div>
        )}

        {view === 'secondary' && (
          <div className="learning-secondary-wrap">
            <SecondaryCards />
            <p className="learning-entry-description secondary-course-note">课堂案例工作台筹备中。</p>
          </div>
        )}
      </section>
    </div>
  )
}
