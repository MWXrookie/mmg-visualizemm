import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  scaledRoom, SAMPLE_GRID, populationWalkers, sampleSelection, sampleReading,
  constraintUse, bestVertices, objectiveValue, firstPeakTime, waveReading, waveValue, REFERENCE_WAVE,
} from '../web/src/secondary/demos-v5.js'

// 中学知识卡 v5：4 张新卡互动示例的计算检查。

test('比例缩放：边长乘 k，面积乘 k²', () => {
  assert.equal(populationWalkers(), 24)
  assert.equal(SAMPLE_GRID.length, 6)
  const twice = scaledRoom(2)
  assert.equal(twice.length, 16)
  assert.equal(twice.width, 12)
  assert.equal(twice.area, 192)
  assert.equal(twice.areaFactor, 4)
  const half = scaledRoom(0.5)
  assert.equal(half.area, 12)
  assert.equal(half.areaFactor, 0.25)
  assert.equal(scaledRoom(3).areaFactor, 9)
})

test('抽样：三种抽取方式的样本与全班比例可复核', () => {
  assert.deepEqual(sampleSelection('front', 4), [0, 1, 2, 3])
  assert.deepEqual(sampleSelection('period', 4), [0, 10, 20, 30])
  assert.deepEqual(sampleSelection('spread', 4), [0, 15, 30, 45])
  assert.equal(new Set(sampleSelection('spread', 24)).size, 24)
  const front = sampleReading('front', 12)
  assert.equal(front.walkers, 10)
  assert.equal(front.population, 24)
  assert.equal(sampleReading('period', 24).walkers, 17)
  assert.equal(sampleReading('spread', 24).walkers, 13)
  assert.ok(Math.abs(sampleReading('front', 12).populationShare - 0.4) < 1e-12)
})

test('双目标权衡：可行判定与目标线接触的顶点', () => {
  assert.equal(constraintUse(2, 2).feasible, true)
  assert.equal(constraintUse(5, 5).feasible, false)
  assert.equal(constraintUse(4, 4).time, 12)
  assert.equal(constraintUse(4, 4).material, 12)
  assert.deepEqual(bestVertices(1).map((v) => [v.x, v.y]), [[4, 4]])
  assert.deepEqual(bestVertices(0.25).map((v) => [v.x, v.y]), [[6, 0]])
  assert.deepEqual(bestVertices(0.5).map((v) => [v.x, v.y]), [[6, 0], [4, 4]])
  assert.deepEqual(bestVertices(2).map((v) => [v.x, v.y]), [[4, 4], [0, 6]])
  assert.deepEqual(bestVertices(4).map((v) => [v.x, v.y]), [[0, 6]])
  assert.equal(objectiveValue(4, 4, 1), 8)
})

test('相位平移：第一个不早于 0 的波峰时刻', () => {
  assert.equal(firstPeakTime(12, 0), 3)
  assert.equal(firstPeakTime(12, 2), 5)
  assert.equal(firstPeakTime(12, -3), 0)
  assert.equal(firstPeakTime(12, -6), 9)
  assert.equal(firstPeakTime(6, 6), 1.5)
  assert.equal(waveValue(3, 1, 12, 0).toFixed(6), '1.000000')
  const reading = waveReading({ amplitude: 1, period: 12, phase: 2 })
  assert.equal(reading.shift, 2)
  assert.equal(reading.samePeriod, true)
  assert.equal(waveReading({ amplitude: 1, period: 8, phase: 0 }).samePeriod, false)
  assert.equal(REFERENCE_WAVE.period, 12)
})
