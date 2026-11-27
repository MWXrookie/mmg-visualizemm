import { Router } from 'express'
import { formatNetworkError, requestUpstream, responseText } from './upstream.js'

// 归一化 baseUrl：允许用户填 https://api.deepseek.com、带 /v1 或完整 /chat/completions 端点
function normalizeBase(baseUrl) {
  const base = typeof baseUrl === 'string' ? baseUrl.trim().replace(/\/+$/, '') : baseUrl
  if (!base) return null
  const url = typeof base === 'string' ? URL.parse(base) : null
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    const error = new Error('Base URL 格式不正确，请填写以 http:// 或 https:// 开头的地址')
    error.code = 'BAD_CONFIG'
    throw error
  }
  return base.replace(/\/chat\/completions$/, '') // 去掉完整端点后缀，由调用方统一拼 /chat/completions
}

function chatEndpoint(baseUrl, apiKey, model) {
  const base = apiKey && model && normalizeBase(baseUrl)
  if (!base) {
    const err = new Error('缺少 baseUrl / apiKey / model')
    err.code = 'BAD_CONFIG'
    throw err
  }
  return `${base}/chat/completions`
}

async function callChat({ baseUrl, apiKey, model, messages, maxTokens, proxyUrl }) {
  const url = chatEndpoint(baseUrl, apiKey, model)
  const body = {
    model,
    messages,
    max_tokens: maxTokens || 16384,
    temperature: 0.4,
    stream: false,
  }
  const requestBody = JSON.stringify(body)
  let res
  try {
    const upstream = await requestUpstream({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: requestBody,
      proxyUrl,
      signal: AbortSignal.timeout(300000),
      timeout: 300000,
    })
    res = { ok: upstream.statusCode >= 200 && upstream.statusCode < 300, status: upstream.statusCode, text: await responseText(upstream) }
  } catch (e) {
    const err = e.code === 'BAD_CONFIG' || e.code === 'PROXY_BAD_CONFIG'
      ? e
      : formatNetworkError(e, url)
    throw err
  }
  const text = res.text
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { /* ignore */ }

  if (!res.ok) {
    const err = new Error(formatError(res.status, json, text))
    err.code = statusToCode(res.status)
    err.status = res.status
    throw err
  }
  if (!json || !json.choices || !json.choices[0]) {
    const err = new Error('模型返回格式异常')
    err.code = 'BAD_RESPONSE'
    throw err
  }
  const msg = json.choices[0].message || {}
  const content = msg.content ?? ''
  const reasoning = msg.reasoning_content ?? ''
  // 推理模型思考耗尽：content 空但思考有内容 → 明确报错而不是静默空返回
  if (!content && reasoning) {
    const err = new Error('模型思考时间过长、未生成正式内容（max_tokens 被思考过程耗尽）。请重试，或在「模型设置」中换用非推理模型。')
    err.code = 'EMPTY_REASONING'
    throw err
  }
  return {
    content,
    model: json.model,
    usage: json.usage || null,
    finishReason: typeof json.choices[0].finish_reason === 'string' ? json.choices[0].finish_reason.slice(0, 64) : null,
  }
}

function statusToCode(status) {
  if (status === 401 || status === 403) return 'INVALID_KEY'
  if (status === 402 || status === 429) return 'QUOTA'
  if (status === 404) return 'NOT_FOUND'
  return 'MODEL_ERROR'
}

function formatError(status, json, text) {
  const msg = json?.error?.message || json?.message || text?.slice(0, 200) || `HTTP ${status}`
  const map = {
    401: 'API Key 无效或已过期',
    403: '无权访问（Key 权限不足）',
    402: '余额不足或需要充值',
    429: '请求过于频繁或额度受限，请稍后再试',
    404: '接口地址或模型不存在（检查 Base URL 与模型名）',
  }
  return `${map[status] || `请求失败（HTTP ${status}）`}：${msg}`
}

export const relayRouter = Router()

relayRouter.post('/api/test-key', async (req, res) => {
  const { baseUrl, apiKey, model, proxyUrl } = req.body || {}
  try {
    const r = await callChat({
      baseUrl, apiKey, model: model || 'qwen-plus', proxyUrl,
      messages: [{ role: 'user', content: 'ping' }],
      maxTokens: 5,
    })
    res.json({ ok: true, message: '连接成功', model: r.model })
  } catch (e) {
    res.status(400).json({ ok: false, code: e.code, message: e.message })
  }
})

relayRouter.post('/api/chat', async (req, res) => {
  const { baseUrl, apiKey, model, messages, proxyUrl } = req.body || {}
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ ok: false, message: 'messages 不能为空' })
  }
  try {
    const r = await callChat({ baseUrl, apiKey, model, messages, proxyUrl })
    res.json({ ok: true, content: r.content, model: r.model, finishReason: r.finishReason })
  } catch (e) {
    res.status(400).json({ ok: false, code: e.code, message: e.message })
  }
})

/* ---------- AI 流式中继（SSE，首字 <3s 验收项） ---------- */

relayRouter.post('/api/chat/stream', async (req, res) => {
  const { baseUrl, apiKey, model, messages, proxyUrl } = req.body || {}
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ ok: false, message: 'messages 不能为空' })
  }
  let url
  try {
    url = chatEndpoint(baseUrl, apiKey, model)
    const controller = new AbortController()
    // 客户端断开（而非请求体读完）时才中止上游请求
    res.on('close', () => {
      if (!res.writableEnded) controller.abort()
    })
    const upstream = await requestUpstream({
      url,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, max_tokens: 16384, temperature: 0.4, stream: true }),
      proxyUrl,
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(300000)]),
      timeout: 300000,
    })
    if (!upstream || upstream.statusCode < 200 || upstream.statusCode >= 300) {
      const text = await responseText(upstream).catch(() => '')
      let json = null
      try { json = text ? JSON.parse(text) : null } catch { /* ignore */ }
      const err = new Error(formatError(upstream.statusCode, json, text))
      err.code = statusToCode(upstream.statusCode)
      throw err
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    const decoder = new TextDecoder()
    let buffer = ''
    let sseLen = 0 // 诊断：统计本次流式转发的总字符数
    let reasoningLen = 0 // 推理模型：统计 reasoning_content 字符数（思考过程，不转发给前端）
    let finishReason = null
    for await (const chunk of upstream) {
      buffer += decoder.decode(chunk, { stream: true })
      let idx
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trim()
        buffer = buffer.slice(idx + 1)
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          const obj = JSON.parse(data)
          const reason = obj.choices?.[0]?.finish_reason
          if (typeof reason === 'string') finishReason = reason.slice(0, 64)
          // 诊断：首次打印 chunk 结构，确认 delta 字段（content / reasoning_content / delta 等）
          if (process.env.DBG_SSE && !process.env.DBG_SSE_DONE) {
            console.log('[sse] 首个 chunk:', JSON.stringify(obj).slice(0, 400))
            process.env.DBG_SSE_DONE = '1'
          }
          const d = obj.choices?.[0]?.delta || {}
          const delta = d.content ?? ''
          const reasoning = d.reasoning_content ?? ''
          if (reasoning) reasoningLen += reasoning.length
          if (delta) {
            sseLen += delta.length
            res.write(`data: ${JSON.stringify({ delta })}\n\n`)
          }
        } catch { /* 忽略无法解析的 chunk */ }
      }
    }
    console.log(`[stream] model=${model} 转发 ${sseLen} 字符，思考 ${reasoningLen} 字符`)
    // 推理模型思考耗尽（content 为空但思考有内容）：明确告知前端，避免"空输出"困惑
    if (sseLen === 0 && reasoningLen > 0) {
      res.write(`data: ${JSON.stringify({ error: '模型思考时间过长、未生成正式内容（max_tokens 被思考过程耗尽）。请重试，或在「模型设置」中换用非推理模型。' })}\n\n`)
      res.end()
      return
    }
    res.write(`data: ${JSON.stringify({ done: true, finishReason })}\n\n`)
    res.end()
  } catch (e) {
    const error = e.code === 'MODEL_ERROR' || e.code === 'INVALID_KEY' || e.code === 'QUOTA' || e.code === 'NOT_FOUND' || e.code === 'BAD_CONFIG' || e.code === 'PROXY_BAD_CONFIG'
      ? e
      : formatNetworkError(e, url)
    if (!res.headersSent) {
      return res.status(400).json({ ok: false, code: error.code, message: error.message })
    }
    // 已开始流式输出：以 SSE error 事件告知前端（保留已展示的部分内容）
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`)
    res.end()
  }
})
