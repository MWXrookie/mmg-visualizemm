import React, { useLayoutEffect, useRef, useState } from 'react'
import { applyLabPlan, labReading, relativePatch } from '../lib/moLabTools.js'

// One temporary snapshot per mounted experiment. A manual edit invalidates it immediately.
export function useLabTools(card, initial, onRun) {
  const [state, setState] = useState(initial)
  const [previous, setPrevious] = useState(null)
  const control = useRef(null)
  function manual(patch) {
    setPrevious(null)
    setState(current => ({ ...current, ...patch }))
  }
  function run(patch) {
    const next = applyLabPlan(card,state,patch)
    if (!next) return false
    if (Object.keys(next).some(k => next[k] !== state[k])) {
      setPrevious(state)
      setState(next)
    }
    onRun?.(next)
    return next
  }
  function undo() {
    if (!previous) return false
    setState(previous)
    setPrevious(null)
    onRun?.(previous, true)
    return true
  }
  useLayoutEffect(() => {
    const el = control.current
    function execute(event) {
      const command = event.detail
      if (command?.card !== card) return
      if (command.action === 'read') {
        command.result = (previous ? '操作前 · ' + labReading(card,previous) + '\n' : '') + '当前 · ' + labReading(card,state)
      } else if (command.action === 'undo') {
        if (!undo()) return
        command.result = '已撤销。' + labReading(card,previous)
      } else {
        const patch = command.action === 'adjust' ? relativePatch(card,state,command.key,command.delta) : command.patch
        const next = patch && run(patch)
        if (!next) return
        command.result = labReading(card,next)
      }
      event.preventDefault()
    }
    el.addEventListener('mmg:experiment', execute)
    return () => el.removeEventListener('mmg:experiment',execute)
  })
  const receipt = <div ref={control} data-mo-experiment={card} className="u-row mo-lab-receipt">
    {previous && <>
      <span role="status">小墨 · {labReading(card,state)}</span>
      <button type="button" onClick={undo}>撤销本次操作</button>
    </>}
  </div>
  return { state, manual, run, receipt }
}
