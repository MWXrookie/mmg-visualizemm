import { columnReferences, requestedTarget, needsDirections } from './moConversation.js'
import { commandClauses, isNegativeCommand, isExplanation, unquotedCommand } from './moIntent.js'
import { inspectTable } from './moData.js'
import { asksForStatistics, statisticMetrics } from './moStatistics.js'

// Only the student's current command can select tools. A quotation supplies data, never verbs.
export function tableTask(question, { draw = false, selected = false, previous = false } = {}) {
  const clauses = commandClauses(question)
  const parts = clauses.filter(p => !isNegativeCommand(p) && !isExplanation(p))
  const commands = parts.map(unquotedCommand)
  const actionText = commands.join('，')
  if (!draw && /(?:停止|取消|终止|停下)(?:本次|当前|这次|这个|刚才的)?(?:任务|操作|计算|绘图|执行)/.test(actionText))
    return { stopped:true, clarify:'已停止，本条指令没有执行。' }
  if (!draw && /(?:撤回|撤销|取消|还原).{0,20}(?:写入|图|证据卡)/.test(actionText))
    return { undoChart:true, target:requestedTarget(actionText), write:false }
  if (/最能|最有利|证明.{0,18}(更|最)|选.{0,8}(什么|哪种)图/.test(actionText) && /画|绘|作图|图表/.test(actionText)) {
    return { clarify: '先确定要比较的量和分组。可以按指定列画出全部观测，不能只挑支持结论的图。' }
  }
  const plotAction = /画出|画图|画一|画个|画.{0,20}(?:图|点)|(?:帮我|请|能不能|麻烦|可以|按|分组).{0,20}画|绘图|绘制|作图|制图|(?:生成|做|出).{0,6}图|(?:来|给我)(?:一|个|张).{0,6}图|可视化/
  const negatedPlot = clauses.some(p => isNegativeCommand(p) && plotAction.test(p))
  const plot = (!negatedPlot && draw) || commands.some(p => plotAction.test(p) && !/要不要|是否需要|适合画|应该画|能画什么|画什么|哪种图|选图|如果|假如|假设/.test(p))
  const destinations = commands.filter(p => /(?:放|保存|加入|写入|存到|添加|移到|加到|放入|贴到|插到|插入|记到|放到|挂到).{0,15}(?:问|题|思路树|卡片)|图.{0,7}(?:放|保存|加入|写入|存到|添加|移到|贴到)/.test(p)
    && !/方向|方案|思路(?!树)|解法/.test(p) && !/要不要|是否需要|能否放在哪|放哪/.test(p))
  const write = destinations.length > 0
  const targets = destinations.join('，').match(/第\s*[一二三四五六七八九十\d]+\s*(?:小?问|题)|(?:问题|小问)\s*[一二三四五六七八九十\d]+/g) || []
  if (targets.length > 1 || /第[一二三四五六七八九十\d]+[、和或]/.test(destinations.join(''))) {
    return { clarify:'一次只预览一个小问。请指定这张图要放在哪里。' }
  }
  const statParts = commands.filter(p => asksForStatistics(p) && !needsDirections(p) &&
    !/我(?:想比较|准备比较|打算比较|准备用|打算用|选择|选了|用了|想用)|我(?:想|准备用|打算用|选择|选了|用了|用).{0,18}(?:行吗|可以吗|依据|合理|合适|怎么样|验证|检查)|要不要|该不该|是否应该|选哪/.test(p))
  const stats = statParts.join('，')
  if (/(?:按|分组|每|各|表格|附件).{0,24}总数/.test(actionText) && !/总和|求和|合计|加总|加起来|行数|记录数|条数|计数/.test(actionText)) {
    return { clarify:'请确认是要计算每组数值的总和，还是数每组有效记录的条数。' }
  }
  const audit = /(?:检查|查查|核对|查看|看看|有多少|有无|有没有).{0,24}(?:缺失|空值|空白|无效|缺了)|缺失.{0,6}(?:行|值|情况)/.test(actionText)
  const fresh = plot || audit || (stats && (selected || /按|分组|表格|附件|这两列|以.{0,12}为组/.test(actionText) || !previous && /各|每|两队|计算|算一下|算一算|算算|求出|求一下|帮我算|统计|合计|加总|加起来/.test(actionText)))
  const metrics = statisticMetrics(stats)
  if (metrics.includes('总体') && metrics.includes('样本')) return { clarify:'请先指定一种口径，总体或样本。之后可以再算另一种。' }
  if (fresh && /去掉|剔除|截尾|填补|补零|填零|去重|只取|过滤|筛选/.test(actionText)) {
    return { clarify:'目前只支持按原表逐行核对，不能自动改值或筛选。请先准备好要用的表，或明确按原始数据计算。' }
  }
  const text = parts.filter((p, i) => !needsDirections(commands[i]) && !destinations.includes(commands[i])).join('，')
  return { fresh: !!fresh, plot, metrics, audit, write, text, target: requestedTarget(targets[0] || '') }
}

export function prepareTableTask(tables, columns, task) {
  const table = tables.find(t => t.key === columns.key) || (!columns.key && tables.length === 1 ? tables[0] : null)
  if (!table) throw new Error('请先指定数据表、分组列和数值列。')
  if (table.reason) throw new Error(table.reason)
  const explicit = columnReferences(table, task.text)
  const group = columns.group ?? explicit.group
  const value = columns.value ?? explicit.value
  if (explicit.ambiguous || explicit.unknownGroup || explicit.unknownValue || group == null || value == null) throw new Error('请先指定分组列和数值列，确保每种列只有一个明确的表头。')
  if ((explicit.group != null && group !== explicit.group) || (explicit.value != null && value !== explicit.value)) {
    throw new Error('指令与所选列不一致，请核对分组列和数值列。')
  }
  const result = inspectTable(table, group, value)
  return { ...result, notice:table.notice, count:table.rowCount }
}

export function auditSummary({ chart, count, rejected, notice }) {
  const rows = rejected.slice(0, 8).map(r => '第 ' + r.row + ' 行' + r.reason)
  return [chart.source + ' · ' + chart.group + ' / ' + chart.value, notice,
    '已核对 ' + count + ' 行，' + chart.points.length + ' 行有效，' + rejected.length + ' 行不可用。',
    rows.length && ('不含表头，' + rows.join('、') + (rejected.length > rows.length ? '等。' : '。')),
  ].filter(Boolean).join('\n')
}
