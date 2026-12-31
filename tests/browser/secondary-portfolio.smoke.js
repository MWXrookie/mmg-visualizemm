import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学板块离线学习档案与便携备份中心（桌面端 1440px / 1280px，浅色 + 深色）：
// 覆盖导航入口、示例档案加载、客观总览计数与 6 案矩阵跳转、JSON 导出回环与合并差异预览导入、无横向溢出与零报错。
let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-portfolio-'))
  baseURL = 'http://127.0.0.1:' + port
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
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
  await new Promise((r) => setTimeout(r, 250))
  if (dataDir) await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 }).catch(() => {})
})

test.use({ viewport: { width: 1440, height: 900 } })

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push('console: ' + message.text())
  })
  return errors
}

test('从中学导航进入学习档案中心、加载示例档案、核对总览与 6 案链接并完成 JSON 差异预览合并导入', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '我的建模档案' }).click()
  await expect(page).toHaveURL(/#\/secondary\/portfolio$/)
  await expect(page.locator('#sp-title')).toHaveText('学习档案与便携备份中心')

  // 禁止出现「猜一猜」或「猜测」
  const bodyText = await page.locator('.sp-page').innerText()
  expect(bodyText).not.toContain('猜一猜')
  expect(bodyText).not.toContain('猜测')

  // 6 个课堂案例矩阵行完整渲染
  await expect(page.locator('[data-testid="sp-case-matrix"] tbody tr')).toHaveCount(6)

  // 点击加载示例学习档案
  await page.getByTestId('sp-load-sample').click()
  await expect(page.getByTestId('sp-demo-banner')).toBeVisible()
  await expect(page.getByTestId('sp-kpi-cards')).toContainText('5')
  await expect(page.getByTestId('sp-kpi-cases')).toContainText('4')
  await expect(page.getByTestId('sp-kpi-revisions')).toContainText('4')
  await expect(page.getByTestId('sp-card-shelf').locator('.sp-card-chip')).toHaveCount(5)

  // 抓取下载的 JSON 文件内容作为回环测试载荷
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('sp-export-json').click(),
  ])
  expect(download.suggestedFilename()).toMatch(/\.mmg-secondary\.json$/)
  const stream = await download.createReadStream()
  let exportedJson = ''
  for await (const chunk of stream) exportedJson += chunk.toString('utf8')
  const parsed = JSON.parse(exportedJson)
  expect(parsed.schema).toBe('mmg_secondary_portfolio_v1')

  // 恢复导入前（空白本机）并写入 1 张本机独有收藏，再通过差异预览进行合并导入
  await page.getByTestId('sp-restore-before-demo').click()
  await expect(page.getByTestId('sp-kpi-cases')).toContainText('0')
  await page.evaluate(() => {
    localStorage.setItem('mmg_secondary_favs_v1', JSON.stringify(['ratio-scale']))
  })
  await page.reload()
  await expect(page.getByTestId('sp-kpi-cards')).toContainText('1')

  // 粘贴导出包并预览差异
  await page.getByTestId('sp-import-textarea').fill(exportedJson)
  await page.getByTestId('sp-preview-import').click()
  await expect(page.getByTestId('sp-diff-panel')).toBeVisible()
  await expect(page.getByTestId('sp-diff-added')).toHaveText('10') // 5 cards + 4 cases + 1 explorer
  await expect(page.getByTestId('sp-diff-local-only')).toHaveText('1') // ratio-scale

  // 确认合并导入：应同时保留本机 ratio-scale 与导入的 5 张卡片（共 6 张）
  await page.getByTestId('sp-confirm-import').click()
  await expect(page.getByTestId('sp-kpi-cards')).toContainText('6')
  await expect(page.getByTestId('sp-kpi-cases')).toContainText('4')

  // 点击案例链接可直接跳回案例工作台
  await page.locator('[data-case-id="junior-purchase"] .sp-jump-link').click()
  await expect(page).toHaveURL(/#\/secondary\/cases\/junior-purchase$/)

  expect(errors).toEqual([])
})

test('桌面端 1440px 与 1280px 浅色/深色主题均无横向溢出且导航条齐整', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/portfolio')
  await page.getByTestId('sp-load-sample').click()

  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t
      }, theme)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `width=${width} theme=${theme} 不应有横向溢出`).toBeLessThanOrEqual(1)
    }
  }

  expect(errors).toEqual([])
})

test('学习档案 2.0：6 维雷达、维度明细、示例档案预览与 A4 成长档案在浅色/深色与 1440/1280 下正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/portfolio')
  await expect(page.getByTestId('spr-panel')).toBeVisible()
  await expect(page.getByTestId('spr-svg')).toBeVisible()
  await expect(page.locator('[data-testid="spr-svg"] .spr-axis-label')).toHaveCount(6)

  // 空档案：所有维度为 0%
  for (const axis of ['abstraction', 'relation', 'verification', 'bias', 'tradeoff', 'report']) {
    await expect(page.getByTestId('spr-axis-' + axis)).toContainText('0%')
  }

  // 载入示例档案预览：直接打开 A4 预览，雷达随之更新
  await page.getByTestId('spr-load-sample-preview').click()
  await expect(page.getByTestId('spr-a4-preview')).toBeVisible()
  await expect(page.getByTestId('sp-demo-banner')).toBeVisible()
  await expect(page.getByTestId('spr-preview-sheet')).toContainText('学期建模成长档案')
  await expect(page.getByTestId('spr-preview-sheet')).toContainText('四、修订记录')
  await expect(page.locator('[data-testid="spr-preview-radar-svg"]')).toBeVisible()
  const paperBg = await page.locator('.spr-a4-paper').evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(paperBg).toBe('rgb(255, 255, 255)')
  await page.getByTestId('spr-a4-close').click()
  await expect(page.getByTestId('spr-a4-preview')).toHaveCount(0)

  // 点击维度查看明细
  await page.getByTestId('spr-axis-relation').click()
  await expect(page.getByTestId('spr-breakdown')).toContainText('关系建模')
  await expect(page.getByTestId('spr-breakdown')).toContainText('计算方式')
  await expect(page.getByTestId('spr-breakdown').locator('li[data-done="true"]').first()).toBeVisible()
  await page.locator('[data-testid="spr-svg"] .spr-axis-label[data-axis="report"]').click()
  await expect(page.getByTestId('spr-breakdown')).toContainText('报告表达')
  await expect(page.getByTestId('spr-breakdown')).toContainText('修订')

  const relationScore = await page.getByTestId('spr-axis-relation').locator('.spr-axis-row-score').innerText()
  expect(relationScore).not.toBe('0%')

  // 打印 / 导出 A4 成长档案按钮打开预览；Esc 关闭
  await page.getByTestId('spr-open-a4').click()
  await expect(page.getByTestId('spr-a4-preview')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('spr-a4-preview')).toHaveCount(0)

  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 800 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
      await page.waitForTimeout(120)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'width=' + width + ' theme=' + theme).toBeLessThanOrEqual(1)
      await page.getByTestId('spr-open-a4').click()
      const overlayBg = await page.locator('.spr-a4-overlay').evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(overlayBg).toBe('rgb(230, 233, 228)')
      const previewOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(previewOverflow).toBeLessThanOrEqual(1)
      await page.getByTestId('spr-a4-close').click()
    }
  }

  // 打印媒体：深色主题下打印稿仍为白底深字，且包含雷达
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.sp-print-sheet')).toHaveCSS('visibility', 'visible')
  await expect(page.locator('[data-testid="spr-print-radar-svg"]')).toHaveCSS('visibility', 'visible')
  const sheetBox = await page.locator('.sp-print-sheet').boundingBox()
  expect(sheetBox.y).toBeLessThan(40)
  const printColors = await page.evaluate(() => ({
    body: getComputedStyle(document.body).backgroundColor,
    sheet: getComputedStyle(document.querySelector('.sp-print-sheet')).color,
  }))
  expect(printColors.body).toBe('rgb(255, 255, 255)')
  expect(printColors.sheet).toBe('rgb(17, 24, 39)')
  await page.emulateMedia({ media: 'screen' })

  const text = await page.locator('.sp-page').innerText()
  expect(text).not.toContain('猜一猜')
  expect(errors).toEqual([])
})
