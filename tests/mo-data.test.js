import test from 'node:test'
import assert from 'node:assert/strict'
import { moTables, analyzeTable, calculateExpression } from '../web/src/lib/moData.js'

function csv(rows, extra = {}) {
  return { id: 'sales', status: 'done', type: 'table', name: '销量.csv', headers: ['门店', '销量'], totalRows: rows.length, rows, ...extra }
}

test('读取完整保留的 CSV 行，按学生指定的两列计算并生成点图数据', () => {
  const attachments = [csv([['甲', '1'], ['乙', '4'], ['甲', '3'], ['甲', '9'], ['乙', '1e1']])]
  const [table] = moTables(attachments)
  assert.equal(table.key, 'sales:0')
  assert.equal(table.rowCount, 5)
  assert.equal(table.notice, '')
  const result = analyzeTable(table, 0, 1)
  assert.equal(result.source, '销量.csv')
  assert.equal(result.group, '门店')
  assert.equal(result.value, '销量')
  assert.deepEqual(result.points, [{ x: '甲', y: 1 }, { x: '乙', y: 4 }, { x: '甲', y: 3 }, { x: '甲', y: 9 }, { x: '乙', y: 10 }])
  assert.match(result.summary, /「甲」3 条，均值 4.3333，最小值 1，最大值 9/)
  assert.match(result.summary, /「乙」2 条，均值 7，最小值 4，最大值 10/)
  assert.deepEqual(result, JSON.parse(JSON.stringify(result)))
})

test('按真实 XLSX 多工作表顺序列出附件，给每张预览表标注覆盖范围', () => {
  const sheets = [
    { name: '销量', headers: ['门店', '销量'], rows: [['甲', '1']] },
    { name: '价格', headers: ['商品', '单价'], rows: [['铅笔', '0.6']] },
  ]
  const attachments = [{ ...csv([], { id: 'book', name: '样表.xlsx' }), sheets, ...sheets[0], name: '样表.xlsx' }]
  const tables = moTables(attachments)
  assert.deepEqual(tables.map(({ key, label }) => [key, label]), [['book:0', '样表.xlsx · 销量'], ['book:1', '样表.xlsx · 价格']])
  const chart = analyzeTable(tables[1], 0, 1)
  assert.deepEqual(chart.points, [{ x: '铅笔', y: 0.6 }])
  assert.match(chart.summary, /预览数据，统计和图表仅覆盖这些行/)
  assert.match(analyzeTable(moTables([csv([['甲', '1']], { totalRows: 50 })])[0], 0, 1).summary, /预览数据/)
})

test('跳过数据缺失和非纯数值行，保留零和负数，不作隐式填补', () => {
  const [table] = moTables([csv([
    [' 甲 ', '0'], ['甲', '-2'], ['', '2'], ['乙'], ['乙', '6%'], ['乙', '4 元'], ['乙', '0x12'], ['乙', '1e400'], ['乙', '1e-400'],
  ])])
  const result = analyzeTable(table, 0, 1)
  assert.deepEqual(result.points, [{ x: '甲', y: 0 }, { x: '甲', y: -2 }])
  assert.match(result.summary, /有 7 行没有画上，因为缺分组、缺数值，或数值不能用。/)
  assert.doesNotMatch(analyzeTable(moTables([csv([['甲', '1'], ['乙', '2']])])[0], 0, 1).summary, /没有画上/)
  assert.throws(() => analyzeTable(moTables([csv([['甲', '未知']])])[0], 0, 1), /没有可绘制的数据.*1 行/)
})

test('未解析附件不出现，只有预览字段、空表和无效选列给出可读原因', () => {
  assert.deepEqual(moTables([null, { status: 'parsing', type: 'table' }, { status: 'done', type: 'text' }]), [])
  assert.throws(() => analyzeTable(undefined, 0, 1), /请选择工作区中已解析的表格/)
  const [previewOnly] = moTables([csv([], { rows: undefined, preview: [['甲', 8]] })])
  assert.throws(() => analyzeTable(previewOnly, 0, 1), /没有可计算的数据行/)
  const [ready] = moTables([csv([['甲', '4']])])
  for (const [group, value] of [[1, 1], [-1, 1], [0, '1'], [0, 4]]) {
    assert.throws(() => analyzeTable(ready, group, value), /不同的分组列和数值列/)
  }
  const [sparseHeaders] = moTables([csv([['甲', 6]], { headers: ['门店'] })])
  assert.equal(analyzeTable(sparseHeaders, 0, 1).value, '列2')
})

test('超过行数、列数或分组上限时拒绝整次分析', () => {
  const [manyRows, wide, manyGroups] = moTables([
    csv(Array.from({ length: 501 }, () => ['甲', '1'])),
    csv([Array(25).fill('2')]),
    csv(Array.from({ length: 17 }, (_, index) => [`组${index}`, '1'])),
  ])
  assert.throws(() => analyzeTable(manyRows, 0, 1), /超过 500 行/)
  assert.throws(() => analyzeTable(wide, 0, 1), /超过 24 列/)
  assert.throws(() => analyzeTable(manyGroups, 0, 1), /超过 16 个/)
})

test('极大的有限数值仍能给出有限均值', () => {
  const result = analyzeTable(moTables([csv([['甲', '1e308'], ['甲', '1e308']])])[0], 0, 1)
  assert.match(result.summary, /均值 1.0000e\+308/)
  assert.deepEqual(result.points.map(({ y }) => y), [1e308, 1e308])
})

test('本机计算器支持四则优先级、括号、一元符号和科学计数法', () => {
  assert.equal(calculateExpression('2*(3+4)'), 14)
  assert.equal(calculateExpression('8 / 4 / 2 + 3*2'), 7)
  assert.equal(calculateExpression('−1e2 ÷ 4 × −.5'), 12.5)
  assert.equal(calculateExpression('1 - (2 + -3)'), 2)
})

test('计算器拒绝空输入、非法语法和非有限运算', () => {
  for (const invalid of ['', '1 +', '2(3)', '3x', '2 ** 3', 'Math.PI', '1e400', '1e200 * 1e200', '1 2', '1 + '.repeat(100)]) {
    assert.throws(() => calculateExpression(invalid), /算式|数值/)
  }
  assert.throws(() => calculateExpression('2/(1-1)'), /除数不能为零/)
  assert.throws(() => calculateExpression('(2+1'), /缺少右括号/)
})
