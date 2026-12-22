function shortLabel(value, limit) {
  const characters = Array.from(value)
  return characters.length > limit ? `${characters.slice(0, limit - 1).join('')}…` : value
}

function tickLabel(value) {
  const magnitude = Math.abs(value)
  if (magnitude === 0) return '0'
  if (magnitude < 0.001 || magnitude >= 1e6) return value.toExponential(2)
  return String(Number(value.toPrecision(5)))
}

export default function MoChart({ chart, onPoint }) {
  if (!chart?.points?.length) return null

  const groups = new Map()
  let maximum = -Infinity
  let minimum = Infinity
  for (const { x, y } of chart.points) {
    if (!Number.isFinite(y)) continue
    if (!groups.has(x)) groups.set(x, new Map())
    const counts = groups.get(x)
    counts.set(y, (counts.get(y) || 0) + 1)
    maximum = Math.max(maximum, y)
    minimum = Math.min(minimum, y)
  }
  if (!groups.size) return null

  const width = Math.max(260, 80 + groups.size * 57)
  const height = 224
  const left = 68
  const right = width - 12
  const top = 40
  const bottom = 172
  const groupWidth = (right - left) / groups.size
  const scale = Math.max(Math.abs(minimum), Math.abs(maximum)) || 1
  const lower = minimum / scale
  const upper = maximum / scale
  const span = upper - lower
  const ticks = span === 0 ? [minimum] : [maximum, (lower + span / 2) * scale, minimum]
  const yPosition = (value) => span === 0 ? (top + bottom) / 2 : bottom - ((value / scale - lower) / span) * (bottom - top)
  const showRepeated = chart.points.length > Array.from(groups.values()).reduce((total, counts) => total + counts.size, 0)

  return (
    <div className="mo-chart" style={{ maxWidth: '100%' }}>
      <div style={{ overflowX: 'auto' }} tabIndex={groups.size > 3 ? 0 : undefined}>
        <svg role="img" aria-label={`${chart.value}按${chart.group}分组的点图`} viewBox={`0 0 ${width} ${height}`}
          style={{ display: 'block', width: '100%', minWidth: width, height: 'auto', background: 'var(--surface)', borderRadius: 8 }}
          fontFamily="inherit" fontSize="11">
          <text x={left} y={18} fill="var(--fg)">
            <title>{chart.value}</title>{shortLabel(chart.value, Math.floor((right - left) / 12))}
          </text>
          <path d={`M ${left} ${top - 6} V ${bottom + 6} H ${right}`} fill="none" stroke="var(--muted)" strokeOpacity="0.6" />
          {ticks.map((tick, index) => {
            const y = yPosition(tick)
            return (
              <g key={index}>
                <line x1={left} y1={y} x2={right} y2={y} stroke="var(--border-strong)" strokeDasharray="3 3" />
                <text x={left - 7} y={y} dominantBaseline="middle" textAnchor="end" fill="var(--muted)">
                  {tickLabel(tick)}
                </text>
              </g>
            )
          })}
          {Array.from(groups, ([name, counts], index) => {
            const x = left + groupWidth * (index + 0.5)
            return (
              <g key={name}>
                <text x={x} y={196} textAnchor="middle" fill="var(--fg)">
                  <title>{name}</title>{shortLabel(name, Math.floor((groupWidth - 6) / 11))}
                </text>
                {Array.from(counts, ([value, count]) => (
                  <circle key={value} cx={x} cy={yPosition(value)} r={count > 1 ? 5 : 3.7}
                    {...(onPoint && { role:'button', tabIndex:0, 'aria-label':name + ' · ' + value + '，查看来源',
                      onClick:() => onPoint(name, value),
                      onKeyDown:e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); onPoint(name, value) } } })}
                    fill="var(--primary)" stroke="var(--surface)" strokeWidth="0.8">
                    <title>{`${name} · ${value}${count > 1 ? `（${count} 条）` : ''}`}</title>
                  </circle>
                ))}
              </g>
            )
          })}
          <text x={(left + right) / 2} y={215} textAnchor="middle" fill="var(--muted)">
            <title>{chart.group}</title>{shortLabel(chart.group, Math.floor((right - left) / 12))}
          </text>
        </svg>
      </div>
      {showRepeated && <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 12 }}>同组同值的点合并显示，圆点提示中可查看条数。</p>}
    </div>
  )
}
