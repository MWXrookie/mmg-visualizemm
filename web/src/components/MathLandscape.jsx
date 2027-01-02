import React, { useRef, useState } from 'react'
import { prefersReducedMotion, useDecorLoop, useOrnamentPointer } from './decorMotion.js'
import './decor.css'

// Sample a height field in parallel sections and project it onto the page.
function heightAt(x, y, mode) {
  return mode === 'secondary'
    ? Math.sin(x * 1.8 + y) * 42
    : mode === 'university/experiments'
      ? Math.cos(x * 2 + y * 0.8) * 42 * Math.exp(-y * y * 0.16)
      : 105 * Math.exp(-((x - 0.9) ** 2 + (y + 0.2) ** 2) * 0.65) +
        57 * Math.exp(-((x + 1.7) ** 2 + (y - 0.1) ** 2) * 0.95)
}

// view: yaw turns the surface around its vertical axis, lift scales the relief, phase drifts the field.
function project(x, y, mode, view) {
  const c = Math.cos(view.yaw), s = Math.sin(view.yaw)
  const xr = x * c - y * s
  const yr = x * s + y * c
  const height = heightAt(xr + view.phase, yr, mode) * view.lift
  return [245 + 58 * x + 30 * y, 152 + 24 * y - height + view.tilt * y * 10].map(Math.round)
}

function trace(mode, fixed, view, cross = false) {
  return Array.from({ length: 65 }, (_, i) => {
    const t = i / 32 - 1
    return cross ? project(fixed, 2 * t, mode, view) : project(3 * t, fixed, mode, view)
  })
}

const REST = { yaw: 0, lift: 1, tilt: 0, phase: 0 }
const STYLE_LABELS = ['等高线', '渐变面', '采样点']

function Landscape({ mode }) {
  const root = useRef(null)
  const view = useRef({ ...REST, vyaw: 0, targetYaw: 0, targetLift: 1, targetTilt: 0, hoverX: null, dragging: false, pulse: 0, wave: 0, t: 0 })
  const [, force] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [styleStep, setStyleStep] = useState(0)
  const [resetting, setResetting] = useState(false)
  const resetTimer = useRef(0)
  const reduced = useRef(prefersReducedMotion())

  const wake = useDecorLoop(root, (dt) => {
    const v = view.current
    let active = false
    v.t += dt
    if (!v.dragging) {
      if (Math.abs(v.vyaw) > 0.01) {
        v.targetYaw += v.vyaw * dt
        v.vyaw *= Math.exp(-dt * 3)
        active = true
      } else v.vyaw = 0
      v.targetYaw = Math.max(-0.9, Math.min(0.9, v.targetYaw))
    }
    for (const [k, tk] of [['yaw', 'targetYaw'], ['lift', 'targetLift'], ['tilt', 'targetTilt']]) {
      const d = v[tk] - v[k]
      if (Math.abs(d) > 0.0015) {
        v[k] += d * Math.min(1, dt * (reduced.current ? 30 : 7))
        active = true
      } else v[k] = v[tk]
    }
    if (v.wave > 0) {
      v.wave = Math.max(0, v.wave - dt * 0.9)
      v.phase += dt * 2.2 * v.wave
      active = true
    }
    if (v.pulse > 0) {
      v.pulse = Math.max(0, v.pulse - dt * 1.5)
      active = true
    }
    if (v.hoverX !== null && !reduced.current) active = true
    force((n) => (n + 1) % 1000000)
    return active
  })

  const pointers = useOrnamentPointer({
    onStart() { view.current.dragging = true; view.current.vyaw = 0; setDragging(true); wake.current() },
    onDrag(dx, dy) {
      const v = view.current
      v.targetYaw = Math.max(-0.9, Math.min(0.9, v.targetYaw + dx * 0.006))
      v.vyaw = v.vyaw * 0.6 + dx * 0.006 * 60 * 0.4
      v.targetLift = Math.max(0.35, Math.min(1.6, v.targetLift - dy * 0.008))
      wake.current()
    },
    onRelease() { view.current.dragging = false; setDragging(false); wake.current() },
    onTap() {
      const v = view.current
      setStyleStep((n) => (n + 1) % 3)
      v.pulse = 1
      if (!reduced.current) v.wave = 1
      wake.current()
    },
    onHover(ev) {
      const v = view.current
      const r = ev.currentTarget.getBoundingClientRect()
      const nx = ((ev.clientX - r.left) / r.width) * 2 - 1
      const ny = ((ev.clientY - r.top) / r.height) * 2 - 1
      v.hoverX = nx
      v.hoverTilt = ny
      if (!reduced.current && !v.dragging) {
        v.targetTilt = Math.max(-1, Math.min(1, ny)) * 0.6
      }
      wake.current()
    },
    onHoverEnd() {
      const v = view.current
      v.hoverX = null
      v.targetTilt = 0
      wake.current()
    },
  })

  const onKeyDown = (ev) => {
    const v = view.current
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault()
      v.targetYaw += ev.key === 'ArrowLeft' ? -0.2 : 0.2
      wake.current()
    } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault()
      v.targetLift = Math.max(0.35, Math.min(1.6, v.targetLift + (ev.key === 'ArrowUp' ? 0.15 : -0.15)))
      wake.current()
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault()
      setStyleStep((n) => (n + 1) % 3)
      v.pulse = 1
      if (!reduced.current) v.wave = 1
      wake.current()
    } else if (ev.key === 'Escape' || ev.key === 'Home') {
      v.targetYaw = 0; v.targetLift = 1; v.targetTilt = 0
      flashReset()
      wake.current()
    }
  }
  const flashReset = () => {
    setResetting(true)
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setResetting(false), 520)
  }
  const onDoubleClick = (ev) => {
    ev.preventDefault(); ev.stopPropagation()
    const v = view.current
    v.targetYaw = 0; v.targetLift = 1; v.targetTilt = 0; v.vyaw = 0
    flashReset()
    wake.current()
  }

  const v = view.current
  const sections = Array.from({ length: 21 }, (_, i) => trace(mode, i / 5 - 2, v))
  const markerIndex = v.hoverX === null ? 42 : Math.max(4, Math.min(60, Math.round(32 + v.hoverX * 28)))
  const marker = sections[10][markerIndex]
  const sampleX = (((markerIndex / 32) - 1) * 3)
  const sampleZ = (heightAt(sampleX + v.phase, 0, mode) * v.lift / 42)
  const style = styleStep
  const gradKey = mode.replace(/\W/g, '-')

  return (
    <span
      ref={root}
      className={'math-landscape-hit' + (dragging ? ' is-dragging' : '') + (resetting ? ' is-reset' : '')}
      data-decor="landscape"
      data-mode={mode}
      data-style={style}
      data-yaw={v.yaw.toFixed(3)}
      data-lift={v.lift.toFixed(3)}
      role="button"
      tabIndex={0}
      aria-label="可交互曲面装饰：左右拖动或用左右方向键旋转，上下拖动或用上下方向键调整起伏，点击或按回车激起波纹，双击或按 Esc、Home 复位"
      title="拖动旋转 · 点击起波 · 双击复位"
      onKeyDown={onKeyDown}
      {...pointers}
      onDoubleClick={onDoubleClick}
    >
      <svg className="math-landscape" viewBox="0 0 490 238" aria-hidden="true" fill="none">
        <defs>
          <radialGradient id={`landscape-glow-${gradKey}`} cx="56%" cy="40%" r="48%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".18" />
            <stop offset="58%" stopColor="currentColor" stopOpacity=".05" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`landscape-fill-${gradKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".22" />
            <stop offset="65%" stopColor="currentColor" stopOpacity=".06" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="265" cy="112" rx="210" ry="96" fill={`url(#landscape-glow-${gradKey})`} className="decor-halo" />
        {style === 1 && sections.map((points, i) => (
          <polygon key={'f' + i} points={points.join(' ') + ` ${points[points.length - 1][0]},238 ${points[0][0]},238`} fill={`url(#landscape-fill-${gradKey})`} opacity=".55" />
        ))}
        <g stroke="currentColor" strokeLinejoin="round">
          {sections.map((points, i) => (
            <polyline key={i} strokeWidth={0.78 + i * 0.016} opacity={0.2 + 0.032 * i} points={points.join(' ')} />
          ))}
          {Array.from({ length: 31 }, (_, i) => (
            <polyline key={i} strokeWidth=".85" opacity=".32" points={trace(mode, i / 5 - 3, v, true).join(' ')} />
          ))}
        </g>
        <g className="decor-reticle" stroke="currentColor">
          <line x1="54" y1="211" x2="436" y2="211" strokeWidth=".75" opacity=".38" />
          {[90, 170, 250, 330, 410].map((tx) => (
            <line key={tx} x1={tx} y1="208" x2={tx} y2="214" strokeWidth=".85" opacity=".52" />
          ))}
        </g>
        <path d={`M${marker} V211`} stroke="currentColor" strokeDasharray="3 5" opacity=".78" />
        <polyline
          className="plot-trace"
          pathLength="1"
          stroke="var(--signal)"
          strokeWidth={style === 2 ? 3.5 : 2.7}
          points={sections[10].join(' ')}
        />
        {style === 2 && sections[10].filter((_, i) => i % 8 === 0).map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="2.8" fill="var(--surface)" stroke="var(--signal)" strokeWidth="1.45" />
        ))}
        {v.pulse > 0 && <circle cx={marker[0]} cy={marker[1]} r={13 + (1 - v.pulse) * 26} stroke="var(--signal)" strokeWidth="1.5" opacity={v.pulse * 0.7} />}
        <circle cx={marker[0]} cy={marker[1]} r="14" fill="var(--signal)" opacity=".18" />
        <circle
          cx={marker[0]}
          cy={marker[1]}
          r="6.2"
          fill="var(--signal)"
          stroke="var(--surface)"
          strokeWidth="2"
        />
        {v.hoverX !== null && (
          <g className="landscape-readout" transform={`translate(${Math.min(395, Math.max(70, marker[0]))}, ${Math.max(22, marker[1] - 18)})`}>
            <rect x="-42" y="-12" width="84" height="18" rx="9" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" opacity=".94" />
            <text x="0" y="0.5" textAnchor="middle" fill="var(--fg)" fontSize="9.5" fontFamily="var(--mono)">
              {sampleX.toFixed(1)}, {sampleZ.toFixed(2)}
            </text>
          </g>
        )}
      </svg>
      <span className="decor-hint decor-status-pill" aria-hidden="true">
        <i className="decor-status-dot" />
        <span>三维曲面 · {STYLE_LABELS[style]} · 拖动旋转</span>
      </span>
    </span>
  )
}

export default React.memo(Landscape)
