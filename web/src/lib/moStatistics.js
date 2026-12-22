const metricNames = /总体|样本量|样本|标准差|方差|均值|平均(?:值|数)?|中位数|极差|最大值?|最小值?|总和|求和|合计|总计|加总|加起来|总量|计数|数量|(?:有)?多少(?:条|个|行|点)|几条|几个点|记录数|观测数|条数|行数|统计|范围/g

export function statisticMetrics(text) {
  const names = [...new Set((text.match(metricNames) || []).map(name => {
    if (/^平均/.test(name)) return '均值'
    if (/总和|求和|合计|总计|加总|加起来|总量/.test(name)) return '总和'
    if (/计数|数量|多少|几条|几个点|记录数|观测数|样本量|条数|行数/.test(name)) return '计数'
    return name === '最大' ? '最大值' : name === '最小' ? '最小值' : name
  }))]
  return names.filter(name => name !== '统计' || !names.some(other => !/^(?:统计|总体|样本)$/.test(other)))
    .join('、').replace(/(总体|样本)、/g, '$1')
}

export function asksForStatistics(text) {
  return !!statisticMetrics(text).replace(/总体|样本/g, '') &&
    !/为什么|为何|原理|定义|意思|是什么|解释|区别|怎么理解|适合|查一下|开平方|怎么选|怎么看|如何理解|怎么算|怎么计算|如何计算|怎样计算|怎么求|如何求/.test(text)
}

export function chartStatistics(chart, text) {
  const sample = /样本/.test(text)
  const spread = /标准差|方差/.test(text)
  const digits = n => Number.isFinite(n) ? Number(n.toPrecision(6)).toString() : '超出计算范围'
  const byGroup = new Map()
  for (const {x, y} of chart.points) {
    if (!byGroup.has(x)) byGroup.set(x, [])
    byGroup.get(x).push(y)
  }
  const header = chart.source + ' · ' + chart.value
  const metrics = statisticMetrics(text)
  const result = [header, chart.summary?.split('\n').filter(line => !line.startsWith('「')).join('\n'),
    '只用本次的 ' + chart.points.length + ' 条有效观测，按「' + chart.group + '」分组。'].filter(Boolean)
  if (/计数/.test(metrics)) result.push('计数口径为分组和数值均有效的观测条数，不含缺分组、缺数值或非有效数字的行。')
  if (spread) result.push(sample ? '样本口径，平方偏差和除以 n − 1。' : '按这批记录的总体口径计算，平方偏差和除以 n。若要估计样本波动，可以再问“样本标准差呢？”')
  for (const [label, values] of byGroup) {
    values.sort((a,b) => a-b)
    const n = values.length, mid = Math.floor(n/2)
    const scale = Math.max(Math.abs(values[0]), Math.abs(values.at(-1))) || 1
    const mean = values.reduce((s,v) => s + v/scale, 0) / n
    const items = [n + ' 条', '均值 ' + digits(mean*scale)]
    if (/总和/.test(metrics)) items.push('总和 ' + digits(values.reduce((s,v) => s + v/scale, 0)*scale))
    if (/最大值|统计|范围/.test(metrics)) items.push('最大值 ' + digits(values.at(-1)))
    if (/最小值|统计|范围/.test(metrics)) items.push('最小值 ' + digits(values[0]))
    if (/中位数/.test(text)) items.push('中位数 ' + digits(n%2 ? values[mid] : values[mid-1]/2 + values[mid]/2))
    if (/极差/.test(text)) items.push('极差 ' + digits(values.at(-1)-values[0]))
    if (spread) {
      if (sample && n < 2) items.push('不足两条，无法计算样本方差和标准差')
      else {
        const sd = Math.sqrt(values.reduce((s,v) => s + (v/scale - mean)**2, 0)/(sample ? n-1 : n)) * scale
        if (/方差/.test(text)) items.push('方差 ' + digits(sd*sd) + '（原单位的平方）')
        if (/标准差/.test(text)) items.push('标准差 ' + digits(sd))
      }
    }
    result.push('「' + label + '」' + items.join('，') + '。')
  }
  return result.join('\n')
}
