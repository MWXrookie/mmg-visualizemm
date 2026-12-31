import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { once } from 'node:events'

let processHandle, dataDir, baseURL

test.beforeAll(async () => {
  const socket = createServer()
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve))
  const port = socket.address().port
  await new Promise((resolve) => socket.close(resolve))
  dataDir = await mkdtemp(path.join(tmpdir(), 'mmg-comb-'))
  baseURL = `http://127.0.0.1:${port}`
  processHandle = spawn(process.execPath, ['--use-system-ca', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), MMG_TEST_SERVER: '1', MMG_DATA_DIR: dataDir, MMG_FORCE_LOCAL_EMBEDDING: '1' },
    stdio: 'ignore',
  })
  await expect
    .poll(
      async () => {
        try {
          const response = await fetch(`${baseURL}/api/health`)
          return response.ok && response.headers.get('x-mmg-test-pid') === String(processHandle.pid)
        } catch {
          return false
        }
      },
      { timeout: 15000 },
    )
    .toBe(true)
})

test.afterAll(async () => {
  if (processHandle && processHandle.exitCode === null) {
    const exited = once(processHandle, 'exit')
    processHandle.kill()
    await exited
  }
  if (dataDir && path.dirname(dataDir) === path.resolve(tmpdir()) && path.basename(dataDir).startsWith('mmg-comb-')) {
    await rm(dataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 })
  }
})

async function attachErrorGuards(page) {
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text())
  })
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message))
  return errors
}

async function assertNoHorizontalOverflow(page) {
  const ok = await page.evaluate(() => {
    const rootOk = document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
    const dialog = document.querySelector('dialog[open] .u-scroll')
    const dialogOk = !dialog || dialog.scrollWidth <= dialog.clientWidth + 1
    return rootOk && dialogOk
  })
  expect(ok).toBe(true)
}

test('全部 13 个新建模实验室均可打开、交互、返回卡片查公式并一键回到实验（0 报错）', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(baseURL + '/#/university/experiments')

  const shelf = page.locator('.u-extra-labs-shelf')
  await expect(shelf).toBeVisible()
  await expect(shelf.locator('.u-extra-lab-card')).toHaveCount(13)

  const labChecks = [
    { match: '贝叶斯序贯更新', cardId: 'bayesian', expectText: '16.1%' },
    { match: '正则化路径', cardId: 'ridge', expectText: '2D 参数空间' },
    { match: '马尔可夫链', cardId: 'markov-chain', expectText: '转移矩阵' },
    { match: 'K-Means', cardId: 'kmeans', expectText: 'K-Means' },
    { match: '动态规划', cardId: 'dynamic-programming', expectText: '动态规划' },
    { match: '最短路', cardId: 'shortest-path', expectText: 'Dijkstra' },
    { match: '蒙特卡洛', cardId: 'monte-carlo', expectText: '蒙特卡洛' },
    { match: '排队论', cardId: 'queuing-theory', expectText: '排队' },
    { match: '主成分分析', cardId: 'pca', expectText: '主成分' },
    { match: '整数规划', cardId: 'integer-programming', expectText: '整数规划' },
    { match: '微分方程', cardId: 'differential-equation', expectText: 'SIR' },
    { match: '离散事件仿真', cardId: 'discrete-events', expectText: '离散事件' },
    { match: '决策树', cardId: 'decision-tree', expectText: '决策树' },
  ]

  const dialog = page.locator('dialog[open]')
  for (const item of labChecks) {
    await shelf.locator('.u-extra-lab-card').filter({ hasText: item.match }).first().click()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(item.expectText)
    await assertNoHorizontalOverflow(page)

    // 返回知识卡片并确认富卡 + 进度保留条
    await dialog.getByRole('button', { name: '← 返回知识卡片查看公式' }).click()
    await expect(dialog.locator(`[data-rich-card="${item.cardId}"]`)).toBeVisible()
    await expect(dialog.locator('.u-lab-return-banner')).toBeVisible()

    // 一键回到实验位置
    await dialog.getByRole('button', { name: '回到刚才的实验位置 →' }).click()
    await expect(dialog).toContainText(item.expectText)

    // 关闭弹窗
    await dialog.getByRole('button', { name: /返回卡片/ }).click()
    await expect(dialog).toHaveCount(0)
  }

  expect(errors).toEqual([])
})

test('Batch 1 / 2 / 3 富内容知识卡片完整渲染（含前提、反例 failureCase 与可跳过练习）', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(baseURL + '/#/university')

  const dialog = page.locator('dialog[open]')

  // Batch 1 (stats): 条件概率与贝叶斯公式
  await page.locator('.u-entry').filter({ hasText: '条件概率与贝叶斯公式' }).first().click()
  await expect(dialog.locator('[data-rich-card="bayesian"]')).toBeVisible()
  await expect(dialog.locator('.u-rich-premises')).toBeVisible()
  await expect(dialog.locator('.u-rich-practice-details')).toBeVisible()
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  // Batch 2: 支持向量机与间隔 (svm)
  await page.locator('.u-entry').filter({ hasText: '支持向量机' }).first().click()
  await expect(dialog.locator('[data-rich-card="svm"]')).toBeVisible()
  await expect(dialog.locator('.u-rich-equation')).toBeVisible()
  await expect(dialog.locator('.u-rich-symbols-table')).toBeVisible()
  await expect(dialog.locator('.u-rich-practice-details')).toBeVisible()
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  // Batch 3: 数据字典与主键 (dictionary) — 校验 coreCase.failureCase 与 caseKind=example -> 教学示例
  await page.locator('.u-entry').filter({ hasText: '数据字典' }).first().click()
  await expect(dialog.locator('[data-rich-card="dictionary"]')).toBeVisible()
  await expect(dialog.locator('.u-rich-case-kind')).toContainText('教学示例')
  await expect(dialog.locator('.u-rich-case-failure')).toBeVisible()
  await expect(dialog.locator('.u-rich-practice-details')).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  expect(errors).toEqual([])
})

test('7 张存量实验卡双视图切换（默认实验可用 ⇄ 一键看完整富知识卡 ⇄ 返回实验）', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(baseURL + '/#/university')

  const dualCards = [
    { id: 'linear-regression', title: "线性回归" },
    { id: 'variance', title: "方差与标准差" },
    { id: 'correlation', title: "相关性分析" },
    { id: 'significance', title: "假设检验" },
    { id: 'sensitivity', title: "灵敏度分析" },
    { id: 'linear-programming', title: "线性规划" },
    { id: 'genetic-algorithm', title: "遗传算法" },
  ]

  const dialog = page.locator('dialog[open]')
  for (const item of dualCards) {
    await page.locator('.u-entry').filter({ hasText: item.title }).first().click()
    await expect(dialog).toBeVisible()
    const bar = dialog.locator(`[data-dual-view="${item.id}"]`)
    await expect(bar).toBeVisible()
    // 默认处于建模实验室视图
    await expect(bar.getByRole('button', { name: '建模实验室' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator(`[data-rich-card="${item.id}"]`)).toHaveCount(0)

    // 切换到完整知识卡片
    await bar.getByRole('button', { name: '完整知识卡片' }).click()
    await expect(bar.getByRole('button', { name: '完整知识卡片' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator(`[data-rich-card="${item.id}"]`)).toBeVisible()
    await expect(dialog.locator('.u-lab-return-banner')).toBeVisible()
    await assertNoHorizontalOverflow(page)

    // 切回建模实验室
    await bar.getByRole('button', { name: '建模实验室' }).click()
    await expect(bar.getByRole('button', { name: '建模实验室' })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator(`[data-rich-card="${item.id}"]`)).toHaveCount(0)

    await dialog.getByRole('button', { name: /返回卡片/ }).click()
  }

  expect(errors).toEqual([])
})

test('深浅色主题与 390×844 窄屏下新实验室与双视图卡零横向溢出（0 报错）', async ({ page }) => {
  const errors = await attachErrorGuards(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(baseURL + '/#/university/experiments')

  const shelf = page.locator('.u-extra-labs-shelf')
  const dialog = page.locator('dialog[open]')

  // 浅色下测试 Batch2 (kmeans) 与 Batch3 (pca)
  for (const label of ['K-Means', '主成分分析']) {
    await shelf.locator('.u-extra-lab-card').filter({ hasText: label }).first().click()
    await expect(dialog).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await dialog.getByRole('button', { name: /返回卡片/ }).click()
  }

  // 切深色主题测试 Batch2 (shortest-path) 与双视图卡 (linear-programming)
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await shelf.locator('.u-extra-lab-card').filter({ hasText: '最短路' }).first().click()
  await expect(dialog).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  await page.goto(baseURL + '/#/university')
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' })
  await page.locator('.u-entry').filter({ hasText: '线性规划' }).first().click()
  await expect(dialog.locator('[data-dual-view="linear-programming"]')).toBeVisible()
  await dialog.locator('[data-dual-view="linear-programming"]').getByRole('button', { name: '完整知识卡片' }).click()
  await expect(dialog.locator('[data-rich-card="linear-programming"]')).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await dialog.getByRole('button', { name: /返回卡片/ }).click()

  expect(errors).toEqual([])
})
