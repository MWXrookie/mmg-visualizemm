import React, { useLayoutEffect, useRef, useState } from 'react'
import { cards } from '../university/catalog.js'
import { IconSearch, IconClose } from './Icons.jsx'
import { buildSecondaryQuickOpenItems, filterQuickOpenItems } from './secondaryQuickOpen.js'

export default function QuickOpen({ pages, workspaces, select, close }) {
  const dialog = useRef(null)
  const [term, query] = useState('')
  const [index, highlight] = useState(0)
  const value = term.trim().toLowerCase()
  const preferSecondary = typeof window !== 'undefined' && String(window.location.hash || '').startsWith('#/secondary')
  const list = filterQuickOpenItems([
    ...pages.map((p) => ({ ...p, type: '导航' })),
    ...workspaces.map((w) => ({ type: '工作区', label: w.title || '未命名题目', id: w.id })),
    ...cards.map((c) => ({
      type: c.learning ? '探索实验' : '大学方法',
      label: c.title,
      keywords: [c.question, ...c.terms].join(' '),
      id: c.id,
    })),
    // 中学：8 个功能页 + 6 个原理微实验 + 12 张知识卡 + 6 个课堂案例，id 即目标 hash 路径。
    ...buildSecondaryQuickOpenItems(),
  ], value, { preferSecondary })
  const active = Math.min(list.length - 1, index)
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    el.querySelector('input').focus()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    dialog.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, term])
  return (
    <dialog
      className="quick-open"
      ref={dialog}
      aria-label="快速打开"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="quick-body">
        <div className="quick-field">
          <IconSearch size={20} />
          <input
            role="combobox"
            aria-controls="quick-options"
            aria-expanded="true"
            aria-label="查找页面、工作区、大学方法或中学内容"
            placeholder="查找页面、工作区、大学方法或中学内容"
            aria-activedescendant={active >= 0 ? 'result-' + active : undefined}
            value={term}
            onChange={(e) => {
              query(e.target.value)
              highlight(0)
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !list.length) return
              if (e.key === 'Enter') {
                e.preventDefault()
                select(list[active])
              }
              if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
                e.preventDefault()
                highlight((active + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length)
              }
            }}
          />
          <button aria-label="关闭搜索" onClick={close}>
            <IconClose size={16} />
          </button>
        </div>
        <div id="quick-options" role="listbox" aria-label="匹配结果">
          {list.map((item, i) => (
            <button
              type="button"
              tabIndex={-1}
              id={'result-' + i}
              key={item.type + item.id}
              role="option"
              aria-selected={i === active}
              onClick={() => select(item)}
            >
              <span>{item.label}</span>
              <small>{item.type}</small>
            </button>
          ))}
          {!list.length && <p>没有找到匹配结果，试试更短的词。</p>}
        </div>
        <div className="quick-help">↑ ↓ 选择　 Enter 打开　 Esc 关闭</div>
      </div>
    </dialog>
  )
}
