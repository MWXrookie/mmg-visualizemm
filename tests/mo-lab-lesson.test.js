import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, currentTarget, recordReading } from '../web/src/university/mo-lab-lesson.js'
import { correlation, regression, spread } from '../web/src/university/models.js'

test('each lesson records only the ordered completed experimental conditions', () => {
  for (const lesson of Object.values(lessons)) {
    const empty = []
    assert.equal(recordReading(lesson, empty, lesson.targets[1]), empty)
    const first = recordReading(lesson, empty, lesson.targets[0])
    assert.equal(first.length, 1)
    assert.equal(currentTarget(lesson, first), lesson.targets[1])
    assert.equal(recordReading(lesson, first, lesson.targets[0]), first)
    const done = recordReading(lesson, first, lesson.targets[1])
    assert.equal(done.length, 2)
    assert.equal(recordReading(lesson, done, lesson.targets[0]), done)
    assert.equal(recordReading(lesson, done, undefined), done)
    assert.equal(currentTarget(lesson, done), undefined)
    assert.equal(lesson.feedback.length, lesson.responses.length)
  }
})

test('residual teaching compares signed errors with equal magnitude', () => {
  const { row } = lessons['residual-basics']
  assert.deepEqual(row(64), ['64 分', '-6 分'])
  assert.deepEqual(row(76), ['76 分', '+6 分'])
})

test('variance teaching compares the same mean and actual experiment dispersion', () => {
  const { row } = lessons.variance
  assert.deepEqual(row(1), ['1 分钟', '6 分钟', '0.80 分钟²', '0.89 分钟'])
  for (const d of [1, 5]) {
    assert.equal(row(d)[2], spread(d).variance.toFixed(2) + ' 分钟²')
    assert.equal(row(d)[3], spread(d).sd.toFixed(2) + ' 分钟')
  }
  assert.ok(spread(5).variance > spread(1).variance)
})

test('correlation teaching distinguishes deterministic relation from measured correlation', () => {
  const { row } = lessons.correlation
  for (const shape of [1, 2]) {
    assert.equal(row(shape)[1], correlation(shape).r.toFixed(3))
    assert.equal(row(shape)[2], correlation(shape).rho.toFixed(3))
  }
  assert.equal(row(1)[2], '1.000')
  assert.equal(correlation(2).r, 0)
  assert.equal(correlation(2).rho, 0)
})

test('regression teaching reads the optimal fit with the changed point', () => {
  const { row } = lessons['linear-regression']
  assert.deepEqual(row(true), ['91 分', '8.9', '97.90'])
  assert.equal(row(false)[1], '5.9')
  assert.equal(row(false)[2], regression(4, 50, false).min.toFixed(2))
})
