import test from 'node:test'
import assert from 'node:assert/strict'
import { canOfferReminder, explainRuntimeError, observeRun, regressionReminder, REMINDER_INTERVAL } from '../web/src/lib/moReminder.js'

test('only switching the fifth regression observation triggers a measured change', () => {
  assert.equal(regressionReminder(null, { out: false, slope: 5.9 }), null)
  assert.equal(regressionReminder({ out: false, slope: 5.9 }, { out: false, slope: 8.9 }), null)
  assert.equal(regressionReminder({ out: true, slope: 5.9 }, { out: false, slope: 5.9 }), null)
  assert.deepEqual(regressionReminder({ out: false, slope: 5.9 }, { out: true, slope: 8.9 }),
    { kind: 'regression-change', from: 5.9, to: 8.9, moved: true })
  assert.deepEqual(regressionReminder({ out: true, slope: 8.9 }, { out: false, slope: 5.9 }),
    { kind: 'regression-change', from: 8.9, to: 5.9, moved: false })
})

test('three consecutive equivalent Python errors qualify; other errors and success break the streak', () => {
  const message = "NameError: name 'df' is not defined"
  const withTraceback = 'Traceback (most recent call last):\n  File "<exec>", line 4\n' + message
  let observed = observeRun(undefined, message)
  assert.equal(observed.count, 1)
  observed = observeRun(observed, withTraceback)
  assert.equal(observed.count, 2)
  observed = observeRun(observed, message)
  assert.equal(observed.count, 3)
  assert.equal(observed.key, message)
  assert.equal(observeRun(observed, 'ValueError: bad input').count, 1)
  assert.equal(observeRun(observed, "NameError: name 'other' is not defined").count, 1)
  assert.deepEqual(observeRun(observed, null), { key: '', count: 0 })
  assert.deepEqual(observeRun(observed, 'Python environment failed to load'), { key: '', count: 0 })
  assert.match(explainRuntimeError(message), /名称/)
})

test('frequency, local muting, quiet mode and blocked operations enforce the delivery gate', () => {
  const base = { mode: 'smart', muted: false, offered: false, blocked: false, now: REMINDER_INTERVAL, lastOffered: null }
  assert.equal(canOfferReminder(base), true)
  for (const patch of [{ mode: 'quiet' }, { muted: true }, { offered: true }, { blocked: true }, { lastOffered: 1 }]) {
    assert.equal(canOfferReminder({ ...base, ...patch }), false)
  }
  assert.equal(canOfferReminder({ ...base, lastOffered: 0 }), true)
})
