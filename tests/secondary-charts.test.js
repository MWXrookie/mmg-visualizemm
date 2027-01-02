import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  linearScale, normalizeDomain, clampToDomain, extendDomain, niceStep, niceTicks,
  formatNumber, polylinePoints, polylinePath, segmentIntersection, lineIntersection, polylineIntersections,
} from '../web/src/secondary/charts/scale.js'

// 中学图表工具 scale.js 的单元测试，由 npm run check 中的 npm run test 自动执行。

const near = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) <= eps, actual + ' ≉ ' + expected)

test('linearScale：线性映射、反向纵轴与反算', () => {
  const x = linearScale([0, 10], [50, 250])
  near(x(0), 50); near(x(5), 150); near(x(10), 250)
  const y = linearScale([0, 100], [300, 20])
  near(y(0), 300); near(y(100), 20); near(y(25), 230)
  near(y.invert(230), 25)
  near(x.invert(150), 5)
  assert.deepEqual(x.domain, [0, 10])
})

test('linearScale：domain 颠倒时自动交换，非有限输入返回 NaN', () => {
  const x = linearScale([10, 0], [0, 100])
  near(x(0), 0); near(x(10), 100)
  assert.ok(Number.isNaN(x(NaN)))
  assert.ok(Number.isNaN(x(undefined)))
  assert.ok(Number.isNaN(x(Infinity)))
})

test('linearScale：clamp 选项把超出范围的值限制在两端', () => {
  const plain = linearScale([0, 10], [0, 100])
  near(plain(15), 150)
  const clamped = linearScale([0, 10], [0, 100], { clamp: true })
  near(clamped(15), 100); near(clamped(-3), 0)
})

test('normalizeDomain：min === max 时向两侧扩展，不会除以 0', () => {
  assert.deepEqual(normalizeDomain([5, 5]), [2.5, 7.5])
  assert.deepEqual(normalizeDomain([0, 0]), [-0.5, 0.5])
  const s = linearScale([5, 5], [0, 100])
  assert.ok(Number.isFinite(s(5)))
  near(s(5), 50)
  assert.deepEqual(normalizeDomain([3, 1]), [1, 3])
  assert.deepEqual(normalizeDomain(['a', NaN]), [-0.5, 0.5])
})

test('clampToDomain 与 extendDomain', () => {
  assert.equal(clampToDomain(12, [0, 10]), 10)
  assert.equal(clampToDomain(-1, [10, 0]), 0)
  assert.equal(clampToDomain(12, [0, 10], false), 12)
  assert.ok(Number.isNaN(clampToDomain('x', [0, 10])))
  assert.deepEqual(extendDomain([0, 5], [3, 9, -2, NaN, 'a']), [-2, 9])
  assert.deepEqual(extendDomain(null, []), [0, 1])
  assert.deepEqual(extendDomain([2, 4], []), [2, 4])
})

test('niceStep：取 1、2、2.5、5 × 10^k', () => {
  assert.equal(niceStep(0.9), 1)
  assert.equal(niceStep(1.5), 2)
  assert.equal(niceStep(2.3), 2.5)
  assert.equal(niceStep(4), 5)
  assert.equal(niceStep(7), 10)
  assert.equal(niceStep(0.03), 0.05)
  assert.equal(niceStep(230), 250)
})

test('niceTicks：刻度整齐、覆盖范围，domain 向外取整', () => {
  const a = niceTicks(0, 10, 6)
  assert.deepEqual(a.ticks, [0, 2, 4, 6, 8, 10])
  assert.deepEqual(a.domain, [0, 10])
  const b = niceTicks(0.3, 9.2, 5)
  assert.ok(b.domain[0] <= 0.3 && b.domain[1] >= 9.2)
  for (let i = 1; i < b.ticks.length; i++) near(b.ticks[i] - b.ticks[i - 1], b.step)
  const c = niceTicks(1.85, 3.0, 5)
  assert.ok(c.ticks.every((t) => Number.isFinite(t)))
  assert.ok(c.ticks.length >= 3 && c.ticks.length <= 12)
  // 没有浮点尾巴
  const d = niceTicks(0, 1, 6)
  assert.ok(d.ticks.every((t) => String(t).length <= 4), d.ticks.join(','))
})

test('niceTicks：min === max、颠倒范围与非有限输入', () => {
  const same = niceTicks(5, 5, 5)
  assert.ok(same.ticks.length >= 2)
  assert.ok(same.domain[0] <= 5 && same.domain[1] >= 5)
  assert.ok(same.ticks.every(Number.isFinite))
  const zero = niceTicks(0, 0)
  assert.ok(zero.domain[0] < 0 && zero.domain[1] > 0)
  assert.deepEqual(niceTicks(10, 0, 6).ticks, niceTicks(0, 10, 6).ticks)
  const bad = niceTicks(NaN, undefined)
  assert.ok(bad.ticks.every(Number.isFinite))
})

test('formatNumber：去掉多余 0，-0 显示为 0，非有限值显示为 —', () => {
  assert.equal(formatNumber(2), '2')
  assert.equal(formatNumber(2.5), '2.5')
  assert.equal(formatNumber(2.5000001, 2), '2.5')
  assert.equal(formatNumber(1 / 3, 3), '0.333')
  assert.equal(formatNumber(-0), '0')
  assert.equal(formatNumber(-0.001, 2), '0')
  assert.equal(formatNumber(-3.2), '-3.2')
  assert.equal(formatNumber(NaN), '—')
  assert.equal(formatNumber(Infinity), '—')
  assert.equal(formatNumber(null), '—')
  assert.equal(formatNumber('4.50'), '4.5')
})

test('polylinePoints / polylinePath：格式与断点', () => {
  assert.equal(polylinePoints([[0, 0], [10.126, 5], { x: 20, y: 7.5 }]), '0,0 10.13,5 20,7.5')
  assert.equal(polylinePoints([[0, 0], [NaN, 1], [2, 2]]), '0,0 2,2')
  assert.equal(polylinePoints(null), '')
  assert.equal(polylinePath([[0, 0], [1, 1], null, [2, 2], { x: 3, y: Infinity }, [4, 4]]), 'M0 0 L1 1 M2 2 M4 4')
  assert.equal(polylinePath([]), '')
})

test('segmentIntersection：相交、平行、重合、超出线段范围', () => {
  const hit = segmentIntersection([0, 0], [10, 10], [0, 10], [10, 0])
  assert.equal(hit.kind, 'point')
  near(hit.x, 5); near(hit.y, 5)
  assert.equal(hit.withinSegments, true)

  assert.equal(segmentIntersection([0, 0], [10, 0], [0, 1], [10, 1]).kind, 'parallel')
  assert.equal(segmentIntersection([0, 0], [10, 10], [2, 2], [5, 5]).kind, 'coincident')

  // 两条线段延长后相交，但交点不在线段内
  const outside = segmentIntersection([0, 0], [1, 1], [5, 0], [6, 0])
  assert.equal(outside.kind, 'point')
  near(outside.x, 0); near(outside.y, 0)
  assert.equal(outside.withinSegments, false)

  // 端点相接算在线段内
  const endpoint = segmentIntersection([0, 0], [5, 5], [5, 5], [8, 0])
  assert.equal(endpoint.withinSegments, true)
  near(endpoint.x, 5)

  assert.equal(segmentIntersection([1, 1], [1, 1], [0, 0], [2, 2]).kind, 'invalid')
  assert.equal(segmentIntersection(null, [1, 1], [0, 0], [2, 2]).kind, 'invalid')
  assert.equal(segmentIntersection([0, 0], [NaN, 1], [0, 0], [2, 2]).kind, 'invalid')
})

test('lineIntersection：y = kx + b 的交点、平行与重合', () => {
  // 采购情境：甲 4q，乙 3q + 30，交于 q = 30，总价 120
  const hit = lineIntersection({ slope: 4, intercept: 0 }, { slope: 3, intercept: 30 })
  assert.equal(hit.kind, 'point')
  near(hit.x, 30); near(hit.y, 120)
  assert.equal(lineIntersection({ slope: 2, intercept: 1 }, { slope: 2, intercept: 3 }).kind, 'parallel')
  assert.equal(lineIntersection({ slope: 2, intercept: 1 }, { slope: 2, intercept: 1 }).kind, 'coincident')
  assert.equal(lineIntersection({ slope: 2 }, { slope: 1, intercept: 0 }).kind, 'invalid')
})

test('polylineIntersections：折线之间的多个交点并去重', () => {
  const wave = [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 0 }, { x: 6, y: 2 }]
  const flat = [{ x: 0, y: 1 }, { x: 6, y: 1 }]
  const hits = polylineIntersections(wave, flat)
  assert.deepEqual(hits.map((h) => h.x), [1, 3, 5])
  assert.ok(hits.every((h) => Math.abs(h.y - 1) < 1e-9))
  // 在顶点处相接只记一次
  const touch = polylineIntersections([{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 0 }], [{ x: 0, y: 4 }, { x: 2, y: 2 }, { x: 4, y: 4 }])
  assert.equal(touch.length, 1)
  assert.deepEqual(polylineIntersections([{ x: 0, y: 0 }, { x: 1, y: 1 }], [{ x: 0, y: 2 }, { x: 1, y: 3 }]), [])
})
