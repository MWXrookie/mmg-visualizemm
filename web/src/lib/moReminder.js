export const REMINDER_INTERVAL = 3 * 60 * 1000

export function regressionReminder(previous, current) {
  if (!previous || previous.out === current.out || !Number.isFinite(previous.slope)
      || !Number.isFinite(current.slope) || previous.slope === current.slope) return null
  return { kind: 'regression-change', from: previous.slope, to: current.slope, moved: current.out }
}

export function runtimeErrorKey(error) {
  const lines = String(error || '').split('\n').map(line => line.trim())
  return lines.reverse().find(line => /^\w*(?:Error|Exception)(?::|$)/.test(line)) || ''
}

export function observeRun(previous, error) {
  const key = runtimeErrorKey(error)
  if (!key) return { key: '', count: 0 }
  return { key, count: previous?.key === key ? previous.count + 1 : 1 }
}

export function canOfferReminder({ mode, muted, offered, blocked, now, lastOffered }) {
  return mode === 'smart' && !muted && !offered && !blocked
    && (lastOffered === null || now - lastOffered >= REMINDER_INTERVAL)
}

export function explainRuntimeError(key) {
  if (/^(NameError|UnboundLocalError):/.test(key)) return '先核对报错中的名称是否拼写一致、是否已经定义，并确认它所在的作用域。'
  if (/^(ImportError|ModuleNotFoundError):/.test(key)) return '先确认模块名和导入语句，再检查 Python 环境是否支持该模块。'
  if (/^(SyntaxError|IndentationError|TabError):/.test(key)) return '在运行日志中定位报错行，检查括号、冒号、关键字和缩进，再运行一次。'
  if (/^(TypeError|ValueError):/.test(key)) return '检查报错行使用的值和数据类型，也核对函数是否接受当前参数。'
  if (/^(IndexError|KeyError):/.test(key)) return '检查索引、键名和对应数据是否存在，尤其是数据长度和表格列名。'
  if (/^ZeroDivisionError:/.test(key)) return '找到除法表达式，检查分母为什么为零以及这个值能否满足模型条件。'
  return '在运行日志中找到最后一条报错及对应的代码行，检查这一行依赖的数据和变量，然后单独验证。'
}
