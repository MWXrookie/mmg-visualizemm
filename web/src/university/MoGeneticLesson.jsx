import React, { useLayoutEffect, useRef, useState } from 'react'
import {
  GA_TEACHING_SEEDS, GA_TEACHING_RATES, getGaTrial, recordGaTrial,
  runGaComparison, nextGaTrial, gaComparisonWinner,
} from './mo-genetic-lesson.js'
import './mo-genetic-lesson.css'

const initial = {
  step: 'idle', paused: false, manual: false, prediction: '',
  trials: {}, principle: false, interpretation: '', conclusion: '',
}

export function useMoGeneticLesson() {
  const [state, setState] = useState(initial)
  const section = useRef(null)
  const compare = () => change({ trials: runGaComparison(state.trials), step: 'interpret' })
  useLayoutEffect(() => {
    const el = section.current
    function run(event) {
      if (event.detail?.action === 'offer') {
        if (['idle','ended'].includes(state.step)) change({ step:'offer' })
      } else if (event.detail?.action === 'compare' && state.step === 'compare' && !state.paused) compare()
      else return
      event.preventDefault()
    }
    el.addEventListener('mmg:experiment', run)
    return () => el.removeEventListener('mmg:experiment', run)
  })
  function change(patch) { setState(s => ({ ...s, ...patch })) }
  function record(params) {
    setState(s => {
      if (s.step !== 'compare' || s.paused || !s.manual) return s
      const trials = recordGaTrial(s.trials, params)
      if (trials === s.trials) return s
      return { ...s, trials, step: nextGaTrial(trials) ? 'compare' : 'interpret' }
    })
  }
  return { state, change, record, section, compare }
}

function Comparison({ trials, highlight }) {
  return <table className="mo-ga-results" aria-label="第十代最佳背包价值对照表" data-testid="mo-ga-comparison">
    <thead><tr><th scope="col">初始种子</th><th scope="col">第 0 代</th><th scope="col">12%</th><th scope="col">30%</th></tr></thead>
    <tbody>{GA_TEACHING_SEEDS.map(seed => {
      const first = getGaTrial(trials, seed, 12) || getGaTrial(trials, seed, 30)
      const winner = gaComparisonWinner(trials, seed)
      return <tr key={seed} data-seed={seed}>
        <th scope="row">{seed}</th><td>{first?.initial ?? '—'}</td>
        {GA_TEACHING_RATES.map(rate => <td key={rate} data-rate={rate}
          className={[winner === rate ? 'mo-ga-winner' : '', highlight && seed === 9 ? 'mo-ga-focus' : ''].join(' ')}>
          {getGaTrial(trials, seed, rate)?.final ?? '—'}{winner === rate && <small>较高</small>}
        </td>)}
      </tr>
    })}</tbody>
  </table>
}

export default function MoGeneticLesson({ lesson, onUseConclusion }) {
  const { state: s, change } = lesson
  const target = nextGaTrial(s.trials)
  const active = ['predict', 'compare', 'interpret', 'conclude'].includes(s.step)
  const hasResults = Object.keys(s.trials).length > 0
  const seed9At12 = getGaTrial(s.trials, 9, 12)?.final
  const seed9At30 = getGaTrial(s.trials, 9, 30)?.final
  const feedback = s.interpretation === 'higher'
    ? `请看种子 9 的两格。同样进化十代，12% 得 ${seed9At12}，30% 得 ${seed9At30}。与你刚才的猜想一致吗？`
    : s.interpretation === 'reversal'
      ? '换种子后，两种变异率的排名发生了反转。可以用更多的种子做成对比较，每个种子都测两次。怎样汇总结果，才能看出差异是否稳定？'
      : ''
  return <section ref={lesson.section} data-mo-lesson="genetic-algorithm" data-lesson-idle={s.step === 'idle' || undefined} className="mo-ga-lesson" aria-label="小墨 · 遗传算法教学" data-testid="mo-ga-lesson">
    <header className="mo-ga-heading"><strong>变异率与搜索结果</strong><span>小墨 · 实验引导</span></header>
    {['idle', 'ended'].includes(s.step) && <>
      {s.step === 'ended' && <p>教学已结束。当前实验参数和已记录的对照结果仍然保留。</p>}
      <button type="button" onClick={() => change({ step: 'offer', paused: false })}>带我学习</button>
    </>}
    {s.step === 'offer' && <>
      <p>提高变异率一定能得到更好的解吗？对两组初始方案分别测试 12% 和 30% 的变异率，比较第 10 代的最佳价值。</p>
      <small>本机计算，模型调用 0 次。可随时暂停、跳过或退出。</small>
      <div className="u-row"><button type="button" onClick={() => change({ ...initial, step: 'predict' })}>开始学习</button>
        <button type="button" onClick={() => change({ step: 'idle' })}>暂不学习</button></div>
    </>}
    {active && s.paused && <p role="status">教学已暂停。你仍可自由操作实验，暂停期间的变化不会自动加入对照表。</p>}
    {active && !s.paused && <>
      {s.step === 'predict' && <>
        <p>从同一组初始方案出发，逐位变异率分别为 12% 和 30%。进化十代后，哪组的最佳背包价值更高？</p>
        <div className="u-row" role="group" aria-label="猜想">
          {['12% 更高', '30% 更高', '不一定'].map(p => <button type="button" key={p}
            onClick={() => change({ prediction: p, step: 'compare' })}>{p}</button>)}
        </div>
      </>}
      {s.step === 'compare' && <>
        {s.prediction && <p>初始判断 · {s.prediction}</p>}
        <p>先看种子 6，再换到种子 9。每次只比较同一个种子下的两组结果。</p>
        <div className="u-row">
          <button type="button" aria-pressed={s.manual} onClick={() => change({ manual: true })}>我自己操作</button>
          <button type="button" onClick={lesson.compare}>帮我跑这两组</button>
        </div>
        {s.manual && target && <p className="mo-ga-task" role="status" data-testid="mo-ga-manual-task">请在下方实验选择种子 {target.seed}，把逐位变异率调到 {target.rate}%，从第 0 代进化十代。符合条件时自动记录。</p>}
      </>}
      {s.step === 'interpret' && <>
        <p>换用另一组初始方案后，哪种变异率表现更好？两次比较能支持什么结论？</p>
        <div className="u-row" role="group" aria-label="解释观察结果">
          <button type="button" aria-pressed={s.interpretation === 'higher'} onClick={() => change({ interpretation: 'higher' })}>所以 30% 最好</button>
          <button type="button" aria-pressed={s.interpretation === 'reversal'} onClick={() => change({ interpretation: 'reversal' })}>排序反转了</button>
        </div>
        {feedback && <p className="mo-ga-task" role="status">{feedback}</p>}
        <button type="button" onClick={() => change({ step: 'conclude' })}>继续写结论</button>
      </>}
      {s.step === 'conclude' && <>
        <p>{target ? '当前的对照还没有做完。' : '这些例子展示了反例，无法据此估计普遍最优的变异率。'}用自己的话写一句有条件的结论，也可以留空。</p>
        <label className="mo-ga-conclusion">我的结论（选填）<textarea value={s.conclusion} onChange={e => change({ conclusion: e.target.value })} rows={3} /></label>
        <button type="button" onClick={() => change({ step: 'ended' })}>结束这节课</button>
      </>}
      <button type="button" className="mo-ga-link" aria-expanded={s.principle} onClick={() => change({ principle: !s.principle })}>{s.principle ? '收起原理' : '先讲原理'}</button>
    </>}
    {active && !s.paused && s.principle && <p className="mo-ga-task">逐位变异率是每个二进制位发生翻转的概率。它会带来新的组合，也可能破坏原有组合。进化时保持同一随机种子的初代，才能在相同起点比较不同变异率。</p>}
    {(hasResults || active && s.step !== 'predict') && <>
      <Comparison trials={s.trials} highlight={s.interpretation === 'higher'} />
      <small className="mo-ga-caption">固定容量 12 千克，以现有实验算法计算第 10 代最佳价值。{target ? '空格表示还未运行。' : '每行标出同种子下较高的一组。'}</small>
    </>}
    {s.step === 'ended' && s.conclusion.trim() && <>
      <p>我的结论 · {s.conclusion}</p>
      {onUseConclusion && <>
        <button type="button" onClick={e => onUseConclusion(s.conclusion,e.currentTarget)}>将这句话加入选择依据</button>
        <small className="mo-ga-caption">仅追加到本页草稿，可修改后再预览加入思路树。</small>
      </>}
    </>}
    {active && <div className="u-row mo-ga-actions">
      <button type="button" onClick={() => change({ paused: !s.paused })}>{s.paused ? '恢复教学' : '暂停教学'}</button>
      {!s.paused && s.step !== 'conclude' && <button type="button" onClick={() => change({ step: s.step === 'predict' ? 'compare' : 'conclude' })}>跳过这一步</button>}
      <button type="button" onClick={() => change({ step: 'ended', paused: false })}>退出教学</button>
    </div>}
  </section>
}
