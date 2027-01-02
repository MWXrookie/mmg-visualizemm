import React, { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, useDecorLoop, useOrnamentPointer } from './decorMotion.js'
import './decor.css'

// ---------- 3D helpers ----------
function rotate([x, y, z], yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const y1 = y * cp - z1 * sp
  const z2 = y * sp + z1 * cp
  return [x1, y1, z2]
}

function norm3([x, y, z]) {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}

const KEY_LIGHT = norm3([-0.42, 0.72, 0.56])
const RIM_LIGHT = norm3([0.64, -0.26, 0.72])

const PHI = (1 + Math.sqrt(5)) / 2
function normalizeAll(vs, r = 1) {
  return vs.map((v) => {
    const l = Math.hypot(...v) || 1
    return v.map((c) => (c * r) / l)
  })
}
function hullFaces(vertices) {
  // Brute-force convex hull faces for small symmetric solids.
  const faces = []
  const n = vertices.length
  const seen = new Set()
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const a = vertices[i], b = vertices[j], c = vertices[k]
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const len = Math.hypot(...nrm)
    if (len < 1e-6) continue
    let pos = 0, neg = 0
    const d = nrm[0] * a[0] + nrm[1] * a[1] + nrm[2] * a[2]
    for (let m = 0; m < n; m++) {
      const s = nrm[0] * vertices[m][0] + nrm[1] * vertices[m][1] + nrm[2] * vertices[m][2] - d
      if (s > 1e-5) pos++
      else if (s < -1e-5) neg++
    }
    if (pos && neg) continue
    const coplanar = []
    for (let m = 0; m < n; m++) {
      const s = nrm[0] * vertices[m][0] + nrm[1] * vertices[m][1] + nrm[2] * vertices[m][2] - d
      if (Math.abs(s) <= 1e-5) coplanar.push(m)
    }
    const key = [...coplanar].sort((p, q) => p - q).join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const sign = d >= 0 ? 1 : -1
    const on = nrm.map((c) => (c * sign) / len)
    const center = coplanar.reduce((acc, m) => [acc[0] + vertices[m][0], acc[1] + vertices[m][1], acc[2] + vertices[m][2]], [0, 0, 0]).map((c) => c / coplanar.length)
    const ref = [vertices[coplanar[0]][0] - center[0], vertices[coplanar[0]][1] - center[1], vertices[coplanar[0]][2] - center[2]]
    const rl = Math.hypot(...ref) || 1
    const ax = ref.map((c) => c / rl)
    const ay = [on[1] * ax[2] - on[2] * ax[1], on[2] * ax[0] - on[0] * ax[2], on[0] * ax[1] - on[1] * ax[0]]
    coplanar.sort((p, q) => {
      const vp = [vertices[p][0] - center[0], vertices[p][1] - center[1], vertices[p][2] - center[2]]
      const vq = [vertices[q][0] - center[0], vertices[q][1] - center[1], vertices[q][2] - center[2]]
      return Math.atan2(vp[0] * ay[0] + vp[1] * ay[1] + vp[2] * ay[2], vp[0] * ax[0] + vp[1] * ax[1] + vp[2] * ax[2]) -
        Math.atan2(vq[0] * ay[0] + vq[1] * ay[1] + vq[2] * ay[2], vq[0] * ax[0] + vq[1] * ax[1] + vq[2] * ax[2])
    })
    faces.push(coplanar)
  }
  return faces
}

function solid(name, verts) {
  const vertices = normalizeAll(verts, 1)
  const faces = hullFaces(vertices)
  const edgeSet = new Set()
  faces.forEach((f) => f.forEach((a, i) => {
    const b = f[(i + 1) % f.length]
    edgeSet.add(a < b ? a + '-' + b : b + '-' + a)
  }))
  return { name, vertices, faces, edges: [...edgeSet].map((e) => e.split('-').map(Number)) }
}

const SOLIDS = [
  solid('tetrahedron', [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]),
  solid('cube', [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])))),
  solid('octahedron', [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]),
  solid('icosahedron', [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
  ]),
]
const SOLID_LABELS = { tetrahedron: '正四面体', cube: '正方体', octahedron: '正八面体', icosahedron: '正二十面体' }
const MODES = ['solid', 'wire', 'glow']
const MODE_LABELS = { solid: '半透明面', wire: '线框', glow: '顶点高亮' }
const SPREAD_LABELS = ['标准展开', '收束态', '舒展态']

const CX = 78, CY = 51, SCALE = 35, CAM = 4.2

function projectSolid(s, yaw, pitch) {
  const rot = s.vertices.map((v) => rotate(v, yaw, pitch))
  const pts = rot.map(([x, y, z]) => {
    const f = CAM / (CAM - z)
    return { x: CX + x * SCALE * f, y: CY - y * SCALE * f, z }
  })
  const faces = s.faces.map((idx) => {
    const depth = idx.reduce((a, i) => a + pts[i].z, 0) / idx.length
    const a = pts[idx[0]], b = pts[idx[1]], c = pts[idx[2]]
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
    const ra = rot[idx[0]], rb = rot[idx[1]], rc = rot[idx[2]]
    const u = [rb[0] - ra[0], rb[1] - ra[1], rb[2] - ra[2]]
    const w = [rc[0] - ra[0], rc[1] - ra[1], rc[2] - ra[2]]
    const nrm = norm3([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]])
    const diffuse = Math.max(0, nrm[0] * KEY_LIGHT[0] + nrm[1] * KEY_LIGHT[1] + nrm[2] * KEY_LIGHT[2])
    const rim = Math.max(0, nrm[0] * RIM_LIGHT[0] + nrm[1] * RIM_LIGHT[1] + nrm[2] * RIM_LIGHT[2])
    return {
      idx,
      depth,
      front: cross < 0,
      diffuse,
      rim,
      d: idx.map((i, k) => (k ? 'L' : 'M') + pts[i].x.toFixed(2) + ' ' + pts[i].y.toFixed(2)).join(' ') + 'Z',
    }
  }).sort((p, q) => p.depth - q.depth)
  return { pts, faces }
}

function SolidOrnament() {
  const root = useRef(null)
  const view = useRef({ yaw: -0.55, pitch: 0.38, vy: 0, vp: 0, dragging: false, hover: false, pulse: 0 })
  const [, force] = useState(0)
  const [solidIndex, setSolidIndex] = useState(0)
  const [modeIndex, setModeIndex] = useState(0)
  const [dragging, setDragging] = useState(false)
  const reduced = useRef(prefersReducedMotion())

  const wake = useDecorLoop(root, (dt) => {
    const v = view.current
    let active = false
    if (!v.dragging) {
      if (Math.abs(v.vy) > 0.01 || Math.abs(v.vp) > 0.01) {
        v.yaw += v.vy * dt
        v.pitch += v.vp * dt
        const decay = Math.exp(-dt * 2.6)
        v.vy *= decay
        v.vp *= decay
        active = true
      } else {
        v.vy = 0
        v.vp = 0
      }
      const target = 0.36
      if (Math.abs(v.pitch - target) > 0.002 && !v.vy && !v.vp) {
        v.pitch += (target - v.pitch) * Math.min(1, dt * 3)
        active = true
      }
      if (!reduced.current) {
        v.yaw += dt * (v.hover ? 0.22 : 0.42)
        active = true
      }
    } else active = true
    v.pitch = Math.max(-1.2, Math.min(1.2, v.pitch))
    if (v.pulse > 0) {
      v.pulse = Math.max(0, v.pulse - dt * 1.8)
      active = true
    }
    force((n) => (n + 1) % 1000000)
    return active
  })

  const pointers = useOrnamentPointer({
    onStart() { const v = view.current; v.dragging = true; v.vy = 0; v.vp = 0; setDragging(true); wake.current() },
    onDrag(dx, dy) {
      const v = view.current
      const k = 0.016
      v.yaw += dx * k
      v.pitch += dy * k
      v.vy = v.vy * 0.6 + (dx * k) / (1 / 60) * 0.4
      v.vp = v.vp * 0.6 + (dy * k) / (1 / 60) * 0.4
      wake.current()
    },
    onRelease() {
      const v = view.current
      v.dragging = false
      v.vy = Math.max(-6, Math.min(6, v.vy))
      v.vp = Math.max(-3, Math.min(3, v.vp))
      setDragging(false)
      wake.current()
    },
    onTap() {
      setModeIndex((m) => {
        const next = (m + 1) % MODES.length
        if (next === 0) setSolidIndex((s) => (s + 1) % SOLIDS.length)
        return next
      })
      view.current.pulse = 1
      wake.current()
    },
    onHover() { if (!view.current.hover) { view.current.hover = true; wake.current() } },
    onHoverEnd() { view.current.hover = false },
  })

  const onKeyDown = useCallback((ev) => {
    const v = view.current
    if (ev.key === 'Escape' || ev.key === 'Home') {
      ev.stopPropagation()
      resetView()
      return
    }
    const keys = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.18], ArrowDown: [0, 0.18] }
    if (keys[ev.key]) {
      ev.preventDefault(); ev.stopPropagation()
      v.yaw += keys[ev.key][0]; v.pitch += keys[ev.key][1]
      wake.current()
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault(); ev.stopPropagation()
      setModeIndex((m) => {
        const next = (m + 1) % MODES.length
        if (next === 0) setSolidIndex((s) => (s + 1) % SOLIDS.length)
        return next
      })
      v.pulse = 1
      wake.current()
    }
  }, [wake])

  const [resetting, setResetting] = useState(false)
  const resetTimer = useRef(0)
  const resetView = () => {
    const v = view.current
    v.yaw = -0.55; v.pitch = 0.38; v.vy = 0; v.vp = 0
    v.pulse = 1
    setResetting(true)
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setResetting(false), 520)
    wake.current()
  }
  useEffect(() => () => clearTimeout(resetTimer.current), [])
  const onDoubleClick = (ev) => { ev.preventDefault(); ev.stopPropagation(); resetView() }

  const s = SOLIDS[solidIndex]
  const mode = MODES[modeIndex]
  const v = view.current
  const { pts, faces } = projectSolid(s, v.yaw, v.pitch)
  const pulse = v.pulse
  const order = pts.map((p, i) => i).sort((a, b) => pts[a].z - pts[b].z)

  return (
    <span
      ref={root}
      className={'decor-ornament decor-solid' + (dragging ? ' is-dragging' : '') + (resetting ? ' is-reset' : '')}
      data-decor="solid"
      data-shape={s.name}
      data-mode={mode}
      data-yaw={v.yaw.toFixed(3)}
      data-pitch={v.pitch.toFixed(3)}
      role="button"
      tabIndex={0}
      aria-label={`可交互三维装饰：${SOLID_LABELS[s.name]}，${MODE_LABELS[mode]}。拖动或用方向键旋转，点击或按回车切换显示与立体，双击或按 Esc、Home 复位`}
      title="拖动旋转 · 点击切换"
      onKeyDown={onKeyDown}
      onDoubleClick={onDoubleClick}
      {...pointers}
    >
      <svg viewBox="0 0 156 104" className="section-art" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="decor-solid-halo" cx="48%" cy="46%" r="52%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".24" />
            <stop offset="52%" stopColor="currentColor" stopOpacity=".08" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="decor-solid-core" cx="42%" cy="38%" r="36%">
            <stop offset="0%" stopColor="var(--signal)" stopOpacity=".18" />
            <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="decor-solid-floor" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".26" />
            <stop offset="65%" stopColor="currentColor" stopOpacity=".08" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="decor-solid-sheen" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity=".42" />
            <stop offset="48%" stopColor="#ffffff" stopOpacity=".08" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="decor-solid-rim" x1="85%" y1="15%" x2="15%" y2="85%">
            <stop offset="0%" stopColor="var(--signal)" stopOpacity=".26" />
            <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx={CX} cy={CY} r="52" fill="url(#decor-solid-halo)" className="decor-halo" />
        <circle cx={CX} cy={CY} r="36" fill="url(#decor-solid-core)" className="decor-halo" />
        <ellipse cx={CX} cy="95" rx="42" ry="6" fill="url(#decor-solid-floor)" />
        <g className="decor-reticle" stroke="currentColor">
          <circle cx={CX} cy={CY} r="47" strokeWidth=".75" strokeDasharray="2 4" opacity=".55" />
          <path d={`M${CX} 1v5 M${CX} 96v5 M27 ${CY}h5 M124 ${CY}h5`} strokeWidth="1" opacity=".7" />
          <path d={`M${CX - 6} ${CY}h12 M${CX} ${CY - 6}v12`} strokeWidth=".65" opacity=".32" />
        </g>
        <circle className="decor-orbit" cx={CX} cy={CY} r="44" stroke="currentColor" strokeOpacity=".26" strokeDasharray="1.5 4.5" />
        {pulse > 0 && (
          <circle cx={CX} cy={CY} r={30 + (1 - pulse) * 24} stroke="var(--signal)" strokeWidth="1.4" opacity={pulse * 0.8} />
        )}
        <g strokeLinejoin="round" strokeLinecap="round">
          {mode !== 'glow' && faces.map((f) => {
            const key = f.idx.join('-')
            if (mode === 'wire') {
              return (
                <path
                  key={key}
                  d={f.d}
                  stroke="currentColor"
                  strokeWidth={f.front ? 1.55 : 0.78}
                  strokeOpacity={f.front ? 0.94 : 0.24}
                  strokeDasharray={f.front ? undefined : '2 2.5'}
                  fill={f.front ? 'currentColor' : 'none'}
                  fillOpacity={f.front ? 0.03 + f.diffuse * 0.05 : 0}
                />
              )
            }
            const frontOpacity = 0.07 + f.diffuse * 0.19 + Math.max(0, f.depth) * 0.04
            return (
              <g key={key}>
                <path
                  d={f.d}
                  fill="currentColor"
                  fillOpacity={f.front ? frontOpacity : 0.02}
                  stroke="currentColor"
                  strokeWidth={f.front ? 1.45 : 0.68}
                  strokeOpacity={f.front ? 0.92 : 0.18}
                />
                {f.front && f.diffuse > 0.22 && (
                  <path d={f.d} fill="url(#decor-solid-sheen)" fillOpacity={Math.min(0.85, f.diffuse * 0.95)} />
                )}
                {f.front && f.rim > 0.45 && (
                  <path d={f.d} fill="url(#decor-solid-rim)" fillOpacity={(f.rim - 0.35) * 0.7} />
                )}
              </g>
            )
          })}
          {mode === 'glow' && s.edges.map(([a, b]) => {
            const depth = (pts[a].z + pts[b].z) / 2
            const front = depth > 0
            return (
              <line
                key={a + '-' + b}
                x1={pts[a].x}
                y1={pts[a].y}
                x2={pts[b].x}
                y2={pts[b].y}
                stroke="currentColor"
                strokeWidth={front ? 1.3 : 0.7}
                strokeOpacity={front ? 0.78 : 0.2}
              />
            )
          })}
        </g>
        {order.map((i) => {
          const p = pts[i]
          const front = p.z > -0.05
          const r = mode === 'glow' ? (front ? 3.4 : 2) : front ? 2.3 : 1.45
          return (
            <g key={i}>
              {mode === 'glow' && front && <circle cx={p.x} cy={p.y} r={r + 3.6} fill="var(--signal)" opacity=".24" />}
              <circle cx={p.x} cy={p.y} r={r} fill={mode === 'glow' && front ? 'var(--signal)' : 'currentColor'} opacity={front ? 1 : 0.36} stroke="var(--paper)" strokeWidth={front ? 0.85 : 0} />
            </g>
          )
        })}
        {/* signature accent: the highest visible vertex keeps the original orange dot */}
        {(() => {
          const top = order.reduce((best, i) => (pts[i].y < pts[best].y ? i : best), order[0])
          const p = pts[top]
          return (
            <g className="decor-accent">
              <circle cx={p.x} cy={p.y} r="7.5" fill="var(--signal)" opacity=".2" />
              <circle cx={p.x} cy={p.y} r="4.4" fill="var(--signal)" stroke="var(--paper)" strokeWidth="1.4" />
            </g>
          )
        })()}
      </svg>
      <span className="decor-hint decor-status-pill" aria-hidden="true">
        <i className="decor-status-dot" data-mode={mode} />
        <span>{SOLID_LABELS[s.name]} · {s.faces.length}面{s.vertices.length}顶 · {MODE_LABELS[mode]}</span>
      </span>
    </span>
  )
}

// ---------- University: woven band of great circles on a sphere ----------
const BAND = 16
function RibbonOrnament() {
  const root = useRef(null)
  const view = useRef({ yaw: 0.3, pitch: -0.25, vy: 0, spread: 1, spreadTarget: 1, dragging: false, hover: false, pulse: 0, t: 0 })
  const [, force] = useState(0)
  const [spreadStep, setSpreadStep] = useState(0)
  const [dragging, setDragging] = useState(false)
  const reduced = useRef(prefersReducedMotion())
  const cycleSpread = () => {
    setSpreadStep((n) => {
      const next = (n + 1) % 3
      view.current.spreadTarget = [1, 0.42, 1.55][next]
      return next
    })
    view.current.pulse = 1
    wake.current()
  }

  const wake = useDecorLoop(root, (dt) => {
    const v = view.current
    let active = false
    v.t += dt
    if (!v.dragging) {
      if (Math.abs(v.vy) > 0.01) {
        v.yaw += v.vy * dt
        v.vy *= Math.exp(-dt * 2.6)
        active = true
      } else v.vy = 0
      if (!reduced.current) {
        v.yaw += dt * (v.hover ? 0.12 : 0.26)
        active = true
      }
      const tp = -0.25
      if (Math.abs(v.pitch - tp) > 0.002) {
        v.pitch += (tp - v.pitch) * Math.min(1, dt * 3)
        active = true
      }
    } else active = true
    if (Math.abs(v.spread - v.spreadTarget) > 0.002) {
      v.spread += (v.spreadTarget - v.spread) * Math.min(1, dt * 6)
      active = true
    }
    if (v.pulse > 0) {
      v.pulse = Math.max(0, v.pulse - dt * 1.6)
      active = true
    }
    force((n) => (n + 1) % 1000000)
    return active
  })

  const pointers = useOrnamentPointer({
    onStart() { view.current.dragging = true; view.current.vy = 0; setDragging(true); wake.current() },
    onDrag(dx, dy) {
      const v = view.current
      v.yaw += dx * 0.015
      v.pitch = Math.max(-1, Math.min(1, v.pitch + dy * 0.012))
      v.vy = v.vy * 0.6 + dx * 0.015 * 60 * 0.4
      wake.current()
    },
    onRelease() { view.current.dragging = false; view.current.vy = Math.max(-6, Math.min(6, view.current.vy)); setDragging(false); wake.current() },
    onTap() { cycleSpread() },
    onHover() { if (!view.current.hover) { view.current.hover = true; wake.current() } },
    onHoverEnd() { view.current.hover = false },
  })

  const [resetting, setResetting] = useState(false)
  const resetTimer = useRef(0)
  const resetView = () => {
    const v = view.current
    v.yaw = 0.3; v.pitch = -0.25; v.vy = 0; v.spreadTarget = 1; v.pulse = 1
    setSpreadStep(0)
    setResetting(true)
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setResetting(false), 520)
    wake.current()
  }
  useEffect(() => () => clearTimeout(resetTimer.current), [])
  const onDoubleClick = (ev) => { ev.preventDefault(); ev.stopPropagation(); resetView() }

  const onKeyDown = (ev) => {
    const v = view.current
    if (ev.key === 'Escape' || ev.key === 'Home') { ev.stopPropagation(); resetView(); return }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault(); ev.stopPropagation()
      v.yaw += ev.key === 'ArrowLeft' ? -0.25 : 0.25
      wake.current()
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault(); ev.stopPropagation()
      cycleSpread()
    }
  }

  const v = view.current
  const rings = Array.from({ length: BAND }, (_, i) => {
    const frac = i / BAND
    const tilt = (frac - 0.5) * Math.PI * 0.72 * v.spread
    const pts = []
    let zsum = 0
    for (let k = 0; k <= 36; k++) {
      const a = (k / 36) * Math.PI * 2
      const x = Math.cos(a) * 1.15
      const y = Math.sin(a) * Math.cos(tilt) * 0.65
      const z = Math.sin(a) * Math.sin(tilt) * 0.65
      const r = rotate([x, y, z], v.yaw + frac * 0.8, v.pitch)
      zsum += r[2]
      const f = CAM / (CAM - r[2])
      pts.push([78 + r[0] * 50 * f, 52 - r[1] * 50 * f])
    }
    return {
      i,
      depth: zsum / 37,
      d: pts.map(([x, y], k) => (k ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ') + 'Z',
    }
  }).sort((a, b) => a.depth - b.depth)

  const beadAngle = v.t * 0.9 + v.yaw
  const bead = rotate([Math.cos(beadAngle) * 1.15, Math.sin(beadAngle) * 0.65, 0], v.yaw, v.pitch)
  const bf = CAM / (CAM - bead[2])
  const bx = 78 + bead[0] * 50 * bf
  const by = 52 - bead[1] * 50 * bf

  return (
    <span
      ref={root}
      className={'decor-ornament decor-ribbon' + (dragging ? ' is-dragging' : '') + (resetting ? ' is-reset' : '')}
      data-decor="ribbon"
      data-spread={spreadStep}
      data-yaw={v.yaw.toFixed(3)}
      role="button"
      tabIndex={0}
      aria-label="可交互三维装饰：旋转的曲面环带。拖动或用左右方向键旋转，点击或按回车改变展开程度，双击或按 Esc、Home 复位"
      title="拖动旋转 · 点击收放"
      onKeyDown={onKeyDown}
      onDoubleClick={onDoubleClick}
      {...pointers}
    >
      <svg viewBox="0 0 156 104" className="section-art" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="decor-ribbon-halo" cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".22" />
            <stop offset="56%" stopColor="currentColor" stopOpacity=".07" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="decor-ribbon-sheen" x1="10%" y1="15%" x2="90%" y2="85%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
            <stop offset="55%" stopColor="var(--signal)" stopOpacity=".85" />
            <stop offset="100%" stopColor="currentColor" stopOpacity=".9" />
          </linearGradient>
          <radialGradient id="decor-ribbon-floor" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="78" cy="52" rx="72" ry="49" fill="url(#decor-ribbon-halo)" className="decor-halo" />
        <ellipse cx="78" cy="95" rx="46" ry="5.5" fill="url(#decor-ribbon-floor)" />
        <g className="decor-reticle" stroke="currentColor">
          <ellipse cx="78" cy="52" rx="68" ry="44" strokeWidth=".75" strokeDasharray="2 4" opacity=".48" />
          <path d="M78 4v5 M78 95v5 M6 52h5 M145 52h5" strokeWidth="1" opacity=".68" />
          <path d="M72 52h12 M78 46v12" strokeWidth=".65" opacity=".3" />
        </g>
        {v.pulse > 0 && <ellipse cx="78" cy="52" rx={40 + (1 - v.pulse) * 34} ry={26 + (1 - v.pulse) * 24} stroke="var(--signal)" strokeWidth="1.2" opacity={v.pulse * 0.7} />}
        <g strokeLinecap="round" strokeLinejoin="round">
          {rings.map((r, idx) => {
            const front = r.depth > 0
            const isHighlight = idx === rings.length - 1
            const op = front ? 0.45 + 0.48 * Math.min(1, r.depth * 1.4) : 0.16 + 0.22 * ((r.depth + 1) / 2)
            return (
              <path
                key={r.i}
                d={r.d}
                stroke={isHighlight ? 'url(#decor-ribbon-sheen)' : 'currentColor'}
                strokeWidth={isHighlight ? 1.35 : front ? 1.05 : 0.72}
                opacity={op}
              />
            )
          })}
        </g>
        <circle cx="78" cy="52" r="5" fill="currentColor" opacity=".14" />
        <circle cx="78" cy="52" r="2.5" fill="currentColor" opacity=".9" />
        <circle cx={bx} cy={by} r={bead[2] > 0 ? 8.2 : 5.4} fill="var(--signal)" opacity={bead[2] > 0 ? 0.22 : 0.1} />
        <circle cx={bx} cy={by} r={bead[2] > 0 ? 4.6 : 3.2} fill="var(--signal)" opacity={bead[2] > 0 ? 1 : 0.55} stroke="var(--paper)" strokeWidth="1.2" />
      </svg>
      <span className="decor-hint decor-status-pill" aria-hidden="true">
        <i className="decor-status-dot" />
        <span>测地环带 · {BAND}环 · {SPREAD_LABELS[spreadStep]}</span>
      </span>
    </span>
  )
}

// Rotating ellipses for the university track, a geometric solid for school.
export default function SectionArt({ school = false }) {
  return school ? <SolidOrnament /> : <RibbonOrnament />
}
