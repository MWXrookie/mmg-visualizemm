import React, { forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IconEdit, IconPlus, IconSparkles, IconTrash } from '../components/Icons.jsx'
import { canLinkThoughtNode, thoughtParents, THOUGHT_AREAS, THOUGHT_NODE_TYPES } from '../lib/thoughtProblem.js'
import './thought-board.css'

const ROOT = { x: 56, y: 144 }
const ROOT_NODE = Symbol('thought-root')
const ROOT_WIDTH = 264
const ROOT_HEIGHT = 144
const NODE_WIDTH = 248
const NODE_HEIGHT = 136
const HERO_WIDTH = 540
const HERO_HEIGHT = 92
const NODE_SIZE = { width: NODE_WIDTH, height: NODE_HEIGHT }
const HERO_SIZE = { width: HERO_WIDTH, height: HERO_HEIGHT }
const FIRST_NODE_X = ROOT.x + 302
const X_GAP = 326
const Y_GAP = 170
const AREA_WIDTH = 300
const FOCUS_COLS_LEFT = 24
const FOCUS_AREA_GAP = 38
const FOCUS_QUESTION_POS = {
  x: FOCUS_COLS_LEFT + (3 * AREA_WIDTH + 2 * FOCUS_AREA_GAP - HERO_WIDTH) / 2,
  y: 16,
}
const FOCUS_AREA_TOP = FOCUS_QUESTION_POS.y + HERO_HEIGHT + 28
const FOCUS_AREA_EMPTY_HEIGHT = 236
const FOCUS_AREA_CARD_TOP = 82
const FOCUS_CARD_GAP = 16
const FOCUS_AREA_BOTTOM_PAD = 18
const HOME_VIEW = { x: 0, y: 0, scale: 1 }
const GRID_SIZE = 32
const MAP_WIDTH = 184
const MAP_HEIGHT = 110
const INPUT_MODE_KEY = 'mmg_thought_input_mode_v1'
const MIN_SCALE = .05
const MAX_SCALE = 1.5
const WIRE_TYPES = ['evidence', 'unknown', 'assumption', 'approach', 'verification']
const INPUT_HINTS = {
  mouse: '滚轮缩放 · 拖动空白处或按住中键平移',
  trackpad: '双指滑动平移 · 双指捏合缩放',
}
const PAN_KEYS = { ArrowLeft: [-48, 0], ArrowRight: [48, 0], ArrowUp: [0, -48], ArrowDown: [0, 48] }

function zoomAt(view, targetScale, x, y) {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, targetScale))
  const factor = scale / view.scale
  return { scale, x: x + (view.x - x) * factor, y: y + (view.y - y) * factor }
}

function boardBounds(cards) {
  const x = Math.min(...cards.map(card => card.x))
  const y = Math.min(...cards.map(card => card.y))
  return {
    x, y,
    width: Math.max(...cards.map(card => card.x + card.width)) - x,
    height: Math.max(...cards.map(card => card.y + card.height)) - y,
  }
}

function overlapsCard(x, y, card) {
  return x < card.x + card.width + 24 && x + NODE_WIDTH + 24 > card.x
    && y < card.y + card.height + 16 && y + NODE_HEIGHT + 16 > card.y
}

function edgeTurn(from, to) {
  if (!from.vertical || to.y <= from.y + 18) return null
  // Clear the lane heading before turning into the left edge of the card.
  const x = to.x - 22
  const y = Math.min(from.y + 18, (from.y + to.y) / 2)
  const radius = Math.min(12, Math.abs(x - from.x) / 2, to.y - y)
  return { x, y, radius }
}

function edgePath(from, to, turn = edgeTurn(from, to)) {
  if (turn) {
    const { x, y, radius } = turn
    const dx = Math.sign(x - from.x) * radius
    return `M ${from.x} ${from.y} C ${from.x} ${(from.y + y) / 2}, ${from.x} ${y}, ${from.x + dx} ${y} H ${x - dx} Q ${x} ${y}, ${x} ${y + radius} C ${x} ${to.y}, ${x} ${to.y}, ${to.x} ${to.y}`
  }
  if (from.vertical) {
    return `M ${from.x} ${from.y} C ${from.x} ${from.y + 18}, ${to.x - 24} ${to.y}, ${to.x} ${to.y}`
  }
  const gap = to.x - from.x
  if (gap < 20 && Math.abs(to.y - from.y) >= 60) {
    const midY = (from.y + to.y) / 2
    const midX = (from.x + to.x) / 2
    return `M ${from.x} ${from.y} C ${from.x + 34} ${from.y}, ${from.x + 34} ${midY}, ${midX} ${midY} C ${to.x - 34} ${midY}, ${to.x - 34} ${to.y}, ${to.x} ${to.y}`
  }
  const bend = gap >= 0 ? Math.max(36, gap / 2) : Math.max(56, -gap / 2)
  return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`
}

function nodeKind(node) {
  return Object.hasOwn(THOUGHT_NODE_TYPES, node.kind) ? node.kind : 'note'
}

function panToReveal(start, size, available) {
  const padding = Math.max(0, Math.min(24, (available - size) / 2))
  if (start < padding) return padding - start
  if (start + size > available - padding) return available - padding - start - size
  return 0
}

function loadLayout(key, fallback) {
  if (!key) return fallback
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback
  } catch { /* Layout preferences are optional. */ }
  return fallback
}

export function layoutThoughtTree(nodes, root = ROOT) {
  const byId = new Map(nodes.map(node => [node.id, node]))
  const positions = new Map()
  const parentIds = new Map()
  const nextRow = new Map()

  for (const node of nodes) {
    let [parentId] = thoughtParents(node)
    const seen = new Set([node.id])
    for (let parent = byId.get(parentId); parent; parent = byId.get(thoughtParents(parent)[0])) {
      if (seen.has(parent.id)) { parentId = null; break }
      seen.add(parent.id)
    }
    parentIds.set(node.id, byId.has(parentId) ? parentId : null)
  }

  // Reserve saved positions before laying out newly added or pre-whiteboard nodes.
  const occupied = [
    { ...root, width: ROOT_WIDTH, height: ROOT_HEIGHT },
    ...nodes.flatMap(node => node.position ? [{ ...node.position, width: NODE_WIDTH, height: NODE_HEIGHT }] : []),
  ]
  for (const node of nodes) {
    let depth = 1
    for (let parent = parentIds.get(node.id); parent; parent = parentIds.get(parent)) depth++
    const x = FIRST_NODE_X + (depth - 1) * X_GAP
    const parentY = positions.get(parentIds.get(node.id))?.y ?? ROOT.y
    let y = Math.max(nextRow.get(depth) ?? parentY, parentY)
    if (node.position) {
      positions.set(node.id, node.position)
      continue
    }
    while (occupied.some(position => overlapsCard(x, y, position))) y += Y_GAP
    const position = { x, y }
    positions.set(node.id, position)
    occupied.push({ ...position, width: NODE_WIDTH, height: NODE_HEIGHT })
    nextRow.set(depth, y + Y_GAP)
  }
  return positions
}

const ThoughtBoard = forwardRef(function ThoughtBoard({
  workspaceId, nodes, hiddenSourceIds, activeQuestionId, focusedCardIds, title, summary, questionCount, selectedId, organizerOpen,
  quickEditId, quickDraft, floating, onQuickEdit, onCloseQuick, onSaveQuick,
  onCreateNode, onFocusQuestion, onSelect, onConnect, onMove, onEdit, onAsk, onRemove,
}, actions) {
  const viewport = useRef(null)
  const gesture = useRef(null)
  const linking = useRef(null)
  const spaceDown = useRef(false)
  const inputHelpId = useId()
  const rootKey = workspaceId ? `mmg_thought_root_position_v1:${workspaceId}` : null
  const sourceKey = workspaceId ? `mmg_thought_source_positions_v1:${workspaceId}` : null
  const focusKey = workspaceId ? `mmg_thought_focus_positions_v1:${workspaceId}` : null
  const [rootPosition, setRootPosition] = useState(() => {
    const point = loadLayout(rootKey, ROOT)
    return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : ROOT
  })
  const [sourcePositions, setSourcePositions] = useState(() => loadLayout(sourceKey, {}))
  const [focusPositions, setFocusPositions] = useState(() => loadLayout(focusKey, {}))
  const [moving, setMoving] = useState(null)
  const [panning, setPanning] = useState(false)
  const [view, setView] = useState(HOME_VIEW)
  const viewByQuestion = useRef(new Map())
  const previousQuestionId = useRef()
  const [wire, setWire] = useState(null)
  const [linkOrigin, setLinkOrigin] = useState(null)
  const [wireMenu, setWireMenu] = useState(null)
  const [pinnedEdge, setPinnedEdge] = useState(null)
  const [mapOpen, setMapOpen] = useState(false)
  const mapId = useId()
  const arrowId = useId()
  const [inputMode, setInputMode] = useState(() => loadLayout(INPUT_MODE_KEY, 'mouse') === 'trackpad' ? 'trackpad' : 'mouse')
  const { scale } = view
  const globalPositions = useMemo(() => layoutThoughtTree(nodes.map(node => {
    const point = node.sourceQuestion ? sourcePositions[node.id] : null
    return Number.isFinite(point?.x) && Number.isFinite(point?.y) ? { ...node, position: point } : node
  }), rootPosition), [nodes, sourcePositions, rootPosition])
  const visibleNodes = useMemo(() => nodes.filter(node =>
    !hiddenSourceIds.has(node.id) && (!focusedCardIds || focusedCardIds.has(node.id))
  ), [nodes, hiddenSourceIds, focusedCardIds])
  const visibleIds = new Set(visibleNodes.map(node => node.id))
  const linkedOutputs = new Set(visibleNodes.flatMap(thoughtParents))
  const focusLayout = useMemo(() => {
    if (!activeQuestionId) return null
    const overrides = focusPositions[activeQuestionId] || {}
    const focusMap = new Map([[activeQuestionId, FOCUS_QUESTION_POS]])
    const occupied = [{ ...FOCUS_QUESTION_POS, ...HERO_SIZE }]
    function place(id, point) {
      focusMap.set(id, point)
      occupied.push({ ...point, width: NODE_WIDTH, height: NODE_HEIGHT })
    }
    for (const node of visibleNodes) {
      if (node.id === activeQuestionId) continue
      const point = overrides[node.id]
      if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) place(node.id, point)
    }
    // Reserve manual positions before filling the lanes with automatically placed cards.
    function placeInColumn(node, x, top) {
      if (focusMap.has(node.id)) return focusMap.get(node.id)
      let y = top
      while (occupied.some(card => overlapsCard(x, y, card))) y += NODE_HEIGHT + FOCUS_CARD_GAP
      const point = { x, y }
      place(node.id, point)
      return point
    }
    const areas = THOUGHT_AREAS.map((area, index) => {
      const x = FOCUS_COLS_LEFT + index * (AREA_WIDTH + FOCUS_AREA_GAP)
      const y = FOCUS_AREA_TOP
      const areaNodes = visibleNodes
        .filter(node => node.id !== activeQuestionId && area.kinds.includes(nodeKind(node)))
        .sort((a, b) => area.kinds.indexOf(nodeKind(a)) - area.kinds.indexOf(nodeKind(b)))
      let maxBottom = y
      areaNodes.forEach(node => {
        const point = placeInColumn(node, x + (AREA_WIDTH - NODE_WIDTH) / 2, y + FOCUS_AREA_CARD_TOP)
        if (point.x + NODE_WIDTH / 2 >= x && point.x + NODE_WIDTH / 2 < x + AREA_WIDTH && point.y >= y) {
          maxBottom = Math.max(maxBottom, point.y + NODE_HEIGHT)
        }
      })
      return { ...area, x, y, width: AREA_WIDTH, height: maxBottom - y + FOCUS_AREA_BOTTOM_PAD, empty: areaNodes.length === 0 }
    })
    const laneHeight = Math.max(FOCUS_AREA_EMPTY_HEIGHT, ...areas.map(area => area.height))
    const otherNodes = visibleNodes.filter(
      node => node.id !== activeQuestionId && !THOUGHT_AREAS.some(area => area.kinds.includes(nodeKind(node))),
    )
    const notesTop = FOCUS_AREA_TOP + laneHeight + 28
    otherNodes.forEach((node, idx) => {
      const col = idx % 3
      const x = FOCUS_COLS_LEFT + col * (AREA_WIDTH + FOCUS_AREA_GAP) + (AREA_WIDTH - NODE_WIDTH) / 2
      placeInColumn(node, x, notesTop)
    })
    return { positions: focusMap, areas: areas.map(area => ({ ...area, height: laneHeight })) }
  }, [activeQuestionId, visibleNodes, focusPositions])
  const displayPositions = focusLayout ? focusLayout.positions : globalPositions
  const positionOf = id => moving?.id === id ? moving : displayPositions.get(id)
  const sizeOf = id => id === activeQuestionId ? HERO_SIZE : NODE_SIZE
  const cardRect = node => ({ ...positionOf(node.id), ...sizeOf(node.id) })
  const root = moving?.id === ROOT_NODE ? moving : rootPosition
  const questionPosition = displayPositions.get(activeQuestionId)
  const areas = focusLayout ? focusLayout.areas : []
  const quickNode = visibleNodes.find(node => node.id === quickEditId)
  const visibleNodeCount = visibleNodes.length
  const previousVisibleNodeCount = useRef(visibleNodeCount)
  const cards = mapOpen ? [
    ...(activeQuestionId ? [] : [{ ...root, id: ROOT_NODE, kind: 'root', width: ROOT_WIDTH, height: ROOT_HEIGHT }]),
    ...visibleNodes.map(node => ({ ...cardRect(node), id: node.id, kind: nodeKind(node) })),
  ] : null

  function keepPositions(movedId, newPosition) {
    const nextSource = { ...sourcePositions }
    for (const node of nodes) {
      if (node.sourceQuestion) nextSource[node.id] = node.id === movedId && !activeQuestionId ? newPosition : globalPositions.get(node.id)
    }
    setSourcePositions(nextSource)
    try {
      if (sourceKey) localStorage.setItem(sourceKey, JSON.stringify(nextSource))
    } catch { /* Keep the current positions if storage is unavailable. */ }
    return globalPositions
  }

  function findNewPosition() {
    const { clientWidth, clientHeight } = viewport.current
    const center = {
      x: Math.round((clientWidth / 2 - view.x) / scale - NODE_WIDTH / 2),
      y: Math.round((clientHeight / 2 - view.y) / scale - NODE_HEIGHT / 2),
    }
    const occupied = [
      { ...root, width: ROOT_WIDTH, height: ROOT_HEIGHT },
      ...Array.from(globalPositions.values(), position => ({ ...position, width: NODE_WIDTH, height: NODE_HEIGHT })),
    ]
    if (activeQuestionId) {
      const qPos = globalPositions.get(activeQuestionId) || ROOT
      const x = qPos.x + X_GAP
      let y = qPos.y
      while (occupied.some(card => overlapsCard(x, y, card))) y += Y_GAP
      return { x, y }
    }
    const offsets = [
      [0, 0], [0, Y_GAP], [0, -Y_GAP], [NODE_WIDTH + 32, 0], [-NODE_WIDTH - 32, 0],
      [NODE_WIDTH + 32, Y_GAP], [-NODE_WIDTH - 32, Y_GAP],
    ]
    for (const [dx, dy] of offsets) {
      const x = center.x + dx, y = center.y + dy
      if (!occupied.some(card => overlapsCard(x, y, card))) return { x, y }
    }
    while (occupied.some(card => overlapsCard(center.x, center.y, card))) center.y += Y_GAP
    return center
  }

  function keepFocusPosition(id, point) {
    const next = {
      ...focusPositions,
      [activeQuestionId]: { ...focusPositions[activeQuestionId], [id]: point },
    }
    setFocusPositions(next)
    try {
      if (focusKey) localStorage.setItem(focusKey, JSON.stringify(next))
    } catch { /* Keep the current positions if storage is unavailable. */ }
  }

  useImperativeHandle(actions, () => ({ findNewPosition, keepPositions, keepFocusPosition }))

  function revealCard(card) {
    const surface = viewport.current
    if (!card || !surface) return
    const { clientWidth, clientHeight } = surface
    if (!clientWidth || !clientHeight) return
    const rect = card.getBoundingClientRect()
    const bounds = surface.getBoundingClientRect()
    const x = (rect.left - bounds.left - view.x) / scale
    const y = (rect.top - bounds.top - view.y) / scale
    setView(current => {
      const dx = panToReveal(x * current.scale + current.x, rect.width / scale * current.scale, clientWidth)
      const dy = panToReveal(y * current.scale + current.y, rect.height / scale * current.scale, clientHeight)
      return dx || dy ? { ...current, x: current.x + dx, y: current.y + dy } : current
    })
  }

  useEffect(() => {
    if (!activeQuestionId) revealCard(viewport.current?.querySelector('.thought-root'))
  }, [])

  useEffect(() => {
    const nodeRemoved = visibleNodeCount < previousVisibleNodeCount.current
    previousVisibleNodeCount.current = visibleNodeCount
    if (selectedId && !nodeRemoved) revealCard(viewport.current?.querySelector('.thought-card.is-selected'))
  }, [selectedId, visibleNodeCount, organizerOpen])

  useLayoutEffect(() => {
    const previous = previousQuestionId.current
    if (previous === activeQuestionId) return
    previousQuestionId.current = activeQuestionId
    viewByQuestion.current.set(previous, view)
    clearWire()
    setPinnedEdge(null)
    const removed = previous && (!globalPositions.has(previous) || hiddenSourceIds.has(previous))
    if (removed) return
    const saved = viewByQuestion.current.get(activeQuestionId)
    if (saved) setView(saved)
    else if (questionPosition) fitBoard()
  }, [activeQuestionId])

  useEffect(() => {
    const surface = viewport.current
    let pinchScale = null
    const zoomFromEvent = (event, factor) => {
      const rect = surface.getBoundingClientRect()
      const x = Number.isFinite(event.clientX) ? event.clientX - rect.left : rect.width / 2
      const y = Number.isFinite(event.clientY) ? event.clientY - rect.top : rect.height / 2
      setView(current => zoomAt(current, current.scale * factor, x, y))
    }
    const wheel = event => {
      event.preventDefault()
      if (gesture.current || linking.current || pinchScale !== null) return
      const unit = event.deltaMode === 1 ? 16 : 1
      const dx = event.deltaX * (event.deltaMode === 2 ? surface.clientWidth : unit)
      const dy = event.deltaY * (event.deltaMode === 2 ? surface.clientHeight : unit)
      const modified = event.ctrlKey || event.metaKey
      if (modified || inputMode === 'mouse' && !event.shiftKey) {
        if (dy) zoomFromEvent(event, Math.exp(-Math.max(-160, Math.min(160, dy)) * (modified ? .006 : .0015)))
      } else {
        const horizontal = event.shiftKey && !dx
        setView(current => ({ ...current, x: current.x - (horizontal ? dy : dx), y: current.y - (horizontal ? 0 : dy) }))
      }
    }
    const startPinch = event => {
      event.preventDefault()
      pinchScale = 1
    }
    const changePinch = event => {
      event.preventDefault()
      if (!gesture.current && pinchScale && event.scale > 0) zoomFromEvent(event, event.scale / pinchScale)
      if (event.scale > 0) pinchScale = event.scale
    }
    const stopPinch = event => {
      event.preventDefault()
      pinchScale = null
    }
    const clearSpace = () => { spaceDown.current = false }
    const listeners = { wheel, gesturestart: startPinch, gesturechange: changePinch, gestureend: stopPinch }
    for (const [name, handler] of Object.entries(listeners)) surface.addEventListener(name, handler, { passive: false })
    window.addEventListener('keyup', clearSpaceOnKey)
    window.addEventListener('blur', clearSpace)
    function clearSpaceOnKey(event) {
      if (event.code === 'Space') clearSpace()
    }
    return () => {
      for (const [name, handler] of Object.entries(listeners)) surface.removeEventListener(name, handler)
      window.removeEventListener('keyup', clearSpaceOnKey)
      window.removeEventListener('blur', clearSpace)
    }
  }, [inputMode])

  function zoomBy(amount) {
    const { clientWidth, clientHeight } = viewport.current
    setView(current => zoomAt(current, Math.round((current.scale + amount) * 10) / 10, clientWidth / 2, clientHeight / 2))
  }

  function fitCards(cards) {
    const { clientWidth, clientHeight } = viewport.current
    const { x: left, y: top, width, height } = boardBounds(cards)
    const topPadding = 16
    const availableHeight = Math.max(1, clientHeight - topPadding - 82)
    const scale = Math.min(1, (clientWidth - 48) / width, availableHeight / height)
    // Snap the fitted transform to keep scaled controls stable at narrow widths.
    const fitScale = Math.max(MIN_SCALE, Math.floor(scale * 256) / 256)
    setView({
      scale: fitScale,
      x: Math.round((clientWidth - width * fitScale) / 2 - left * fitScale),
      y: Math.round((availableHeight - height * fitScale) / 2 + topPadding - top * fitScale),
    })
  }

  function fitBoard() {
    fitCards([
      ...(areas.length ? areas : [{ ...root, width: ROOT_WIDTH, height: ROOT_HEIGHT }]),
      ...visibleNodes.map(cardRect),
    ])
  }

  function centerAt(x, y) {
    const { clientWidth, clientHeight } = viewport.current
    setView(current => ({ ...current, x: clientWidth / 2 - x * current.scale, y: clientHeight / 2 - y * current.scale }))
  }

  function resetView() {
    if (questionPosition) {
      fitBoard()
    } else {
      setView(HOME_VIEW)
      revealCard(viewport.current?.querySelector('.thought-root'))
    }
  }

  function begin(event, id = null) {
    if (gesture.current || linking.current || event.button !== 0 && event.button !== 1) return
    const navigation = event.button === 1 || spaceDown.current
    if (navigation) {
      event.preventDefault()
      id = null
    }
    gesture.current = {
      id, navigation, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      position: id === ROOT_NODE ? rootPosition : id ? displayPositions.get(id) : view,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event) {
    const active = gesture.current
    if (!active || active.pointer !== event.pointerId) return
    const dx = event.clientX - active.x, dy = event.clientY - active.y
    if (!active.moved && Math.hypot(dx, dy) < 5) return
    active.moved = true
    if (active.id) {
      active.next = {
        x: Math.round(active.position.x + dx / scale),
        y: Math.round(active.position.y + dy / scale),
      }
      setMoving({ id: active.id, ...active.next })
    } else {
      setView(current => ({ ...current, x: active.position.x + dx, y: active.position.y + dy }))
      setPanning(true)
    }
  }

  function end(event) {
    const active = gesture.current
    if (!active || event.pointerId !== active.pointer) return
    gesture.current = null
    setMoving(null); setPanning(false)
    if (event.type === 'pointercancel') return
    if (active.id && active.next) {
      if (activeQuestionId) {
        keepFocusPosition(active.id, active.next)
      } else {
        keepPositions(active.id, active.next)
        if (active.id === ROOT_NODE) setRootPosition(active.next)
        if (nodes.some(node => !node.sourceQuestion && (node.id === active.id || !node.position))) onMove(active.id, active.next, globalPositions)
        try {
          if (active.id === ROOT_NODE && rootKey) localStorage.setItem(rootKey, JSON.stringify(active.next))
        } catch { /* Keep the current position if storage is unavailable. */ }
      }
    }
    if (!active.id && !active.moved && !active.navigation) onSelect(null)
  }

  function portPoint(id, direction) {
    const isRoot = id === ROOT_NODE
    const position = isRoot ? root : positionOf(id)
    if (!position) return null
    if (id === activeQuestionId && direction === 'out') {
      return { x: position.x + HERO_WIDTH / 2, y: position.y + HERO_HEIGHT, vertical: true }
    }
    const { width, height } = isRoot ? { width: ROOT_WIDTH, height: ROOT_HEIGHT } : sizeOf(id)
    return {
      x: position.x + (direction === 'out' ? width : 0),
      y: position.y + height / 2,
    }
  }

  function endpoints(origin, target) {
    const parent = origin.direction === 'out' ? origin.id : target
    const child = origin.direction === 'out' ? target : origin.id
    const parentId = parent === ROOT_NODE ? null : parent
    return target && canLinkThoughtNode(nodes, parentId, child) ? { parentId, child } : null
  }

  function choosePort(id, direction) {
    if (linkOrigin?.direction !== direction && linkOrigin) {
      const edge = endpoints(linkOrigin, id)
      if (edge) {
        onConnect(edge.parentId, edge.child)
        setLinkOrigin(null)
        return
      }
    }
    setLinkOrigin(linkOrigin?.id === id && linkOrigin.direction === direction ? null : { id, direction })
  }

  function linkTarget(event, origin) {
    const hit = document.elementFromPoint(event.clientX, event.clientY)
    if (hit?.closest(`.thought-port-${origin.direction}`)) return null
    const card = hit?.closest('.thought-card')
    if (!card || !viewport.current.contains(card)) return null
    const id = card.classList.contains('thought-root') ? ROOT_NODE : card.dataset.nodeId
    return endpoints(origin, id) ? id : null
  }

  function updateWire(event) {
    const active = linking.current
    if (active?.pointer !== event.pointerId) return
    if (!active.moved && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 5) return
    active.moved = true
    setLinkOrigin(null)
    const rect = viewport.current.getBoundingClientRect()
    setWire({
      id: active.id, direction: active.direction,
      target: linkTarget(event, active),
      point: { x: (event.clientX - rect.left - view.x) / scale, y: (event.clientY - rect.top - view.y) / scale },
    })
  }

  function clearWire() {
    linking.current = null
    setWire(null)
    setLinkOrigin(null)
    setWireMenu(null)
  }

  function closeWireMenu(restoreFocus = false) {
    if (restoreFocus) wireMenu?.trigger.focus({ preventScroll: true })
    setWireMenu(null)
  }

  function finishWire(event) {
    const active = linking.current
    if (active?.pointer !== event.pointerId) return
    linking.current = null
    setWire(null)
    if (event.type !== 'pointerup') return
    if (!active.moved) {
      choosePort(active.id, active.direction)
      return
    }
    const target = linkTarget(event, active)
    const edge = endpoints(active, target)
    if (edge) {
      onConnect(edge.parentId, edge.child)
      return
    }
    const hit = document.elementFromPoint(event.clientX, event.clientY)
    if (active.direction !== 'out' || !viewport.current.contains(hit) || hit.closest('.thought-card, button')) return
    const rect = viewport.current.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    onCloseQuick()
    setWireMenu({
      x, y, trigger: event.currentTarget,
      parentId: active.id === ROOT_NODE ? null : active.id,
      position: { x: Math.round((x - view.x) / scale), y: Math.round((y - view.y) / scale) },
    })
  }

  function chooseWireType(kind) {
    const { parentId, position } = wireMenu
    closeWireMenu()
    onCreateNode(kind, { parentId, position })
  }

  function cardCopy(id) {
    return Array.from(viewport.current.querySelectorAll('.thought-card[data-node-id]'))
      .find(card => card.dataset.nodeId === id)?.querySelector('.thought-card-copy')
  }

  function closeQuickEditor() {
    onCloseQuick()
    cardCopy(quickEditId)?.focus({ preventScroll: true })
  }

  function renderPort(id, direction, title, linked = false) {
    const label = direction === 'out' ? `从 ${title} 拉出连线` : `为 ${title} 连接上级`
    return <button type="button" className={`thought-port thought-port-${direction}${linked ? ' is-linked' : ''}`}
      aria-label={label} title={label} aria-pressed={linkOrigin?.id === id && linkOrigin.direction === direction}
      onPointerDown={event => {
        if (event.button !== 0 || gesture.current || linking.current) return
        linking.current = { id, direction, pointer: event.pointerId, x: event.clientX, y: event.clientY }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={updateWire} onPointerUp={finishWire} onPointerCancel={finishWire} onLostPointerCapture={finishWire}
      onClick={event => { if (event.detail === 0) choosePort(id, direction) }} />
  }

  const wirePath = wire && (wire.direction === 'out'
    ? edgePath(portPoint(wire.id, 'out'), portPoint(wire.target, 'in') || wire.point)
    : edgePath(portPoint(wire.target, 'out') || wire.point, portPoint(wire.id, 'in')))

  return (
    <div className="thought-board" onKeyDown={event => {
      if (event.key !== 'Escape') return
      if (wireMenu) closeWireMenu(true)
      else if (wire || linkOrigin) clearWire()
      else if (quickNode) closeQuickEditor()
      else if (pinnedEdge) setPinnedEdge(null)
      else return
      event.stopPropagation()
    }}>
      {areas.length > 0 && <div className="thought-area-nav" role="group" aria-label="分区定位">
        {areas.map(area => <button type="button" className="btn btn-ghost btn-sm" key={area.id}
          onClick={() => fitCards([{ ...area, height: Math.min(area.height, 270) }])}>{area.label}</button>)}
      </div>}
      <div ref={viewport} className={`thought-viewport${panning ? ' is-panning' : ''}${wire || linkOrigin ? ' is-wiring' : ''}`} tabIndex={0} role="region" aria-label="思路树画布" aria-describedby={inputHelpId}
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${GRID_SIZE * scale}px ${GRID_SIZE * scale}px`,
          '--thought-port-size': `${Math.min(58, Math.max(32, 24 / scale))}px` }}
        onFocusCapture={event => {
          if (event.target.matches(':focus-visible:not(.thought-card-remove)')) {
            revealCard(event.target.closest('.thought-card, .thought-area-actions button, .thought-edge-disconnect'))
          }
        }}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return
          if (event.code === 'Space') {
            event.preventDefault()
            spaceDown.current = true
            return
          }
          if (event.ctrlKey || event.metaKey || event.altKey) return
          if (['+', '=', '-', '0', 'Home'].includes(event.key)) {
            event.preventDefault()
            if (event.key === '0') fitBoard()
            else if (event.key === 'Home') resetView()
            else zoomBy(event.key === '-' ? -.1 : .1)
            return
          }
          const direction = PAN_KEYS[event.key]
          if (!direction) return
          event.preventDefault()
          setView(current => ({ ...current, x: current.x - direction[0], y: current.y - direction[1] }))
        }}
        onPointerDownCapture={event => {
          closeWireMenu()
          if (!event.target.closest('.thought-edge-group')) setPinnedEdge(null)
          if (event.button === 1 || spaceDown.current) begin(event)
        }}
        onPointerDown={event => {
          if (event.button === 0 && !event.target.closest('.thought-card, .thought-edge-group, button')) {
            onCloseQuick()
            setLinkOrigin(null)
            viewport.current.focus({ preventScroll: true })
            begin(event)
          }
        }}
        onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <div className="thought-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${scale})` }}>
          {areas.map((area, index) => <section key={area.id} className={`thought-area${area.empty ? ' is-empty' : ''}`} data-area={area.id} aria-label={area.label}
            style={{ left: area.x, top: area.y, width: area.width, height: area.height }}>
            <div className="thought-area-head">
              <span className="thought-area-index" aria-hidden="true">0{index + 1}</span>
              <h2>{area.label}</h2>
            </div>
            {area.empty && <p>{area.hint}<br />从上方小问拖线到这里，或点下方按钮新建。</p>}
            <div className="thought-area-actions">
              {area.kinds.map(kind => <button type="button" key={kind} className="btn btn-ghost btn-sm"
                aria-label={`添加 ${THOUGHT_NODE_TYPES[kind].label}`} onClick={() => onCreateNode(kind)}>
                <IconPlus size={13} /><i className="thought-kind-dot" data-kind={kind} aria-hidden="true" />{THOUGHT_NODE_TYPES[kind].label}
              </button>)}
            </div>
          </section>)}
          {areas.slice(0, -1).map(area => (
            <span key={area.id} className="thought-area-flow" aria-hidden="true"
              style={{ left: area.x + area.width, top: area.y + 21, width: FOCUS_AREA_GAP }} />
          ))}
          <svg className="thought-edges" width="100%" height="100%">
            <defs><marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <polygon points="0,1.5 9,5 0,8.5 2,5" className="thought-arrowhead" />
            </marker></defs>
            {visibleNodes.flatMap(node => thoughtParents(node).filter(id => id === null ? !activeQuestionId : visibleIds.has(id)).map(id => {
              const parentId = id ?? ROOT_NODE
              const key = JSON.stringify([id, node.id])
              return <ThoughtEdge key={key} parentId={id} childId={node.id} arrowId={arrowId}
                from={portPoint(parentId, 'out')} to={portPoint(node.id, 'in')} scale={scale}
                selected={node.id === selectedId || parentId === selectedId} pinned={pinnedEdge === key}
                onPin={() => setPinnedEdge(key)}
                onDisconnect={event => {
                  const focused = document.activeElement === event.currentTarget
                  setPinnedEdge(null)
                  onConnect(id, node.id, true)
                  if (focused) cardCopy(node.id)?.focus({ preventScroll: true })
                }} />
            }))}
            {wirePath && <path className="thought-wire-preview" aria-hidden="true" d={wirePath} />}
          </svg>
          {!activeQuestionId && <div className={`thought-card thought-root${wire?.target === ROOT_NODE ? ' is-link-target' : ''}`} data-kind="root" style={{ left: root.x, top: root.y, width: ROOT_WIDTH, height: ROOT_HEIGHT }}
            onPointerDown={event => { if (!event.target.closest('button')) begin(event, ROOT_NODE) }}>
            <div className="thought-card-copy">
              <small>当前题目{questionCount > 0 ? ` · ${questionCount} 个小问` : ''}</small>
              <strong className="thought-excerpt" title={title}>{title}</strong>
              {summary && <span className="thought-excerpt">{summary}</span>}
            </div>
            {renderPort(ROOT_NODE, 'out', '当前题目')}
          </div>}
          {visibleNodes.map(node => {
            const { x, y, width, height } = cardRect(node)
            const focused = node.id === activeQuestionId
            const kind = nodeKind(node)
            const type = THOUGHT_NODE_TYPES[kind]
            const excerpt = node.idea || (focused ? '写下这道小问要回答的内容。' : type.field)
            const stepCount = node.steps?.filter(step => step.action?.trim() || step.method?.trim()).length || 0
            const hasRefs = node.refs?.length > 0
            const showQuote = node.quote?.trim() && !node.sourceQuestion && (node.kind !== 'note' || node.steps?.length > 0 || hasRefs)
            return (
              <div key={node.id} data-node-id={node.id} data-kind={kind} className={`thought-card${node.kind === 'question' ? ' thought-question' : ''}${focused ? ' is-focused-hero' : ''}${selectedId === node.id ? ' is-selected' : ''}${wire?.target === node.id ? ' is-link-target' : ''}`}
                style={{ left: x, top: y, width, height }}>
                <button type="button" className="thought-card-copy" title={node.title} aria-label={node.title || '未命名思路'} aria-pressed={selectedId === node.id}
                  onPointerDown={event => { if (!focused) begin(event, node.id) }}
                  onPointerUp={event => { if (event.button === 0 && gesture.current?.id === node.id && !gesture.current.moved) onSelect(node.id) }}
                  onClick={event => { if (focused || event.detail === 0) onSelect(node.id) }}
                  onDoubleClick={event => node.sourceQuestion ? onEdit(node, event.currentTarget) : onQuickEdit(node)}>
                  {!focused && <small className="thought-node-kind"><i className="thought-kind-dot" aria-hidden="true" />{type.label}</small>}
                  <strong>{node.title || '未命名思路'}</strong>
                  {excerpt && <span className="thought-excerpt">{excerpt}</span>}
                </button>
                <div className="thought-card-actions">
                  <div className="thought-card-status">
                    {showQuote && <span>有依据</span>}
                    {stepCount > 0 && <span>{stepCount} 步</span>}
                    {hasRefs && <span>已挂表</span>}
                  </div>
                  {node.kind === 'question' && !focused && (
                    <button type="button" className="btn btn-ghost btn-sm thought-card-focus" aria-label={`梳理 ${node.title}`}
                      onClick={() => onFocusQuestion(node.id)}>梳理</button>
                  )}
                  {focused
                    ? <button type="button" className="btn btn-ghost btn-sm thought-hero-edit" onClick={event => onEdit(node, event.currentTarget)}>
                      {node.sourceQuestion ? '查看小问' : '编辑小问'}
                    </button>
                    : <button type="button" className="ico-btn" onClick={event => onEdit(node, event.currentTarget)} aria-label={`${node.sourceQuestion ? '查看' : '编辑'} ${node.title}`} title={node.sourceQuestion ? '查看小问原文' : '编辑节点'}><IconEdit size={14} /></button>}
                  <button type="button" className="ico-btn thought-node-ask" onClick={event => onAsk(node, event.currentTarget)} aria-label={`询问 ${node.title}`} title="针对节点提问"><IconSparkles size={14} /></button>
                  <button type="button" className="ico-btn thought-card-remove"
                    onClick={event => onRemove(node, event.currentTarget)}
                    aria-label={`${node.sourceQuestion ? '移除' : '删除'} ${node.title}`}
                    title={node.sourceQuestion ? '从画布移除小问' : '删除节点'}><IconTrash size={14} /></button>
                </div>
                {!node.sourceQuestion && renderPort(node.id, 'in', node.title, thoughtParents(node).some(id => id === null ? !activeQuestionId : visibleIds.has(id)))}
                {renderPort(node.id, 'out', node.title, kind === 'note' && linkedOutputs.has(node.id))}
              </div>
            )
          })}
        </div>
      </div>
      {wireMenu && <ThoughtWireMenu viewport={viewport} point={wireMenu} onClose={() => closeWireMenu(true)} onChoose={chooseWireType} />}
      {quickNode && <ThoughtQuickEditor key={quickNode.id} node={quickNode} initial={quickDraft} viewport={viewport} view={view}
        rect={cardRect(quickNode)} floating={floating} onClose={closeQuickEditor}
        onSave={fields => { onSaveQuick(quickNode.id, fields); closeQuickEditor() }}
        onDetails={fields => onEdit(quickNode, cardCopy(quickNode.id), fields)} />}
      <div className="thought-navigation">
        <div className="thought-zoom" role="group" aria-label="画布缩放">
          <button type="button" aria-label="缩小画布" disabled={scale <= MIN_SCALE} onClick={() => zoomBy(-.1)}>−</button>
          <button type="button" aria-label="重置视图" title={questionPosition ? '回到小问分区' : '回到题目并恢复 100%'} onClick={resetView}>{Math.round(scale * 100)}%</button>
          <button type="button" aria-label="放大画布" disabled={scale >= MAX_SCALE} onClick={() => zoomBy(.1)}>＋</button>
          <button type="button" className="thought-fit" title="缩放到全部节点" onClick={fitBoard}>全览</button>
          <button type="button" className="thought-fit" aria-expanded={mapOpen} aria-controls={mapOpen ? mapId : undefined}
            onClick={() => setMapOpen(value => !value)}>小地图</button>
        </div>
        <select className="thought-input-mode" aria-label="画布操作模式" title={INPUT_HINTS[inputMode]} aria-describedby={inputHelpId} value={inputMode} onChange={event => {
          const nextMode = event.target.value
          setInputMode(nextMode)
          try { localStorage.setItem(INPUT_MODE_KEY, JSON.stringify(nextMode)) } catch { /* Use the current preference. */ }
        }}>
          <option value="mouse">鼠标模式</option>
          <option value="trackpad">触控板模式</option>
        </select>
        <span className="thought-input-hint" id={inputHelpId}>{wire ? '拖到卡片连线，或从输出端拖到空白处新建 · Esc 取消' : linkOrigin ? '选择另一端口完成连线 · Esc 取消' : INPUT_HINTS[inputMode]}</span>
        {cards && <ThoughtMinimap id={mapId} viewport={viewport} cards={cards}
          anchor={questionPosition ? { x: questionPosition.x + HERO_WIDTH / 2, y: questionPosition.y + HERO_HEIGHT / 2 }
            : { x: root.x + ROOT_WIDTH / 2, y: root.y + ROOT_HEIGHT / 2 }} view={view} selectedId={selectedId}
          onNavigate={centerAt} onPan={(x, y) => setView(current => ({ ...current, x: current.x - x, y: current.y - y }))} />}
      </div>
    </div>
  )
})

export default ThoughtBoard

function ThoughtEdge({ parentId, childId, from, to, scale, arrowId, selected, pinned, onPin, onDisconnect }) {
  const pathId = useId()
  const size = 24 / scale
  const turn = edgeTurn(from, to)
  const x = (turn?.x ?? (from.x + to.x) / 2) - size / 2
  const y = (turn ? turn.y + turn.radius : (from.y + to.y) / 2) - size / 2
  return (
    <g className={`thought-edge-group${selected ? ' is-selected' : ''}${pinned ? ' is-pinned' : ''}`}>
      <path id={pathId} data-edge-from={parentId ?? ''} data-edge-to={childId} aria-hidden="true"
        className={`thought-edge${selected ? ' is-selected' : ''}`} d={edgePath(from, to, turn)} markerEnd={`url(#${arrowId})`} />
      <use href={`#${pathId}`} className="thought-edge-hit" aria-hidden="true" onClick={onPin} />
      <foreignObject x={x} y={y} width={size} height={size}>
        <button type="button" className="thought-edge-disconnect" aria-label="断开连线" title="断开连线"
          style={{ fontSize: size * .75 }} onClick={onDisconnect}><span aria-hidden="true">×</span></button>
      </foreignObject>
    </g>
  )
}

function usePopupPosition(popup, viewport, anchor, avoidFloating = false) {
  useLayoutEffect(() => {
    const surface = viewport.current
    const element = popup.current
    const floating = avoidFloating && surface.closest('.thought-main')?.querySelector('.thought-floating:not(.thought-quote-panel)')
    function place() {
      const { clientWidth, clientHeight } = surface
      element.style.maxHeight = ''
      const width = element.offsetWidth
      const height = element.offsetHeight
      const gap = 8
      const clampX = x => Math.max(gap, Math.min(x, clientWidth - width - gap))
      const clampY = y => Math.max(gap, Math.min(y, clientHeight - height - gap))
      let point = { x: clampX(anchor.x), y: clampY(anchor.y) }
      if (anchor.width) {
        const surfaceRect = surface.getBoundingClientRect()
        const floatingRect = floating ? floating.getBoundingClientRect() : null
        const right = anchor.x + anchor.width
        const bottom = anchor.y + anchor.height
        const alignedX = clampX(anchor.x)
        const clearX = floatingRect ? Math.max(gap, Math.min(alignedX, floatingRect.left - surfaceRect.left - width - gap)) : alignedX
        const candidates = [
          { x: right + gap, y: clampY(anchor.y) },
          { x: anchor.x - width - gap, y: clampY(anchor.y) },
          { x: alignedX, y: bottom + gap },
          { x: alignedX, y: anchor.y - height - gap },
        ]
        if (clearX !== alignedX) candidates.push(
          { x: clearX, y: bottom + gap }, { x: clearX, y: anchor.y - height - gap },
        )
        const obstacles = Array.from(surface.closest('.thought-surface').querySelectorAll(
          '.thought-tools, .thought-navigation, .thought-area-actions',
        ), item => item.getBoundingClientRect())
        if (floatingRect) obstacles.push(floatingRect)
        const cards = Array.from(surface.querySelectorAll('.thought-card'), card => card.getBoundingClientRect())
        const fits = ({ x, y }) => x >= gap && x + width <= clientWidth - gap && y >= gap && y + height <= clientHeight - gap
        const clear = ({ x, y }, rects, margin = 0) => rects.every(rect =>
          x + width <= rect.left - surfaceRect.left - margin || x >= rect.right - surfaceRect.left + margin
          || y + height <= rect.top - surfaceRect.top || y >= rect.bottom - surfaceRect.top)
        point = candidates.find(candidate => fits(candidate) && clear(candidate, obstacles) && clear(candidate, cards, 6))
          || candidates.find(candidate => fits(candidate) && clear(candidate, obstacles))
        if (!point) {
          const roomAbove = anchor.y - 2 * gap
          const roomBelow = clientHeight - bottom - 2 * gap
          const useBelow = roomBelow >= roomAbove
          element.style.maxHeight = `${Math.max(0, useBelow ? roomBelow : roomAbove)}px`
          const popupHeight = element.offsetHeight
          const y = useBelow ? bottom + gap : anchor.y - popupHeight - gap
          point = { x: clearX, y: Math.max(gap, Math.min(y, clientHeight - popupHeight - gap)) }
        }
      }
      element.style.left = `${point.x}px`
      element.style.top = `${surface.offsetTop + point.y}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(surface)
    observer.observe(element)
    if (floating) observer.observe(floating)
    return () => observer.disconnect()
  }, [popup, viewport, anchor.x, anchor.y, anchor.width, anchor.height, avoidFloating])
}

function ThoughtWireMenu({ viewport, point, onClose, onChoose }) {
  const popup = useRef(null)
  usePopupPosition(popup, viewport, point)
  useLayoutEffect(() => {
    popup.current.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  return (
    <section className="thought-wire-menu" ref={popup} role="dialog" aria-label="拖线新建卡片">
      <strong>拖线新建卡片</strong>
      {WIRE_TYPES.map(kind => (
        <button key={kind} type="button" className="btn btn-ghost btn-sm" onClick={() => onChoose(kind)}>
          <i className="thought-kind-dot" data-kind={kind} aria-hidden="true" />{THOUGHT_NODE_TYPES[kind].label}
        </button>
      ))}
      <button type="button" className="btn btn-ghost btn-sm thought-wire-cancel" onClick={onClose}>取消</button>
    </section>
  )
}

function ThoughtQuickEditor({ node, initial, viewport, view, rect, floating, onClose, onSave, onDetails }) {
  const popup = useRef(null)
  const titleInput = useRef(null)
  const ideaInput = useRef(null)
  const [fields, setFields] = useState(() => {
    const content = initial || node
    return { title: content.title || '', idea: content.idea || '', quote: content.quote || '' }
  })
  const kind = nodeKind(node)
  const type = THOUGHT_NODE_TYPES[kind]
  const isNote = node.kind === 'note'
  usePopupPosition(popup, viewport, {
    x: view.x + rect.x * view.scale, y: view.y + rect.y * view.scale,
    width: rect.width * view.scale, height: rect.height * view.scale,
  }, floating)
  useLayoutEffect(() => {
    const input = isNote ? ideaInput.current : titleInput.current
    input.focus({ preventScroll: true })
    if (!isNote) input.select()
  }, [isNote])

  function change(event) {
    const { name, value } = event.target
    setFields(current => ({ ...current, [name]: value }))
  }

  function editedFields() {
    const title = fields.title.trim()
    if (!isNote || (title && !/^(批注|思路) \d+$/.test(title))) return fields
    const firstLine = fields.idea.trim().split(/\r\n?|\n/, 1)[0].trim()
    if (!firstLine) return fields
    const characters = Array.from(firstLine)
    return { ...fields, title: characters.length > 16 ? `${characters.slice(0, 16).join('')}…` : firstLine }
  }

  return (
    <form className="thought-quick-editor" ref={popup} data-kind={kind} data-quick-mode={isNote ? 'note' : undefined}
      role="dialog" aria-label={isNote ? '编辑白板批注' : '轻编辑思路卡片'}
      onSubmit={event => { event.preventDefault(); onSave(editedFields()) }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
          event.preventDefault()
          onSave(editedFields())
        }
      }}>
      {!isNote && <label>卡片标题<input ref={titleInput} name="title" value={fields.title} onChange={change} /></label>}
      <label>{isNote ? '批注内容' : type.label}<textarea ref={ideaInput} name="idea" rows={isNote ? 4 : 3}
        value={fields.idea} onChange={change} placeholder={isNote ? '随手写下想法、提醒或注意点…' : type.field} /></label>
      {!isNote && <label>题目依据<input name="quote" value={fields.quote} onChange={change} placeholder="题干原句或附件位置（选填）" /></label>}
      <div className="thought-quick-actions">
        <button type="button" className="btn btn-ghost btn-sm thought-quick-details" onClick={() => onDetails(editedFields())}>
          {isNote ? '转为正式卡片 / 详细整理 →' : '详细步骤与数据 →'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>取消</button>
        <button type="submit" className="btn btn-primary btn-sm" title="Ctrl 或 Cmd + Enter">保存</button>
      </div>
    </form>
  )
}

function ThoughtMinimap({ id, viewport, cards, anchor, view, selectedId, onNavigate, onPan }) {
  const [size, setSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const surface = viewport.current
    function measure() {
      setSize({ width: surface.clientWidth, height: surface.clientHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    return () => observer.disconnect()
  }, [viewport])

  const bounds = boardBounds(cards)
  const scale = Math.min((MAP_WIDTH - 22) / bounds.width, (MAP_HEIGHT - 20) / bounds.height)
  const left = bounds.x - (MAP_WIDTH / scale - bounds.width) / 2
  const top = bounds.y - (MAP_HEIGHT / scale - bounds.height) / 2
  const x = point => (point - left) * scale
  const y = point => (point - top) * scale
  const edge = (point, limit) => Math.min(limit - 2, Math.max(2, point))
  const frameLeft = edge(x(-view.x / view.scale), MAP_WIDTH)
  const frameRight = edge(x((size.width - view.x) / view.scale), MAP_WIDTH)
  const frameTop = edge(y(-view.y / view.scale), MAP_HEIGHT)
  const frameBottom = edge(y((size.height - view.y) / view.scale), MAP_HEIGHT)

  function navigate(event) {
    const rect = event.currentTarget.querySelector('svg').getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    onNavigate(left + px * MAP_WIDTH / scale, top + py * MAP_HEIGHT / scale)
  }

  return (
    <button id={id} type="button" className="thought-minimap" aria-label="小地图导航"
      title="点击或拖动定位，方向键平移，回车定位到题目"
      onPointerDown={event => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        navigate(event)
      }}
      onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) navigate(event) }}
      onClick={event => { if (event.detail === 0) onNavigate(anchor.x, anchor.y) }}
      onKeyDown={event => {
        const direction = PAN_KEYS[event.key]
        if (!direction) return
        event.preventDefault()
        onPan(direction[0], direction[1])
      }}>
      <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden="true">
        {cards.map(card => (
          <rect key={card.id === ROOT_NODE ? 'root' : `node:${card.id}`} data-kind={card.kind} x={x(card.x)} y={y(card.y)}
            width={card.width * scale} height={card.height * scale} rx={2}
            className={card.id === ROOT_NODE || card.id === selectedId ? 'is-marked' : undefined} />
        ))}
        <rect className="thought-minimap-view" x={frameLeft} y={frameTop}
          width={Math.max(1, frameRight - frameLeft)} height={Math.max(1, frameBottom - frameTop)} rx={3} />
      </svg>
    </button>
  )
}
