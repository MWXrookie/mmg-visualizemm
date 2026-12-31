import React, { useCallback, useRef, useState } from 'react'

// Live Sketches 2.0 可复用交互数学图基础件：
// - 精准指针到 viewBox 坐标映射（不依赖易返回 null 的 getScreenCTM）
// - 分层主/次网格线与零参考轴
// - 防溢出悬停十字准星与浮动读数胶囊
// - 零模糊滤镜开销的深色发光点位

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val))
}

export function useSvgPointer(viewW, viewH, bounds) {
  const svgRef = useRef(null)
  const [hover, setHover] = useState(null)

  const handleMove = useCallback((event) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const sx = ((event.clientX - rect.left) / rect.width) * viewW
    const sy = ((event.clientY - rect.top) / rect.height) * viewH
    if (bounds) {
      const pad = 10
      if (sx < bounds.x0 - pad || sx > bounds.x1 + pad || sy < bounds.y0 - pad || sy > bounds.y1 + pad) {
        setHover(null)
        return
      }
      setHover({
        sx: clamp(sx, bounds.x0, bounds.x1),
        sy: clamp(sy, bounds.y0, bounds.y1),
      })
      return
    }
    setHover({ sx: clamp(sx, 0, viewW), sy: clamp(sy, 0, viewH) })
  }, [viewW, viewH, bounds?.x0, bounds?.x1, bounds?.y0, bounds?.y1])

  const handleLeave = useCallback(() => setHover(null), [])

  return {
    svgRef,
    hover,
    handlers: {
      onPointerMove: handleMove,
      onPointerLeave: handleLeave,
    },
  }
}

export function SketchGrid({
  x0, x1, y0, y1,
  majorX = [], minorX = [],
  majorY = [], minorY = [],
  zeroY = null,
}) {
  const minorD = [
    ...minorX.map((px) => 'M ' + px + ' ' + y0 + ' V ' + y1),
    ...minorY.map((py) => 'M ' + x0 + ' ' + py + ' H ' + x1),
  ].join(' ')
  const majorD = [
    ...majorX.map((px) => 'M ' + px + ' ' + y0 + ' V ' + y1),
    ...majorY.map((py) => 'M ' + x0 + ' ' + py + ' H ' + x1),
  ].join(' ')
  return (
    <g aria-hidden="true">
      {minorD && <path d={minorD} className="sk-grid-minor" />}
      {majorD && <path d={majorD} className="sk-grid-major" />}
      {zeroY !== null && (
        <path d={'M ' + x0 + ' ' + zeroY + ' H ' + x1} className="sk-axis-zero" />
      )}
    </g>
  )
}

export function LuminousPoint({ cx, cy, r = 5, variant = 'primary', hollow = false }) {
  const haloClass =
    variant === 'signal'
      ? 'sk-point-halo-signal'
      : variant === 'series-b'
        ? 'sk-point-halo-b'
        : 'sk-point-halo'
  const coreClass =
    variant === 'signal'
      ? 'sk-point-signal'
      : variant === 'series-b'
        ? 'sk-point-b'
        : hollow
          ? 'kc-plot-hollow'
          : 'kc-plot-point'
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 4.5} className={haloClass + ' sk-anim'} />
      <circle cx={cx} cy={cy} r={r} className={coreClass + ' sk-anim'} />
    </g>
  )
}

// 估算中英文混排 SVG 文本宽度（保守略宽，避免胶囊裁字）
function estimateTextWidth(text, fontSize = 11) {
  let units = 0
  for (const ch of String(text)) {
    units += /[　-鿿＀-￯]/.test(ch) ? 1.05 : 0.62
  }
  return Math.ceil(units * fontSize)
}

export function CalloutPill({
  anchorX,
  anchorY,
  viewW,
  viewH,
  title,
  lines = [],
  margin = 8,
  offsetX = 12,
  offsetY = -12,
}) {
  const padX = 9
  const padY = 6
  const lineH = 15
  const titleW = title ? estimateTextWidth(title, 11) : 0
  const maxLineW = lines.reduce((acc, item) => Math.max(acc, estimateTextWidth(item, 11)), 0)
  const boxW = Math.min(viewW - margin * 2, Math.max(titleW, maxLineW) + padX * 2)
  const rowCount = (title ? 1 : 0) + lines.length
  const boxH = padY * 2 + rowCount * lineH

  // 优先放在光标右上方，若贴近右边界或上边界则自动翻转并严格钳位在 viewBox 内
  let bx = anchorX + offsetX
  if (bx + boxW > viewW - margin) bx = anchorX - offsetX - boxW
  bx = clamp(bx, margin, Math.max(margin, viewW - margin - boxW))

  let by = anchorY + offsetY - boxH
  if (by < margin) by = anchorY + 12
  by = clamp(by, margin, Math.max(margin, viewH - margin - boxH))

  let textY = by + padY + 11

  return (
    <g className="sk-callout-pill" data-sketch-callout="true" aria-hidden="true">
      <rect x={bx} y={by} width={boxW} height={boxH} rx="7" className="sk-callout-box" />
      {title && (
        <text x={bx + padX} y={textY} className="sk-callout-title">
          {title}
        </text>
      )}
      {lines.map((line, index) => {
        const y = textY + (title ? index + 1 : index) * lineH
        return (
          <text key={index} x={bx + padX} y={y} className="sk-callout-line">
            {line}
          </text>
        )
      })}
    </g>
  )
}

export function CrosshairOverlay({
  x,
  y,
  bounds,
  viewW,
  viewH,
  title,
  lines = [],
  dots = [],
  showHorizontal = true,
  showVertical = true,
  calloutAnchorX,
  calloutAnchorY,
}) {
  return (
    <g className="sk-crosshair-layer" data-sketch-crosshair="true" aria-hidden="true">
      {showVertical && (
        <line x1={x} x2={x} y1={bounds.y0} y2={bounds.y1} className="sk-crosshair-line" />
      )}
      {showHorizontal && (
        <line x1={bounds.x0} x2={bounds.x1} y1={y} y2={y} className="sk-crosshair-line" />
      )}
      {dots.map((dot, index) => (
        <LuminousPoint key={index} cx={dot.x} cy={dot.y} r={dot.r ?? 4.5} variant={dot.variant ?? 'primary'} />
      ))}
      <CalloutPill
        anchorX={calloutAnchorX ?? x}
        anchorY={calloutAnchorY ?? y}
        viewW={viewW}
        viewH={viewH}
        title={title}
        lines={lines}
      />
    </g>
  )
}
