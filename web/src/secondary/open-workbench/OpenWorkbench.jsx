import React, { useEffect, useMemo, useState } from 'react'
import { findSecondaryCard, levelLabel } from '../catalog.js'
import ExplorerChart, { computeSharedXLayout } from '../explorer/ExplorerChart.jsx'
import ExplorerResidualChart from '../explorer/ExplorerResidualChart.jsx'
import {
  MAX_ROWS,
  MODEL_FAMILIES,
  MODEL_FAMILY_MAP,
  fitModelsToTrainingRows,
  formatModelEquation,
  formatNumber,
  formatSigned,
  initialParamsForRows,
} from '../explorer/explorerMath.js'
import AiFollowUp from '../workbench/AiFollowUp.jsx'
import { SECONDARY_CASES } from '../workbench/cases.js'
import { loadCaseDraft } from '../workbench/draft.js'

function caseHref(caseId, step) {
  const base = `#/secondary/cases/${caseId}`
  return Number.isInteger(step) && step >= 0 && step <= 4 ? `${base}?step=${step + 1}` : base
}
import {
  LEVEL_MODEL_PRESETS,
  OPEN_STARTER_TEMPLATES,
  OPEN_STEPS,
  OPEN_WORKBENCH_STORAGE_KEY,
  PASTE_LIMIT_MESSAGE,
  buildOpenProblemMarkdown,
  computeOpenProblemMetrics,
  createProblemFromTemplate,
  createRevisionSnapshot,
  exportProblemCsv,
  importCsvIntoProblem,
  isPasteWithinLimit,
  loadOpenProblems,
  recommendCardsForOpenStep,
  saveOpenProblems,
} from './openWorkbenchData.js'
import '../explorer/explorer.css'
import './openWorkbench.css'

function NumericCellInput({ ariaLabel, value, onCommit }) {
  const [text, setText] = useState(String(value ?? ''))
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (!editing) setText(String(value ?? ''))
  }, [value, editing])

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={editing ? text : String(value ?? '')}
      onFocus={() => {
        setEditing(true)
        setText(String(value ?? ''))
      }}
      onChange={(e) => {
        const raw = e.target.value
        setText(raw)
        if (raw.trim() !== '' && raw.trim() !== '-' && raw.trim() !== '.' && raw.trim() !== '-.') {
          const num = Number(raw)
          if (Number.isFinite(num)) onCommit(num)
        }
      }}
      onBlur={() => {
        setEditing(false)
        const num = Number(text)
        if (text.trim() !== '' && Number.isFinite(num)) {
          onCommit(num)
        } else {
          setText(String(value ?? ''))
        }
      }}
    />
  )
}

function downloadText(filename, content, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function openProblemHref(problemId, stepIndex) {
  const base = `#/secondary/open/${problemId}`
  return Number.isInteger(stepIndex) && stepIndex >= 0 && stepIndex <= 4 ? `${base}?step=${stepIndex + 1}` : base
}

// 中学学生工作台默认首页：先从自己的实际问题开始五步建模，再提供初中/高中入门示范案例。
export function StudentWorkbenchHome() {
  const [problems, setProblems] = useState(() => loadOpenProblems())
  const [caseFilter, setCaseFilter] = useState('all')

  useEffect(() => {
    const sync = (event) => {
      if (event.key === null || event.key === OPEN_WORKBENCH_STORAGE_KEY) {
        setProblems(loadOpenProblems())
      }
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])

  function startFromTemplate(templateId) {
    const created = createProblemFromTemplate(templateId)
    const next = [created, ...problems]
    saveOpenProblems(next)
    setProblems(next)
    location.hash = openProblemHref(created.id, 0)
  }

  function removeProblem(id, ev) {
    ev.preventDefault()
    ev.stopPropagation()
    const next = problems.filter((item) => item.id !== id)
    saveOpenProblems(next)
    setProblems(next)
  }

  const visibleCases = SECONDARY_CASES.filter((item) => caseFilter === 'all' || item.level === caseFilter)

  return (
    <div className="sow-home">
      {problems.loadNotice && <p className="sow-notice" role="status">{problems.loadNotice}</p>}
      <section className="sow-hero-panel" aria-labelledby="sow-start-heading">
        <div className="sow-hero-copy">
          <p className="sow-eyebrow">学生建模工作台 · 零代码后台计算</p>
          <h2 id="sow-start-heading">从一个现实问题开始，走完五步数学建模</h2>
          <p className="sow-lead">
            你可以直接输入老师布置的题目或自己收集的小数据，按「界定问题 → 整理数据与假设 → 对比模型 → 检验外推 → 回到实际」自己做判断，系统在后台实时画出图像与误差读数，无需编写代码。
          </p>
          <div className="sow-hero-actions">
            <button type="button" className="btn btn-primary" onClick={() => startFromTemplate('blank')}>
              + 新建我的建模问题
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => startFromTemplate('starter-charging')}>
              试做初中自由题：手机快充
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => startFromTemplate('starter-braking')}>
              试做高中自由题：刹车距离
            </button>
          </div>
        </div>
        <ol className="sow-five-steps" aria-label="五步建模流程概览">
          {OPEN_STEPS.map((st) => (
            <li key={st.id}>
              <strong>{st.short}</strong>
              <span>{st.question}</span>
            </li>
          ))}
        </ol>
      </section>

      {problems.length > 0 && (
        <section className="sow-section" aria-labelledby="sow-my-problems">
          <div className="sow-section-head">
            <h3 id="sow-my-problems">我新建的建模问题（{problems.length}）</h3>
            <span className="sow-section-note">草稿与修订记录自动保存在本机浏览器</span>
          </div>
          <div className="sow-problem-grid">
            {problems.map((prob) => {
              const stepInfo = OPEN_STEPS[prob.step] || OPEN_STEPS[0]
              return (
                <a key={prob.id} className="sow-problem-card" href={openProblemHref(prob.id, prob.step)}>
                  <div className="sow-card-top">
                    <span className="sow-badge">{prob.level === 'junior' ? '初中' : '高中'}</span>
                    <span className="sow-meta">{prob.rows.length} 个数据点 · {prob.revisions.length} 版修订</span>
                  </div>
                  <strong>{prob.title || '未命名问题'}</strong>
                  <p>{prob.scenario || '点击继续填写问题情境、数据与假设。'}</p>
                  <div className="sow-card-foot">
                    <span>当前进度：{stepInfo.short}</span>
                    <button
                      type="button"
                      className="sow-delete-btn"
                      aria-label={`删除问题 ${prob.title}`}
                      onClick={(ev) => removeProblem(prob.id, ev)}
                    >
                      删除
                    </button>
                  </div>
                </a>
              )
            })}
          </div>
        </section>
      )}

      <section className="sow-section" aria-labelledby="sow-demo-cases">
        <div className="sow-section-head">
          <div>
            <h3 id="sow-demo-cases">入门示范案例（可选练手）</h3>
            <p className="sow-section-note">固定案例用于上手熟悉五步思考，不限制你处理其他实际问题。</p>
          </div>
          <div className="kl-scopes" role="group" aria-label="筛选示范案例学段">
            {[
              { id: 'all', label: '全部 (6)' },
              { id: 'junior', label: '初中 (3)' },
              { id: 'senior', label: '高中 (3)' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={caseFilter === item.id}
                onClick={() => setCaseFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sow-case-grid">
          {visibleCases.map((item) => {
            const draft = loadCaseDraft(item)
            const hasProgress = Boolean(draft && (draft.problem || draft.assumptions || draft.modelReason || draft.conclusion))
            return (
              <a key={item.id} className="sow-case-card" href={caseHref(item.id, hasProgress ? draft.step : undefined)}>
                <div className="sow-card-top">
                  <span className="sow-badge">{levelLabel(item.level)}</span>
                  {hasProgress && <span className="sow-resume-tag">继续上次 · 第 {(draft.step || 0) + 1} 步</span>}
                </div>
                <strong>{item.title}</strong>
                <p>{item.summary}</p>
                <span className="sow-card-link">{hasProgress ? '继续建模 →' : '打开示范案例 →'}</span>
              </a>
            )
          })}
        </div>
      </section>
    </div>
  )
}

// 自由实际问题 · 完整五步学生建模工作台
export default function OpenWorkbench({ problemId, stepFromHash }) {
  const [problems, setProblems] = useState(() => loadOpenProblems())
  const [loadNotice, setLoadNotice] = useState(() => {
    const selected = problems.find((p) => p.id === problemId)
    return selected?.loadNotice || ''
  })
  const [csvOpen, setCsvOpen] = useState(false)
  const [csvText, setCsvText] = useState('')
  const [csvNotice, setCsvNotice] = useState(null)
  const [revReason, setRevReason] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const current = useMemo(() => problems.find((p) => p.id === problemId) || null, [problems, problemId])

  useEffect(() => {
    const selected = problems.find((p) => p.id === problemId)
    setLoadNotice(selected?.loadNotice || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemId])

  useEffect(() => {
    const sync = (event) => {
      if (event.key === null || event.key === OPEN_WORKBENCH_STORAGE_KEY) {
        setProblems(loadOpenProblems())
      }
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (!current || !Number.isInteger(stepFromHash)) return
    if (current.step !== stepFromHash) {
      updateCurrent((prev) => ({ ...prev, step: stepFromHash }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemId, stepFromHash])

  function updateCurrent(updater) {
    setProblems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== problemId) return item
        const updated = typeof updater === 'function' ? updater(item) : { ...item, ...updater }
        return { ...updated, updatedAt: new Date().toISOString() }
      })
      saveOpenProblems(next)
      return next
    })
  }

  const metrics = useMemo(() => (current ? computeOpenProblemMetrics(current) : null), [current])

  if (!current || !metrics) {
    return (
      <section className="sow-missing">
        <h2>未找到这道建模问题</h2>
        <p>它可能已被删除，或保存在另一台设备的浏览器中。</p>
        <a className="btn btn-primary" href="#/secondary">返回学生建模工作台</a>
      </section>
    )
  }

  const stepIndex = current.step
  const stepInfo = OPEN_STEPS[stepIndex] || OPEN_STEPS[0]
  const xLabel = current.xUnit ? `${current.xName} (${current.xUnit})` : current.xName
  const yLabel = current.yUnit ? `${current.yName} (${current.yUnit})` : current.yName
  const levelPreset = LEVEL_MODEL_PRESETS[current.level] || LEVEL_MODEL_PRESETS.senior
  const primaryId = current.primaryModel || current.activeModels[0] || 'linear'
  const compareId = current.activeModels.find((id) => id !== primaryId) || ''
  const sharedX = computeSharedXLayout(metrics.rows, stepIndex >= 3 ? metrics.queryInfo : null)
  const recommendedCardIds = recommendCardsForOpenStep(stepIndex, current.level, current.activeModels)

  function goStep(idx) {
    const clamped = Math.max(0, Math.min(OPEN_STEPS.length - 1, idx))
    updateCurrent((prev) => ({ ...prev, step: clamped }))
    history.replaceState(history.state, '', openProblemHref(current.id, clamped))
  }

  function addRow() {
    if (current.rows.length >= MAX_ROWS) {
      setCsvNotice({ kind: 'error', text: `每个问题最多支持 ${MAX_ROWS} 行记录。` })
      return
    }
    const last = metrics.rows[metrics.rows.length - 1]
    const nextX = last ? Number((last.x + 1).toFixed(2)) : 1
    const nextY = last ? Number((last.y + 1).toFixed(2)) : 1
    updateCurrent((prev) => {
      if (prev.rows.length >= MAX_ROWS) return prev
      const nextRows = [...prev.rows, { id: `r-${Date.now().toString(36)}`, x: nextX, y: nextY, holdout: false, note: '' }]
      return { ...prev, rows: nextRows }
    })
  }

  function updateRow(rowId, patch) {
    updateCurrent((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    }))
  }

  function deleteRow(rowId) {
    if (current.rows.length <= 2) {
      setStatusMsg('至少需要保留 2 个数据点才能建图和拟合。')
      return
    }
    updateCurrent((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== rowId),
    }))
  }

  function handleCsvImport() {
    const res = importCsvIntoProblem(current, csvText)
    if (!res.ok) {
      setCsvNotice({ kind: 'error', text: res.error })
      return
    }
    updateCurrent(() => res.problem)
    setLoadNotice('')
    const warnSuffix = res.warnings?.length ? `（${res.warnings.join('；')}）` : ''
    setCsvNotice({ kind: 'ok', text: `已导入 ${res.problem.rows.length} 个数据点${warnSuffix}。` })
    setCsvOpen(false)
    setCsvText('')
  }

  function toggleModel(modelId) {
    updateCurrent((prev) => {
      const exists = prev.activeModels.includes(modelId)
      if (exists && prev.activeModels.length === 1) return prev
      const nextActive = exists
        ? prev.activeModels.filter((id) => id !== modelId)
        : [...prev.activeModels, modelId]
      const nextPrimary = nextActive.includes(prev.primaryModel) ? prev.primaryModel : nextActive[0]
      const fitted = fitModelsToTrainingRows(nextActive, prev.rows, prev.modelParams || initialParamsForRows(prev.rows))
      return {
        ...prev,
        activeModels: nextActive,
        primaryModel: nextPrimary,
        compareModel: nextActive.find((id) => id !== nextPrimary) || '',
        modelParams: { ...prev.modelParams, ...(fitted.nextParams || {}) },
      }
    })
  }

  function autoFitAll() {
    const fitted = fitModelsToTrainingRows(current.activeModels, metrics.rows, current.modelParams || initialParamsForRows(metrics.rows))
    updateCurrent((prev) => ({
      ...prev,
      modelParams: { ...prev.modelParams, ...(fitted.nextParams || {}) },
    }))
    const failedNotes = current.activeModels
      .map((id) => {
        const note = fitted.fitNotes?.[id]
        return note && !note.ok ? `${MODEL_FAMILY_MAP[id]?.name || id}：${note.reason || '当前拟合点不足或不符合取值条件'}` : null
      })
      .filter(Boolean)
    setStatusMsg(
      failedNotes.length > 0
        ? `已完成可拟合模型的参数计算；部分模型未更新（${failedNotes.join('；')}）。`
        : '已按当前「拟合点」重新计算各模型的最优拟合参数。',
    )
  }

  function changeParam(modelId, key, value) {
    const num = Number(value)
    if (!Number.isFinite(num)) return
    updateCurrent((prev) => ({
      ...prev,
      modelParams: {
        ...prev.modelParams,
        [modelId]: {
          ...(prev.modelParams?.[modelId] || {}),
          [key]: num,
        },
      },
    }))
  }

  function saveRevision() {
    const snap = createRevisionSnapshot(current, revReason)
    updateCurrent((prev) => ({
      ...prev,
      revisions: [snap, ...(prev.revisions || [])],
    }))
    setRevReason('')
    setStatusMsg(`已记录第 ${snap.version} 版修订快照。`)
  }

  function handleExportMarkdown() {
    const md = buildOpenProblemMarkdown(current)
    const safeName = (current.title || 'modeling-report').replace(/[\\/:*?"<>|]/g, '-').slice(0, 40)
    downloadText(`${safeName}.md`, md, 'text/markdown;charset=utf-8')
    setStatusMsg('已导出 Markdown 建模报告。')
  }

  function handleExportCsv() {
    const csv = exportProblemCsv(current)
    const safeName = (current.title || 'modeling-data').replace(/[\\/:*?"<>|]/g, '-').slice(0, 40)
    downloadText(`${safeName}.csv`, csv, 'text/csv;charset=utf-8')
    setStatusMsg('已导出当前观测数据 CSV。')
  }

  // 适配现有 AiFollowUp 支架的最小数据结构（仅发送当前步摘录，绝不外泄整张表）
  const aiCaseAdapter = {
    id: current.id,
    title: current.title || '自建实际问题',
    level: current.level,
    summary: current.scenario || current.title || '学生自建实际问题',
    scenario: current.scenario || '',
  }
  const aiDraftAdapter = {
    problem: `${current.title}：${current.scenario}；初步猜想：${current.initialGuess}`,
    assumptions: current.assumptions,
    modelReason: current.modelReason,
    manualCalculation: current.verifyNote,
    solveNote: current.verifyNote,
    conclusion: current.conclusion,
  }
  const aiStepInfo = { ...stepInfo, id: stepInfo.id === 'verify' ? 'solve' : stepInfo.id }

  return (
    <div className="sow-shell">
      <header className="sow-topbar">
        <div className="sow-topbar-left">
          <a className="btn btn-ghost btn-sm" href="#/secondary">← 返回建模工作台</a>
          <span className="sow-badge">{current.level === 'junior' ? '初中 · 自由建模' : '高中 · 自由建模'}</span>
          <h2 className="sow-title">{current.title || '未命名建模问题'}</h2>
        </div>
        <div className="sow-topbar-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportCsv}>导出数据 CSV</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportMarkdown}>导出建模报告 (.md)</button>
        </div>
      </header>
      {loadNotice && <p className="sow-notice" role="status">{loadNotice}</p>}

      {statusMsg && (
        <div className="sow-toast" role="status" aria-live="polite">
          <span>{statusMsg}</span>
          <button type="button" className="sow-toast-close" onClick={() => setStatusMsg('')} aria-label="关闭提示">×</button>
        </div>
      )}

      <nav className="sow-stepper" aria-label="五步建模进度">
        {OPEN_STEPS.map((st) => (
          <button
            key={st.id}
            type="button"
            className={'sow-step-btn' + (st.index === stepIndex ? ' is-current' : st.index < stepIndex ? ' is-done' : '')}
            aria-current={st.index === stepIndex ? 'step' : undefined}
            onClick={() => goStep(st.index)}
          >
            {st.short}
          </button>
        ))}
      </nav>

      <div className="sow-workspace-grid">
        <main className="sow-main">
          <div className="sow-step-head">
            <h3>{stepInfo.title}</h3>
            <p>{stepInfo.question}</p>
          </div>

          {stepIndex === 0 && (
            <div className="sow-step-body">
              <div className="sow-form-row">
                <label className="sow-field sow-field-grow">
                  <span>问题标题</span>
                  <input
                    type="text"
                    value={current.title}
                    onChange={(e) => updateCurrent({ title: e.target.value })}
                    placeholder="例如：食堂午高峰等待时间与窗口数量的关系"
                  />
                </label>
                <div className="sow-field">
                  <span>所在学段</span>
                  <div className="kl-scopes" role="group" aria-label="选择所在学段">
                    {[
                      { id: 'junior', label: '初中' },
                      { id: 'senior', label: '高中' },
                    ].map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        aria-pressed={current.level === lvl.id}
                        onClick={() => updateCurrent({ level: lvl.id })}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="sow-field">
                <span>实际情境与要回答的问题</span>
                <textarea
                  rows={3}
                  value={current.scenario}
                  onChange={(e) => updateCurrent({ scenario: e.target.value })}
                  placeholder="写清背景、给谁看、最终要回答哪个具体问题。"
                />
              </label>

              <div className="sow-form-row sow-var-grid">
                <label className="sow-field">
                  <span>横轴自变量 x 名称</span>
                  <input type="text" value={current.xName} onChange={(e) => updateCurrent({ xName: e.target.value })} />
                </label>
                <label className="sow-field">
                  <span>x 单位</span>
                  <input type="text" value={current.xUnit} onChange={(e) => updateCurrent({ xUnit: e.target.value })} placeholder="如 分钟 / km/h" />
                </label>
                <label className="sow-field">
                  <span>纵轴因变量 y 名称</span>
                  <input type="text" value={current.yName} onChange={(e) => updateCurrent({ yName: e.target.value })} />
                </label>
                <label className="sow-field">
                  <span>y 单位</span>
                  <input type="text" value={current.yUnit} onChange={(e) => updateCurrent({ yUnit: e.target.value })} placeholder="如 % / 米" />
                </label>
              </div>

              <label className="sow-field">
                <span>我的初步猜想（建模型之前先写下直觉，不要求一定对）</span>
                <textarea
                  rows={2}
                  value={current.initialGuess}
                  onChange={(e) => updateCurrent({ initialGuess: e.target.value })}
                  placeholder="例如：我猜前半段增长很快，后面会慢慢趋平……"
                />
              </label>
            </div>
          )}

          {stepIndex === 1 && (
            <div className="sow-step-body">
              <div className="sow-data-toolbar">
                <div>
                  <strong>观测数据表</strong>
                  <span className="sow-inline-meta">
                    共 {metrics.rows.length} 点（拟合点 {metrics.trainCount} 个 / 检验点 {metrics.holdoutCount} 个）
                  </span>
                </div>
                <div className="sow-toolbar-btns">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={addRow}>+ 添加数据点</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCsvOpen((v) => !v)}>
                    {csvOpen ? '收起批量粘贴' : '批量粘贴 CSV / 表格'}
                  </button>
                </div>
              </div>

              {csvOpen && (
                <div className="sow-csv-box">
                  <p>每行输入一组 x, y（可直接从 Excel 或表格复制粘贴，或用逗号、空格分隔，首行可带列名；数值请不要带单位）：</p>
                  <textarea
                    rows={4}
                    value={csvText}
                    onChange={(e) => {
                      if (!isPasteWithinLimit(e.target.value)) {
                        setCsvNotice({ kind: 'error', text: PASTE_LIMIT_MESSAGE })
                        return
                      }
                      setCsvText(e.target.value)
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData?.getData('text') || ''
                      const el = e.currentTarget
                      const start = el.selectionStart ?? csvText.length
                      const end = el.selectionEnd ?? csvText.length
                      const next = csvText.slice(0, start) + pasted + csvText.slice(end)
                      if (!isPasteWithinLimit(pasted) || !isPasteWithinLimit(next)) {
                        e.preventDefault()
                        setCsvNotice({ kind: 'error', text: PASTE_LIMIT_MESSAGE })
                      }
                    }}
                    placeholder={'时间,电量\n0,10\n10,35\n20,61\n30,83'}
                  />
                  <div className="sow-toolbar-btns">
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleCsvImport}>导入并替换表格</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCsvOpen(false)}>取消</button>
                  </div>
                </div>
              )}
              {csvNotice && <p className={'sow-notice is-' + csvNotice.kind}>{csvNotice.text}</p>}

              <div className="sow-table-wrapper" tabIndex={0} role="region" aria-label="原始观测数据表">
                <table className="sow-data-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">{xLabel}</th>
                      <th scope="col">{yLabel}</th>
                      <th scope="col">点位角色（拟合点 / 检验点）</th>
                      <th scope="col">备注</th>
                      <th scope="col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.rows.map((row, idx) => (
                      <tr key={row.id} className={row.holdout ? 'is-holdout' : ''}>
                        <th scope="row">{idx + 1}</th>
                        <td data-label={xLabel}>
                          <NumericCellInput
                            ariaLabel={`第 ${idx + 1} 行 ${current.xName}`}
                            value={row.x}
                            onCommit={(v) => updateRow(row.id, { x: v })}
                          />
                        </td>
                        <td data-label={yLabel}>
                          <NumericCellInput
                            ariaLabel={`第 ${idx + 1} 行 ${current.yName}`}
                            value={row.y}
                            onCommit={(v) => updateRow(row.id, { y: v })}
                          />
                        </td>
                        <td data-label="点位角色">
                          <label className="sow-check">
                            <input
                              type="checkbox"
                              checked={Boolean(row.holdout)}
                              onChange={(e) => updateRow(row.id, { holdout: e.target.checked })}
                            />
                            <span>{row.holdout ? '检验点' : '拟合点'}</span>
                          </label>
                        </td>
                        <td data-label="备注">
                          <input
                            type="text"
                            aria-label={`第 ${idx + 1} 行备注`}
                            value={row.note || ''}
                            onChange={(e) => updateRow(row.id, { note: e.target.value })}
                            placeholder="选填"
                          />
                        </td>
                        <td data-label="操作">
                          <button type="button" className="sow-row-del" onClick={() => deleteRow(row.id)} aria-label={`删除第 ${idx + 1} 行`}>
                            删除
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <section className="sow-chart-panel" aria-label="原始观测散点图（尚未拟合模型）">
                <div className="sow-panel-head">
                  <strong>原始观测散点图（第 2 步只看原始数据，暂不显示拟合曲线）</strong>
                  <span>空心琥珀色方框为勾选的「检验点」</span>
                </div>
                <ExplorerChart
                  rows={metrics.rows}
                  xLabel={xLabel}
                  yLabel={yLabel}
                  activeModels={[]}
                  primaryModelId=""
                  compareModelId=""
                  modelParams={current.modelParams}
                  queryInfo={null}
                  xLayout={sharedX}
                />
              </section>

              <label className="sow-field">
                <span>我作出的简化假设（暂时忽略了哪些次要因素？）</span>
                <textarea
                  rows={2}
                  value={current.assumptions}
                  onChange={(e) => updateCurrent({ assumptions: e.target.value })}
                  placeholder="例如：假设环境温度恒定、不考虑偶发干扰……"
                />
              </label>

              <label className="sow-field">
                <span>数据来源与单位核查记录</span>
                <input
                  type="text"
                  value={current.dataCheckNote}
                  onChange={(e) => updateCurrent({ dataCheckNote: e.target.value })}
                  placeholder="记下数据来自哪里、单位是否统一、有没有缺失值"
                />
              </label>
            </div>
          )}

          {stepIndex === 2 && (
            <div className="sow-step-body">
              <div className="sow-model-picker">
                <div className="sow-panel-head">
                  <strong>勾选候选模型进行同屏对比</strong>
                  <button type="button" className="btn btn-primary btn-sm" onClick={autoFitAll}>
                    按拟合点重新计算参数
                  </button>
                </div>
                <p className="sow-inline-meta">{levelPreset.note}</p>
                <div className="sow-model-chips" role="group" aria-label="选择候选数学模型">
                  {MODEL_FAMILIES.map((fam) => {
                    const active = current.activeModels.includes(fam.id)
                    const rec = levelPreset.recommended.includes(fam.id)
                    return (
                      <button
                        key={fam.id}
                        type="button"
                        className={'sow-model-chip' + (active ? ' is-active' : '')}
                        aria-pressed={active}
                        onClick={() => toggleModel(fam.id)}
                      >
                        <span>{fam.name}</span>
                        {rec && <small>推荐</small>}
                      </button>
                    )
                  })}
                </div>
              </div>

              <section className="sow-chart-panel" aria-label="多模型对比图与残差图">
                <div className="sow-panel-head">
                  <strong>实时模型对比图（就地调参立刻联动）</strong>
                  <label className="sow-primary-select">
                    <span>主选模型：</span>
                    <select
                      value={primaryId}
                      onChange={(e) => updateCurrent({ primaryModel: e.target.value })}
                    >
                      {current.activeModels.map((id) => (
                        <option key={id} value={id}>{MODEL_FAMILY_MAP[id]?.name || id}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <ExplorerChart
                  rows={metrics.rows}
                  xLabel={xLabel}
                  yLabel={yLabel}
                  activeModels={current.activeModels}
                  primaryModelId={primaryId}
                  compareModelId={compareId}
                  modelParams={current.modelParams}
                  queryInfo={null}
                  xLayout={sharedX}
                />
                <ExplorerResidualChart
                  rows={metrics.rows}
                  xLabel={xLabel}
                  yLabel={yLabel}
                  activeModels={current.activeModels}
                  primaryModelId={primaryId}
                  compareModelId={compareId}
                  modelParams={current.modelParams}
                  xLayout={sharedX}
                />
              </section>

              <section className="sow-params-box" aria-label="就地调整主选模型参数">
                <div className="sow-panel-head">
                  <strong>就地微调主选模型参数 · {MODEL_FAMILY_MAP[primaryId]?.name}</strong>
                  <code className="sow-eq">{formatModelEquation(primaryId, current.modelParams?.[primaryId])}</code>
                </div>
                <div className="sow-sliders">
                  {(MODEL_FAMILY_MAP[primaryId]?.params || []).map((p) => {
                    const range = metrics.paramRanges?.[primaryId]?.[p.key] || { min: -20, max: 20, step: 0.1 }
                    const val = current.modelParams?.[primaryId]?.[p.key] ?? 0
                    return (
                      <label key={p.key} className="sow-slider-item">
                        <div className="sow-slider-head">
                          <span>{p.label}</span>
                          <input
                            type="number"
                            step={range.step}
                            value={Number.isFinite(val) ? Number(val.toFixed(4)) : 0}
                            onChange={(e) => changeParam(primaryId, p.key, e.target.value)}
                          />
                        </div>
                        <input
                          type="range"
                          min={range.min}
                          max={range.max}
                          step={range.step}
                          value={Number.isFinite(val) ? val : 0}
                          onChange={(e) => changeParam(primaryId, p.key, e.target.value)}
                        />
                      </label>
                    )
                  })}
                </div>
              </section>

              <div className="sow-table-wrapper" tabIndex={0} role="region" aria-label="多模型客观误差对比表">
                <table className="sow-metrics-table">
                  <thead>
                    <tr>
                      <th scope="col">候选模型</th>
                      <th scope="col">当前表达式</th>
                      <th scope="col">拟合平均偏差 (MAE)</th>
                      <th scope="col">拟合均方根偏差 (RMSE)</th>
                      <th scope="col">拟合度 R²</th>
                      <th scope="col">检验平均偏差 (MAE)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.activeModels.map((id) => {
                      const fam = MODEL_FAMILY_MAP[id]
                      const ev = metrics.evaluation?.summary?.[id]
                      return (
                        <tr key={id} className={id === primaryId ? 'is-primary' : ''}>
                          <th scope="row">{fam?.name}{id === primaryId ? '（主选）' : ''}</th>
                          <td><code>{formatModelEquation(id, current.modelParams?.[id])}</code></td>
                          <td>{formatNumber(ev?.calibrationMad)}</td>
                          <td>{formatNumber(ev?.calibrationRmse)}</td>
                          <td>{formatNumber(ev?.calibrationR2, 3)}</td>
                          <td>{ev?.holdoutCount ? formatNumber(ev.holdoutMad) : '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <label className="sow-field">
                <span>我为什么倾向这个模型？（结合图像趋势、残差或现实意义说明理由）</span>
                <textarea
                  rows={2}
                  value={current.modelReason}
                  onChange={(e) => updateCurrent({ modelReason: e.target.value })}
                  placeholder="对比误差与现实含义，写下选择这一模型而不是另一个的理由。"
                />
              </label>
            </div>
          )}

          {stepIndex === 3 && (
            <div className="sow-step-body">
              <section className="sow-panel" aria-label="检验点对照表">
                <div className="sow-panel-head">
                  <strong>未参与拟合的「检验点」误差核对（主选：{MODEL_FAMILY_MAP[primaryId]?.name}）</strong>
                  <span>误差 = 预测值 − 实测值</span>
                </div>
                {metrics.holdoutTable.length > 0 ? (
                  <div className="sow-table-wrapper" tabIndex={0} role="region" aria-label="检验点误差对照表">
                    <table className="sow-metrics-table">
                      <thead>
                        <tr>
                          <th scope="col">{xLabel}</th>
                          <th scope="col">实测 {yLabel}</th>
                          <th scope="col">模型预测值</th>
                          <th scope="col">偏差（预测−实测）</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.holdoutTable.map((row) => (
                          <tr key={row.id}>
                            <th scope="row">{row.x}</th>
                            <td>{row.y}</td>
                            <td>{formatNumber(row.pred)}</td>
                            <td>{formatSigned(row.diff)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="sow-empty-note">
                    当前还没有勾选检验点。建议回到「第 2 步」勾选 1–2 个观测点作为「检验点」，避免只用同一批「拟合点」既拟合又自夸。
                  </p>
                )}
              </section>

              <section className="sow-panel" aria-label="新点预测与外推风险检查">
                <div className="sow-panel-head">
                  <strong>试试预测一个新数值（在图上观察曲线是否冲出观测区）</strong>
                </div>
                <div className="sow-query-bar">
                  <label className="sow-field">
                    <span>输入想要预测的 {xLabel}</span>
                    <input
                      type="number"
                      step="any"
                      value={current.queryX}
                      onChange={(e) => updateCurrent({ queryX: e.target.value === '' ? '' : Number(e.target.value) })}
                      placeholder="例如超出当前最大值的数值"
                    />
                  </label>
                  {metrics.queryInfo?.x != null && (
                    <div className={'sow-query-result' + (metrics.queryInfo.isExtrapolation ? ' is-extrap' : '')}>
                      <span className="sow-badge">
                        {metrics.queryInfo.isExtrapolation ? '区间外外推 · 须检验现实合理性' : '区间内插值'}
                      </span>
                      <div className="sow-query-preds">
                        {current.activeModels.map((id) => (
                          <span key={id}>
                            {MODEL_FAMILY_MAP[id]?.name}：<b>{formatNumber(metrics.queryInfo.predictions?.[id])} {current.yUnit}</b>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="sow-verify-chart" style={{ marginTop: 14 }}>
                  <ExplorerChart
                    rows={metrics.rows}
                    xLabel={xLabel}
                    yLabel={yLabel}
                    activeModels={current.activeModels}
                    primaryModelId={primaryId}
                    compareModelId={compareId}
                    modelParams={current.modelParams}
                    queryInfo={metrics.queryInfo}
                    xLayout={sharedX}
                  />
                </div>
              </section>

              <label className="sow-field">
                <span>检验发现了什么？需要回到前面修改假设或换模型吗？</span>
                <textarea
                  rows={3}
                  value={current.verifyNote}
                  onChange={(e) => updateCurrent({ verifyNote: e.target.value })}
                  placeholder="写下检验点偏差有多大、外推结果在现实中合不合理，以及你打算保留还是修正模型。"
                />
              </label>

              <AiFollowUp
                caseData={aiCaseAdapter}
                step={stepIndex}
                stepInfo={aiStepInfo}
                draft={aiDraftAdapter}
                staticHints={stepInfo.staticHints}
              />
            </div>
          )}

          {stepIndex === 4 && (
            <div className="sow-step-body">
              <label className="sow-field">
                <span>回到实际问题：你的最终回答与建议是什么？</span>
                <textarea
                  rows={3}
                  value={current.conclusion}
                  onChange={(e) => updateCurrent({ conclusion: e.target.value })}
                  placeholder="带单位给出具体回答，对应回第 1 步提出的问题。"
                />
              </label>

              <label className="sow-field">
                <span>这个模型的适用范围与局限条件</span>
                <textarea
                  rows={2}
                  value={current.limitations}
                  onChange={(e) => updateCurrent({ limitations: e.target.value })}
                  placeholder="在什么范围或条件下结论可信？超出什么条件需要重新建模？"
                />
              </label>

              <section className="sow-panel" aria-label="记录修订快照">
                <div className="sow-panel-head">
                  <strong>保存本次修订快照（留存你的建模思考历程）</strong>
                  <span>已保存 {current.revisions.length} 版</span>
                </div>
                <div className="sow-rev-form">
                  <input
                    type="text"
                    value={revReason}
                    onChange={(e) => setRevReason(e.target.value)}
                    placeholder="例如：检验点偏差太大，把一次函数改为分段折线后误差从 4.2 降到 0.8"
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={saveRevision}>
                    保存第 {current.revisions.length + 1} 版快照
                  </button>
                </div>
                {current.revisions.length > 0 && (
                  <ol className="sow-rev-list">
                    {current.revisions.map((rev) => (
                      <li key={rev.id}>
                        <div className="sow-rev-head">
                          <strong>第 {rev.version} 版 · {rev.primaryModelName}</strong>
                          <span>拟合 MAE {formatNumber(rev.trainMae)} · 检验 MAE {rev.holdoutMae != null ? formatNumber(rev.holdoutMae) : '—'}</span>
                        </div>
                        <p>{rev.reason}</p>
                        <code>{rev.equation}</code>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}

          <footer className="sow-step-footer">
            <button type="button" className="btn btn-ghost" disabled={stepIndex === 0} onClick={() => goStep(stepIndex - 1)}>
              ← 上一步
            </button>
            <span className="sow-step-counter">第 {stepIndex + 1} / {OPEN_STEPS.length} 步</span>
            {stepIndex < OPEN_STEPS.length - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => goStep(stepIndex + 1)}>
                下一步 →
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleExportMarkdown}>
                导出完整建模报告 (.md)
              </button>
            )}
          </footer>
        </main>

        <aside className="sow-aside" aria-label="随步提示与相关知识卡">
          <section className="sow-aside-card">
            <h4>本步思考提示</h4>
            <ul>
              {stepInfo.staticHints.map((hint, idx) => <li key={idx}>{hint}</li>)}
            </ul>
          </section>

          <section className="sow-aside-card">
            <h4>本步可查的中学知识卡</h4>
            <p className="sow-aside-note">点开卡片查阅概念与小例子，看完可一键返回原步骤，草稿不会丢失。</p>
            <div className="sow-card-links">
              {recommendedCardIds.map((cardId) => {
                const card = findSecondaryCard(cardId)
                if (!card) return null
                const href = `#/secondary/${card.id}?from=open:${current.id}&step=${stepIndex + 1}`
                return (
                  <a key={card.id} className="sow-aside-link" href={href}>
                    <small>{levelLabel(card.level)} · {card.topic}</small>
                    <strong>{card.title} →</strong>
                  </a>
                )
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
