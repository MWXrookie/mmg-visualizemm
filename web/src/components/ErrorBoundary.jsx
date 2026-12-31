import React from 'react'
import { getCurrentWsId } from '../store.js'

export default class ErrorBoundary extends React.Component {
  state = { errorSummary: null }

  static getDerivedStateFromError(error) {
    const message = typeof error === 'string' ? error : error?.message
    return { errorSummary: typeof message === 'string' && message.trim() ? message : '未知错误' }
  }

  render() {
    const { errorSummary } = this.state
    if (errorSummary === null) return this.props.children

    const workspaceId = getCurrentWsId()
    return (
      <main className="error-recovery" aria-labelledby="error-recovery-title">
        <section className="card error-recovery-card">
          <h1 id="error-recovery-title">页面加载出错</h1>
          <p>请尝试重新加载，或返回首页继续使用。</p>
          <p className="error-recovery-summary" role="alert"><strong>错误摘要</strong><br />{errorSummary}</p>
          <div className="error-recovery-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              重新加载
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => {
              window.location.hash = '#/home'
              window.location.reload()
            }}>
              返回首页
            </button>
            {workspaceId && (
              <a className="btn btn-ghost" href={`/api/workspaces/${encodeURIComponent(workspaceId)}/backup`} download>
                下载工作区备份
              </a>
            )}
          </div>
          {workspaceId && <p className="hint">备份包含最近一次保存到服务端的工作区内容。</p>}
        </section>
      </main>
    )
  }
}

export class InlineErrorBoundary extends React.Component {
  state = { errorSummary: null }

  static getDerivedStateFromError(error) {
    const message = typeof error === 'string' ? error : error?.message
    return { errorSummary: typeof message === 'string' && message.trim() ? message : '组件渲染出错' }
  }

  componentDidUpdate(prevProps) {
    if (this.state.errorSummary !== null && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ errorSummary: null })
    }
  }

  render() {
    const { errorSummary } = this.state
    if (errorSummary === null) return this.props.children
    const title = this.props.title || '该区域加载出错'
    return (
      <section className="u-empty" role="alert">
        <p><strong>{title}</strong>：{errorSummary}</p>
        <button
          type="button"
          onClick={() => {
            this.setState({ errorSummary: null })
            this.props.onReset?.()
          }}
        >
          重试加载
        </button>
      </section>
    )
  }
}
