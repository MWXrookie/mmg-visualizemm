import React, { useEffect, useId, useState } from 'react'

export function PreviousAnalysis({ caseData, draft, goStep }) {
  const variables = caseData.variables.filter((item) => draft.variables.includes(item.id))
  const rows = [
    ['我要回答的问题', draft.problem],
    ['我选用的量', variables.map((item) => item.label + '（' + item.unit + '）').join('、')],
    ['保留或忽略的因素', draft.variableNotes],
    ['我的模型假设', draft.assumptions],
  ].filter(([, value]) => value?.trim())

  return <section className="scw-previous" aria-label="前面填写的分析">
    <div className="scw-previous-head">
      <h4>前面填写的分析</h4>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => goStep(1)}>返回第 2 步修改</button>
    </div>
    {rows.length > 0
      ? <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      : <p className="scw-source">前两步还没有填写分析。可以返回第 2 步记录选用的量和简化假设，也可以直接继续建立模型。</p>}
  </section>
}

export function parseModelParameter(control, text) {
  if (!text.trim()) return null
  const value = Number(text)
  if (!Number.isFinite(value) || value < control.min || value > control.max) return null
  const steps = (value - control.min) / control.step
  return Math.abs(steps - Math.round(steps)) < 1e-7 ? value : null
}

function ParameterInput({ control, value, onChange }) {
  const id = useId()
  const [text, setText] = useState(String(value))
  useEffect(() => {
    setText((current) => parseModelParameter(control, current) === value ? current : String(value))
  }, [control, value])
  const invalid = parseModelParameter(control, text) === null

  return <div className="scw-parameter">
    <label htmlFor={id}>{control.label}（{control.unit}）</label>
    <input id={id} type="number" min={control.min} max={control.max} step={control.step} value={text}
      aria-invalid={invalid} aria-describedby={id + '-help'}
      onChange={(e) => {
        const next = e.target.value
        setText(next)
        const parsed = parseModelParameter(control, next)
        if (parsed !== null && parsed !== value) onChange(control.id, parsed)
      }} />
    <small id={id + '-help'}>
      范围 {control.min}–{control.max} {control.unit}，每次可调整 {control.step} {control.unit}。
      {invalid && <span role="alert"> 此输入未保存，当前仍使用 {value} {control.unit}。</span>}
    </small>
  </div>
}

export function InitialParameters({ caseData, params, onChange }) {
  return <details className="scw-initial-parameters">
    <summary>填写初始参数（选填）</summary>
    <p className="scw-source">这里的参数与第 4 步共用。未修改时使用当前显示的值，之后仍可在第 4 步调整。</p>
    <div className="scw-parameters">
      {caseData.controls.map((control) => <ParameterInput key={control.id} control={control}
        value={params[control.id]} onChange={onChange} />)}
    </div>
  </details>
}
