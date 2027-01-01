/**
 * Distill.pub / BetterExplained 风格的「公式 ↔ 符号表」双向交互高亮引擎。
 *
 * 原理：
 * 1. 从每张知识卡的 `symbols[]` 提取规范化 LaTeX 符号 token；
 * 2. 在不破坏 `\text{...}`、`\begin{...}`、命令名与括号结构的前提下，
 *    将公式中匹配到的符号包裹为 `\htmlClass{u-f-sym u-f-sym-<i>}{...}`；
 * 3. 使用 KaTeX 最小信任白名单 `trust: (ctx) => ctx.command === '\\htmlClass'` 渲染，
 *    若极端公式产生任何解析错误则自动降级回原始 `tex`，保证 75 张卡零破坏。
 */
import katex from 'katex'

const GREEK_TO_LATEX = {
  'α': '\\alpha',
  'β': '\\beta',
  'γ': '\\gamma',
  'δ': '\\delta',
  'ε': '\\varepsilon',
  'ζ': '\\zeta',
  'η': '\\eta',
  'θ': '\\theta',
  'λ': '\\lambda',
  'μ': '\\mu',
  'ν': '\\nu',
  'ξ': '\\xi',
  'π': '\\pi',
  'ρ': '\\rho',
  'σ': '\\sigma',
  'τ': '\\tau',
  'φ': '\\phi',
  'χ': '\\chi',
  'ψ': '\\psi',
  'ω': '\\omega',
  'Γ': '\\Gamma',
  'Δ': '\\Delta',
  'Θ': '\\Theta',
  'Λ': '\\Lambda',
  'Σ': '\\Sigma',
  'Φ': '\\Phi',
  'Ψ': '\\Psi',
  'Ω': '\\Omega',
}

const UNICODE_SUB_REV = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k', 'ₘ': 'm', 'ₙ': 'n',
  'ₛ': 's', 'ₜ': 't', 'ₓ': 'x',
}

const UNICODE_SUP_REV = {
  '²': '^2', '³': '^3', '⊤': '^\\top', '∗': '^*',
}

const SKIP_TOKENS = new Set([
  '=', '+', '-', '*', '/', '<', '>', '≤', '≥', '≈', '∈', '·', '(', ')', '[', ']', '{', '}',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'if', 'or', 'and', 'to', 'in', 'of', 'the', 'max', 'min', 'log', 'ln', 'exp', 'sin', 'cos', 'sum',
])

function normalizeUnicodeToLatex(raw) {
  let out = String(raw || '').trim()
  if (!out) return ''
  // 将 Unicode 上下标还原为 LaTeX 写法
  out = out.replace(/([A-Za-zα-ωΑ-Ω])([₀-₉ᵢⱼₖₘₙₛₜₓ]+)/g, (_, base, subs) => {
    const mapped = [...subs].map((ch) => UNICODE_SUB_REV[ch] || ch).join('')
    return mapped.length === 1 ? `${base}_${mapped}` : `${base}_{${mapped}}`
  })
  for (const [u, l] of Object.entries(UNICODE_SUP_REV)) {
    if (out.includes(u)) out = out.replaceAll(u, l)
  }
  for (const [g, cmd] of Object.entries(GREEK_TO_LATEX)) {
    if (out.includes(g)) out = out.replaceAll(g, cmd)
  }
  return out
}

export function extractSymbolTokens(row) {
  if (!row || typeof row !== 'object') return []
  const sources = [row.latex, row.sym].filter((s) => typeof s === 'string' && s.trim())
  const tokens = new Set()

  for (const src of sources) {
    // 去掉中文括号补充说明或英文括号备注（如 `β_j (j ≥ 1)`、`η (learning_rate)`）
    const cleaned = src
      .replace(/（[^）]*）/g, ' ')
      .replace(/\s+\([^)]*\)/g, ' ')
      .replace(/\\[,;:!]/g, ' ')
      .replace(/\\qquad|\\quad/g, ' ')

    // 按逗号/分号/斜杠/等号左端拆分候选符号
    const parts = cleaned.split(/[,;，；、/]|(?:\s+[=<>≤≥∈]\s+)|(?:\s+vs\s+)/i)
    for (let part of parts) {
      part = part.trim()
      if (!part) continue
      // 去掉右侧不等式或赋值说明（如 `λ ≥ 0` -> `λ`）
      part = part.replace(/\s*(?:>=|<=|≥|≤|=|\\ge|\\le|\\in|\\to|\\sim).*$/, '').trim()
      if (!part || part.length > 28) continue
      // 跳过纯中文描述
      if (/[\u4e00-\u9fff]/.test(part)) continue

      const normalized = normalizeUnicodeToLatex(part)
      if (!normalized || SKIP_TOKENS.has(normalized.toLowerCase())) continue

      tokens.add(normalized)
      // 同时生成 `\mathrm{...}` 与 `\varepsilon` <-> `\epsilon`、`\phi` <-> `\varphi` 变体
      if (/^[A-Za-z]{2,8}$/.test(normalized)) {
        tokens.add(`\\mathrm{${normalized}}`)
        tokens.add(`\\text{${normalized}}`)
      }
      if (normalized.includes('\\varepsilon')) tokens.add(normalized.replaceAll('\\varepsilon', '\\epsilon'))
      if (normalized.includes('\\epsilon')) tokens.add(normalized.replaceAll('\\epsilon', '\\varepsilon'))
      if (normalized.includes('\\phi')) tokens.add(normalized.replaceAll('\\phi', '\\varphi'))
      if (normalized.includes('\\boldsymbol{')) {
        tokens.add(normalized.replace(/\\boldsymbol\{([^}]+)\}/g, '\\mathbf{$1}'))
      }
      if (normalized.includes('\\mathbf{')) {
        tokens.add(normalized.replace(/\\mathbf\{([^}]+)\}/g, '\\boldsymbol{$1}'))
      }
      // 如果是 `x_i` 也允许匹配 `x_{i}`；如果是 `x_{i}` 也允许匹配 `x_i`
      const subSingle = normalized.match(/^(\\[a-zA-Z]+|[A-Za-z])_([A-Za-z0-9])$/)
      if (subSingle) tokens.add(`${subSingle[1]}_{${subSingle[2]}}`)
      const subBrace = normalized.match(/^(\\[a-zA-Z]+|[A-Za-z])_\{([A-Za-z0-9])\}$/)
      if (subBrace) tokens.add(`${subBrace[1]}_${subBrace[2]}`)
    }
  }

  return Array.from(tokens).filter((t) => t.length > 0 && !SKIP_TOKENS.has(t.toLowerCase()))
}

/**
 * 计算 TeX 字符串中需要跳过替换的保护区间（如 `\text{...}`、`\begin{...}`、`&` 等命令名内部）。
 */
function buildProtectedMask(tex) {
  const mask = new Uint8Array(tex.length)
  const protectedCmds = ['\\text', '\\textbf', '\\textit', '\\begin', '\\end', '\\color', '\\htmlClass', '\\operatorname']
  for (let i = 0; i < tex.length; i++) {
    if (tex[i] !== '\\') continue
    const slice = tex.slice(i)
    const cmd = protectedCmds.find((c) => slice.startsWith(c) && !/[A-Za-z]/.test(slice[c.length] || ''))
    if (!cmd) continue
    let j = i + cmd.length
    while (j < tex.length && tex[j] === ' ') j++
    if (tex[j] === '{') {
      let depth = 0
      const start = i
      while (j < tex.length) {
        if (tex[j] === '{' && tex[j - 1] !== '\\') depth++
        else if (tex[j] === '}' && tex[j - 1] !== '\\') {
          depth--
          if (depth === 0) {
            j++
            break
          }
        }
        j++
      }
      for (let k = start; k < j; k++) mask[k] = 1
      i = j - 1
    }
  }
  return mask
}

function isWordBoundaryOk(tex, start, end, token) {
  const prev = start > 0 ? tex[start - 1] : ''
  const next = end < tex.length ? tex[end] : ''
  const startsWithLetter = /^[A-Za-z]/.test(token)
  const endsWithLetter = /[A-Za-z]$/.test(token)
  const startsWithCmd = token.startsWith('\\')

  if (startsWithLetter) {
    // 不能紧跟在反斜杠或其他字母后面（防止误切 `\max` 中的 `x` 或 `exp` 中的 `x`）
    if (prev === '\\' || /[A-Za-z]/.test(prev)) return false
  }
  if (startsWithCmd && prev === '\\') return false
  if (endsWithLetter && /[A-Za-z]/.test(next)) return false

  // 避免打断 `\hat{x}` / `\bar{x}` / `\tilde{x}` / `\mathbf{x}` / `\boldsymbol{x}` 内部的单字符参数
  if (prev === '{' && next === '}' && start >= 2) {
    const beforeBrace = tex.slice(Math.max(0, start - 14), start - 1)
    if (/\\(hat|bar|tilde|vec|mathbf|boldsymbol|mathcal|mathbb|mathrm|text|sqrt|left|right)$/.test(beforeBrace)) {
      return false
    }
  }
  // 避免紧跟在裸 `_` 或 `^` 后的符号被包成 `N_\htmlClass{...}{...}` 触发 KaTeX 语法回退；
  // 同时避免单字母紧跟 `_` 抢占带下标变量（如 `x` 抢占 `x_i`）
  if (prev === '_' || prev === '^' || (token.length === 1 && next === '_')) {
    return false
  }

  return true
}

export function annotateLatexWithSymbols(tex, symbols = []) {
  if (!tex || typeof tex !== 'string' || !Array.isArray(symbols) || symbols.length === 0) {
    return { annotatedTex: tex || '', linkedIndices: new Set() }
  }

  const candidates = []
  symbols.forEach((row, idx) => {
    const rowTokens = extractSymbolTokens(row)
    for (const token of rowTokens) {
      candidates.push({ token, idx })
    }
  })

  if (candidates.length === 0) {
    return { annotatedTex: tex, linkedIndices: new Set() }
  }

  // 最长匹配优先，避免短符号抢占长复合符号
  candidates.sort((a, b) => b.token.length - a.token.length || a.idx - b.idx)

  const protectedMask = buildProtectedMask(tex)
  const occupied = new Uint8Array(tex.length)
  const matches = []

  for (const { token, idx } of candidates) {
    const allowInsideProtected = token.startsWith('\\mathrm{') || token.startsWith('\\text{')
    let pos = 0
    while (pos < tex.length) {
      const found = tex.indexOf(token, pos)
      if (found === -1) break
      const end = found + token.length
      pos = found + 1

      let blocked = false
      for (let k = found; k < end; k++) {
        if (occupied[k] || (!allowInsideProtected && protectedMask[k])) {
          blocked = true
          break
        }
      }
      if (blocked) continue
      if (!isWordBoundaryOk(tex, found, end, token)) continue

      for (let k = found; k < end; k++) occupied[k] = 1
      matches.push({ start: found, end, idx, text: token })
      pos = end
    }
  }

  if (matches.length === 0) {
    return { annotatedTex: tex, linkedIndices: new Set() }
  }

  matches.sort((a, b) => a.start - b.start)
  let out = ''
  let cursor = 0
  const linkedIndices = new Set()
  for (const m of matches) {
    out += tex.slice(cursor, m.start)
    out += `\\htmlClass{u-f-sym u-f-sym-${m.idx}}{${m.text}}`
    linkedIndices.add(m.idx)
    cursor = m.end
  }
  out += tex.slice(cursor)

  return { annotatedTex: out, linkedIndices }
}

const KATEX_TRUST_HTML_CLASS = (ctx) => ctx.command === '\\htmlClass'
const KATEX_STRICT_ALLOW_HTML_CLASS = (code) => (code === 'htmlExtension' ? 'ignore' : 'warn')

export function renderInteractiveLatex(tex, symbols = []) {
  if (!tex || typeof tex !== 'string') return { html: '', linkedIndices: new Set(), interactive: false }
  const { annotatedTex, linkedIndices } = annotateLatexWithSymbols(tex, symbols)
  if (linkedIndices.size > 0) {
    try {
      const html = katex.renderToString(annotatedTex, {
        displayMode: true,
        throwOnError: true,
        trust: KATEX_TRUST_HTML_CLASS,
        strict: KATEX_STRICT_ALLOW_HTML_CLASS,
      })
      return { html, linkedIndices, interactive: true }
    } catch {
      // 安全降级：任意语法边界不兼容时自动回退标准 KaTeX 渲染，绝不破坏公式展示
    }
  }
  try {
    return {
      html: katex.renderToString(tex, { displayMode: true, throwOnError: false }),
      linkedIndices: new Set(),
      interactive: false,
    }
  } catch {
    return { html: '', linkedIndices: new Set(), interactive: false }
  }
}
