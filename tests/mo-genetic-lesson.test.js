import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getGaTrial, recordGaTrial, runGaComparison, nextGaTrial, gaComparisonWinner } from '../web/src/university/mo-genetic-lesson.js'

test('GA lesson calculates the same-seed counterexample from the actual experiment', () => {
  const trials = runGaComparison()
  assert.deepEqual(getGaTrial(trials, 6, 12), { initial: 22, final: 22 })
  assert.deepEqual(getGaTrial(trials, 6, 30), { initial: 22, final: 24 })
  assert.deepEqual(getGaTrial(trials, 9, 12), { initial: 18, final: 24 })
  assert.deepEqual(getGaTrial(trials, 9, 30), { initial: 18, final: 22 })
  assert.equal(gaComparisonWinner(trials, 6), 30)
  assert.equal(gaComparisonWinner(trials, 9), 12)
  assert.equal(nextGaTrial(trials), null)
})

test('manual lesson ignores other parameters and generations, then records each relevant trial once', () => {
  const empty = {}
  assert.deepEqual(nextGaTrial(empty), { seed: 6, rate: 12 })
  for (const params of [{ seed: 5, rate: 12, gen: 10 }, { seed: 6, rate: 13, gen: 10 }, { seed: 6, rate: 12, gen: 1 }]) {
    assert.strictEqual(recordGaTrial(empty, params), empty)
  }
  const params = { seed: 6, rate: 12, gen: 10 }
  const first = recordGaTrial(empty, params)
  assert.strictEqual(recordGaTrial(first, params), first)
  assert.equal(gaComparisonWinner(first, 6), null)
  assert.deepEqual(nextGaTrial(first), { seed: 6, rate: 30 })
  assert.deepEqual(runGaComparison(first), runGaComparison())
  assert.deepEqual(empty, {})
})
