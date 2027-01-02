import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLabTools } from './useLabTools.jsx'
import MoLabLesson from './MoLabLesson.jsx'
import MoGeneticLesson, { useMoGeneticLesson } from './MoGeneticLesson.jsx'
import { RegressionReminder } from '../components/MoReminder.jsx'
import {
  spread,
  correlation,
  correlationShapes,
  formatCoefficient,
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
function Slider({ label, value, onChange, onCommit, min, max, step = 1, unit = '' }) {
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
        onPointerUp={onCommit && (e => onCommit(e.target.valueAsNumber))}
        onKeyUp={onCommit && (e => onCommit(e.target.valueAsNumber))}
      />
    </label>
  )
}
function Choices({ options, value, set, label }) {
  return (
    <div className="u-row u-choices" role="group" aria-label={label}>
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
function Plot({ label, range, xt, yt, children, onPlot, onCommit }) {
  const { X, Y } = frame(range)
  const clip = useId()
  function adjust(ev) {
    const svg = ev.currentTarget
    const ctm = svg.getScreenCTM()
    if (!ctm) return
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse())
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
        onLostPointerCapture: onCommit,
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
  const mounted = useRef(true)
  const runId = useRef(0)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      runId.current += 1
    }
  }, [])

  useEffect(() => {
    runId.current += 1
    setOutput('')
    setBusy(false)
  }, [code])

  async function run() {
    const id = ++runId.current
    const isCurrent = () => mounted.current && runId.current === id
    setBusy(true)
    try {
      const { runPython } = await import('../lib/pyodide.js')
      if (!isCurrent()) return
      const result = await runPython('exec(' + JSON.stringify(code) + ', {})', { isCurrent })
      if (!isCurrent() || !result) return
      setOutput(result.error || result.output)
    } catch (err) {
      if (!isCurrent()) return
      const detail = typeof err?.message === 'string' && err.message.trim() ? err.message.trim() : ''
      setOutput(detail ? `Python 环境暂不可用（${detail}），请检查网络后重试。` : 'Python 环境未就绪，可重新运行。')
    } finally {
      if (isCurrent()) setBusy(false)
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
// One optional snapshot for this mounted example. It never changes the controls or the lesson log.
function useReference(condition, stats, parameter) {
  const [saved, save] = useState(null)
  const panel = <>
    <div className="u-reference">
      <span>当前 · {condition}
        {saved && <small>对照 · {saved.condition}</small>}
      </span>
      <button type="button" onClick={() => save(saved ? null : {condition, stats, parameter})}>
        {saved ? '清除对照' : '设为对照'}
      </button>
    </div>
    <div className="u-metrics" role="status" aria-label="实验读数">
      {stats.map(([label, value], i) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
          {saved && <span className="u-baseline">对照 {saved.stats[i][1]}</span>}
        </div>
      ))}
    </div>
  </>
  return { panel, baseline: saved?.parameter }
}
function Lab({ chart, stats, condition, parameter, explain, children, code, lesson }) {
  const { panel, baseline } = useReference(condition, stats, parameter)
  return (
    <div className="u-lab">
      {lesson}
      {panel}
      {chart}
      <div className="u-controls">{children}</div>
      {typeof explain === 'function' ? explain(baseline) : <p className="u-observe">{explain}</p>}
      <Python code={code} />
    </div>
  )
}
const signed = n => n === 0 ? '0' : (n > 0 ? '+' : '−') + Math.abs(n)

function residualChange(before, actual, fitted) {
  if (before === undefined) return null
  if (before === actual) return '调整实际成绩，观察残差的正负和大小。'
  const from = before - fitted, to = actual - fitted
  const size = Math.abs(to) - Math.abs(from)
  const reason = to === 0 ? '实际成绩正好等于预测值。'
    : !size ? `两次都相差 ${Math.abs(to)} 分，只是方向相反。`
    : `${from * to < 0 ? '实际成绩越过了预测值，残差变号。' : ''}与预测值的差距${size > 0 ? '扩大' : '缩小'}了 ${Math.abs(size)} 分。`
  return <><b>实际成绩从 {before} 分调到 {actual} 分。</b>预测值固定在 {fitted} 分，所以残差从 {signed(from)} 分变为 {signed(to)} 分。{reason}</>
}

function Residual({ onUseConclusion }) {
  const [value, commit] = useState(76)
  const tool = useLabTools('residual-basics',{ actual:76 }, next => commit(next.actual))
  const { actual } = tool.state
  const fitted = 70
  const gap = actual - fitted
  const difference = signed(gap)
  const { panel, baseline } = useReference('实际成绩 ' + actual + ' 分', [
    ['残差（实际值 − 预测值）',actual+' − '+fitted+' = '+difference+' 分'],
  ], actual)
  const result = gap === 0 ? '预测与实际一致' : '模型估' + (gap > 0 ? '低' : '高') + '了 ' + Math.abs(gap) + ' 分'
  const x = score => 20 + (score - 50) * 8
  return (
    <div className="u-lab u-residual">
      <MoLabLesson card="residual-basics" value={value} apply={actual=>tool.run({actual})} onUseConclusion={onUseConclusion}/>
      {tool.receipt}
      <div className="u-difference">
        {panel}
        <p>{result}</p>
      </div>
      <svg viewBox="0 0 360 114" role="img" aria-label={`拟合 ${fitted} 分，实际 ${actual} 分，残差 ${difference} 分`}>
        <line x1="20" y1="56" x2="340" y2="56" stroke="currentColor" opacity=".25"/>
        {[50,60,70,80,90].map(score => (
          <g key={score}>
            <line x1={x(score)} x2={x(score)} y1="53" y2="62" stroke="currentColor" opacity=".5"/>
            <text x={x(score)} y="79">{score}</text>
          </g>
        ))}
        <text x="180" y="103">拟合值</text>
        <line x1="180" x2="180" y1="34" y2="63" stroke="currentColor" strokeDasharray="3 3"/>
        <line x1="180" y1="56" x2={x(actual)} y2="56" stroke={teal} strokeWidth="5"/>
        <circle cx="180" cy="56" r="7" fill="var(--u-paper)" stroke="currentColor" strokeWidth="2"/>
        <circle cx={x(actual)} cy="56" r="5" fill={teal}/>
        <text x={Math.max(36, Math.min(324, x(actual)))} y="24" className="u-actual">实际 {actual}</text>
      </svg>
      <Slider label="实际成绩" value={actual} min={50} max={90} onChange={actual=>tool.manual({actual})} onCommit={commit} unit=" 分"/>
      <div className="u-row">
        {[64, 70, 76].map(v => (
          <button type="button" key={v} aria-pressed={actual === v} onClick={() => {tool.manual({actual:v});commit(v)}}>{v} 分</button>
        ))}
      </div>
      {baseline !== undefined && <p className="u-observe">{residualChange(baseline, actual, fitted)}</p>}
    </div>
  )
}
function VarianceReading({ before, d, reading: { data, variance, sd } }) {
  const calculation = <>
    乙队等了 {data.join('、')} 分钟。甲队每个人都等 6 分钟，标准差为 0。<br/>
    总体方差 = ({d * d} + 1 + 0 + 1 + {d * d}) ÷ 5 = {variance.toFixed(2)} 分钟²。<br/>
    开平方后，乙队标准差约为 {sd.toFixed(2)} 分钟。
  </>
  const floor = d === 0 && <><br/>第 2、4 人分别等了 5 和 7 分钟，各偏离均值 1 分钟，所以方差不为零。</>
  if (before === undefined || before === d) {
    return <p className="u-observe">{calculation}{floor}{before === d && '调整滑块，观察均值和标准差。'}</p>
  }
  const prior = spread(before)
  const wider = d > before
  const direction = wider ? '增至' : '降至'
  const minutes = Math.abs(d - before)
  return <>
    <p className="u-observe">
      <b>两端到均值的距离从 {before} 分钟{direction} {d} 分钟。</b><br/>
      第 1 人{wider ? '少' : '多'}等 {minutes} 分钟，第 5 人{wider ? '多' : '少'}等 {minutes} 分钟，均值仍是 6 分钟。<br/>
      两人的偏差平方各从 {before ** 2} {direction} {d ** 2}，不会相互抵消。总体方差从 {prior.variance.toFixed(2)} {direction} {variance.toFixed(2)} 分钟²，标准差从 {prior.sd.toFixed(2)} {direction} {sd.toFixed(2)} 分钟。
      {floor}
    </p>
    <details><summary>查看当前计算过程</summary><p>{calculation}</p></details>
  </>
}
function Variance({ onUseConclusion }) {
  const [value, commit] = useState(3)
  const tool = useLabTools('variance',{ d:3 },next=>commit(next.d))
  const { d } = tool.state
  const reading = spread(d)
  const { data, variance, sd } = reading
  return (
    <Lab
      lesson={<MoLabLesson card="variance" value={value} apply={d=>tool.run({d})} onUseConclusion={onUseConclusion}/>}
      condition={'两端各偏离均值 ' + d + ' 分钟'}
      parameter={d}
      stats={[
        ['乙队均值（分钟）', '6'],
        ['总体方差（分钟²）', variance.toFixed(2)],
        ['标准差（分钟）', sd.toFixed(2)],
      ]}
      chart={
        <Plot
          label="上下拖动改变离散程度 · 均值 6 分钟"
          onPlot={(_, v) => tool.manual({d:Math.round(Math.abs(v - 6))})}
          onCommit={()=>commit(d)}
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
      explain={before => <VarianceReading before={before} d={d} reading={reading}/>}
      code={`from statistics import pvariance, pstdev
times = [${data}]
print(pvariance(times), round(pstdev(times), 2))`}
    >
      {tool.receipt}
      <Slider label="两端各偏离均值" min={0} max={6} value={d} onChange={d=>tool.manual({d})} onCommit={commit} unit=" 分钟" />
    </Lab>
  )
}
function coefficientChange(name, from, to) {
  if (from === to) return name + ' 保持 ' + formatCoefficient(to)
  return name + ' 从 ' + formatCoefficient(from) + (to > from ? ' 升至 ' : ' 降至 ') + formatCoefficient(to)
}

function CorrelationReading({ before, shape, reading }) {
  const prior = before === undefined ? null : correlation(before)
  const currentReason = [
    'y = 2x。所有点都在同一条上升直线上，x 和 y 的排序也完全一致。',
    'y = x³ / 8。点不在同一直线上，所以线性相关小于 1。x 越大，y 也越大，排序完全一致，所以秩相关为 1。',
    'y = x² − 8。左侧下降，右侧上升，对称点的贡献恰好抵消。两个系数都是 0，但只要知道 x，就能确定 y。零相关不能推出独立。',
    'y 恒为 3。所有点的高度相同，排名也相同。两个公式的分母都为零，不能把结果记作 0。',
  ][shape]
  const defined = ({ r, rho }) => Number.isFinite(r) && Number.isFinite(rho)
  let summary
  if (!prior) summary = defined(reading) ? '未设对照。点击「设为对照」后可切换图形比较。' : '未设对照。当前两个系数均未定义。'
  else if (before === shape) summary = defined(reading) ? '当前形状与对照相同。切换图形后可比较读数。' : '当前形状与对照相同，两个系数均未定义。'
  else if (!defined(reading)) summary = '当前系数未定义，无法与对照比较。'
  else if (!defined(prior)) summary = '对照中 y 恒为 3，系数未定义，无法比较。'
  else summary = coefficientChange('Pearson r', prior.r, reading.r) + '，' +
    coefficientChange('Spearman ρ', prior.rho, reading.rho) + '。'
  return <p className="u-observe">
    {prior && before !== shape && <><b>{correlationShapes[before]} → {correlationShapes[shape]}</b><br/></>}
    {summary}<br/>
    {before === 2 && shape !== 2 && defined(reading) && '对照中的 U 形左右对称，两个方向的贡献恰好抵消。'}
    {before === 1 && shape === 0 && '对照中的曲线也一直上升，但斜率会变。'}
    {currentReason}
  </p>
}

function Correlation({ onUseConclusion }) {
  const names = correlationShapes
  const tool = useLabTools('correlation',{ shape:names[0] })
  const shape = Math.max(0, names.indexOf(tool.state.shape))
  const reading = correlation(shape)
  const { x, y, r, rho } = reading
  return (
    <Lab
      lesson={<MoLabLesson card="correlation" value={shape} apply={i=>tool.run({shape:names[i]})} onUseConclusion={onUseConclusion}/>}
      condition={names[shape]}
      parameter={shape}
      stats={[
        ['线性相关 Pearson r', formatCoefficient(r)],
        ['秩相关 Spearman ρ', formatCoefficient(rho)],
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
      explain={before => <CorrelationReading before={before} shape={shape} reading={reading}/>}
      code={`from statistics import correlation, StatisticsError
x = [${x}]
y = [${y}]
def ranks(a):
    return [sum(t < v for t in a) +
            (a.count(v)+1)/2 for v in a]
def coefficient(a, b):
    try:
        return round(correlation(a, b), 3)
    except StatisticsError:
        return "未定义"
print("Pearson r:", coefficient(x, y))
print("Spearman ρ:", coefficient(ranks(x), ranks(y)))`}
    >
      {tool.receipt}
      <Choices label="关系形状" options={names} value={shape} set={i=>tool.manual({shape:names[i]})} />
    </Lab>
  )
}
function regressionChange(from, to, places = 1) {
  const a = from.toFixed(places), b = to.toFixed(places)
  return a === b ? `仍为 ${b}` : `从 ${a} 变为 ${b}`
}

function RegressionReading({ before, current, reading }) {
  const { a, b, point, lineSource } = current
  const { y, predictions, residuals, prediction6, sse, isOptimal, slope, intercept } = reading
  const dataChanged = before && before.point !== point
  const lineChanged = before && (before.a !== a || before.b !== b)
  const prior = (dataChanged || lineChanged) && regression(before.a, before.b, before.point === 91)
  const fitted = lineSource === 'fit' && isOptimal
  const action = fitted ? '重新拟合' : lineSource === 'manual' ? '手调直线' : '调整直线参数'
  const status = isOptimal
    ? '当前直线已达到这组数据的最小残差平方和。'
    : `当前直线未达到最小值。本组最优斜率为 ${slope.toFixed(1)}，截距为 ${intercept.toFixed(1)}。`
  const samePrediction = prior && prior.prediction6.toFixed(1) === prediction6.toFixed(1)
  return <>
    <p className="u-observe">
      {prior ? <>
        <b>{dataChanged ? `第 5 点从 ${before.point} 分改为 ${point} 分` : '观测数据不变'}，{lineChanged ? action : '直线不变'}。</b><br/>
        {lineChanged && (samePrediction ? '斜率和截距的影响在 6 小时处恰好抵消，' : '代入 6 × 斜率 + 截距，')}
        6 小时预测{regressionChange(prior.prediction6, prediction6)} 分。<br/>
        第 5 点预测{regressionChange(prior.predictions[4], predictions[4])} 分。用实际成绩减去预测值，残差{regressionChange(prior.residuals[4], residuals[4])} 分。<br/>
        {!lineChanged && '其余四个残差不变。'}
        五个残差的平方和{regressionChange(prior.sse, sse, 2)} 分²。
        {prior.sse.toFixed(2) === sse.toFixed(2) && (lineChanged ? '各点残差平方的变化相加为零。' : '第 5 点残差的符号相反，平方相同。')}
        {!dataChanged && Math.abs(residuals[4]) < Math.abs(prior.residuals[4]) - 1e-9 && sse > prior.sse + 1e-9 &&
          '第 5 点更靠近直线，但其余四点增加的平方和超过了这一点减少的量。'}
        {dataChanged && lineChanged && <>若只改数据、保留对照直线，平方和为 {regression(before.a, before.b, point === 91).sse.toFixed(2)} 分²。</>}
      </> : <>
        <b>{before ? '当前数据和直线与对照相同。' : '未设对照。'}</b>
        第 5 点残差为 {point} − {predictions[4].toFixed(1)} = {residuals[4].toFixed(1)} 分。橙色线段越长，残差的绝对值越大。
      </>}
      <br/>{status}
    </p>
    <details className="u-regression-detail">
      <summary>查看 5 个点的残差</summary>
      <table aria-label="当前直线的残差计算">
        <thead><tr><th>小时</th><th>实际</th><th>预测</th><th>残差</th><th>残差²</th></tr></thead>
        <tbody>{y.map((score, i) => <tr key={i}>
          <th scope="row">{i + 1}</th><td>{score}</td><td>{predictions[i].toFixed(1)}</td>
          <td>{residuals[i].toFixed(1)}</td><td>{(residuals[i] ** 2).toFixed(2)}</td>
        </tr>)}</tbody>
      </table>
      <p>最后一列相加得到 {sse.toFixed(2)} 分²。6 小时超出观测范围，预测值不参与求和。</p>
    </details>
  </>
}

function Regression({ onUseConclusion }) {
  const [manualPoint, setManualPoint] = useState(false)
  const tool = useLabTools('linear-regression',{ a:4,b:50,point:76 }, () => setManualPoint(false))
  const { a, b, point } = tool.state
  const out = point === 91
  const reading = regression(a, b, out)
  const { y, slope, intercept, sse, min, residuals, prediction6 } = reading
  const adjust = patch => tool.manual({ ...patch, lineSource:'manual' })
  return (
    <Lab
      lesson={<MoLabLesson card="linear-regression" value={out} apply={out=>tool.run({point:out ? 91 : 76})} onUseConclusion={onUseConclusion}/>}
      condition={'第 5 点 '+point+' 分，斜率 '+a+'，截距 '+b}
      parameter={tool.state}
      stats={[
        ['6 小时预测（分）', prediction6.toFixed(1)],
        ['第 5 点残差（分）', residuals[4].toFixed(1)],
        ['残差平方和（分²）', sse.toFixed(2)],
        ['本组最小值（分²）', min.toFixed(2)],
      ]}
      chart={
        <Plot
          label={`上下拖动直线 · 分数 = ${a} × 小时 + ${b}`}
          onPlot={(x, y) => adjust({b:Math.min(65, Math.max(25, Math.round((y - a * x) * 10) / 10))})}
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
      explain={before => <RegressionReading before={before} current={tool.state} reading={reading}/>}
      code={`from statistics import linear_regression
y = [${y}]
x = range(1, 6)
a, b = ${a}, ${b}
errors = [v - (a*t+b) for t,v in zip(x,y)]
print(f"6 小时预测 {6*a+b:.1f}")
print(f"第 5 点残差 {errors[-1]:.1f}")
print(f"残差平方和 {sum(e**2 for e in errors):.2f}")
print("最优直线", linear_regression(x, y))`}
    >
      {tool.receipt}
      <Slider label="斜率 a" value={a} onChange={a=>adjust({a})} min={0} max={10} step={0.1} unit=" 分/小时" />
      <Slider label="截距 b" value={b} onChange={b=>adjust({b})} min={25} max={65} step={0.1} unit=" 分" />
      <div className="u-row">
        <button type="button" onClick={() => tool.manual({ a:+slope.toFixed(1), b:+intercept.toFixed(1), lineSource:'fit' })}>
          拟合最优直线
        </button>
        <button type="button" aria-pressed={out} onClick={() => { setManualPoint(true); tool.manual({ point:out ? 76 : 91 }) }}>
          {out ? '还原第 5 点' : '把第 5 点移到 91 分'}
        </button>
      </div>
      <RegressionReminder out={out} slope={slope} automated={!manualPoint} />
    </Lab>
  )
}
const NORMAL_XS = Array.from({ length: 161 }, (_, i) => (i - 80) / 20)
const NORMAL_CURVE = NORMAL_XS.map((v) => [v, density(v)])

function Significance() {
  const tool = useLabTools('significance',{ n:25,mean:102,alpha:0.05 })
  const {n,mean,alpha} = tool.state
  const strict = Number(alpha === 0.01)
  const { z, p } = ztest(n, mean),
    critical = strict ? 2.57583 : 1.95996
  const xs = NORMAL_XS
  return (
    <Lab
      lesson={<p className="u-lab-guide-strip" data-lab-guide="significance"><strong>先看</strong>双侧临界虚线与橙色尾部 p 值面积 → <strong>试着</strong>固定均值 102 克不变、拖动增大样本量或切换 α → <strong>观察</strong>标准误收缩后同一偏差如何跨过显著门槛。</p>}
      stats={[
        ['z 值', z.toFixed(2)],
        ['双侧 p', p.toFixed(4)],
        ['检验结论', p < alpha ? '拒绝基准' : '未拒绝基准'],
      ]}
      condition={'样本量 '+n+'，均值 '+mean+' 克，显著性水平 '+alpha}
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
                points={NORMAL_CURVE.map(point).join(' ')}
              />
              <Dot x={X(z)} y={Y(density(z))} />
            </>
          )}
        </Plot>
      }
      explain={`样本均值与 100 克相差 ${Math.abs(mean - 100).toFixed(1)} 克。样本量越大，均值的标准误越小（当前 ${(10 / Math.sqrt(n)).toFixed(2)} 克）。p ${p < alpha ? '小于' : '不小于'} ${alpha}，${p < alpha ? '有证据认为总体均值偏离 100 克。' : '证据不足以认定总体均值偏离 100 克。'}p 值不能用来表示基准成立的概率。`}
      code={`from math import sqrt, erfc
z = (${mean} - 100) * sqrt(${n}) / 10
p = erfc(abs(z) / sqrt(2))
print(round(p, 4), p < ${alpha})`}
    >
      {tool.receipt}
      <Slider label="样本量" min={4} max={100} value={n} onChange={n=>tool.manual({n})} unit=" 次" />
      <Slider label="样本均值" min={96} max={104} step={0.1} value={mean} onChange={mean=>tool.manual({mean})} unit=" 克" />
      <Choices label="显著性水平" options={['α = 0.05', 'α = 0.01']} value={strict} set={i=>tool.manual({alpha:i ? 0.01 : 0.05})} />
    </Lab>
  )
}
function Linear() {
  const tool = useLabTools('linear-programming',{ a:3,z:14 })
  const { a,z } = tool.state
  const optimum = optimize(a)
  const names = optimum.points.map((t) => '(' + t.join(', ') + ')').join(' 至 ')
  return (
    <Lab
      lesson={<p className="u-lab-guide-strip" data-lab-guide="linear-programming"><strong>先看</strong>青色多边形可行域与橙色目标等值线 → <strong>试着</strong>推动目标值 z 或将甲的单位收益调为 2 → <strong>观察</strong>最优解如何落在顶点或整条边界线段上。</p>}
      stats={[
        ['目标值', z.toFixed(1)],
        ['最大收益', optimum.z.toFixed(1)],
        ['最优解', optimum.points.length === 2 ? '整条边' : '一个顶点'],
      ]}
      condition={'甲的单位收益 '+a+'，目标值 '+z}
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
      {tool.receipt}
      <Slider label="甲的单位收益" value={a} onChange={a=>tool.manual({a})} min={1} max={4} step={0.5} />
      <Slider label="目标值 z" value={z} onChange={z=>tool.manual({z})} min={0} max={28} step={0.5} />
      <button type="button" onClick={() => tool.manual({z:optimum.z})}>推到最优位置</button>
    </Lab>
  )
}
function Genetic({ onUseConclusion }) {
  const lesson = useMoGeneticLesson()
  const tool = useLabTools('genetic-algorithm',{ gen:0, rate:12, seed:5 },(next,undo)=>{ if (!undo) lesson.record(next) })
  const params = tool.state
  const { gen, rate, seed } = params
  function change(patch) {
    const next = { ...params, ...patch }
    tool.manual(next)
    lesson.record(next)
  }
  const { population, history } = useMemo(() => evolve(gen, rate, seed), [gen, rate, seed])
  return (
    <>
    <MoGeneticLesson lesson={lesson} onUseConclusion={onUseConclusion} />
    <Lab
      stats={[
        ['当前代', gen],
        ['最佳价值', population[0].value],
        ['穷举上限', bestPack],
      ]}
      condition={'初始种子 '+seed+'，变异率 '+rate+'%，第 '+gen+' 代'}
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
      explain={`最近各代最佳价值为 ${history.slice(-7).join(' → ')}。种子决定初始方案和随机过程。调整变异率会用同一个种子重算到当前代，换种子会回到第 0 代。`}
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
      {tool.receipt}
      <Slider label="逐位变异率" value={rate} onChange={rate => tool.manual({rate})}
        onCommit={rate => lesson.record({ ...params, rate })} min={0} max={50} unit="%" />
      <div className="u-row" role="group" aria-label="初始种子">
        {[6, 9].map(s => <button type="button" key={s} aria-pressed={seed === s} onClick={() => change({ seed: s, gen: 0 })}>种子 {s}</button>)}
        <button type="button" onClick={() => change({ gen: 0 })}>重置代数</button>
      </div>
      <div className="u-row">
        <button type="button" disabled={gen >= 100} onClick={() => change({ gen: gen + 1 })}>
          进化一代
        </button>
        <button type="button" disabled={gen >= 100} onClick={() => change({ gen: Math.min(100, gen + 10) })}>
          进化十代
        </button>
        <button
          type="button"
          onClick={() => change({ seed: seed + 1, gen: 0 })}
        >
          更换初代
        </button>
      </div>
    </Lab>
    </>
  )
}
function Sensitivity() {
  const tool = useLabTools('sensitivity',{w:40})
  const { w } = tool.state
  const [a,b] = compare(w)
  return (
    <Lab
      lesson={<p className="u-lab-guide-strip" data-lab-guide="sensitivity"><strong>先看</strong>甲、乙两条总分直线与 50% 权重交点 → <strong>试着</strong>左右拖动便利权重滑块（或直接在图中拖动） → <strong>观察</strong>跨过临界点前后首选方案如何翻转及分差变化。</p>}
      stats={[
        ['甲的总分', a.toFixed(1)],
        ['乙的总分', b.toFixed(1)],
        ['首选', a > b ? '甲' : a === b ? '并列' : '乙'],
      ]}
      condition={'便利权重 '+w+'%，经济权重 '+(100-w)+'%'}
      chart={
        <Plot
          label="左右拖动 · 横轴为便利权重（%）"
          onPlot={(x) => tool.manual({w:Math.round(x)})}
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
      explain={a === b ? '两项权重各占 50%，甲乙同分。继续增加便利权重，甲的总分会超过乙。' :
        `甲比乙${a > b ? '高' : '低'} ${Math.abs(a - b).toFixed(1)} 分。将便利权重${w > 50 ? '降低' : '提高'} ${Math.abs(w - 50)} 个百分点，两者就会同分。`}
      code={`w = ${w} / 100
print(90*w + 60*(1-w), 70*w + 80*(1-w))`}
    >
      {tool.receipt}
      <Slider label="便利权重" value={w} onChange={w=>tool.manual({w})} min={0} max={100} unit="%" />
      <button type="button" onClick={() => tool.manual({w:50})}>对齐交点</button>
    </Lab>
  )
}
const MEDIAN_WORKERS = ['小王', '小李', '小张', '小陈', '小赵', '小林']
const fmtMoney = (v) => v.toLocaleString('zh-CN', { maximumFractionDigits: 1 })

function Median({ onUseConclusion }) {
  const [wages, setWages] = useState([3000, 4000, 5000, 6000, 7000])
  const [person, setPerson] = useState(4)
  const [baseline, setBaseline] = useState(null)

  const order = wages.map((_, i) => i).sort((a, b) => wages[a] - wages[b])
  const n = wages.length
  const lo = Math.floor((n - 1) / 2)
  const hi = Math.floor(n / 2)
  const medianVal = (wages[order[lo]] + wages[order[hi]]) / 2
  const meanVal = wages.reduce((a, b) => a + b, 0) / n
  const rankNow = order.indexOf(person) + 1

  const updateWage = (idx, val) => {
    setWages((prev) => prev.map((w, i) => (i === idx ? val : w)))
  }

  const toggleSixth = () => {
    if (wages.length === 5) {
      setWages([...wages, 8000])
    } else {
      setWages(wages.slice(0, 5))
      setPerson((p) => Math.min(p, 4))
    }
  }

  const resetFive = () => {
    setWages([3000, 4000, 5000, 6000, 7000])
    setPerson(4)
    setBaseline(null)
  }

  const diffNote = baseline
    ? medianVal === baseline.median
      ? `中位数保持 ${fmtMoney(medianVal)} 元未变，平均数从 ${fmtMoney(baseline.mean)} 元变为 ${fmtMoney(meanVal)} 元。`
      : `中位数从 ${fmtMoney(baseline.median)} 元变为 ${fmtMoney(medianVal)} 元，平均数从 ${fmtMoney(baseline.mean)} 元变为 ${fmtMoney(meanVal)} 元。`
    : lo === hi
      ? `当前共 ${n} 人，${MEDIAN_WORKERS[person]}排在第 ${rankNow} 位；中位数由正中间第 ${lo + 1} 位（${MEDIAN_WORKERS[order[lo]]}）决定。`
      : `当前共 ${n} 人（偶数），${MEDIAN_WORKERS[person]}排在第 ${rankNow} 位；中位数取中间第 ${lo + 1}、${hi + 1} 位（${MEDIAN_WORKERS[order[lo]]}与${MEDIAN_WORKERS[order[hi]]}）的平均。`

  const conclusion = `示例 ${n} 人月薪中，将${MEDIAN_WORKERS[person]}设为 ${fmtMoney(wages[person])} 元后，中位数为 ${fmtMoney(medianVal)} 元，平均数为 ${fmtMoney(meanVal)} 元；中位数对单个极值稳健，但不反映总量。`

  return (
    <div className="u-median">
      <div className="u-row">
        <button type="button" onClick={() => { setPerson(4); updateWage(4, 100000) }}>
          小赵涨到 10 万
        </button>
        <button type="button" onClick={toggleSixth}>
          {n === 5 ? '再来一位（8,000 元）' : '回到五人'}
        </button>
        <button type="button" onClick={resetFive}>
          恢复五人
        </button>
      </div>
      <div className="u-controls">
        <div className="u-row" role="group" aria-label="选择调整对象">
          {wages.map((_, i) => (
            <button
              key={MEDIAN_WORKERS[i]}
              type="button"
              aria-pressed={i === person}
              onClick={() => setPerson(i)}
            >
              {MEDIAN_WORKERS[i]}
            </button>
          ))}
        </div>
        <Slider
          label={`${MEDIAN_WORKERS[person]}月收入`}
          value={wages[person]}
          onChange={(v) => updateWage(person, v)}
          min={1000}
          max={100000}
          step={500}
          unit=" 元"
        />
        <div className="u-reference">
          <button
            type="button"
            onClick={() => setBaseline({ median: medianVal, mean: meanVal })}
          >
            {baseline ? '更新对照' : '设为对照'}
          </button>
          {baseline && (
            <button type="button" onClick={() => setBaseline(null)}>
              清除对照
            </button>
          )}
        </div>
      </div>
      <div className="u-median-queue" role="list" aria-label="按收入从小到大排序">
        {order.map((idx, rank) => {
          const isCenter = rank >= lo && rank <= hi
          const isWatch = idx === person
          return (
            <div
              key={MEDIAN_WORKERS[idx]}
              role="listitem"
              className={
                'u-median-item' +
                (isCenter ? ' is-center' : '') +
                (isWatch ? ' is-watch' : '')
              }
            >
              <small>第 {rank + 1} 位</small>
              <strong>{MEDIAN_WORKERS[idx]}</strong>
              <span>{fmtMoney(wages[idx])} 元</span>
            </div>
          )
        })}
      </div>
      <div className="u-metrics">
        <div>
          <small>中位数</small>
          <strong>{fmtMoney(medianVal)} 元</strong>
        </div>
        <div>
          <small>平均数</small>
          <strong>{fmtMoney(meanVal)} 元</strong>
        </div>
        <div>
          <small>中间位置</small>
          <strong>{lo === hi ? `第 ${lo + 1} 位` : `第 ${lo + 1}、${hi + 1} 位平均`}</strong>
        </div>
      </div>
      <p className="u-observe" role="status">
        {diffNote}
      </p>
      {onUseConclusion && (
        <div className="u-row">
          <button type="button" onClick={(ev) => onUseConclusion(conclusion, ev.currentTarget)}>
            引用此观察到依据
          </button>
        </div>
      )}
    </div>
  )
}

export const labs = {
  median: Median,
  'residual-basics': Residual,
  variance: Variance,
  correlation: Correlation,
  'linear-regression': Regression,
  significance: Significance,
  'linear-programming': Linear,
  'genetic-algorithm': Genetic,
  sensitivity: Sensitivity,
}
