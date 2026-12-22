import React, { useState } from 'react'
import { analyzeTable, inspectTable, moTables } from '../lib/moData.js'
import { chartStatistics } from '../lib/moStatistics.js'
import { applyEvidence, evidenceLink, restoreReceipt, evidenceTargets, normalizeEvidenceChart, prepareEvidence, undoEvidence } from '../lib/moEvidence.js'
import MoChart from './MoChart.jsx'

export function chartReference(chart) {
  // Non-security checksum for identifying old results. Confirmation compares the actual data.
  let hash = 2166136261
  for (const char of JSON.stringify(chart)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619)
  const { tableKey, groupIndex, valueIndex, source, group, value } = chart
  return { tableKey, groupIndex, valueIndex, source, group, value, version: (hash >>> 0).toString(16) }
}

export function fromTables(tables, ref) {
  const table = tables.find(t => t.key === ref.tableKey)
  const chart = analyzeTable(table, ref.groupIndex, ref.valueIndex)
  if (chartReference(chart).version !== ref.version) throw new Error('数据已变化，请重新绘图。')
  return chart
}

function currentWorkspace(ws) {
  if (!ws) return null
  const state = JSON.parse(localStorage.getItem('mmg_modeling_panel_state_v1:' + ws.id) || '{}')
  return { ...ws, hiddenQuestions: state.hiddenQuestions }
}

export function MoColumns({ tables, columns, setColumns, draw, resume }) {
  const table = tables.find(t => t.key === columns.key)
  function column(label, prop) {
    return <label><span>{label}</span><select aria-label={label} value={columns[prop] ?? ''}
      onChange={e => setColumns({ ...columns, [prop]: Number(e.target.value) })}>
      <option disabled value="">选择列</option>
      {table.headers.map((h,i) => <option key={i} value={i}>{i+1} · {h}</option>)}
    </select></label>
  }
  if (!tables.length) return <div className="mo-tool-heading"><strong>表格绘图</strong><small>请先在读题工作台的「附件」中上传 CSV 或 Excel 表格。</small></div>
  return <>
    <div className="mo-tool-heading"><strong>表格绘图</strong><small>选择用于比较的分组和值，例如队伍与等待时间。</small></div>
    <label className="mo-field"><span>数据表</span><select aria-label="数据表" value={table?.key || ''} onChange={e => setColumns({ key: e.target.value })}>
      <option disabled value="">选择附件表格</option>
      {tables.map(t => <option key={t.key} value={t.key}>{t.label} · {t.rowCount} 行</option>)}
    </select></label>
    {table && <>
      <small>{table.reason || table.notice || '将读取本表已保留的全部行。'}</small>
      {!table.reason && <>
        <div className="mo-columns">{column('分组列', 'group')}{column('数值列', 'value')}</div>
        {columns.group != null && columns.group === columns.value && <small role="status">请选择不同的分组列与数值列。</small>}
        <button className="mo-main" disabled={columns.group == null || columns.value == null || columns.group === columns.value}
          onClick={draw}>{resume ? '按所选列继续' : '按所选列绘图'}</button>
      </>}
    </>}
  </>
}

export function withPreview(message, ws, chart) {
  if (!message.target || !evidenceTargets(currentWorkspace(ws)).some(t => t.id === message.target)) return message
  return { ...message, preview: prepareEvidence(currentWorkspace(ws), message.target, chart) }
}

export function MoResult({ message, ws, tables, patchWsAt, saveStatus, locate, change, quotePoint }) {
  const { chartRef, link, undone, preview, metrics, numbersOnly } = message
  const receipt = link && restoreReceipt(ws, link)
  const setPreview = preview => change({ preview })
  const [point, setPoint] = useState(null)
  const include = message.includeMetrics !== false
  const [error, setError] = useState('')
  const target = message.target || ''
  let chart, targets = [], warning
  try {
    chart = fromTables(tables, chartRef)
    targets = evidenceTargets(currentWorkspace(ws))
  } catch (err) { warning = err.message }
  const selected = targets.find(t => t.id === target)
  const extra = chart && /方差|标准差|中位数|极差|总和|计数/.test(metrics || '') ? chartStatistics(chart, metrics) : ''
  function inspectPoint(name, value) {
    const { rowNumbers } = inspectTable(tables.find(t => t.key === chartRef.tableKey), chart.groupIndex, chart.valueIndex)
    const rows = chart.points.flatMap((p, i) => p.x === name && p.y === value ? [rowNumbers[i]] : [])
    setPoint({ source: chart.source + ' · 已保留数据（不含表头）', text:
      chart.group + '「' + name + '」 · ' + chart.value + ' = ' + value + ' · 第 ' + rows.join('、') + ' 行' })
  }
  function action(fn) {
    setError('')
    try { fn() } catch (err) { setError(err.message); setPreview(null) }
  }
  function confirmWrite() {
    let next
    patchWsAt(preview.wsId, current => {
      const live = fromTables(moTables(current.attachments), chartRef)
      if (JSON.stringify(normalizeEvidenceChart(live)) !== JSON.stringify(preview.chart)) throw new Error('表格已变化，请重新预览。')
      const plan = include && extra ? { ...preview, chart: { ...preview.chart,
        summary: live.summary + '\n' + chartStatistics(live, metrics) } } : preview
      next = applyEvidence(currentWorkspace(current), plan)
      return next.patch
    })
    if (!next) throw new Error('工作区已切换。')
    change({ link: evidenceLink(next.receipt), undone: false, preview:null })
  }
  function undo() {
    const draft = JSON.parse(sessionStorage.getItem('mmg_modeling_draft_v1:' + receipt.wsId) || 'null')
    if (draft?.id === receipt.nodeId) throw new Error('图表卡片正在编辑，请先处理草稿。')
    patchWsAt(receipt.wsId, current => undoEvidence(current, receipt))
    change({ link: null, undone: true })
  }
  return <div className="mo-result">
    <div className="mo-source"><strong>{chartRef.source}</strong><small title={'数据版本 ' + chartRef.version}>{chartRef.group} / {chartRef.value}</small></div>
    {warning && <p role="status">来源不可用或数据已变化。{warning}</p>}
    {chart && <>
      {!numbersOnly && <>
        <MoChart chart={chart} onPoint={inspectPoint}/>
        {point ? <div className="mo-point"><strong>所选观测</strong><div>{point.text}（不含表头）</div>
          <button onClick={() => quotePoint(point)}>引用这个点</button></div> : <small>点选观测可核对来源行。</small>}
      </>}
      <div className="mo-text">{chart.summary}</div>
      {extra && <div className="mo-text mo-calculation">{extra}</div>}
    </>}
    {receipt ? <>
      <p className="mo-receipt" role="status"><strong>已加入思路树</strong><span>{saveStatus === 'saved' ? '已保存' : saveStatus === 'error' ? '保存失败，请检查工作区' : '请留意工作区保存状态'}</span></p>
      <div className="mo-row"><button onClick={() => locate(receipt)}>定位图表</button>
        <button onClick={() => action(undo)}>撤销本次写入</button></div>
    </> : link ? <p role="status">原图表卡或题干已更改，已停用自动撤销。</p> : numbersOnly ? chart && <button onClick={() => change({ numbersOnly:false })}>用这些数据画图</button> : <>{undone && <p role="status">已撤销本次写入。</p>}
      {chart && (targets.length ? <>
        <label className="mo-field"><span>添加到思路树</span><select aria-label="写入小问" value={selected?.id || ''} onChange={e => change({ preview:null, target:e.target.value })}>
          <option value="">选择写入的小问</option>
          {targets.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select></label>
        {preview ? <div className="mo-write-preview">
          <strong>新增证据卡预览</strong>
          <p>「{selected?.label || '已变更的小问'}」将新增证据卡「{preview.title}」，内容包括图表、来源及基础统计。现有卡片保留，你可以自行补充结论。</p>
          {extra && <label><input type="checkbox" checked={include} onChange={e=>change({ includeMetrics:e.target.checked })}/> 同时保留本次计算的{metrics}</label>}
          <div className="mo-row mo-confirm"><button className="mo-main" onClick={() => action(confirmWrite)}>确认写入</button>
            <button onClick={() => setPreview(null)}>放弃预览</button></div>
        </div> : <button disabled={!selected} onClick={() => action(() => setPreview(prepareEvidence(currentWorkspace(ws), target, chart)))}>预览写入</button>}
      </> : <small>在思路树中建立小问后，就能把这张图加入对应小问。</small>)}
    </>}
    {error && <p role="alert">{error}</p>}
  </div>
}
