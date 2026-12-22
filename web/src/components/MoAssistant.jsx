import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { chat, streamChat } from '../api.js'
import { CARD_BY_ID, findConcepts } from '../university/catalog.js'
import { moTables } from '../lib/moData.js'
import { localTutor } from '../lib/moLocalTutor.js'
import { chartStatistics } from '../lib/moStatistics.js'
import { emptyThread, localResult, moPrompt, needsDirections, moDestination, restoreThreads, serializeThreads } from '../lib/moConversation.js'
import { auditSummary, prepareTableTask, tableTask } from '../lib/moTask.js'
import { understandExperiment, dispatchExperiment } from '../lib/moExperiment.js'
import { labTools } from '../lib/moLabTools.js'
import { interpretationTarget, interpreterPrompt, interpretedPlan } from '../lib/moInterpret.js'
import { useMoReminderMode } from './MoReminder.jsx'
import { MoColumns, MoResult, chartReference, fromTables, withPreview } from './MoTools.jsx'
import { useMoWindow } from './moWindow.js'
import { IconPlus, IconSearch, IconSend, IconMessage, IconChevronRight, IconClose, IconTrash, IconEdit } from './Icons.jsx'
import MD from './MD.jsx'
import './mo.css'

const historyPreference = 'mmg_mo_history_enabled'
function historyEnabled() {
  try { return localStorage.getItem(historyPreference) !== 'off' } catch { return false }
}

function History({ threads, enabled, toggle, select, update, back }) {
  const [query, setQuery] = useState('')
  const list = threads.filter(t => [t.title, ...t.messages.map(m => m.text)].some(s => s.toLowerCase().includes(query.trim().toLowerCase())))
  return <div className="mo-history">
    <div className="mo-row"><strong>最近会话</strong><button onClick={back}>返回</button></div>
    <input type="search" aria-label="搜索会话" placeholder="搜索标题和消息" value={query} onChange={e => setQuery(e.target.value)} />
    <div className="mo-list">
      {!list.length && <p>{threads.length || query.trim() ? '没有匹配的本地会话。' : '还没有保存的会话。'}</p>}
      {list.map(t => <div key={t.id} className="mo-row">
        <button className="mo-item" onClick={() => select(t)}>{t.title}</button>
        <button aria-label="重命名会话" onClick={() => {
          const title = window.prompt('会话名称', t.title)?.trim()
          if (title) update(threads.map(r => r === t ? { ...t, title: title.slice(0, 80) } : r))
        }}><IconEdit size={15}/></button>
        <button aria-label="删除会话" onClick={() => {
          if (window.confirm('删除这段会话和引用？已经写入思路树的卡片会保留。')) update(threads.filter(r => r !== t))
        }}><IconTrash size={15}/></button>
      </div>)}
    </div>
    <div className="mo-row"><label><input type="checkbox" checked={enabled} onChange={toggle}/> 在本机保存新对话</label>
      <button disabled={!threads.length} onClick={() => {
        if (window.confirm('清空此处的所有聊天记录？已经写入思路树的卡片会保留。')) update([])
      }}>清空历史</button></div>
    <small>只显示当前工作区的会话。关闭保存不会删除旧记录。</small>
  </div>
}

const MoAssistant = forwardRef(function MoAssistant({ view, settings, ws, blocked, patchWsAt, saveStatus, openCard, onLocate, configure, navigate }, ref) {
  const storageKey = 'mmg_mo_v1:' + (ws?.id || 'study')
  const [threads, setThreads] = useState(() => restoreThreads(storageKey))
  const [enabled, setEnabled] = useState(historyEnabled)
  const [main, setMain] = useState(emptyThread)
  const [branch, setBranch] = useState(null)
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState(false)
  const [tools, setTools] = useState(false)
  const [columns, setColumns] = useState({})
  const [pending, setPending] = useState(null)
  const [review, setReview] = useState(null)
  const [proposal, setProposal] = useState(null)
  const [catalog, setCatalog] = useState(false)
  const [exampleDraft, setExampleDraft] = useState(null)
  const [reminderMode, setReminderMode] = useMoReminderMode()
  const [busy, setBusy] = useState(false)
  const [partial, setPartial] = useState('')
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState('')
  const request = useRef(null)
  const input = useRef(null)
  const log = useRef(null)
  const trigger = useRef(null)
  const previousView = useRef(view)
  const tables = useMemo(() => moTables(ws?.attachments), [ws?.attachments])
  const active = branch || main
  const setActive = branch ? setBranch : setMain
  const messages = active.messages
  const draft = active.draft || ''
  const quote = active.quote
  const visible = !blocked && view !== 'settings'
  const screen = useMoWindow({ view, enabled: visible && (view !== 'modeling' || open), open, pick: show, minimize })
  const {article} = screen
  const cardId = article?.dataset.moCard
  const currentLab = labTools[cardId]
  const questionExamples = view === 'coding'
    ? ['解释这段代码', '怎样核对计算结果？', '查一下残差']
    : view === 'workbench' || view === 'modeling'
      ? ['如何从题目中识别约束？', '查一下标准差', '给我一些思考提示']
      : ['查一下残差', '打开方差与标准差实验', '带我学遗传算法']
  const locked = busy || !!pending || !!review || !!proposal
  useEffect(() => {
    setCatalog(false)
    setProposal(null)
    setExampleDraft(null)
  }, [view, screen.reader, cardId, active.id])

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (view === 'modeling' && previousView.current !== 'settings') setOpen(false)
    previousView.current = view
  }, [view])
  useEffect(() => {
    if (open && visible && !history) input.current?.focus({ preventScroll: true })
  }, [open, visible, history, branch?.id, main.id, screen.reader])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages.length, partial, open, history, pending, tools])
  useEffect(() => {
    if (!enabled || main.private || !main.messages.length || main.messages.at(-1).role === 'user') return
    const row = { id: main.id, title: main.title || main.messages[0].text.slice(0, 36), messages: main.messages }
    save([row, ...threads.filter(t => t.id !== main.id)])
  }, [main.messages, main.id])

  function save(rows) {
    setThreads(rows)
    try {
      localStorage.setItem(storageKey, serializeThreads(rows))
      setStorageError('')
    } catch { setStorageError('本机存储不可用或已满，会话变更未保存。') }
  }
  function editList(rows) {
    const updated = rows.find(t => t.id === main.id)
    if (updated) setMain({ ...main, title: updated.title })
    else if (threads.some(t => t.id === main.id)) setMain(emptyThread())
    save(rows)
  }
  function selectThread(row) {
    setMain(row); setTools(false); setHistory(false); setColumns({}); setNotice(''); setExampleDraft(null)
  }
  function minimize() {
    setOpen(false)
    screen.clear()
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }))
  }
  function show(raw, question) {
    setOpen(true); setHistory(false); setNotice('')
    if (!raw && !question) return
    screen.clear()
    window.getSelection()?.removeAllRanges()
    if (locked) { setNotice('请先完成或停止当前请求，再加入引用。'); return }
    const selection = raw && { ...raw, text: raw.text.length > 1800 ? raw.text.slice(0, 1799) + '…' : raw.text }
    const data = { quote: selection, ...(question ? { draft: question } : {}) }
    if (!branch && (!open || history)) {
      setBranch({ ...emptyThread(), ...data })
      setTools(false); setColumns({})
    }
    else setActive(current => ({ ...current, ...data }))
    if (selection?.tableKey) {
      const [group, value] = selection.columns || []
      setColumns({ key: selection.tableKey, group, value })
      setTools(true)
    }
    if (question) setPending({ question, quote: selection, problem: ws?.problemText, fromTree: true })
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
  }
  useImperativeHandle(ref, () => ({ open: show, minimize }))
  function stop() {
    request.current?.abort()
    request.current = null
    setBusy(false); setPartial('')
  }
  function finishBranch(keep) {
    stop()
    if (keep) setMain(prev => ({ ...prev, private: prev.private || !enabled, messages: [...prev.messages, ...branch.messages],
      quote: branch.quote || prev.quote, draft: prev.draft || branch.draft }))
    setProposal(null); setReview(null); setPending(null); setTools(false); setColumns({}); setBranch(null); setNotice(''); setExampleDraft(null)
    if (!keep) minimize()
  }
  function append(...items) {
    setActive(current => ({ ...current, private: current.private || !enabled, messages: [...current.messages, ...items] }))
  }
  function answer(text, other = {}) { append({ role: 'assistant', text, ...other }) }

  async function explain(turn, permission) {
    if (!settings.apiKey) {
      const local = localTutor({ ...turn, history: turn.history || messages, permission })
      if (local) append({role:'assistant', ...local})
      else answer('本机知识卡无法可靠回答这次提问。连接文字模型后可以重试，也可以查方法、输入算式或选取表格绘图。', { tag:'本机模式' })
      return
    }
    const ctrl = new AbortController()
    request.current = ctrl
    setBusy(true)
    const references = findConcepts(turn.question + '\n' + (turn.quote?.text || '')).slice(0, 2)
      .map(id => CARD_BY_ID.get(id)).map(card => card.title + '：' + card.definition).join('\n')
    const prompt = moPrompt({ ...turn, history: turn.history || messages, permission, references })
    try {
      let result = ''
      try {
        result = await streamChat(settings, prompt, { signal: ctrl.signal, onDelta: value => {
          if (!ctrl.signal.aborted) setPartial(value)
        } })
      } catch (error) {
        if (ctrl.signal.aborted || ![404,405,501].includes(error.status)) throw error
        result = (await chat(settings, prompt, { signal: ctrl.signal })).content
      }
      if (!ctrl.signal.aborted && !result?.trim()) throw new Error('空响应')
      if (!ctrl.signal.aborted) answer(result.trim(), { tag: permission === 'directions' ? '本次已批准方向' : '小墨' })
    } catch (err) {
      if (!ctrl.signal.aborted) {
        const reason = /401|API Key|鉴权/.test(err.message) ? '请核对密钥和服务商。' :
          /额度|余额|429|402/.test(err.message) ? '请核对服务商额度。' : '请检查模型设置或网络。'
        setNotice('文字模型未能回复。' + reason + '可重新发送，本次批准不会沿用。')
        setActive(t => {
          const last = t.messages.at(-1)
          const retry = last?.role === 'user' && last.text === turn.question && !t.draft
          return { ...t, messages: retry ? t.messages.slice(0,-1) : t.messages,
            draft: retry ? turn.question : t.draft, quote: t.quote || turn.quote }
        })
      }
    } finally {
      if (request.current === ctrl) stop()
    }
  }
  function approve(permission) {
    const turn = pending
    setPending(null)
    if (turn.fromTree) {
      append({ role: 'user', text: turn.question, quote: turn.quote })
      setActive(t => ({ ...t, draft: '', quote: null }))
    }
    if (permission === 'skip') return answer('已跳过解题方向。')
    if (turn.problem !== ws?.problemText) return answer('题干已变化，请重新提问。')
    if (turn.chart) {
      try { fromTables(tables, chartReference(turn.chart)) }
      catch { return answer('原表已变化，请重新绘图并核对后再提问。') }
    }
    explain(turn, permission)
  }

  function finishTable(turn, result, task) {
    const { chart, count, rejected } = result
    const { question, quote } = turn
    setReview(null)
    setActive(t => ({ ...t, draft:'', quote:null }))
    append({ role:'user', text:question, quote })
    const checkOnly = task.audit && !task.plot && !task.metrics && !task.write
    if (checkOnly) answer(auditSummary(result), { tag:'本机核对' })
    else {
      const plotted = task.plot || task.write
      const steps = ['读取 ' + count + ' 行', rejected.length ? '排除 ' + rejected.length + ' 行' : '已核对',
        task.metrics && '计算' + task.metrics, plotted && '绘制 ' + chart.points.length + ' 个观测', task.write && '待核对写入位置']
      const message = { role:'assistant', tag: '本机操作', text: steps.filter(Boolean).join(' → '),
        metrics: task.metrics, numbersOnly: !plotted, chartRef: chartReference(chart), target: task.target }
      append(withPreview(message, ws, chart))
    }
    if (needsDirections(question)) setPending({ ...turn, chart })
  }

  function continueReview() {
    const { turn, result, task } = review
    setReview(null)
    if (turn.problem !== ws?.problemText) return setNotice('题干已变化，请重新发送。')
    try {
      const current = prepareTableTask(tables, columns, task)
      if (JSON.stringify(current) !== JSON.stringify(result)) throw new Error('数据已变化，请重新核对。')
      finishTable(turn, current, task)
    } catch (err) { setNotice(err.message) }
  }

  function fillExample(text) {
    if (locked) return
    setCatalog(false)
    setNotice('')
    if (draft.trim() && draft !== text) {
      setExampleDraft(text)
      return
    }
    setExampleDraft(null)
    setActive(t => ({ ...t, draft: text }))
    input.current?.focus({ preventScroll: true })
  }

  function runExperiment(command,question) {
    if (screen.reader && !dispatchExperiment(screen.reader,command)) {
      if (command.card !== cardId) return setNotice('请先返回目录，再切换实验。')
      if (command.action === 'undo') return setNotice('当前没有可撤销的实验操作。手调后的参数会保留。')
      if (command.action === 'compare') return setNotice('请先开始或恢复教学，进入对照步骤。')
      if (command.range) return setNotice('没有改动。'+command.range)
      return setNotice('这次操作没有执行。请核对参数范围，总代数不能超过 100。')
    }
    setActive(t => ({ ...t, draft:'', quote:null }))
    append({ role:'user',text:question,quote }, { role:'assistant', tag:'实验工具',
      text:command.result || labTools[command.card].title + ' · ' + command.label + '。结果留在本次实验中。' })
    setTools(false)
    if (command.action === 'read') return
    minimize()
    if (!screen.reader) openCard(command)
  }

  async function interpret() {
    const { card, question } = proposal
    const ctrl = new AbortController()
    request.current = ctrl
    setBusy(true)
    setNotice('')
    try {
      const res = await chat(settings,interpreterPrompt(card,question),{signal:ctrl.signal})
      if (ctrl.signal.aborted) return
      const command = interpretedPlan(card,res.content)
      setProposal(p => p && p.question === question ? (command ? {...p,command} : null) : p)
      if (!command) setNotice('没有得到可核对的参数，未执行操作。请换一种说法或查看实验工具。')
    } catch {
      if (!ctrl.signal.aborted) { setProposal(null); setNotice('文字模型未能解析，原指令已保留。') }
    } finally {
      if (request.current === ctrl) stop()
    }
  }

  function send(draw = false) {
    if (locked || (!draw && !draft.trim() && !quote)) return
    setNotice('')
    setExampleDraft(null)
    const question = draft.trim() || (draw ? '按所选列绘图' : '请解释这段引用。')
    const turn = { question, quote, problem: ws?.problemText, history: messages }
    const gated = needsDirections(question)
    setCatalog(false)
    const experiment = !draw && !gated && understandExperiment(question,cardId)
    if (experiment.clarify) return setNotice(experiment.clarify)
    if (experiment.command) return runExperiment(experiment.command,question)
    const destination = !draw && !gated && moDestination(question)
    if (destination) {
      if (screen.reader) { setNotice('请先返回当前卡片目录，再打开另一页，以保留阅读进度。'); return }
      setActive(t => ({ ...t, draft:'', quote:null }))
      append({role:'user', text:question, quote}, {role:'assistant', text:'打开「' + destination.label + '」', tag:'工作台操作',
        ...(destination.card ? {ids:[destination.card]} : {})})
      minimize()
      if (destination.card) openCard(destination.card)
      else navigate(destination.view)
      return
    }
    const last = messages.findLast(m => m.chartRef)
    const task = tableTask(question, { draw, selected:tools && !!columns.key, previous:!!last })
    if (task.undoChart) {
      const index = messages.findLastIndex(m => m.link && (!task.target || task.target === m.target))
      if (index < 0) return setNotice('本次对话里没有找到对应的写入记录。')
      log.current?.querySelectorAll('.mo-message')[index]?.scrollIntoView({block:'center'})
      setActive(t=>({...t,draft:''}))
      return setNotice('请核对原图并点「撤销本次写入」。已经手动修改的卡片会保留。')
    }
    if (task.clarify) return setNotice(task.clarify)
    if (!draw && !gated && !task.plot && !task.write && !task.audit && !quote) {
      const card = interpretationTarget(question,cardId)
      if (card && !/按队|每队|分组|分列|组别|每组|各组/.test(question)) {
        if (settings.apiKey) return setProposal({ card,question,article })
        return setNotice('未执行。试着指定实验和参数，例如「'+labTools[card].title+'实验，'+labTools[card].example+'」。')
      }
    }
    if (task.fresh) {
      let result
      try {
        result = prepareTableTask(tables, tools ? columns : {}, task)
      } catch (error) {
        if (!tools) setColumns({ key: tables.length === 1 ? tables[0].key : undefined })
        setTools(true); setNotice(error.message)
        return
      }
      const { chart, rejected, notice } = result
      setTools(false)
      setColumns({ key:chart.tableKey, group:chart.groupIndex, value:chart.valueIndex })
      if ((rejected.length || notice) && (task.plot || task.metrics || task.write)) {
        setReview({ task, result, turn })
        return
      }
      return finishTable(turn, result, task)
    }
    if (last && (task.write || task.metrics || /这张图|图里|图上|刚才的图|上图|图中|这幅图|这个图|两队|各组|每组/.test(question) ||
      (gated && /稳定|波动|方向|比较|这组/.test(question)))) {
      try { turn.chart = fromTables(tables, last.chartRef) }
      catch { setNotice('上一次绘图的数据已变化或不再可用，请先重新绘图。'); return }
    }
    setActive(t => ({ ...t, draft: '', quote: null }))
    append({ role: 'user', text: question, quote })
    setTools(false)
    if (gated) setPending(turn)
    if (task.write) {
      if (!last) return answer('请先用「表格绘图」生成图表。')
      if (last.link) return answer('这张图已经写入过，请查看原消息里的图表卡记录。')
      // Continue the same result so repeated instructions never create competing previews.
      const updated = withPreview({ ...last, target:task.target, numbersOnly:false,
        metrics:task.metrics || last.metrics, preview:null }, ws, turn.chart)
      setActive(t => ({...t, messages:t.messages.map(m => m === last ? updated : m)}))
      return answer('请在上面的图表处核对目标小问和预览，再确认写入。')
    }
    if (turn.chart && task.metrics) return answer(chartStatistics(turn.chart, task.metrics), { tag:'本机复核' })
    if (gated) return
    try {
      const local = localResult(question, quote, true)
      if (local) { append({ role: 'assistant', ...local }); return }
    } catch (e) { answer(e.message); return }
    explain(turn)
  }

  if (!visible) return null
  const { choice } = screen
  const scope = ws?.title || '自主学习'
  const slot = screen.reader?.querySelector('.u-assistant-slot')
  const launcher = (view !== 'modeling' || screen.reader) && <button ref={trigger} className="mo-launch" onClick={() => show()} aria-label="小墨"
    data-mo-waiting={pending || review || messages.some(m=>m.preview) ? '' : undefined}>
    <IconMessage size={16}/> 小墨</button>
  return createPortal(<>
    {choice && !choice.existingPicker && <button className="mo-picker" aria-keyshortcuts="Alt+Enter"
      style={{ left: choice.left, top: choice.top }} onPointerDown={e => e.preventDefault()} onClick={() => show(choice.quote)}>问小墨</button>}
    {!open ? (slot ? createPortal(launcher,slot) : launcher) :
      <section className="mo-panel" role="dialog" aria-label={branch ? '小墨临时追问' : '小墨助手'} style={screen.position}>
        <header onPointerDown={screen.drag}>
          <strong><IconMessage size={16}/> {branch ? '临时追问' : '小墨'}</strong>
          {!branch && <>
            <button disabled={locked} onClick={() => selectThread(emptyThread())}><IconPlus size={14}/>新对话</button>
            <button disabled={locked} onClick={() => setHistory(!history)} aria-label="最近会话" title="最近会话"><IconSearch size={15}/>最近会话</button>
          </>}
          <button onClick={minimize} aria-label="收起小墨" title="收起小墨">−</button>
          {branch && <button aria-label="关闭临时追问" onClick={() => finishBranch(false)}><IconClose size={16}/></button>}
        </header>
        <div className="mo-scope">
          <span title={scope}>{scope}</span>
          <small title={!branch && enabled && !main.private ? '会话只保存在当前浏览器' : undefined}>
            {branch ? '关闭后不保留' : !enabled ? '历史已关闭' : main.private ? '本轮不保存' : '本机记录'}
          </small>
          <button className="mo-mode" aria-label="小墨提醒模式" aria-pressed={reminderMode === 'smart'}
            title={reminderMode === 'smart' ? '切换为安静模式，停止主动提醒' : '开启本机智能提醒'}
            onClick={() => setReminderMode(reminderMode === 'smart' ? 'quiet' : 'smart')}>
            {reminderMode === 'smart' ? '智能提醒' : '安静模式'}</button>
          <button disabled={locked} onClick={() => {
            if (screen.reader) return setNotice('请先返回卡片目录，再打开模型设置。')
            configure()
          }} aria-label="配置文字模型" title="配置文字模型">{settings.apiKey ? settings.model : '连接文字模型'}</button>
        </div>
        {storageError && <small role="alert">{storageError}</small>}
        {history ? <History threads={threads} enabled={enabled} toggle={() => {
          try { localStorage.setItem(historyPreference, enabled ? 'off' : 'on'); setEnabled(!enabled) }
          catch { setStorageError('浏览器无法保存偏好。') }
        }} select={selectThread} update={editList} back={() => setHistory(false)}/> : <>
          <div className="mo-log" ref={log} role="log" aria-label="小墨消息">
            {!messages.length && !tools && !catalog && <div className="mo-empty">
              <h3>{quote ? '引用解读' : currentLab?.title || '常用操作'}</h3>
              <p>{quote ? '直接发送可解释选中内容，也可以补充具体问题。' : currentLab
                ? '可读取当前实验结果、调整参数或撤销最近一次操作。'
                : view === 'coding' ? '可选中代码或运行结果提问，也可查阅数学方法。'
                : view === 'workbench' || view === 'modeling' ? '可选中题干、表格或思路提问，按需查阅建模方法。'
                : '选中文字提问，或输入指令查阅方法、操作实验。'}</p>
              {!quote && <div className="mo-examples">
                {(currentLab ? ['看看当前结果', currentLab.example, ...(currentLab.teach ? ['带我学'+currentLab.title] : [])] : tables.length
                  ? ['按所选列绘图', ...questionExamples.slice(0,2)]
                  : questionExamples).map(s =>
                  <button key={s} disabled={locked} onClick={() => fillExample(s)}>{s}<IconChevronRight size={14}/></button>)}
              </div>}
            </div>}
            {messages.map((m,i) => <div key={active.id + ':' + i} className={'mo-message mo-' + m.role}>
              {m.quote && <blockquote>{m.quote.source} · {m.quote.text}</blockquote>}
              {m.tag && <small>{m.tag}</small>}
              {m.role === 'assistant' && !m.ids && !m.chartRef ? <MD text={m.text}/> : <div className="mo-text">{m.text}</div>}
              {m.ids?.map(id => CARD_BY_ID.has(id) && <button key={id} onClick={() => { minimize(); openCard(id) }}>打开「{CARD_BY_ID.get(id).title}」</button>)}
              {m.chartRef && <MoResult message={m} {...{ ws, tables, patchWsAt, saveStatus }}
                quotePoint={point => show(point)}
                locate={r => { minimize(); onLocate(r) }}
                change={patch => setActive(t => ({ ...t, messages: t.messages.map((item,index) => index === i ? { ...item, ...patch } : item) }))}/>}
            </div>)}
            {busy && <div className="mo-message mo-progress" role="status">{partial ? <MD text={partial}/> : proposal ? '正在解析实验指令…' : '正在等待文字模型回复…'}</div>}
          </div>
          {proposal && !busy && <div className="mo-approval">
            <strong>{labTools[proposal.card].title} · {proposal.command ? '确认参数调整' : '解析实验指令'}</strong>
            {proposal.command ? <>
              <p className="mo-action-preview">{proposal.command.label}</p>
              <small>确认后调整当前实验的参数。工作区不受影响。手动修改参数后，无法自动撤销这次操作。</small>
            </> : <small>本次解析会将输入框的指令和实验参数说明发送给 {settings.model}，可能产生费用。解析完成后，由你确认是否执行。</small>}
            <div className="mo-row">
              {proposal.command ? <button className="mo-main" onClick={()=>{
                setProposal(null)
                if (proposal.article !== article || proposal.question !== draft.trim()) return setNotice('实验或指令已改变，请重新发送。')
                runExperiment(proposal.command,proposal.question)
              }}>确认操作</button> : <button className="mo-main" onClick={interpret}>用文字模型解析</button>}
              <button onClick={()=>setProposal(null)}>取消</button>
            </div>
          </div>}
          {review && <div className="mo-approval mo-review">
            <strong>先核对本次取数范围</strong>
            <div className="mo-text">{auditSummary(review.result)}</div>
            <small>确认后使用有效行计算。缺失或无效的数据将被排除，原始表格不变。</small>
            <div className="mo-row"><button className="mo-main" onClick={continueReview}>仅用有效行继续</button>
              <button onClick={() => { setReview(null); setTools(true) }}>调整列</button>
              <button onClick={() => { setReview(null); setNotice('任务已停止，原指令已保留。') }}>停止任务</button></div>
          </div>}
          {pending && <div className="mo-approval">
            <strong>选择本次解题帮助</strong>
            <small>可查看候选方法或只获得思考提示。由你决定如何建模，本次回复不会写入思路树。</small>
            <div className="mo-row"><button onClick={() => approve('directions')}>查看方向</button>
              <button className="mo-main" onClick={() => approve('hint')}>只给提示</button>
              <button onClick={() => approve('skip')}>暂时跳过</button></div>
          </div>}
          {branch && <button disabled={locked} className="mo-join" onClick={() => finishBranch(true)}>
            {main.messages.length ? '加入当前会话' : '新建会话并加入'}</button>}
          <div className="mo-controls">
            {catalog && <div className="mo-catalog">
              <div className="mo-tool-heading"><strong>{currentLab?.title || '实验工具'}</strong><small>选择示例填入输入框，可编辑后发送。</small></div>
              {Object.entries(labTools).filter(([id])=>!cardId || id===cardId).map(([id,lab])=>
                <div className="mo-row" key={id}>
                  <button disabled={locked} aria-label={lab.title+' · '+lab.example} onClick={()=>fillExample((cardId ? '' : lab.title+'实验，') + lab.example)}><span className="mo-catalog-label">{lab.title}<small>{lab.example}</small></span></button>
                  {lab.teach && <button onClick={()=>fillExample('带我学'+lab.title)}>带我学</button>}
                </div>)}
              {currentLab && <div className="mo-row">{['看看当前结果','撤销刚才的操作'].map(t=><button key={t} onClick={()=>fillExample(t)}>{t}</button>)}</div>}
              {cardId && !currentLab && <small>这张卡片可划选提问。请返回目录查看可操作的实验。</small>}
            </div>}
            {!locked && !tools && !catalog && !draft && !quote && messages.length > 0 && <div className="mo-row mo-next">
              {(messages.at(-1)?.ids?.length ? ['举个例子','什么时候不适用？'] :
                messages.some(m => m.chartRef) ? ['各组均值是多少？','比较各组标准差','给我几个方向'] : []).map(s =>
                  <button key={s} onClick={() => { setActive(t => ({ ...t, draft: s })); input.current.focus() }}>{s}</button>)}
            </div>}
            {tools && <div className="mo-tools">
              <MoColumns {...{ tables, columns, setColumns }} resume={!!draft.trim()} draw={() => send(!draft.trim())}/>
            </div>}
            {exampleDraft && <div className="mo-draft-choice" aria-label="示例与当前草稿">
              <strong>输入框中已有草稿</strong>
              <small>示例：{exampleDraft}</small>
              <div className="mo-row"><button onClick={() => { setExampleDraft(null); input.current?.focus() }}>保留草稿</button>
                <button disabled={locked} onClick={() => { setActive(t => ({ ...t, draft: exampleDraft })); setExampleDraft(null); input.current?.focus() }}>替换为示例</button></div>
            </div>}
            {notice && <small role="status">{notice}</small>}
            {quote && <div className="mo-quote"><blockquote><strong>当前引用 · {quote.source}</strong><span>{quote.text}</span></blockquote>
              <button aria-label="移除引用" disabled={locked} onClick={() => setActive(t => ({ ...t, quote: null }))}><IconClose size={14}/></button></div>}
            <textarea rows={2} ref={input} aria-label="给小墨发消息" maxLength={4000} placeholder={quote ? '补充问题（可选）' : '输入问题、算式或操作指令'}
              readOnly={!!review || !!proposal} value={draft} onChange={e => { setExampleDraft(null); setActive(t => ({ ...t, draft: e.target.value })) }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); send() } }}/>
            <div className="mo-row">
              <button disabled={locked} aria-expanded={tools} onClick={() => {
                setCatalog(false); setExampleDraft(null)
                if (!columns.key && tables.length === 1) setColumns({ key: tables[0].key })
                setTools(!tools); setNotice('')
              }}>表格绘图</button>
              <button aria-expanded={catalog} disabled={locked} onClick={()=>{setTools(false);setCatalog(!catalog);setNotice('');setExampleDraft(null)}}>实验工具</button>
              <button disabled={locked} onClick={() => { setTools(false); setCatalog(false); setExampleDraft(null); setActive(t => ({ ...t, draft: draft.trim() ? draft : '查一下' })); input.current.focus() }}>查方法</button>
              {busy ? <button onClick={() => { stop(); setNotice('已停止生成，可以继续提问。') }}>停止生成</button> :
                <button className="mo-main mo-send" aria-label="发送" title="发送" disabled={locked || (!draft.trim() && !quote)} onClick={() => send()}><IconSend size={16}/></button>}
            </div>
          </div>
        </>}
      </section>}
  </>, screen.reader || document.body)
})

export default MoAssistant
