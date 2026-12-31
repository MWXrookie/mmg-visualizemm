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
  buildExplorerMarkdown,
  computeModelEvaluation,
  createInitialExplorerState,
  deriveParameterRanges,
  findDataset,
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
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteFeedback, setPasteFeedback] = useState(null)
  const [uploadFeedback, setUploadFeedback] = useState(null)
  const [rowError, setRowError] = useState('')
  const [newX, setNewX] = useState('')
  const [newY, setNewY] = useState('')
  const [exportStatus, setExportStatus] = useState('')
  const [chartExportStatus, setChartExportStatus] = useState('')
  const [sweepModelId, setSweepModelId] = useState(() => {
    const initial = loadExplorerState()
    return initial.activeModels[0] || 'linear'
  })
  const [sweepParamKey, setSweepParamKey] = useState(() => {
    const initial = loadExplorerState()
    const firstModel = initial.activeModels[0] || 'linear'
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

  const sharedXLayout = useMemo(
    () => computeSharedXLayout(state.rows, queryInfo),
    [state.rows, queryInfo]
  )

  const paramRanges = useMemo(() => deriveParameterRanges(state.rows), [state.rows])

  function selectDataset(datasetId) {
    const next = createInitialExplorerState(datasetId)
    setState(next)
    const firstModel = next.activeModels[0] || 'linear'
    setSweepModelId(firstModel)
    setSweepParamKey(MODEL_FAMILY_MAP[firstModel]?.params[0]?.key || 'a')
    setPasteOpen(false)
    setPasteFeedback(null)
    setUploadFeedback(null)
    setRowError('')
    setExportStatus('')
    setChartExportStatus('')
  }

  function resetCurrentDataset() {
    if (state.isBuiltIn) {
      selectDataset(state.datasetId)
    } else {
      setState((prev) => ({
        ...prev,
        modelParams: initialParamsForRows(prev.rows),
      }))
    }
  }

  function toggleModel(modelId) {
    setState((prev) => {
      const exists = prev.activeModels.includes(modelId)
      const nextModels = exists
        ? prev.activeModels.filter((id) => id !== modelId)
        : [...prev.activeModels, modelId]
      return { ...prev, activeModels: nextModels }
    })
  }

  function updateParam(modelId, paramKey, rawValue) {
    const num = Number(rawValue)
    if (!Number.isFinite(num)) return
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
    setState((prev) => ({
      ...prev,
      modelParams: prev.isBuiltIn
        ? structuredClone(findDataset(prev.datasetId).defaultParams)
        : initialParamsForRows(prev.rows),
    }))
  }

  function updateRowCell(rowId, field, rawValue) {
    const num = Number(rawValue)
    if (!Number.isFinite(num)) {
      setRowError('表格单元格只能输入有限数值，已保留原值。')
      return
    }
    setRowError('')
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: num } : r)),
    }))
  }

  function toggleHoldout(rowId) {
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, holdout: !r.holdout } : r)),
    }))
  }

  function deleteRow(rowId) {
    if (state.rows.length <= 2) {
      setRowError('至少保留 2 行数据以便在坐标图中对照模型。')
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
      setRowError(`最多支持 ${MAX_ROWS} 行数据。`)
      return
    }
    const x = Number(newX)
    const y = Number(newY)
    if (!Number.isFinite(x) || !Number.isFinite(y) || newX.trim() === '' || newY.trim() === '') {
      setRowError('新增行需要输入有效的横坐标 x 与纵坐标 y 数值。')
      return
    }
    setRowError('')
    setState((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x, y, holdout: false },
      ],
    }))
    setNewX('')
    setNewY('')
  }

  function openPasteDrawer() {
    setPasteText(rowsToCsv(state.rows, state.xLabel, state.yLabel))
    setPasteFeedback(null)
    setPasteOpen((open) => !open)
  }

  function applyImportedRows(parsed, titleLabel = '自定义小数据') {
    const nextXLabel = parsed.xLabel || state.xLabel || 'x'
    const nextYLabel = parsed.yLabel || state.yLabel || 'y'
    const xs = parsed.rows.map((r) => r.x)
    const nextQueryX = Math.round((Math.max(...xs) + Math.max((Math.max(...xs) - Math.min(...xs)) * 0.15, 1)) * 100) / 100

    setState((prev) => ({
      ...prev,
      datasetId: 'custom',
      datasetTitle: titleLabel,
      isBuiltIn: false,
      xLabel: nextXLabel,
      yLabel: nextYLabel,
      rows: parsed.rows,
      modelParams: initialParamsForRows(parsed.rows),
      queryX: nextQueryX,
    }))
    setRowError('')
  }

  function applyPastedData() {
    const parsed = parseDelimitedData(pasteText, { maxRows: MAX_ROWS })
    if (parsed.rows.length < 2 || parsed.errors.length > 0) {
      setPasteFeedback({
        ok: false,
        errors: parsed.errors.length ? parsed.errors : ['请至少提供 2 行有效数据。'],
        warnings: parsed.warnings,
      })
      return
    }
    applyImportedRows(parsed, '自定义小数据')
    setUploadFeedback(null)
    setPasteFeedback({
      ok: true,
      message: `已导入 ${parsed.rows.length} 行数据。`,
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
    setExportStatus('已开始下载 Markdown 实验记录（.md）。')
  }

  const currentBuiltIn = state.isBuiltIn ? findDataset(state.datasetId) : null

  return (
    <section className="sde-page" aria-labelledby="sde-title">
      <header className="sde-header">
        <div>
          <p className="sde-eyebrow">中学小数据工坊 · 离线可用</p>
          <h2 id="sde-title">小数据探索与模型对照工坊</h2>
          <p className="sde-subtitle">
            导入或编辑生活小数据，把部分观测点标记为「留作检验」，手动调节最多 4 类模型参数，同屏观察散点曲线、有符号残差茎叶图与 ±20% 参数敏感性扫描。系统只提供客观读数，取舍与理由由你决定。
          </p>
        </div>
        <div className="sde-header-actions">
          <a className="btn btn-ghost" href="#/secondary">← 返回知识卡目录</a>
          <a className="btn btn-ghost" href="#/secondary/cases">课堂案例工作台</a>
        </div>
      </header>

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

      {/* 主双栏布局：左列数据与模型滑块，右列交互图、残差茎叶图、敏感性扫描与客观读数 */}
      <div className="sde-workspace">
        <div className="sde-col-left">
          {/* 1. 数据表编辑器 */}
          <section className="sde-card" aria-labelledby="sde-data-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-data-heading">数据表与「留作检验」标记</h3>
                <p className="sde-card-meta">
                  共 <strong>{state.rows.length}</strong> / {MAX_ROWS} 行 · 建模 {evaluation.calibrationTotal} 行 · 留作检验 {evaluation.holdoutTotal} 行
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
                <p className="sde-card-meta">可同时勾选最多 4 类模型，手动拖动滑块或输入数值观察曲线与残差变化。</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={resetParamsToData}>
                重置参数
              </button>
            </div>

            <div className="sde-model-toggles" role="group" aria-label="模型开关">
              {MODEL_FAMILIES.map((fam) => {
                const active = state.activeModels.includes(fam.id)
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
                  return (
                    <div key={modelId} className={`sde-param-card ${fam.strokeClass}`}>
                      <div className="sde-param-card-head">
                        <strong>{fam.name}</strong>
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
          {/* 3. 交互式散点与多模型对照图 + 同步残差茎叶图 */}
          <section className="sde-card" aria-labelledby="sde-chart-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-chart-heading">{state.datasetTitle} · 散点与多模型对照图</h3>
                <p className="sde-card-meta">
                  实心圆为建模观测点，空心方框为「留作检验」点；查询横坐标超出观测范围时会标出外推阴影区。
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

            <ExplorerChart
              rows={state.rows}
              xLabel={state.xLabel || 'x'}
              yLabel={state.yLabel || 'y'}
              activeModels={state.activeModels}
              modelParams={state.modelParams}
              queryInfo={queryInfo}
              xLayout={sharedXLayout}
              svgRef={chartSvgRef}
            />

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
                  return (
                    <span key={id} className={`sde-q-pred ${fam.strokeClass}`}>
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
              modelParams={state.modelParams}
              queryInfo={queryInfo}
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

          {/* 4. 建模点 vs 留作检验点：客观平均绝对偏差对照 */}
          <section className="sde-card" aria-labelledby="sde-summary-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-summary-heading">建模点与留作检验点偏差对照</h3>
                <p className="sde-card-meta">
                  仅列示客观平均绝对偏差，不自动替你选择模型；请结合问题机制、参数含义与检验点表现自行判断。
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
                    <th>建模点数量</th>
                    <th>建模点平均绝对偏差</th>
                    <th>留作检验点数量</th>
                    <th>留作检验点平均绝对偏差</th>
                  </tr>
                </thead>
                <tbody>
                  {state.activeModels.map((id) => {
                    const fam = MODEL_FAMILY_MAP[id]
                    const s = evaluation.summary[id]
                    if (!fam || !s) return null
                    return (
                      <tr key={id}>
                        <td>
                          <span className={`sde-model-tag ${fam.strokeClass}`}>{fam.name}</span>
                        </td>
                        <td>{s.calibrationCount}</td>
                        <td><strong>{formatNumber(s.calibrationMad, 3)}</strong></td>
                        <td>{s.holdoutCount}</td>
                        <td><strong>{formatNumber(s.holdoutMad, 3)}</strong></td>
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
                <p className="sde-card-meta">正值表示模型预测高于观测，负值表示模型预测低于观测。</p>
              </div>
            </div>
            <div className="sde-table-scroll sde-readout-scroll">
              <table className="sde-table">
                <thead>
                  <tr>
                    <th>{state.xLabel || 'x'}</th>
                    <th>观测 {state.yLabel || 'y'}</th>
                    <th>分组</th>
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
                      <td>{formatNumber(pt.y, 3)}</td>
                      <td>
                        <span className={`sde-role-pill ${pt.holdout ? 'is-holdout' : ''}`}>
                          {pt.holdout ? '留作检验' : '建模'}
                        </span>
                      </td>
                      {state.activeModels.map((id) => (
                        <React.Fragment key={id}>
                          <td>{formatNumber(pt.predictions[id], 2)}</td>
                          <td className="sde-residual">{formatSigned(pt.residuals[id], 2)}</td>
                        </React.Fragment>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 6. 学生观察记录与 Markdown 导出 */}
          <section className="sde-card" aria-labelledby="sde-note-heading">
            <div className="sde-card-head">
              <div>
                <h3 id="sde-note-heading">我的观察与判断记录</h3>
                <p className="sde-card-meta">写下你对不同模型在建模点、留作检验点与外推区间表现的看法，并一键导出实验记录。</p>
              </div>
            </div>
            <textarea
              className="sde-note-input"
              rows={4}
              value={state.studentNote}
              onChange={(e) => setState((prev) => ({ ...prev, studentNote: e.target.value }))}
              placeholder="例如：观察到在 5 kg 附近斜率发生明显变化，分段折线在留作检验点上的「预测减观测」更接近 0；如果外推到 12 kg，需要核对快递公司是否还有更高档续重规则……"
              aria-label="我的观察与判断记录"
            />
            <div className="sde-export-bar">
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
