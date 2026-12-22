import test from 'node:test'
import assert from 'node:assert/strict'
import { labTools, labPlan, applyLabPlan, labReading, relativePatch } from '../web/src/lib/moLabTools.js'
import { understandExperiment, experimentCommand as cmd } from '../web/src/lib/moExperiment.js'
import { interpretationTarget, interpretedPlan, interpreterPrompt } from '../web/src/lib/moInterpret.js'
import { tableTask } from '../web/src/lib/moTask.js'
import { moDestination } from '../web/src/lib/moConversation.js'

const ga='genetic-algorithm', residual='residual-basics', lr='linear-regression'

test('所有可点的实验示例都能从目录执行，当前卡内可省略对象',()=>{
  const labs=Object.entries(labTools)
  assert.equal(labs.length,8)
  assert.equal(labs.filter(([,lab])=>lab.teach).length,5)
  for (const [id,lab] of labs) {
    const full = cmd('小墨，麻烦你打开'+lab.title+'实验，'+lab.example+'好吗？')
    assert.equal(full?.card,id)
    assert.deepEqual(full,cmd(lab.example,id))
    assert.equal(cmd('带我学习'+lab.title)?.action,lab.teach ? 'offer':undefined)
  }
  assert.equal(moDestination('小墨，麻烦你帮我切到编程工作台好吗？').view,'coding')
})

test('指定值、相对量、继续进化和重算均有不同语义',()=>{
  assert.deepEqual(cmd('再换成六十四分',residual).patch,{actual:64})
  assert.deepEqual(cmd('再调高到八十分',residual).patch,{actual:80})
  assert.deepEqual(cmd('把方差两端各偏离5分钟，再看看结果').patch,{d:5})
  assert.deepEqual(cmd('换成水平直线','correlation').patch,{shape:'水平直线'})
  assert.deepEqual(cmd('把y固定为3','correlation').patch,{shape:'水平直线'})
  assert.equal(cmd('把y固定为4','correlation'),null)
  assert.deepEqual(cmd('样本均值九十九点五克，显著性水平百分之一','significance').patch,{mean:99.5,alpha:0.01})
  assert.deepEqual(cmd('把第五个点改到九十一分，先别拟合',lr).patch,{point:91})
  const genetics=cmd('种子用九，变异率百分之三十，跑到第十代',ga).patch
  assert.deepEqual(genetics,{seed:9,rate:30,gen:10})
  assert.deepEqual(cmd('再跑五代',ga).patch,{advance:5})
  assert.equal(applyLabPlan(ga,genetics,{advance:5}).gen,15)
  assert.equal(applyLabPlan(ga,genetics,{seed:6}).gen,0)
  assert.equal(applyLabPlan(ga,genetics,{seed:6,gen:12}).gen,12)
  assert.equal(applyLabPlan(ga,genetics,{advance:91}),null)
  const diff=cmd('再减两个百分点',ga)
  assert.deepEqual(relativePatch(ga,genetics,diff.key,diff.delta),{rate:28})
  assert.equal(relativePatch(ga,genetics,'rate',21),null)
  assert.equal(relativePatch(residual,{actual:64},'actual',0.5),null)
  assert.equal(cmd('对比一下前后有什么变化',ga).action,'read')
})

test('整体核对范围、单位、重复或互斥参数，不部分执行',()=>{
  for(const text of ['种子9，变异率51%','种子9，变异率30分','代数10，代数20','变异率20%，然后删除草稿','种子7，再跑两代']) assert.equal(cmd(text,ga),null)
  assert.match(understandExperiment('实际成绩调到99分',residual).clarify,/50 至 90/)
  assert.equal(labPlan(lr,{fit:true,a:4}),null)
  assert.equal(labPlan('linear-programming',{z:2,optimum:true}),null)
  assert.equal(labPlan('constructor',{point:91}),null)
  assert.equal(labPlan(ga,{rate:NaN}),null)
  assert.match(labReading('variance',{d:5}),/10.40.*3.22/)
  assert.match(labReading(lr,applyLabPlan(lr,{a:4,b:35,point:76},{point:91,fit:true})),/8.9.*40.3/)
})

test('否定、解释、撤回、引用与请求解法都不能变成实验写入',()=>{
  for (const text of ['“种子用9，变异率30%”是什么意思','引用“把第5点改成91分，再拟合”这句话，解释一下','先别改，只解释一下','帮我选一个模型并完整解答第二问','如果把变异率改成30%会怎样','不要调整变异率，跑十代']) {
    assert.equal(cmd(text,ga),null)
    assert.equal(interpretationTarget(text,ga),null)
  }
  assert.match(understandExperiment('相关性换成U形关系，解释相关是不是因果').clarify,/还没有/)
  assert.equal(tableTask('先检查等待时间有没有缺失，别填零，停止任务').stopped,true)
  assert.deepEqual(tableTask('撤回刚才写入第二问的图'),{undoChart:true,target:'source-question:2',write:false})
})

test('可选模型只处理单个已知实验的参数，超界和夹带其他操作都拒绝',()=>{
  const text='把分数往下挪一点，落在68分那里'
  assert.equal(interpretationTarget(text,residual),residual)
  assert.equal(interpretationTarget('调一下残差再改遗传算法',ga),null)
  assert.equal(interpreterPrompt(residual,text).length,2)
  assert.deepEqual(interpretedPlan(residual,'{"actual":68}').patch,{actual:68})
  for(const raw of ['{"actual":68,"write":true}','{"actual":35}','{"actual":"70"}','[]','{"__proto__":0}','执行完成','{"actual":68}然后写入']) assert.equal(interpretedPlan(residual,raw),null)
})
