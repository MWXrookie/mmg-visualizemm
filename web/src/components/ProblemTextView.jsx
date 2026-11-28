import { useEffect, useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import { IconFile } from './Icons.jsx'
import { sanitize, renderMath } from './MD.jsx'
import { analyzeProblemText } from '../lib/problemText.js'

function renderBlock(text) {
  return renderMath(sanitize(marked.parse(String(text || ''))))
}

function normalizeAnnotations(annotations) {
  return (Array.isArray(annotations) ? annotations : [])
    .filter((a) => a && typeof a.text === 'string' && a.text.trim().length >= 2)
    .sort((a, b) => b.text.trim().length - a.text.trim().length)
}

function markClassName(ann) {
  if (ann.kind === 'ask') return 'pt-mark pt-mark-ask'
  return `pt-mark pt-mark-role pt-mark-role-${ann.roleClass || 'bg'}`
}

function renderAnnotatedText(rawText, annotations, onAnnotationClick, tracker) {
  const source = String(rawText || '')
  if (!source || !annotations.length) return source
  const segments = []
  let cursor = 0
  while (cursor < source.length) {
    let best = null
    for (const ann of annotations) {
      if (tracker.done.has(ann.id)) continue
      const needle = ann.text.trim()
      const targetOcc = Number.isInteger(ann.occurrence) ? ann.occurrence : 0
      let seen = tracker.seen.get(ann.id) || 0
      let searchFrom = cursor
      let foundIdx = -1
      while (searchFrom < source.length) {
        const idx = source.indexOf(needle, searchFrom)
        if (idx === -1) break
        if (seen === targetOcc) {
          foundIdx = idx
          break
        }
        seen += 1
        searchFrom = idx + needle.length
      }
      if (foundIdx === -1) continue
      if (!best || foundIdx < best.idx || (foundIdx === best.idx && needle.length > best.len)) {
        best = { idx: foundIdx, len: needle.length, ann }
      }
    }
    if (!best) {
      for (const ann of annotations) {
        if (tracker.done.has(ann.id)) continue
        const needle = ann.text.trim()
        let seen = tracker.seen.get(ann.id) || 0
        let pos = cursor
        while ((pos = source.indexOf(needle, pos)) !== -1) {
          seen += 1
          pos += needle.length
        }
        tracker.seen.set(ann.id, seen)
      }
      segments.push(source.slice(cursor))
      break
    }
    const skippedSlice = source.slice(cursor, best.idx)
    for (const ann of annotations) {
      if (tracker.done.has(ann.id) || ann.id === best.ann.id) continue
      const needle = ann.text.trim()
      let seen = tracker.seen.get(ann.id) || 0
      let pos = 0
      while ((pos = skippedSlice.indexOf(needle, pos)) !== -1) {
        seen += 1
        pos += needle.length
      }
      tracker.seen.set(ann.id, seen)
    }
    if (best.idx > cursor) segments.push(skippedSlice)
    const matched = source.slice(best.idx, best.idx + best.len)
    const { ann } = best
    tracker.done.add(ann.id)
    segments.push(
      <mark
        key={`${ann.id}-${best.idx}`}
        className={markClassName(ann)}
        data-ann-id={ann.id}
        data-ann-kind={ann.kind}
        role="button"
        tabIndex={0}
        title={ann.kind === 'ask' ? '点击展开小墨悬浮提问栈' : '点击定位到右侧 AI 解读卡片'}
        onClick={(e) => {
          e.stopPropagation()
          onAnnotationClick?.(ann, e.currentTarget)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onAnnotationClick?.(ann, e.currentTarget)
          }
        }}
      >
        {matched}
        {ann.badge && <sup className="pt-cite-badge">{ann.badge}</sup>}
      </mark>,
    )
    cursor = best.idx + best.len
  }
  return segments
}

function applyDomAnnotations(container, annotations) {
  if (!container || !annotations.length) return
  const tracker = { seen: new Map(), done: new Set() }
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT
      const parent = node.parentElement
      if (!parent || parent.closest('.katex, code, pre, mark.pt-mark, script, style')) {
        return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_ACCEPT
    },
  })
  const textNodes = []
  let current
  while ((current = walker.nextNode())) textNodes.push(current)
  for (const node of textNodes) {
    const source = node.nodeValue || ''
    let cursor = 0
    let matchedAny = false
    const frag = document.createDocumentFragment()
    while (cursor < source.length) {
      let best = null
      for (const ann of annotations) {
        if (tracker.done.has(ann.id)) continue
        const needle = ann.text.trim()
        const targetOcc = Number.isInteger(ann.occurrence) ? ann.occurrence : 0
        let seen = tracker.seen.get(ann.id) || 0
        let searchFrom = cursor
        let foundIdx = -1
        while (searchFrom < source.length) {
          const idx = source.indexOf(needle, searchFrom)
          if (idx === -1) break
          if (seen === targetOcc) {
            foundIdx = idx
            break
          }
          seen += 1
          searchFrom = idx + needle.length
        }
        if (foundIdx === -1) continue
        if (!best || foundIdx < best.idx || (foundIdx === best.idx && needle.length > best.len)) {
          best = { idx: foundIdx, len: needle.length, ann }
        }
      }
      if (!best) {
        for (const ann of annotations) {
          if (tracker.done.has(ann.id)) continue
          const needle = ann.text.trim()
          let seen = tracker.seen.get(ann.id) || 0
          let pos = cursor
          while ((pos = source.indexOf(needle, pos)) !== -1) {
            seen += 1
            pos += needle.length
          }
          tracker.seen.set(ann.id, seen)
        }
        if (matchedAny) frag.appendChild(document.createTextNode(source.slice(cursor)))
        break
      }
      matchedAny = true
      const skippedSlice = source.slice(cursor, best.idx)
      for (const ann of annotations) {
        if (tracker.done.has(ann.id) || ann.id === best.ann.id) continue
        const needle = ann.text.trim()
        let seen = tracker.seen.get(ann.id) || 0
        let pos = 0
        while ((pos = skippedSlice.indexOf(needle, pos)) !== -1) {
          seen += 1
          pos += needle.length
        }
        tracker.seen.set(ann.id, seen)
      }
      if (best.idx > cursor) frag.appendChild(document.createTextNode(skippedSlice))
      tracker.done.add(best.ann.id)
      const mark = document.createElement('mark')
      mark.className = markClassName(best.ann)
      mark.dataset.annId = best.ann.id
      mark.dataset.annKind = best.ann.kind
      mark.tabIndex = 0
      mark.setAttribute('role', 'button')
      mark.title = best.ann.kind === 'ask' ? '点击展开小墨悬浮提问栈' : '点击定位到右侧 AI 解读卡片'
      mark.appendChild(document.createTextNode(source.slice(best.idx, best.idx + best.len)))
      if (best.ann.badge) {
        const sup = document.createElement('sup')
        sup.className = 'pt-cite-badge'
        sup.textContent = best.ann.badge
        mark.appendChild(sup)
      }
      frag.appendChild(mark)
      cursor = best.idx + best.len
    }
    if (matchedAny && node.parentNode) node.parentNode.replaceChild(frag, node)
  }
}

function renderPdfItem(item, index, annotations, onAnnotationClick, tracker) {
  if (item.type === 'table') {
    const columns = Math.max(...item.rows.map((row) => row.length))
    return <div key={`table-${index}`} className="document-table-scroll" tabIndex={0} role="region" aria-label="PDF列对齐内容，可横向滚动">
      <table className="pdf-extracted-table"><caption>按提取位置保留的行列 · 请对照原文件核实复杂表格</caption><tbody>
        {item.rows.map((row, ri) => <tr key={ri}>{Array.from({ length: columns }, (_, ci) => <td key={ci}>{row[ci] || ''}</td>)}</tr>)}
      </tbody></table>
    </div>
  }
  if (item.type === 'section') {
    const Heading = item.level === 2 ? 'h2' : 'h3'
    return <Heading key={`section-${index}`} className="pdf-document-heading">{renderAnnotatedText(item.text, annotations, onAnnotationClick, tracker)}</Heading>
  }
  if (item.type === 'body') {
    return <p key={`body-${index}`} className={`pdf-document-paragraph${item.indent ? ' is-indented' : ''}`}>{renderAnnotatedText(item.text, annotations, onAnnotationClick, tracker)}</p>
  }
  return null
}

function PdfSectionCard({ page, annotations, onAnnotationClick, tracker }) {
  const content = Array.isArray(page.items) ? page.items : []
  return (
    <section className="pdf-page-card">
      <div className="pdf-page-head">
        <span>第 {page.pageNo ?? page.no} 页</span>
      </div>
      <div className="pdf-page-body">
        {content.length > 0 ? (
          <div className="pdf-page-content">
            {content.map((item, index) => renderPdfItem(item, index, annotations, onAnnotationClick, tracker))}
          </div>
        ) : (
          <div className="pdf-empty">未提取到可读文本</div>
        )}
        <details className="pdf-extracted-source"><summary>查看本页提取原文</summary><pre tabIndex={0}>{page.raw}</pre></details>
      </div>
    </section>
  )
}

function PdfOriginal({ document }) {
  const [url, setUrl] = useState('')
  const [page, setPage] = useState(1)
  const [preview, setPreview] = useState({ image: '', total: 1, busy: true, error: '' })
  const [zoomed, setZoomed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    setPreview((prev) => ({ ...prev, image: '', busy: true, error: '' }))
    fetch('/api/pdf-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ document, page }), signal: ctrl.signal })
      .then(async (res) => { const result = await res.json(); if (!res.ok || !result.ok) throw new Error(result.message || '原版预览失败'); return result })
      .then((result) => { if (!ctrl.signal.aborted) setPreview({ image: result.image, total: result.total, busy: false, error: '' }) })
      .catch((error) => { if (!ctrl.signal.aborted) setPreview((prev) => ({ ...prev, busy: false, error: error.message })) })
    return () => ctrl.abort()
  }, [document.data, page, attempt])
  useEffect(() => {
    let objectUrl = ''
    try {
      const bytes = Uint8Array.from(atob(document.data), (c) => c.charCodeAt(0))
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      setUrl(objectUrl)
    } catch { setUrl('') }
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [document.data])
  return <div className="pdf-original">
    <p className="hint">原版保留表格、图片和排版，不随正文编辑改变。AI与划词解读使用正文文本；扫描件暂不支持文字识别。</p>
    {url ? <>
      <div className="pdf-original-actions"><a href={url} target="_blank" rel="noopener noreferrer">在新标签页查看</a><a href={url} download={document.name || '题干.pdf'}>下载原PDF</a><span className="hint">预览未显示时，可打开或下载原文件。</span></div>
      <div className="pdf-original-actions" role="group" aria-label="原版页码与缩放">
        <button className="btn btn-sm btn-ghost" disabled={page <= 1 || preview.busy} onClick={() => setPage(page - 1)}>上一页</button>
        <span aria-live="polite">第 {page} / {preview.total} 页</span>
        <button className="btn btn-sm btn-ghost" disabled={page >= preview.total || preview.busy} onClick={() => setPage(page + 1)}>下一页</button>
        <button className="btn btn-sm btn-ghost" aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>{zoomed ? '适合宽度' : '放大查看'}</button>
      </div>
      <div className="pdf-original-page" tabIndex={0} role="region" aria-label="PDF原版页面，可滚动查看" aria-busy={preview.busy}>
        {preview.busy ? <p role="status">正在加载原版页面…</p> : preview.error ? <div><p role="alert">{preview.error}。可下载原PDF继续查看。</p><button className="btn btn-sm btn-ghost" onClick={() => setAttempt(attempt + 1)}>重试预览</button></div> : <img className={zoomed ? 'is-zoomed' : ''} src={preview.image} alt={`PDF原版第${page}页`} />}
      </div>
    </> : <p role="status">无法打开原文件，请重新上传PDF。</p>}
  </div>
}

export default function ProblemTextView({ text, sourceKind = 'text', pages = [], document = null, annotations = [], onAnnotationClick = null }) {
  const [original, setOriginal] = useState(false)
  const mdRef = useRef(null)
  useEffect(() => setOriginal(false), [document?.data])
  const isPdf = sourceKind === 'pdf'
  const showOriginal = !!document?.data && (original || !String(text || '').trim())
  const textLabel = document?.data && pages.length === 0 && String(text || '').trim() ? '已编辑文本' : '提取文本'
  const analysis = analyzeProblemText(text, sourceKind, pages)
  const normalizedAnns = useMemo(() => normalizeAnnotations(annotations), [annotations])
  const renderedHtml = useMemo(() => (isPdf ? '' : renderBlock(analysis.raw)), [isPdf, analysis.raw])

  useEffect(() => {
    if (isPdf || !mdRef.current) return
    mdRef.current.innerHTML = renderedHtml
    if (normalizedAnns.length) applyDomAnnotations(mdRef.current, normalizedAnns)
  }, [isPdf, renderedHtml, normalizedAnns])

  if (!isPdf) {
    return (
      <div className="problem-shell is-text">
        <div
          ref={mdRef}
          className="problem-text markdown-body"
          onClick={(e) => {
            const mark = e.target?.closest?.('mark[data-ann-id]')
            if (!mark) return
            const ann = normalizedAnns.find((item) => item.id === mark.dataset.annId)
            if (ann) {
              e.stopPropagation()
              onAnnotationClick?.(ann, mark)
            }
          }}
        />
      </div>
    )
  }

  const pageList = analysis.pages.length > 0
    ? analysis.sections
    : [{ no: 1, title: analysis.title, subtitle: analysis.subtitle, lead: analysis.lead, items: analysis.sections, raw: analysis.raw }]
  const title = pageList.length > 1 ? `PDF 题干 · 共 ${pageList.length} 页` : 'PDF 题干'

  return (
    <div className="problem-shell is-pdf">
      <div className="problem-source-badge"><IconFile size={13} /> {title}</div>
      {document?.data ? <div className="pdf-view-switch" role="group" aria-label="PDF阅读方式">
        <button className="btn btn-sm btn-ghost" aria-pressed={!showOriginal} disabled={!String(text || '').trim()} onClick={() => setOriginal(false)}>{textLabel}</button>
        <button className="btn btn-sm btn-ghost" aria-pressed={showOriginal} onClick={() => setOriginal(true)}>PDF原版</button>
      </div> : <p className="hint">此工作区未保存原PDF；重新上传后可对照原版表格与排版。</p>}
      {showOriginal ? <PdfOriginal key={document.data.slice(-60)} document={document} /> : (() => {
        const pdfTracker = { seen: new Map(), done: new Set() }
        return <div className="pdf-problem-body">
          {pageList.map((page, i) => (
            <PdfSectionCard key={`${page.no}-${i}`} page={page} annotations={normalizedAnns} onAnnotationClick={onAnnotationClick} tracker={pdfTracker} />
          ))}
        </div>
      })()}
    </div>
  )
}
