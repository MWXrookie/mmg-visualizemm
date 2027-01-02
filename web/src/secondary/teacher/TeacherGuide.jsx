import React, { useMemo, useState } from 'react'
import { CASE_STEPS, SECONDARY_CASES, findSecondaryCase } from '../workbench/cases.js'
import { absoluteTaskLink } from '../workbench/taskLink.js'
import {
  CARD_FIT_OPTIONS,
  LESSON_PLANS,
  PACING_OPTIONS,
  TEACHER_CHECKLIST_ITEMS,
  buildFeedbackMarkdown,
  computeTeacherVerification,
  countCaseChecks,
  emptyFeedbackForm,
  findLessonPlan,
  loadTeacherChecks,
  saveTeacherChecks,
} from './lessonPlans.js'
import ClassroomTimer from './ClassroomTimer.jsx'
import ClassMatrixPanel from './ClassMatrixPanel.jsx'
import './teacher.css'

const levelLabel = (level) => (level === 'senior' ? '高中' : '初中')

export default function TeacherGuide({ caseId, unknown = false }) {
  const activeCase = findSecondaryCase(caseId) || SECONDARY_CASES[0]
  const plan = findLessonPlan(activeCase.id) || LESSON_PLANS[0]
  const verification = useMemo(() => computeTeacherVerification(activeCase.id), [activeCase.id])

  const [checks, setChecks] = useState(() => loadTeacherChecks())
  const [copyStatus, setCopyStatus] = useState('')
  const [feedbackCopyStatus, setFeedbackCopyStatus] = useState('')
  const [feedback, setFeedback] = useState(() => emptyFeedbackForm())
  // 打印目标：'feedback' 匿名课后问卷 / 'podium' 45 分钟讲台教案卡
  const [printTarget, setPrintTarget] = useState('feedback')

  const caseChecks = checks[activeCase.id] || {}
  const progress = countCaseChecks(checks, activeCase.id)
  const studentCaseHref = '#/secondary/cases/' + activeCase.id
  const projectionCaseHref = '#/secondary/cases/' + activeCase.id + '?projection=1'

  function toggleCheck(itemId) {
    setChecks((prev) => {
      const current = { ...(prev[activeCase.id] || {}) }
      if (current[itemId]) delete current[itemId]
      else current[itemId] = true
      const next = { ...prev, [activeCase.id]: current }
      saveTeacherChecks(next)
      return next
    })
  }

  async function copyTaskLink() {
    const link = absoluteTaskLink(activeCase, 0)
    try {
      await navigator.clipboard.writeText(link)
      setCopyStatus('已复制任务直达链接：' + link)
    } catch {
      setCopyStatus('请手动复制任务直达链接：' + link)
    }
  }

  function toggleStuckStep(stepId) {
    setFeedback((prev) => {
      const exists = prev.stuckSteps.includes(stepId)
      return {
        ...prev,
        stuckSteps: exists ? prev.stuckSteps.filter((id) => id !== stepId) : [...prev.stuckSteps, stepId],
      }
    })
  }

  async function copyFeedbackMarkdown() {
    const md = buildFeedbackMarkdown(activeCase, feedback)
    try {
      await navigator.clipboard.writeText(md)
      setFeedbackCopyStatus('已复制匿名课后问卷 Markdown')
    } catch {
      setFeedbackCopyStatus('当前环境不支持自动复制，请直接打印或从下方预览复制')
    }
  }

  function printFeedbackSheet() {
    setPrintTarget('feedback')
    // 等待 data-print-target 写入 DOM 后再调起打印
    window.setTimeout(() => window.print(), 0)
  }

  function printPodiumCard() {
    setPrintTarget('podium')
    window.setTimeout(() => window.print(), 0)
  }

  return (
    <section className="stg" aria-labelledby="stg-title" data-print-target={printTarget}>
      <div className="stg-top">
        <div className="stg-nav-links">
          <a className="btn btn-ghost" href="#/secondary">← 返回中学知识卡</a>
          <a className="btn btn-ghost" href="#/secondary/cases">课堂案例工作台</a>
        </div>
        <span className="stg-status-pill">教师备课与试课台 · {LESSON_PLANS.length} 个课堂案例 · 45 分钟标准课时</span>
      </div>

      <header className="stg-hero">
        <p className="stg-eyebrow">中学建模教学支持</p>
        <h2 id="stg-title">教师备课与课堂教案台</h2>
        <p className="stg-hero-desc">
          覆盖全部 {LESSON_PLANS.length} 个中学课堂案例的 45 分钟课堂节奏编排、课前离线准备检查清单、基于案例计算器实时算出的教师数值核对表，以及可打印 / 可复制的匿名课后反馈问卷。
        </p>
        {unknown && (
          <p className="stg-panel-sub" role="status" style={{ marginTop: 8 }}>
            未找到指定案例的教案，已默认展示「{activeCase.title}」。
          </p>
        )}
      </header>

      <nav className="stg-case-tabs" aria-label="选择课堂案例教案">
        {SECONDARY_CASES.map((item) => {
          const itemProgress = countCaseChecks(checks, item.id)
          const active = item.id === activeCase.id
          return (
            <a
              key={item.id}
              className={'stg-case-tab' + (active ? ' is-active' : '')}
              href={'#/secondary/teacher/' + item.id}
              aria-current={active ? 'page' : undefined}
            >
              <span className="stg-case-tab-meta">
                <span>{levelLabel(item.level)} · 45 分钟</span>
                <span className="stg-case-tab-badge">准备 {itemProgress.done}/{itemProgress.total}</span>
              </span>
              <strong>{item.title}</strong>
            </a>
          )
        })}
      </nav>

      <div className="stg-action-bar">
        <div className="stg-action-meta">
          <strong>{activeCase.title}（{plan.targetGrade}）</strong>
          <span>{activeCase.summary}</span>
        </div>
        <div className="stg-action-buttons">
          <a className="btn btn-primary" href={studentCaseHref}>打开学生案例</a>
          <a className="btn btn-ghost" href={projectionCaseHref}>投屏模式打开案例</a>
          <button type="button" className="btn btn-ghost" onClick={copyTaskLink}>复制学生任务链接</button>
          <button type="button" className="btn btn-ghost" onClick={printFeedbackSheet}>打印匿名问卷（A4）</button>
          <button type="button" className="btn btn-ghost" data-print-action="podium" onClick={printPodiumCard}>打印 45 分钟讲台教案卡</button>
        </div>
        {copyStatus && <p className="stg-panel-sub" role="status" style={{ width: '100%' }}>{copyStatus}</p>}
      </div>

      <div className="stg-grid stg-no-print">
        <section className="stg-panel" aria-labelledby="stg-overview-title">
          <div className="stg-panel-head">
            <h3 id="stg-overview-title">课时目标与课前要点</h3>
            <span className="stg-panel-sub">标准课时：{plan.totalMinutes} 分钟</span>
          </div>
          <dl className="stg-overview-dl">
            <dt>教学目标</dt>
            <dd>{plan.classroomGoal}</dd>
            <dt>先备知识</dt>
            <dd>{plan.prerequisites.join('；')}</dd>
            <dt>课堂准备物</dt>
            <dd>{plan.materials.join('；')}</dd>
            <dt>交付要求</dt>
            <dd>{activeCase.deliverable}</dd>
          </dl>
          <div className="stg-board-box">
            <strong>核心板书提纲</strong>
            <span>{plan.boardSummary}</span>
          </div>
        </section>

        <section className="stg-panel" aria-labelledby="stg-check-title">
          <div className="stg-panel-head">
            <h3 id="stg-check-title">课前准备检查清单</h3>
            <span className="stg-check-progress">已完成 {progress.done} / {progress.total}</span>
          </div>
          <div className="stg-checklist" role="group" aria-label="课前准备检查项">
            {TEACHER_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(caseChecks[item.id])
              return (
                <label key={item.id} className={'stg-check-item' + (checked ? ' is-done' : '')}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(item.id)}
                  />
                  <span className="stg-check-text">
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </section>
      </div>

      <ClassroomTimer caseId={activeCase.id} caseTitle={activeCase.title} />

      <section className="stg-panel stg-no-print" aria-labelledby="stg-pacing-title">
        <div className="stg-panel-head">
          <h3 id="stg-pacing-title">45 分钟课堂节奏编排表</h3>
          <span className="stg-panel-sub">五环节总计 {plan.stages.reduce((s, st) => s + st.minutes, 0)} 分钟 · 对应学生工作台五步流程</span>
        </div>

        <div className="stg-timeline" aria-label="45 分钟课时分布条">
          {plan.stages.map((stage) => (
            <div
              key={stage.id}
              className="stg-timeline-seg"
              style={{ flex: stage.minutes }}
              title={stage.title + ' · ' + stage.minutes + ' 分钟'}
            >
              <b>{stage.title}</b>
              <span>{stage.minutes} 分钟</span>
            </div>
          ))}
        </div>

        <div className="stg-table-wrap">
          <table className="stg-table">
            <thead>
              <tr>
                <th className="stg-stage-col">阶段与时长</th>
                <th>教师引导问题</th>
                <th>学生常见卡点</th>
                <th>课堂转向与支架建议</th>
              </tr>
            </thead>
            <tbody>
              {plan.stages.map((stage, index) => (
                <tr key={stage.id}>
                  <td className="stg-stage-col">
                    <strong>{index + 1}. {stage.title}</strong>
                    <div><span className="stg-stage-min">{stage.minutes} 分钟</span></div>
                    <span className="stg-stage-step">对应学生第 {index + 1} 步：{stage.studentStep}</span>
                  </td>
                  <td>
                    <ul className="stg-bullet-list">
                      {stage.teacherPrompts.map((prompt, i) => <li key={i}>{prompt}</li>)}
                    </ul>
                  </td>
                  <td>
                    <ul className="stg-bullet-list">
                      {stage.commonStickingPoints.map((pt, i) => <li key={i}>{pt}</li>)}
                    </ul>
                  </td>
                  <td>
                    <ul className="stg-bullet-list">
                      {stage.classroomPivots.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {verification && (
        <section className="stg-panel stg-no-print" aria-labelledby="stg-verify-title">
          <div className="stg-panel-head">
            <h3 id="stg-verify-title">教师数值核对算例</h3>
            <span className="stg-panel-sub">由案例计算器实时算得 · 课前核对中间量、分界点与检验点残差</span>
          </div>
          <p className="stg-panel-sub" style={{ marginBottom: 12 }}>
            <strong>{verification.title}：</strong>{verification.summary}
          </p>
          <div className="stg-table-wrap">
            <table className="stg-table stg-table-num">
              <thead>
                <tr>
                  {verification.columns.map((col) => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {verification.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => <td key={cIdx}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ClassMatrixPanel caseId={activeCase.id} caseTitle={activeCase.title} />

      <section className="stg-panel stg-no-print" aria-labelledby="stg-feedback-title">
        <div className="stg-panel-head">
          <h3 id="stg-feedback-title">匿名课后反馈问卷</h3>
          <span className="stg-panel-sub">记录卡住的步骤、知识卡适切性与课堂节奏，支持复制 Markdown 或打印 A4 纸质表</span>
        </div>
        <p className="stg-privacy-note">
          匿名 / 去标识化声明：本问卷不采集教师姓名、学生姓名、学号或班级个人标识，仅用于教研复盘与后续案例改进。
        </p>

        <div className="stg-feedback-grid">
          <div className="stg-field stg-field-full">
            <span>1. 本节课学生最容易卡住的环节（可多选）</span>
            <div className="stg-step-checks" role="group" aria-label="学生卡住的环节">
              {CASE_STEPS.map((step, idx) => {
                const on = feedback.stuckSteps.includes(step.id)
                return (
                  <label key={step.id} className={'stg-step-chip' + (on ? ' is-on' : '')}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleStuckStep(step.id)}
                    />
                    <span>第 {idx + 1} 步 · {step.title}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <label className="stg-field">
            <span>2. 关联知识卡适切性</span>
            <select
              value={feedback.cardFit}
              onChange={(e) => setFeedback((prev) => ({ ...prev, cardFit: e.target.value }))}
            >
              {CARD_FIT_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </label>

          <label className="stg-field">
            <span>3. 45 分钟课堂节奏适配度</span>
            <select
              value={feedback.pacing}
              onChange={(e) => setFeedback((prev) => ({ ...prev, pacing: e.target.value }))}
            >
              {PACING_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </label>

          <label className="stg-field">
            <span>4. 本节课使用的提示支架模式</span>
            <select
              value={feedback.scaffoldUsed}
              onChange={(e) => setFeedback((prev) => ({ ...prev, scaffoldUsed: e.target.value }))}
            >
              <option value="只用静态提示">只用静态提示</option>
              <option value="可选 AI 追问（课中开启）">可选 AI 追问（课中开启）</option>
              <option value="纯纸质任务单（无设备）">纯纸质任务单（无设备）</option>
            </select>
          </label>

          <label className="stg-field stg-field-full">
            <span>5. 教师观察与改进备注（开放填写，请勿写入个人身份信息）</span>
            <textarea
              rows={3}
              value={feedback.notes}
              onChange={(e) => setFeedback((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="例如：第 3 步学生容易把 2 小时增量直接当作每小时增量，下轮试课拟在黑板提前示范换算……"
            />
          </label>
        </div>

        <div className="stg-feedback-actions">
          <button type="button" className="btn btn-primary" onClick={copyFeedbackMarkdown}>复制问卷 Markdown</button>
          <button type="button" className="btn btn-ghost" onClick={printFeedbackSheet}>打印匿名问卷（A4）</button>
          {feedbackCopyStatus && <span className="stg-panel-sub" role="status">{feedbackCopyStatus}</span>}
        </div>
      </section>

      {/* A4 匿名课后问卷打印版 */}
      <article className="stg-print-only stg-print-sheet stg-print-feedback" aria-hidden="true">
        <h2>MMG 中学建模课堂 · 匿名课后反馈问卷</h2>
        <p className="stg-print-meta">
          对应案例：{activeCase.title}（{levelLabel(activeCase.level)}） · 匿名 / 去标识化记录（请勿填写姓名、学号或班级个人标识）
        </p>

        <h3>1. 学生最容易卡住的环节（可多选打勾）</h3>
        <p>
          {CASE_STEPS.map((s, i) => (feedback.stuckSteps.includes(s.id) ? '☑ ' : '□ ') + (i + 1) + '. ' + s.title).join('　　')}
        </p>

        <h3>2. 关联知识卡适切性</h3>
        <p>
          {CARD_FIT_OPTIONS.map((opt) => (feedback.cardFit === opt ? '☑ ' : '□ ') + opt).join('　　')}
        </p>

        <h3>3. 45 分钟课堂节奏适配度</h3>
        <p>
          {PACING_OPTIONS.map((opt) => (feedback.pacing === opt ? '☑ ' : '□ ') + opt).join('　　')}
        </p>

        <h3>4. 本节课提示支架模式</h3>
        <p>
          {['只用静态提示', '可选 AI 追问（课中开启）', '纯纸质任务单（无设备）'].map((m) => (feedback.scaffoldUsed === m ? '☑ ' : '□ ') + m).join('　　')}
        </p>

        <h3>5. 教师观察与改进建议（开放记录）</h3>
        <div className="stg-print-box">
          {feedback.notes && feedback.notes.trim() ? feedback.notes.trim() : ''}
        </div>
      </article>

      {/* A4 讲台教案卡打印版（45 分钟五环节） */}
      <article className="stg-print-only stg-print-sheet stg-print-podium" aria-hidden="true">
        <header className="stg-podium-head">
          <h2>MMG 中学建模课堂 · 45 分钟讲台教案卡</h2>
          <p className="stg-print-meta">
            {activeCase.title}（{levelLabel(activeCase.level)} · {plan.targetGrade}） · 标准课时 {plan.totalMinutes} 分钟 · 讲台提示用，不含学生个人信息
          </p>
        </header>
        <div className="stg-podium-top">
          <p><b>教学目标：</b>{plan.classroomGoal}</p>
          <p><b>先备知识：</b>{plan.prerequisites.join('；')}</p>
          <p><b>课堂准备：</b>{plan.materials.join('；')}</p>
          <p><b>交付要求：</b>{activeCase.deliverable}</p>
        </div>
        <table className="stg-podium-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>环节</th>
              <th>教师引导问题</th>
              <th>常见卡点与转向建议</th>
              <th className="stg-podium-note-col">课堂记录</th>
            </tr>
          </thead>
          <tbody>
            {plan.stages.reduce((acc, stage) => {
              const start = acc.length ? acc[acc.length - 1].end : 0
              acc.push({ stage, start, end: start + stage.minutes })
              return acc
            }, []).map(({ stage, start, end }, index) => (
              <tr key={stage.id}>
                <td className="stg-podium-time">{start}–{end}′<br />{stage.minutes} 分钟</td>
                <td><b>{index + 1}. {stage.title}</b><br /><span>学生第 {index + 1} 步：{stage.studentStep}</span></td>
                <td>
                  <ul>{stage.teacherPrompts.map((prompt, i) => <li key={i}>{prompt}</li>)}</ul>
                </td>
                <td>
                  <ul>
                    {stage.commonStickingPoints.slice(0, 2).map((pt, i) => <li key={'s' + i}>{pt}</li>)}
                    {stage.classroomPivots.slice(0, 1).map((tip, i) => <li key={'p' + i}>转向：{tip}</li>)}
                  </ul>
                </td>
                <td className="stg-podium-note-col" />
              </tr>
            ))}
          </tbody>
        </table>
        <div className="stg-podium-board">
          <b>核心板书提纲：</b>{plan.boardSummary}
        </div>
        {verification && (
          <div className="stg-podium-verify">
            <b>数值核对（{verification.title}）：</b>{verification.summary}
            <table className="stg-podium-table stg-podium-verify-table">
              <thead>
                <tr>{verification.columns.map((col) => <th key={col}>{col}</th>)}</tr>
              </thead>
              <tbody>
                {verification.rows.slice(0, 4).map((row, idx) => (
                  <tr key={idx}>{row.map((cell, cIdx) => <td key={cIdx}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  )
}
