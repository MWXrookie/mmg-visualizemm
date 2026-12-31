/** Pyodide 浏览器内 Python 执行封装
 * - CDN 不可用时，生产构建回退到同版本的本地核心。附加包仍可能需要网络。
 * - 捕获 stdout/stderr；约定：代码末尾 plt.savefig('/plot.png') 可自动回传图片
 */
import { PYTHON_PACKAGES } from './pythonEnvironment.js'
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js'

let pyPromise = null
let chineseFont = null
async function configureChinesePlotFont(py) {
  if (!chineseFont) chineseFont = fetch('/fonts/NotoSansSC.ttf').then(async response => {
    if (!response.ok) throw new Error('本地中文绘图字体加载失败，请检查 fonts/NotoSansSC.ttf')
    return new Uint8Array(await response.arrayBuffer())
  }).catch(error => { chineseFont = null; throw error })
  py.FS.writeFile('/NotoSansSC.ttf', await chineseFont)
  py.runPython(`
import matplotlib as _mmg_mpl
from matplotlib import font_manager as _mmg_fm
_mmg_fm.fontManager.addfont('/NotoSansSC.ttf')
_mmg_mpl.rcParams['font.family'] = [_mmg_fm.FontProperties(fname='/NotoSansSC.ttf').get_name(), 'DejaVu Sans']
_mmg_mpl.rcParams['axes.unicode_minus'] = False
`)
}

/* ---------- 加载状态通知（供 UI 提示"正在下载 Python 环境"） ---------- */
let pyState = 'idle' // idle | loading-script | loading-pyodide | ready | error
const stateListeners = new Set()
function setState(s) {
  pyState = s
  stateListeners.forEach((fn) => fn(s))
}
/** 订阅 Pyodide 加载状态；返回取消订阅函数。立即回调当前状态 */
export function onPyodideState(fn) {
  stateListeners.add(fn)
  fn(pyState)
  return () => stateListeners.delete(fn)
}
export function isPyodideReady() {
  return pyState === 'ready'
}

const PYODIDE_SCRIPT_TIMEOUT_MS = 20_000

function loadScript(src, timeoutMs = PYODIDE_SCRIPT_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (typeof window.loadPyodide === 'function') return resolve()
    const s = document.createElement('script')
    s.src = src
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      s.remove()
      reject(new Error('Pyodide 加载超时：请检查网络或稍后重试'))
    }, timeoutMs)
    const done = (fn, arg) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(arg)
    }
    const fail = () => {
      s.remove()
      done(reject, new Error('Pyodide 加载失败：请检查网络和本机 Python 资源，恢复后可再次运行'))
    }
    s.onload = () => (typeof window.loadPyodide === 'function' ? done(resolve) : fail())
    s.onerror = fail
    document.head.appendChild(s)
  })
}

export function getPyodide() {
  if (!pyPromise) {
    setState('loading-script')
    pyPromise = (async () => {
      try {
        let py
        try {
          await loadScript(PYODIDE_URL)
          setState('loading-pyodide')
          py = await window.loadPyodide()
        } catch (error) {
          if (!import.meta.env?.PROD) throw error
          const indexURL = new URL('./python-core/', document.baseURI).href
          await loadScript(indexURL + 'pyodide.js')
          setState('loading-pyodide')
          py = await window.loadPyodide({ indexURL })
        }
        setState('ready')
        return py
      } catch (e) {
        pyPromise = null
        setState('error')
        throw e
      }
    })()
  }
  return pyPromise
}

function bytesToBase64(bytes) {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

/** 常用包预加载（Pyodide 需显式 loadPackage 才能 import；scikit-learn 的导入名是 sklearn） */
const IMPORT_PACKAGES = PYTHON_PACKAGES

async function ensurePackages(py, code, onFailure = () => {}, isCurrent = () => true) {
  const imports = [...code.matchAll(/^\s*(?:import|from)\s+([a-zA-Z_]\w*)/gm)].map((m) => m[1])
  const need = new Set([...new Set(imports)].map((m) => IMPORT_PACKAGES[m]).filter(Boolean))
  // pandas 的秩相关计算会在函数内部导入 scipy；用户代码不一定显式 import scipy。
  if (imports.includes('pandas') && /\bmethod\s*=\s*(['"])(?:spearman|kendall)\1/.test(code)) need.add('scipy')
  const loaded = new Set()
  for (const m of need) {
    if (!isCurrent()) return loaded
    try {
      await py.loadPackage(m)
      loaded.add(m)
    } catch (e) {
      console.warn(`[pyodide] 加载包 ${m} 失败：${e.message}`)
      onFailure(`[依赖加载失败] ${m}：${e.message}`)
    }
  }
  return loaded
}

function cleanPythonOutput(s) {
  return String(s || '')
    .replace(/<string>:\d+:\s*DeprecationWarning:\s*Pyarrow will become[\s\S]*?github\.com\/pandas-dev\/pandas\/issues\/54466\s*/g, '')
    .replace(/<string>:\d+:\s*UserWarning:\s*Glyph \d+[\s\S]*?missing from current font\.\s*/g, '')
    .replace(/^No artists with labels found to put in legend\.[^\n]*\n?/gm, '')
}

function extractPythonRuntimeError(output) {
  const text = String(output || '')
  if (!text.includes('=== 运行错误 ===')) return null
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  return [...lines].reverse().find((line) => /^\w*(?:Error|Exception):/.test(line)) || 'Python 代码运行失败'
}

/**
 * 运行 Python 代码
 * isCurrent 用于加载期间作废已离开的任务；同步 Python 执行开始后不能中断。
 * @returns {Promise<{output:string, img:string|null, error:string|null}|null>}
 */
export async function runPython(code, { isCurrent = () => true } = {}) {
  const py = await getPyodide()
  if (!isCurrent()) return null
  const out = []
  const pushBatch = (s) => out.push(String(s).endsWith('\n') ? String(s) : `${s}\n`)
  py.setStdout({ batched: pushBatch })
  py.setStderr({ batched: pushBatch })
  const packages = await ensurePackages(py, code, pushBatch, isCurrent)
  if (!isCurrent()) return null
  if (packages.has('matplotlib')) {
    try {
      await configureChinesePlotFont(py)
    } catch (fontErr) {
      console.warn('[pyodide] 中文字体加载失败，回退默认字体：', fontErr)
      pushBatch('[提示] 中文字体暂不可用，图表将使用默认字体渲染')
    }
  }
  if (!isCurrent()) return null
  try { py.FS.unlink('/plot.png') } catch { /* no previous plot */ }

  const wrapped = `
import sys, traceback, warnings
warnings.filterwarnings("ignore", message=r"Pyarrow will become.*", category=DeprecationWarning)
warnings.filterwarnings("ignore", message=r"Glyph .* missing from current font.*", category=UserWarning)
try:
    exec(${JSON.stringify(code)})
    print("\\n[运行完成]")
except Exception as e:
    print("\\n=== 运行错误 ===")
    print(traceback.format_exc())
`
  let error = null
  try {
    py.runPython(wrapped)
  } catch (e) {
    error = String(e.message || e)
  }
  const output = cleanPythonOutput(out.join(''))
  error = error || extractPythonRuntimeError(output)

  // 尝试回传 /plot.png（代码中 plt.savefig('/plot.png') 后）
  let img = null
  try {
    // 注意：必须用 str() 返回字符串而非 print()（print 返回 None，String(None)='None' 恒不等于 'True'，图永远拿不到）
    const exists = String(py.runPython('import os; str(os.path.exists("/plot.png"))')).trim()
    if (exists === 'True') {
      const bytes = py.FS.readFile('/plot.png', { encoding: 'binary' })
      img = 'data:image/png;base64,' + bytesToBase64(bytes)
    }
  } catch { /* no plot */ }

  return { output, img, error }
}
