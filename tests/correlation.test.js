import { test } from 'node:test'
import assert from 'node:assert/strict'
import { averageRanks, pearsonCorrelation, spearmanCorrelation } from '../web/src/lib/correlation.js'
import { correlation } from '../web/src/university/models.js'
import { labReading } from '../web/src/lib/moLabTools.js'

test('相关系数处理并列秩、反向关系与未定义输入', () => {
  assert.deepEqual(averageRanks([5, 6, 7, 8, 7]), [1, 2, 3.5, 5, 3.5])
  // SciPy 官方 spearmanr 示例，含并列值。
  assert.ok(Math.abs(spearmanCorrelation([1, 2, 3, 4, 5], [5, 6, 7, 8, 7]) - 0.8207826816681233) < 1e-12)
  assert.equal(spearmanCorrelation([1, 2, 3], [9, 4, 1]), -1)
  assert.equal(pearsonCorrelation([1, 1, 1], [1, 2, 3]), null)
  assert.equal(spearmanCorrelation([1], [1]), null)
  assert.equal(pearsonCorrelation([1, 2], [1]), null)
  assert.equal(spearmanCorrelation([1, NaN], [1, 2]), null)
})

test('U 形零相关不能解释为没有函数关系', () => {
  const xs = [-2, -1, 0, 1, 2], ys = xs.map(x => x * x)
  assert.equal(pearsonCorrelation(xs, ys), 0)
  assert.equal(spearmanCorrelation(xs, ys), 0)
  assert.equal(spearmanCorrelation([0, 1, 2, 3], [0, 1, 32, 243]), 1)
})

test('大学相关性实验区分直线、单调曲线和对称 U 形', () => {
  const linear = correlation(0)
  assert.deepEqual(linear.x, Array.from({ length: 17 }, (_, i) => (i - 8) / 2))
  assert.deepEqual(linear.y, linear.x.map(x => 2 * x))
  assert.ok(Math.abs(linear.r - 1) < 1e-12)
  assert.ok(Math.abs(linear.rho - 1) < 1e-12)

  const cubic = correlation(1)
  assert.deepEqual(cubic.y, cubic.x.map(x => x ** 3 / 8))
  const powerSum = n => cubic.x.reduce((sum, x) => sum + x ** n, 0)
  assert.ok(Math.abs(cubic.r - powerSum(4) / Math.sqrt(powerSum(2) * powerSum(6))) < 1e-12)
  assert.ok(cubic.r < 1)
  assert.ok(Math.abs(cubic.rho - 1) < 1e-12)

  const u = correlation(2)
  assert.deepEqual(u.y, u.x.map(x => x * x - 8))
  assert.ok(Math.abs(u.r) < 1e-12)
  assert.ok(Math.abs(u.rho) < 1e-12)
})

test('水平直线的相关系数未定义，读数明确说明', () => {
  const constant = correlation(3)
  assert.deepEqual(constant.y, Array(17).fill(3))
  assert.equal(constant.r, null)
  assert.equal(constant.rho, null)
  assert.match(labReading('correlation', { shape: '水平直线' }), /未定义|无法计算/)
})
