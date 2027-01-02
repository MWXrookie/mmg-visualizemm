/**
 * Order 2 · 真实 Chromium 笛卡尔暴力巡检
 * 覆盖：全部 21 张定制交互 SVG 知识卡 + 6 个课堂案例 + 3 个课标内微实验（共 30 个路由）
 *   × 3 组滑块极值（min / inflection-default / max）
 *   × 2 主题（light / dark，通过 mmg_theme_v1）
 *   × 2 视口（1280×720 / 390×844）
 *   = 360 个真实浏览器渲染状态
 * 零容忍门禁：0 SVG 文本重叠、0 SVG 文本裁切、0 WCAG AA 对比度违规、0 横向溢出、0 控制台/页面报错
 */
import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SECONDARY_CARDS } from '../../web/src/secondary/catalog.js'
import { SECONDARY_CASES } from '../../web/src/secondary/workbench/cases.js'
import { STUDENT_LAB_IDS } from '../../web/src/secondary/routes.js'

const BESPOKE_SVG_CARDS = SECONDARY_CARDS.filter((c) => c.demo !== 'comparison')
const TARGETS = [
  ...BESPOKE_SVG_CARDS.map((c) => ({ kind: 'card', id: c.id, hash: `#/secondary/${c.id}`, readySel: '.secondary-reader svg' })),
  ...SECONDARY_CASES.map((c) => ({ kind: 'case', id: c.id, hash: `#/secondary/cases/${c.id}?step=4`, readySel: '.scw-page svg, .secondary-case svg, main svg' })),
  ...STUDENT_LAB_IDS.map((id) => ({ kind: 'lab', id, hash: `#/secondary/labs/${id}`, readySel: '.sml-page svg' })),
]
const VIEWPORTS = [
  { name: '1280x720', width: 1280, height: 720 },
  { name: '390x844', width: 390, height: 844 },
]
const THEMES = ['light', 'dark']
const SLIDER_STATES = ['inflection', 'min', 'max']

let serverProc
let dataDir
let baseURL

test.describe.configure({ timeout: 240_000 })

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-sec-cartesian-'))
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
    .poll(async () => {
      try {
        const res = await fetch(`${baseURL}/api/health`)
        return res.ok && res.headers.get('x-mmg-test-pid') === String(serverProc.pid)
      } catch {
        return false
      }
    }, { timeout: 15_000 })
    .toBe(true)
})

test.afterAll(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM')
    await new Promise((resolve) => serverProc.once('exit', resolve))
  }
  if (dataDir) {
    try {
      await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
    } catch {}
  }
})

async function setAllSliders(page, mode) {
  return page.evaluate((m) => {
    const inputs = Array.from(document.querySelectorAll('input[type="range"]')).filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && !el.disabled
    })
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    for (const input of inputs) {
      const min = Number(input.min || 0)
      const max = Number(input.max || 100)
      const step = Number(input.step) || 1
      let target = Number(input.value)
      if (m === 'min') target = min
      else if (m === 'max') target = max
      else if (m === 'inflection') {
        const mid = min + (max - min) / 2
        target = min + Math.round((mid - min) / step) * step
        target = Math.max(min, Math.min(max, Number(target.toFixed(6))))
      }
      setter.call(input, String(target))
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }
    return inputs.length
  }, mode)
}

async function inspectCurrentState(page) {
  return page.evaluate(() => {
    function parseRgba(str) {
      const m = String(str || '').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i)
      if (!m) return null
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) }
    }
    function blend(fg, bg) {
      const a = fg.a
      return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 }
    }
    function effectiveBg(el) {
      const layers = []
      let cur = el
      while (cur && cur.nodeType === 1) {
        const bg = parseRgba(getComputedStyle(cur).backgroundColor)
        if (bg && bg.a > 0) {
          layers.push(bg)
          if (bg.a >= 0.999) break
        }
        cur = cur.parentElement
      }
      let color = { r: 255, g: 255, b: 255, a: 1 }
      for (let i = layers.length - 1; i >= 0; i--) color = blend(layers[i], color)
      return color
    }
    function luminance({ r, g, b }) {
      const srgb = [r, g, b].map((c) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2]
    }
    function contrast(c1, c2) {
      const l1 = luminance(c1)
      const l2 = luminance(c2)
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    }

    // 1. Horizontal overflow
    const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth)

    // 2. SVG text overlap & clipping
    const overlaps = []
    const clippings = []
    const svgs = Array.from(document.querySelectorAll('main svg, .secondary-reader svg, .sml-page svg'))
    for (const svg of svgs) {
      const sRect = svg.getBoundingClientRect()
      if (sRect.width < 30 || sRect.height < 30) continue
      const texts = Array.from(svg.querySelectorAll('text')).filter((t) => {
        const st = getComputedStyle(t)
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.1) return false
        if (!(t.textContent || '').trim()) return false
        const r = t.getBoundingClientRect()
        return r.width > 1 && r.height > 1
      })
      const boxes = texts.map((t) => ({
        text: (t.textContent || '').trim().slice(0, 28),
        r: t.getBoundingClientRect(),
      }))
      for (const b of boxes) {
        if (
          b.r.left < sRect.left - 3 ||
          b.r.right > sRect.right + 3 ||
          b.r.top < sRect.top - 3 ||
          b.r.bottom > sRect.bottom + 3
        ) {
          clippings.push({
            text: b.text,
            box: [Math.round(b.r.left), Math.round(b.r.top), Math.round(b.r.right), Math.round(b.r.bottom)],
            svg: [Math.round(sRect.left), Math.round(sRect.top), Math.round(sRect.right), Math.round(sRect.bottom)],
          })
        }
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].r
          const b = boxes[j].r
          const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (ow > 2.5 && oh > 2.5) {
            overlaps.push({ a: boxes[i].text, b: boxes[j].text, ow: Math.round(ow), oh: Math.round(oh) })
          }
        }
      }
    }

    // 3. WCAG 2.1 AA Contrast on UI controls/headings
    const contrastViolations = []
    const root = document.querySelector('main') || document.body
    const nodes = root.querySelectorAll('h1, h2, h3, h4, button, a, summary')
    for (const el of nodes) {
      const rect = el.getBoundingClientRect()
      if (rect.width < 4 || rect.height < 4) continue
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || Number(style.opacity) < 0.2 || el.disabled) continue
      const text = (el.textContent || '').trim()
      if (!text) continue
      const fgRaw = parseRgba(style.color)
      if (!fgRaw) continue
      const bg = effectiveBg(el)
      const fg = blend(fgRaw, bg)
      const ratio = contrast(fg, bg)
      const fontSize = parseFloat(style.fontSize) || 14
      const fontWeight = parseInt(style.fontWeight, 10) || 400
      const isLarge = fontSize >= 24 || (fontSize >= 18.67 && fontWeight >= 700)
      const needed = isLarge ? 3.0 : 4.5
      if (ratio < needed) {
        contrastViolations.push({
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || '').slice(0, 40),
          text: text.slice(0, 28),
          ratio: Number(ratio.toFixed(2)),
          needed,
        })
      }
    }

    return { overflowPx, overlaps, clippings, contrastViolations, svgCount: svgs.length }
  })
}

test('Order 2 · 30 路由 × 2 视口 × 2 主题 × 3 滑块极值 = 360 态零容忍笛卡尔巡检', async ({ page }) => {
  expect(BESPOKE_SVG_CARDS.length).toBe(21)
  expect(SECONDARY_CASES.length).toBe(6)
  expect(STUDENT_LAB_IDS.length).toBe(3)
  expect(TARGETS.length).toBe(30)

  const consoleErrors = []
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`console.error: ${msg.text()}`)
  })

  let sweptStates = 0
  const failures = []

  // First open baseURL once to bootstrap
  await page.goto(`${baseURL}/#/secondary`)
  await page.waitForTimeout(200)

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    for (const theme of THEMES) {
      await page.evaluate((t) => {
        localStorage.setItem('mmg_theme_v1', t)
        document.documentElement.setAttribute('data-theme', t)
      }, theme)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)

      for (const target of TARGETS) {
        await page.evaluate((h) => { window.location.hash = h }, target.hash)
        await page.locator(target.readySel).first().waitFor({ state: 'visible', timeout: 10_000 })
        await page.waitForTimeout(80)

        for (const sliderState of SLIDER_STATES) {
          await setAllSliders(page, sliderState)
          await page.waitForTimeout(40)
          const res = await inspectCurrentState(page)
          sweptStates++

          if (res.overflowPx > 1) {
            failures.push(`[OVERFLOW] ${target.kind}:${target.id} ${vp.name} ${theme} ${sliderState} overflow=${res.overflowPx}px`)
          }
          if (res.overlaps.length > 0) {
            failures.push(`[OVERLAP] ${target.kind}:${target.id} ${vp.name} ${theme} ${sliderState} ${JSON.stringify(res.overlaps.slice(0, 3))}`)
          }
          if (res.clippings.length > 0) {
            failures.push(`[CLIP] ${target.kind}:${target.id} ${vp.name} ${theme} ${sliderState} ${JSON.stringify(res.clippings.slice(0, 3))}`)
          }
          if (res.contrastViolations.length > 0) {
            failures.push(`[CONTRAST] ${target.kind}:${target.id} ${vp.name} ${theme} ${sliderState} ${JSON.stringify(res.contrastViolations.slice(0, 3))}`)
          }
        }
      }
    }
  }

  console.log(`[CARTESIAN SWEEP] Total swept states: ${sweptStates}, failures: ${failures.length}, consoleErrors: ${consoleErrors.length}`)
  if (failures.length > 0) {
    console.log('--- FIRST 30 FAILURES ---\n' + failures.slice(0, 30).join('\n'))
  }
  expect(sweptStates).toBe(360)
  expect(consoleErrors, '控制台/页面报错').toEqual([])
  expect(failures, `发现 ${failures.length} 处视觉/无障碍违规`).toEqual([])
})
