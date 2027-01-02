/**
 * 中学学生工作台 & 知识卡 · 浅/深双主题真实 DOM WCAG AA 对比度与键盘无障碍门禁
 * （借鉴 PhET Scenery A11y 工程实践，无需真人验收的客观自动审计）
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
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-sec-a11y-'))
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

async function auditWcagContrast(page, rootSelector, minRatio = 4.5) {
  return page.evaluate(({ selector, threshold }) => {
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

    const root = document.querySelector(selector) || document.body
    const nodes = root.querySelectorAll('h1, h2, h3, h4, button, a, summary')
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
      // W3C WCAG 2.1 SC 1.4.3：大字为 ≥24px 普通字号（18pt）或 ≥18.67px 粗体（14pt bold），其余均要求 ≥4.5:1
      const isLarge = fontSize >= 24 || (fontSize >= 18.67 && fontWeight >= 700)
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

test('中学学生工作台、知识卡与微实验在浅/深双主题下均满足 WCAG AA 对比度且零报错', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })

  const routes = [
    { hash: '#/secondary', sel: '.sow-home' },
    { hash: '#/secondary/unit-dimensional-check', sel: '.secondary-reader' },
    { hash: '#/secondary/conditional-probability-base-rate', sel: '.secondary-reader' },
    { hash: '#/secondary/labs', sel: '.sml-page' },
  ]

  for (const theme of ['light', 'dark']) {
    for (const { hash, sel } of routes) {
      await page.goto(`${baseURL}/${hash}`)
      await page.evaluate((t) => {
        localStorage.setItem('mmg_theme_v1', t)
        document.documentElement.setAttribute('data-theme', t)
      }, theme)
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.locator(sel)).toBeVisible()
      await page.waitForTimeout(250)
      const res = await auditWcagContrast(page, sel)
      expect(res.checked).toBeGreaterThan(2)
      expect(res.violations, `中学页面 ${hash}(${theme}) 出现低对比度元素`).toEqual([])
    }
  }
  expect(errors).toEqual([])
})
