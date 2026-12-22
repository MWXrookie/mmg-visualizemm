import test from 'node:test'
import assert from 'node:assert/strict'
import { asksForStatistics, chartStatistics } from '../web/src/lib/moStatistics.js'
import { moDestination } from '../web/src/lib/moConversation.js'

test('图区分总体和样本口径，单点不能提供样本标准差', () => {
  const chart = { source:'示例', group:'班', value:'分', points:[4,5,6].map(y=>({x:'甲',y})).concat({x:'乙',y:7}) }
  assert.match(chartStatistics(chart,'比较标准差'), /0\.816497/)
  const sample = chartStatistics(chart,'样本方差和标准差、中位数和极差')
  assert.match(sample,/中位数 5，极差 2，方差 1（原单位的平方），标准差 1/)
  assert.match(sample,/不足两条/)
  assert.ok(asksForStatistics('每组样本标准差呢？'))
  assert.ok(!asksForStatistics('标准差为什么要开平方？'))
})
test('只有明确打开的站内页面或具体知识卡进入导航', () => {
  assert.equal(moDestination('打开遗传算法实验').card,'genetic-algorithm')
  assert.equal(moDestination('去编程台').view,'coding')
  for (const text of ['解释“去编程台”','打开外部网站','打开残差卡片，再删除数据','打开文件']) assert.equal(moDestination(text),null)
})
