import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { canOfferReminder, explainRuntimeError, observeRun, regressionReminder } from '../lib/moReminder.js'
import './moReminder.css'

const MODE_KEY = 'mmg_mo_reminder_mode_v1'
const listeners = new Set()
const normalizeMode = mode => mode === 'quiet' ? 'quiet' : 'smart'
let mode = 'smart'
try { mode = normalizeMode(localStorage.getItem(MODE_KEY)) } catch { /* available in memory */ }
let lastOffered = null

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function getMode() { return mode }
function setMode(value) {
  mode = normalizeMode(value)
  try { localStorage.setItem(MODE_KEY, mode) } catch { /* available in memory */ }
  listeners.forEach(listener => listener())
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === MODE_KEY || event.key === null) {
      mode = normalizeMode(event.newValue)
      listeners.forEach(listener => listener())
    }
  })
}

export function useMoReminderMode() {
  const value = useSyncExternalStore(subscribe, getMode, getMode)
  return [value, setMode]
}

function blockedNow() {
  const focus = document.activeElement
  const typing = focus?.isContentEditable || focus?.matches('textarea, input:not([type]), input[type=text], input[type=number], input[type=search], input[type=password], input[type=email], input[type=url], input[type=tel]')
  const pending = [...document.querySelectorAll('.mo-approval, .mo-confirm, [data-mo-waiting], [data-lesson-active]')].some(node => node.getClientRects().length)
  return document.hidden || Boolean(typing) || pending
}

function newSession() {
  return { offered: false, muted: false, streak: { key: '', count: 0 } }
}

function useReminderSession(scope, active = true) {
  const current = useRef({ scope, active, session: newSession() })
  const [notice, setNotice] = useState(null)
  const [modeValue] = useMoReminderMode()
  useEffect(() => {
    current.current = { scope, active, session: newSession() }
    setNotice(null)
  }, [scope, active])
  useEffect(() => {
    if (modeValue === 'quiet') setNotice(null)
  }, [modeValue])
  function offer(candidate) {
    const { active, session } = current.current
    const now = Date.now()
    if (!candidate || !active || !canOfferReminder({
      mode: getMode(), ...session, blocked: blockedNow(), now, lastOffered,
    })) return
    lastOffered = now
    session.offered = true
    setNotice(candidate)
  }
  function dismiss() { setNotice(null) }
  function mute() {
    current.current.session.muted = true
    dismiss()
  }
  function recordRun(error) {
    const { active, session } = current.current
    if (!active) return
    session.streak = observeRun(session.streak, error)
    if (session.streak.count >= 3) offer({ kind: 'runtime-error', ...session.streak })
    else dismiss()
  }
  return { notice: modeValue === 'smart' && active ? notice : null, offer, dismiss, mute, recordRun }
}

export function useCodingReminder(workspaceId, active) {
  return useReminderSession(workspaceId, active)
}

export function MoReminder({ notice, dismiss, mute, localLabel = '本实验不再提醒' }) {
  const [expanded, setExpanded] = useState(false)
  useEffect(() => setExpanded(false), [notice])
  if (!notice) return null
  const regression = notice.kind === 'regression-change'
  const summary = regression
    ? `移动第 5 点时，理论最优斜率从 ${notice.from.toFixed(1)} 变成 ${notice.to.toFixed(1)}。`
    : `同一报错已连续出现 ${notice.count} 次。`
  return (
    <aside className="mo-reminder" aria-label="小墨智能提醒">
      <div className="mo-reminder-row">
        <span role="status">{summary}</span>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{regression ? '解释变化' : '协助排查'}</button>
        <button type="button" title="仅关闭当前位置的提醒" onClick={mute}>{localLabel}</button>
        <button type="button" aria-label="忽略本次提醒" onClick={dismiss}>×</button>
      </div>
      {expanded && <div className="mo-reminder-detail">
        {regression
          ? <>第 5 个点从 {notice.moved ? '76 分移到 91 分' : '91 分还原为 76 分'}，其余四点保持原值。<p>只移动观测点时，手调的直线仍保留。点击「拟合最优直线」才会按当前数据调整斜率和截距。</p></>
          : <><code>{notice.key}</code><p>{explainRuntimeError(notice.key)}</p></>}
      </div>}
    </aside>
  )
}

export function RegressionReminder({ out, slope, automated }) {
  const previous = useRef({ out, slope })
  const reminder = useReminderSession('regression')
  useEffect(() => {
    const current = { out, slope }
    const candidate = regressionReminder(previous.current, current)
    previous.current = current
    if (candidate) {
      reminder.dismiss()
      if (!automated) reminder.offer(candidate)
    }
  }, [out, slope])
  return <MoReminder {...reminder} />
}
