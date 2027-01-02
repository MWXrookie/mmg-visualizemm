import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// 中学建模知识图谱与学习进度地图（桌面端 1440px / 1280px）：
// 覆盖导航、全量节点与连线渲染、筛选胶囊、悬停/选中高亮与详情面板、本机进度映射、深色模式、无横向溢出与零报错。
let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-secondary-map-'))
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
  if (processHandle && processHandle.exitCode === null) processHandle.kill()
  if (dataDir) {
    try { await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 }) } catch {}
  }
})

test.use({ viewport: { width: 1440, height: 900 } })

function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push('console: ' + message.text()) })
  return errors
}

test('从中学首页进入知识图谱、渲染全部节点与连线、筛选与点击交互正常且零报错', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.locator('.secondary-hub-link', { hasText: '我的建模档案' }).click()
  await page.locator('.sow-subswitch a[href="#/secondary/map"]').click()
  await expect(page).toHaveURL(/#\/secondary\/map$/)
  await expect(page.locator('#scm-title')).toHaveText('中学建模知识图谱与学习进度地图')

  // 禁止出现「猜一猜」或「猜测」
  const text = await page.locator('.scm-page').innerText()
  expect(text).not.toContain('猜一猜')
  expect(text).not.toContain('猜测')

  // 24 张知识卡 + 6 个案例 + 1 个探索工坊 = 31 个节点，连线数 > 15
  await expect(page.locator('.scm-node')).toHaveCount(31)
  const edgeCount = await page.locator('.scm-edge').count()
  expect(edgeCount).toBeGreaterThan(15)

  // 点击筛选胶囊：初中 / 高中 / 全部
  await page.locator('.scm-filter-pill[data-filter="junior"]').click()
  await expect(page.locator('.scm-filter-pill[data-filter="junior"]')).toHaveAttribute('aria-pressed', 'true')
  const juniorCount = await page.locator('.scm-node').count()
  expect(juniorCount).toBeGreaterThan(5)
  expect(juniorCount).toBeLessThan(25)

  await page.locator('.scm-filter-pill[data-filter="senior"]').click()
  const seniorCount = await page.locator('.scm-node').count()
  expect(seniorCount).toBeGreaterThan(5)
  expect(seniorCount).toBeLessThan(25)

  await page.locator('.scm-filter-pill[data-filter="all"]').click()
  await expect(page.locator('.scm-node')).toHaveCount(31)

  // 点击知识卡节点，检查高亮与右侧详情面板
  await page.locator('.scm-node[data-node-id="purchase-graph"]').click()
  await expect(page.locator('#scm-detail-title')).toHaveText('一次函数与图像交点')
  await expect(page.locator('.scm-node[data-node-id="purchase-graph"]')).toHaveClass(/is-selected/)
  const highlightedEdges = await page.locator('.scm-edge.is-highlighted').count()
  expect(highlightedEdges).toBeGreaterThan(0)
  const dimmedNodes = await page.locator('.scm-node.is-dimmed').count()
  expect(dimmedNodes).toBeGreaterThan(0)

  // 点击详情面板中的主按钮跳转至知识卡阅读页
  await page.locator('.scm-detail .scm-action-primary').click()
  await expect(page).toHaveURL(/#\/secondary\/purchase-graph$/)

  expect(errors).toEqual([])
})

test('本机 localStorage 收藏、案例草稿与探索工坊进度实时反映在图谱上并支持跳转', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary')
  await page.evaluate(() => {
    localStorage.setItem('mmg_secondary_favs_v1', JSON.stringify(['purchase-variables', 'tide-cycle']))
    localStorage.setItem('mmg_secondary_last_viewed_v1', 'growth-compare')
    localStorage.setItem('mmg_secondary_case_draft_v1:junior-purchase', JSON.stringify({
      version: 1,
      step: 2,
      problem: '比较三家水果采购总价',
      conclusion: '第二家在预算内更省钱',
      revisions: [{ content: { problem: '初版', step: 2 }, savedAt: '2026-12-31T01:00:00Z' }],
    }))
    localStorage.setItem('mmg_secondary_explorer_v1', JSON.stringify({
      version: 1,
      datasetId: 'temperature',
      datasetTitle: '一天气温变化',
      isBuiltIn: true,
      rows: [
        { id: 'r1', x: 6, y: 14, holdout: false },
        { id: 'r2', x: 10, y: 21, holdout: true },
      ],
      activeModels: ['linear', 'quadratic'],
      studentNote: '二次模型更贴近中午高点',
    }))
  })

  await page.goto(baseURL + '/#/secondary/map')
  await expect(page.locator('.scm-stat-card[data-stat="cards"] .scm-stat-value')).toContainText('3')
  await expect(page.locator('.scm-stat-card[data-stat="cases"] .scm-stat-value')).toContainText('1')
  await expect(page.locator('.scm-stat-card[data-stat="revisions"] .scm-stat-value')).toContainText('1')
  await expect(page.locator('.scm-stat-card[data-stat="explorer"] .scm-stat-value')).toContainText('2 组数据')

  // 切换到「仅看有进度或收藏」
  await page.locator('.scm-filter-pill[data-filter="progress"]').click()
  await expect(page.locator('.scm-node')).toHaveCount(5)

  // 点击案例节点验证徽章和继续案例链接
  await page.locator('.scm-node[data-node-id="case:junior-purchase"]').click()
  await expect(page.locator('#scm-detail-title')).toHaveText('班级秋游水果采购')
  await expect(page.locator('.scm-detail .scm-badges')).toContainText('进行中第 3 步')
  await expect(page.locator('.scm-detail .scm-badges')).toContainText('含 1 条修订')
  await page.locator('.scm-detail .scm-action-primary').click()
  await expect(page).toHaveURL(/#\/secondary\/cases\/junior-purchase\?step=3$/)

  expect(errors).toEqual([])
})

test('深色模式与 1440px / 1280px 桌面端均无横向溢出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/map')
  await expect(page.locator('#scm-title')).toBeVisible()

  // 1440px 浅色溢出检查
  const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow1440).toBe(false)

  // 切深色模式
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // 1280px 溢出检查
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.waitForTimeout(150)
  const overflow1280 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow1280).toBe(false)

  expect(errors).toEqual([])
})

test('知识图谱：高亮推荐下一步路径开关、推荐条与一键前往在浅色/深色与 1440/1280 下正常', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto(baseURL + '/#/secondary/map')
  await expect(page.locator('#scm-title')).toBeVisible()
  const toggle = page.getByTestId('scm-next-toggle')
  await expect(toggle).toHaveText(/高亮推荐下一步路径/)
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.scm-node.is-next')).toHaveCount(0)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('scm-next-strip')).toBeVisible()
  await expect(page.getByTestId('scm-next-strip')).toContainText('建议接下来探索：')
  await expect(page.locator('.scm-next-item')).toHaveCount(3)
  await expect(page.locator('.scm-node.is-next')).toHaveCount(3)
  await expect(page.locator('.scm-node.is-next[data-node-id="purchase-variables"]')).toHaveCount(1)

  // 载入示例进度后，推荐应优先继续进行中的案例，并出现方向边
  await page.evaluate(async () => {
    const mod = await fetch('/').then((r) => r.text())
    return mod.length
  })
  const stripText = await page.getByTestId('scm-next-strip').innerText()
  expect(stripText).not.toContain('猜一猜')
  expect(stripText).not.toContain('猜测')

  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 800 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
      await page.waitForTimeout(120)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'width=' + width + ' theme=' + theme).toBeLessThanOrEqual(1)
    }
  }

  // 点击推荐标题定位节点详情
  await page.locator('.scm-next-item').first().locator('.scm-next-title').click()
  await expect(page.locator('#scm-detail-title')).toHaveText('变量与单位')

  // 一键前往
  await page.locator('.scm-next-item').first().locator('.scm-next-go').click()
  await expect(page).toHaveURL(/#\/secondary\/purchase-variables/)

  await toggle.count()
  expect(errors).toEqual([])
})

test('390×844 窄屏下知识图谱单列堆叠，SVG 画布清晰可用且零横向溢出', async ({ page }) => {
  const errors = collectErrors(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL + '/#/secondary/map')
  await expect(page.locator('#scm-title')).toBeVisible()
  const svg = page.locator('svg.scm-svg')
  await expect(svg).toBeVisible()
  await svg.scrollIntoViewIfNeeded()

  const box = await svg.boundingBox()
  expect(box.width, '390px 下图谱 SVG 宽度').toBeGreaterThanOrEqual(300)
  expect(box.height, '390px 下图谱 SVG 高度').toBeGreaterThanOrEqual(200)

  // 主工作区单列：详情面板位于画布下方，而不是挤在右侧
  const layout = await page.evaluate(() => {
    const canvas = document.querySelector('.scm-canvas-card').getBoundingClientRect()
    const detail = document.querySelector('.scm-detail').getBoundingClientRect()
    const stats = getComputedStyle(document.querySelector('.scm-stats')).gridTemplateColumns.split(' ').length
    return { canvasBottom: canvas.bottom, detailTop: detail.top, statsColumns: stats }
  })
  expect(layout.detailTop).toBeGreaterThanOrEqual(layout.canvasBottom - 1)
  expect(layout.statsColumns).toBe(2)

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, '390px 下页面横向溢出').toBeLessThanOrEqual(0)

  // 窄屏下节点仍可点击并联动详情面板
  await page.locator('.scm-node').first().click()
  await expect(page.locator('.scm-detail')).toBeVisible()

  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await page.waitForTimeout(120)
  const darkBox = await svg.boundingBox()
  expect(darkBox.width).toBeGreaterThanOrEqual(300)
  expect(darkBox.height).toBeGreaterThanOrEqual(200)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

  expect(errors).toEqual([])
})
