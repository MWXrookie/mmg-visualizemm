import { useEffect, useState } from 'react'

const pages = { university: '大学学习', 'university/experiments': '大学实验', workbench: '读题工作台', coding: '编程工作台', modeling: '思路树' }
const clamp = (x, max) => Math.max(6, Math.min(max, x))

function selected(view, reader) {
  const sel = window.getSelection()
  const field = document.activeElement
  const editing = field?.matches('textarea') && !field.closest('.mo-panel')
  const element = editing ? field : sel?.anchorNode?.nodeType === 1 ? sel.anchorNode : sel?.anchorNode?.parentElement
  const text = (editing ? field.value.slice(field.selectionStart,field.selectionEnd) : sel?.toString() || '').trim()
  if (!text || !element || !element.closest('main, .u-dialog, .mo-log') || element.closest('.mo-tools, .mo-controls, .mo-history')) return null
  const editor = element.closest('pre.code[contenteditable]')
  if (!editing && (!sel.rangeCount || (!editor && element.closest('input, textarea, [contenteditable]')))) return null
  const rect = editing ? field.getBoundingClientRect() : sel.getRangeAt(0).getBoundingClientRect()
  if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return null
  const table = element.closest('[data-mo-table]')
  const source = table?.dataset.moSource || (element.closest('.mo-log') ? '小墨对话' :
    reader?.querySelector('h1, h2')?.innerText || pages[view])
  const quote = { text, source, tableKey: table?.dataset.moTable }
  if (editor) {
    const range = sel.getRangeAt(0)
    if (!editor.contains(range.commonAncestorContainer)) return null
    const before = document.createRange()
    before.selectNodeContents(editor)
    before.setEnd(range.startContainer, range.startOffset)
    const start = before.toString().split('\n').length
    const end = start + text.split('\n').length - 1
    quote.source = 'Python 代码 · 第 ' + start + (end === start ? '' : '–' + end) + ' 行'
  }
  const formula = element.closest('.katex, .u-equation')
  if (!editing && formula?.contains(sel.getRangeAt(0).commonAncestorContainer)) {
    const latex = formula.querySelector('annotation[encoding="application/x-tex"]')?.textContent
    if (latex) {
      quote.source = source + ' · 所在公式'
      quote.text = latex
    }
  }
  if (table && !editing) {
    const cells = [...table.querySelectorAll('th')].filter(cell => sel.getRangeAt(0).intersectsNode(cell))
    if (cells.length === 2) quote.columns = cells.map(cell => cell.cellIndex)
  }
  const existingPicker = !editing && !table && element.closest('.ws-body') && !element.closest('.att-list')
  return { quote, existingPicker, left: clamp(rect.left + rect.width/2 - 40, innerWidth - 105),
    top: rect.top > 48 ? rect.top - 42 : rect.bottom + 4 }
}

export function useMoWindow({ view, enabled, open, pick, minimize }) {
  const [reader, setReader] = useState(null)
  const [article, setArticle] = useState(null)
  const [choice, setChoice] = useState(null)
  const [position, setPosition] = useState(null)
  const [dock, setDock] = useState(null)
  useEffect(() => {
    const update = () => {
      const dialog = document.querySelector('dialog.u-dialog[open]')
      setReader(dialog)
      setArticle(dialog?.querySelector('article[data-mo-card]:not([hidden])') || null)
    }
    const observer = new MutationObserver(update)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open','hidden'] })
    update()
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    setChoice(null)
    if (!enabled) return
    // 记录选区出现时各滚动容器的位置：scrollIntoView 之后迟到派发的 scroll 事件位置并未变化，
    // 不应让刚出现的「问小墨」按钮消失；只有容器真正滚动时才清除。
    const scrollOffsets = new Map()
    const scrollNode = target => target === document ? (document.scrollingElement || document.documentElement) : target
    function rememberScrolls() {
      scrollOffsets.clear()
      const sel = window.getSelection()
      let node = sel?.anchorNode
      if (node && node.nodeType !== 1) node = node.parentElement
      for (let el = node; el; el = el.parentElement) scrollOffsets.set(el, [el.scrollTop, el.scrollLeft])
      for (const el of [document.scrollingElement, document.documentElement, document.body]) {
        if (el) scrollOffsets.set(el, [el.scrollTop, el.scrollLeft])
      }
    }
    function read() { rememberScrolls(); setChoice(selected(view, reader)) }
    function reset() { setPosition(null); setChoice(null) }
    function clear(event) {
      const node = scrollNode(event.target)
      const before = node && scrollOffsets.get(node)
      if (before && before[0] === node.scrollTop && before[1] === node.scrollLeft) return
      setChoice(null)
    }
    document.addEventListener('selectionchange', read)
    document.addEventListener('select', read)
    document.addEventListener('scroll', clear, true)
    window.addEventListener('resize', reset)
    return () => {
      document.removeEventListener('selectionchange', read)
      document.removeEventListener('select', read)
      document.removeEventListener('scroll', clear, true)
      window.removeEventListener('resize', reset)
    }
  }, [view, reader, enabled])
  useEffect(() => {
    if (!enabled) return
    function key(e) {
      if (e.isComposing) return
      if (e.key === 'Escape' && (open || choice)) {
        e.preventDefault(); e.stopPropagation()
        if (choice) { setChoice(null); window.getSelection()?.removeAllRanges() }
        else minimize()
      } else if (e.altKey && e.key === 'Enter' && choice) {
        e.preventDefault(); e.stopPropagation()
        pick(choice.quote)
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  // 读题工作台里，默认把小墨收在右侧面板内，不盖住左边的书签竖栏。
  useEffect(() => {
    setDock(null)
    if (!open || reader || view !== 'workbench' || typeof ResizeObserver === 'undefined') return
    const pane = document.querySelector('main .page-view.active .reading-workspace > .ai-panel')
    if (!pane) return
    function fit() {
      const rect = pane.getBoundingClientRect()
      if (innerWidth <= 600 || !rect.width) return setDock(null)
      const right = Math.max(innerWidth - rect.right, 0) + 12
      setDock({ right, width: Math.round(Math.min(380, Math.max(300, rect.width - 24))) })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(pane)
    window.addEventListener('resize', fit)
    return () => { observer.disconnect(); window.removeEventListener('resize', fit) }
  }, [open, view, reader])
  function drag(e) {
    if (e.target.closest('button') || e.button !== 0 || innerWidth <= 600) return
    const handle = e.currentTarget
    const rect = handle.parentElement.getBoundingClientRect()
    const dx = e.clientX - rect.left, dy = e.clientY - rect.top
    handle.setPointerCapture(e.pointerId)
    handle.onpointermove = evt => setPosition({ left: clamp(evt.clientX - dx, innerWidth - rect.width - 6),
      top: clamp(evt.clientY - dy, innerHeight - rect.height - 6), right: 'auto', bottom: 'auto' })
    handle.onlostpointercapture = () => { handle.onpointermove = null }
  }
  return { reader, article, choice, position: position || dock, drag, clear: () => setChoice(null) }
}
