import React, { useEffect, useState } from 'react'
import { MAX_REVISIONS, addRevision, canAddRevision, compareRevision, revisionEntries } from './revisions.js'

export default function RevisionHistory({ caseData, draft, setDraft, update, externalVersion = 0 }) {
  const [confirmDelete, setConfirmDelete] = useState(null)
  useEffect(() => {
    setConfirmDelete(null)
  }, [externalVersion])
  const [open, setOpen] = useState(Boolean(draft.revisions?.length || draft.revisionNote))
  const revisions = draft.revisions || []
  const allowed = canAddRevision(caseData, draft)
  const full = revisions.length >= MAX_REVISIONS

  function remove(index) {
    setDraft((current) => {
      const next = { ...current, revisions: (current.revisions || []).filter((_, i) => i !== index) }
      if (!next.revisions.length) delete next.revisions
      return next
    })
    setConfirmDelete(null)
  }

  return <details className="scw-revisions" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>修订记录（{revisions.length} / {MAX_REVISIONS}）</summary>
    <div className="scw-revisions-body">
      <p className="scw-hint">可以保留当前的模型、参数和结论。之后修改内容时，已保存的记录不会改变；需要时可以把保存的记录与当前内容对照。</p>
      <label className="scw-field">本次记录的说明（选填）
        <textarea rows={2} value={draft.revisionNote || ''} onChange={(e) => update({ revisionNote: e.target.value })}
          placeholder={revisions.length ? '修改或保留原先模型的理由，以及依据。' : '记录初版模型时，可以补充想保留的说明。'} />
      </label>
      <div className="scw-revision-actions">
        <button type="button" className="btn btn-sm" disabled={!allowed}
          onClick={() => { setConfirmDelete(null); setDraft((current) => addRevision(caseData, current)) }}>
          保存当前内容为修订记录
        </button>
        {full && <span>已达到 {MAX_REVISIONS} 条。可先在第 5 步下载报告，再删除不需要的记录。</span>}
      </div>
      {revisions.map((revision, index) => {
        const changes = compareRevision(caseData, revision.content, draft)
        return <details className="scw-revision" key={index}>
          <summary>记录 {index + 1} · {changes.length ? '与当前内容有 ' + changes.length + ' 处不同' : '与当前内容相同'}</summary>
          {revision.note && <p className="scw-revision-note">本次记录的说明：{revision.note}</p>}
          {changes.length > 0 ? <table className="scw-table">
            <thead><tr><th>项目</th><th>记录 {index + 1}</th><th>当前内容</th></tr></thead>
            <tbody>{changes.map((change) => <tr key={change.key}>
              <th scope="row">{change.label}</th>
              <td>{change.before || '（未填写）'}</td>
              <td>{change.after || '（未填写）'}</td>
            </tr>)}</tbody>
          </table> : <p>这条记录与当前填写的内容相同。</p>}
          <details className="scw-revision-full">
            <summary>查看当时保存的全部内容</summary>
            <dl>{revisionEntries(caseData, revision.content).filter((row) => row.value).map((row) => <div key={row.key}>
              <dt>{row.label}</dt><dd>{row.value}</dd>
            </div>)}</dl>
          </details>
          <div className="scw-revision-actions">
            {confirmDelete === index ? <>
              <span>删除后无法恢复这条记录。</span>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => remove(index)}>确认删除</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDelete(null)}>取消</button>
            </> : <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDelete(index)}>删除记录 {index + 1}</button>}
          </div>
        </details>
      })}
    </div>
  </details>
}
