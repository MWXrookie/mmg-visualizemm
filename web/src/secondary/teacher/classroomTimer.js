// 教师备课台 2.0：45 分钟五环节课堂计时器的纯逻辑（无声音、无网络，可供单测检查）。
// 各环节时长直接取自当前案例的 45 分钟教案（lessonPlans.js），覆盖全部 6 个课堂案例。

import { findLessonPlan } from './lessonPlans.js'

export const TIMER_STAGE_COUNT = 5

// 读取某案例教案的五个环节，并计算每个环节在整节课中的起止分钟
export function getTimerStages(caseId) {
  const plan = findLessonPlan(caseId)
  if (!plan || !Array.isArray(plan.stages)) return []
  let cursor = 0
  return plan.stages.map((stage, index) => {
    const startMinute = cursor
    cursor += stage.minutes
    return {
      id: stage.id,
      index,
      title: stage.title,
      minutes: stage.minutes,
      durationMs: stage.minutes * 60 * 1000,
      startMinute,
      endMinute: cursor,
      studentStep: stage.studentStep || '',
      prompt: Array.isArray(stage.teacherPrompts) ? stage.teacherPrompts[0] || '' : '',
      prompts: Array.isArray(stage.teacherPrompts) ? [...stage.teacherPrompts] : [],
      stickingPoints: Array.isArray(stage.commonStickingPoints) ? [...stage.commonStickingPoints] : [],
      pivots: Array.isArray(stage.classroomPivots) ? [...stage.classroomPivots] : [],
    }
  })
}

export function totalTimerMs(stages) {
  return (stages || []).reduce((sum, stage) => sum + stage.durationMs, 0)
}

// 初始状态：停在第 1 环节起点，未开始
export function createTimerState(caseId) {
  const stages = getTimerStages(caseId)
  return {
    caseId,
    stageIndex: 0,
    remainingMs: stages[0] ? stages[0].durationMs : 0,
    running: false,
    stageEnded: false,
    finished: false,
  }
}

function clampIndex(stages, index) {
  if (!stages.length) return 0
  return Math.min(Math.max(0, Math.floor(Number(index) || 0)), stages.length - 1)
}

// 按流逝时间推进；当前环节到 0 时停在 00:00，由教师决定是否进入下一环节（不自动跳转）
export function advanceTimer(state, elapsedMs) {
  if (!state || !state.running) return state
  const delta = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0
  const remainingMs = Math.max(0, state.remainingMs - delta)
  if (remainingMs > 0) return { ...state, remainingMs }
  const stages = getTimerStages(state.caseId)
  const isLast = state.stageIndex >= stages.length - 1
  return { ...state, remainingMs: 0, running: false, stageEnded: true, finished: isLast }
}

export function startTimer(state) {
  if (!state || state.running) return state
  if (state.remainingMs <= 0) {
    // 当前环节已结束：若还有下一环节则进入下一环节并开始，否则保持结束状态
    const stages = getTimerStages(state.caseId)
    if (state.stageIndex >= stages.length - 1) return { ...state, running: false, finished: true }
    const nextIndex = state.stageIndex + 1
    return { ...state, stageIndex: nextIndex, remainingMs: stages[nextIndex].durationMs, running: true, stageEnded: false, finished: false }
  }
  return { ...state, running: true, stageEnded: false }
}

export function pauseTimer(state) {
  if (!state) return state
  return { ...state, running: false }
}

export function resetTimer(state) {
  return createTimerState(state ? state.caseId : null)
}

// 跳到指定环节的倒计时起点；keepRunning 为 true 时保持运行状态
export function jumpToStage(state, index, keepRunning = null) {
  if (!state) return state
  const stages = getTimerStages(state.caseId)
  if (!stages.length) return state
  const stageIndex = clampIndex(stages, index)
  const running = keepRunning === null ? state.running : Boolean(keepRunning)
  return { ...state, stageIndex, remainingMs: stages[stageIndex].durationMs, running, stageEnded: false, finished: false }
}

// 下一环节：最后一个环节时停在结束状态
export function nextStage(state) {
  if (!state) return state
  const stages = getTimerStages(state.caseId)
  if (state.stageIndex >= stages.length - 1) {
    return { ...state, remainingMs: 0, running: false, stageEnded: true, finished: true }
  }
  return jumpToStage(state, state.stageIndex + 1)
}

export function previousStage(state) {
  if (!state) return state
  return jumpToStage(state, state.stageIndex - 1)
}

// 毫秒 → mm:ss（向上取整，保证刚开始时显示完整时长）
export function formatClock(ms) {
  const totalSeconds = Math.max(0, Math.ceil((Number(ms) || 0) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0')
}

// 当前环节进度 0–1
export function stageProgress(state) {
  if (!state) return 0
  const stages = getTimerStages(state.caseId)
  const stage = stages[state.stageIndex]
  if (!stage || !stage.durationMs) return 0
  return Math.min(1, Math.max(0, 1 - state.remainingMs / stage.durationMs))
}

// 整节课已用时间（毫秒）与总进度 0–1
export function lessonElapsedMs(state) {
  if (!state) return 0
  const stages = getTimerStages(state.caseId)
  let before = 0
  for (let i = 0; i < state.stageIndex && i < stages.length; i++) before += stages[i].durationMs
  const stage = stages[state.stageIndex]
  const inStage = stage ? stage.durationMs - state.remainingMs : 0
  return before + Math.max(0, inStage)
}

export function lessonProgress(state) {
  const total = totalTimerMs(getTimerStages(state ? state.caseId : null))
  if (!total) return 0
  return Math.min(1, Math.max(0, lessonElapsedMs(state) / total))
}

export function lessonRemainingMs(state) {
  const total = totalTimerMs(getTimerStages(state ? state.caseId : null))
  return Math.max(0, total - lessonElapsedMs(state))
}
