import React, { useEffect, useMemo, useState } from 'react'
import { PROVIDERS, applyProvider, saveSettings } from '../store.js'
import { clearTelemetry, getTelemetrySummary, testKey } from '../api.js'
import { IconCheck, IconDownload, IconInfo, IconLightbulb, IconRefresh, IconTrash } from '../components/Icons.jsx'

function draftFingerprint(value) {
  return JSON.stringify({
    providerId: value.providerId,
    baseUrl: value.baseUrl.trim(),
    apiKey: value.apiKey.trim(),
    model: value.model.trim(),
    proxyUrl: (value.proxyUrl || '').trim(),
    guideMode: value.guideMode,
  })
}

function friendlyError(error) {
  const code = String(error?.code || '').toUpperCase()
  const message = String(error?.message || '')
  if (code === 'INVALID_KEY' || /API Key 无效|Key 无效|401/.test(message)) return 'API Key 无效或已过期。请重新复制 Key，确认没有多余空格，并检查它是否属于当前服务商。'
  if (code === 'QUOTA' || /余额不足|额度|请求过于频繁|402|429/.test(message)) return '服务商余额或调用额度不足。请检查账户余额、模型权限，或稍后再试。'
  if (code === 'NOT_FOUND' || /模型不存在|接口地址|404/.test(message)) return '找不到接口或模型。请检查 Base URL 是否带正确的 /v1，以及模型名是否与服务商控制台一致。'
  if (code === 'PROXY_BAD_CONFIG') return message
  if (code === 'NETWORK' && message) return message
  if (/EACCES|EPERM|权限被拒绝|permission denied/i.test(message)) return '本机网络策略拒绝了连接。请检查代理、防火墙或安全软件，也可以填写可用的 HTTP 代理后重试。'
  if (/Failed to fetch|NetworkError|网络请求失败|fetch failed/i.test(message)) return '本地中继服务没有响应。请确认应用服务已启动，并刷新页面后再测试。'
  if (code === 'NETWORK' || /连不上|找不到模型服务|拒绝连接|连接.*超时|证书校验|ENOTFOUND|ECONNREFUSED|timeout/i.test(message)) return '连不上模型服务。请检查 Base URL、网络代理和服务商地址是否可访问。'
  if (code === 'BAD_CONFIG' || /缺少 baseUrl|缺少.*model/i.test(message)) return '配置不完整。请填入 Base URL、API Key 和模型名。'
  return message || '连接测试失败，请检查配置后重试。'
}

function validateDraft({ baseUrl, apiKey, model, proxyUrl }) {
  if (!baseUrl || !apiKey || !model) return '请先填全 Base URL、API Key 和模型名。'
  try {
    const url = new URL(baseUrl)
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error()
  } catch {
    return 'Base URL 格式不正确，请填写以 http:// 或 https:// 开头的地址。'
  }
  if (proxyUrl) {
    try {
      const proxy = new URL(proxyUrl)
      if (!['http:', 'https:'].includes(proxy.protocol) || !proxy.hostname) throw new Error()
    } catch {
      return '网络代理地址格式不正确，请填写类似 http://127.0.0.1:7890 的地址。'
    }
  }
  return ''
}

function TelemetryCard() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      setSummary(await getTelemetrySummary())
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { refresh() }, [])

  async function onClear() {
    if (!window.confirm('清空本机的全部使用记录？此操作无法撤销。')) return
    setLoading(true)
    try {
      await clearTelemetry()
      await refresh()
      window.__notify?.('本地使用记录已清空')
    } catch {
      window.__notify?.('清空失败，请稍后重试')
    }
    setLoading(false)
  }

  const nodeAdds = Object.values(summary?.thoughtNodesByKind || {}).reduce((a, b) => a + b, 0)
  return (
    <section className="card settings-summary-card">
      <div className="settings-side-title"><IconInfo size={16} /><h2>本地使用记录</h2></div>
      <dl className="settings-summary-list">
        <div><dt>累计操作</dt><dd>{summary ? summary.totalEvents : '—'}</dd></div>
        <div><dt>新增思路卡</dt><dd>{summary ? nodeAdds : '—'}</dd></div>
        <div><dt>小墨提问</dt><dd>{summary ? (summary.byAction?.tutor_ask || 0) : '—'}</dd></div>
        <div><dt>代码运行 / 报错</dt><dd>{summary ? `${summary.codeRuns?.total || 0} / ${summary.codeRuns?.errors || 0}` : '—'}</dd></div>
      </dl>
      <div className="settings-actions" style={{ marginTop: 10 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={refresh} disabled={loading}><IconRefresh size={13} />刷新</button>
        <a className="btn btn-ghost btn-sm" href="/api/telemetry/export" download><IconDownload size={13} />导出 CSV</a>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClear} disabled={loading || !summary?.totalEvents}><IconTrash size={13} />清空</button>
      </div>
      <p className="help-note">仅保存在本机数据库，绝不上传云端，也不记录 API Key。</p>
    </section>
  )
}

export default function Settings({ settings, setSettings, returnToMo, onDirtyChange }) {
  const [providerId, setProviderId] = useState(settings.providerId)
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl)
  const [apiKey, setApiKey] = useState(settings.apiKey)
  const [model, setModel] = useState(settings.model)
  const [proxyUrl, setProxyUrl] = useState(settings.proxyUrl || '')
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const [guideMode, setGuideMode] = useState(settings.guideMode !== false)

  const draft = useMemo(() => ({
    providerId,
    baseUrl: baseUrl.trim(),
    apiKey: apiKey.trim(),
    model: model.trim(),
    proxyUrl: proxyUrl.trim(),
    guideMode,
  }), [providerId, baseUrl, apiKey, model, proxyUrl, guideMode])
  const isDirty = draftFingerprint(draft) !== draftFingerprint(settings)
  const hasKey = Boolean(apiKey.trim())
  const provider = PROVIDERS.find((p) => p.id === providerId) || PROVIDERS[0]
  // 测试通过但还没保存时，把「保存设置」提升为主按钮。
  const testedUnsaved = result?.ok === true && !result.saved && isDirty

  useEffect(() => { onDirtyChange?.(isDirty) }, [isDirty]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onDirtyChange?.(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isDirty) return
    const warn = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  function clearResult() {
    if (result) setResult(null)
  }

  function onProviderChange(id) {
    if (id !== providerId) setApiKey('')
    setProviderId(id)
    if (id !== 'custom') {
      const p = applyProvider(id)
      setBaseUrl(p.baseUrl)
      setModel(p.model)
    }
    setResult(null)
  }

  async function onSave() {
    const validation = validateDraft(draft)
    if (validation) return setResult({ ok: false, message: validation })
    setSaving(true)
    setResult(null)
    try {
      await saveSettings(draft)
      setSettings(draft)
      setResult({ ok: true, saved: true, message: '已保存到本地浏览器，后续工作台会使用这套配置。' })
    } catch (error) {
      setResult({ ok: false, message: `保存失败：${friendlyError(error)}` })
    } finally {
      setSaving(false)
    }
  }

  async function onTest() {
    const validation = validateDraft(draft)
    if (validation) return setResult({ ok: false, message: validation })
    setTesting(true)
    setResult({ ok: null, message: '正在用当前输入测试连接，测试成功后仍需点击保存设置。' })
    try {
      const r = await testKey(draft)
      setResult({ ok: true, message: `连接成功，服务商已返回模型「${r.model || draft.model}」。${isDirty ? '当前输入还未保存。' : '当前配置已与本地保存一致。'}` })
    } catch (error) {
      setResult({ ok: false, message: friendlyError(error) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-intro">
        <div>
          <div className="eyebrow">MODEL CONNECTION</div>
          <h1 className="page-title">模型设置</h1>
          <p className="page-desc">连接文字模型后，小墨可以自由问答。也可以只在本次打开期间使用，刷新后恢复原配置。</p>
          {returnToMo && <button type="button" className="btn btn-ghost" onClick={returnToMo}>返回小墨</button>}
        </div>
        <div className={`settings-status ${hasKey ? 'configured' : 'empty'}`}>
          <span className="settings-status-dot" />
          <div><b>{hasKey ? '已填写模型配置' : '尚未配置 API Key'}</b><span>{provider.label} · {model.trim() || '未填写模型'}</span></div>
        </div>
      </header>

      <div className="settings-layout">
        <section className="card form-card settings-form-card">
          <div className="settings-card-head">
            <div><h2>连接配置</h2><p>测试使用当前输入值；保存后才会应用到读题、梳理和编程工作台。</p></div>
            {isDirty && <span className="dirty-badge">有未保存修改</span>}
          </div>

          <div className="field">
            <label htmlFor="provider">模型服务商</label>
            <select id="provider" value={providerId} onChange={(e) => onProviderChange(e.target.value)}>
              {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <span className="field-hint">已选服务商会自动填入推荐地址和默认模型，自定义服务商请自行填写。</span>
          </div>

          <div className="field">
            <label htmlFor="base-url">Base URL <span className="label-note">OpenAI 兼容接口</span></label>
            <input id="base-url" type="url" value={baseUrl} onChange={(e) => { setBaseUrl(e.target.value); clearResult() }} placeholder="https://api.deepseek.com/v1" autoComplete="url" spellCheck="false" />
            <span className="field-hint">通常填写到 /v1；不要填 Key，也不要重复填写 /chat/completions。</span>
          </div>

          <div className="field">
            <label htmlFor="api-key">API Key <span className="label-note">仅本地保存</span></label>
            <div className="key-row">
              <input id="api-key" type={showKey ? 'text' : 'password'} value={apiKey} onChange={(e) => { setApiKey(e.target.value); clearResult() }} placeholder="粘贴服务商生成的 sk-... Key" autoComplete="new-password" spellCheck="false" />
              <button type="button" className="btn btn-ghost key-toggle" onClick={() => setShowKey(!showKey)}>{showKey ? '隐藏' : '显示'}</button>
            </div>
            <span className="field-hint">请核对接收密钥的服务地址。也可以从本机选择仅含一行密钥的文本文件。</span>
            <input aria-label="从本机读取密钥文件" type="file" accept=".txt,.key" onChange={async event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              const key = file.size <= 1024 ? (await file.text().catch(() => '')).trim() : ''
              if (!/^[\x21-\x7e]{8,1024}$/.test(key)) return setResult({ok:false,message:'请选择仅含一行密钥的纯文本文件。'})
              setApiKey(key)
              clearResult()
            }}/>
          </div>

          <div className="field">
            <label htmlFor="proxy-url">网络代理 <span className="label-note">可选</span></label>
            <input id="proxy-url" type="url" value={proxyUrl} onChange={(e) => { setProxyUrl(e.target.value); clearResult() }} placeholder="http://127.0.0.1:7890" autoComplete="url" spellCheck="false" />
            <span className="field-hint">模型服务无法直连时填写 HTTP/HTTPS 代理；留空表示直连。代理只用于本地中继访问模型服务。</span>
          </div>

          <div className="field">
            <label htmlFor="model">模型名</label>
            <input id="model" value={model} onChange={(e) => { setModel(e.target.value); clearResult() }} placeholder="qwen-plus / deepseek-chat" autoComplete="off" spellCheck="false" />
            <span className="field-hint">模型名必须是对应服务商控制台中可调用的名称。</span>
          </div>

          <div className="settings-option">
            <div><b>思路草稿引导</b><span>仅影响「AI 帮我写思路」。开启时为关键判断留空，关闭时用一句话整理已有想法。小墨对话和编程台不受影响。</span></div>
            <button type="button" className={`switch ${guideMode ? 'on' : ''}`} onClick={() => { setGuideMode((v) => !v); clearResult() }} role="switch" aria-checked={guideMode} aria-label="切换思路草稿引导"><span className="knob" /></button>
          </div>

          <div className="settings-actions">
            <button className={testedUnsaved ? 'btn btn-ghost' : 'btn btn-primary'} onClick={onTest} disabled={testing || saving}><IconRefresh size={15} />{testing ? '测试中…' : '测试当前配置'}</button>
            <button className={testedUnsaved ? 'btn btn-primary' : 'btn btn-ghost'} onClick={onSave} disabled={testing || saving}><IconCheck size={15} />{saving ? '保存中…' : '保存设置'}</button>
            <button className="btn btn-ghost" disabled={testing || saving} onClick={() => {
              const validation = validateDraft(draft)
              if (validation) return setResult({ok:false, message:validation})
              setSettings({...draft, sessionOnly:true})
              onDirtyChange?.(false)
              setResult({ok:true, saved:true, message:'仅本次打开生效，未写入浏览器存储。'})
              returnToMo?.()
            }}>仅本次使用</button>
          </div>

          {result && <div className={`alert settings-result ${result.ok === null ? 'pending' : result.ok ? 'success' : 'error'}`} role={result.ok === null ? 'status' : result.ok ? 'status' : 'alert'}>{result.message}{result.ok === true && !result.saved && isDirty && <span className="result-next"> 测试通过后请保存。</span>}</div>}
        </section>

        <aside className="settings-side">
          <section className="card settings-summary-card">
            <div className="settings-side-title"><IconInfo size={16} /><h2>当前状态</h2></div>
            <dl className="settings-summary-list">
              <div><dt>服务商</dt><dd>{provider.label}</dd></div>
              <div><dt>模型</dt><dd title={model}>{model || '未填写'}</dd></div>
              <div><dt>API Key</dt><dd className={hasKey ? 'ok' : 'muted'}>{hasKey ? '已填写' : '未填写'}</dd></div>
              <div><dt>网络代理</dt><dd className={proxyUrl.trim() ? 'ok' : 'muted'}>{proxyUrl.trim() ? '已配置' : '直连'}</dd></div>
              <div><dt>本地保存</dt><dd>{isDirty ? '待保存' : settings.sessionOnly ? '仅本次使用' : '已同步'}</dd></div>
            </dl>
          </section>

          <section className="card help-card">
            <div className="settings-side-title"><IconLightbulb size={16} /><h2>首次配置</h2></div>
            <ol>
              <li><b>准备 Key</b><span>在通义百炼或 DeepSeek 开放平台创建 API Key。</span></li>
              <li><b>填写配置</b><span>选择服务商，确认 Base URL 和模型名。</span></li>
              <li><b>先测试再保存</b><span>测试变绿后，点击保存设置供全局工作台使用。</span></li>
            </ol>
            <p className="help-note">国内平台通常可以直接使用国内网络完成注册和充值。</p>
          </section>

          <TelemetryCard />
        </aside>
      </div>
    </div>
  )
}
