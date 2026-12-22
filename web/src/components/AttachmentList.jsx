import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import AttachmentTable from './AttachmentTable.jsx'
import { IconFile, IconTable, IconClock, IconInfo, IconClose, IconChevronDown } from './Icons.jsx'
import { useModalDismiss } from '../lib/useModalDismiss.js'

/** 附件完整列表：表格→预览、文本→可展开、解析中/失败→状态条。读题台/梳理台共用
 *  onRemove(id)：可选回调，提供时每个附件卡片显示删除按钮 */
export default function AttachmentList({ attachments, onRemove }) {
  const list = attachments || []
  const [removing, setRemoving] = useState(null)
  const removeDismiss = useModalDismiss(Boolean(removing), () => setRemoving(null))
  // 删除前先确认，避免误点 × 丢掉已解析的附件。
  const askRemove = onRemove ? (id) => setRemoving(list.find((a) => a.id === id) || null) : undefined
  const tables = list.filter((a) => a.status === 'done' && a.type === 'table')
  const texts = list.filter((a) => a.status === 'done' && a.type === 'text')
  const pending = list.filter((a) => a.status === 'parsing')
  const failed = list.filter((a) => a.status === 'error')
  if (!list.length) return null
  return (
    <div className="att-list">
      {tables.map((a) => <AttachmentTable key={a.id} a={a} onRemove={askRemove} />)}
      {texts.map((a) => <TextAttachment key={a.id} a={a} onRemove={askRemove} />)}
      {pending.map((a) => (
        <div key={a.id} className="att-chip"><IconClock size={13} /> {a.name} 解析中…</div>
      ))}
      {failed.map((a) => (
        <div key={a.id} className="att-chip err">
          <IconInfo size={13} /> {a.name} 解析失败：{a.message}
          {onRemove && <button className="att-chip-del" onClick={() => askRemove(a.id)} title="删除附件"><IconClose size={12} /></button>}
        </div>
      ))}
      {/* 挂到 body，避免侧栏动画或变换让遮罩只盖住局部。 */}
      {removing && createPortal(
        <div className="scrim" {...removeDismiss}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="attachment-remove-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="attachment-remove-title">删除附件</h2>
            <p className="sub">确定删除「{removing.name}」吗？删除后需要重新上传才能恢复。</p>
            <div className="sheet-actions">
              <button type="button" className="btn btn-ghost" autoFocus onClick={() => setRemoving(null)}>取消</button>
              <button type="button" className="btn btn-danger" onClick={() => { onRemove(removing.id); setRemoving(null) }}>删除</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

function TextAttachment({ a, onRemove }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card text-card">
      <button className="text-head" onClick={() => setOpen(!open)}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><IconFile size={15} /> {a.name} <span className="hint">文本附件</span></span>
        <span className="ctx-chev">{open ? '▲ 收起' : <><IconChevronDown size={13} /> 展开</>}</span>
      </button>
      {onRemove && (
        <button className="att-del" onClick={() => onRemove(a.id)} title="删除附件"><IconClose size={13} /></button>
      )}
      {open && <pre className="text-body">{a.text}</pre>}
    </div>
  )
}
