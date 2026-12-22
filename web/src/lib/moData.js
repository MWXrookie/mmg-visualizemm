const MAX_ROWS = 500
const MAX_COLUMNS = 24
const MAX_GROUPS = 16
const DECIMAL = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i
const NUMBER_FORMAT = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 5, useGrouping: false })

function cellText(value) {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
}

export function moTables(attachments) {
  if (!Array.isArray(attachments)) return []

  return attachments.flatMap((attachment, attachmentIndex) => {
    if (attachment?.status !== 'done' || attachment.type !== 'table') return []
    const name = cellText(attachment.name) || `附件 ${attachmentIndex + 1}`
    const hasSheets = Array.isArray(attachment.sheets) && attachment.sheets.length > 0
    const sheets = hasSheets ? attachment.sheets : [attachment]

    return sheets.map((sheet, sheetIndex) => {
      const rows = Array.isArray(sheet?.rows) ? sheet.rows : []
      const rawHeaders = Array.isArray(sheet?.headers) ? sheet.headers : []
      const columns = rows.length <= MAX_ROWS
        ? rows.reduce((count, row) => Math.max(count, Array.isArray(row) ? row.length : 0), rawHeaders.length)
        : rawHeaders.length
      const headers = Array.from({ length: Math.min(columns, MAX_COLUMNS) }, (_, index) =>
        cellText(rawHeaders[index]) || `列${index + 1}`)
      const rowCount = rows.length
      const label = hasSheets ? `${name} · ${cellText(sheet?.name) || `工作表 ${sheetIndex + 1}`}` : name
      const isPreview = hasSheets || /\.xlsx$/i.test(name) || sheet?.preview === true || attachment.preview === true
        || sheet?.truncated === true || attachment.truncated === true
        || (hasSheets ? sheet?.totalRows : attachment.totalRows) > rowCount
      const notice = isPreview ? '附件只有已保留的预览数据，统计和图表仅覆盖这些行。' : ''
      let reason = ''
      if (rowCount === 0) reason = '附件中没有可计算的数据行，请重新上传表格。'
      else if (rowCount > MAX_ROWS) reason = `表格超过 ${MAX_ROWS} 行，请拆分后再计算。`
      else if (columns > MAX_COLUMNS) reason = `表格超过 ${MAX_COLUMNS} 列，请保留所需列后再上传。`
      else if (columns < 2) reason = '至少需要两列，分别用于分组和数值。'

      return { key: `${attachment.id ?? `attachment-${attachmentIndex}`}:${sheetIndex}`, label, headers, rowCount, rows, reason, notice }
    })
  })
}

function formatNumber(value) {
  const magnitude = Math.abs(value)
  return magnitude > 0 && (magnitude < 0.001 || magnitude >= 1e7)
    ? value.toExponential(4)
    : NUMBER_FORMAT.format(value)
}

function readNumber(text) {
  const unsigned = text.replace(/^[+-]/, '')
  if (unsigned.match(DECIMAL)?.[0] !== unsigned) return NaN
  const value = Number(text)
  const underflow = value === 0 && /[1-9]/.test(unsigned.split(/e/i)[0])
  return underflow ? NaN : value === 0 ? 0 : value
}

function summarizeGroup(group, values) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const scale = Math.max(Math.abs(min), Math.abs(max))
  const mean = scale === 0 ? 0 : values.reduce((sum, value) => sum + value / scale, 0) / values.length * scale
  return `「${group}」${values.length} 条，均值 ${formatNumber(mean)}，最小值 ${formatNumber(min)}，最大值 ${formatNumber(max)}。`
}

export function analyzeTable(table, groupIndex, valueIndex) {
  return inspectTable(table, groupIndex, valueIndex).chart
}

// Row positions refer to the retained data (headers excluded). Don't copy them to a saved chart.
export function inspectTable(table, groupIndex, valueIndex) {
  if (!table) throw new Error('请选择工作区中已解析的表格。')
  if (table.reason) throw new Error(table.reason)
  const validColumn = (index) => Number.isInteger(index) && index >= 0 && index < table.headers.length
  if (!validColumn(groupIndex) || !validColumn(valueIndex) || groupIndex === valueIndex) {
    throw new Error('请选择不同的分组列和数值列。')
  }

  const points = []
  const rowNumbers = [], rejected = []
  const groups = new Map()
  let missing = 0
  let invalid = 0
  for (const [index, row] of table.rows.entries()) {
    const group = cellText(row?.[groupIndex])
    const rawValue = cellText(row?.[valueIndex])
    if (!group || !rawValue) {
      rejected.push({ row: index + 1, reason: !group ? '缺分组' : '缺数值' })
      missing++
      continue
    }
    const value = readNumber(rawValue)
    if (!Number.isFinite(value)) {
      rejected.push({ row: index + 1, reason: '非有效数字' })
      invalid++
      continue
    }
    if (!groups.has(group)) {
      if (groups.size === MAX_GROUPS) throw new Error(`有效分组超过 ${MAX_GROUPS} 个，请缩小表格范围或另选分组列。`)
      groups.set(group, [])
    }
    groups.get(group).push(value)
    rowNumbers.push(index + 1)
    points.push({ x: group, y: value })
  }

  const skipped = missing + invalid
  const exclusions = skipped ? `有 ${skipped} 行没有画上，因为缺分组、缺数值，或数值不能用。` : ''
  if (points.length === 0) throw new Error(`所选列没有可绘制的数据。${exclusions}`)

  const summary = [
    table.notice,
    `在已保留的 ${table.rowCount} 行中，使用 ${points.length} 行，分为 ${groups.size} 组。`,
    exclusions,
    ...Array.from(groups, ([group, values]) => summarizeGroup(group, values)),
  ].filter(Boolean).join('\n')

  const chart = {
    source: table.label, group: table.headers[groupIndex], value: table.headers[valueIndex],
    points, summary, tableKey: table.key, groupIndex, valueIndex,
  }
  return { chart, rejected, rowNumbers }
}

export function calculateExpression(text) {
  const input = typeof text === 'string' ? text.trim().replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-') : ''
  if (!input || input.length > 256) throw new Error('请输入 256 字符以内的四则算式。')
  let index = 0

  function peek() {
    while (/\s/.test(input[index] ?? '')) index++
    return input[index]
  }

  function finite(value) {
    if (!Number.isFinite(value)) throw new Error('数值超出可计算范围。')
    return value === 0 ? 0 : value
  }

  function term() {
    const token = peek()
    if (token === '+' || token === '-') {
      index++
      const value = term()
      return token === '-' ? -value : value
    }
    if (token === '(') {
      index++
      const value = expression()
      if (peek() !== ')') throw new Error('算式缺少右括号。')
      index++
      return value
    }

    const number = input.slice(index).match(DECIMAL)?.[0]
    if (!number) throw new Error('算式需要数字或括号。')
    index += number.length
    return finite(readNumber(number))
  }

  function product() {
    let value = term()
    for (let operator = peek(); operator === '*' || operator === '/'; operator = peek()) {
      index++
      const divisorOrFactor = term()
      if (operator === '/' && divisorOrFactor === 0) throw new Error('除数不能为零。')
      value = finite(operator === '*' ? value * divisorOrFactor : value / divisorOrFactor)
    }
    return value
  }

  function expression() {
    let value = product()
    for (let operator = peek(); operator === '+' || operator === '-'; operator = peek()) {
      index++
      const operand = product()
      value = finite(operator === '+' ? value + operand : value - operand)
    }
    return value
  }

  const value = expression()
  if (peek() !== undefined) throw new Error('请输入只包含数字、括号和四则运算符的算式。')
  return finite(value)
}
