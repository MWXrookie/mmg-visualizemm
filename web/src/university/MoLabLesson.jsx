import React, { useLayoutEffect, useRef, useState } from 'react'
import { lessons, currentTarget, recordReading } from './mo-lab-lesson.js'
import './MoLabLesson.css'

const initial = {
  step: 'idle', paused: false, prediction: '', readings: [],
  principle: false, interpretation: null, conclusion: '',
}

export default function MoLabLesson({ card, value, apply, onUseConclusion }) {
  const lesson = lessons[card]
  const [s, setState] = useState(initial)
  const section = useRef(null)
  const target = currentTarget(lesson, s.readings)
  const active = ['predict', 'compare', 'interpret', 'conclude'].includes(s.step)
  const change = patch => setState(state => ({ ...state, ...patch }))

  function record(reading) {
    setState(state => {
      if (state.step !== 'compare' || state.paused) return state
      const readings = recordReading(lesson, state.readings, reading)
      if (readings === state.readings) return state
      return { ...state, readings, step: readings.length === lesson.targets.length ? 'interpret' : 'compare' }
    })
  }

  function beginComparison(prediction) {
    const readings = recordReading(lesson, [], value)
    change({ prediction, readings, step: 'compare' })
  }

  function perform() {
    if (target === value) record(value)
    else apply(target)
  }

  useLayoutEffect(() => {
    record(value)
  }, [value])

  useLayoutEffect(() => {
    const el = section.current
    function run(event) {
      if (event.target !== el) return
      if (event.detail?.action === 'offer') {
        if (['idle', 'ended'].includes(s.step)) change({ step: 'offer', paused: false })
      } else if (event.detail?.action === 'compare' && s.step === 'compare' && !s.paused) {
        perform()
      } else return
      event.preventDefault()
    }
    el.addEventListener('mmg:experiment', run)
    return () => el.removeEventListener('mmg:experiment', run)
  })

  return <section ref={section} data-mo-lesson={card} data-lesson-idle={s.step === 'idle' || undefined} data-lesson-active={active && !s.paused || undefined} className="mo-lab-lesson" aria-label={`小墨 · ${lesson.title}`} data-testid="mo-lab-lesson">
    <header><strong>{lesson.title}</strong><small>小墨 · 实验引导</small></header>
    {['idle', 'ended'].includes(s.step) && <>
      {s.step === 'ended' && <p>教学已结束，实验仍可自由操作。</p>}
      <button type="button" onClick={() => change({ step: 'offer' })}>带我学习</button>
    </>}
    {s.step === 'offer' && <>
      <p>对比两组观测。可先查阅原理，再自行调整参数或交给小墨操作。</p>
      <small>全程本机计算。可随时暂停、跳过或退出。</small>
      <div className="mo-lab-buttons">
        <button type="button" onClick={() => setState({ ...initial, step: 'predict' })}>开始学习</button>
        <button type="button" onClick={() => change({ step: 'idle' })}>暂不学习</button>
      </div>
    </>}
    {active && s.paused && <p role="status">已暂停。暂停期间的操作不会自动录入。</p>}
    {active && !s.paused && <>
      {s.step === 'predict' && <>
        <p>{lesson.question}</p>
        <div className="mo-lab-buttons" role="group" aria-label="猜想">
          {lesson.predictions.map(text => <button type="button" key={text} onClick={() => beginComparison(text)}>{text}</button>)}
        </div>
      </>}
      {s.step === 'compare' && <>
        {s.prediction && <p>初始判断 · {s.prediction}</p>}
        <p className="mo-lab-observation" role="status" data-testid="mo-lab-manual-task">{lesson.task(target)} {target === value ? '目前已在这个条件，可记录当前值。' : '完成操作后自动记录。'}</p>
        <button type="button" onClick={perform}>{target === value ? '记录当前值' : '按条件调整并记录'}</button>
      </>}
      {s.step === 'interpret' && <>
        <p>{lesson.interpret}</p>
        <div className="mo-lab-buttons" role="group" aria-label="解释观察结果">
          {lesson.responses.map((response, i) => <button type="button" key={response} aria-pressed={s.interpretation === i} onClick={() => change({ interpretation: i })}>{response}</button>)}
        </div>
        {s.interpretation !== null && <p className="mo-lab-observation" role="status" data-testid="mo-lab-feedback">{lesson.feedback[s.interpretation]}</p>}
        <button type="button" onClick={() => change({ step: 'conclude' })}>继续写结论</button>
      </>}
      {s.step === 'conclude' && <>
        <p>{s.readings.length === lesson.targets.length ? lesson.boundary : '还有未完成的观测。你可以根据自己的学习写一句有条件的结论，也可以留空。'}</p>
        <label className="mo-lab-conclusion">我的结论（选填）
          <textarea value={s.conclusion} onChange={e => change({ conclusion: e.target.value })} rows={3} />
        </label>
        <button type="button" onClick={() => change({ step: 'ended' })}>结束这节课</button>
      </>}
      <button type="button" aria-expanded={s.principle} onClick={() => change({ principle: !s.principle })}>{s.principle ? '收起原理' : '先讲原理'}</button>
      {s.principle && <p className="mo-lab-observation">{lesson.principle}</p>}
    </>}
    {s.readings.length > 0 && <>
      <table data-testid="mo-lab-comparison" aria-label="实验观测对照">
        <thead><tr>{lesson.headings.map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead>
        <tbody>{s.readings.map((row, i) => <tr key={i}>{row.map((entry, j) => <td key={j}>{entry}</td>)}</tr>)}</tbody>
      </table>
      {card === 'linear-regression' && <small>表中为计算的最优拟合值，手调直线仍可自由调整。</small>}
    </>}
    {s.step === 'ended' && s.conclusion.trim() && <>
      <p>我的结论 · {s.conclusion}</p>
      {onUseConclusion && <>
        <button type="button" onClick={e => onUseConclusion(s.conclusion, e.currentTarget)}>将这句话加入选择依据</button>
        <small>追加到本页草稿，可修改后再预览加入思路树。</small>
      </>}
    </>}
    {active && <div className="mo-lab-buttons mo-lab-actions">
      <button type="button" onClick={() => change({ paused: !s.paused })}>{s.paused ? '恢复教学' : '暂停教学'}</button>
      {!s.paused && s.step !== 'conclude' && <button type="button" onClick={() => s.step === 'predict' ? beginComparison('') : change({ step: 'conclude' })}>跳过这一步</button>}
      <button type="button" onClick={() => change({ step: 'ended', paused: false })}>退出教学</button>
    </div>}
  </section>
}
