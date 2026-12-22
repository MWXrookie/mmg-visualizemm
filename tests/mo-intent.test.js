import test from 'node:test'
import assert from 'node:assert/strict'
import { needsDirections } from '../web/src/lib/moIntent.js'

test('asks for approval before displaying candidate directions or replacing a modeling decision', () => {
  for (const request of [
    '这道题怎么做？',
    '给我几个方向',
    '就这张图给我两个判断稳定性的解题方向，100字以内。',
    '有没有三种不同的建模路线？',
    '给我几个判断哪队更稳定的方向',
    '帮我选模型',
    '你替我选标准差还是极差。',
    '请替我决定指标和权重',
    '我该采用哪种方法来处理这道题',
    '这题能用哪些模型',
    '这道题完全没有思路，能给我几个方向吗？',
    '哪队更稳定，直接告诉我结论',
    '按队画散点图，给我几个方向',
  ]) assert.equal(needsDirections(request), true, request)
})

test('delegating an entire solution to code also requires approval', () => {
  for (const request of [
    '帮我做第一问',
    '直接解答这道题',
    '给出本题的答案',
    '帮我写整题的 Python 程序',
    '生成第２问的完整代码',
    '请先按队画图，再替我选模型并写入代码',
    '按已有线性回归写 Python 程序，再替我决定指标',
  ]) assert.equal(needsDirections(request), true, request)
})

test('concepts, calculations, plotting and checks of existing work can proceed', () => {
  for (const request of [
    '查一下残差',
    '标准差为什么要开平方？',
    '方差怎么算',
    '这张图里平均时间是多少',
    '我想比较标准差，依据够吗？',
    '这次计算错在哪里？',
    '可以帮我检查这个方案吗？',
    '帮我找个反例，怎么验证？',
    '帮我算 `(4+5+6)/3`',
    '帮我画出两队的等待时间',
    '请按队画等待时间的散点图',
    '按已选的线性回归拟合数据，生成 Python 代码并画出预测值',
    '用线性回归生成第二问的完整代码',
    '按照我给出的方案，生成第二问的完整程序',
    '用我选的算法实现第二问，并输出残差与 R²',
    '按照我的方案生成代码，输出各组标准差',
    '保留现有模型，输出每组样本的平均误差。',
    '不要给我解法，只解释残差',
  ]) assert.equal(needsDirections(request), false, request)
})
