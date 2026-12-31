import React, { useEffect, useMemo, useState } from 'react'
import { CASE_STEPS } from '../workbench/cases.js'
import {
  applyPortfolioImport,
  buildPortfolioMarkdown,
  buildSamplePortfolio,
  clearAllSecondaryPortfolio,
  computeImportDiff,
  exportPortfolioSnapshot,
  loadPortfolioMeta,
  savePortfolioMeta,
  summarizePortfolio,
  validatePortfolioPayload,
} from './portfolioData.js'
import './portfolio.css'

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function fmtDateStamp() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
}

function fmtParamValue(value) {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) > 0 && Math.abs(value) < 0.2) return String(Math.round(value * 1000) / 1000)
  return String(Math.round(value * 100) / 100)
}

export default function LearningPortfolio() {
  const [snapshot, setSnapshot] = useState(() => exportPortfolioSnapshot())
  const [meta, setMeta] = useState(() => loadPortfolioMeta())
  const [importText, setImportText] = useState('')
  const [preview, setPreview] = useState(null) // { data, diff, warnings }
  const [importMode, setImportMode] = useState('merge')
  const [status, setStatus] = useState(null) // { kind: 'ok' | 'error', text: string }
  const [demoActive, setDemoActive] = useState(false)
  const [backupBeforeDemo, setBackupBeforeDemo] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    const sync = () => {
      setSnapshot(exportPortfolioSnapshot())
      setMeta(loadPortfolioMeta())
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])

  const summary = useMemo(() => summarizePortfolio(snapshot), [snapshot])

  const refreshFromStorage = () => {
    setSnapshot(exportPortfolioSnapshot())
    setMeta(loadPortfolioMeta())
  }

  const handleMetaChange = (field, value) => {
    const next = { ...meta, [field]: value }
    setMeta(next)
    savePortfolioMeta(next)
    setSnapshot(exportPortfolioSnapshot())
  }

  const handleExportJson = () => {
    const latest = exportPortfolioSnapshot()
    const payload = JSON.stringify(latest, null, 2)
    downloadTextFile(`mmg-secondary-portfolio-${fmtDateStamp()}.mmg-secondary.json`, payload, 'application/json;charset=utf-8')
    setStatus({ kind: 'ok', text: '已导出整学期学习包（.mmg-secondary.json），可在其他设备离线导入。' })
  }

  const handleExportMarkdown = () => {
    const latest = exportPortfolioSnapshot()
    const md = buildPortfolioMarkdown(latest)
    downloadTextFile(`mmg-secondary-portfolio-${fmtDateStamp()}.md`, md, 'text/markdown;charset=utf-8')
    setStatus({ kind: 'ok', text: '已导出 Markdown 学期建模档案汇总。' })
  }

  const handlePrint = () => {
    window.print()
  }

  const handleLoadSample = () => {
    if (!demoActive) {
      setBackupBeforeDemo(exportPortfolioSnapshot())
    }
    const sample = buildSamplePortfolio()
    const result = applyPortfolioImport(sample, 'replace')
    if (result.ok) {
      setDemoActive(true)
      setPreview(null)
      setConfirmClear(false)
      refreshFromStorage()
      setStatus(null)
    } else {
      setStatus({ kind: 'error', text: result.error })
    }
  }

  const handleRestoreBeforeDemo = () => {
    if (!backupBeforeDemo) return
    const result = applyPortfolioImport(backupBeforeDemo, 'replace')
    if (result.ok) {
      setDemoActive(false)
      setBackupBeforeDemo(null)
      setConfirmClear(false)
      refreshFromStorage()
      setStatus({ kind: 'ok', text: '已恢复加载示例前的本机学习档案。' })
    } else {
      setStatus({ kind: 'error', text: result.error })
    }
  }

  const handleClearAll = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    clearAllSecondaryPortfolio()
    setDemoActive(false)
    setBackupBeforeDemo(null)
    setPreview(null)
    setConfirmClear(false)
    refreshFromStorage()
    setStatus({ kind: 'ok', text: '已清空本机中学板块学习档案。' })
  }

  const parseIncomingText = (text) => {
    const validated = validatePortfolioPayload(text)
    if (!validated.ok) {
      setPreview(null)
      setStatus({ kind: 'error', text: validated.error })
      return
    }
    const current = exportPortfolioSnapshot()
    const diff = computeImportDiff(current, validated.data)
    setPreview({ data: validated.data, diff, warnings: validated.warnings })
    setImportMode('merge')
    setStatus({
      kind: 'ok',
      text: '学习包校验通过，请先核对下方差异预览，再选择「合并导入」或「覆盖导入」。',
    })
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : ''
      setImportText(content)
      parseIncomingText(content)
    }
    reader.onerror = () => {
      setStatus({ kind: 'error', text: '读取所选文件失败，请重试。' })
    }
    reader.readAsText(file, 'utf-8')
    event.target.value = ''
  }

  const handleApplyImport = () => {
    if (!preview) return
    const result = applyPortfolioImport(preview.data, importMode)
    if (!result.ok) {
      setStatus({ kind: 'error', text: result.error })
      return
    }
    setDemoActive(false)
    setBackupBeforeDemo(null)
    setPreview(null)
    setImportText('')
    refreshFromStorage()
    setStatus({
      kind: 'ok',
      text:
        importMode === 'merge'
          ? '已完成合并导入：已写入新增与更新记录，并保留本机未冲突内容。'
          : '已完成覆盖导入：本机学习档案已替换为导入文件内容。',
    })
  }

  const startedCaseRows = summary.caseRows.filter((row) => row.started)

  return (
    <main className="sp-page" aria-labelledby="sp-title">
      <div className="sp-screen-only">
        <section className="sp-hero">
          <div className="sp-hero-copy">
            <span className="sp-eyebrow">中学板块 · 离线学习档案</span>
            <h1 id="sp-title">学习档案与便携备份中心</h1>
            <p>
              一屏汇总本机保存的知识卡足迹、6 个课堂案例进展、修订记录与小数据探索工坊数据。所有记录仅存于本机浏览器，支持离线导出
              .mmg-secondary.json 学习包、差异预览导入与 A4 学期档案打印。
            </p>
          </div>
          <div className="sp-hero-actions">
            <button type="button" className="sp-btn sp-btn-primary" data-testid="sp-export-json" onClick={handleExportJson}>
              导出学习包（JSON）
            </button>
            <button type="button" className="sp-btn" data-testid="sp-export-md" onClick={handleExportMarkdown}>
              导出 Markdown 汇总
            </button>
            <button type="button" className="sp-btn" data-testid="sp-print" onClick={handlePrint}>
              打印 A4 学期档案
            </button>
            <button type="button" className="sp-btn sp-btn-subtle" data-testid="sp-load-sample" onClick={handleLoadSample}>
              加载示例学习档案
            </button>
          </div>
        </section>

        {demoActive && (
          <div className="sp-demo-banner" role="status" data-testid="sp-demo-banner">
            <div>
              <strong>示例预览模式：</strong>
              当前展示的是离线示例学习档案（非你的原始记录），可随时恢复导入前的本机档案或清空重置。
            </div>
            <div className="sp-demo-banner-actions">
              {backupBeforeDemo && (
                <button type="button" className="sp-btn" data-testid="sp-restore-before-demo" onClick={handleRestoreBeforeDemo}>
                  恢复导入前本机记录
                </button>
              )}
              <button type="button" className="sp-btn sp-btn-danger" data-testid="sp-clear-all" onClick={handleClearAll}>
                {confirmClear ? '确认清空本机全部档案？' : '清空本机档案'}
              </button>
            </div>
          </div>
        )}

        {status && (
          <div
            className={'sp-status-banner ' + (status.kind === 'error' ? 'is-error' : 'is-ok')}
            role={status.kind === 'error' ? 'alert' : 'status'}
            data-testid="sp-status"
          >
            {status.text}
          </div>
        )}

        {/* 1. 客观进度总览条 */}
        <section className="sp-overview-grid" aria-label="学习记录客观总览">
          <article className="sp-kpi-card" data-testid="sp-kpi-cards">
            <span className="sp-kpi-label">知识卡足迹</span>
            <div className="sp-kpi-value">
              {summary.cardsViewedCount}
              <small>/ {summary.totalCards}</small>
            </div>
            <span className="sp-kpi-sub">
              已收藏 {summary.cardsBookmarkedCount} 张
              {summary.lastViewedCard ? ' · 上次阅读《' + summary.lastViewedCard.title + '》' : ' · 暂无最近阅读记录'}
            </span>
          </article>

          <article className="sp-kpi-card" data-testid="sp-kpi-cases">
            <span className="sp-kpi-label">课堂案例进展</span>
            <div className="sp-kpi-value">
              {summary.casesWithProgressCount}
              <small>/ {summary.totalCases}</small>
            </div>
            <span className="sp-kpi-sub">已写结论 {summary.casesWithConclusionCount} 个 · 含初中 3 案与高中 3 案</span>
          </article>

          <article className="sp-kpi-card" data-testid="sp-kpi-revisions">
            <span className="sp-kpi-label">已保存修订版本</span>
            <div className="sp-kpi-value">
              {summary.totalRevisionsCount}
              <small>条</small>
            </div>
            <span className="sp-kpi-sub">记录每次思路调整与参数复核快照</span>
          </article>

          <article className="sp-kpi-card" data-testid="sp-kpi-explorer">
            <span className="sp-kpi-label">小数据探索工坊</span>
            <div className="sp-kpi-value">
              {summary.explorerStatus.started ? summary.explorerStatus.rowCount : 0}
              <small>{summary.explorerStatus.started ? '行数据' : '未开始'}</small>
            </div>
            <span className="sp-kpi-sub">
              {summary.explorerStatus.started
                ? `《${summary.explorerStatus.datasetTitle}》 · ${summary.explorerStatus.activeModelCount} 个模型`
                : '可前往探索工坊录入小数据表并对照模型'}
            </span>
          </article>
        </section>

        {/* 2. 6 个课堂案例进展矩阵 */}
        <section className="sp-section" aria-labelledby="sp-cases-heading">
          <div className="sp-section-head">
            <h2 id="sp-cases-heading">课堂案例进展矩阵（6 案）</h2>
            <span>按五个建模环节客观记录填写状态，点击右侧链接直接续写</span>
          </div>
          <div className="sp-matrix-wrap">
            <table className="sp-matrix" data-testid="sp-case-matrix">
              <thead>
                <tr>
                  <th>学段与课堂案例</th>
                  <th>环节填写（0–5 步）</th>
                  <th>模型假设</th>
                  <th>结论记录</th>
                  <th>修订次数</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {summary.caseRows.map((row) => (
                  <tr key={row.id} data-case-id={row.id}>
                    <td>
                      <div className="sp-case-title-cell">
                        <span className={'sp-stage-pill is-' + row.level}>{row.levelLabel}</span>
                        <strong>{row.title}</strong>
                      </div>
                    </td>
                    <td>
                      <div className="sp-step-meter" title={CASE_STEPS.map((s, i) => `${s.title}：${row.stepFlags[i] ? '已填写' : '未填写'}`).join('；')}>
                        <span className="sp-step-dots" aria-hidden="true">
                          {row.stepFlags.map((filled, idx) => (
                            <span key={idx} className={'sp-step-dot' + (filled ? ' is-filled' : '')} />
                          ))}
                        </span>
                        <span>{row.stepsFilled} / 5</span>
                      </div>
                    </td>
                    <td>
                      <span className={'sp-flag ' + (row.hasAssumptions ? 'is-done' : 'is-empty')}>
                        {row.hasAssumptions ? '已填写' : '未填写'}
                      </span>
                    </td>
                    <td>
                      <span className={'sp-flag ' + (row.hasConclusion ? 'is-done' : 'is-empty')}>
                        {row.hasConclusion ? '已填写' : '未填写'}
                      </span>
                    </td>
                    <td className="sp-num-cell">{row.revisionCount}</td>
                    <td>
                      <a className="sp-jump-link" href={row.href}>
                        {row.started ? '继续该案例 →' : '打开案例 →'}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. 收藏与近期阅读知识卡 */}
        <section className="sp-section" aria-labelledby="sp-cards-heading">
          <div className="sp-section-head">
            <h2 id="sp-cards-heading">收藏与近期阅读知识卡</h2>
            <span>点击任意卡片标签直接返回阅读页</span>
          </div>
          {summary.cardItems.length > 0 ? (
            <div className="sp-card-shelf" data-testid="sp-card-shelf">
              {summary.cardItems.map((card) => (
                <a key={card.id} className="sp-card-chip" href={card.href} data-card-id={card.id}>
                  <span className={'sp-stage-pill is-' + card.level}>{card.levelLabel}</span>
                  <span>{card.title}</span>
                  {card.isFavorite && <span className="sp-chip-tag">已收藏</span>}
                  {card.isLastViewed && <span className="sp-chip-tag">上次阅读</span>}
                </a>
              ))}
            </div>
          ) : (
            <p className="sp-empty-note" data-testid="sp-card-shelf-empty">
              尚未收藏或记录最近阅读的知识卡。你可以前往 <a href="#/secondary">知识卡目录</a> 浏览并收藏重点卡片，或在{' '}
              <a href="#/secondary/map">知识图谱与进度</a> 查看全部 12 张卡片的关联。
            </p>
          )}
        </section>

        {/* 4. 离线便携备份与恢复面板 */}
        <section className="sp-section" aria-labelledby="sp-backup-heading">
          <div className="sp-section-head">
            <h2 id="sp-backup-heading">便携备份、离线导入与 A4 档案信息</h2>
            <span>格式版本：mmg_secondary_portfolio_v1 · 支持机房换机或学期末整包归档</span>
          </div>

          <div className="sp-backup-grid">
            <div className="sp-subpanel">
              <h3>导出与 A4 打印抬头（仅存本机）</h3>
              <p>以下抬头信息均为可选项，仅用于本地 A4 打印与 Markdown 汇总，不会上传到任何服务器。</p>
              <div className="sp-meta-fields">
                <div className="sp-field">
                  <label htmlFor="sp-meta-name">姓名（可选）</label>
                  <input
                    id="sp-meta-name"
                    type="text"
                    maxLength={60}
                    placeholder="如：陈明"
                    value={meta.studentName}
                    onChange={(e) => handleMetaChange('studentName', e.target.value)}
                  />
                </div>
                <div className="sp-field">
                  <label htmlFor="sp-meta-class">班级（可选）</label>
                  <input
                    id="sp-meta-class"
                    type="text"
                    maxLength={60}
                    placeholder="如：高一（3）班"
                    value={meta.className}
                    onChange={(e) => handleMetaChange('className', e.target.value)}
                  />
                </div>
                <div className="sp-field">
                  <label htmlFor="sp-meta-semester">学期（可选）</label>
                  <input
                    id="sp-meta-semester"
                    type="text"
                    maxLength={60}
                    placeholder="如：2026 秋季学期"
                    value={meta.semester}
                    onChange={(e) => handleMetaChange('semester', e.target.value)}
                  />
                </div>
              </div>

              <div className="sp-btn-row">
                <button type="button" className="sp-btn sp-btn-primary" onClick={handleExportJson}>
                  导出整学期学习包（.mmg-secondary.json）
                </button>
                <button type="button" className="sp-btn" onClick={handleExportMarkdown}>
                  导出 Markdown 汇总
                </button>
                <button type="button" className="sp-btn" onClick={handlePrint}>
                  打印 A4 学期档案
                </button>
                {!demoActive && summary.hasAnyData && (
                  <button type="button" className="sp-btn sp-btn-danger" data-testid="sp-clear-local" onClick={handleClearAll}>
                    {confirmClear ? '确认清空本机全部档案？' : '清空本机档案'}
                  </button>
                )}
              </div>
            </div>

            <div className="sp-subpanel">
              <h3>导入学习包（带差异预览）</h3>
              <p>上传 .mmg-secondary.json / .json 文件，或将学习包 JSON 粘贴到下方文本框，先核对差异再决定合并或覆盖。</p>

              <textarea
                className="sp-import-textarea"
                aria-label="粘贴学习包 JSON"
                data-testid="sp-import-textarea"
                placeholder='在此粘贴导出的 mmg_secondary_portfolio_v1 JSON 内容，或点击下方「选择 JSON 文件」...'
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />

              <div className="sp-btn-row">
                <label className="sp-btn sp-file-label">
                  选择 JSON 文件
                  <input type="file" accept=".json,.mmg-secondary.json,application/json" data-testid="sp-import-file" onChange={handleFileChange} />
                </label>
                <button
                  type="button"
                  className="sp-btn sp-btn-primary"
                  data-testid="sp-preview-import"
                  onClick={() => parseIncomingText(importText)}
                >
                  解析并预览差异
                </button>
              </div>

              {preview && (
                <div className="sp-diff-panel" data-testid="sp-diff-panel">
                  <h4>导入差异预览</h4>
                  <div className="sp-diff-stats">
                    <div className="sp-diff-stat">
                      <span>新增项目</span>
                      <strong data-testid="sp-diff-added">{preview.diff.summary.addedCount}</strong>
                    </div>
                    <div className="sp-diff-stat">
                      <span>将更新项目</span>
                      <strong data-testid="sp-diff-updated">{preview.diff.summary.updatedCount}</strong>
                    </div>
                    <div className="sp-diff-stat">
                      <span>仅本机已有</span>
                      <strong data-testid="sp-diff-local-only">{preview.diff.summary.localKeptInMergeCount}</strong>
                    </div>
                  </div>

                  <ul className="sp-diff-list">
                    <li>
                      知识卡收藏：新增 {preview.diff.cards.favoritesToAdd.length} 张，本机已有 {preview.diff.cards.favoritesExisting.length} 张
                      {preview.diff.cards.favoritesLocalOnly.length > 0
                        ? `（另有 ${preview.diff.cards.favoritesLocalOnly.length} 张仅在本机）`
                        : ''}
                    </li>
                    <li>
                      课堂案例：新增 {preview.diff.cases.added.length} 个，更新 {preview.diff.cases.updated.length} 个，无变化{' '}
                      {preview.diff.cases.unchanged.length} 个（导入包含 {preview.diff.cases.revisionsIncoming} 条修订记录）
                    </li>
                    <li>
                      小数据探索工坊：
                      {preview.diff.explorer.willAdd
                        ? '将新增探索工坊数据'
                        : preview.diff.explorer.willUpdate
                          ? '将更新本机探索工坊数据'
                          : preview.diff.explorer.unchanged
                            ? '与本机探索工坊数据一致'
                            : preview.diff.explorer.localOnly
                              ? '导入包不含探索数据（合并模式将保留本机记录）'
                              : '双方均无探索工坊记录'}
                    </li>
                    {preview.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>

                  <div className="sp-mode-group" role="radiogroup" aria-label="导入方式">
                    <label className={'sp-mode-option' + (importMode === 'merge' ? ' is-selected' : '')}>
                      <input
                        type="radio"
                        name="sp-import-mode"
                        value="merge"
                        checked={importMode === 'merge'}
                        onChange={() => setImportMode('merge')}
                      />
                      <span>
                        <strong>合并导入（保留本机未冲突内容）</strong>
                        <small>保留本机独有的案例、收藏与未填写空白处，并合并双方修订记录。</small>
                      </span>
                    </label>
                    <label className={'sp-mode-option' + (importMode === 'replace' ? ' is-selected' : '')}>
                      <input
                        type="radio"
                        name="sp-import-mode"
                        value="replace"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                      />
                      <span>
                        <strong>覆盖导入（以导入文件为准）</strong>
                        <small>清空本机现有记录并完整替换为导入学习包中的全部内容。</small>
                      </span>
                    </label>
                  </div>

                  <div className="sp-btn-row">
                    <button type="button" className="sp-btn sp-btn-primary" data-testid="sp-confirm-import" onClick={handleApplyImport}>
                      {importMode === 'merge' ? '确认合并导入' : '确认覆盖导入'}
                    </button>
                    <button type="button" className="sp-btn" onClick={() => setPreview(null)}>
                      取消预览
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ===== A4 打印版学期建模档案（@media print 显现） ===== */}
      <article className="sp-print-sheet" aria-label="A4 学期建模档案打印稿">
        <header className="sp-print-header">
          <h1>中学数学建模 · 学期学习档案</h1>
          <div className="sp-print-meta">
            <span>姓名：{meta.studentName || '________________'}</span>
            <span>班级：{meta.className || '________________'}</span>
            <span>学期：{meta.semester || '________________'}</span>
            <span>打印日期：{new Date().toLocaleDateString('zh-CN')}</span>
          </div>
        </header>

        <section className="sp-print-summary">
          <div className="sp-print-summary-box">
            <small>知识卡足迹</small>
            <strong>
              {summary.cardsViewedCount} / {summary.totalCards} 张
            </strong>
          </div>
          <div className="sp-print-summary-box">
            <small>课堂案例进展</small>
            <strong>
              {summary.casesWithProgressCount} / {summary.totalCases} 个
            </strong>
          </div>
          <div className="sp-print-summary-box">
            <small>修订记录数</small>
            <strong>{summary.totalRevisionsCount} 条</strong>
          </div>
          <div className="sp-print-summary-box">
            <small>探索工坊数据</small>
            <strong>{summary.explorerStatus.started ? summary.explorerStatus.rowCount + ' 行' : '未开始'}</strong>
          </div>
        </section>

        <h2 className="sp-print-section-title">一、收藏与近期阅读知识卡</h2>
        <p>
          {summary.cardItems.length > 0
            ? summary.cardItems.map((c) => `[${c.levelLabel}] ${c.title}`).join('；')
            : '（本学期尚未记录收藏或阅读的知识卡）'}
        </p>

        <h2 className="sp-print-section-title">二、课堂案例建模摘要</h2>
        {startedCaseRows.length === 0 ? (
          <p>（尚未保存课堂案例建模记录）</p>
        ) : (
          startedCaseRows.map((row) => {
            const d = row.draft
            const paramsStr = row.controls
              .map((c) => `${c.label}：${fmtParamValue(d.params?.[c.id])}${c.unit ? ' ' + c.unit : ''}`)
              .join(' ｜ ')
            return (
              <section key={row.id} className="sp-print-case">
                <h3>
                  {row.levelLabel} · {row.title}（已填 {row.stepsFilled} / 5 步，修订 {row.revisionCount} 次）
                </h3>
                <p>
                  <strong>当前参数：</strong>
                  {paramsStr}
                </p>
                {d.problem?.trim() && (
                  <p>
                    <strong>要回答的问题：</strong>
                    {d.problem.trim()}
                  </p>
                )}
                <p>
                  <strong>模型假设：</strong>
                  {d.assumptions?.trim() || '（未填写）'}
                </p>
                {d.validity?.trim() && (
                  <p>
                    <strong>适用范围：</strong>
                    {d.validity.trim()}
                  </p>
                )}
                {d.evidence?.trim() && (
                  <p>
                    <strong>检验依据：</strong>
                    {d.evidence.trim()}
                  </p>
                )}
                <p>
                  <strong>结论与反思：</strong>
                  {d.conclusion?.trim() || '（未填写）'}
                </p>
              </section>
            )
          })
        )}

        <h2 className="sp-print-section-title">三、小数据探索工坊记录</h2>
        {summary.explorerStatus.started ? (
          <section className="sp-print-case">
            <h3>
              数据表：{summary.explorerStatus.datasetTitle}（共 {summary.explorerStatus.rowCount} 行，其中{' '}
              {summary.explorerStatus.holdoutCount} 行留作检验）
            </h3>
            <p>
              <strong>观察与判断记录：</strong>
              {summary.explorerStatus.studentNote?.trim() || '（尚未填写）'}
            </p>
          </section>
        ) : (
          <p>（尚未保存小数据探索工坊记录）</p>
        )}
      </article>
    </main>
  )
}
