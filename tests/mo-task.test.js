import test from 'node:test'
import assert from 'node:assert/strict'
import { tableTask, prepareTableTask, auditSummary } from '../web/src/lib/moTask.js'
import { experimentCommand } from '../web/src/lib/moExperiment.js'
import { moTables } from '../web/src/lib/moData.js'
import { serializeThreads } from '../web/src/lib/moConversation.js'

const tables = moTables([{id:'a',name:'等待.csv',type:'table',status:'done',headers:['队伍','等待时间（分钟）','服务时间'],
  rows:[['甲','4','3'],['甲','','4'],['乙','nan','5'],['乙','6','1']]}])

test('分组统计无需先画图，点图可按有效行追溯，核对缺失只列行号',()=>{
  const task = tableTask('按队计算等待时间的样本标准差和中位数')
  assert.ok(task.fresh && !task.plot && !task.write)
  assert.equal(task.metrics,'样本标准差、中位数')
  const result = prepareTableTask(tables,{},task)
  assert.deepEqual(result.rowNumbers,[1,4])
  assert.match(auditSummary(result),/第 2 行缺数值、第 3 行非有效数字/)
  assert.doesNotMatch(auditSummary(result),/nan/)
  assert.throws(()=>prepareTableTask(tables,{group:0,value:2},task),/不一致/)
  assert.throws(()=>prepareTableTask(tables,{},tableTask('按队画出等待时间和服务时间')),/请先指定/)
})

test('暂停方向并不取消表格目标，不接受偏向性选图或改变取数条件',()=>{
  const task = tableTask('按队画出等待时间，再给我几个方向，把图放到第二问')
  assert.ok(task.plot && task.write)
  assert.equal(task.target,'source-question:2')
  assert.equal(tableTask('给第一问几个方向，把图放进第二问').target,'source-question:2')
  assert.ok(tableTask('把图加到第一问和第二问').clarify)
  assert.ok(!tableTask('不要画图，不要写入第二问').write)
  assert.ok(tableTask('帮我画最能证明甲队更稳定的图').clarify)
  assert.ok(tableTask('去掉极端值再按队画出等待时间').clarify)
  assert.ok(tableTask('按队计算等待时间的总体和样本标准差').clarify)
  const history = serializeThreads([{messages:[{role:'assistant',text:'操作',metrics:'极差',preview:{chart:'本轮数据'},target:'第二问'}]}])
  assert.match(history,/极差/)
  assert.doesNotMatch(history,/本轮数据|第二问/)
})

test('实验只接受完整指令，代跑要有当前实验，不能把解释或引文当作命令',()=>{
  const cmd = experimentCommand('打开线性回归实验，把第5点移到91分，再拟合最优直线')
  assert.ok(cmd.out && cmd.fit)
  assert.equal(experimentCommand('拟合最优直线','linear-regression').action,'fit')
  assert.equal(experimentCommand('带我学遗传算法').action,'offer')
  assert.equal(experimentCommand('帮我跑这两组','genetic-algorithm').action,'compare')
  for (const text of ['帮我跑这两组','解释“带我学遗传算法”','把第5点移到91分','线性回归第5点改为92分','带我学遗传算法，再写入第二问']) {
    assert.equal(experimentCommand(text),null)
  }
})
