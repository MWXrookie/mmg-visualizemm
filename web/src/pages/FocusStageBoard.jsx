import React, { useId, useLayoutEffect, useRef, useState } from 'react'
import { IconClose, IconEdit, IconLightbulb, IconLink, IconPlus, IconSparkles, IconTrash } from '../components/Icons.jsx'
import MoChart from '../components/MoChart.jsx'
import { canLinkThoughtNode, getThoughtMissingHint, thoughtParents, THOUGHT_AREAS, THOUGHT_NODE_TYPES } from '../lib/thoughtProblem.js'
import { KNOWLEDGE_CARD_DRAG_TYPE, methodThinkingPrompt, MethodReferences } from './Cards.jsx'

export default function FocusStageBoard({
  question, nodes, focusedCardIds, reusableConditions, onImportConditions, onDropMethod,
  selectedId, quickEditId, quickDraft, onCreateNode, onSelect, onConnect,
  onQuickEdit, onCloseQuick, onSaveQuick, onEdit, onAsk, onRemove,
}) {
  const id = useId()
  const [stage, setStage] = useState('understand')
  const [expanded, setExpanded] = useState(false)
  const [panel, setPanel] = useState(null)
  const [checked, setChecked] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const panelTrigger = useRef(null)
  const tabRefs = useRef([])
  const scoped = nodes.filter(node => focusedCardIds.has(node.id) && node.kind !== 'question')
  const notes = scoped.filter(node => !node.kind || node.kind === 'note')
  const lanes = THOUGHT_AREAS.map(area => ({ ...area, cards: scoped.filter(node => area.kinds.includes(node.kind)) }))
  const editingStage = lanes.find(area => area.cards.some(node => node.id === quickEditId))?.id
  const selectedStage = editingStage || stage
  const hint = getThoughtMissingHint({ nodes, focusedCardIds })
    || (lanes[0].cards.length === 0 ? '题目给了哪些条件？哪些信息还需要确认？'
      : lanes[1].cards.length === 0 ? '哪些已知条件可以支持你迈出第一步？'
        : '如果检验结果与预期不同，你会先回看哪条前提？')
  const questionText = question.idea || question.quote || '写下这道小问要回答的内容。'
  const hasLongText = questionText.length > 110 || questionText.split('\n').length > 3

  useLayoutEffect(() => {
    if (editingStage) setStage(editingStage)
  }, [editingStage])

  function togglePanel(next, trigger) {
    panelTrigger.current = trigger
    setPanel(panel === next ? null : next)
    setChecked([])
    onCloseQuick()
  }

  function closePanel() {
    setPanel(null)
    panelTrigger.current?.focus({ preventScroll: true })
    if (notes.some(note => note.id === quickEditId)) onCloseQuick()
  }

  function renderCard(node) {
    return <FocusCard key={node.id} node={node} nodes={nodes} candidates={scoped} questionId={question.id}
      selected={selectedId === node.id} editing={quickEditId === node.id} draft={quickDraft}
      onSelect={onSelect} onConnect={onConnect} onQuickEdit={() => onQuickEdit(node)} onCloseQuick={onCloseQuick}
      onSave={onSaveQuick} onEdit={(node, trigger, fields) => {
        const area = THOUGHT_AREAS.find(item => item.kinds.includes(node.kind))
        if (area) setStage(area.id)
        onEdit(node, trigger, fields)
      }} onAsk={onAsk} onRemove={onRemove} />
  }

  return <section className="focus-stage" aria-label="单问聚焦推进台" tabIndex={-1}>
    <header className="focus-hero" data-kind="question">
      <div className="focus-hero-main">
        <div className="focus-goal">
          <h2 className="focus-question-label">{question.title}</h2>
          <p id={`${id}-goal`} className={`focus-question-text${hasLongText && !expanded ? ' is-collapsed' : ''}`} tabIndex={-1} data-thought-quote={question.id}>{questionText}</p>
          {hasLongText && <button type="button" className="focus-text-action" aria-controls={`${id}-goal`} aria-expanded={expanded}
            onClick={() => setExpanded(value => !value)}>{expanded ? '收起正文' : '展开全文'}</button>}
        </div>
        <div className="focus-hero-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={event => { closePanel(); onEdit(question, event.currentTarget) }}>
            <IconEdit size={14} />{question.sourceQuestion ? '查看小问' : '编辑小问'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={event => { closePanel(); onAsk(question, event.currentTarget) }}><IconSparkles size={14} />询问小墨</button>
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={panel === 'notes'} aria-controls={panel === 'notes' ? `${id}-notes` : undefined}
            onClick={event => togglePanel('notes', event.currentTarget)}>本问批注 ({notes.length})</button>
          {!question.sourceQuestion && <button type="button" className="ico-btn thought-delete" aria-label={`删除 ${question.title}`}
            onClick={event => onRemove(question, event.currentTarget)}><IconTrash size={15} /></button>}
        </div>
      </div>
      <div className="focus-status">
        <span className="focus-counts">读懂 {lanes[0].cards.length} · 方案 {lanes[1].cards.length} · 检验 {lanes[2].cards.length}</span>
        <p className="focus-guidance"><IconLightbulb size={15} />{hint}</p>
        {reusableConditions.length > 0 && <button type="button" className="focus-text-action" aria-expanded={panel === 'conditions'}
          aria-controls={panel === 'conditions' ? `${id}-conditions` : undefined}
          onClick={event => togglePanel('conditions', event.currentTarget)}>可引入 {reusableConditions.length} 条已总结条件</button>}
      </div>
      {panel && <section id={`${id}-${panel}`} className="focus-popover focus-hero-popover"
        aria-label={panel === 'notes' ? '本问批注' : '已总结条件'}
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); closePanel() } }}>
        <div className="focus-popover-head">
          <strong>{panel === 'notes' ? '本问批注' : '已总结条件'}</strong>
          <button type="button" className="ico-btn" aria-label="关闭面板" onClick={closePanel}><IconClose size={16} /></button>
        </div>
        {panel === 'notes' ? <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCreateNode('note', { parentId: question.id })}><IconPlus size={14} />新增批注</button>
          {notes.length ? notes.map(renderCard) : <p className="focus-empty">可以随手记下想法、提醒或疑点。</p>}
        </> : <form onSubmit={event => { event.preventDefault(); onImportConditions(checked); closePanel() }}>
          <div className="focus-choice-list">
            {reusableConditions.map(node => <label key={node.id} className="focus-choice">
              <input type="checkbox" checked={checked.includes(node.id)} onChange={event => {
                const include = event.target.checked
                setChecked(current => include ? [...current, node.id] : current.filter(value => value !== node.id))
              }} />
              <span><strong>{node.title}</strong>{(node.idea || node.quote) && <small>{node.idea || node.quote}</small>}</span>
            </label>)}
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!checked.length}>引入本问</button>
        </form>}
      </section>}
    </header>
    <div className="focus-tabs" role="tablist" aria-label="推进阶段" onKeyDown={event => {
      const index = lanes.findIndex(area => area.id === selectedStage)
      const next = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      onCloseQuick()
      setStage(lanes[next].id)
      tabRefs.current[next]?.focus()
    }}>
      {lanes.map((area, index) => <button key={area.id} type="button" role="tab" id={`${id}-tab-${area.id}`}
        ref={element => { tabRefs.current[index] = element }} aria-controls={`${id}-area-${area.id}`}
        aria-selected={selectedStage === area.id} tabIndex={selectedStage === area.id ? 0 : -1}
        onClick={() => { if (selectedStage !== area.id) onCloseQuick(); setStage(area.id) }}>
        <span>0{index + 1}</span> {area.label} ({area.cards.length})
      </button>)}
    </div>
    <div className="focus-columns">
      {lanes.map((area, index) => {
        const isPlan = area.id === 'plan'
        return <section key={area.id} id={`${id}-area-${area.id}`} data-area={area.id}
          className={`focus-column${selectedStage === area.id ? ' is-active' : ''}${isPlan && dragOver ? ' is-drop-target' : ''}`}
          aria-label={area.label}
          onDragOver={isPlan ? event => {
            if (!event.dataTransfer.types.includes(KNOWLEDGE_CARD_DRAG_TYPE)) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
            setDragOver(true)
          } : undefined}
          onDragLeave={isPlan ? event => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragOver(false)
          } : undefined}
          onDrop={isPlan ? event => {
            const cardId = event.dataTransfer.getData(KNOWLEDGE_CARD_DRAG_TYPE)
            setDragOver(false)
            if (!cardId) return
            event.preventDefault()
            setPanel(null)
            setStage('plan')
            onDropMethod(cardId)
          } : undefined}>
          <header className="focus-column-head">
            <div className="focus-column-heading">
              <span aria-hidden="true">0{index + 1}</span><h3>{area.label}</h3><span className="focus-column-count" aria-label={`${area.cards.length} 张卡片`}>{area.cards.length}</span>
            </div>
            <div className="focus-column-actions">
              {area.kinds.map(kind => <button type="button" key={kind} className="btn btn-ghost btn-sm"
                aria-label={`添加 ${THOUGHT_NODE_TYPES[kind].label}`}
                onClick={() => { setPanel(null); setStage(area.id); onCreateNode(kind) }}>
                <IconPlus size={13} />{THOUGHT_NODE_TYPES[kind].label}
              </button>)}
            </div>
          </header>
          <div className="focus-column-body">
            {area.cards.length ? area.cards.map(renderCard) : <p className="focus-empty">{area.hint}</p>}
          </div>
          {isPlan && dragOver && <div className="focus-drop-message" role="status">松手将方法放入「我的方案」</div>}
        </section>
      })}
    </div>
  </section>
}

function FocusCard({ node, nodes, candidates, questionId, selected, editing, draft, onConnect, onSelect, onQuickEdit, onCloseQuick, onSave, onEdit, onAsk, onRemove }) {
  const [linksOpen, setLinksOpen] = useState(false)
  const linksButton = useRef(null)
  const copy = useRef(null)
  const linksId = useId()
  const kind = node.kind || 'note'
  const type = THOUGHT_NODE_TYPES[kind]
  const title = node.title || '未命名思路'
  const prompt = methodThinkingPrompt(node.methodCardId)
  const steps = (node.steps || []).filter(step => step.action.trim() || step.method.trim())
  const parentIds = thoughtParents(node)
  const linkable = candidates.filter(item => item.id !== questionId && item.id !== node.id)
  const parents = linkable.filter(item => parentIds.includes(item.id))
  const choices = linksOpen ? linkable.filter(item => parentIds.includes(item.id) || canLinkThoughtNode(nodes, item.id, node.id)) : []

  function closeEditor() {
    onCloseQuick()
    copy.current?.focus({ preventScroll: true })
  }

  return <article className={`thought-card focus-card${selected ? ' is-selected' : ''}`} data-node-id={node.id} data-kind={kind}>
    <div className="focus-card-top">
      <small className="thought-node-kind"><i className="thought-kind-dot" aria-hidden="true" />{type.label}</small>
      <div className="thought-card-actions">
        <button type="button" className="ico-btn" aria-label="打开思路整理" title="打开思路整理" onClick={event => onEdit(node, event.currentTarget)}><IconEdit size={15} /></button>
        <button type="button" className="ico-btn thought-node-ask" aria-label={`询问 ${title}`} title="询问小墨" onClick={event => onAsk(node, event.currentTarget)}><IconSparkles size={15} /></button>
        <button type="button" className="ico-btn thought-card-remove" aria-label={`删除 ${title}`} title="删除节点" onClick={event => onRemove(node, event.currentTarget)}><IconTrash size={15} /></button>
      </div>
    </div>
    <button type="button" ref={copy} className="thought-card-copy" aria-label={title} aria-pressed={selected}
      onClick={() => onSelect(node.id)} onDoubleClick={onQuickEdit} onKeyDown={event => {
        if (event.key === 'F2') { event.preventDefault(); onQuickEdit() }
      }} title="双击或按 F2 就地编辑"><strong>{title}</strong></button>
    {editing ? <FocusQuickEditor node={node} type={type} initial={draft} prompt={prompt} onClose={closeEditor}
      onSave={fields => { onSave(node.id, fields); closeEditor() }}
      onDetails={fields => onEdit(node, copy.current, fields)} /> : <>
      {node.idea ? <p className="focus-card-body" tabIndex={-1} data-thought-quote={node.id}>{node.idea}</p>
        : prompt ? <p className="focus-method-prompt">{prompt}</p> : <p className="focus-card-placeholder">{type.field}</p>}
      {node.quote && <blockquote className="focus-quote" tabIndex={-1} data-thought-quote={node.id}>{node.quote}</blockquote>}
      {node.evidenceChart && <MoChart chart={node.evidenceChart} />}
      {(kind === 'approach' || steps.length > 0) && <div className="focus-steps">
        {steps.length > 0 && <ol>{steps.slice(0, 3).map((step, index) => <li key={index}>
          {step.action && <strong>{step.action}</strong>}{step.method && <span>{step.method}</span>}
        </li>)}</ol>}
        <button type="button" className="focus-text-action" onClick={event => onEdit(node, event.currentTarget)}>
          {steps.length > 3 ? `查看全部 ${steps.length} 步` : '编辑步骤 / 详细信息'}
        </button>
      </div>}
    </>}
    <footer className="focus-links">
      <MethodReferences node={node} />
      {parents.map(parent => <span key={parent.id} className="focus-link-chip">
        <span>基于：{parent.title}</span><button type="button" aria-label={`断开 ${parent.title}`}
          onClick={() => { onConnect(parent.id, node.id, true); linksButton.current?.focus({ preventScroll: true }) }}><IconClose size={12} /></button>
      </span>)}
      <button ref={linksButton} type="button" className="focus-text-action" aria-label={`为 ${title} 关联前提`}
        aria-expanded={linksOpen} aria-controls={linksOpen ? linksId : undefined} onClick={() => setLinksOpen(value => !value)}><IconLink size={13} />+ 关联前提</button>
      {linksOpen && <div id={linksId} className="focus-popover focus-link-popover" role="group" aria-label="前置前提"
        onKeyDown={event => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          setLinksOpen(false)
          linksButton.current?.focus({ preventScroll: true })
        }}>
        {choices.length === 0
          ? <p className="focus-empty">本问暂无可关联的前提。</p>
          : <div className="focus-choice-list">{choices.map(item => {
            const linked = parentIds.includes(item.id)
            return <label className="focus-choice" key={item.id}>
              <input type="checkbox" checked={linked} onChange={() => onConnect(item.id, node.id, linked)} />
              <span><strong>{item.title}</strong><small>{THOUGHT_NODE_TYPES[item.kind || 'note'].label}</small></span>
            </label>
          })}</div>}
      </div>}
    </footer>
  </article>
}

function FocusQuickEditor({ node, type, initial, prompt, onClose, onSave, onDetails }) {
  const content = initial || node
  const [fields, setFields] = useState({ title: content.title, idea: content.idea, quote: content.quote })
  const title = useRef(null)
  const idea = useRef(null)
  const promptId = useId()
  const isNote = !node.kind || node.kind === 'note'
  useLayoutEffect(() => {
    const target = (prompt || isNote ? idea : title).current
    target.focus()
    if (target === title.current) target.select()
  }, [prompt, isNote])

  function change(event) {
    const { name, value } = event.target
    setFields(current => ({ ...current, [name]: value }))
  }

  return <form className="focus-quick-editor" role="group" aria-label={isNote ? '编辑白板批注' : '轻编辑思路卡片'}
    onSubmit={event => { event.preventDefault(); onSave(fields) }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); onClose() }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
        event.preventDefault()
        onSave(fields)
      }
    }}>
    <label>卡片标题<input ref={title} name="title" value={fields.title} onChange={change} /></label>
    {prompt && <p id={promptId} className="focus-method-prompt">{prompt}</p>}
    <label>{isNote ? '批注内容' : type.label}
      <textarea ref={idea} name="idea" rows={3} value={fields.idea} onChange={change}
        aria-describedby={prompt ? promptId : undefined} placeholder={type.field} />
    </label>
    <label>题目依据<input name="quote" value={fields.quote} onChange={change} placeholder="题干原句或附件位置（选填）" /></label>
    <div className="focus-editor-actions">
      <button type="button" className="focus-text-action" onClick={() => onDetails(fields)}>详细步骤与数据 →</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>取消</button>
      <button type="submit" className="btn btn-primary btn-sm" title="Ctrl 或 Cmd + Enter">保存</button>
    </div>
  </form>
}
