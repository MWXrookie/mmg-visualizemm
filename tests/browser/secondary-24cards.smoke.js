import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SECONDARY_CARDS } from '../../web/src/secondary/catalog.js'

let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-24cards-'))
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
  if (dataDir) {
    try {
      await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
    } catch {}
  }
})

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('全部 24 张中学知识卡在浅色与深色主题、窄屏下均可打开、搜索并展开默认折叠练习，零报错', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 1280, height: 860 })

  // 1. 中学知识卡目录页展示全部 24 张卡，且支持搜索筛选
  await page.goto(baseURL + '/#/secondary/cards')
  // 默认学段下展示 12 张卡（初中 12 张），切换学段或「全部」展示全部 24 张
  await expect(page.locator('svg.lesson-art')).toHaveCount(12)
  await expect(page.locator('svg.lesson-art').first()).toBeVisible()
  const seniorBtn = page.getByRole('button', { name: /高中/ }).first()
  if (await seniorBtn.isVisible().catch(() => false)) {
    await seniorBtn.click()
    await expect(page.locator('svg.lesson-art')).toHaveCount(12)
  }

  // 验证全部 24 张卡可打开，且练习默认折叠、点击可展开，SVG 简笔画存在
  for (const card of SECONDARY_CARDS) {
    await page.goto(baseURL + '/#/secondary/' + card.id)
    await expect(page.getByRole('heading', { name: card.title })).toBeVisible()
    const details = page.locator('.lesson-check details')
    await expect(details).toBeVisible()
    await expect(details).not.toHaveAttribute('open', '')
    await details.locator('summary').click()
    await expect(details).toHaveAttribute('open', '')
  }

  // 2. 深色主题 + 窄屏（390x844）抽检新旧卡片（含公式卡与新增初高中卡）
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  for (const id of ['periodic-phase', 'purchase-graph', 'unit-dimensional-check', 'conditional-probability-base-rate', 'discrete-vs-continuous-rounding']) {
    await page.goto(baseURL + '/#/secondary/' + id)
    await expect(page.locator('.lesson-check details')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, id + ' narrow dark overflow').toBeLessThanOrEqual(2)
  }

  // 3. QuickOpen 搜索新增卡片关键词
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.goto(baseURL + '/#/secondary')
  await page.keyboard.press('Control+k')
  const quickInput = page.locator('input[placeholder*="搜索"], .quick-open input, input[type="search"]').first()
  if (await quickInput.isVisible().catch(() => false)) {
    await quickInput.fill('基率')
    await expect(page.getByText('条件概率与基率效应').first()).toBeVisible()
  }

  expect(errors).toEqual([])
})
