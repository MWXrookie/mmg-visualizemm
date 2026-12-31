import React from 'react'
import { lessons } from '../lib/cardLessons.js'
import './lesson.css'

// Small concept sketches, separate from the live, labelled experimental data.
const sketches = {
  'purchase-variables': ['M21 72V44H46V72Z M67 72V26H92V72Z M113 72V12H138V72Z','M15 72H145 M33 37L79 19L126 5'],
  'purchase-graph': ['M16 73L143 11','M16 54L143 30', [80,42]],
  'water-check': ['M15 45H144 M28 45V61 M65 45V25 M103 45V37 M136 45V58','M28 61L65 25L103 37L136 58',[65,25]],
  'budget-constraints': ['M23 14V71H142L97 26L23 14Z','M23 71L97 26',[97,26]],
  'tide-cycle': ['M8 42Q26 -13 44 42T80 42T116 42T152 42','M26 15V70 M98 15V70 M26 15H98',[98,15]],
  'tide-check': ['M14 63L47 52L79 58L109 28L145 14','M9 42H151',[95,42]],
  'tiered-pricing': ['M16 70L80 48L144 12','M80 14V72',[80,48]],
  'growth-compare': ['M16 66L144 30','M16 68Q100 64 144 8',[100,64]],
  'ratio-scale': ['M14 66H70V30H14Z','M14 74H132 M132 74V20H30V74', [132,20]],
  'sample-bias': ['M20 20h14v14h-14Z M46 20h14v14h-14Z M72 20h14v14h-14Z M98 20h14v14h-14Z M124 20h14v14h-14Z M20 46h14v14h-14Z M46 46h14v14h-14Z M72 46h14v14h-14Z M98 46h14v14h-14Z M124 46h14v14h-14Z','M16 16h22v22h-22Z M94 42h22v22h-22Z', [53,53]],
  'optimization-tradeoff': ['M22 12V72H146','M22 22L70 30L112 72', [70,30]],
  'periodic-phase': ['M8 42Q26 -13 44 42T80 42T116 42T152 42','M30 42Q48 -13 66 42T102 42T138 42T156 42', [66,9]],
  探索: ['M10 71L145 13','M22 44L24 44 M52 59L54 59 M94 20L96 20 M122 40L124 40',[75,43]],
  分组: ['M18 23H67V60H18Z M92 12H141V49H92Z','M34 37H36 M49 49H51 M105 32H107 M122 22H124'],
  评价: ['M80 8L135 35L112 74H48L25 35Z','M80 19L118 38L91 57L53 68L38 36Z'],
  模拟: ['M8 42Q26 -13 44 42T80 42T116 42T152 42','M10 42H150'],
}
sketches.优化 = sketches['budget-constraints']
sketches.预测 = sketches['tide-check']

export function Sketch({ id }) {
  const [line, mark, point] = sketches[id] || sketches[lessons[id].task]
  return <svg className="lesson-art" viewBox="0 0 160 84" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={line} stroke="currentColor" strokeWidth="4" />
    <path d={mark} stroke="var(--lesson-ink)" strokeWidth="3" />
    {point && <circle cx={point[0]} cy={point[1]} r="6" fill="var(--lesson-ink)" stroke="var(--surface)" strokeWidth="2" />}
  </svg>
}

export function Reflection({ id }) {
  const { question, answer } = lessons[id]
  return <section className="lesson-check">
    <h4>换个情境想一想</h4>
    <p>{question}</p>
    <details>
      <summary>查看推理过程</summary>
      <p>{answer}</p>
    </details>
  </section>
}
