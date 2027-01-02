// 将主散点与模型对照 SVG 序列化为带内联样式与底色的高清独立 SVG 文件

function resolveVar(style, prop, fallback) {
  const val = style.getPropertyValue(prop)?.trim()
  return val || fallback
}

export function serializeExplorerSvg(svgEl, options = {}) {
  if (!svgEl) return ''
  const host = options.themeHost || svgEl.closest('.sde-page') || document.documentElement
  const computed = typeof getComputedStyle === 'function' ? getComputedStyle(host) : null
  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'

  const bg = computed ? resolveVar(computed, '--surface', isDark ? '#151c1b' : '#ffffff') : '#ffffff'
  const plotBg = isDark ? '#111817' : '#f8faf9'
  const fg = computed ? resolveVar(computed, '--fg', isDark ? '#e6efed' : '#182422') : '#182422'
  const muted = computed ? resolveVar(computed, '--muted', isDark ? '#9bb0ab' : '#526561') : '#526561'
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#d5e0dd'
  const grid = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(24,36,34,0.09)'
  const axis = isDark ? 'rgba(227,239,236,0.45)' : 'rgba(24,36,34,0.48)'
  const cLinear = computed ? resolveVar(computed, '--sde-linear', isDark ? '#2dd4bf' : '#07695f') : '#07695f'
  const cPiecewise = computed ? resolveVar(computed, '--sde-piecewise', isDark ? '#fb923c' : '#c2410c') : '#c2410c'
  const cQuadratic = computed ? resolveVar(computed, '--sde-quadratic', isDark ? '#818cf8' : '#4f46e5') : '#4f46e5'
  const cExponential = computed ? resolveVar(computed, '--sde-exponential', isDark ? '#c084fc' : '#9333ea') : '#9333ea'
  const cPower = computed ? resolveVar(computed, '--sde-power', isDark ? '#38bdf8' : '#0284c7') : '#0284c7'
  const cPrimary = computed ? resolveVar(computed, '--sde-role-a', isDark ? '#2dd4bf' : '#07695f') : '#07695f'
  const cCompare = computed ? resolveVar(computed, '--sde-role-b', isDark ? '#fbbf24' : '#d97706') : '#d97706'
  const cHoldout = computed ? resolveVar(computed, '--sde-holdout', isDark ? '#fb923c' : '#c2410c') : '#c2410c'
  const cExtrapFill = isDark ? 'rgba(251,146,60,0.14)' : 'rgba(180,83,9,0.10)'
  const cExtrapStroke = isDark ? '#fb923c' : '#b45309'
  const cHoldoutZoneFill = isDark ? 'rgba(251,191,36,0.11)' : 'rgba(217,119,6,0.08)'
  const cHoldoutZoneStroke = isDark ? '#fbbf24' : '#b45309'

  const clone = svgEl.cloneNode(true)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', String(options.width || 1360))
  clone.setAttribute('height', String(options.height || 740))

  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  styleEl.textContent = [
    `svg { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", sans-serif; }`,
    `.sde-plot-bg { fill: ${plotBg}; stroke: ${border}; stroke-width: 1; }`,
    `.sde-grid { stroke: ${grid}; stroke-width: 1; stroke-dasharray: 2 3; }`,
    `.sde-axis { stroke: ${axis}; stroke-width: 1.3; }`,
    `.sde-tick { fill: ${muted}; font-size: 11.5px; font-weight: 500; }`,
    `.sde-axis-label { fill: ${fg}; font-size: 12.5px; font-weight: 600; }`,
    `.sde-extrap-zone rect { fill: ${cExtrapFill}; }`,
    `.sde-extrap-label { fill: ${cExtrapStroke}; font-size: 11px; font-weight: 600; }`,
    `.sde-holdout-zone rect { fill: ${cHoldoutZoneFill}; }`,
    `.sde-split-guide { stroke: ${cHoldoutZoneStroke}; stroke-width: 1.4; stroke-dasharray: 5 4; opacity: 0.85; }`,
    `.sde-split-label { fill: ${cHoldoutZoneStroke}; font-size: 11px; font-weight: 700; }`,
    `.sde-turn-guide { stroke: ${cPiecewise}; stroke-width: 1.2; stroke-dasharray: 4 3; opacity: 0.7; }`,
    `.sde-query-guide { stroke: ${muted}; stroke-width: 1.4; stroke-dasharray: 5 3; }`,
    `.sde-query-guide.is-extrap { stroke: ${cExtrapStroke}; }`,
    `.sde-curve { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }`,
    `.sde-line-linear { stroke: ${cLinear}; }`,
    `.sde-line-piecewise { stroke: ${cPiecewise}; }`,
    `.sde-line-quadratic { stroke: ${cQuadratic}; }`,
    `.sde-line-exponential { stroke: ${cExponential}; }`,
    `.sde-line-power { stroke: ${cPower}; }`,
    `.sde-curve.sde-role-primary { stroke: ${cPrimary}; stroke-width: 2.9; }`,
    `.sde-curve.sde-role-compare { stroke: ${cCompare}; stroke-width: 2.5; }`,
    `.sde-query-dot { fill: ${bg}; stroke-width: 2.4; }`,
    `.sde-query-dot.sde-role-primary { stroke: ${cPrimary}; }`,
    `.sde-query-dot.sde-role-compare { stroke: ${cCompare}; }`,
    `.sde-point-obs { fill: ${fg}; stroke: ${bg}; stroke-width: 1.5; }`,
    `.sde-point-holdout { fill: ${bg}; stroke: ${cHoldout}; stroke-width: 2.2; }`,
  ].join('\n')

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  bgRect.setAttribute('x', '0')
  bgRect.setAttribute('y', '0')
  bgRect.setAttribute('width', '680')
  bgRect.setAttribute('height', '370')
  bgRect.setAttribute('rx', '10')
  bgRect.setAttribute('fill', bg)

  const firstChild = clone.firstChild
  clone.insertBefore(styleEl, firstChild)
  clone.insertBefore(bgRect, styleEl.nextSibling)

  const serializer = new XMLSerializer()
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone)
}

export function downloadExplorerSvg(svgEl, filename = 'mmg-explorer-chart.svg') {
  const xml = serializeExplorerSvg(svgEl)
  if (!xml) return false
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
