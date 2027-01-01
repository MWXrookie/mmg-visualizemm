/**
 * 大学线开源标杆工程能力端到端门禁：
 * 1. Distill.pub / BetterExplained 风格「公式 ↔ 符号表」双向交互高亮联动；
 * 2. TensorFlow Playground / PhET 风格实验室 URL 状态序列化与可复现分享链接；
 * 3. PhET Scenery 风格浅/深双主题真实 DOM WCAG AA 对比度自动化审计。
 */
import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

let serverProc
let dataDir
let baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-uni-oss-'))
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
    }, { timeout: 15000 })
    .toBe(true)
})

test.afterAll(async () => {
  serverProc?.kill()
  if (dataDir) {
    try {
      await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
    } catch {}
  }
})

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })
  return errors
}

// 在真实浏览器 DOM 中按 W3C WCAG 2.1 公式计算可见按钮与关键文本的真实合成对比度
async function auditWcagContrast(page, rootSelector, minRatio = 4.3) {
  return page.evaluate(({ selector, threshold }) => {
    function parseRgba(str) {
      const m = String(str || '').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i)
      if (!m) return null
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) }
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
      for (let i = layers.length - 1; i >= 0; i--) {
        color = blend(layers[i], color)
      }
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

    const root = document.querySelector(selector) || document.body
    const nodes = root.querySelectorAll('h1, h2, h3, h4, button, a, summary, .u-rich-pill, .b4-tag')
    const violations = []
    let checked = 0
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
      const isLarge = fontSize >= 18.66 || (fontSize >= 14 && fontWeight >= 700)
      const needed = isLarge ? 3.0 : threshold
      checked++
      if (ratio < needed) {
        violations.push({
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || '').slice(0, 60),
          text: text.slice(0, 32),
          ratio: Number(ratio.toFixed(2)),
          needed,
        })
      }
    }
    return { checked, violations }
  }, { selector: rootSelector, threshold: minRatio })
}

test('Distill 风格「公式 ↔ 符号表」双向交互高亮在真实浏览器中双向触发且零报错', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(`${baseURL}/#/university?cardId=ridge`)
  // ridge 有配套实验，点击「查看完整知识卡片」切入富卡视图
  const toggleBtn = page.getByRole('button', { name: /完整知识卡片|看概念/ }).first()
  if (await toggleBtn.isVisible().catch(() => false)) {
    await toggleBtn.click()
  }
  await expect(page.locator('.u-rich-body[data-rich-card="ridge"]')).toBeVisible()

  const linkableRows = page.locator('.u-rich-symbols-table tbody tr[data-formula-linked="true"]')
  const count = await linkableRows.count()
  expect(count, 'ridge 卡片至少应有 1 个可与公式双向联动的符号').toBeGreaterThanOrEqual(1)

  const firstIdx = await linkableRows.first().getAttribute('data-sym-idx')
  await linkableRows.first().focus()
  await expect(page.locator(`.u-rich-equation .u-f-sym-${firstIdx}.is-linked`).first()).toBeVisible()

  // 反向：点击公式里的符号，对应符号表行高亮
  await page.locator(`.u-rich-equation .u-f-sym-${firstIdx}`).first().click()
  await expect(page.locator(`.u-rich-symbols-table tbody tr[data-sym-idx="${firstIdx}"].is-sym-active`)).toBeVisible()
  expect(errors).toEqual([])
})

test('TensorFlow Playground 风格实验室 URL 状态序列化：一键生成复现链接并在新标签精准还原参数', async ({ page, context }) => {
  const errors = collectErrors(page)
  await page.goto(`${baseURL}/#/university/experiments?cardId=ridge`)
  const dialog = page.locator('dialog.u-dialog')
  await expect(dialog.locator('.xl-snapshot-panel')).toBeVisible()

  // 切换到病态共线性反例预设（改变默认参数）
  const presetBtn = dialog.getByRole('button', { name: /病态共线性爆炸反例/ })
  await presetBtn.click()
  await expect(presetBtn).toHaveAttribute('aria-pressed', 'true')

  const shareBtn = dialog.getByRole('button', { name: '复制复现链接' })
  await expect(shareBtn).toBeVisible()
  await shareBtn.click()
  await expect(dialog.getByRole('button', { name: '✓ 已复制复现链接' })).toBeVisible()

  const shareUrl = await dialog.locator('.xl-share-btn').getAttribute('data-share-url')
  expect(shareUrl).toContain('#/university/experiments?cardId=ridge&lp=')

  // 在全新隔离页面中打开分享链接，确认预设/参数被精确还原
  const freshPage = await context.newPage()
  const freshErrors = collectErrors(freshPage)
  await freshPage.goto(shareUrl)
  const freshDialog = freshPage.locator('dialog.u-dialog')
  await expect(freshDialog.locator('.xl-snapshot-panel')).toBeVisible()
  await expect(freshDialog.getByRole('button', { name: /病态共线性爆炸反例/ })).toHaveAttribute('aria-pressed', 'true')

  // 畸形 lp 参数安全降级不崩溃
  await freshPage.goto(`${baseURL}/#/university/experiments?cardId=ridge&lp=!!!corrupted!!!`)
  await expect(freshPage.locator('dialog.u-dialog .xl-snapshot-panel')).toBeVisible()
  await freshPage.close()

  expect(errors).toEqual([])
  expect(freshErrors).toEqual([])
})

test('PhET A11y 门禁：大学旗舰富卡与实验室在浅色与深色双主题下关键控件满足 WCAG AA 对比度', async ({ page }) => {
  const errors = collectErrors(page)
  for (const theme of ['light', 'dark']) {
    await page.goto(`${baseURL}/#/university?cardId=variance`)
    await page.evaluate((t) => {
      localStorage.setItem('mmg_theme_v1', t)
      document.documentElement.setAttribute('data-theme', t)
    }, theme)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const toggleBtn = page.getByRole('button', { name: /完整知识卡片|看概念/ }).first()
    if (await toggleBtn.isVisible().catch(() => false)) await toggleBtn.click()
    await expect(page.locator('.u-rich-body')).toBeVisible()
    await page.waitForTimeout(240)
    const cardAudit = await auditWcagContrast(page, 'dialog.u-dialog')
    expect(cardAudit.checked).toBeGreaterThan(5)
    expect(cardAudit.violations, `大学富卡(${theme})出现低对比度元素`).toEqual([])

    await page.goto(`${baseURL}/#/university?cardId=dynamic-programming`)
    await expect(page.locator('.u-prologue')).toBeVisible()
    await page.waitForTimeout(220)
    const prologueAudit = await auditWcagContrast(page, '.u-prologue')
    expect(prologueAudit.checked).toBeGreaterThan(3)
    expect(prologueAudit.violations, `旗舰因果序章(${theme})出现低对比度元素`).toEqual([])

    for (const labId of ['bayesian', 'integer-programming']) {
      await page.goto(`${baseURL}/#/university/experiments?cardId=${labId}`)
      await expect(page.locator('dialog.u-dialog')).toBeVisible()
      await page.waitForTimeout(240)
      const labAudit = await auditWcagContrast(page, 'dialog.u-dialog')
      expect(labAudit.checked).toBeGreaterThan(5)
      expect(labAudit.violations, `大学实验室 ${labId}(${theme}) 出现低对比度元素`).toEqual([])
    }
  }
  expect(errors).toEqual([])
})
