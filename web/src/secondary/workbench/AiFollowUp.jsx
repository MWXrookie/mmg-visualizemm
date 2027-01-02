import React, { useEffect, useRef, useState } from 'react'
import { chat } from '../../api.js'
import { loadSettings } from '../../store.js'
import {
  EXCERPT_LIMIT, FOLLOW_UP_TIMEOUT_MS, buildFollowUpMessages, buildFollowUpPayload, isModelConfigured,
  limitExcerpt, loadAiMode, resolveFollowUpResult, saveAiMode, stepExcerptSource,
} from './aiScaffold.js'

// 按步骤的可选 AI 追问支架。
// - 默认只用静态提示，不发出任何网络请求；学生或教师可随时开启或切回静态提示。
// - 请求前先展示将要发送的内容，学生确认后才发送。
// - 结果只读展示，不写入学生草稿，不改变参数和计算，也不影响完成状态。
export default function AiFollowUp({ caseData, step, stepInfo, draft, staticHints }) {
  const [mode, setMode] = useState(() => loadAiMode())
  const [phase, setPhase] = useState('idle') // idle | preview | loading | result
  const [excerpt, setExcerpt] = useState('')
  const [payload, setPayload] = useState(null)
  const [result, setResult] = useState(null)
  const abortRef = useRef(null)
  const requestId = useRef(0)

  const cancelPending = () => {
    requestId.current += 1
    abortRef.current?.abort()
    abortRef.current = null
  }

  useEffect(() => {
    cancelPending()
    setPhase('idle')
    setResult(null)
    setPayload(null)
  }, [caseData.id, step])

  useEffect(() => () => cancelPending(), [])

  useEffect(() => {
    const sync = (event) => {
      if (event.key === null || event.key === 'mmg_secondary_ai_scaffold_v1') setMode(loadAiMode())
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])

  const switchMode = (next) => {
    cancelPending()
    setMode(next)
    saveAiMode(next)
    setPhase('idle')
    setResult(null)
    setPayload(null)
  }

  const openPreview = () => {
    setExcerpt(limitExcerpt(stepExcerptSource(stepInfo.id, draft)))
    setPhase('preview')
    setResult(null)
  }

  async function sendConfirmed() {
    const confirmed = buildFollowUpPayload({ caseData, step, excerpt })
    setPayload(confirmed)
    setPhase('loading')
    const id = ++requestId.current
    let settings = null
    try {
      settings = await loadSettings()
    } catch {
      settings = null
    }
    if (id !== requestId.current) return
    if (!isModelConfigured(settings)) {
      setResult(resolveFollowUpResult({ configured: false }))
      setPhase('result')
      return
    }
    const controller = new AbortController()
    abortRef.current = controller
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, FOLLOW_UP_TIMEOUT_MS)
    try {
      const response = await chat(settings, buildFollowUpMessages(confirmed), { signal: controller.signal })
      if (id !== requestId.current) return
      setResult(resolveFollowUpResult({ content: response?.content }))
    } catch (error) {
      if (id !== requestId.current) return
      setResult(resolveFollowUpResult({ error, timedOut }))
    } finally {
      clearTimeout(timer)
      if (id === requestId.current) {
        abortRef.current = null
        setPhase('result')
      }
    }
  }

  const hints = staticHints || []
  const previewPayload = phase === 'preview' ? buildFollowUpPayload({ caseData, step, excerpt }) : payload

  return <section className="scw-ai" aria-label="本步提示方式">
    <div className="scw-ai-head">
      <span className="scw-ai-label">本步提示方式</span>
      <div className="scw-ai-modes" role="group" aria-label="切换提示方式">
        <button type="button" className={mode === 'static' ? 'is-on' : ''} aria-pressed={mode === 'static'} onClick={() => switchMode('static')}>只用静态提示</button>
        <button type="button" className={mode === 'ai' ? 'is-on' : ''} aria-pressed={mode === 'ai'} onClick={() => switchMode('ai')}>可选 AI 追问</button>
      </div>
      {mode === 'ai' && phase !== 'preview' && phase !== 'loading' &&
        <button type="button" className="btn btn-sm" onClick={openPreview}>{phase === 'result' ? '再请求一条追问' : '请求一条 AI 追问'}</button>}
    </div>
    {mode === 'static'
      ? <p className="scw-source">当前只用随案例提供的静态提示，不会调用模型。需要时可以开启「可选 AI 追问」。</p>
      : <p className="scw-source">AI 追问只在你主动请求并确认发送内容后才会调用模型。追问只供阅读参考，不会写入你的填写内容。</p>}

    {mode === 'ai' && phase === 'preview' && <div className="scw-ai-preview" role="group" aria-label="确认发送内容">
      <h4>发送前确认</h4>
      <p className="scw-source">只会发送下面三项内容，不包含案例的其他数据，也不会自动发送。</p>
      <label className="scw-field">
        <span>学生确认发送的摘录（最多 {EXCERPT_LIMIT} 字，可以修改或清空）</span>
        <textarea rows={3} value={excerpt} maxLength={EXCERPT_LIMIT} onChange={(e) => setExcerpt(e.target.value)}
          placeholder="可以摘录你在本步写下的内容，也可以留空。" />
      </label>
      <dl className="scw-ai-payload">
        <dt>当前环节</dt><dd>{previewPayload.step}</dd>
        <dt>任务摘要</dt><dd>{previewPayload.caseSummary}</dd>
        <dt>学生确认发送的摘录</dt><dd>{previewPayload.excerpt || '（未填写）'}</dd>
      </dl>
      <div className="scw-ai-actions">
        <button type="button" className="btn btn-sm" onClick={sendConfirmed}>确认发送</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPhase('idle')}>取消</button>
      </div>
    </div>}

    {mode === 'ai' && phase === 'loading' && <p className="scw-ai-status" role="status">正在请求追问…可以随时切回「只用静态提示」。</p>}

    {mode === 'ai' && phase === 'result' && result && <div className={'scw-ai-result' + (result.ok ? '' : ' is-fallback')} role="status">
      {result.ok ? <>
        <strong>AI 追问（只读参考）</strong>
        <p className="scw-ai-text">{result.text}</p>
      </> : <>
        <strong>{result.message}</strong>
        {hints.length > 0 && <ul>{hints.map((hint) => <li key={hint}>{hint}</li>)}</ul>}
      </>}
      <p className="scw-source">以上内容不会写入你的填写内容，也不参与计算。</p>
    </div>}
  </section>
}
