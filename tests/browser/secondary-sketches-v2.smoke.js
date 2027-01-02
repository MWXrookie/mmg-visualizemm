import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// Live Sketches 2.0：验证全部 12 张中学知识卡的 SVG 交互图在浅色与深色模式、1440px 与 1280px 下的渲染、悬停实时读数胶囊、防溢出与零报错。
let processHandle, dataDir, baseURL
test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-sketches-v2-'))
  baseURL = 'http://127.0.0.1:' + port
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_LOCAL_ONLY: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
    stdio: 'ignore',
  })
  await expect
    .poll(async () => {
      try {
        const response = await fetch(baseURL + '/api/health')
        return response.ok && response.headers.get('x-mmg-test-pid') === String(processHandle.pid)
      } catch {
        return false
      }
    })
    .toBe(true)
})
test.afterAll(async () => {
  processHandle?.kill()
  if (dataDir) await rm(dataDir, { recursive: true, force: true })
})

const ALL_12_CARDS = [
  'purchase-variables',
  'purchase-graph',
  'water-check',
  'tiered-pricing',
  'ratio-scale',
  'sample-bias',
  'budget-constraints',
  'tide-cycle',
  'tide-check',
  'growth-compare',
  'optimization-tradeoff',
  'periodic-phase',
]

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

async function hoverSvgAndVerifyCallout(page) {
  const svg = page.locator('.secondary-demo svg.demo-svg').first()
  await expect(svg).toBeVisible()
  const box = await svg.boundingBox()
  expect(box).toBeTruthy()
  // 悬停到图形内部偏中左位置，确保所有 12 种图（含坐标轴/座位网格/平面图/柱状图）均命中交互区
  const targetX = box.x + box.width * 0.42
  const targetY = box.y + box.height * 0.52
  await page.mouse.move(targetX, targetY)
  const callout = svg.locator('[data-sketch-callout="true"]')
  await expect(callout).toBeVisible()
  const pillText = (await callout.textContent()) || ''
  expect(pillText.trim().length).toBeGreaterThan(2)

  // 验证浮动胶囊严格留在 SVG 边界内，不裁切不溢出
  const pillBox = await callout.boundingBox()
  expect(pillBox).toBeTruthy()
  expect(pillBox.x).toBeGreaterThanOrEqual(box.x - 2)
  expect(pillBox.y).toBeGreaterThanOrEqual(box.y - 2)
  expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(box.x + box.width + 2)
  expect(pillBox.y + pillBox.height).toBeLessThanOrEqual(box.y + box.height + 2)

  // 移出后胶囊消失
  await page.mouse.move(2, 2)
  await expect(callout).toHaveCount(0)
}

test('全部 12 张中学知识卡在浅色模式 1440px 下渲染 SVG 图表、悬停读数正常且无禁用词', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const errors = collectErrors(page)

  for (const id of ALL_12_CARDS) {
    await page.goto(baseURL + '/#/secondary/' + id)
    await expect(page.locator('.secondary-demo svg.demo-svg')).toBeVisible()
    expect(await page.locator('.secondary-demo svg.demo-svg *').count()).toBeGreaterThan(10)
    await expect(page.locator('.secondary-reader')).not.toContainText('猜一猜')
    await expect(page.locator('.secondary-reader')).not.toContainText('猜测')
    await hoverSvgAndVerifyCallout(page)
    expect(await noOverflow(page)).toBe(true)
  }

  expect(errors).toEqual([])
})

test('全部 12 张中学知识卡在深色模式 1280px 下渲染 SVG 图表、悬停读数正常且无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const errors = collectErrors(page)
  await page.addInitScript(() => localStorage.setItem('mmg_theme_v1', 'dark'))

  for (const id of ALL_12_CARDS) {
    await page.goto(baseURL + '/#/secondary/' + id)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('.secondary-demo svg.demo-svg')).toBeVisible()
    await hoverSvgAndVerifyCallout(page)
    expect(await noOverflow(page)).toBe(true)
  }

  // 深色模式下标签与发光底层颜色非黑、可读性正常
  await page.goto(baseURL + '/#/secondary/periodic-phase')
  const labelFill = await page.locator('.secondary-demo svg .kc-plot-label').first().evaluate((el) => getComputedStyle(el).fill)
  expect(labelFill).not.toBe('rgb(0, 0, 0)')
  const glowStroke = await page.locator('.secondary-demo svg .sk-curve-glow').first().evaluate((el) => getComputedStyle(el).stroke)
  expect(glowStroke).not.toBe('none')

  expect(errors).toEqual([])
})
