import React, { useEffect, useRef, useState } from 'react'
import {
  advanceTimer,
  createTimerState,
  formatClock,
  getTimerStages,
  jumpToStage,
  lessonProgress,
  lessonRemainingMs,
  nextStage,
  pauseTimer,
  previousStage,
  resetTimer,
  stageProgress,
  startTimer,
} from './classroomTimer.js'

// 45 分钟五环节课堂计时器：时长取自当前案例教案，纯本地运行，无任何提示音。
export default function ClassroomTimer({ caseId, caseTitle }) {
  const stages = getTimerStages(caseId)
  const [timer, setTimer] = useState(() => createTimerState(caseId))
  const [stripMode, setStripMode] = useState(false)
  const lastTickRef = useRef(null)

  // 切换案例时载入该案例教案的环节时长并复位
  useEffect(() => {
    setTimer(createTimerState(caseId))
    lastTickRef.current = null
  }, [caseId])

  useEffect(() => {
    if (!timer.running) {
      lastTickRef.current = null
      return undefined
    }
    lastTickRef.current = Date.now()
    const handle = window.setInterval(() => {
      const now = Date.now()
      const delta = lastTickRef.current === null ? 0 : now - lastTickRef.current
      lastTickRef.current = now
      setTimer((prev) => advanceTimer(prev, delta))
    }, 250)
    return () => window.clearInterval(handle)
  }, [timer.running])

  // 大屏计时条模式：Esc 退出
  useEffect(() => {
    if (!stripMode) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setStripMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stripMode])

  if (!stages.length) return null
  const current = stages[timer.stageIndex] || stages[0]
  const next = stages[timer.stageIndex + 1] || null
  const stagePct = Math.round(stageProgress(timer) * 1000) / 10
  const lessonPct = Math.round(lessonProgress(timer) * 1000) / 10
  const statusText = timer.finished
    ? '本节课五个环节已结束'
    : timer.stageEnded
      ? '本环节时间已到，可点击「下一环节」'
      : timer.running
        ? '计时中'
        : timer.remainingMs < current.durationMs
          ? '已暂停'
          : '未开始'

  const controls = (
    <div className="stg-timer-controls" role="group" aria-label="课堂计时器控制">
      {timer.running ? (
        <button type="button" className="btn btn-primary" data-timer-action="pause" onClick={() => setTimer((prev) => pauseTimer(prev))}>暂停</button>
      ) : (
        <button type="button" className="btn btn-primary" data-timer-action="start" onClick={() => setTimer((prev) => startTimer(prev))} disabled={timer.finished}>开始</button>
      )}
      <button type="button" className="btn btn-ghost" data-timer-action="next" onClick={() => setTimer((prev) => nextStage(prev))} disabled={timer.finished}>下一环节</button>
      <button type="button" className="btn btn-ghost" data-timer-action="prev" onClick={() => setTimer((prev) => previousStage(prev))} disabled={timer.stageIndex === 0}>上一环节</button>
      <button type="button" className="btn btn-ghost" data-timer-action="reset" onClick={() => setTimer((prev) => resetTimer(prev))}>重置</button>
    </div>
  )

  return (
    <section className="stg-panel stg-no-print stg-timer" aria-labelledby="stg-timer-title" data-timer-running={timer.running ? 'true' : 'false'}>
      <div className="stg-panel-head">
        <h3 id="stg-timer-title">45 分钟课堂计时器</h3>
        <span className="stg-panel-sub">联动「{caseTitle}」教案的五个环节时长 · 无提示音 · 点击任一环节可跳到该环节倒计时</span>
      </div>

      <div className="stg-timer-main">
        <div className={'stg-timer-clock' + (timer.stageEnded ? ' is-ended' : '')} aria-live="off">
          <span className="stg-timer-stage-label">第 {timer.stageIndex + 1} / {stages.length} 环节 · {current.title}</span>
          <strong className="stg-timer-digits" data-testid="stg-timer-remaining">{formatClock(timer.remainingMs)}</strong>
          <span className="stg-timer-status" role="status" data-testid="stg-timer-status">{statusText}</span>
        </div>
        <div className="stg-timer-side">
          <p className="stg-timer-prompt">
            <strong>教师引导提示：</strong>{current.prompt || '—'}
          </p>
          <div className="stg-timer-meta">
            <span>本环节 {current.minutes} 分钟 · 第 {current.startMinute}–{current.endMinute} 分钟</span>
            <span>对应学生步骤：{current.studentStep || '—'}</span>
            <span>全课剩余 <b className="stg-num">{formatClock(lessonRemainingMs(timer))}</b></span>
            <span>{next ? '下一环节：' + next.title + '（' + next.minutes + ' 分钟）' : '这是最后一个环节'}</span>
          </div>
          {controls}
          <div className="stg-timer-controls">
            <button
              type="button"
              className={'btn ' + (stripMode ? 'btn-primary' : 'btn-ghost')}
              data-timer-action="strip"
              aria-pressed={stripMode}
              onClick={() => setStripMode((v) => !v)}
            >
              {stripMode ? '退出大屏计时条' : '大屏计时条模式'}
            </button>
          </div>
        </div>
      </div>

      <div className="stg-timer-progress" aria-label="当前环节进度">
        <div className="stg-timer-progress-fill" style={{ width: stagePct + '%' }} />
      </div>

      <ol className="stg-timer-stages" aria-label="五个课堂环节（点击跳转）">
        {stages.map((stage) => {
          const active = stage.index === timer.stageIndex
          const done = stage.index < timer.stageIndex
          return (
            <li key={stage.id} style={{ flex: stage.minutes }}>
              <button
                type="button"
                className={'stg-timer-stage' + (active ? ' is-active' : '') + (done ? ' is-done' : '')}
                aria-current={active ? 'step' : undefined}
                onClick={() => setTimer((prev) => jumpToStage(prev, stage.index))}
                title={'跳到「' + stage.title + '」的倒计时起点'}
              >
                <b>{stage.index + 1}. {stage.title}</b>
                <span className="stg-num">{stage.minutes} 分钟 · {stage.startMinute}–{stage.endMinute}′</span>
              </button>
            </li>
          )
        })}
      </ol>
      <div className="stg-timer-lesson" aria-label="整节课进度">
        <div className="stg-timer-lesson-fill" style={{ width: lessonPct + '%' }} />
      </div>

      {stripMode && (
        <div className="stg-timer-strip" role="region" aria-label="大屏计时条">
          <div className="stg-timer-strip-inner">
            <span className="stg-timer-strip-stage">第 {timer.stageIndex + 1}/{stages.length} 环节 · {current.title}</span>
            <strong className="stg-timer-strip-digits">{formatClock(timer.remainingMs)}</strong>
            <span className="stg-timer-strip-status">{statusText}</span>
            <div className="stg-timer-strip-controls">
              {timer.running ? (
                <button type="button" className="stg-strip-btn" onClick={() => setTimer((prev) => pauseTimer(prev))}>暂停</button>
              ) : (
                <button type="button" className="stg-strip-btn" onClick={() => setTimer((prev) => startTimer(prev))} disabled={timer.finished}>开始</button>
              )}
              <button type="button" className="stg-strip-btn" onClick={() => setTimer((prev) => nextStage(prev))} disabled={timer.finished}>下一环节</button>
              <button type="button" className="stg-strip-btn" onClick={() => setStripMode(false)}>退出（Esc）</button>
            </div>
          </div>
          <div className="stg-timer-strip-progress">
            <div style={{ width: stagePct + '%' }} />
          </div>
        </div>
      )}
    </section>
  )
}
