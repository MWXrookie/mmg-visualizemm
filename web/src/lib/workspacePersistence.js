export function workspacePayload(w) {
  return {
    id: w.id,
    title: w.title || '',
    problemText: w.problemText || '',
    problemSourceKind: w.problemSourceKind || '',
    problemPages: w.problemPages || [],
    problemDocument: w.problemDocument || null,
    attachments: w.attachments || [],
    breakdown: w.breakdown || [],
    overview: w.overview || '',
    code: w.code || '',
  }
}

/** 离页时只尽力发送小请求，不将其视为已确认的保存。 */
export function persist(w, expectedUpdatedAt, unloading = false) {
  if (!w || !w.id) return
  const body = JSON.stringify({ ...workspacePayload(w), expectedUpdatedAt })
  if (!unloading) {
    return fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    }).then(async (response) => {
      if (response.status === 409) throw Object.assign(new Error('工作区版本冲突'), { status: 409 })
      if (!response.ok) throw new Error(`保存失败：HTTP ${response.status}`)
      const result = await response.json()
      if (result.ok !== true || (result.id && result.id !== w.id)) throw new Error(result.message || result.error || '保存未成功')
      return result.updatedAt
    })
  }
  // 大工作区依赖正常保存和离页前的未保存警告。卸载期间浏览器会限制同步 XHR。
  if (new TextEncoder().encode(body).byteLength <= 60 * 1024) {
    fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).then(response => {
      if (!response.ok) console.warn('[persist] 离页保存失败：HTTP', response.status)
    }).catch((error) => console.warn('[persist] 离页保存失败：', error))
  }
}
