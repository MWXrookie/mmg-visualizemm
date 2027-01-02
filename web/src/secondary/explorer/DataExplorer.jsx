import React, { useEffect, useMemo, useRef, useState } from 'react'
import ExplorerChart, { computeSharedXLayout } from './ExplorerChart.jsx'
import ExplorerResidualChart from './ExplorerResidualChart.jsx'
import ExplorerSensitivityChart from './ExplorerSensitivityChart.jsx'
import { downloadExplorerSvg } from './explorerSvgExport.js'
import {
  EXPLORER_DATASETS,
  MAX_ROWS,
  MODEL_FAMILIES,
  MODEL_FAMILY_MAP,
  analyzeQueryPoint,
  applyTailHoldoutSplit,
  buildComplexityNote,
  buildExplorerMarkdown,
  computeHoldoutSplitInfo,
  computeModelEvaluation,
  createInitialExplorerState,
  deriveParameterRanges,
  findDataset,
  fitModelsToTrainingRows,
  formatModelEquation,
  formatNumber,
  formatSigned,
  initialParamsForRows,
  loadExplorerState,
  parseDelimitedData,
  rowsToCsv,
  saveExplorerState,
} from './explorerMath.js'
import './explorer.css'

export default function DataExplorer() {
  const [state, setState] = useState(() => loadExplorerState())
  const [loadNotice, setLoadNotice] = useState(() => state.loadNotice || '')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteFeedback, setPasteFeedback] = useState(null)
  const [uploadFeedback, setUploadFeedback] = useState(null)
  const [fitFeedback, setFitFeedback] = useState(null)
  const [rowError, setRowError] = useState('')
  const [newX, setNewX] = useState('')
  const [newY, setNewY] = useState('')
  const [exportStatus, setExportStatus] = useState('')
  const [chartExportStatus, setChartExportStatus] = useState('')
  const [sweepModelId, setSweepModelId] = useState(() => {
    const initial = loadExplorerState()
    return initial.primaryModel || initial.activeModels[0] || 'linear'
  })
  const [sweepParamKey, setSweepParamKey] = useState(() => {
    const initial = loadExplorerState()
    const firstModel = initial.primaryModel || initial.activeModels[0] || 'linear'
    return MODEL_FAMILY_MAP[firstModel]?.params[0]?.key || 'a'
  })

  const chartSvgRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    saveExplorerState(state)
  }, [state])

  const evaluation = useMemo(
    () => computeModelEvaluation(state.rows, state.activeModels, state.modelParams),
    [state.rows, state.activeModels, state.modelParams]
  )

  const queryInfo = useMemo(
    () => analyzeQueryPoint(state.rows, state.queryX, state.activeModels, state.modelParams),
    [state.rows, state.queryX, state.activeModels, state.modelParams]
  )

  const holdoutSplit = useMemo(
    () => computeHoldoutSplitInfo(state.rows, [state.primaryModel, state.compareModel]),
    [state.rows, state.primaryModel, state.compareModel]
  )

  const complexityNote = useMemo(
    () => buildComplexityNote(state.primaryModel, state.compareModel, evaluation, queryInfo),
    [state.primaryModel, state.compareModel, evaluation, queryInfo]
  )

  const sharedXLayout = useMemo(
    () => computeSharedXLayout(state.rows, queryInfo),
    [state.rows, queryInfo]
  )

  const paramRanges = useMemo(() => deriveParameterRanges(state.rows), [state.rows])

  function selectDataset(datasetId) {
    const next = createInitialExplorerState(datasetId)
    setState(next)
    const firstModel = next.primaryModel || next.activeModels[0] || 'linear'
    setSweepModelId(firstModel)
    setSweepParamKey(MODEL_FAMILY_MAP[firstModel]?.params[0]?.key || 'a')
    setPasteOpen(false)
    setPasteFeedback(null)
    setUploadFeedback(null)
    setFitFeedback(null)
    setRowError('')
    setExportStatus('')
    setChartExportStatus('')
    setLoadNotice('')
  }

  function resetCurrentDataset() {
    setFitFeedback(null)
    setLoadNotice('')
    if (state.isBuiltIn) {
      selectDataset(state.datasetId)
    } else {
      setState((prev) => ({
        ...prev,
        modelParams: initialParamsForRows(prev.rows),
      }))
    }
  }

  function handleSelectPrimary(nextPrimary) {
    if (!MODEL_FAMILY_MAP[nextPrimary]) return
    setFitFeedback(null)
    setState((prev) => {
      const nextCompare = prev.compareModel === nextPrimary ? 'none' : prev.compareModel
      const extras = prev.activeModels.filter(
        (id) => id !== prev.primaryModel && id !== prev.compareModel && id !== nextPrimary && id !== nextCompare
      )
      const nextActive = [nextPrimary, ...(nextCompare !== 'none' ? [nextCompare] : []), ...extras]
      return clampSplitForSelection({
        ...prev,
        primaryModel: nextPrimary,
        compareModel: nextCompare,
        activeModels: nextActive,
      })
    })
    setSweepModelId(nextPrimary)
    setSweepParamKey(MODEL_FAMILY_MAP[nextPrimary]?.params[0]?.key || 'a')
  }

  function handleSelectCompare(nextCompare) {
    if (nextCompare !== 'none' && !MODEL_FAMILY_MAP[nextCompare]) return
    setFitFeedback(null)
    setState((prev) => {
      const resolvedCompare = nextCompare === prev.primaryModel ? 'none' : nextCompare
      const extras = prev.activeModels.filter(
        (id) => id !== prev.primaryModel && id !== prev.compareModel && id !== resolvedCompare
      )
      const nextActive = [
        ...(MODEL_FAMILY_MAP[prev.primaryModel] ? [prev.primaryModel] : []),
        ...(resolvedCompare !== 'none' ? [resolvedCompare] : []),
        ...extras,
      ]
      return clampSplitForSelection({
        ...prev,
        compareModel: resolvedCompare,
        activeModels: [...new Set(nextActive)],
      })
    })
  }

  function handleFitPrimaryAndCompare(customRows = null) {
    const targetRows = customRows || state.rows
    const modelsToFit = [
      state.primaryModel,
      ...(state.compareModel && state.compareModel !== 'none' ? [state.compareModel] : []),
    ].filter((id) => MODEL_FAMILY_MAP[id])
    if (modelsToFit.length === 0) return

    const { nextParams, fitNotes } = fitModelsToTrainingRows(modelsToFit, targetRows, state.modelParams)
    const warnings = []
    const fittedNames = []
    for (const id of modelsToFit) {
      const fam = MODEL_FAMILY_MAP[id]
      const note = fitNotes[id]
      if (note?.ok) fittedNames.push(note.excludedCount > 0 ? fam.name + '（已排除 ' + note.excludedCount + ' 个 x≤0 或 y≤0 的点）' : fam.name)
      else if (note?.reason) warnings.push(`${fam.name}：${note.reason}`)
    }

    setState((prev) => ({
      ...prev,
      rows: targetRows,
      modelParams: nextParams,
    }))
    const trainCount = targetRows.filter((r) => !r.holdout).length
    const hasExcluded = modelsToFit.some((id) => fitNotes[id]?.ok && fitNotes[id].usedCount < trainCount)
    setFitFeedback({
      ok: warnings.length === 0,
      message: fittedNames.length
        ? hasExcluded
          ? `已严格按调参区有效观测点拟合：${fittedNames.join('、')}（留作检验点未参与拟合）。`
          : `已严格按调参区 ${trainCount} 个观测点拟合：${fittedNames.join('、')}（留作检验点未参与拟合）。`
        : '',
      warnings,
    })
  }

  function clampSplitForSelection(next) {
    const models = [next.primaryModel, next.compareModel]
    const info = computeHoldoutSplitInfo(next.rows, models)
    if (info.isTailSplit && info.holdoutCount > info.maxTailHoldout) {
      return { ...next, rows: applyTailHoldoutSplit(next.rows, info.maxTailHoldout, models) }
    }
    return next
  }

  function handleTailHoldoutChange(rawCount) {
    const nextRows = applyTailHoldoutSplit(state.rows, rawCount, [state.primaryModel, state.compareModel])
    handleFitPrimaryAndCompare(nextRows)
  }

  function toggleModel(modelId) {
    setFitFeedback(null)
    setState((prev) => {
      const exists = prev.activeModels.includes(modelId)
      const nextModels = exists
        ? prev.activeModels.filter((id) => id !== modelId)
        : [...prev.activeModels, modelId]
      let nextPrimary = prev.primaryModel
      let nextCompare = prev.compareModel
      if (!nextModels.includes(nextPrimary)) {
        nextPrimary = nextModels[0] || prev.primaryModel
      }
      if (nextCompare !== 'none' && (!nextModels.includes(nextCompare) || nextCompare === nextPrimary)) {
        nextCompare = nextModels.find((id) => id !== nextPrimary) || 'none'
      } else if (!exists && nextCompare === 'none' && modelId !== nextPrimary) {
        nextCompare = modelId
      }
      return clampSplitForSelection({
        ...prev,
        activeModels: nextModels,
        primaryModel: nextPrimary,
        compareModel: nextCompare,
      })
    })
  }

  function updateParam(modelId, paramKey, rawValue) {
    const num = Number(rawValue)
    if (!Number.isFinite(num)) return
    setFitFeedback(null)
    setState((prev) => ({
      ...prev,
      modelParams: {
        ...prev.modelParams,
        [modelId]: {
          ...(prev.modelParams[modelId] || {}),
          [paramKey]: num,
        },
      },
    }))
  }

  function resetParamsToData() {
    setFitFeedback(null)
    setState((prev) => ({
      ...prev,
      modelParams: prev.isBuiltIn
        ? structuredClone(findDataset(prev.datasetId).defaultParams)
        : initialParamsForRows(prev.rows),
    }))
  }

  function updateRowCell(rowId, field, rawValue) {
    const num = Number(rawValue)
    if (!Number.isFinite(num)) return
    setRowError('')
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: num } : r)),
    }))
  }

  function toggleHoldout(rowId) {
    setFitFeedback(null)
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, holdout: !r.holdout } : r)),
    }))
  }

  function deleteRow(rowId) {
    if (state.rows.length <= 2) {
      setRowError('至少保留 2 行观测数据，以便绘制散点与对比趋势。')
      return
    }
    setRowError('')
    setState((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== rowId),
    }))
  }

  function handleAddRow(event) {
    event.preventDefault()
    if (state.rows.length >= MAX_ROWS) {
      setRowError(`最多支持 ${MAX_ROWS} 行小数据记录，可先删除不需要的行。`)
      return
    }
    const x = Number(newX)
    const y = Number(newY)
    if (newX.trim() === '' || newY.trim() === '' || !Number.isFinite(x) || !Number.isFinite(y)) {
      setRowError('请为新增行输入有效的数值 x 和 y。')
      return
    }
    setRowError('')
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
    setState((prev) => ({
      ...prev,
      rows: [...prev.rows, { id, x, y, holdout: false }],
    }))
    setNewX('')
    setNewY('')
  }

  function openPasteDrawer() {
    setPasteText(rowsToCsv(state.rows, state.xLabel, state.yLabel))
    setPasteFeedback(null)
    setUploadFeedback(null)
    setPasteOpen((v) => !v)
  }

  function applyImportedRows(parsed, titleLabel = '自定义小数据') {
    const xs = parsed.rows.map((r) => r.x)
    const xMax = Math.max(...xs)
    const xMin = Math.min(...xs)
    const defaultQuery = Number((xMax + Math.max((xMax - xMin) * 0.15, 1)).toFixed(2))
    const nextParams = initialParamsForRows(parsed.rows)
    setState((prev) => ({
      ...prev,
      datasetId: 'custom',
      datasetTitle: titleLabel,
      isBuiltIn: false,
      xLabel: parsed.xLabel || prev.xLabel || 'x',
      yLabel: parsed.yLabel || prev.yLabel || 'y',
      rows: parsed.rows,
      modelParams: nextParams,
      queryX: defaultQuery,
    }))
    setFitFeedback(null)
    setLoadNotice('')
  }

  function applyPastedData() {
    const parsed = parseDelimitedData(pasteText, { maxRows: MAX_ROWS })
    if (parsed.rows.length < 2 || parsed.errors.length > 0) {
      setPasteFeedback({
        ok: false,
        errors: parsed.errors.length ? parsed.errors : ['请至少输入 2 行有效数值。'],
        warnings: parsed.warnings,
      })
      return
    }
    applyImportedRows(parsed, '自定义小数据')
    setUploadFeedback(null)
    setPasteFeedback({
      ok: true,
      message: `已导入 ${parsed.rows.length} 行数据，并已重置模型初始参数。`,
      warnings: parsed.warnings,
    })
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 1024 * 1024) {
      setUploadFeedback({
        ok: false,
        errors: ['文件大小超过 1 MB 上限，请精简后再上传（小数据探索工坊最多支持 50 行记录）。'],
        warnings: [],
      })
      return
    }
    try {
      const text = await file.text()
      const parsed = parseDelimitedData(text, { maxRows: MAX_ROWS })
      if (parsed.rows.length < 2 || parsed.errors.length > 0) {
        setUploadFeedback({
          ok: false,
          errors: parsed.errors.length ? parsed.errors : ['文件至少需要包含 2 行有效数值。'],
          warnings: parsed.warnings,
        })
        return
      }
      const cleanName = file.name.replace(/\.(csv|tsv|txt)$/i, '').slice(0, 28) || '上传数据'
      applyImportedRows(parsed, cleanName)
      setPasteOpen(false)
      setPasteFeedback(null)
      setUploadFeedback({
        ok: true,
        message: `已从「${file.name}」导入 ${parsed.rows.length} 行数据。`,
        warnings: parsed.warnings,
      })
    } catch {
      setUploadFeedback({
        ok: false,
        errors: ['读取本地文件失败，请确认文件为 UTF-8 编码的 CSV 或 TSV 文本。'],
        warnings: [],
      })
    }
  }

  function handleDownloadSvg() {
    const ok = downloadExplorerSvg(chartSvgRef.current, `mmg-explorer-${state.datasetId || 'custom'}-chart.svg`)
    setChartExportStatus(ok ? '已导出高清 SVG 图表（.svg）。' : '当前图表尚未就绪，未能导出 SVG。')
  }

  async function handleCopyMarkdown() {
    const md = buildExplorerMarkdown(state)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md)
        setExportStatus('已复制 Markdown 实验记录到剪贴板。')
        return
      }
    } catch {
      // 浏览器禁用剪贴板时回退下载
    }
    setExportStatus('当前环境无法直接访问剪贴板，请使用「下载 .md 文件」。')
  }

  function handleDownloadMarkdown() {
    const md = buildExplorerMarkdown(state)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mmg-explorer-${state.datasetId || 'custom'}.md`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportStatus('已下载 Markdown 实验记录文件。')
  }

  const currentBuiltIn = state.isBuiltIn ? findDataset(state.datasetId) : null
  const primaryFam = MODEL_FAMILY_MAP[state.primaryModel] || null
  const compareFam =
    state.compareModel && state.compareModel !== 'none' && state.compareModel !== state.primaryModel
      ? MODEL_FAMILY_MAP[state.compareModel]
      : null
  const primarySummary = primaryFam ? evaluation.summary[primaryFam.id] : null
  const compareSummary = compareFam ? evaluation.summary[compareFam.id] : null

  return (
    <section className="sde-page" aria-labelledby="sde-title">
      <header className="sde-header">
        <div>
          <p className="sde-eyebrow">中学小数据工坊 3.0 · 离线可用</p>
          <h2 id="sde-title">小数据探索与模型对照工坊</h2>
          <p className="sde-subtitle">
            同图叠加主模型 A（松石绿实线）与对照模型 B（暖琥珀虚线），拖动「留作外推检验点数」滑块实时比较调参区与样本外表现，同步查看 R² / MAE / RMSE、有符号残差茎叶图与 ±20% 参数敏感性扫描。系统只提供客观读数，取舍与理由由你决定。
          </p>
        </div>
        <div className="sde-header-actions">
          <a className="btn btn-ghost" href="#/secondary">← 返回知识卡目录</a>
          <a className="btn btn-ghost" href="#/secondary/cases">课堂案例工作台</a>
        </div>
      </header>
      {loadNotice && <p className="sde-feedback" role="status">{loadNotice}</p>}

      {/* 数据集选择条（6 组教学数据集 + 本地上传/粘贴） */}
      <div className="sde-dataset-bar" role="region" aria-label="教学数据集与导入">
        <div className="sde-dataset-list">
          {EXPLORER_DATASETS.map((ds) => {
            const active = state.isBuiltIn && state.datasetId === ds.id
            return (
              <button
                key={ds.id}
                type="button"
                className={`sde-ds-pill ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => selectDataset(ds.id)}
              >
                <span className="sde-ds-badge">{ds.badge}</span>
                <strong>{ds.title}</strong>
                <small>{ds.gradeHint}</small>
              </button>
            )
          })}
        </div>
        <div className="sde-dataset-tools">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            className="sde-hidden-file"
            aria-label="上传 CSV 或 TSV 文件"
            onChange={handleFileUpload}
          />
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileInputRef.current?.click()}
          >
            上传 CSV/TSV
          </button>
          <button
            type="button"
            className={`btn ${pasteOpen ? 'btn-primary' : 'btn-ghost'}`}
            aria-expanded={pasteOpen}
            onClick={openPasteDrawer}
          >
            粘贴 CSV / TSV 数据
          </button>
          <button type="button" className="btn btn-ghost" onClick={resetCurrentDataset}>
            重置当前数据
          </button>
        </div>
      </div>

      {uploadFeedback && (
        <div className={`sde-feedback sde-upload-feedback ${uploadFeedback.ok ? 'is-ok' : 'is-err'}`} role="status">
          {uploadFeedback.message && <p>{uploadFeedback.message}</p>}
          {uploadFeedback.errors?.map((err, i) => <p key={'ue' + i}>{err}</p>)}
          {uploadFeedback.warnings?.map((warn, i) => <p key={'uw' + i}>{warn}</p>)}
        </div>
      )}

      {currentBuiltIn && (
        <p className="sde-dataset-desc">
          <span className="sde-ds-badge-inline">{currentBuiltIn.badge}</span>
          {currentBuiltIn.description}
        </p>
      )}

      {/* 粘贴 CSV / TSV 抽屉 */}
      {pasteOpen && (
        <div className="sde-paste-panel" role="region" aria-label="粘贴 CSV 或 TSV 数据">
          <div className="sde-paste-head">
            <strong>粘贴两列数据（CSV / TSV / 空格分列，最多 {MAX_ROWS} 行）</strong>
            <span>首行可写列名（如 <code>时间,距离</code>）；可选第 3 列填 <code>1</code> 或 <code>检验</code> 标为留作检验点。</span>
          </div>
          <textarea
            className="sde-paste-input"
            rows={6}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'时间(h),路程(km)\n1,4.2\n2,8.5\n3,12.1,1'}
            aria-label="粘贴 CSV 或 TSV 数据文本框"
          />
          <div className="sde-paste-actions">
            <button type="button" className="btn btn-primary" onClick={applyPastedData}>
              解析并载入数据
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPasteOpen(false)}>
              收起
            </button>
          </div>
          {pasteFeedback && (
            <div className={`sde-feedback ${pasteFeedback.ok ? 'is-ok' : 'is-err'}`} role="status">
              {pasteFeedback.message && <p>{pasteFeedback.message}</p>}
              {pasteFeedback.errors?.map((err, i) => <p key={'e' + i}>{err}</p>)}
              {pasteFeedback.warnings?.map((warn, i) => <p key={'w' + i}>{warn}</p>)}
            </div>
          )}
        </div>
      )}

      {/* 主双栏布局：左列数据与模型滑块，右列双模型对照与外推检验台 */}
      <div className="sde-workspace">
        <div className="sde-col-left">
          {/* 1. 数据表编辑器 */}
          <section className="sde-card" aria-labelledby="sde-data-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-data-heading">数据表与「留作检验」标记</h3>
                <p className="sde-card-meta">
                  共 <strong>{state.rows.length}</strong> / {MAX_ROWS} 行 · 调参 {evaluation.calibrationTotal} 行 · 留作检验 {evaluation.holdoutTotal} 行
                </p>
              </div>
              <div className="sde-axis-inputs">
                <label>
                  <span>横轴名</span>
                  <input
                    type="text"
                    value={state.xLabel}
                    maxLength={24}
                    onChange={(e) => setState((prev) => ({ ...prev, xLabel: e.target.value }))}
                  />
                </label>
                <label>
                  <span>纵轴名</span>
                  <input
                    type="text"
                    value={state.yLabel}
                    maxLength={24}
                    onChange={(e) => setState((prev) => ({ ...prev, yLabel: e.target.value }))}
                  />
                </label>
              </div>
            </div>

            {rowError && <p className="sde-inline-err" role="alert">{rowError}</p>}

            <div className="sde-table-scroll">
              <table className="sde-data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{state.xLabel || 'x'}</th>
                    <th>{state.yLabel || 'y'}</th>
                    <th>留作检验</th>
                    <th aria-label="删除操作" />
                  </tr>
                </thead>
                <tbody>
                  {state.rows.map((row, idx) => (
                    <tr key={row.id} className={row.holdout ? 'is-holdout' : ''}>
                      <td className="sde-idx">{idx + 1}</td>
                      <td>
                        <input
                          type="number"
                          step="any"
                          aria-label={`第 ${idx + 1} 行 x`}
                          value={row.x}
                          onChange={(e) => updateRowCell(row.id, 'x', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="any"
                          aria-label={`第 ${idx + 1} 行 y`}
                          value={row.y}
                          onChange={(e) => updateRowCell(row.id, 'y', e.target.value)}
                        />
                      </td>
                      <td className="sde-holdout-cell">
                        <label className="sde-check-label">
                          <input
                            type="checkbox"
                            checked={row.holdout}
                            aria-label={`第 ${idx + 1} 行留作检验`}
                            onChange={() => toggleHoldout(row.id)}
                          />
                          <span>{row.holdout ? '检验' : '建模'}</span>
                        </label>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="sde-del-btn"
                          title="删除这一行"
                          aria-label={`删除第 ${idx + 1} 行`}
                          onClick={() => deleteRow(row.id)}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form className="sde-add-row" onSubmit={handleAddRow}>
              <input
                type="number"
                step="any"
                placeholder={`新增 ${state.xLabel || 'x'}`}
                aria-label="新增行 x"
                value={newX}
                onChange={(e) => setNewX(e.target.value)}
              />
              <input
                type="number"
                step="any"
                placeholder={`新增 ${state.yLabel || 'y'}`}
                aria-label="新增行 y"
                value={newY}
                onChange={(e) => setNewY(e.target.value)}
              />
              <button type="submit" className="btn btn-ghost">+ 添加一行</button>
            </form>
          </section>

          {/* 2. 多模型切换与手动调参 */}
          <section className="sde-card" aria-labelledby="sde-models-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-models-heading">多模型同屏开关与手动调参</h3>
                <p className="sde-card-meta">可同时勾选最多 5 类模型，手动拖动滑块或输入数值微调曲线与残差。</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={resetParamsToData}>
                重置参数
              </button>
            </div>

            <div className="sde-model-toggles" role="group" aria-label="模型开关">
              {MODEL_FAMILIES.map((fam) => {
                const active = state.activeModels.includes(fam.id)
                const roleBadge =
                  fam.id === state.primaryModel ? 'A' : fam.id === state.compareModel ? 'B' : ''
                return (
                  <button
                    key={fam.id}
                    type="button"
                    className={`sde-model-chip ${fam.strokeClass} ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleModel(fam.id)}
                  >
                    <i className={`sde-chip-swatch ${fam.strokeClass}`} />
                    {fam.name}
                    {active && roleBadge && <em className={`sde-chip-role is-${roleBadge.toLowerCase()}`}>{roleBadge}</em>}
                  </button>
                )
              })}
            </div>

            {state.activeModels.length === 0 ? (
              <p className="sde-empty-hint">请至少勾选 1 个模型，以便在右侧散点图中显示曲线与读数。</p>
            ) : (
              <div className="sde-param-groups">
                {state.activeModels.map((modelId) => {
                  const fam = MODEL_FAMILY_MAP[modelId]
                  const params = state.modelParams[modelId] || {}
                  const ranges = paramRanges[modelId] || {}
                  if (!fam) return null
                  const isPrimary = modelId === state.primaryModel
                  const isCompare = modelId === state.compareModel && modelId !== state.primaryModel
                  return (
                    <div
                      key={modelId}
                      className={`sde-param-card ${fam.strokeClass} ${isPrimary ? 'sde-role-primary' : isCompare ? 'sde-role-compare' : ''}`.trim()}
                    >
                      <div className="sde-param-card-head">
                        <div className="sde-param-title-row">
                          <strong>{fam.name}</strong>
                          {isPrimary && <span className="sde-role-badge is-a">主模型 A</span>}
                          {isCompare && <span className="sde-role-badge is-b">对照模型 B</span>}
                        </div>
                        <code className="sde-eq">{formatModelEquation(modelId, params)}</code>
                      </div>
                      <div className="sde-sliders">
                        {fam.params.map((p) => {
                          const range = ranges[p.key] || { min: -10, max: 10, step: 0.1 }
                          const currentVal = Number.isFinite(Number(params[p.key])) ? Number(params[p.key]) : 0
                          const sliderMin = Math.min(range.min, currentVal)
                          const sliderMax = Math.max(range.max, currentVal)
                          return (
                            <div key={p.key} className="sde-slider-row">
                              <label htmlFor={`sde-${modelId}-${p.key}`}>{p.label}</label>
                              <input
                                id={`sde-${modelId}-${p.key}`}
                                type="range"
                                min={sliderMin}
                                max={sliderMax}
                                step={range.step}
                                value={currentVal}
                                aria-label={`${fam.name} ${p.label} 滑块`}
                                onChange={(e) => updateParam(modelId, p.key, e.target.value)}
                              />
                              <input
                                type="number"
                                step="any"
                                className="sde-num-input"
                                aria-label={`${fam.name} ${p.label} 数值`}
                                value={currentVal}
                                onChange={(e) => updateParam(modelId, p.key, e.target.value)}
                              />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <div className="sde-col-right">
          {/* 3. 多模型同图对照与外推检验台 */}
          <section className="sde-card" aria-labelledby="sde-chart-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-chart-heading">{state.datasetTitle} · 散点与多模型对照图</h3>
                <p className="sde-card-meta">
                  实心圆为调参观测点，空心方框为「留作检验」点；拖动末端分割滑块可实时对比调参区与外推检验区表现。
                </p>
              </div>
              <div className="sde-chart-head-actions">
                <button
                  type="button"
                  className="btn btn-ghost sde-svg-export-btn"
                  onClick={handleDownloadSvg}
                >
                  导出 SVG 图表
                </button>
              </div>
            </div>
            {chartExportStatus && (
              <p className="sde-chart-export-status" role="status">{chartExportStatus}</p>
            )}

            {/* 3.1 旗舰双模型对照与调参/外推分割控制台 */}
            <div className="sde-studio-bar" data-testid="explorer-studio-bar" role="region" aria-label="双模型同图对照与外推分割控制">
              <div className="sde-studio-selectors">
                <label className="sde-studio-select is-a">
                  <span><i className="sde-swatch-a" />主模型 A · 实线</span>
                  <select
                    aria-label="主模型 A"
                    value={state.primaryModel}
                    onChange={(e) => handleSelectPrimary(e.target.value)}
                  >
                    {MODEL_FAMILIES.map((fam) => (
                      <option key={fam.id} value={fam.id}>{fam.name}</option>
                    ))}
                  </select>
                </label>

                <label className="sde-studio-select is-b">
                  <span><i className="sde-swatch-b" />对照模型 B · 虚线</span>
                  <select
                    aria-label="对照模型 B"
                    value={state.compareModel}
                    onChange={(e) => handleSelectCompare(e.target.value)}
                  >
                    <option value="none">不叠加对照模型</option>
                    {MODEL_FAMILIES.filter((fam) => fam.id !== state.primaryModel).map((fam) => (
                      <option key={fam.id} value={fam.id}>{fam.name}</option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  className="btn btn-primary sde-fit-btn"
                  data-testid="fit-ab-btn"
                  onClick={() => handleFitPrimaryAndCompare()}
                >
                  按调参区拟合 A / B
                </button>
              </div>

              <div className="sde-split-control">
                <div className="sde-split-head">
                  <label htmlFor="sde-tail-holdout-slider">
                    <strong>调参区 / 留作外推检验区分割</strong>
                  </label>
                  <span className="sde-split-pill" data-testid="holdout-split-readout">
                    调参区 <strong>{holdoutSplit.trainingCount}</strong> 点 · 留作检验 <strong>{holdoutSplit.holdoutCount}</strong> 点
                    {holdoutSplit.isTailSplit && holdoutSplit.holdoutCount > 0 ? '（末端外推检验）' : ''}
                  </span>
                </div>
                <div className="sde-split-slider-row">
                  <span className="sde-split-end">0（全量调参）</span>
                  <input
                    id="sde-tail-holdout-slider"
                    type="range"
                    min={0}
                    max={holdoutSplit.maxTailHoldout}
                    step={1}
                    value={holdoutSplit.tailHoldoutCount}
                    aria-label="留作外推检验点数"
                    onChange={(e) => handleTailHoldoutChange(Number(e.target.value))}
                  />
                  <span className="sde-split-end">{holdoutSplit.maxTailHoldout} 个末端点</span>
                </div>
              </div>
            </div>

            {[state.primaryModel, state.compareModel].some((id) => id === 'exponential' || id === 'power') && (
              <p className="sde-studio-notice" data-testid="log-fit-note">
                指数增长与幂函数拟合采用对数坐标最小二乘，非原尺度直接 OLS（指数：对 y 取对数；幂函数：对 x、y 取对数）。
              </p>
            )}

            {fitFeedback && (
              <div className={`sde-studio-notice ${fitFeedback.ok ? 'is-ok' : 'is-warn'}`} role="status">
                {fitFeedback.message && <span>{fitFeedback.message}</span>}
                {fitFeedback.warnings?.map((w, i) => <span key={'fw-' + i}>{w}</span>)}
              </div>
            )}

            <ExplorerChart
              rows={state.rows}
              xLabel={state.xLabel || 'x'}
              yLabel={state.yLabel || 'y'}
              activeModels={state.activeModels}
              primaryModelId={state.primaryModel}
              compareModelId={state.compareModel}
              modelParams={state.modelParams}
              queryInfo={queryInfo}
              holdoutSplit={holdoutSplit}
              xLayout={sharedXLayout}
              svgRef={chartSvgRef}
            />

            {/* 3.2 双模型客观指标并排对照卡（R² / MAE / RMSE / k）+ 复杂度与泛化提示 */}
            <div className="sde-metrics-section" data-testid="multimodel-metrics">
              <div className={`sde-metrics-grid ${compareFam ? 'has-two' : 'has-one'}`}>
                {primaryFam && primarySummary && (
                  <div className="sde-metric-card is-a" data-testid="metric-card-primary">
                    <div className="sde-metric-card-head">
                      <div>
                        <span className="sde-role-badge is-a">模型 A</span>
                        <strong>{primaryFam.name}</strong>
                      </div>
                      <span className="sde-k-pill">参数 k = {primarySummary.paramCount}</span>
                    </div>
                    <code className="sde-metric-eq">{formatModelEquation(primaryFam.id, state.modelParams[primaryFam.id])}</code>
                    <div className="sde-metric-cols">
                      <div className="sde-metric-group">
                        <span className="sde-metric-group-label">调参区（{primarySummary.calibrationCount} 点）</span>
                        <div className="sde-metric-stats">
                          <div><small>R²</small><strong>{formatNumber(primarySummary.calibrationR2, 3)}</strong></div>
                          <div><small>MAE</small><strong>{formatNumber(primarySummary.calibrationMad, 3)}</strong></div>
                          <div><small>RMSE</small><strong>{formatNumber(primarySummary.calibrationRmse, 3)}</strong></div>
                        </div>
                      </div>
                      <div className="sde-metric-group is-holdout">
                        <span className="sde-metric-group-label">{holdoutSplit.isTailSplit ? '留作外推检验区' : '留作留出检验区'}（{primarySummary.holdoutCount} 点）</span>
                        <div className="sde-metric-stats">
                          <div><small>MAE</small><strong>{formatNumber(primarySummary.holdoutMad, 3)}</strong></div>
                          <div><small>RMSE</small><strong>{formatNumber(primarySummary.holdoutRmse, 3)}</strong></div>
                          <div><small>R²</small><strong>{formatNumber(primarySummary.holdoutR2, 3)}</strong></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {compareFam && compareSummary && (
                  <div className="sde-metric-card is-b" data-testid="metric-card-compare">
                    <div className="sde-metric-card-head">
                      <div>
                        <span className="sde-role-badge is-b">对照 B</span>
                        <strong>{compareFam.name}</strong>
                      </div>
                      <span className="sde-k-pill">参数 k = {compareSummary.paramCount}</span>
                    </div>
                    <code className="sde-metric-eq">{formatModelEquation(compareFam.id, state.modelParams[compareFam.id])}</code>
                    <div className="sde-metric-cols">
                      <div className="sde-metric-group">
                        <span className="sde-metric-group-label">调参区（{compareSummary.calibrationCount} 点）</span>
                        <div className="sde-metric-stats">
                          <div><small>R²</small><strong>{formatNumber(compareSummary.calibrationR2, 3)}</strong></div>
                          <div><small>MAE</small><strong>{formatNumber(compareSummary.calibrationMad, 3)}</strong></div>
                          <div><small>RMSE</small><strong>{formatNumber(compareSummary.calibrationRmse, 3)}</strong></div>
                        </div>
                      </div>
                      <div className="sde-metric-group is-holdout">
                        <span className="sde-metric-group-label">{holdoutSplit.isTailSplit ? '留作外推检验区' : '留作留出检验区'}（{compareSummary.holdoutCount} 点）</span>
                        <div className="sde-metric-stats">
                          <div><small>MAE</small><strong>{formatNumber(compareSummary.holdoutMad, 3)}</strong></div>
                          <div><small>RMSE</small><strong>{formatNumber(compareSummary.holdoutRmse, 3)}</strong></div>
                          <div><small>R²</small><strong>{formatNumber(compareSummary.holdoutR2, 3)}</strong></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className={`sde-complexity-note is-${complexityNote.tone}`} data-testid="complexity-note">
                <strong>{complexityNote.title}：</strong>
                <span>{complexityNote.text}</span>
              </div>
            </div>

            {/* 查询 / 外推检验条 */}
            <div className="sde-query-bar">
              <label className="sde-query-input-group">
                <span>查询 / 预测点 {state.xLabel || 'x'} =</span>
                <input
                  type="number"
                  step="any"
                  aria-label="查询点横坐标"
                  value={state.queryX ?? ''}
                  onChange={(e) => {
                    const val = e.target.value
                    setState((prev) => ({ ...prev, queryX: val === '' ? null : Number(val) }))
                  }}
                />
              </label>
              {queryInfo.x !== null && (
                <span className={`sde-range-pill ${queryInfo.isExtrapolation ? 'is-extrap' : 'is-interp'}`}>
                  {queryInfo.isExtrapolation
                    ? `外推（超出观测区间 [${formatNumber(queryInfo.xMin, 2)}, ${formatNumber(queryInfo.xMax, 2)}]）`
                    : `内插（在观测区间 [${formatNumber(queryInfo.xMin, 2)}, ${formatNumber(queryInfo.xMax, 2)}] 内）`}
                </span>
              )}
              <div className="sde-query-preds">
                {state.activeModels.map((id) => {
                  const fam = MODEL_FAMILY_MAP[id]
                  if (!fam) return null
                  const roleClass =
                    id === state.primaryModel ? 'sde-role-primary' : id === state.compareModel ? 'sde-role-compare' : ''
                  return (
                    <span key={id} className={`sde-q-pred ${fam.strokeClass} ${roleClass}`.trim()}>
                      {fam.name}：<strong>{formatNumber(queryInfo.predictions[id], 2)}</strong>
                    </span>
                  )
                })}
              </div>
            </div>

            {/* 同步有符号残差茎叶图（直接位于主图正下方） */}
            <div className="sde-residual-divider" />
            <ExplorerResidualChart
              rows={state.rows}
              xLabel={state.xLabel || 'x'}
              activeModels={state.activeModels}
              primaryModelId={state.primaryModel}
              compareModelId={state.compareModel}
              modelParams={state.modelParams}
              queryInfo={queryInfo}
              holdoutSplit={holdoutSplit}
              xLayout={sharedXLayout}
            />
          </section>

          {/* 3.5 确定性 ±20% 参数敏感性扫描小图 */}
          <ExplorerSensitivityChart
            rows={state.rows}
            activeModels={state.activeModels}
            modelParams={state.modelParams}
            selectedModelId={sweepModelId}
            selectedParamKey={sweepParamKey}
            onSelectModel={setSweepModelId}
            onSelectParam={setSweepParamKey}
          />

          {/* 4. 建模点 vs 留作检验点：客观误差汇总对照表 */}
          <section className="sde-card" aria-labelledby="sde-summary-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-summary-heading">建模点与留作检验点偏差对照</h3>
                <p className="sde-card-meta">
                  仅列示客观 R²、平均绝对偏差（MAE）与均方根误差（RMSE），不自动替你选择模型；请结合问题机制、参数含义与检验点表现自行判断。
                </p>
              </div>
            </div>
            {state.activeModels.length === 0 ? (
              <p className="sde-empty-hint">启用至少一个模型后显示偏差对照表。</p>
            ) : (
              <div className="sde-summary-scroll"><table className="sde-table sde-summary-table">
                <thead>
                  <tr>
                    <th>模型</th>
                    <th>参数 k</th>
                    <th>调参区 R²</th>
                    <th>调参区 MAE</th>
                    <th>调参区 RMSE</th>
                    <th>检验点 MAE</th>
                    <th>检验点 RMSE</th>
                  </tr>
                </thead>
                <tbody>
                  {state.activeModels.map((id) => {
                    const fam = MODEL_FAMILY_MAP[id]
                    const s = evaluation.summary[id]
                    if (!fam || !s) return null
                    const roleClass =
                      id === state.primaryModel ? 'sde-role-primary' : id === state.compareModel ? 'sde-role-compare' : ''
                    return (
                      <tr key={id}>
                        <td>
                          <span className={`sde-model-tag ${fam.strokeClass} ${roleClass}`.trim()}>{fam.name}</span>
                        </td>
                        <td>{s.paramCount}</td>
                        <td>{formatNumber(s.calibrationR2, 3)}</td>
                        <td><strong>{formatNumber(s.calibrationMad, 3)}</strong></td>
                        <td>{formatNumber(s.calibrationRmse, 3)}</td>
                        <td><strong>{formatNumber(s.holdoutMad, 3)}</strong></td>
                        <td>{formatNumber(s.holdoutRmse, 3)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table></div>
            )}
          </section>

          {/* 5. 逐点客观读数表（预测值 & 预测减观测） */}
          <section className="sde-card" aria-labelledby="sde-readout-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-readout-heading">逐点读数：观测值、预测值与「预测减观测」</h3>
                <p className="sde-card-meta">
                  正号表示模型预测高于观测值，负号表示模型预测低于观测值；带橙色标记者为留作检验点。
                </p>
              </div>
            </div>
            <div className="sde-readout-scroll">
              <table className="sde-table sde-readout-table">
                <thead>
                  <tr>
                    <th>{state.xLabel || 'x'}</th>
                    <th>{state.yLabel || 'y'}（观测）</th>
                    <th>用途</th>
                    {state.activeModels.map((id) => {
                      const fam = MODEL_FAMILY_MAP[id]
                      if (!fam) return null
                      return (
                        <React.Fragment key={id}>
                          <th>{fam.name}预测</th>
                          <th>预测减观测</th>
                        </React.Fragment>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {evaluation.points.map((pt) => (
                    <tr key={pt.id} className={pt.holdout ? 'is-holdout' : ''}>
                      <td>{formatNumber(pt.x, 3)}</td>
                      <td><strong>{formatNumber(pt.y, 3)}</strong></td>
                      <td>
                        <span className={`sde-role-pill ${pt.holdout ? 'is-holdout' : ''}`}>
                          {pt.holdout ? '留作检验' : '建模点'}
                        </span>
                      </td>
                      {state.activeModels.map((id) => (
                        <React.Fragment key={id}>
                          <td>{formatNumber(pt.predictions[id], 3)}</td>
                          <td className="sde-residual">{formatSigned(pt.residuals[id], 3)}</td>
                        </React.Fragment>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 6. 学生观察笔记与 Markdown 导出 */}
          <section className="sde-card" aria-labelledby="sde-note-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-note-heading">我的观察与判断记录</h3>
                <p className="sde-card-meta">
                  把你的结论、取舍理由和外推边界写下来，一键复制或下载为 Markdown 实验笔记。
                </p>
              </div>
            </div>
            <textarea
              className="sde-note-input"
              rows={3}
              value={state.studentNote}
              onChange={(e) => setState((prev) => ({ ...prev, studentNote: e.target.value }))}
              placeholder="例如：在调参区内，二次函数和一次线性误差接近；但拖出 2 个末端留作外推检验点后，可以观察到两者在区间外的走势明显分叉……"
              aria-label="我的观察与判断记录"
            />
            <div className="sde-export-row">
              <button type="button" className="btn btn-primary" onClick={handleCopyMarkdown}>
                复制 Markdown 实验记录
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleDownloadMarkdown}>
                下载 .md 文件
              </button>
              {exportStatus && <span className="sde-export-status" role="status">{exportStatus}</span>}
            </div>
          </section>
        </div>
      </div>
    </section>
  )
}
