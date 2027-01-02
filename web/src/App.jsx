import { parseCardDeepLink } from './university/catalog.js'
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import MathMark from './components/MathMark.jsx'
import { persist, workspacePayload } from './lib/workspacePersistence.js'
import { useModalDismiss } from './lib/useModalDismiss.js'
import { loadSettings, loadTheme, saveTheme, getCurrentWsId, setCurrentWsId } from './store.js'
import { loadWorkspace, saveWorkspace, listWorkspaces, deleteWorkspace, exportWorkspaceBackup, importWorkspaceBackup, trackUsage } from './api.js'
import { IconSearch, IconLayers, IconBook, IconCompass, IconCode, IconHome, IconGear, IconSun, IconMoon, IconEdit, IconTrash, IconMenu, IconClose } from './components/Icons.jsx'

const Workbench = React.lazy(() => import('./pages/Workbench.jsx'))
const Modeling = React.lazy(() => import('./pages/Modeling.jsx'))
const MoAssistant = React.lazy(() => import('./components/MoAssistant.jsx'))
const Coding = React.lazy(() => import('./pages/Coding.jsx'))
const Settings = React.lazy(() => import('./pages/Settings.jsx'))
const LearningEntry = React.lazy(() => import('./pages/LearningEntry.jsx'))
const QuickOpen = React.lazy(() => import('./components/QuickOpen.jsx'))
const Method = React.lazy(() => import('./pages/Cards.jsx').then(m=>({default:m.Reader})))
const LEARN = [
  { id: 'home', label: '首页', icon: <IconHome size={17}/> },
  { id: 'university', label: '大学', icon: <IconBook size={17}/> },
  { id: 'secondary', label: '中学学习', icon: <IconLayers size={17}/> },
]
const pageLoading = <div className="page-loading" role="status">页面加载中…</div>

const VIEWS = [
  { id: 'workbench', label: '读题工作台', compactLabel: '1 读题', icon: <IconBook size={18} /> },
  { id: 'modeling', label: '建模思路梳理', compactLabel: '2 建模', icon: <IconCompass size={18} /> },
  { id: 'coding', label: '编程工作台', compactLabel: '3 编程', icon: <IconCode size={18} /> },
]

const UNIVERSITY_VIEWS = ['university', 'university/experiments']
const LEAVE_SETTINGS = '模型设置有未保存的修改，确定离开吗？离开后这些修改会丢失。'
const ENTRY_VIEWS = ['home', ...UNIVERSITY_VIEWS, 'secondary']

function getView() {
  const deepLink = parseCardDeepLink(location.hash)
  const hashView = deepLink ? deepLink.view : location.hash.replace(/^#\//, '').split('?')[0]
  if (hashView === 'examples') return 'university'
  // 中学知识卡可以用 #/secondary/<卡片 id> 直接打开，仍属于中学学习页。
  if (hashView.startsWith('secondary/')) return 'secondary'
  if (ENTRY_VIEWS.includes(hashView) || hashView === 'settings' || VIEWS.some(({ id }) => id === hashView)) return hashView
  return 'home'
}

export default function App() {
  const [{ view, visited }, setRoute] = useState(() => {
    const view = getView()
    return { view, visited: new Set([view]) }
  })
  const [settings, setSettings] = useState(null)
  const [theme, setTheme] = useState(loadTheme)
  const [collapsed, setWsCollapsed] = useState(() => !ENTRY_VIEWS.includes(getView()))
  const wsCollapsed = view !== 'settings' && collapsed
  const [lookup, setLookup] = useState(false)
  // 旧实验室深链会被 replaceState 改写成 #/university?cardId=…，改写后 hash 里已没有迁移标记。
  // 记住这次迁移提示对应的卡片，只在离开该卡片或该视图时才丢弃，避免紧随其后的 [view] effect 立刻清掉提示。
  const migratedNoticeCard = useRef((() => {
    const deep = parseCardDeepLink(location.hash)
    return deep?.redirectedFromLab ? deep.cardId : null
  })())
  const [method, setMethod] = useState(() => {
    const deep = parseCardDeepLink(location.hash)
    return deep ? {
      card: deep.cardId,
      migratedNotice: deep.redirectedFromLab,
      initialView: deep.view === 'university/experiments' && !deep.redirectedFromLab ? 'lab' : undefined,
    } : null
  })
  const [moReturn, setMoReturn] = useState(null)
  const mo = useRef(null)
  const [evidenceFocus, setEvidenceFocus] = useState(null)
  const [studyDraft, setStudyDraft] = useState(null)
  useEffect(()=>{
    function hotkey(e){
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k' && !e.isComposing && !document.querySelector('dialog[open], [aria-modal="true"]')){
        e.preventDefault()
        setLookup(true)
      }
    }
    window.addEventListener('keydown',hotkey)
    return ()=>window.removeEventListener('keydown',hotkey)
  },[])
  useEffect(() => {
    setLookup(false)
    const deep = parseCardDeepLink(location.hash)
    if (deep?.redirectedFromLab) migratedNoticeCard.current = deep.cardId
    const keepNotice = Boolean(deep && migratedNoticeCard.current && deep.cardId === migratedNoticeCard.current)
    if (!keepNotice) migratedNoticeCard.current = null
    setMethod(deep ? {
      card: deep.cardId,
      migratedNotice: Boolean(deep.redirectedFromLab) || keepNotice,
      initialView: deep.view === 'university/experiments' && !deep.redirectedFromLab ? 'lab' : undefined,
    } : null)
  }, [view])
  const [wsId, setWsId] = useState(getCurrentWsId)
  const [ws, setWs] = useState(null) // 三台共享的工作区数据（题目/附件/拆解/代码）
  const [showAllWs, setShowAllWs] = useState(false)
  const [wsQuery, setWsQuery] = useState('')
  const [wsList, setWsList] = useState([]) // 工作区列表（侧栏切换/删除用）
  const [toast, setToast] = useState('') // 全局轻提示
  const [saveState, setSaveState] = useState({ id: null, status: 'idle' })
  const [saveRetry, setSaveRetry] = useState(0)
  const [wsDialog, setWsDialog] = useState(null) // {mode:'rename'|'delete', id, title, value}
  const [backupBusy, setBackupBusy] = useState(false)
  const [workspaceCreating, setWorkspaceCreating] = useState(false)
  const workspaceCreatingRef = useRef(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const mobileMenuButton = useRef(null)
  const pendingReadingFocus = useRef(false)
  const focusReadingInput = useCallback((page) => {
    if (!page || view !== 'workbench' || !pendingReadingFocus.current) return
    pendingReadingFocus.current = false
    page.querySelector('#reading-problem-input')?.focus({ preventScroll: true })
  }, [view])

  function closeMobileMenu() {
    if (!mobileMenuOpen) return
    setMobileMenuOpen(false)
    mobileMenuButton.current?.focus()
  }

  useEffect(() => {
    const wideScreen = matchMedia('(min-width: 769px)')
    const closeOnDesktop = () => { if (wideScreen.matches) setMobileMenuOpen(false) }
    wideScreen.addEventListener('change', closeOnDesktop)
    return () => wideScreen.removeEventListener('change', closeOnDesktop)
  }, [])

  // 全局通知入口（供各页面调用：window.__notify('...')）
  useEffect(() => {
    window.__notify = (msg) => setToast(msg)
    return () => { delete window.__notify }
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const viewRef = useRef(view)
  viewRef.current = view
  const lastHashRef = useRef(typeof location !== 'undefined' ? location.hash : '')
  const settingsDirty = useRef(false)
  const wsRef = useRef(null)
  wsRef.current = ws
  const wsIdRef = useRef(wsId)
  const [loadError, setLoadError] = useState('')
  const [loadRetry, setLoadRetry] = useState(0)
  const [dialogBusy, setDialogBusy] = useState(false)
  const deleting = useRef(null)
  const writes = useRef(Promise.resolve())
  const savingId = useRef(null)
  const saved = useRef(null)
  const version = useRef(null)
  const [conflictId, setConflictId] = useState(null)
  const switchSeqRef = useRef(0)
  const backupInputRef = useRef(null)
  const wsDialogDismiss = useModalDismiss(Boolean(wsDialog), () => { if (!dialogBusy) setWsDialog(null) })

  useEffect(() => { wsIdRef.current = wsId }, [wsId])

  useEffect(() => { loadSettings().then(setSettings) }, [])
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    saveTheme(theme)
  }, [theme])

  // hash 路由
  function setView(nextView) {
    if (nextView !== 'settings') setMoReturn(null)
    if (nextView !== 'workbench') setStudyDraft(null)
    if (nextView !== 'workbench') pendingReadingFocus.current = false
    setRoute((route) => route.view === nextView ? route : {
      view: nextView,
      visited: new Set([...route.visited, nextView]),
    })
  }

  useEffect(() => {
    const onHash = () => {
      const nextHash = location.hash
      const hashChanged = nextHash !== lastHashRef.current
      lastHashRef.current = nextHash
      const v = getView()
      if (viewRef.current === 'settings' && v !== 'settings' && settingsDirty.current) {
        if (!window.confirm(LEAVE_SETTINGS)) {
          lastHashRef.current = '#/settings'
          history.replaceState(null, '', '#/settings')
          return
        }
        settingsDirty.current = false
      }
      const deep = parseCardDeepLink(location.hash)
      if (deep?.redirectedFromLab) {
        migratedNoticeCard.current = deep.cardId
        history.replaceState(null, '', '#/university?cardId=' + encodeURIComponent(deep.cardId))
      } else if (!deep || deep.cardId !== migratedNoticeCard.current) {
        migratedNoticeCard.current = null
      }
      setView(v)
      if (hashChanged) setLookup(false)
      setMobileMenuOpen(false)
      setMethod(deep ? {
        card: deep.cardId,
        migratedNotice: Boolean(deep.redirectedFromLab) || migratedNoticeCard.current === deep.cardId,
        initialView: deep.view === 'university/experiments' && !deep.redirectedFromLab ? 'lab' : undefined,
      } : null)
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  function go(v) {
    if (view === 'settings' && v !== 'settings' && settingsDirty.current) {
      if (!window.confirm(LEAVE_SETTINGS)) return
      settingsDirty.current = false
    }
    closeMobileMenu()
    const nextHash = `#/${v}`
    lastHashRef.current = nextHash
    location.hash = nextHash
    setView(v)
    setLookup(false)
    trackUsage({ workspaceId: wsIdRef.current || '', page: v, action: 'view_enter' })
  }

  function activateWorkspace(next) {
    switchSeqRef.current++
    const id = next?.id || ''
    version.current = next?.updatedAt ?? null
    setConflictId(null)
    wsIdRef.current = id
    wsRef.current = next
    setWsId(id)
    setCurrentWsId(id)
    setWs(next)
    setLoadError('')
  }

  // 恢复失败时不允许用空白内容覆盖原题。
  useEffect(() => {
    if (!wsId || wsRef.current?.id === wsId) return
    let active = true
    loadWorkspace(wsId).then(w => {
      if (!active || wsIdRef.current !== wsId || wsRef.current?.id === wsId) return
      saved.current = w
      version.current = w.updatedAt ?? null
      setWs(w)
    }).catch(error => {
      if (active && wsIdRef.current === wsId && !wsRef.current) setLoadError(error.message)
    })
    return () => { active = false }
  }, [wsId, loadRetry])

  // 串行提交，避免网络延迟造成旧版本后到。失败后仍允许重试。
  function enqueue(write) {
    const task = writes.current.then(write)
    writes.current = task.catch(() => {})
    return task
  }

  function saveSnapshot(snapshot) {
    return enqueue(async () => {
      // 排队后再读版本，连续输入时沿用上一次写入返回的版本。
      if (snapshot.id !== wsIdRef.current) return
      if (snapshot === saved.current) return
      let updatedAt
      savingId.current = snapshot.id
      try {
        updatedAt = await persist(snapshot, version.current)
      } catch (error) {
        if (error.status === 409 && snapshot.id === wsIdRef.current) setConflictId(snapshot.id)
        throw error
      } finally {
        savingId.current = null
      }
      if (snapshot.id !== wsIdRef.current) return
      version.current = updatedAt ?? version.current
      saved.current = snapshot
      setWsList(list => {
        const item = list.find(w => w.id === snapshot.id)
        return [{ ...item, id: snapshot.id, title: snapshot.title, updatedAt }, ...list.filter(w => w.id !== snapshot.id)]
      })
    })
  }

  async function flushWorkspace() {
    let snapshot
    do {
      snapshot = wsRef.current
      if (!snapshot || deleting.current === snapshot.id) return
      if (snapshot.attachments?.some(a => a.status === 'parsing')) throw new Error('附件正在解析，请稍后重试')
      await saveSnapshot(snapshot)
    } while (snapshot !== wsRef.current)
  }

  // 首次获得工作区 id 或附件发生变化时立即安排保存，普通编辑防抖 800ms。
  const lastWorkspace = useRef(null)
  useEffect(() => {
    const previous = lastWorkspace.current
    lastWorkspace.current = ws
    if (!ws?.id) return
    const delay = previous?.id === ws.id && previous.attachments === ws.attachments ? 800 : 0
    if (saved.current === ws) {
      setSaveState({ id: ws.id, status: 'saved' })
      return
    }
    let current = true
    setSaveState({ id: ws.id, status: 'pending' })
    const t = setTimeout(async () => {
      if (deleting.current === ws.id || wsRef.current !== ws) return
      setSaveState({ id: ws.id, status: 'saving' })
      try {
        await saveSnapshot(ws)
        if (!current) return
        setSaveState({ id: ws.id, status: 'saved' })
        setToast((previous) => previous === '思路卡片修改已应用，正在保存…' ? '思路卡片已保存到工作区' : previous)
      } catch (error) {
        console.warn('[persist] 保存失败：', error)
        if (current) setSaveState({ id: ws.id, status: 'error' })
      }
    }, delay)
    // A late acknowledgement must not describe a newer revision or another workspace.
    return () => { current = false; clearTimeout(t) }
  }, [ws, saveRetry])

  // 未确认时让用户有机会留在页面。不要在另一次写入尚未返回时用旧版本抢写。
  useEffect(() => {
    const pending = () => {
      const current = wsRef.current
      return current && current !== saved.current && deleting.current !== current.id ? current : null
    }
    const warn = event => {
      if (!pending()) return
      event.preventDefault()
      event.returnValue = ''
    }
    const flush = event => {
      const current = pending()
      if (!event.persisted && current && savingId.current !== current.id && conflictId !== current.id) {
        persist(current, version.current, true)
      }
    }
    addEventListener('beforeunload', warn)
    addEventListener('pagehide', flush)
    return () => {
      removeEventListener('beforeunload', warn)
      removeEventListener('pagehide', flush)
    }
  }, [conflictId])

  // 服务端支持按指定 ID 新建，首次输入即分配 ID，多次更新直接合并到同一份状态。
  function ensureWorkspace() {
    if (!wsIdRef.current) {
      const bytes = crypto.getRandomValues(new Uint8Array(8))
      const suffix = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
      activateWorkspace({ id: 'ws-' + Date.now() + '-' + suffix, title: '未命名题目' })
    }
    return wsIdRef.current
  }

  function patchWs(patch) {
    const id = ensureWorkspace()
    const prev = wsRef.current
    if (prev?.id !== id) return
    const next = { ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) }
    wsRef.current = next
    setWs(next)
  }

  /** 仅当写回时工作区仍是发起时的那个 id，才应用 patch。 */
  function patchWsAt(sourceWsId, patch) {
    if (sourceWsId && sourceWsId !== wsIdRef.current) return
    patchWs(patch)
  }

  /** 新建空白工作区 */
  async function newWorkspace() {
    if (workspaceCreatingRef.current || backupBusy) return false
    workspaceCreatingRef.current = true
    const trigger = document.activeElement
    setWorkspaceCreating(true)
    setToast('')
    try {
      switchSeqRef.current++
      await flushWorkspace()
      const r = await saveWorkspace({ title: '未命名题目', expectedUpdatedAt: null })
      if (!r.id) throw new Error('新建失败，未收到工作区编号')
      if (wsRef.current !== saved.current) await flushWorkspace()
      const next = { id: r.id, title: '未命名题目', updatedAt: r.updatedAt }
      saved.current = next
      activateWorkspace(next)
      refreshWsList()
      window.__notify?.('已新建工作区')
      return true
    } catch (error) {
      window.__notify?.(error.message || '新建失败，请重试')
      return false
    } finally {
      workspaceCreatingRef.current = false
      setWorkspaceCreating(false)
      requestAnimationFrame(() => {
        if (document.activeElement === document.body && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
      })
    }
  }

  /** 重命名工作区 */
  function openRenameWs(w) {
    setWsDialog({ mode: 'rename', id: w.id, updatedAt: w.updatedAt, title: w.title || '未命名题目', value: w.title || '' })
  }

  function openDeleteWs(w) {
    setWsDialog({ mode: 'delete', id: w.id, updatedAt: w.updatedAt, title: w.title || '未命名题目' })
  }

  async function saveConflictCopy() {
    const current = wsRef.current
    if (backupBusy || !current || conflictId !== current.id) return
    setBackupBusy(true)
    try {
      const result = await importWorkspaceBackup({
        format: 'mmg-workspace-backup', schemaVersion: 2,
        workspace: { ...workspacePayload(current), thoughtBoard: current.thoughtBoard ?? null,
          title: (current.title || '未命名题目').slice(0, 190) + '（本页副本）' },
      })
      if (wsRef.current !== current) {
        refreshWsList()
        setToast('已保存副本，当前内容又有变更，请再次保存')
        return
      }
      saved.current = result.workspace
      activateWorkspace(result.workspace)
      setToast('本页修改已另存，原工作区未改动')
    } catch (error) {
      setToast(error.message || '副本保存失败，请重试')
    } finally {
      setBackupBusy(false)
    }
  }

  async function exportCurrentWorkspace() {
    const current = wsRef.current
    if (!current?.id) {
      window.__notify?.('当前没有可导出的工作区')
      return
    }
    setBackupBusy(true)
    try {
      // 先显式保存最新状态，避免导出尚在 800ms 防抖队列中的旧版本。
      await flushWorkspace()
      const backup = await exportWorkspaceBackup(current.id)
      const blob = new Blob([JSON.stringify(backup)], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      const safeTitle = (current.title || '未命名工作区')
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
        .slice(0, 60)
      anchor.href = url
      anchor.download = `${safeTitle || 'MMG工作区'}.mmg-workspace.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
      window.__notify?.('工作区备份已导出')
    } catch (e) {
      window.__notify?.(e.message || '导出失败')
    } finally {
      setBackupBusy(false)
    }
  }

  async function importWorkspaceFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBackupBusy(true)
    try {
      if (file.size > 100 * 1024 * 1024) {
        throw new Error('备份文件过大：请控制在 100MB 以内')
      }
      let backup
      try {
        backup = JSON.parse(await file.text())
      } catch {
        throw new Error('无法读取备份：文件不是有效 JSON')
      }
      switchSeqRef.current++
      await flushWorkspace()
      const result = await importWorkspaceBackup(backup)
      if (wsRef.current !== saved.current) await flushWorkspace()
      saved.current = result.workspace
      activateWorkspace(result.workspace)
      await refreshWsList()
      window.__notify?.('已导入为新工作区，原数据未被覆盖')
    } catch (e) {
      window.__notify?.(e.message || '导入失败')
    } finally {
      setBackupBusy(false)
    }
  }

  async function submitWsDialog() {
    if (!wsDialog || dialogBusy) return
    setDialogBusy(true)
    const dialogVersion = () => wsDialog.id === wsIdRef.current ? version.current : wsDialog.updatedAt
    switchSeqRef.current++
    try {
      if (wsDialog.mode === 'rename') {
        const name = (wsDialog.value || '').trim()
        if (!name) return
        await enqueue(async () => {
          const result = await saveWorkspace({ id: wsDialog.id, title: name, expectedUpdatedAt: dialogVersion() })
          if (wsDialog.id === wsIdRef.current) version.current = result.updatedAt
        })
        if (wsDialog.id === wsIdRef.current) patchWs({ title: name })
        refreshWsList()
        window.__notify?.('已重命名')
        setWsDialog(null)
        return
      }
      deleting.current = wsDialog.id
      await enqueue(() => deleteWorkspace(wsDialog.id, dialogVersion()))
      if (wsIdRef.current === wsDialog.id) {
        activateWorkspace(null)
        if (!await newWorkspace()) {
          setWsDialog(null)
          setToast('已删除工作区，未能创建空白工作区，请重试')
          return
        }
      }
      refreshWsList()
      window.__notify?.('已删除工作区')
      setWsDialog(null)
    } catch (e) {
      refreshWsList()
      setWsDialog(prev => prev && ({ ...prev, error: e.message || '操作失败' }))
      if (deleting.current === wsIdRef.current) setSaveRetry(n => n + 1)
    } finally {
      deleting.current = null
      setDialogBusy(false)
    }
  }

  // 工作区列表：挂载与当前工作区变化时刷新（新建/切换/删除后保持最新）
  const listSeq = useRef(0)
  const refreshWsList = () => {
    const seq = ++listSeq.current
    return listWorkspaces().then(list => {
      if (seq === listSeq.current) setWsList(list)
    }).catch(() => setToast('工作区列表加载失败，请刷新重试'))
  }
  useEffect(() => { refreshWsList() }, [wsId]) // eslint-disable-line react-hooks/exhaustive-deps

  /** 目标读取成功后再提交切换，保留等待期间输入的修改。 */
  async function switchWs(id) {
    if (!id || workspaceCreatingRef.current || dialogBusy || backupBusy) return false
    const sequence = ++switchSeqRef.current
    if (id === wsRef.current?.id) { setToast(''); return true }
    setToast('正在保存并切换工作区…')
    try {
      const target = await loadWorkspace(id)
      if (sequence !== switchSeqRef.current) return false
      await flushWorkspace()
      if (sequence !== switchSeqRef.current) return false
      saved.current = target
      activateWorkspace(target)
      setToast('')
      return true
    } catch (error) {
      if (sequence === switchSeqRef.current) setToast(error.message + '，仍留在当前工作区，请重试切换')
      return false
    }
  }

  async function startLearning() {
    if (await newWorkspace() && ENTRY_VIEWS.includes(getView())) {
      pendingReadingFocus.current = true
      go('workbench')
    }
  }

  async function resumeLearning(id) {
    if (await switchWs(id) && ENTRY_VIEWS.includes(getView())) go('workbench')
  }

  if (!settings) {
    return <div className="app-shell"><div style={{ padding: 40, color: 'var(--muted)' }}>加载本地设置…</div></div>
  }

  const pageProps = {
    askMo: (quote, question) => mo.current?.open(quote, question),
    minimizeMo: () => mo.current?.minimize(),
    settings,
    ws,
    patchWs,
    patchWsAt,
    ensureWorkspace,
    saveStatus: saveState.id === ws?.id ? saveState.status : 'idle',
    onExpandSidebar: () => setWsCollapsed(false),
  }
  const isEntry = ENTRY_VIEWS.includes(view)
  const isLearnActive = (id) => id === 'university' ? UNIVERSITY_VIEWS.includes(view) : view === id
  // Only the loaded problem is a destination. A recent item may be a different workspace.
  const studyTarget = ws?.id === wsId && ws?.problemText?.trim() && view !== 'secondary' ? {
    title: ws.title || ws.problemText.trim().split('\n')[0],
    returnToProblem: () => go('workbench'),
    preview(card) {
      setStudyDraft({ workspaceId: ws.id, card })
      go('workbench')
    },
  } : null
  const resumeWorkspace = wsList.find((item) => item.id === wsId) || wsList[0]
  const recentWs = resumeWorkspace
    ? [resumeWorkspace, ...wsList.filter(w => w.id !== resumeWorkspace.id).slice(0, isEntry ? 2 : 3)]
    : []
  const visibleWs = showAllWs
    ? wsList.filter(w => (w.title || '未命名题目').toLowerCase().includes(wsQuery.trim().toLowerCase()))
    : recentWs
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduceMotion) {
      setTheme(next)
      return
    }
    if (typeof document.startViewTransition === 'function') {
      document.documentElement.classList.add('theme-vt')
      const transition = document.startViewTransition(() => {
        document.documentElement.setAttribute('data-theme', next)
        setTheme(next)
      })
      transition.finished.finally(() => {
        document.documentElement.classList.remove('theme-vt')
      })
      return
    }
    document.documentElement.classList.add('theme-transitioning')
    setTheme(next)
    window.setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 420)
  }

  return (
    <div className={`app-shell ${isEntry ? 'learning-shell' : ''} ${wsCollapsed ? 'rail-only' : ''}`}>
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-menu-open' : ''}`} onKeyDown={(event) => {
        if (event.key === 'Escape' && mobileMenuOpen) {
          event.preventDefault()
          closeMobileMenu()
        }
      }}>
        <button ref={mobileMenuButton} type="button" className="mobile-menu-toggle" aria-expanded={mobileMenuOpen} aria-controls="sidebar-tools" onClick={() => setMobileMenuOpen((open) => !open)}>
          {mobileMenuOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
          <span>工作区与设置</span>
          <span className="mobile-workspace-title">{ws?.title || '未命名题目'}</span>
        </button>
        <div className="sb-brand">
          <div className="sb-logo"><MathMark /></div>
          {!wsCollapsed && <span className="sb-name">MMG · 工作台</span>}
          {view !== 'settings' && (
            <button
              type="button"
              className="sb-collapse-btn"
              onClick={() => setWsCollapsed((collapsed) => !collapsed)}
              title={wsCollapsed ? '展开工作区侧栏' : '收起工作区侧栏'}
              aria-label={wsCollapsed ? '展开工作区侧栏' : '收起工作区侧栏'}
              aria-expanded={!wsCollapsed}
            >
              <IconMenu size={15} />
            </button>
          )}
        </div>
        <div className="desk-links">
          <button className="nav-item" onClick={()=>setLookup(true)} aria-label="快速打开" title="快速打开 (Ctrl+K)">
            <span className="ic"><IconSearch size={17}/></span>
            {!wsCollapsed && <>快速打开<kbd>Ctrl K</kbd></>}
          </button>
          {LEARN.map(page=><button key={page.id} className={'nav-item'+(isLearnActive(page.id)?' active':'')}
            onClick={()=>go(page.id)} aria-current={isLearnActive(page.id)?'page':undefined} title={page.label} aria-label={page.id==='university'&&!isEntry?'返回大学生学习入口':page.label}>
            <span className="ic">{page.icon}</span>{!wsCollapsed && page.label}
          </button>)}
        </div>
        {!wsCollapsed && <div className="sb-section sb-function-label">建模工具</div>}
        <nav className="sb-nav" aria-label="主要功能">
          {VIEWS.map((v) => (
            <button key={v.id} data-view={v.id} className={`nav-item ${view === v.id ? 'active' : ''}`} onClick={() => go(v.id)} title={v.label} aria-label={v.label} aria-current={view === v.id ? 'page' : undefined}>
              <span className="ic">{v.icon}</span>
              {!wsCollapsed && <span className="nav-full-label">{v.label}</span>}
              {wsCollapsed && <span className="nav-rail-label" aria-hidden="true">{v.compactLabel.replace(/^\d\s/, '')}</span>}
              <span className="nav-compact-label">{v.compactLabel}</span>
            </button>
          ))}
        </nav>
        <div id="sidebar-tools" className="sidebar-tools">
          {(!wsCollapsed || mobileMenuOpen) && <>
            <div className="sb-section sb-ws-heading">
              <span>{showAllWs ? '全部工作区' : isEntry ? '最近工作区' : '工作区'}</span>
              {(showAllWs || wsList.length > recentWs.length) && (
                <button aria-expanded={showAllWs} aria-controls="ws-items" onClick={() => {
                  setShowAllWs(!showAllWs)
                  setWsQuery('')
                }}>{showAllWs ? '收起' : '全部 ' + wsList.length}</button>
              )}
            </div>
            {showAllWs && <input type="search" className="sb-ws-search" aria-label="搜索工作区" placeholder="搜索题目名称" value={wsQuery} onChange={e => setWsQuery(e.target.value)} />}
            <div className="sb-ws-list" id="ws-items" key={String(showAllWs)}>
              {visibleWs.length === 0 && <div className="sb-ws-empty">{wsList.length ? '没有匹配的题目' : '暂无工作区'}</div>}
              {visibleWs.map((w) => (
                <div key={w.id} className={`sb-ws-item ${wsId === w.id ? 'active' : ''}`}>
                  <button className="sb-ws-main" aria-label={w.title || '未命名题目'} aria-description={w.updatedAt ? new Date(w.updatedAt).toLocaleString('zh-CN') : undefined} disabled={workspaceCreating || backupBusy} onClick={() => { resumeLearning(w.id); closeMobileMenu() }} title={w.title || '未命名题目'} aria-current={wsId === w.id ? 'true' : undefined}>
                    <span className="sb-ws-title">{w.title || '未命名题目'}
                      {w.updatedAt && <small>{new Date(w.updatedAt).toLocaleString('zh-CN', {
                        month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
                      })}</small>}
                    </span>
                  </button>
                  <div className="sb-ws-actions">
                    <button className="sb-ws-act" disabled={workspaceCreating || backupBusy} onClick={() => openRenameWs(w)} title="重命名工作区"><IconEdit size={13} /></button>
                    <button className="sb-ws-act danger" disabled={workspaceCreating || backupBusy} onClick={() => openDeleteWs(w)} title="删除工作区"><IconTrash size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="sb-ws-controls">
              <button className="sb-ws-new" disabled={workspaceCreating || backupBusy} onClick={() => { startLearning(); closeMobileMenu() }}>＋ 新建工作区</button>
              <div className="sb-ws-backup">
                <button className="sb-ws-tool" onClick={exportCurrentWorkspace} disabled={workspaceCreating || backupBusy || !ws}>
                  导出当前
                </button>
                <button className="sb-ws-tool" onClick={() => backupInputRef.current?.click()} disabled={workspaceCreating || backupBusy}>
                  {backupBusy ? '处理中…' : '导入备份'}
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={importWorkspaceFile}
                  hidden
                />
              </div>
            </div>
          </>}
          <div className="sb-foot">
            <button className="nav-item desk-return" onClick={() => go('university')} title="返回大学生学习入口" aria-label="返回大学生学习入口">
              <span className="ic"><IconHome size={18} /></span>
              {wsCollapsed && !mobileMenuOpen ? <span className="nav-rail-label" aria-hidden="true">入口</span> : '学习入口'}
            </button>
            <button className={`nav-item ${view === 'settings' ? 'active' : ''}`} onClick={() => go('settings')} title="模型设置" aria-current={view === 'settings' ? 'page' : undefined}>
              <span className="ic"><IconGear size={18} /></span>
              {wsCollapsed && !mobileMenuOpen && <span className="nav-rail-label" aria-hidden="true">设置</span>}
              {(!wsCollapsed || mobileMenuOpen) && '模型设置'}
            </button>
            <button
              className="nav-item"
              onClick={toggleTheme}
              title={theme === 'dark' ? '切换浅色' : '切换深色'}
            >
              <span className="ic">{theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}</span>
              {wsCollapsed && !mobileMenuOpen && <span className="nav-rail-label" aria-hidden="true">外观</span>}
              {(!wsCollapsed || mobileMenuOpen) && (theme === 'dark' ? '浅色模式' : '深色模式')}
            </button>
          </div>
        </div>
      </aside>
      <Suspense fallback={null}>
        {lookup && <QuickOpen pages={[...LEARN.map(page => page.id === 'university' ? { ...page, label: '大学学习' } : page),{id:'university/experiments',label:'大学实验'},...VIEWS,{id:'settings',label:'模型设置'}]} workspaces={wsList}
          close={()=>setLookup(false)} select={item=>{
            setLookup(false)
            if(item.type==='工作区') resumeLearning(item.id)
            else if(item.type==='大学方法'||item.type==='探索实验') setMethod(item.id)
            else go(item.id)
          }}/>}
        {method && <Method
          key={`${method.card || method}-${method.initialView || 'default'}`}
          initial={method.card || method}
          initialView={method.initialView}
          initialAction={method.action ? method : null}
          migratedNotice={Boolean(method.migratedNotice)}
          scope={method.action || method.initialView === 'lab' ? 'experiment' : 'study'}
          studyTarget={studyTarget}
          onClose={()=>{ migratedNoticeCard.current = null; setMethod(null) }} />}
      </Suspense>
      <main className="content" inert={workspaceCreating || backupBusy ? '' : undefined} aria-busy={workspaceCreating || backupBusy} style={{ minWidth: 0, overflow: 'hidden' }}>
        <Suspense fallback={pageLoading}>
          {isEntry && <LearningEntry onLookup={()=>setLookup(true)} view={view} theme={theme} onToggleTheme={toggleTheme} resumeWorkspace={resumeWorkspace} onStart={startLearning} onResume={resumeLearning} studyTarget={studyTarget} />}
        </Suspense>
        {wsId && !ws && VIEWS.some(item => item.id === view) && (
          <div className="page-loading" role="status">
            {loadError || '正在读取工作区…'}
            {loadError && <button className="btn btn-primary" onClick={() => {
              setLoadError('')
              setLoadRetry(n => n + 1)
            }}>重新加载工作区</button>}
          </div>
        )}
        {(!wsId || ws) && <>
          {/* 工作台首次进入时加载，切页后保留已挂载的状态。 */}
          <Suspense fallback={view === 'workbench' ? pageLoading : null}>
            <div ref={focusReadingInput} className={`page-view ${view === 'workbench' ? 'active' : ''}`}>
              {visited.has('workbench') && <Workbench {...pageProps} workspaceCreating={workspaceCreating} onNewWorkspace={() => newWorkspace()}
                studyDraft={view === 'workbench' ? studyDraft : null} consumeDraft={setStudyDraft} />}
            </div>
          </Suspense>
          <div className={`page-view ${view === 'modeling' ? 'active' : ''}`}>
            <Suspense fallback={pageLoading}>
              {visited.has('modeling') && <Modeling {...pageProps} evidenceFocus={view === 'modeling' ? evidenceFocus : null} clearEvidenceFocus={setEvidenceFocus} />}
            </Suspense>
          </div>
          <div className={`page-view ${view === 'coding' ? 'active' : ''}`}>
            <Suspense fallback={pageLoading}>
              {visited.has('coding') && <Coding {...pageProps} active={view === 'coding'} />}
            </Suspense>
          </div>
        </>}
        <Suspense fallback={pageLoading}>
          {view === 'settings' && <Settings settings={settings} setSettings={setSettings} onDirtyChange={(dirty) => { settingsDirty.current = dirty }}
            returnToMo={moReturn ? () => go(moReturn) : null} />}
        </Suspense>
      </main>
      <Suspense fallback={null}>
        {!['home', 'secondary'].includes(view) && (!wsId || ws?.id === wsId) && <MoAssistant key={wsId || 'study'} ref={mo}
          {...pageProps} view={view} blocked={!!(lookup || workspaceCreating || backupBusy || mobileMenuOpen || wsDialog)}
          navigate={go} configure={() => { setMoReturn(view); go('settings') }}
          openCard={setMethod} onLocate={receipt => { setEvidenceFocus(receipt); go('modeling') }} />}
      </Suspense>
      {workspaceCreating ? <div className="toast" role="status">正在创建新工作区，请稍候…</div>
        : conflictId && conflictId === ws?.id
          ? <div className="toast save-error" role="alert">
              <span>其他页面已修改或删除此题，本页修改尚未保存。{toast}</span>
              <button type="button" disabled={backupBusy} onClick={saveConflictCopy}>另存为副本</button>
              <button type="button" disabled={backupBusy} onClick={() => {
                if (!window.confirm('放弃本页未保存的修改并重新读取原工作区？')) return
                saved.current = wsRef.current
                setCurrentWsId(ws.id)
                location.reload()
              }}>放弃并重载</button>
            </div>
        : saveState.id === ws?.id && saveState.status === 'error'
          ? <div className="toast save-error" role="status"><span>工作区保存失败，当前修改仍保留</span><button type="button" onClick={() => setSaveRetry((count) => count + 1)}>重试保存</button></div>
          : toast && <div className="toast" role="status">{toast}</div>}
      {wsDialog && (
        <div className="scrim" {...wsDialogDismiss}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ws-dialog-title" onClick={(e) => e.stopPropagation()}>
            {wsDialog.mode === 'rename' ? (
              <>
                <h2 id="ws-dialog-title">重命名工作区</h2>
                <p className="sub">给这个工作区换个更好认的名字。</p>
                <input
                  className="bk-input"
                  value={wsDialog.value}
                  onChange={(e) => setWsDialog((prev) => (prev ? { ...prev, value: e.target.value } : prev))}
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) submitWsDialog() }}
                  placeholder="输入名称"
                  style={{ width: '100%' }}
                />
              </>
            ) : (
              <>
                <h2 id="ws-dialog-title">删除工作区</h2>
                <p className="sub">确定删除「{wsDialog.title}」吗？这个工作区会从列表中移除。</p>
                <div className="hint">这一步无法撤销。</div>
              </>
            )}
            {wsDialog.error && <p className="alert error" role="alert">{wsDialog.error}</p>}
            <div className="sheet-actions">
              <button className="btn btn-ghost" disabled={dialogBusy} onClick={() => setWsDialog(null)}>取消</button>
              <button className={`btn ${wsDialog.mode === 'delete' ? 'btn-danger' : 'btn-primary'}`} disabled={dialogBusy || (wsDialog.mode === 'rename' && !wsDialog.value?.trim())} onClick={submitWsDialog}>
                {wsDialog.mode === 'delete' ? '删除' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
