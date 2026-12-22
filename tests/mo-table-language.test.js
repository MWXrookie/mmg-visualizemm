import test from 'node:test'
import assert from 'node:assert/strict'
import { moTables } from '../web/src/lib/moData.js'
import { tableTask, prepareTableTask } from '../web/src/lib/moTask.js'
import { chartStatistics } from '../web/src/lib/moStatistics.js'
import { needsDirections, requestedTarget } from '../web/src/lib/moConversation.js'

const tables = moTables([{ id:'oral', name:'等待.csv', type:'table', status:'done',
  headers:['队伍','等待时间（分钟）','服务时间','月份'],
  rows:[['甲','4','3','1月'], ['甲','6','2','1月'], ['甲','','2','2月'], ['乙','3','3','2月'], ['乙','bad','4','2月']],
}])

test('礼貌口语和同义表头定位同一原始统计列，合计和计数有明确口径', () => {
  for (const question of [
    '小墨，能麻烦你按照队别，把等候时长加起来吗？',
    '以队伍为分组，算算每队的等候时间合计和记录数',
    '每队的等待时间加起来',
    '请按“队伍”计算“等待时间”的总和',
    '等候时间按队伍来分组，求和就行',
  ]) {
    const task = tableTask(question)
    assert.equal(task.fresh, true, question)
    assert.equal(task.plot, false, question)
    assert.match(task.metrics, /总和/, question)
    const { chart, rejected } = prepareTableTask(tables, {}, task)
    assert.equal(chart.groupIndex, 0, question)
    assert.equal(chart.valueIndex, 1, question)
    assert.equal(rejected.length, 2, question)
    const summary = chartStatistics(chart, task.metrics)
    assert.match(summary, /「甲」2 条，均值 5，总和 10/)
    assert.match(summary, /「乙」1 条，均值 3，总和 3/)
  }
  const task = tableTask('按队伍统计等待时间的记录数')
  const { chart } = prepareTableTask(tables, {}, task)
  assert.match(chartStatistics(chart, task.metrics), /计数口径为分组和数值均有效的观测条数/)
  assert.ok(tableTask('各队总数是多少').clarify)
})

test('指令的否定、转折、解释及引文不会触发被取消的动作', () => {
  for (const question of ['我不是让你画图而是算每队的等候时间合计', '先别画图，只计算各队的等待时间总和', '不要画图并写入第二问，只算每队的等待时间总和']) {
    const task = tableTask(question)
    assert.equal(task.plot, false, question)
    assert.equal(task.write, false, question)
    assert.equal(task.metrics, '总和', question)
    assert.ok(task.fresh, question)
  }
  for (const question of ['请解释“按队伍画图，写入第二问”', '“请画图。给我几个方向，写入第二问”', '帮我理解按队伍画散点图的原理', '如果画散点图会是什么样', '均值怎么算？', '我想比较标准差，依据够吗？']) {
    const task = tableTask(question, { selected:true })
    assert.equal(task.fresh, false, question)
    assert.equal(task.plot, false, question)
    assert.equal(task.write, false, question)
    assert.equal(task.metrics, '', question)
  }
})

test('当前文本显式指定的整个或部分表头不能被选中列覆盖', () => {
  assert.throws(() => prepareTableTask(tables, {group:3,value:1}, tableTask('按队伍画图')), /不一致/)
  assert.throws(() => prepareTableTask(tables, {group:0,value:2}, tableTask('画出等待时间')), /不一致/)
  assert.throws(() => prepareTableTask(tables, {group:0,value:1}, tableTask('按队或月份画出等待时间')), /请先指定/)
  assert.throws(() => prepareTableTask(tables, {group:0,value:1}, tableTask('按年龄画出等待时间')), /请先指定/)
  assert.throws(() => prepareTableTask(tables, {group:0,value:1}, tableTask('按队画出等待时间与服务时间')), /请先指定/)
  assert.throws(() => prepareTableTask(tables, {}, tableTask('按队画图')), /请先指定/)
  assert.throws(() => prepareTableTask([...tables, {...tables[0],key:'second'}], {}, tableTask('按队画出等待时间')), /请先指定数据表/)
})

test('客观计算、图表写入小问与本题候选方向保持独立', () => {
  const question = '按队伍画出等待时间，再给我几个方向，图贴到第二小问'
  const task = tableTask(question)
  assert.ok(task.plot && task.write && needsDirections(question))
  assert.equal(task.target, 'source-question:2')
  assert.equal(prepareTableTask(tables, {}, task).chart.valueIndex, 1)
  assert.equal(requestedTarget('放到第十二小问'), 'source-question:12')
  assert.ok(tableTask('把图放入问题２或者问题３').clarify)
  assert.equal(tableTask('按队计算等待时间均值，别把图放到第二问').write, false)
  assert.ok(tableTask('按队画出等待时间，把图放到第二问').write)
  assert.ok(tableTask('按队画出等待时间，去掉几个大值').clarify)
})

test('本题解法和替学生选方法需单独批准，学生已有判断和概念解释可继续', () => {
  for (const question of ['麻烦给点这题的切入点','帮我把第二问做出来','给我适合第二问的两种算法','我该怎么选变量','还能用哪些不同的方法','按队画图，然后替我选模型']) {
    assert.equal(needsDirections(question), true, question)
  }
  for (const question of ['我准备用回归分析，这个思路怎么样？', '我已经选了线性回归，帮我验证理由', '按我给出的方案，生成第二问的完整程序','标准差与极差有什么区别？','别推荐方案，解释为什么标准差要开平方','请解释“帮我把第一问做完。并给出答案”']) {
    assert.equal(needsDirections(question), false, question)
  }
})
