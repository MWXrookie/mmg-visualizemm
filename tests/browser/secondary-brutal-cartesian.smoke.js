/**
 * 中学学生线 Chrome 极值笛卡尔积扫掠门禁（无竞态、全元素 WCAG 对比度、SVG 几何与溢出审计）
 *
 * 覆盖矩阵：
 *   2 视口（1280×720、390×844）
 *   × 2 主题（light、dark，通过 localStorage 键 mmg_theme_v1 + reload + data-theme 断言）
 *   × [
 *       24 张中学知识卡（含 3 张轻量 comparison 卡：default、option-2(如有)、min/max(如有滑块)）
 *     + 6 个课堂案例（step=1 真实默认；step=4 default/min/max）
 *     + 3 个课标微实验 × 5 个子模式（simpson、wave-growth:wave、wave-growth:logistic、monte-carlo:pi、monte-carlo:pond；各 default/min/max）
 *     ]
 *
 * 说明：
 * - 不将滑块中点伪称为数学拐点，仅诚实扫掠真实默认（default）、全部 min 与全部 max。
 * - 不硬编码浏览器 executablePath，完全复用 playwright.config.js 的 { page }（兼容 MMG_BROWSER_CHANNEL=chrome）。
 * - 临时 MMG_DATA_DIR 置于 os.tmpdir()，绝不向仓库写入截图或临时产物。
 */
import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SECONDARY_CARDS } from '../../web/src/secondary/catalog.js'
import { SECONDARY_CASES, CASE_STEPS } from '../../web/src/secondary/workbench/cases.js'
import { STUDENT_LAB_IDS } from '../../web/src/secondary/routes.js'

const THEME_STORAGE_KEY = 'mmg_theme_v1'
const COMPARISON_CARD_IDS = ['purchase-variables', 'water-check', 'tide-check']
const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 390, height: 844, label: '390x844' },
]
const THEMES = ['light', 'dark']
const CASE_STEP_NUMBERS = [1, 4]
const MAX_STORED_VIOLATIONS_PER_BUCKET = 250

let serverProc = null
let dataDir = null
let baseURL = null

async function stopServer(proc) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return
  const exited = new Promise((resolve) => {
    const timer = setTimeout(resolve, 3_000)
    timer.unref?.()
    proc.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
  try {
    proc.kill('SIGTERM')
  } catch {
    // 进程可能已在竞态中退出
  }
  await exited
  if (proc.exitCode === null && proc.signalCode === null) {
    try {
      proc.kill('SIGKILL')
    } catch {
      // 忽略已退出进程
    }
  }
}

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))

  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-sec-brutal-'))
  baseURL = `http://127.0.0.1:${port}`
  serverProc = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      MMG_TEST_SERVER: '1',
      MMG_LOCAL_ONLY: '1',
      MMG_DATA_DIR: dataDir,
      MMG_FORCE_LOCAL_EMBEDDING: '1',
    },
    stdio: 'ignore',
  })

  await expect
    .poll(
      async () => {
        try {
          const res = await fetch(`${baseURL}/api/health`)
          return res.ok && res.headers.get('x-mmg-test-pid') === String(serverProc.pid)
        } catch {
          return false
        }
      },
      { timeout: 15_000 },
    )
    .toBe(true)
})

test.afterAll(async () => {
  if (serverProc && serverProc.exitCode === null) {
    await stopServer(serverProc)
  }
  serverProc = null
  if (dataDir) {
    try {
      await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
    } catch {
      // Windows 下句柄释放可能有延迟，忽略清理残余错误
    }
  }
  dataDir = null
})

async function waitForFiniteTransitions(page, maxWaitMs = 220) {
  await page.evaluate((limit) => {
    const running = document.getAnimations({ subtree: true }).filter((anim) => {
      if (anim.playState !== 'running') return false
      const timing = anim.effect?.getComputedTiming?.()
      return Number.isFinite(timing?.endTime) && timing.endTime > 0
    })
    if (running.length === 0) {
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    return new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        resolve()
      }
      const timer = setTimeout(finish, limit)
      Promise.allSettled(running.map((anim) => anim.finished)).then(() => {
        clearTimeout(timer)
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      })
    })
  }, maxWaitMs)
}

async function navigateHash(page, hash) {
  await page.evaluate((targetHash) => {
    if (location.hash !== targetHash) {
      location.hash = targetHash
    }
  }, hash)
}

async function waitForCardReady(page, card) {
  await navigateHash(page, `#/secondary/${card.id}`)
  await expect(page.locator('article.secondary-reader h3')).toHaveText(card.title)
  await expect(page.locator('article.secondary-reader .secondary-demo')).toBeVisible()
  await waitForFiniteTransitions(page)
}

async function waitForCaseReady(page, caseData, stepNum) {
  const stepTitle = CASE_STEPS[stepNum - 1].title
  await navigateHash(page, `#/secondary/cases/${caseData.id}?step=${stepNum}`)
  await expect(page.locator('section.scw h2#scw-title')).toHaveText(caseData.title)
  await expect(page.locator('section.scw .scw-main h3')).toHaveText(`第 ${stepNum} 步 · ${stepTitle}`)
  if (stepNum === 4) {
    await expect(page.locator('section.scw .scw-chart svg').first()).toBeVisible()
  }
  await waitForFiniteTransitions(page)
}

async function waitForLabReady(page, labId) {
  await navigateHash(page, `#/secondary/labs/${labId}`)
  await expect(page.locator(`main.sml-page [data-lab="${labId}"]`)).toBeVisible()
  await expect(page.locator(`main.sml-page [data-lab="${labId}"] h2.sml-stage-title`)).toBeVisible()
  await waitForFiniteTransitions(page)
}

async function setAllSliders(page, scopeSelector, mode) {
  const sliders = page.locator(`${scopeSelector} input[type="range"]`)
  const count = await sliders.count()
  let touched = 0
  for (let i = 0; i < count; i++) {
    const slider = sliders.nth(i)
    if (!(await slider.isVisible().catch(() => false))) continue
    if (await slider.isDisabled().catch(() => true)) continue
    const boundStr = await slider.getAttribute(mode)
    if (boundStr === null || boundStr === '') continue
    const minStr = await slider.getAttribute('min')
    const maxStr = await slider.getAttribute('max')
    const stepStr = await slider.getAttribute('step')
    await slider.fill(boundStr)
    const actualVal = Number(await slider.inputValue())
    const expectedVal = Number(boundStr)
    const minVal = minStr !== null ? Number(minStr) : -Infinity
    const maxVal = maxStr !== null ? Number(maxStr) : Infinity
    const tol = Math.max(1e-4, Number.isFinite(Number(stepStr)) && Number(stepStr) > 0 ? Number(stepStr) + 1e-6 : 1e-4)
    expect(Number.isFinite(actualVal), `${scopeSelector} slider[${i}] ${mode} 应为有限数`).toBe(true)
    expect(actualVal, `${scopeSelector} slider[${i}] ${mode} 应落入范围`).toBeGreaterThanOrEqual(minVal - 1e-6)
    expect(actualVal, `${scopeSelector} slider[${i}] ${mode} 应落入范围`).toBeLessThanOrEqual(maxVal + 1e-6)
    expect(Math.abs(actualVal - expectedVal), `${scopeSelector} slider[${i}] 期望 ${expectedVal} 实际 ${actualVal}`).toBeLessThanOrEqual(tol)
    touched++
  }
  if (touched > 0) {
    await waitForFiniteTransitions(page)
  }
  return { totalFound: count, touched }
}

/**
 * 在浏览器上下文执行单状态完整审计：
 * 1) WCAG 2.1 AA 对比度（h1,h2,h3,h4,p,span,label,li,button,a,summary,td,th + svg text fill）
 * 2) 水平溢出（scrollWidth - clientWidth > 1px）
 * 3) SVG <text> 互相重叠（>3px && >3px）
 * 4) SVG <text> 裁切（相对 <svg> bbox 及 overflow:hidden/clip 父容器）
 */
async function auditCurrentState(page, scopeSelector) {
  return page.evaluate((selector) => {
    const root = document.querySelector('main.content')
    if (!root) {
      throw new Error('缺少主内容容器 main.content，无法执行审计')
    }
    const auditScope = document.querySelector(selector)
    if (!auditScope) {
      throw new Error(`缺少目标审计容器：${selector}`)
    }

    const skipStats = {
      gradientBg: 0,
      oklch: 0,
      colorMix: 0,
      colorSrgbResolved: 0,
      unparsedFg: 0,
      unparsedBg: 0,
      unparsedSvgFill: 0,
      svgNoFill: 0,
    }
    const skipSamples = {
      gradientBg: [],
      oklch: [],
      colorMix: [],
      unparsedFg: [],
      unparsedBg: [],
      unparsedSvgFill: [],
    }
    function pushSample(bucket, desc) {
      if (skipSamples[bucket].length < 5 && !skipSamples[bucket].includes(desc)) {
        skipSamples[bucket].push(desc)
      }
    }

    function detectSpecialColor(raw, desc) {
      const s = String(raw || '').toLowerCase()
      if (!s) return null
      if (s.includes('color-mix(')) {
        skipStats.colorMix++
        pushSample('colorMix', desc)
        return 'color-mix'
      }
      if (/\b(?:oklch|oklab|lch|lab)\(/.test(s)) {
        skipStats.oklch++
        pushSample('oklch', desc)
        return 'oklch'
      }
      return null
    }

    function parseCssColor(raw) {
      const s = String(raw || '').trim()
      if (!s) return null
      const lower = s.toLowerCase()
      if (lower === 'transparent') return { r: 0, g: 0, b: 0, a: 0, kind: 'rgba' }
      if (lower === 'none' || lower.startsWith('url(')) return { unparsed: true, kind: lower.startsWith('url(') ? 'url' : 'none' }
      if (lower.includes('color-mix(')) return { unparsed: true, kind: 'color-mix' }
      if (/\b(?:oklch|oklab|lch|lab)\(/.test(lower)) return { unparsed: true, kind: 'oklch' }

      // rgb(r, g, b[, a]) 或 rgba(r, g, b, a)
      let m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+%?))?\s*\)$/i)
      if (m) {
        const aRaw = m[4]
        const a = aRaw === undefined ? 1 : aRaw.endsWith('%') ? Number(aRaw.slice(0, -1)) / 100 : Number(aRaw)
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: Math.max(0, Math.min(1, a)), kind: 'rgba' }
      }

      // 现代空格语法 rgb(r g b / a)
      m = s.match(/^rgba?\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i)
      if (m) {
        const aRaw = m[4]
        const a = aRaw === undefined ? 1 : aRaw.endsWith('%') ? Number(aRaw.slice(0, -1)) / 100 : Number(aRaw)
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: Math.max(0, Math.min(1, a)), kind: 'rgba' }
      }

      // Chromium 对 color-mix(in srgb, ...) 常解析为 color(srgb r g b / a)
      m = s.match(/^color\(\s*srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)(?:\s*\/\s*([\d.eE+-]+%?))?\s*\)$/i)
      if (m) {
        const aRaw = m[4]
        const a = aRaw === undefined ? 1 : aRaw.endsWith('%') ? Number(aRaw.slice(0, -1)) / 100 : Number(aRaw)
        const clamp01 = (v) => Math.max(0, Math.min(1, Number(v)))
        return {
          r: clamp01(m[1]) * 255,
          g: clamp01(m[2]) * 255,
          b: clamp01(m[3]) * 255,
          a: Math.max(0, Math.min(1, a)),
          kind: 'color-srgb',
        }
      }

      return { unparsed: true, kind: 'other' }
    }

    function blend(fg, bg) {
      const a = fg.a
      return {
        r: fg.r * a + bg.r * (1 - a),
        g: fg.g * a + bg.g * (1 - a),
        b: fg.b * a + bg.b * (1 - a),
        a: 1,
      }
    }

    function luminance({ r, g, b }) {
      const lin = [r, g, b].map((c) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
    }

    function contrastRatio(c1, c2) {
      const l1 = luminance(c1)
      const l2 = luminance(c2)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }

    function elemDesc(el) {
      const tag = el.tagName.toLowerCase()
      const cls = typeof el.className === 'string'
        ? el.className
        : (el.className?.baseVal || '')
      const shortCls = cls.trim().split(/\s+/).slice(0, 2).join('.')
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28)
      return `${tag}${shortCls ? '.' + shortCls : ''}${txt ? `("${txt}")` : ''}`
    }

    function effectiveChainOpacity(el) {
      let op = 1
      let cur = el
      while (cur && cur.nodeType === 1) {
        const st = getComputedStyle(cur)
        if (st.display === 'none') return 0
        const o = parseFloat(st.opacity)
        if (Number.isFinite(o)) op *= o
        cur = cur.parentElement
      }
      return op
    }

    function resolveEffectiveBg(startEl, desc) {
      const layers = []
      let cur = startEl
      let hitGradient = false
      let hitUnparsed = false

      while (cur && cur.nodeType === 1) {
        const tag = cur.tagName.toLowerCase()
        const isSvgInternal = cur.namespaceURI === 'http://www.w3.org/2000/svg' && tag !== 'svg'
        if (!isSvgInternal) {
          const st = getComputedStyle(cur)
          const bgImg = st.backgroundImage || ''
          if (bgImg && bgImg !== 'none' && /gradient\(/i.test(bgImg)) {
            hitGradient = true
            skipStats.gradientBg++
            pushSample('gradientBg', `${desc} <= ${elemDesc(cur)}`)
            break
          }
          const rawBg = st.backgroundColor
          const special = detectSpecialColor(rawBg, `${desc} bg:${rawBg}`)
          if (special) {
            hitUnparsed = true
            break
          }
          const parsed = parseCssColor(rawBg)
          if (!parsed || parsed.unparsed) {
            hitUnparsed = true
            skipStats.unparsedBg++
            pushSample('unparsedBg', `${desc} bg:${rawBg}`)
            break
          }
          if (parsed.kind === 'color-srgb') skipStats.colorSrgbResolved++
          if (parsed.a > 0) {
            layers.push(parsed)
            if (parsed.a >= 0.999) break
          }
        }
        cur = cur.parentElement
      }

      if (hitGradient) return { skip: 'gradient' }
      if (hitUnparsed) return { skip: 'unparsed-bg' }

      let color = { r: 255, g: 255, b: 255, a: 1 }
      for (let i = layers.length - 1; i >= 0; i--) {
        color = blend(layers[i], color)
      }
      return { color }
    }

    function hasDirectNonEmptyText(el) {
      for (const node of el.childNodes) {
        if (node.nodeType === 3 && node.textContent.trim().length > 0) return true
      }
      return false
    }

    const contrastViolations = []
    let htmlChecked = 0
    let svgTextChecked = 0

    // 1) HTML 元素对比度检查（覆盖 main.content，含导航条与目标视图全部可见直属文本）
    const htmlNodes = root.querySelectorAll('h1, h2, h3, h4, p, span, label, li, button, a, summary, td, th')
    for (const el of htmlNodes) {
      if (!hasDirectNonEmptyText(el)) continue
      if (el.closest('[aria-hidden="true"]')) continue
      if (el.disabled || el.closest('[disabled]')) continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue
      const st = getComputedStyle(el)
      if (st.display === 'none' || st.visibility === 'hidden') continue
      const chainOp = effectiveChainOpacity(el)
      if (chainOp < 0.2) continue

      const desc = elemDesc(el)
      const rawFg = st.color
      const fgSpecial = detectSpecialColor(rawFg, `${desc} fg:${rawFg}`)
      if (fgSpecial) continue
      const fgParsed = parseCssColor(rawFg)
      if (!fgParsed || fgParsed.unparsed) {
        skipStats.unparsedFg++
        pushSample('unparsedFg', `${desc} fg:${rawFg}`)
        continue
      }
      if (fgParsed.kind === 'color-srgb') skipStats.colorSrgbResolved++

      const bgRes = resolveEffectiveBg(el, desc)
      if (bgRes.skip) continue
      const fgWithOp = { ...fgParsed, a: fgParsed.a * chainOp }
      const fg = blend(fgWithOp, bgRes.color)
      const ratio = contrastRatio(fg, bgRes.color)
      const fontSize = parseFloat(st.fontSize) || 14
      const fontWeight = parseInt(st.fontWeight, 10) || 400
      const isLarge = fontSize >= 24 || (fontSize >= 18.67 && fontWeight >= 700)
      const needed = isLarge ? 3.0 : 4.5
      htmlChecked++
      if (ratio < needed) {
        contrastViolations.push({
          kind: 'html',
          tag: el.tagName.toLowerCase(),
          desc,
          ratio: Number(ratio.toFixed(2)),
          needed,
          fg: rawFg,
          bg: `rgb(${Math.round(bgRes.color.r)}, ${Math.round(bgRes.color.g)}, ${Math.round(bgRes.color.b)})`,
        })
      }
    }

    // 2) SVG <text> 对比度、重叠（>3px && >3px）与裁切（相对 <svg> bbox 及 overflow:hidden/clip 祖先）
    const svgOverlaps = []
    const svgClips = []
    const svgs = root.querySelectorAll('svg')

    for (const svg of svgs) {
      if (svg.closest('defs, symbol, clipPath, mask, pattern, marker')) continue
      const svgRect = svg.getBoundingClientRect()
      if (svgRect.width < 2 || svgRect.height < 2) continue
      const svgStyle = getComputedStyle(svg)
      if (svgStyle.display === 'none' || svgStyle.visibility === 'hidden') continue
      const svgLabel = svg.getAttribute('aria-label') || (svg.className?.baseVal || 'svg').slice(0, 40)
      const vb = svg.viewBox?.baseVal
      const scaleX = vb && vb.width > 0 ? svgRect.width / vb.width : 1
      const scaleY = vb && vb.height > 0 ? svgRect.height / vb.height : 1
      const minScale = Math.min(scaleX, scaleY, 1)

      // 收集裁剪祖先（overflow: hidden / clip）
      const clipAncestors = []
      let anc = svg.parentElement
      while (anc && anc.nodeType === 1) {
        const ast = getComputedStyle(anc)
        const clipX = ast.overflowX === 'hidden' || ast.overflowX === 'clip'
        const clipY = ast.overflowY === 'hidden' || ast.overflowY === 'clip'
        if (clipX || clipY) {
          clipAncestors.push({ el: anc, rect: anc.getBoundingClientRect(), clipX, clipY })
        }
        anc = anc.parentElement
      }

      const textEls = svg.querySelectorAll('text')
      const visibleTextBoxes = []
      const svgBgCache = resolveEffectiveBg(svg, `svg(${svgLabel})`)

      for (const textEl of textEls) {
        if (textEl.closest('defs, symbol, clipPath, mask, pattern, marker')) continue
        const txt = (textEl.textContent || '').trim().replace(/\s+/g, ' ')
        if (!txt) continue
        const tr = textEl.getBoundingClientRect()
        if (tr.width < 0.5 || tr.height < 0.5) continue
        const tst = getComputedStyle(textEl)
        if (tst.display === 'none' || tst.visibility === 'hidden') continue
        const fillOp = parseFloat(tst.fillOpacity)
        const chainOp = effectiveChainOpacity(textEl) * (Number.isFinite(fillOp) ? fillOp : 1)
        if (chainOp <= 0.05) continue

        visibleTextBoxes.push({ text: txt, rect: tr })

        // SVG <text> 对比度（检查 computed fill，如缺失则回退 fill 属性）
        if (chainOp >= 0.2) {
          const rawFill = tst.fill || textEl.getAttribute('fill') || ''
          const desc = `svg(${svgLabel}) text("${txt.slice(0, 24)}")`
          if (!rawFill || rawFill.toLowerCase() === 'none') {
            skipStats.svgNoFill++
          } else {
            const fillSpecial = detectSpecialColor(rawFill, `${desc} fill:${rawFill}`)
            if (!fillSpecial) {
              const fillParsed = parseCssColor(rawFill)
              if (!fillParsed || fillParsed.unparsed) {
                skipStats.unparsedSvgFill++
                pushSample('unparsedSvgFill', `${desc} fill:${rawFill}`)
              } else if (!svgBgCache.skip) {
                if (fillParsed.kind === 'color-srgb') skipStats.colorSrgbResolved++
                const fgWithOp = { ...fillParsed, a: fillParsed.a * chainOp }
                const fg = blend(fgWithOp, svgBgCache.color)
                const ratio = contrastRatio(fg, svgBgCache.color)
                const baseFontSize = parseFloat(tst.fontSize) || 12
                const renderedFontSize = baseFontSize * minScale
                const fontWeight = parseInt(tst.fontWeight, 10) || 400
                const isLarge = renderedFontSize >= 24 || (renderedFontSize >= 18.67 && fontWeight >= 700)
                const needed = isLarge ? 3.0 : 4.5
                svgTextChecked++
                if (ratio < needed) {
                  contrastViolations.push({
                    kind: 'svg-text',
                    tag: 'text',
                    desc,
                    ratio: Number(ratio.toFixed(2)),
                    needed,
                    fg: rawFill,
                    bg: `rgb(${Math.round(svgBgCache.color.r)}, ${Math.round(svgBgCache.color.g)}, ${Math.round(svgBgCache.color.b)})`,
                  })
                }
              }
            }
          }
        }

        // SVG <text> 裁切检查：相对 <svg> bbox（容差 2px）
        const tol = 2
        if (
          tr.left < svgRect.left - tol ||
          tr.right > svgRect.right + tol ||
          tr.top < svgRect.top - tol ||
          tr.bottom > svgRect.bottom + tol
        ) {
          svgClips.push({
            boundary: 'svg-bbox',
            svgOverflow: svgStyle.overflow,
            svgLabel,
            text: txt.slice(0, 32),
            deltas: {
              left: Number((svgRect.left - tr.left).toFixed(1)),
              right: Number((tr.right - svgRect.right).toFixed(1)),
              top: Number((svgRect.top - tr.top).toFixed(1)),
              bottom: Number((tr.bottom - svgRect.bottom).toFixed(1)),
            },
          })
        }

        // SVG <text> 裁切检查：相对父容器 overflow: hidden / clip
        for (const ca of clipAncestors) {
          const hitL = ca.clipX && tr.left < ca.rect.left - tol
          const hitR = ca.clipX && tr.right > ca.rect.right + tol
          const hitT = ca.clipY && tr.top < ca.rect.top - tol
          const hitB = ca.clipY && tr.bottom > ca.rect.bottom + tol
          if (hitL || hitR || hitT || hitB) {
            svgClips.push({
              boundary: `ancestor(${elemDesc(ca.el)})`,
              svgLabel,
              text: txt.slice(0, 32),
              deltas: {
                left: Number((ca.rect.left - tr.left).toFixed(1)),
                right: Number((tr.right - ca.rect.right).toFixed(1)),
                top: Number((ca.rect.top - tr.top).toFixed(1)),
                bottom: Number((tr.bottom - ca.rect.bottom).toFixed(1)),
              },
            })
            break
          }
        }
      }

      // SVG <text> 互相重叠检查（阈值：宽 > 3px && 高 > 3px）
      for (let i = 0; i < visibleTextBoxes.length; i++) {
        const a = visibleTextBoxes[i]
        for (let j = i + 1; j < visibleTextBoxes.length; j++) {
          const b = visibleTextBoxes[j]
          const overlapW = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left)
          const overlapH = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
          if (overlapW > 3 && overlapH > 3) {
            svgOverlaps.push({
              svgLabel,
              a: a.text.slice(0, 28),
              b: b.text.slice(0, 28),
              overlapW: Number(overlapW.toFixed(1)),
              overlapH: Number(overlapH.toFixed(1)),
            })
          }
        }
      }
    }

    // 3) 水平溢出检查（scrollWidth - clientWidth > 1px）
    const overflowPx = document.documentElement.scrollWidth - document.documentElement.clientWidth

    return {
      htmlChecked,
      svgTextChecked,
      skipStats,
      skipSamples,
      overflowPx,
      contrastViolations,
      svgOverlaps,
      svgClips,
    }
  }, scopeSelector)
}

test('中学 24 张知识卡、6 个案例（step=1/4）与 3 个课标微实验（含 Logistic 与池塘子模式）在 2 视口 × 2 主题 × 极值滑块下全量达标', async ({ page }) => {
  test.setTimeout(240_000)

  // 前置基线完整性校验
  expect(SECONDARY_CARDS.length, '中学知识卡总数应为 24 张').toBe(24)
  for (const id of COMPARISON_CARD_IDS) {
    const found = SECONDARY_CARDS.find((card) => card.id === id)
    expect(found?.demo, `轻量 comparison 卡 ${id} 必须存在于目录`).toBe('comparison')
  }
  expect(SECONDARY_CASES.length, '中学课堂案例总数应为 6 个').toBe(6)
  expect(STUDENT_LAB_IDS).toEqual(['simpson', 'wave-growth', 'monte-carlo'])

  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
  })

  const overflowMap = new Map()
  const contrastMap = new Map()
  const svgOverlapMap = new Map()
  const svgClipMap = new Map()

  const recordUnique = (map, key, payload) => {
    const existing = map.get(key)
    if (existing) {
      existing.count++
    } else if (map.size < MAX_STORED_VIOLATIONS_PER_BUCKET) {
      map.set(key, { ...payload, count: 1 })
    }
  }

  const summary = {
    combos: 0,
    totalStates: 0,
    cardStates: 0,
    caseStates: 0,
    labStates: 0,
    cardsVisited: new Set(),
    comparisonCardsVisited: new Set(),
    casesVisited: new Set(),
    caseStepsVisited: new Set(),
    labModesVisited: new Set(),
    cardsWithoutSliders: new Set(),
    optionClicks: 0,
    slidersToggled: 0,
    htmlContrastChecked: 0,
    svgTextContrastChecked: 0,
    skipStats: {
      gradientBg: 0,
      oklch: 0,
      colorMix: 0,
      colorSrgbResolved: 0,
      unparsedFg: 0,
      unparsedBg: 0,
      unparsedSvgFill: 0,
      svgNoFill: 0,
    },
    skipSamples: {
      gradientBg: new Set(),
      oklch: new Set(),
      colorMix: new Set(),
      unparsedFg: new Set(),
      unparsedBg: new Set(),
      unparsedSvgFill: new Set(),
    },
  }

  const runAudit = async (scopeSelector, ctx) => {
    const res = await auditCurrentState(page, scopeSelector)
    summary.totalStates++
    if (ctx.kind === 'card') summary.cardStates++
    else if (ctx.kind === 'case') summary.caseStates++
    else if (ctx.kind === 'lab') summary.labStates++

    summary.htmlContrastChecked += res.htmlChecked
    summary.svgTextContrastChecked += res.svgTextChecked
    for (const k of Object.keys(summary.skipStats)) {
      summary.skipStats[k] += res.skipStats[k]
    }
    for (const k of Object.keys(summary.skipSamples)) {
      for (const sample of res.skipSamples[k]) {
        if (summary.skipSamples[k].size < 10) summary.skipSamples[k].add(sample)
      }
    }

    const prefix = `${ctx.viewport}|${ctx.theme}|${ctx.route}|${ctx.state}`
    if (res.overflowPx > 1) {
      recordUnique(overflowMap, `${ctx.viewport}|${ctx.route}|${ctx.state}`, {
        where: prefix,
        overflowPx: res.overflowPx,
      })
    }
    for (const v of res.contrastViolations) {
      recordUnique(contrastMap, `${ctx.theme}|${v.kind}|${v.desc}|${v.fg}|${v.bg}`, {
        where: prefix,
        ...v,
      })
    }
    for (const ov of res.svgOverlaps) {
      recordUnique(svgOverlapMap, `${ctx.viewport}|${ov.svgLabel}|${ov.a}|${ov.b}`, {
        where: prefix,
        ...ov,
      })
    }
    for (const cl of res.svgClips) {
      recordUnique(svgClipMap, `${ctx.viewport}|${cl.boundary}|${cl.svgLabel}|${cl.text}`, {
        where: prefix,
        ...cl,
      })
    }
  }

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })

    for (const theme of THEMES) {
      summary.combos++

      // 每个视口×主题组合开始前清空非主题 localStorage（防止案例草稿把上轮 max 滑块值带入 default）
      await page.goto(`${baseURL}/#/secondary`)
      await page.evaluate(
        ({ key, t }) => {
          localStorage.clear()
          localStorage.setItem(key, t)
          document.documentElement.setAttribute('data-theme', t)
        },
        { key: THEME_STORAGE_KEY, t: theme },
      )
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.locator('.secondary-hub-bar')).toBeVisible()
      // 保留 150ms 等待主题 CSS transition 稳定
      await page.waitForTimeout(150)

      // ------------------------------------------------------------------
      // 1) 24 张中学知识卡（含 3 张轻量 comparison 卡）
      // ------------------------------------------------------------------
      for (const card of SECONDARY_CARDS) {
        const routeTag = `card:${card.id}`
        const cardScope = 'article.secondary-reader'
        await waitForCardReady(page, card)
        summary.cardsVisited.add(card.id)
        if (card.demo === 'comparison') summary.comparisonCardsVisited.add(card.id)

        // 1a. 真实默认状态
        await runAudit(cardScope, { viewport: vp.label, theme, route: routeTag, state: 'default', kind: 'card' })

        // 1b. 若有选项按钮（至少 2 个），在默认滑块状态下先点击第 2 个选项按钮并审计，随后切回第 1 个选项
        const directOpts = page.locator(`${cardScope} .secondary-demo > .demo-controls[role="group"] button`)
        const groupOpts = (await directOpts.count()) >= 2
          ? directOpts
          : page.locator(`${cardScope} .secondary-demo .demo-controls[role="group"] button`)
        const optCount = await groupOpts.count()
        let clickedOption2 = false
        if (optCount >= 2 && !(await groupOpts.nth(1).isDisabled().catch(() => true))) {
          await groupOpts.nth(1).click()
          await waitForFiniteTransitions(page)
          clickedOption2 = true
          summary.optionClicks++
          await runAudit(cardScope, { viewport: vp.label, theme, route: routeTag, state: 'option-2', kind: 'card' })
        }

        // 1c. 若需要测滑块极值，先恢复到第 1 个选项以保持对照一致，再分别置全部滑块为 min / max
        if (clickedOption2 && !(await groupOpts.nth(0).isDisabled().catch(() => true))) {
          await groupOpts.nth(0).click()
          await waitForFiniteTransitions(page)
        }
        const sliderCount = await page.locator(`${cardScope} input[type="range"]`).count()
        if (sliderCount === 0) {
          summary.cardsWithoutSliders.add(card.id)
        } else {
          const minRes = await setAllSliders(page, cardScope, 'min')
          summary.slidersToggled += minRes.touched
          if (minRes.touched > 0) {
            await runAudit(cardScope, { viewport: vp.label, theme, route: routeTag, state: 'min', kind: 'card' })
          }
          const maxRes = await setAllSliders(page, cardScope, 'max')
          summary.slidersToggled += maxRes.touched
          if (maxRes.touched > 0) {
            await runAudit(cardScope, { viewport: vp.label, theme, route: routeTag, state: 'max', kind: 'card' })
          }
        }
      }

      // ------------------------------------------------------------------
      // 2) 6 个课堂案例（step=1 与 step=4）
      // ------------------------------------------------------------------
      for (const caseData of SECONDARY_CASES) {
        const caseScope = 'section.scw'
        summary.casesVisited.add(caseData.id)
        for (const stepNum of CASE_STEP_NUMBERS) {
          const routeTag = `case:${caseData.id}:step=${stepNum}`
          await waitForCaseReady(page, caseData, stepNum)
          summary.caseStepsVisited.add(`${caseData.id}:step=${stepNum}`)

          await runAudit(caseScope, { viewport: vp.label, theme, route: routeTag, state: 'default', kind: 'case' })

          if (stepNum === 4) {
            const minRes = await setAllSliders(page, caseScope, 'min')
            summary.slidersToggled += minRes.touched
            if (minRes.touched > 0) {
              await runAudit(caseScope, { viewport: vp.label, theme, route: routeTag, state: 'min', kind: 'case' })
            }
            const maxRes = await setAllSliders(page, caseScope, 'max')
            summary.slidersToggled += maxRes.touched
            if (maxRes.touched > 0) {
              await runAudit(caseScope, { viewport: vp.label, theme, route: routeTag, state: 'max', kind: 'case' })
            }
          }
        }
      }

      // ------------------------------------------------------------------
      // 3) 3 个课标微实验（共 5 个视图模式，必测 Logistic 与池塘子模式）
      // ------------------------------------------------------------------
      const labScope = 'main.sml-page'

      // 3a. 辛普森悖论微实验
      await waitForLabReady(page, 'simpson')
      await expect(page.locator(`${labScope} [data-lab="simpson"] h2.sml-stage-title`)).toContainText('阅读打卡方案 A vs B')
      summary.labModesVisited.add('simpson')
      await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:simpson', state: 'default', kind: 'lab' })
      {
        const minRes = await setAllSliders(page, `${labScope} [data-lab="simpson"]`, 'min')
        summary.slidersToggled += minRes.touched
        if (minRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:simpson', state: 'min', kind: 'lab' })
        }
        const maxRes = await setAllSliders(page, `${labScope} [data-lab="simpson"]`, 'max')
        summary.slidersToggled += maxRes.touched
        if (maxRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:simpson', state: 'max', kind: 'lab' })
        }
      }

      // 3b. 双波叠加与有上限增长微实验（双波子模式 + Logistic 子模式）
      await waitForLabReady(page, 'wave-growth')
      const waveTab = page.getByRole('tab', { name: '双波相位叠加' })
      const logisticTab = page.getByRole('tab', { name: '有上限的增长（S 型与波动）' })
      await expect(waveTab).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator(`${labScope} [data-lab="wave-growth"] h2.sml-stage-title`)).toHaveText('双周期波相位叠加干涉')
      summary.labModesVisited.add('wave-growth:wave')
      await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:wave', state: 'default', kind: 'lab' })
      {
        const minRes = await setAllSliders(page, `${labScope} [data-lab="wave-growth"]`, 'min')
        summary.slidersToggled += minRes.touched
        if (minRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:wave', state: 'min', kind: 'lab' })
        }
        const maxRes = await setAllSliders(page, `${labScope} [data-lab="wave-growth"]`, 'max')
        summary.slidersToggled += maxRes.touched
        if (maxRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:wave', state: 'max', kind: 'lab' })
        }
      }

      await logisticTab.click()
      await expect(logisticTab).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator(`${labScope} [data-lab="wave-growth"] h2.sml-stage-title`)).toHaveText('有上限的增长（S 型与波动）')
      await expect(page.getByTestId('logistic-regime')).toBeVisible()
      await waitForFiniteTransitions(page)
      summary.labModesVisited.add('wave-growth:logistic')
      await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:logistic', state: 'default', kind: 'lab' })
      {
        const minRes = await setAllSliders(page, `${labScope} [data-lab="wave-growth"]`, 'min')
        summary.slidersToggled += minRes.touched
        if (minRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:logistic', state: 'min', kind: 'lab' })
        }
        const maxRes = await setAllSliders(page, `${labScope} [data-lab="wave-growth"]`, 'max')
        summary.slidersToggled += maxRes.touched
        if (maxRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:wave-growth:logistic', state: 'max', kind: 'lab' })
        }
      }

      // 3c. 随机模拟与大数收敛微实验（π 子模式 + 不规则池塘面积子模式）
      await waitForLabReady(page, 'monte-carlo')
      const piTab = page.getByRole('tab', { name: '圆周率 π 估算' })
      const pondTab = page.getByRole('tab', { name: '不规则池塘面积' })
      await expect(piTab).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByTestId('mc-estimate')).not.toContainText('m²')
      summary.labModesVisited.add('monte-carlo:pi')
      await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pi', state: 'default', kind: 'lab' })
      {
        const minRes = await setAllSliders(page, `${labScope} [data-lab="monte-carlo"]`, 'min')
        summary.slidersToggled += minRes.touched
        if (minRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pi', state: 'min', kind: 'lab' })
        }
        const maxRes = await setAllSliders(page, `${labScope} [data-lab="monte-carlo"]`, 'max')
        summary.slidersToggled += maxRes.touched
        if (maxRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pi', state: 'max', kind: 'lab' })
        }
      }

      // 先恢复初始参数，避免池塘子模式继承上轮 max 采样点 N=4000
      await page.locator(`${labScope} [data-lab="monte-carlo"]`).getByRole('button', { name: '恢复初始' }).click()
      await waitForFiniteTransitions(page)
      await pondTab.click()
      await expect(pondTab).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByTestId('mc-estimate')).toContainText('m²')
      await waitForFiniteTransitions(page)
      summary.labModesVisited.add('monte-carlo:pond')
      await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pond', state: 'default', kind: 'lab' })
      {
        const minRes = await setAllSliders(page, `${labScope} [data-lab="monte-carlo"]`, 'min')
        summary.slidersToggled += minRes.touched
        if (minRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pond', state: 'min', kind: 'lab' })
        }
        const maxRes = await setAllSliders(page, `${labScope} [data-lab="monte-carlo"]`, 'max')
        summary.slidersToggled += maxRes.touched
        if (maxRes.touched > 0) {
          await runAudit(labScope, { viewport: vp.label, theme, route: 'lab:monte-carlo:pond', state: 'max', kind: 'lab' })
        }
      }
    }
  }

  const report = {
    combos: summary.combos,
    totalStates: summary.totalStates,
    cardStates: summary.cardStates,
    caseStates: summary.caseStates,
    labStates: summary.labStates,
    cardsVisited: summary.cardsVisited.size,
    comparisonCardsVisited: [...summary.comparisonCardsVisited],
    cardsWithoutSliders: [...summary.cardsWithoutSliders],
    casesVisited: summary.casesVisited.size,
    caseStepsVisited: summary.caseStepsVisited.size,
    labModesVisited: [...summary.labModesVisited],
    optionClicks: summary.optionClicks,
    slidersToggled: summary.slidersToggled,
    htmlContrastChecked: summary.htmlContrastChecked,
    svgTextContrastChecked: summary.svgTextContrastChecked,
    skipStats: summary.skipStats,
    skipSamples: Object.fromEntries(
      Object.entries(summary.skipSamples).map(([k, set]) => [k, [...set]]),
    ),
    violationCounts: {
      consoleAndPageErrors: errors.length,
      horizontalOverflow: overflowMap.size,
      contrastViolations: contrastMap.size,
      svgOverlaps: svgOverlapMap.size,
      svgClips: svgClipMap.size,
    },
  }
  console.log('[secondary-brutal-cartesian] SUMMARY:', JSON.stringify(report, null, 2))

  // 诚实覆盖度断言
  expect(summary.cardsVisited.size).toBe(24)
  expect(summary.comparisonCardsVisited.size).toBe(3)
  expect(summary.casesVisited.size).toBe(6)
  expect(summary.caseStepsVisited.size).toBe(12)
  expect(summary.labModesVisited.size).toBe(5)
  expect(summary.labModesVisited.has('wave-growth:logistic')).toBe(true)
  expect(summary.labModesVisited.has('monte-carlo:pond')).toBe(true)
  expect(summary.htmlContrastChecked).toBeGreaterThan(100)
  expect(summary.svgTextContrastChecked).toBeGreaterThan(100)

  // 汇总全部失败类别，避免仅报首类错误遮蔽其余问题
  const failures = {
    ...(errors.length ? { errors } : {}),
    ...(overflowMap.size ? { overflow: [...overflowMap.values()] } : {}),
    ...(contrastMap.size ? { contrast: [...contrastMap.values()] } : {}),
    ...(svgOverlapMap.size ? { svgOverlaps: [...svgOverlapMap.values()] } : {}),
    ...(svgClipMap.size ? { svgClips: [...svgClipMap.values()] } : {}),
  }
  expect(failures, `中学极值笛卡尔积扫掠发现问题：\n${JSON.stringify(failures, null, 2)}`).toEqual({})
})
