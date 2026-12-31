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
      if (s > 1e-6) pos++
      else if (s < -1e-6) neg++
    }
    if (pos && neg) continue
    // collect coplanar vertices, order them around the centroid
    const idx = []
    for (let m = 0; m < n; m++) {
      const s = nrm[0] * vertices[m][0] + nrm[1] * vertices[m][1] + nrm[2] * vertices[m][2] - d
      if (Math.abs(s) <= 1e-6) idx.push(m)
    }
    const key = idx.join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const sign = neg ? -1 : 1 // outward normal points away from origin side
    const normal = nrm.map((c) => (c * sign) / len)
    const cen = [0, 1, 2].map((q) => idx.reduce((acc, m) => acc + vertices[m][q], 0) / idx.length)
    const ux = [vertices[idx[0]][0] - cen[0], vertices[idx[0]][1] - cen[1], vertices[idx[0]][2] - cen[2]]
    const ul = Math.hypot(...ux)
    const U = ux.map((c) => c / ul)
    const V = [normal[1] * U[2] - normal[2] * U[1], normal[2] * U[0] - normal[0] * U[2], normal[0] * U[1] - normal[1] * U[0]]
    idx.sort((p, q) => {
      const ap = Math.atan2(dot(sub(vertices[p], cen), V), dot(sub(vertices[p], cen), U))
      const aq = Math.atan2(dot(sub(vertices[q], cen), V), dot(sub(vertices[q], cen), U))
      return ap - aq
    })
    faces.push(idx)
  }
  return faces
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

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

const CX = 78, CY = 51, SCALE = 35, CAM = 4.2

function projectSolid(s, yaw, pitch) {
  const pts = s.vertices.map((v) => {
    const [x, y, z] = rotate(v, yaw, pitch)
    const f = CAM / (CAM - z)
    return { x: CX + x * SCALE * f, y: CY - y * SCALE * f, z }
  })
  const faces = s.faces.map((idx) => {
    const depth = idx.reduce((a, i) => a + pts[i].z, 0) / idx.length
    const a = pts[idx[0]], b = pts[idx[1]], c = pts[idx[2]]
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
    return { idx, depth, front: cross < 0, d: idx.map((i, k) => (k ? 'L' : 'M') + pts[i].x.toFixed(2) + ' ' + pts[i].y.toFixed(2)).join(' ') + 'Z' }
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
      // ease pitch back toward a pleasant viewing angle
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
          <radialGradient id="decor-solid-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".16" />
            <stop offset="70%" stopColor="currentColor" stopOpacity=".04" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="decor-solid-floor" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={CX} cy={CY} r="50" fill="url(#decor-solid-halo)" className="decor-halo" />
        <ellipse cx={CX} cy="95" rx="40" ry="6" fill="url(#decor-solid-floor)" />
        <circle className="decor-orbit" cx={CX} cy={CY} r="45" stroke="currentColor" strokeOpacity=".45" strokeDasharray="2 4" />
        {pulse > 0 && (
          <circle cx={CX} cy={CY} r={30 + (1 - pulse) * 24} stroke="var(--signal)" strokeWidth="1.4" opacity={pulse * 0.8} />
        )}
        <g strokeLinejoin="round" strokeLinecap="round">
          {mode !== 'glow' && faces.map((f) => {
            const lit = 0.05 + Math.max(0, f.depth + 0.6) * 0.16
            if (mode === 'wire') {
              return <path key={f.idx.join('-')} d={f.d} stroke="currentColor" strokeWidth={f.front ? 1.5 : 0.8} strokeOpacity={f.front ? 0.95 : 0.28} fill={f.front ? 'currentColor' : 'none'} fillOpacity={f.front ? 0.04 : 0} />
            }
            return <path key={f.idx.join('-')} d={f.d} fill="currentColor" fillOpacity={f.front ? lit + 0.06 : 0.02} stroke="currentColor" strokeWidth={f.front ? 1.45 : 0.7} strokeOpacity={f.front ? 0.95 : 0.22} />
          })}
          {mode === 'glow' && s.edges.map(([a, b]) => {
            const front = (pts[a].z + pts[b].z) / 2 > 0
            return <line key={a + '-' + b} x1={pts[a].x} y1={pts[a].y} x2={pts[b].x} y2={pts[b].y} stroke="currentColor" strokeWidth={front ? 1.2 : 0.7} strokeOpacity={front ? 0.7 : 0.22} />
          })}
        </g>
        {order.map((i) => {
          const p = pts[i]
          const front = p.z > -0.05
          const r = mode === 'glow' ? (front ? 3.4 : 2) : front ? 2.3 : 1.5
          return (
            <g key={i}>
              {mode === 'glow' && front && <circle cx={p.x} cy={p.y} r={r + 3.2} fill="var(--signal)" opacity=".22" />}
              <circle cx={p.x} cy={p.y} r={r} fill={mode === 'glow' && front ? 'var(--signal)' : 'currentColor'} opacity={front ? 1 : 0.4} stroke="var(--paper)" strokeWidth={front ? 0.8 : 0} />
            </g>
          )
        })}
        {/* signature accent: the highest visible vertex keeps the original orange dot */}
        {(() => {
          const top = order.reduce((best, i) => (pts[i].y < pts[best].y ? i : best), order[0])
          const p = pts[top]
          return <circle className="decor-accent" cx={p.x} cy={p.y} r="4.4" fill="var(--signal)" stroke="var(--paper)" strokeWidth="1.4" />
        })()}
      </svg>
      <span className="decor-hint" aria-hidden="true">拖动旋转 · 点击切换</span>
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
    onStart() { const v = view.current; v.dragging = true; v.vy = 0; setDragging(true); wake.current() },
    onDrag(dx, dy) {
      const v = view.current
      v.yaw += dx * 0.014
      v.pitch = Math.max(-1.1, Math.min(1.1, v.pitch + dy * 0.012))
      v.vy = v.vy * 0.6 + dx * 0.014 * 60 * 0.4
      wake.current()
    },
    onRelease() { const v = view.current; v.dragging = false; v.vy = Math.max(-6, Math.min(6, v.vy)); setDragging(false); wake.current() },
    onTap() { cycleSpread() },
    onHover() { view.current.hover = true },
    onHoverEnd() { view.current.hover = false },
  })

  const [resetting, setResetting] = useState(false)
  const resetTimer = useRef(0)
  const resetView = () => {
    const v = view.current
    v.yaw = 0.3; v.pitch = -0.25; v.vy = 0
    v.spreadTarget = 1
    setSpreadStep(0)
    v.pulse = 1
    setResetting(true)
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setResetting(false), 520)
    wake.current()
  }
  useEffect(() => () => clearTimeout(resetTimer.current), [])
  const onDoubleClick = (ev) => { ev.preventDefault(); ev.stopPropagation(); resetView() }

  const onKeyDown = (ev) => {
    if (ev.key === 'Escape' || ev.key === 'Home') {
      ev.stopPropagation()
      resetView()
      return
    }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault(); ev.stopPropagation()
      view.current.yaw += ev.key === 'ArrowLeft' ? -0.25 : 0.25
      wake.current()
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault(); ev.stopPropagation()
      cycleSpread()
    }
  }

  const v = view.current
  // Same woven fan of ellipses as the original artwork, now drawn as great circles
  // on a sphere so dragging turns the whole weave in 3D.
  const rings = []
  for (let i = 0; i < BAND; i++) {
    const tilt = ((i * 6 - 39) * Math.PI) / 180 * v.spread
    const ct = Math.cos(tilt), st = Math.sin(tilt)
    const pts = []
    let depth = 0
    for (let k = 0; k <= 80; k++) {
      const a = (k / 80) * Math.PI * 2
      const ex = 58 * Math.cos(a)
      const ey = 18 * Math.sin(a)
      // ellipse in its own plane, lifted into depth by the fan tilt
      let p = [ex * ct - ey * st, ex * st + ey * ct, 26 * Math.sin(a) * Math.sin(tilt * 1.6)]
      p = rotate([p[0] / 58, p[1] / 40, p[2] / 40], v.yaw, v.pitch)
      depth += p[2]
      const f = 4.2 / (4.2 - p[2] * 0.6)
      pts.push((78 + p[0] * 58 * f).toFixed(1) + ',' + (52 + p[1] * 40 * f).toFixed(1))
    }
    rings.push({ d: 'M' + pts.join(' L'), depth: depth / 81, i })
  }
  rings.sort((a, b) => a.depth - b.depth)
  // accent bead riding the outermost ellipse
  const tilt = ((  (BAND - 1) * 6 - 39) * Math.PI) / 180 * v.spread
  const a = -0.9 + Math.sin(v.t * 0.7) * 0.35
  let bead = [58 * Math.cos(a) * Math.cos(tilt) - 18 * Math.sin(a) * Math.sin(tilt), 58 * Math.cos(a) * Math.sin(tilt) + 18 * Math.sin(a) * Math.cos(tilt), 26 * Math.sin(a) * Math.sin(tilt * 1.6)]
  bead = rotate([bead[0] / 58, bead[1] / 40, bead[2] / 40], v.yaw, v.pitch)
  const bf = 4.2 / (4.2 - bead[2] * 0.6)
  const bx = 78 + bead[0] * 58 * bf
  const by = 52 + bead[1] * 40 * bf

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
          <radialGradient id="decor-ribbon-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".14" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="78" cy="52" rx="70" ry="48" fill="url(#decor-ribbon-halo)" className="decor-halo" />
        {v.pulse > 0 && <ellipse cx="78" cy="52" rx={40 + (1 - v.pulse) * 34} ry={26 + (1 - v.pulse) * 24} stroke="var(--signal)" strokeWidth="1.2" opacity={v.pulse * 0.7} />}
        <g stroke="currentColor" strokeWidth=".9">
          {rings.map((r) => (
            <path key={r.i} d={r.d} opacity={0.22 + 0.7 * ((r.depth + 1) / 2)} />
          ))}
        </g>
        <circle cx="78" cy="52" r="2.6" fill="currentColor" opacity=".85" />
        <circle cx={bx} cy={by} r={bead[2] > 0 ? 4.6 : 3.2} fill="var(--signal)" opacity={bead[2] > 0 ? 1 : 0.55} stroke="var(--paper)" strokeWidth="1.2" />
      </svg>
      <span className="decor-hint" aria-hidden="true">拖动旋转 · 点击收放</span>
    </span>
  )
}

// Rotating ellipses for the university track, a geometric solid for school.
export default function SectionArt({ school = false }) {
  return school ? <SolidOrnament /> : <RibbonOrnament />
}
