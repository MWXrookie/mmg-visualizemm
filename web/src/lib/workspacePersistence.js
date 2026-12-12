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

/** 常规自动保存使用普通请求；仅 pagehide 使用 keepalive 或同步兜底。 */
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
  // keepalive 请求体有约 64KB 上限，大工作区在 pagehide 时直接走同步兜底。
  if (new TextEncoder().encode(body).byteLength <= 60 * 1024) {
    fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch((error) => console.warn('[persist] 离页保存失败：', error))
    return
  }
  try {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/workspaces', false)
    xhr.setRequestHeader('Content-Type', 'application/json')
    xhr.send(body)
    if (xhr.status < 200 || xhr.status >= 300) console.warn('[persist] 离页保存失败：HTTP', xhr.status)
  } catch (error) {
    console.warn('[persist] 离页保存失败：', error)
  }
}
