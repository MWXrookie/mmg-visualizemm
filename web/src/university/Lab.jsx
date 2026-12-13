import React, { useId, useState } from 'react'
import {
  spread,
  correlation,
  regression,
  ztest,
  density,
  corners,
  optimize,
  evolve,
  bestPack,
  compare,
} from './models.js'

const ink = 'var(--u-ink)',
  teal = 'var(--u-teal)',
  amber = 'var(--u-amber)'
function Slider({ label, value, onChange, min, max, step = 1, unit = '' }) {
  return (
    <label className="u-slider">
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        aria-label={label}
        type="range"
        {...{ min, max, step, value }}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  )
}
function Choices({ options, value, set }) {
  return (
    <div className="u-row">
      {options.map((t, i) => (
        <button type="button" key={t} aria-pressed={value === i} onClick={() => set(i)}>
          {t}
        </button>
      ))}
    </div>
  )
}
function frame([x0, x1, y0, y1]) {
  const X = (x) => 42 + (342 * (x - x0)) / (x1 - x0),
    Y = (y) => 208 - (180 * (y - y0)) / (y1 - y0)
  const point = ([x, y]) => [X(x), Y(y)].join(',')
  return { X, Y, point }
}
function Plot({ label, range, xt, yt, children, onPlot }) {
  const { X, Y } = frame(range)
  const clip = useId()
  function adjust(ev) {
    const svg = ev.currentTarget
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse())
    const [x0, x1, y0, y1] = range
    const clamp = (t) => Math.max(0, Math.min(1, t))
    onPlot(x0 + clamp((p.x - 42) / 342) * (x1 - x0), y0 + clamp((208 - p.y) / 180) * (y1 - y0))
  }
  const interaction = onPlot
    ? {
        style: { touchAction: 'none', cursor: 'crosshair' },
        onPointerDown(ev) {
          if (ev.button !== 0 || !ev.isPrimary) return
          ev.currentTarget.setPointerCapture(ev.pointerId)
          adjust(ev)
        },
        onPointerMove(ev) {
          if (ev.currentTarget.hasPointerCapture(ev.pointerId)) adjust(ev)
        },
      }
    : {}
  return (
    <svg {...interaction} className="u-plot" viewBox="0 0 410 240" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x="42" y="28" width="342" height="180" />
        </clipPath>
      </defs>
      <text x="42" y="15">
        {label}
      </text>
      {yt.map((t) => (
        <g key={t}>
          <path d={`M42 ${Y(t)}h342`} stroke="currentColor" opacity=".16" />
          <text x="34" y={Y(t) + 4} textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      {xt.map((t) => (
        <g key={t}>
          <path d={`M${X(t)} 28v180`} stroke="currentColor" opacity=".09" />
          <text x={X(t)} y="227" textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      {children({ X, Y, ...frame(range), clipPath: 'url(#' + clip + ')' })}
    </svg>
  )
}
const Dot = ({ x, y, color = teal }) => (
  <circle cx={x} cy={y} r="4.8" fill={color} stroke="var(--u-paper)" strokeWidth="1.5" />
)
const Line = ({ a, b, color = teal, dashed = false, width = 2.6 }) => (
  <line
    x1={a[0]}
    y1={a[1]}
    x2={b[0]}
    y2={b[1]}
    stroke={color}
    strokeWidth={width}
    strokeDasharray={dashed ? '5 4' : undefined}
  />
)
function Python({ code }) {
  const [output, setOutput] = useState(''),
    [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const { runPython } = await import('../lib/pyodide.js')
      const result = await runPython('exec(' + JSON.stringify(code) + ', {})')
      setOutput(result.error || result.output)
    } catch {
      setOutput('Python 环境未就绪，可重新运行。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="u-code">
      <summary>用 Python 复算</summary>
      <pre>{code}</pre>
      <button type="button" onClick={run} disabled={busy}>
        {busy ? '正在准备 Python…' : '运行示例'}
      </button>
      {output && <pre aria-live="polite">{output}</pre>}
      <small>首次运行需加载 Python 环境。调整参数后请重新运行。</small>
    </details>
  )
}
function Lab({ chart, stats, explain, children, code }) {
  return (
    <div className="u-lab">
      <div className="u-metrics" role="status">
        {stats.map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {chart}
      <div className="u-controls">{children}</div>
      <p className="u-observe">{explain}</p>
      <Python key={code} code={code} />
    </div>
  )
}
function Variance() {
  const [d, set] = useState(3)
  const { data, variance, sd } = spread(d)
  return (
    <Lab
      stats={[
        ['平均等待', '6 分钟'],
        ['总体方差', variance.toFixed(2)],
        ['标准差', sd.toFixed(2)],
      ]}
      chart={
        <Plot
          label="上下拖动改变离散程度 · 均值 6 分钟"
          onPlot={(_, v) => set(Math.round(Math.abs(v - 6)))}
          range={[0.5, 5.5, 0, 12]}
          xt={[1, 2, 3, 4, 5]}
          yt={[0, 3, 6, 9, 12]}
        >
          {({ X, Y }) => (
            <>
              <Line a={[42, Y(6)]} b={[384, Y(6)]} color={ink} dashed />
              {data.map((v, i) => (
                <g key={i}>
                  <Line a={[X(i + 1), Y(6)]} b={[X(i + 1), Y(v)]} width={15} color={v < 6 ? amber : teal} />
                  <Dot x={X(i + 1)} y={Y(v)} color={ink} />
                </g>
              ))}
            </>
          )}
        </Plot>
      }
      explain={`五人的等待时间为 ${data.join('、')} 分钟。两端各贡献 ${d * d} 分钟²，其余三人合计贡献 2 分钟²。除以 5 得到总体方差。`}
      code={`from statistics import pvariance, pstdev
times = [${data}]
print(pvariance(times), round(pstdev(times), 2))`}
    >
      <Slider label="两端各偏离均值" min={0} max={6} value={d} onChange={set} unit=" 分钟" />
    </Lab>
  )
}
function Correlation() {
  const [shape, set] = useState(0),
    { x, y, r, rho } = correlation(shape)
  const names = ['线性关系', '单调弯曲', 'U 形关系']
  return (
    <Lab
      stats={[
        ['Pearson r', r.toFixed(3)],
        ['Spearman ρ', rho.toFixed(3)],
      ]}
      chart={
        <Plot
          label={names[shape] + ' · 横轴 x，纵轴 y'}
          range={[-4.5, 4.5, -9, 9]}
          xt={[-4, -2, 0, 2, 4]}
          yt={[-8, -4, 0, 4, 8]}
        >
          {({ X, Y }) => (
            <>
              <Line a={[X(0), 28]} b={[X(0), 208]} color={ink} dashed width={1} />
              {x.map((v, i) => (
                <Dot key={v} x={X(v)} y={Y(y[i])} color={v < 0 ? amber : teal} />
              ))}
            </>
          )}
        </Plot>
      }
      explain={
        [
          'y = 2x，点全部落在同一条上升直线上。',
          'y = x³ / 8，排序完全一致，但斜率会变。',
          'y = x² − 8，左右两支方向相反。零相关仍可能对应完全确定的关系。',
        ][shape]
      }
      code={`from statistics import correlation
x = [${x}]
y = [${y}]
def ranks(a):
    return [sum(t < v for t in a) +
            (a.count(v)+1)/2 for v in a]
print(round(correlation(x, y), 3))
print(round(correlation(ranks(x), ranks(y)), 3))`}
    >
      <Choices options={names} value={shape} set={set} />
    </Lab>
  )
}
function Regression() {
  const [a, A] = useState(4),
    [b, B] = useState(50),
    [out, O] = useState(false)
  const { y, slope, intercept, sse, min } = regression(a, b, out)
  return (
    <Lab
      stats={[
        ['残差平方和', sse.toFixed(2)],
        ['最小值', min.toFixed(2)],
        ['6 小时外推', (6 * a + b).toFixed(1)],
      ]}
      chart={
        <Plot
          label={`上下拖动直线 · 分数 = ${a} × 小时 + ${b}`}
          onPlot={(x, y) => B(Math.min(65, Math.max(25, Math.round((y - a * x) * 10) / 10)))}
          range={[0, 6, 25, 125]}
          xt={[0, 1, 2, 3, 4, 5, 6]}
          yt={[25, 50, 75, 100, 125]}
        >
          {({ X, Y }) => (
            <>
              <Line a={[X(0), Y(b)]} b={[X(6), Y(6 * a + b)]} />
              {y.map((v, i) => (
                <g key={i}>
                  <Line a={[X(i + 1), Y(v)]} b={[X(i + 1), Y(a * (i + 1) + b)]} color={amber} width={3} />
                  <Dot x={X(i + 1)} y={Y(v)} color={ink} />
                </g>
              ))}
            </>
          )}
        </Plot>
      }
      explain={`橙线是残差，平方后求和。当前数据的最优斜率为 ${slope.toFixed(1)}，截距为 ${intercept.toFixed(1)}。第 5 个点是 ${y[4]} 分。`}
      code={`from statistics import linear_regression
y = [${y}]
x = range(1, 6)
a, b = ${a}, ${b}
print(sum((v-a*t-b)**2 for t,v in zip(x,y)))
print(linear_regression(x, y))`}
    >
      <Slider label="斜率 a" value={a} onChange={A} min={0} max={10} step={0.1} />
      <Slider label="截距 b" value={b} onChange={B} min={25} max={65} step={0.1} />
      <div className="u-row">
        <button
          onClick={() => {
            A(+slope.toFixed(1))
            B(+intercept.toFixed(1))
          }}
        >
          拟合最优直线
        </button>
        <button aria-pressed={out} onClick={() => O(!out)}>
          {out ? '还原第 5 点' : '把第 5 点移到 91 分'}
        </button>
      </div>
    </Lab>
  )
}
function Significance() {
  const [n, N] = useState(25),
    [mean, M] = useState(102),
    [strict, S] = useState(0)
  const { z, p } = ztest(n, mean),
    alpha = strict ? 0.01 : 0.05,
    critical = strict ? 2.57583 : 1.95996
  const xs = Array.from({ length: 161 }, (_, i) => (i - 80) / 20)
  return (
    <Lab
      stats={[
        ['z 值', z.toFixed(2)],
        ['双侧 p', p.toFixed(4)],
        ['检验结论', p < alpha ? '拒绝基准' : '未拒绝基准'],
      ]}
      chart={
        <Plot label="标准正态密度 · 横轴为 z" range={[-4, 4, 0, 0.43]} xt={[-4, -2, 0, 2, 4]} yt={[0, 0.2, 0.4]}>
          {({ X, Y, point }) => (
            <>
              {[-1, 1].map((sign) => (
                <g key={sign}>
                  <polygon
                    fill={amber}
                    opacity=".48"
                    points={[
                      [sign * Math.abs(z), 0],
                      ...[Math.abs(z), ...xs.filter((v) => v > Math.abs(z))].map((v) => [sign * v, density(v)]),
                      [sign * 4, 0],
                    ]
                      .map(point)
                      .join(' ')}
                  />
                  <Line
                    a={[X(sign * critical), 28]}
                    b={[X(sign * critical), 208]}
                    color={ink}
                    dashed
                    width={1.5}
                  />
                </g>
              ))}
              <polyline
                fill="none"
                stroke={teal}
                strokeWidth="3"
                points={xs.map((v) => point([v, density(v)])).join(' ')}
              />
              <Dot x={X(z)} y={Y(density(z))} />
            </>
          )}
        </Plot>
      }
      explain={`样本均值偏离基准 ${(mean - 100).toFixed(1)} 克，标准误 ${(10 / Math.sqrt(n)).toFixed(2)} 克。比较 p 与 ${alpha}，不能把 p 读成基准为真的概率。`}
      code={`from math import sqrt, erfc
z = (${mean} - 100) * sqrt(${n}) / 10
p = erfc(abs(z) / sqrt(2))
print(round(p, 4), p < ${alpha})`}
    >
      <Slider label="样本量" min={4} max={100} value={n} onChange={N} />
      <Slider label="样本均值" min={96} max={104} step={0.1} value={mean} onChange={M} unit=" 克" />
      <Choices options={['α = 0.05', 'α = 0.01']} value={strict} set={S} />
    </Lab>
  )
}
function Linear() {
  const [a, A] = useState(3),
    [z, Z] = useState(14)
  const optimum = optimize(a)
  const names = optimum.points.map((t) => '(' + t.join(', ') + ')').join(' 至 ')
  return (
    <Lab
      stats={[
        ['最大收益', optimum.z.toFixed(1)],
        ['最优解', optimum.points.length === 2 ? '整条边' : '一个顶点'],
      ]}
      chart={
        <Plot
          label={`甲 x 与乙 y · 橙线 ${a}x + 2y = ${z}`}
          range={[0, 8, 0, 8]}
          xt={[0, 2, 4, 6, 8]}
          yt={[0, 2, 4, 6, 8]}
        >
          {({ X, Y, point, clipPath }) => (
            <>
              <polygon
                points={corners.map(point).join(' ')}
                fill={teal}
                fillOpacity=".16"
                stroke={teal}
                strokeWidth="2"
              />
              <g clipPath={clipPath}>
                <Line
                  a={[X(0), Y(z / 2)]}
                  b={[X(8), Y((z - 8 * a) / 2)]}
                  color={amber}
                  dashed={z !== optimum.z}
                />
              </g>
              {corners.map((c) => (
                <Dot key={c.join()} x={X(c[0])} y={Y(c[1])} color={optimum.points.includes(c) ? amber : teal} />
              ))}
            </>
          )}
        </Plot>
      }
      explain={`${z > optimum.z ? '目标线已离开可行域。' : z < optimum.z ? '还可以把目标线向外推。' : '目标线恰好接触最优解。'} 最优位置为 ${names}${optimum.points.length === 2 ? ' 的整条边' : ''}。`}
      code={`points = [${corners.map((c) => '(' + c + ')')}]
scores = [${a}*x + 2*y for x,y in points]
print(max(scores))
print([p for p,s in zip(points, scores)
       if s == max(scores)])`}
    >
      <Slider label="甲的单位收益" value={a} onChange={A} min={1} max={4} step={0.5} />
      <Slider label="目标值 z" value={z} onChange={Z} min={0} max={28} step={0.5} />
      <button onClick={() => Z(optimum.z)}>推到最优位置</button>
    </Lab>
  )
}
function Genetic() {
  const [gen, G] = useState(0),
    [rate, R] = useState(12),
    [seed, S] = useState(5)
  const { population, history } = evolve(gen, rate, seed)
  return (
    <Lab
      stats={[
        ['当前代', gen],
        ['最佳价值', population[0].value],
        ['穷举上限', bestPack],
      ]}
      chart={
        <div
          className="u-pop"
          role="img"
          aria-label={'种群编码与重量、价值。当前最佳编码 ' + population[0].bits.join('')}
        >
          <div>
            <span>编码</span>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <span key={i}>{i}</span>
            ))}
            <span>重量</span>
            <span>价值</span>
          </div>
          {population.map(({ bits, weight, value }, i) => (
            <div key={i}>
              <span>{i ? '0' + (i + 1) : '最佳'}</span>
              {bits.map((b, j) => (
                <i data-bit={b} key={j}>
                  {b}
                </i>
              ))}
              <span>{weight}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
      }
      explain={`种子 ${seed} · 最近各代最佳价值 ${history.slice(-7).join(' → ')}。调整变异率后从同一初代重新计算到当前代。试试换一组初始解。`}
      code={`# 穷举全部编码，核对进化结果的上界
from itertools import product
w = [2,3,4,5,6,7]
v = [4,5,8,9,12,13]
def total(bits, a):
    return sum(b*x for b,x in zip(bits,a))
print(max(total(bits,v)
    for bits in product([0,1],repeat=6)
    if total(bits,w)<=12))`}
    >
      <Slider label="逐位变异率" value={rate} onChange={R} min={0} max={50} unit="%" />
      <div className="u-row">
        <button disabled={gen >= 100} onClick={() => G(gen + 1)}>
          进化一代
        </button>
        <button disabled={gen >= 100} onClick={() => G(Math.min(100, gen + 10))}>
          进化十代
        </button>
        <button
          onClick={() => {
            S(seed + 1)
            G(0)
          }}
        >
          更换初代
        </button>
      </div>
    </Lab>
  )
}
function Sensitivity() {
  const [w, W] = useState(40),
    [a, b] = compare(w)
  return (
    <Lab
      stats={[
        ['甲 · 便利优先', a.toFixed(1)],
        ['乙 · 经济优先', b.toFixed(1)],
        ['首选', a > b ? '甲' : a === b ? '并列' : '乙'],
      ]}
      chart={
        <Plot
          label="左右拖动 · 横轴为便利权重（%）"
          onPlot={(x) => W(Math.round(x))}
          range={[0, 100, 55, 95]}
          xt={[0, 25, 50, 75, 100]}
          yt={[60, 70, 80, 90]}
        >
          {({ X, Y }) => (
            <>
              <Line a={[X(0), Y(60)]} b={[X(100), Y(90)]} />
              <Line a={[X(0), Y(80)]} b={[X(100), Y(70)]} color={amber} />
              <Line a={[X(w), 28]} b={[X(w), 208]} color={ink} dashed width={1.5} />
              <Dot x={X(w)} y={Y(a)} />
              <Dot x={X(w)} y={Y(b)} color={amber} />
              <text x={X(88)} y={Y(90)}>
                甲
              </text>
              <text x={X(88)} y={Y(66)}>
                乙
              </text>
            </>
          )}
        </Plot>
      }
      explain={`甲比乙${a === b ? '没有分差' : (a > b ? '高' : '低') + Math.abs(a - b).toFixed(1) + ' 分'}。离翻转点还有 ${Math.abs(w - 50)} 个百分点。经济权重为 ${100 - w}%。`}
      code={`w = ${w} / 100
print(90*w + 60*(1-w), 70*w + 80*(1-w))`}
    >
      <Slider label="便利权重" value={w} onChange={W} min={0} max={100} unit="%" />
      <button onClick={() => W(50)}>对齐交点</button>
    </Lab>
  )
}
export const labs = {
  variance: Variance,
  correlation: Correlation,
  'linear-regression': Regression,
  significance: Significance,
  'linear-programming': Linear,
  'genetic-algorithm': Genetic,
  sensitivity: Sensitivity,
}
