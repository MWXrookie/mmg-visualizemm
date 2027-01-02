import React from 'react'
import { CASE_STEPS } from './cases.js'
import { CASE_STEP_HINTS } from './stepHints.js'
import { PurchaseChart } from './charts.jsx'
import CaseObservations from './CaseObservations.jsx'
import { levelLabel } from '../catalog.js'
import { caseVersion } from './taskLink.js'

const STEP_PROMPTS = {
  problem: ['我要回答的问题', '最后要交付什么'],
  abstract: ['我选用的量和单位', '我保留或忽略的因素，以及理由', '我的模型假设'],
  model: ['我的模型', '为什么选用这个模型，参数或规则怎样确定'],
  solve: ['我的手算与读图记录', '我从图或表中读到的内容'],
  review: ['检验依据', '在什么范围成立 / 什么情况会失效', '我的结论'],
}

// 可打印的 A4 课堂任务单：情境、案例条件、原始数据或报价、图表和五个环节的书写框。
// 屏幕上不显示，只在打印时排版；不包含学生草稿，便于课前直接打印分发，断网时也能上课。
export default function PrintWorksheet({ caseData, Chart }) {
  const hints = CASE_STEP_HINTS[caseData.id] || {}
  const hasObservations = Boolean(caseData.observations?.length)
  const ChartView = Chart || PurchaseChart
  return <article className="scw-worksheet">
    <header className="scw-ws-head">
      <p>{levelLabel(caseData.level)} · 课堂任务单 · 案例版本 {caseVersion(caseData)}</p>
      <h1>{caseData.title}</h1>
      <div className="scw-ws-meta"><span>班级：＿＿＿＿＿＿</span><span>小组 / 姓名：＿＿＿＿＿＿＿＿</span><span>日期：＿＿＿＿＿＿</span></div>
    </header>
    <section>
      <h2>情境</h2>
      <p>{caseData.scenario}</p>
      <p><b>任务：</b>{caseData.deliverable}</p>
      <p className="scw-ws-source">{caseData.source}</p>
    </section>
    <section>
      <h2>案例给出的条件</h2>
      <table>
        <tbody>{caseData.facts.map((item) => <tr key={item.id}><th scope="row">{item.label}</th><td>{item.value}</td></tr>)}</tbody>
      </table>
    </section>
    {hasObservations && <section className="scw-ws-observations">
      <h2>原始数据</h2>
      <CaseObservations caseData={caseData} initialOpen />
    </section>}
    <section className="scw-ws-chart">
      <h2>{hasObservations ? '按初始参数绘制的图' : '报价与总价图'}</h2>
      <ChartView caseData={caseData} params={Object.fromEntries([...caseData.controls.map((c) => [c.id, c.initial]), ...Object.entries(caseData.constants || {})])} baseline={null} />
    </section>
    <section className="scw-ws-steps">
      <h2>五个环节</h2>
      {CASE_STEPS.map((step, index) => <div key={step.id} className="scw-ws-step">
        <h3>第 {index + 1} 步 · {step.title}</h3>
        <p className="scw-ws-hint">{step.hint}</p>
        {hints[step.id]?.length > 0 && <ul className="scw-ws-hints">{hints[step.id].map((hint) => <li key={hint}>{hint}</li>)}</ul>}
        {(STEP_PROMPTS[step.id] || []).map((label) => <div key={label} className="scw-ws-box">
          <span>{label}</span>
          <div className="scw-ws-lines" />
        </div>)}
      </div>)}
    </section>
  </article>
}
