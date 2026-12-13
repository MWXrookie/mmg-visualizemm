import React from 'react'

// Sample a height field in parallel sections and project it onto the page.
function project(x, y, mode) {
  const height =
    mode === 'secondary'
      ? Math.sin(x * 1.8 + y) * 42
      : mode === 'university/experiments'
        ? Math.cos(x * 2 + y * 0.8) * 42 * Math.exp(-y * y * 0.16)
        : 105 * Math.exp(-((x - 0.9) ** 2 + (y + 0.2) ** 2) * 0.65) +
          57 * Math.exp(-((x + 1.7) ** 2 + (y - 0.1) ** 2) * 0.95)
  return [245 + 58 * x + 30 * y, 152 + 24 * y - height].map(Math.round)
}

function trace(mode, fixed, cross = false) {
  return Array.from({ length: 65 }, (_, i) => {
    const t = i / 32 - 1
    return cross ? project(fixed, 2 * t, mode) : project(3 * t, fixed, mode)
  })
}

function Landscape({ mode }) {
  const sections = Array.from({ length: 21 }, (_, i) => trace(mode, i / 5 - 2))
  const marker = sections[10][42]
  return (
    <svg className="math-landscape" viewBox="0 0 490 238" aria-hidden="true" fill="none">
      <g stroke="currentColor" strokeWidth=".95" strokeLinejoin="round">
        {sections.map((points, i) => (
          <polyline key={i} opacity={0.28 + 0.032 * i} points={points.join(' ')} />
        ))}
        {Array.from({ length: 31 }, (_, i) => (
          <polyline key={i} opacity=".38" points={trace(mode, i / 5 - 3, true).join(' ')} />
        ))}
      </g>
      <path d={`M${marker} V211`} stroke="currentColor" strokeDasharray="3 5" />
      <polyline
        className="plot-trace"
        pathLength="1"
        stroke="var(--signal)"
        strokeWidth="2.8"
        points={sections[10].join(' ')}
      />
      <circle cx={marker[0]} cy={marker[1]} r="13" fill="var(--signal)" opacity=".2" />
      <circle
        cx={marker[0]}
        cy={marker[1]}
        r="6.5"
        fill="var(--signal)"
        stroke="var(--surface)"
        strokeWidth="2"
      />
    </svg>
  )
}

export default React.memo(Landscape)
