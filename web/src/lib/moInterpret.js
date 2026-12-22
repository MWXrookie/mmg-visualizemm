import { labPlan, labTools } from './moLabTools.js'
import { needsDirections } from './moIntent.js'

// The optional interpreter sees a single instruction and a fixed list of parameters.
// It has no workbench, attachment, JS or independent write capability.
export function interpretationTarget(text,currentCard) {
  if (!text || text.length > 240 || needsDirections(text) ||
      /[“”「」"'‘’~\x60]|[不别勿无]|解释|讲解|怎么|为什么|假如|如果|会怎样|保存|写入|删除|批准|代码|运行程序|画图|表格|附件|思路树|解题|方法|方向|答案|结论|方案|选择|撤销|教我|带我学|要是/.test(text)) return null
  if (!/改|调|设|挪|移|换|拉|变成|拟合|跑|推到|对齐|进化|代入|试试|固定|放大|缩小|加到|降到|提高|减少|翻倍|增加|换成|设置/.test(text)) return null
  const targets = Object.keys(labTools).filter(id=>labTools[id].topic.test(text))
  if (targets.length > 1 || (targets.length && currentCard && targets[0] !== currentCard)) return null
  return targets[0] || (Object.hasOwn(labTools,currentCard) ? currentCard : null)
}

export function interpreterPrompt(card,question) {
  const {title,fields} = labTools[card]
  return [
    {role:'system',content:'只将明确的单次实验参数设置转成 JSON 对象。仅允许下列键。字段说明依次为名称、最小值、最大值、步长和单位，或名称和可选值列表。百分号单位 30% 记为 30，显著性水平 1% 记为 0.01。仅返回用户明确要求的字段。不得选方法、判断或执行，无关、冲突、否定、不确定或缺少当前值返回 {}。不要输出代码、说明或标记。实验为'+title+'。'+JSON.stringify(fields)},
    {role:'user',content:question},
  ]
}

export function interpretedPlan(card,response) {
  if (typeof response !== 'string' || response.length > 600) return null
  try {
    const patch = JSON.parse(response.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''))
    return labPlan(card,patch)
  } catch { return null }
}
