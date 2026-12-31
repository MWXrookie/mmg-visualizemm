import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  MAX_CLASS_FILES,
  MAX_COMPARE_SELECTION,
  MIN_CLASS_FILES,
  MIN_COMPARE_SELECTION,
  buildClassMatrix,
  buildCompareBundle,
  buildSampleClass,
  fitColumnLabel,
  formatClassCsv,
  formatClassMarkdown,
  holdoutColumnLabel,
  parseClassFiles,
  saveCompareHandoff,
  validateCompareSelection,
} from './classMatrix.js'

function downloadText(filename, text, type) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function readFileText(file) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, size: file.size, text: String(reader.result || '') })
    reader.onerror = () => resolve({ name: file.name, size: file.size, text: '' })
    reader.readAsText(file, 'utf-8')
  })
}

// 离线整班小组 JSON 客观汇总矩阵：拖入 2–12 份小组方案，并列呈现客观读数，可送往多组同屏对比台。
export default function ClassMatrixPanel({ caseId, caseTitle }) {
  const [batch, setBatch] = useState(null) // parseClassFiles 结果
  const [source, setSource] = useState('')
  const [selected, setSelected] = useState([])
  const [notice, setNotice] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef(null)

  // 切换案例时清空上一案例的整班汇总，避免混淆
  useEffect(() => {
    setBatch(null)
    setSource('')
    setSelected([])
    setNotice('')
  }, [caseId])

  const rows = useMemo(() => (batch && batch.ok ? buildClassMatrix(caseId, batch.accepted) : []), [batch, caseId])
  const selectedRows = rows.filter((row) => selected.includes(row.id))
  const selectionCheck = validateCompareSelection(selectedRows.length)

  function applyFiles(files, label) {
    const result = parseClassFiles(files, caseId)
    setSelected([])
    if (!result.ok) {
      setBatch(null)
      setSource('')
      setNotice(result.error)
      return
    }
    setBatch(result)
    setSource(label)
    const parts = [`已载入 ${result.accepted.length} 个属于「${caseTitle}」的小组方案`]
    if (result.otherCase.length) parts.push(`${result.otherCase.length} 个方案属于其他案例，未计入矩阵`)
    if (result.rejected.length) parts.push(`${result.rejected.length} 个文件未通过校验`)
    setNotice(parts.join('；') + '。')
  }

  async function handleFileList(fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const loaded = await Promise.all(files.map(readFileText))
    applyFiles(loaded, '本地文件')
  }

  function loadSampleClass() {
    applyFiles(buildSampleClass(caseId), '示例整班')
  }

  function clearBatch() {
    setBatch(null)
    setSource('')
    setSelected([])
    setNotice('已清空整班汇总。')
  }

  function toggleRow(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function exportCsv() {
    downloadText(`MMG整班汇总-${caseId}.csv`, formatClassCsv(caseId, rows), 'text/csv;charset=utf-8')
    setNotice('已导出整班汇总 CSV。')
  }

  async function copyMarkdown() {
    const md = formatClassMarkdown(caseId, rows, {
      otherCaseCount: batch ? batch.otherCase.length : 0,
      rejectedCount: batch ? batch.rejected.length : 0,
    })
    try {
      await navigator.clipboard.writeText(md)
      setNotice('已复制整班讲评 Markdown。')
    } catch {
      downloadText(`MMG整班讲评-${caseId}.md`, md, 'text/markdown;charset=utf-8')
      setNotice('当前环境不支持自动复制，已改为下载整班讲评 Markdown。')
    }
  }

  function downloadMarkdown() {
    const md = formatClassMarkdown(caseId, rows, {
      otherCaseCount: batch ? batch.otherCase.length : 0,
      rejectedCount: batch ? batch.rejected.length : 0,
    })
    downloadText(`MMG整班讲评-${caseId}.md`, md, 'text/markdown;charset=utf-8')
    setNotice('已下载整班讲评 Markdown。')
  }

  function exportSelectedBundle() {
    if (!selectionCheck.ok) {
      setNotice(selectionCheck.error)
      return
    }
    const bundle = buildCompareBundle(caseId, selectedRows.map((row) => row.group))
    downloadText(`MMG所选小组对比包-${caseId}.json`, JSON.stringify(bundle, null, 2), 'application/json;charset=utf-8')
    setNotice(`已导出所选 ${selectedRows.length} 个小组的对比包 JSON。`)
  }

  async function sendToCompare() {
    if (!selectionCheck.ok) {
      setNotice(selectionCheck.error)
      return
    }
    const groups = selectedRows.map((row) => row.group)
    const saved = saveCompareHandoff(caseId, groups)
    const bundle = buildCompareBundle(caseId, groups)
    let copied = false
    try {
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2))
      copied = true
    } catch {
      copied = false
    }
    window.open(window.location.pathname + window.location.search + '#/secondary/compare/' + caseId, '_blank', 'noopener')
    setNotice(
      `已将所选 ${groups.length} 个小组${saved ? '写入本机交接记录' : ''}${copied ? (saved ? '，并' : '') + '复制对比包 JSON 到剪贴板' : ''}` +
        '，并在新标签页打开多组同屏对比台。对比台按单个方案对象导入：可在对比台「导入小组 JSON」中逐个粘贴对比包 groups 里的方案（必要时先移除示例小组）。',
    )
  }

  const hasRows = rows.length > 0

  return (
    <section className="stg-panel stg-no-print stg-matrix" aria-labelledby="stg-matrix-title">
      <div className="stg-panel-head">
        <h3 id="stg-matrix-title">整班小组方案客观汇总矩阵</h3>
        <span className="stg-panel-sub">离线批量读取 {MIN_CLASS_FILES}–{MAX_CLASS_FILES} 份学生小组 JSON · 只并列客观读数，不评分、不排序</span>
      </div>

      <div
        className={'stg-dropzone' + (dragOver ? ' is-over' : '')}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFileList(e.dataTransfer && e.dataTransfer.files)
        }}
      >
        <div className="stg-dropzone-text">
          <strong>把 {MIN_CLASS_FILES}–{MAX_CLASS_FILES} 份小组 .json 拖到这里</strong>
          <span>文件来自学生案例工作台「导出小组 JSON」（格式标识 mmg_secondary_group_v1），也支持包含多个方案的对比包；只在本机读取，不上传。</span>
        </div>
        <div className="stg-dropzone-actions">
          <button type="button" className="btn btn-ghost" onClick={() => inputRef.current && inputRef.current.click()}>选择小组 JSON 文件</button>
          <button type="button" className="btn btn-primary" data-matrix-action="sample" onClick={loadSampleClass}>加载示例整班（5 组）</button>
          {batch && <button type="button" className="btn btn-ghost" onClick={clearBatch}>清空</button>}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          multiple
          hidden
          data-testid="stg-matrix-file"
          aria-label="选择小组 JSON 文件"
          onChange={(e) => {
            handleFileList(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {notice && <p className="stg-matrix-notice" role="status" data-testid="stg-matrix-notice">{notice}</p>}

      {batch && batch.ok && (batch.rejected.length > 0 || batch.otherCase.length > 0) && (
        <div className="stg-matrix-issues">
          {batch.otherCase.length > 0 && (
            <div>
              <strong>属于其他案例的方案（未计入当前矩阵）</strong>
              <ul>
                {batch.otherCase.map((g) => <li key={g.id}>{g.sourceFile}：「{g.groupName}」属于「{g.caseTitle}」</li>)}
              </ul>
            </div>
          )}
          {batch.rejected.length > 0 && (
            <div>
              <strong>未通过校验的文件</strong>
              <ul>
                {batch.rejected.map((item, i) => <li key={i}>{item.fileName}：{item.reason}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {batch && batch.ok && !hasRows && (
        <p className="stg-panel-sub">当前没有属于「{caseTitle}」且通过校验的小组方案，请切换到对应案例或检查文件。</p>
      )}

      {hasRows && (
        <>
          <div className="stg-matrix-toolbar">
            <span className="stg-panel-sub">
              {source === '示例整班' ? '示例整班（课堂示例小组，非真实学生作品）' : '本地文件'} · 共 <b className="stg-num">{rows.length}</b> 组 · 已勾选 <b className="stg-num">{selectedRows.length}</b> 组（可选 {MIN_COMPARE_SELECTION}–{MAX_COMPARE_SELECTION} 组送入对比台）
            </span>
            <div className="stg-matrix-actions">
              <button type="button" className="btn btn-primary" data-matrix-action="send" onClick={sendToCompare} disabled={!selectionCheck.ok}>送入多组同屏对比台</button>
              <button type="button" className="btn btn-ghost" data-matrix-action="bundle" onClick={exportSelectedBundle} disabled={!selectionCheck.ok}>导出所选小组对比包 JSON</button>
              <button type="button" className="btn btn-ghost" data-matrix-action="csv" onClick={exportCsv}>导出整班汇总 CSV</button>
              <button type="button" className="btn btn-ghost" data-matrix-action="md" onClick={copyMarkdown}>导出整班讲评 Markdown</button>
              <button type="button" className="btn btn-ghost" data-matrix-action="md-download" onClick={downloadMarkdown}>下载 .md</button>
            </div>
          </div>

          <div className="stg-table-wrap">
            <table className="stg-table stg-matrix-table" data-testid="stg-matrix-table">
              <thead>
                <tr>
                  <th className="stg-matrix-check">选</th>
                  <th>小组名称</th>
                  <th>关键参数</th>
                  <th>{fitColumnLabel(caseId)}</th>
                  <th>{holdoutColumnLabel(caseId)}</th>
                  <th>核心假设</th>
                  <th>小组结论</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const checked = selected.includes(row.id)
                  return (
                    <tr key={row.id} className={checked ? 'is-selected' : ''}>
                      <td className="stg-matrix-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(row.id)}
                          aria-label={'选择小组：' + row.groupName}
                        />
                      </td>
                      <td className="stg-matrix-name">
                        <strong>{row.index + 1}. {row.groupName}</strong>
                        {row.sourceFile && <span>{row.sourceFile}</span>}
                      </td>
                      <td>
                        <span className="stg-num">{row.paramText}</span>
                        {row.formulaText && <span className="stg-matrix-formula">{row.formulaText}</span>}
                      </td>
                      <td className="stg-num">{row.fitText}</td>
                      <td className="stg-num">{row.holdoutText}</td>
                      <td title={row.assumptions}>{row.assumptionSnippet}</td>
                      <td title={row.conclusion}>{row.conclusionSnippet}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="stg-matrix-footnote">
            说明：矩阵按导入顺序逐行列出各组参数、客观读数与文字记录，供教师组织并列讲评；「预测减观测」为正表示预测高于观测，为负表示预测低于观测。
          </p>
        </>
      )}
    </section>
  )
}
