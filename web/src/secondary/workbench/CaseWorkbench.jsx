import { buildGroupPackage } from './groupPackage.js'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SECONDARY_CASES, CASE_STEPS, findSecondaryCase } from './cases.js'
import { caseDraftProgress, draftKey, loadCaseDraft, saveCaseDraft, clearCaseDraft, emptyDraft, buildCaseReport, readStoredCaseDraft, parseStoredCaseDraft, sameCaseContent } from './draft.js'
import { PurchaseChart, PurchaseReadings, TideChart, TideReadings, WaterChart, WaterReadings, GrowthChart, GrowthReadings, CommuteChart, CommuteReadings, CoolingChart, CoolingReadings } from './charts.jsx'
import { findSecondaryCard, levelLabel } from '../catalog.js'
import RevisionHistory from './RevisionHistory.jsx'
import CaseObservations from './CaseObservations.jsx'
import { InitialParameters, PreviousAnalysis } from './ModelPreparation.jsx'
import { applyDraftPatch, reviewChanges, upstreamSnapshot } from './revisions.js'
import { CASE_STEP_HINTS } from './stepHints.js'
import AiFollowUp from './AiFollowUp.jsx'
import PrintWorksheet from './PrintWorksheet.jsx'
import ReportPresenter from './ReportPresenter.jsx'
import { absoluteTaskLink, caseVersion, taskLinkVersionStatus } from './taskLink.js'
import './workbench.css'

export const CASE_CHARTS = {
  purchase: { Chart: PurchaseChart, Readings: PurchaseReadings },
  tide: { Chart: TideChart, Readings: TideReadings },
  water: { Chart: WaterChart, Readings: WaterReadings },
  growth: { Chart: GrowthChart, Readings: GrowthReadings },
  commute: { Chart: CommuteChart, Readings: CommuteReadings },
  cooling: { Chart: CoolingChart, Readings: CoolingReadings },
}

const fmt = (value) => (Number.isFinite(value) ? String(Math.abs(value) > 0 && Math.abs(value) < 0.2 ? Math.round(value * 1000) / 1000 : Math.round(value * 100) / 100) : '—')

export function caseHref(caseId, step, version) {
  const params = new URLSearchParams()
  if (version) params.set('v', version)
  if (Number.isInteger(step)) params.set('step', String(step + 1))
  const query = params.toString()
  return '#/secondary/cases/' + caseId + (query ? '?' + query : '')
}

export function cardFromCaseHref(cardId, caseId, step) {
  return '#/secondary/' + cardId + '?from=case:' + caseId + '&step=' + (step + 1)
}

function RelatedCards({ caseData, step }) {
  return <div className="scw-related">
    <span>关联知识卡</span>
    {caseData.relatedCards.map((id) => {
      const card = findSecondaryCard(id)
      return card ? <a key={id} className="scw-chip" href={cardFromCaseHref(id, caseData.id, step)}>{card.title}</a> : null
    })}
  </div>
}

export function CaseList() {
  const [, setStorageVersion] = useState(0)
  useEffect(() => {
    const sync = () => setStorageVersion((value) => value + 1)
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])
  return <section className="scw-list" aria-labelledby="scw-list-title">
    <div className="scw-list-head">
      <div>
        <p className="scw-eyebrow">中学课堂</p>
        <h2 id="scw-list-title">课堂案例工作台</h2>
        <p>选一个案例，按五个环节走一遍：实际问题、抽象成数学问题、建立模型、模型求解、回到实际。每一步的判断都由你来写。</p>
      </div>
      <a className="btn btn-ghost" href="#/secondary">← 返回学生建模工作台</a>
    </div>
    <div className="scw-case-grid">
      {SECONDARY_CASES.map((caseData) => {
        const progress = caseDraftProgress(caseData)
        return <a key={caseData.id} className="scw-case-card" href={caseHref(caseData.id)}>
          <small>{levelLabel(caseData.level)} · 课堂案例</small>
          <strong>{caseData.title}</strong>
          <span>{caseData.summary}</span>
          {progress && <span className="scw-case-progress">
            上次所在环节：第 {progress.step + 1} 步 · {CASE_STEPS[progress.step].title}
            {progress.revisions > 0 && '；已保存 ' + progress.revisions + ' 条修订记录'}
            {progress.pendingReview && '；有内容待复核'}
          </span>}
          <span className="scw-case-cta">{progress ? '继续这个案例 →' : '进入案例 →'}</span>
        </a>
      })}
    </div>
  </section>
}

function ManualCalculation({ value, onChange, tide, placeholder }) {
  const [open, setOpen] = useState(() => Boolean(value))
  return <details className="scw-manual" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>手算与读图记录（选填）</summary>
    <label className="scw-field">
      <span className="scw-manual-label">我的计算过程或读图说明</span>
      <textarea rows={4} value={value || ''} onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || (tide ? '写下代入的参数和时刻、计算过程，以及从图中读到的内容。' : '写下所用的采购数量、计算过程，以及计算结果与预算的比较。')} />
    </label>
    <p className="scw-source">这里记录你自己的计算过程，会保存在本机草稿和课堂小报告中。</p>
  </details>
}

function InlineCards({ caseData, step }) {
  return <div className="scw-inline-cards">
    <h4>关联知识卡</h4>
    {caseData.relatedCards.map((id) => {
      const card = findSecondaryCard(id)
      if (!card) return null
      return <details key={id}>
        <summary>{card.title}</summary>
        <dl>
          <dt>含义</dt><dd>{card.definition}</dd>
          <dt>应用</dt><dd>{card.applications}</dd>
          <dt>使用时注意</dt><dd>{card.boundary}</dd>
        </dl>
        <a href={cardFromCaseHref(id, caseData.id, step)}>打开完整知识卡 →</a>
      </details>
    })}
  </div>
}

function CheckList({ items, selected, onToggle, name }) {
  return <div className="scw-checks" role="group" aria-label={name}>
    {items.map((item) => <label key={item.id} className={selected.includes(item.id) ? 'is-on' : ''}>
      <input type="checkbox" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} />
      <span><b>{item.label}</b> {item.value || ''}{item.unit ? '（' + item.unit + '）' : ''}{item.role ? <small>{item.role}</small> : null}</span>
    </label>)}
  </div>
}

function toggle(list, id) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
}

export function CaseWorkbench({ caseId, stepFromHash, versionFromHash = null, projectionFromHash = false }) {
  const caseData = findSecondaryCase(caseId)
  const [draft, setDraft] = useState(() => (caseData ? loadCaseDraft(caseData) : null))
  const [saved, setSaved] = useState(true)
  const [notice, setNotice] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [conflict, setConflict] = useState(null)
  const [confirmChoice, setConfirmChoice] = useState(null)
  const [externalVersion, setExternalVersion] = useState(0)
  const [projection, setProjection] = useState(() => Boolean(projectionFromHash))
  useEffect(() => { if (projectionFromHash) setProjection(true) }, [projectionFromHash])
  const [linkNotice, setLinkNotice] = useState('')
  const [printPreview, setPrintPreview] = useState(false)
  const [presenterMode, setPresenterMode] = useState(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const shortcutsButton = useRef(null)
  const shortcutsPanel = useRef(null)
  const loadedCase = useRef(caseId)
  const heading = useRef(null)
  const sync = useRef(null)
  if (!sync.current && caseData) {
    const stored = readStoredCaseDraft(caseData)
    sync.current = {
      raw: stored.raw,
      available: stored.available,
      base: draft,
      conflict: false,
      skip: null,
    }
  }
  const latest = useRef(null)

  useEffect(() => {
    if (!caseData) return
    if (loadedCase.current !== caseId) {
      setDraft(loadCaseDraft(caseData))
      setNotice('')
      setConfirmClear(false)
    }
  }, [caseId, caseData])

  // 环节由组件自己记录。打开时：地址里带 step 就以地址为准（便于从知识卡返回原来的环节），否则用草稿里的环节。
  // 切换环节用 replaceState 改地址，不会触发 hashchange，所以不能每次渲染都从地址读取。
  const [step, setStep] = useState(() => (Number.isInteger(stepFromHash) ? stepFromHash : draft?.step ?? 0))
  const seenHashStep = useRef(stepFromHash)
  useEffect(() => {
    if (loadedCase.current !== caseId) return
    if (stepFromHash !== seenHashStep.current) {
      seenHashStep.current = stepFromHash
      if (Number.isInteger(stepFromHash)) setStep(stepFromHash)
    }
  }, [stepFromHash, caseId])
  useEffect(() => {
    if (loadedCase.current === caseId) return
    loadedCase.current = caseId
    seenHashStep.current = stepFromHash
    setStep(Number.isInteger(stepFromHash) ? stepFromHash : loadCaseDraft(caseData)?.step ?? 0)
  }, [caseId])

  latest.current = { caseData, draft, step }

  // 其他标签页修改了同一案例：本页内容未变时同步，两边都有修改时停止覆盖。
  function reconcileStorage() {
    const s = sync.current
    const current = latest.current
    if (!s || !current?.caseData || !current.draft) return 'ok'
    if (s.conflict) return 'conflict'
    const stored = readStoredCaseDraft(current.caseData)
    if (!stored.available || !s.available) return 'ok'
    if (stored.raw === s.raw) return 'ok'
    const external = parseStoredCaseDraft(current.caseData, stored.raw)
    // 另一页仅切换了环节，或两页内容相同，不构成内容冲突。
    if (external && (sameCaseContent(current.caseData, external, current.draft)
        || sameCaseContent(current.caseData, external, s.base))) {
      s.raw = stored.raw
      s.base = external
      return 'ok'
    }
    if (external && sameCaseContent(current.caseData, current.draft, s.base)) {
      s.raw = stored.raw
      s.base = external
      s.skip = { draft: external, step: current.step }
      latest.current = { ...current, draft: external }
      setDraft(external)
      setConfirmClear(false)
      setExternalVersion((value) => value + 1)
      setNotice((previous) => stored.raw === null
        ? '另一个页面已清空本案草稿，本页已同步。'
        : previous || '已同步另一个页面保存的本案草稿。')
      return 'adopted'
    }
    s.conflict = true
    setConflict({ cleared: stored.raw === null })
    setConfirmClear(false)
    setConfirmChoice(null)
    return 'conflict'
  }

  useEffect(() => {
    if (!caseData || !draft) return
    const s = sync.current
    const skipped = s.skip && s.skip.draft === draft && s.skip.step === step
    s.skip = null
    if (s.conflict) return
    const result = reconcileStorage()
    if (result !== 'ok' || skipped) return
    const ok = saveCaseDraft(caseData, { ...draft, step })
    setSaved(ok)
    if (ok) {
      const stored = readStoredCaseDraft(caseData)
      s.raw = stored.raw
      s.available = stored.available
      s.base = draft
    }
  }, [draft, step, caseData])

  const reconcileRef = useRef(null)
  reconcileRef.current = reconcileStorage
  useEffect(() => {
    if (!caseData) return
    const key = draftKey(caseData.id)
    const onStorage = (event) => {
      if (event.key !== null && event.key !== key) return
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return
      } catch {
        return
      }
      const result = reconcileRef.current()
      if (result === 'conflict') {
        const stored = readStoredCaseDraft(caseData)
        setConflict({ cleared: stored.available && stored.raw === null })
      }
    }
    const onVisible = () => {
      const result = reconcileRef.current()
      if (result === 'conflict') {
        const stored = readStoredCaseDraft(caseData)
        setConflict({ cleared: stored.available && stored.raw === null })
      }
    }
    addEventListener('storage', onStorage)
    addEventListener('focus', onVisible)
    addEventListener('pageshow', onVisible)
    return () => {
      removeEventListener('storage', onStorage)
      removeEventListener('focus', onVisible)
      removeEventListener('pageshow', onVisible)
    }
  }, [caseData])

  useEffect(() => {
    if (!conflict) return
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [conflict])

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [caseId, step])

  const report = useMemo(() => (caseData && draft ? buildCaseReport(caseData, { ...draft, step }) : ''), [caseData, draft, step])

  // 通过浏览器菜单或快捷键打印时，同样在打印前挂载任务单，打印结束后移除。
  useEffect(() => {
    const before = () => flushSync(() => setPrintPreview(true))
    const after = () => setPrintPreview(false)
    addEventListener('beforeprint', before)
    addEventListener('afterprint', after)
    return () => {
      removeEventListener('beforeprint', before)
      removeEventListener('afterprint', after)
    }
  }, [])

  // 投屏模式：给页面根节点加标记以隐藏侧栏等次要界面；Esc 退出。离开案例页时恢复。
  useEffect(() => {
    const root = document.documentElement
    if (projection) root.setAttribute('data-scw-projection', 'on')
    else root.removeAttribute('data-scw-projection')
    if (!projection) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape' && !presenterMode) setProjection(false)
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      root.removeAttribute('data-scw-projection')
    }
  }, [projection, presenterMode])

  // 键盘快捷操作：Alt+←/→ 切换建模环节，? 打开/关闭快捷键说明，Esc 关闭说明。
  // 焦点在输入框、文本域、下拉框或可编辑区域时一律不拦截，保证正常输入（包括输入 ? 与 Alt+方向键）。
  useEffect(() => {
    if (!caseData) return undefined
    const isTyping = (target) => {
      if (!(target instanceof Element)) return false
      if (target.isContentEditable || target.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')) return true
      const tag = target.tagName
      return tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(target.type))
    }
    const onKey = (event) => {
      if (event.defaultPrevented || event.isComposing || presenterMode) return
      if (event.key === 'Escape' && shortcutsOpen) {
        event.preventDefault()
        event.stopPropagation()
        setShortcutsOpen(false)
        shortcutsButton.current?.focus()
        return
      }
      if (event.ctrlKey || event.metaKey) return
      if (isTyping(event.target) || isTyping(document.activeElement)) return
      if (document.querySelector('dialog[open]')) return
      if (event.altKey && !event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const current = latest.current?.step ?? 0
        const next = current + (event.key === 'ArrowRight' ? 1 : -1)
        event.preventDefault()
        if (next < 0 || next >= CASE_STEPS.length) return
        setStep(next)
        setDraft((draftNow) => applyDraftPatch(draftNow, { step: next }))
        history.replaceState(history.state, '', caseHref(caseData.id, next, versionFromHash))
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        requestAnimationFrame(() => heading.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }))
        return
      }
      if (!event.altKey && (event.key === '?' || (event.key === '/' && event.shiftKey))) {
        event.preventDefault()
        setShortcutsOpen((open) => !open)
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [caseData, shortcutsOpen, versionFromHash, presenterMode])

  useEffect(() => {
    if (!shortcutsOpen) return undefined
    const onPointer = (event) => {
      if (shortcutsPanel.current?.contains(event.target) || shortcutsButton.current?.contains(event.target)) return
      setShortcutsOpen(false)
    }
    addEventListener('pointerdown', onPointer)
    return () => removeEventListener('pointerdown', onPointer)
  }, [shortcutsOpen])

  if (!caseData) return <CaseList />

  const update = (patch) => setDraft((current) => applyDraftPatch(current, patch))
  const goStep = (next) => {
    setStep(next)
    update({ step: next })
    history.replaceState(history.state, '', caseHref(caseData.id, next, versionFromHash))
  }
  const setParam = (id, value) => setDraft((current) => applyDraftPatch(current, { params: { ...current.params, [id]: value } }))
  const pendingReview = reviewChanges(caseData, draft)

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report)
      setNotice('报告已复制，可以粘贴到作业或课堂展示中。')
    } catch {
      setNotice('浏览器没有允许复制，可以改用「下载 .md」。')
    }
  }

  function downloadReport() {
    const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = caseData.id + '-课堂小报告.md'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function exportGroupJson() {
    const pkg = buildGroupPackage(caseData, draft, caseData.title + ' · 小组方案')
    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'mmg-group-' + caseData.id + '.json'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('已导出小组 JSON 方案包，可保存提交或用于小组汇报交流。')
  }

  function resolveConflict(choice) {
    const s = sync.current
    const stored = readStoredCaseDraft(caseData)
    if (!stored.available) {
      setNotice('暂时无法读取本机存储，请先下载当前页面的报告。')
      setConfirmChoice(null)
      return
    }
    if (choice === 'load') {
      const external = loadCaseDraft(caseData)
      const nextStep = external.step
      s.raw = stored.raw
      s.base = external
      s.conflict = false
      s.skip = external === draft && nextStep === step ? null : { draft: external, step: nextStep }
      setDraft(external)
      setStep(nextStep)
      setExternalVersion((value) => value + 1)
      history.replaceState(history.state, '', caseHref(caseData.id, nextStep, versionFromHash))
      setSaved(true)
      setNotice('已载入另一个页面保存的草稿。')
    } else {
      const ok = saveCaseDraft(caseData, { ...draft, step })
      setSaved(ok)
      if (!ok) {
        setNotice('当前页面的内容未能保存，请先下载报告。')
        setConfirmChoice(null)
        return
      }
      const written = readStoredCaseDraft(caseData)
      s.raw = written.raw
      s.base = draft
      s.conflict = false
      setNotice('已用当前页面的内容保存本案草稿。')
    }
    setConflict(null)
    setConfirmChoice(null)
  }

  function clearDraft() {
    if (reconcileStorage() !== 'ok') {
      setConfirmClear(false)
      setNotice('本案草稿已在另一个页面发生变化，请确认当前内容后再决定是否清空。')
      return
    }
    clearCaseDraft(caseData)
    const stored = readStoredCaseDraft(caseData)
    if (stored.available) sync.current.raw = stored.raw
    setDraft(emptyDraft(caseData))
    setStep(0)
    setConfirmClear(false)
    setNotice('本案草稿已清空。')
    history.replaceState(history.state, '', caseHref(caseData.id, 0, versionFromHash))
  }

  const stepInfo = CASE_STEPS[step]

  const { Chart, Readings } = CASE_CHARTS[caseData.chart] || CASE_CHARTS.tide
  const versionStatus = taskLinkVersionStatus(caseData, versionFromHash)

  async function copyTaskLink() {
    const url = absoluteTaskLink(caseData, step)
    try {
      await navigator.clipboard.writeText(url)
      setLinkNotice('任务链接已复制：' + url)
    } catch {
      setLinkNotice('浏览器没有允许复制，可以手动复制这个任务链接：' + url)
    }
  }

  function printWorksheet() {
    // 任务单只在打印时挂载，平时不进入页面，避免与工作台中的同名元素重复。
    flushSync(() => setPrintPreview(true))
    try {
      window.print()
    } finally {
      setPrintPreview(false)
    }
  }

  return <>
  <section className={'scw' + (projection ? ' is-projection' : '')} aria-labelledby="scw-title">
    {projection && <div className="scw-projection-bar" role="status">
      <span>投屏模式 · 第 {step + 1} 步 · {stepInfo.title}</span>
      <button type="button" className="btn btn-sm" onClick={() => setProjection(false)}>退出投屏（Esc）</button>
    </div>}
    <div className="scw-top">
      <a className="btn btn-ghost" href="#/secondary/cases">← 全部课堂案例</a>
      <span className="scw-save" role="status">{conflict ? '草稿保存已暂停' : saved ? '草稿已暂存在本机' : '本机存储不可用，草稿只保留在当前页面'}</span>
      <div className="scw-class-tools" role="group" aria-label="课堂工具">
        <button type="button" className="btn btn-sm btn-ghost" aria-pressed={projection} onClick={() => setProjection((value) => !value)}>{projection ? '退出投屏' : '投屏模式'}</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={printWorksheet}>打印任务单</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={copyTaskLink}>复制任务链接</button>
        <span className="scw-shortcuts">
          <button ref={shortcutsButton} type="button" className="btn btn-sm btn-ghost scw-shortcuts-toggle" aria-expanded={shortcutsOpen} aria-controls="scw-shortcuts-panel" aria-keyshortcuts="?" title="键盘快捷键（?）" onClick={() => setShortcutsOpen((open) => !open)}><kbd aria-hidden="true">?</kbd> 快捷键</button>
          {shortcutsOpen && <div ref={shortcutsPanel} id="scw-shortcuts-panel" className="scw-shortcuts-panel" role="dialog" aria-label="工作台键盘快捷键">
            <div className="scw-shortcuts-head">
              <b>键盘快捷键</b>
              <button type="button" className="btn btn-sm btn-ghost" aria-label="关闭快捷键说明" onClick={() => { setShortcutsOpen(false); shortcutsButton.current?.focus() }}>×</button>
            </div>
            <dl>
              <div><dt><kbd>Alt</kbd> + <kbd>←</kbd> / <kbd>→</kbd></dt><dd>切换到上一个 / 下一个建模环节</dd></div>
              <div><dt><kbd>?</kbd></dt><dd>打开或关闭本快捷键说明</dd></div>
              <div><dt><kbd>Esc</kbd></dt><dd>退出投屏模式或关闭弹窗</dd></div>
              <div><dt><kbd>Ctrl</kbd> + <kbd>K</kbd></dt><dd>快速跳转到其他页面、知识卡或案例</dd></div>
            </dl>
            <p>在输入框、文本域中输入文字时，这些快捷键不会触发。</p>
          </div>}
        </span>
      </div>
      {confirmClear ? <span className="scw-confirm">
        清空后本案填写的内容和修订记录都会删除。
        <button type="button" className="btn btn-sm btn-ghost" onClick={clearDraft}>确认清空</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmClear(false)}>取消</button>
      </span> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmClear(true)}>清空本案草稿</button>}
    </div>
    {conflict && <div className="scw-review" role="alert">
      <p>{conflict.cleared ? '另一个页面已清空本案草稿。' : '另一个页面已修改本案草稿。'}本页已暂停保存，当前页面的内容仍保留在这里。为避免丢失，可以先下载当前页面的报告，再选择要保留的内容。</p>
      {confirmChoice ? <>
        <p style={{ marginTop: 8 }}>{confirmChoice === 'load' ? '载入后，当前页面尚未保存的内容将被替换。' : '保存后，另一个页面保存的草稿将被当前页面的内容覆盖。'}</p>
        <div className="scw-revision-actions">
          <button type="button" className="btn btn-sm" onClick={downloadReport}>下载当前页面的报告</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => resolveConflict(confirmChoice)}>{confirmChoice === 'load' ? '确认载入' : '确认覆盖'}</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmChoice(null)}>取消</button>
        </div>
      </> : <div className="scw-revision-actions">
        <button type="button" className="btn btn-sm" onClick={downloadReport}>下载当前页面的报告</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmChoice('load')}>{conflict.cleared ? '使用已清空的草稿' : '载入另一个页面的草稿'}</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmChoice('keep')}>保留当前页面的内容</button>
      </div>}
    </div>}
    {linkNotice && <p className="scw-notice scw-link-notice" role="status">{linkNotice}</p>}
    {versionStatus === 'mismatch' && <p className="scw-notice" role="status">任务链接中的案例版本（{versionFromHash}）与当前版本（{caseVersion(caseData)}）不同，已打开当前版本的案例，并保留你本机已有的草稿。</p>}
    <header className="scw-header">
      <p className="scw-eyebrow">{levelLabel(caseData.level)} · 课堂案例 · 版本 {caseVersion(caseData)}</p>
      <h2 id="scw-title">{caseData.title}</h2>
      <p>{caseData.scenario}</p>
      <p className="scw-source">{caseData.source}</p>
    </header>
    <nav className="scw-steps" aria-label="建模环节">
      {CASE_STEPS.map((item, index) => <button key={item.id} type="button" aria-current={index === step ? 'step' : undefined}
        className={index === step ? 'is-current' : ''} onClick={() => goStep(index)}>
        <b>{index + 1}</b>{item.title}
      </button>)}
    </nav>
    <div className="scw-body">
      <div className="scw-main">
        <h3 ref={heading} tabIndex={-1}>第 {step + 1} 步 · {stepInfo.title}</h3>
        <p className="scw-hint">{stepInfo.hint}</p>
        {CASE_STEP_HINTS[caseData.id]?.[stepInfo.id] && <details className="scw-step-hints" key={caseData.id + ':' + step}>
          <summary>查看本步提示</summary>
          <ul>{CASE_STEP_HINTS[caseData.id][stepInfo.id].map((hint) => <li key={hint}>{hint}</li>)}</ul>
        </details>}
        <AiFollowUp caseData={caseData} step={step} stepInfo={stepInfo} draft={draft} staticHints={CASE_STEP_HINTS[caseData.id]?.[stepInfo.id]} />

        {pendingReview.length > 0 && <div className="scw-review" role="status">
          <p>写出检验依据或结论后，以下内容有变化：{pendingReview.join('、')}。原有的检验依据和结论仍保留，可以复核后再修改或保留。</p>
          <div className="scw-revision-actions">
            {step !== 4 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => goStep(4)}>查看检验依据与结论</button>}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft((current) => ({ ...current, reviewBasis: upstreamSnapshot(current) }))}>已复核当前内容</button>
          </div>
        </div>}

        {step === 0 && <>
          <dl className="scw-facts">
            <dt>任务对象与成果</dt><dd>{caseData.deliverable}</dd>
          </dl>
          <label className="scw-field">我要回答的问题
            <textarea rows={3} value={draft.problem} onChange={(e) => update({ problem: e.target.value })}
              placeholder="用自己的话写出这个情境要回答的问题，并区分背景和目标。" />
          </label>
        </>}

        {step === 1 && <>
          <CaseObservations key="abstract" caseData={caseData} initialOpen />
          <h4>案例给出的条件</h4>
          <CheckList name="选用的已知条件" items={caseData.facts} selected={draft.known} onToggle={(id) => update({ known: toggle(draft.known, id) })} />
          <h4>可能用到的量</h4>
          <CheckList name="选用的量" items={caseData.variables} selected={draft.variables} onToggle={(id) => update({ variables: toggle(draft.variables, id) })} />
          <label className="scw-field">我保留或忽略的因素，以及理由
            <textarea rows={3} value={draft.variableNotes} onChange={(e) => update({ variableNotes: e.target.value })}
              placeholder="写下数据来源，或你打算保留/忽略的条件及理由。" />
          </label>
          <label className="scw-field">我的模型假设
            <textarea rows={3} value={draft.assumptions} onChange={(e) => update({ assumptions: e.target.value })}
              placeholder="写出建立模型前采用的简化假设。建模和检验后仍可返回修改。" />
          </label>
        </>}

        {step === 2 && <>
          <PreviousAnalysis caseData={caseData} draft={draft} goStep={goStep} />
          <RelatedCards caseData={caseData} step={step} />
          <CaseObservations key="model" caseData={caseData} initialOpen={false} />
          <label className="scw-field">我的模型
            <textarea rows={3} value={draft.model} onChange={(e) => update({ model: e.target.value })}
              placeholder={caseData.modelPlaceholder || (caseData.chart === 'tide' ? '例如写出 h(t) 与 t 的关系式，并说明每个参数的含义。' : '例如写出每家总价与采购量的关系。')} />
          </label>
          <InitialParameters key={externalVersion} caseData={caseData} params={draft.params} onChange={setParam} />
          <label className="scw-field">为什么选用这个模型，参数或规则怎样确定
            <textarea rows={3} value={draft.modelReason} onChange={(e) => update({ modelReason: e.target.value })}
              placeholder="写下选用这一模型的原因、参数或规则的确定方式及适用范围。" />
          </label>
        </>}

        {step === 3 && <>
          <ManualCalculation value={draft.manualCalculation} onChange={(manualCalculation) => update({ manualCalculation })} tide={caseData.chart === 'tide'} placeholder={caseData.manualPlaceholder} />
          <div className="scw-controls">
            {caseData.controls.map((control) => <label key={control.id}>
              <span>{control.label}</span>
              <input type="range" min={control.min} max={control.max} step={control.step} value={draft.params[control.id]}
                aria-valuetext={fmt(draft.params[control.id]) + ' ' + control.unit}
                onChange={(e) => setParam(control.id, +e.target.value)} />
              <b>{fmt(draft.params[control.id])} {control.unit}</b>
              <small>{control.min}–{control.max} {control.unit}</small>
            </label>)}
          </div>
          <div className="scw-compare-actions">
            <button type="button" className="btn btn-sm" onClick={() => { update({ baseline: { ...draft.params } }); setNotice('已把当前参数设为对照。') }}>设当前为对照</button>
            {draft.baseline && <button type="button" className="btn btn-sm btn-ghost" onClick={() => update({ baseline: null })}>清除对照</button>}
            {draft.baseline && <span className="scw-baseline-note">对照：{caseData.controls.map((c) => c.label + ' ' + fmt(draft.baseline[c.id]) + ' ' + c.unit).join('，')}</span>}
          </div>
          <Chart caseData={caseData} params={draft.params} baseline={draft.baseline} />
          <Readings caseData={caseData} params={draft.params} baseline={draft.baseline} />
        </>}

        {step === 4 && <>
          <details className="scw-final-results">
            <summary>查看当前模型结果（第 4 步）</summary>
            <Chart caseData={caseData} params={draft.params} baseline={draft.baseline} />
            <Readings caseData={caseData} params={draft.params} baseline={draft.baseline} />
            {draft.manualCalculation?.trim() && <div className="scw-final-manual">
              <strong>我的手算与读图记录</strong>
              <p>{draft.manualCalculation}</p>
            </div>}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => goStep(3)}>返回第 4 步调整参数</button>
          </details>
          <h4>检验情境</h4>
          <div className="scw-check-cases">
            {caseData.checks.map((check) => <details key={check.id} open={draft.checksSeen.includes(check.id)}
              onToggle={(e) => {
                const open = e.currentTarget.open
                if (open !== draft.checksSeen.includes(check.id)) update({ checksSeen: open ? [...draft.checksSeen, check.id] : draft.checksSeen.filter((id) => id !== check.id) })
              }}>
              <summary>{check.title}</summary>
              <p>{check.note}</p>
            </details>)}
          </div>
          <label className="scw-field">我的模型假设（检验后若需修改，可直接在此修订）
            <textarea rows={2} value={draft.assumptions} onChange={(e) => update({ assumptions: e.target.value })}
              placeholder="检验后若发现原假设需要补充或调整，可直接在此修订。" />
          </label>
          <label className="scw-field">在什么范围成立 / 什么情况会失效
            <textarea rows={2} value={draft.validity} onChange={(e) => update({ validity: e.target.value })}
              placeholder="写下模型成立的范围或条件，以及可能失效的边界情况。" />
          </label>
          <label className="scw-field">检验依据
            <textarea rows={2} value={draft.evidence} onChange={(e) => update({ evidence: e.target.value })}
              placeholder="结合检验结果与对照数据，说明你的判断依据与边界。" />
          </label>
          <label className="scw-field">我的结论
            <textarea rows={3} value={draft.conclusion} onChange={(e) => update({ conclusion: e.target.value })}
              placeholder="回答原问题，并说明适用条件和局限。" />
          </label>
          <section className="scw-report" aria-labelledby="scw-report-title">
            <div className="scw-report-head">
              <h4 id="scw-report-title">课堂小报告</h4>
              <div className="scw-report-actions">
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setPresenterMode('slides')}>课堂 5 页汇报幻灯片</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPresenterMode('report')}>学术小报告排版预览 / 打印</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={copyReport}>复制 Markdown</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={downloadReport}>下载 .md</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={exportGroupJson}>导出小组 JSON</button>
              </div>
            </div>
            <pre className="scw-report-body" tabIndex={0}>{report}</pre>
          </section>
        </>}

        {(step >= 2 || draft.revisions?.length > 0 || draft.revisionNote) &&
          <RevisionHistory externalVersion={externalVersion} caseData={caseData} draft={draft} setDraft={setDraft} update={update} />}

        {notice && <p className="scw-notice" role="status">{notice}</p>}
        <div className="scw-nav">
          <button type="button" className="btn btn-ghost" disabled={step === 0} onClick={() => goStep(step - 1)}>← 上一步</button>
          <span>{step + 1} / {CASE_STEPS.length}</span>
          <button type="button" className="btn" disabled={step === CASE_STEPS.length - 1} onClick={() => goStep(step + 1)}>下一步 →</button>
        </div>
      </div>
      <aside className="scw-side">
        <h4>案例条件</h4>
        <ul>{caseData.facts.map((item) => <li key={item.id}><b>{item.label}</b> {item.value}</li>)}</ul>
        <InlineCards caseData={caseData} step={step} />
      </aside>
    </div>
  </section>
  {printPreview && <PrintWorksheet caseData={caseData} Chart={Chart} />}
  {presenterMode && <ReportPresenter mode={presenterMode} onModeChange={setPresenterMode} onClose={() => setPresenterMode(null)} caseData={caseData} draft={draft} Chart={Chart} />}
  </>
}
